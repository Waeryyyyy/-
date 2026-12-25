import {
  Application,
  CanvasSource,
  Filter,
  GlProgram,
  Sprite,
  Texture,
  UniformGroup
} from 'pixi.js';
import type { ParticleInstance } from '../types';
import { PixiGpuVfxLayer, type GpuEmitterPoint, type WebGLCameraTransform } from './pixiGpuVfx';

export type { GpuEmitterPoint, WebGLCameraTransform };

export interface WebGLLight {
  /** 屏幕归一化坐标 X (0~1) */
  u: number;
  /** 屏幕归一化坐标 Y (0~1) */
  v: number;
  /** 归一化光晕半径（相对屏幕高度） */
  radius: number;
  /** 光照强度（推荐 0.5 ~ 1.6） */
  intensity: number;
  /** RGB 0~1 */
  r: number;
  g: number;
  b: number;
  /** 垂直压扁比例（如地面椭圆光 0.78~0.92，默认 1） */
  squashY?: number;
}

export interface WebGLMoodProfile {
  /** 暗场环境底光 RGB (0~1)，采用冷色阴影色温以与暖色火光拉开电影感对比 */
  ambientR: number;
  ambientG: number;
  ambientB: number;
  /** 暗角强度 (0~0.35) */
  vignette: number;
  /** GPU 选择性双环 Bloom 辉光强度 (0~0.95) */
  bloomStrength: number;
  /** Bloom 亮度提取阈值 (0.68~0.85) */
  bloomThreshold: number;
}

export interface WebGLVfxFrameInput {
  particles: ParticleInstance[];
  camera: WebGLCameraTransform;
  theme: string;
  isCatDen: boolean;
  emitters?: GpuEmitterPoint[];
  /** Art Pass 4: 开启减少闪光时自动冻结呼吸/扫光/波纹动画，仅保留柔和色温 */
  reduceFlash?: boolean;
}

const MAX_LIGHTS = 16;

const EMBER_POST_VERT = `
precision highp float;

in vec2 aPosition;
out vec2 vTextureCoord;
out vec2 vScreenUv;

uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;

vec4 filterVertexPosition(void) {
  vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
  position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
  position.y = position.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
  return vec4(position, 0.0, 1.0);
}

vec2 filterTextureCoord(void) {
  return aPosition * (uOutputFrame.zw * uInputSize.zw);
}

void main(void) {
  gl_Position = filterVertexPosition();
  vTextureCoord = filterTextureCoord();
  vScreenUv = aPosition;
}
`;

const EMBER_POST_FRAG = `
precision highp float;

in vec2 vTextureCoord;
in vec2 vScreenUv;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uAmbient;
uniform vec4 uParams;
uniform vec4 uTexel;
uniform vec4 uAtmo;
uniform vec4 uLightPosRad[16];
uniform vec4 uLightColor[16];

float getLuma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

vec3 extractHotEmissive(vec3 c, float threshold) {
  float luma = getLuma(c);
  float maxC = max(c.r, max(c.g, c.b));
  float minC = min(c.r, min(c.g, c.b));
  float chroma = maxC - minC;
  // 只提取高饱和自发光体（火焰/紫晶/青蓝星门/金色火花）或极亮火心（提高纯白阈值，避免伤害飘字/标签泛雾发糊）
  float hotByChroma = smoothstep(threshold - 0.05, threshold + 0.14, luma + chroma * 0.24) * smoothstep(0.18, 0.40, chroma);
  float hotByPureCore = smoothstep(0.96, 1.0, luma) * 0.45;
  float soft = max(hotByChroma, hotByPureCore);
  float hot = soft * soft;
  return c * hot;
}

void main() {
  vec2 uv = vTextureCoord;
  vec2 screenUv = vScreenUv;
  vec2 uvScale = uOutputFrame.zw * uInputSize.zw;
  vec2 uvMin = vec2(0.0005);
  vec2 uvMax = max(uvMin, uvScale - vec2(0.0005));
  vec2 px = uInputSize.zw;

  vec4 baseSample = texture(uTexture, uv);
  vec3 baseRgb = baseSample.rgb;

  // 1. 重击/受击瞬间的微弱径向色差（大幅提高阈值并收敛上限，避免连续战斗时文字重影发糊）
  float chroma = uParams.w;
  if (chroma > 0.0005) {
    vec2 dir = (screenUv - vec2(0.5)) * chroma * uvScale;
    float rCh = texture(uTexture, clamp(uv + dir, uvMin, uvMax)).r;
    float bCh = texture(uTexture, clamp(uv - dir, uvMin, uvMax)).b;
    baseRgb = vec3(rCh, baseRgb.g, bCh);
  }

  // 2. 4-tap Sobel 2.5D 表面微法线（仅高画质启用；均衡档通过 uTexel.w = 0 跳过 4 次额外纹理采样）
  float baseLuma = getLuma(baseRgb);
  float reliefStrength = uTexel.w;
  vec3 surfaceNormal = vec3(0.0, 0.0, 1.0);
  if (reliefStrength > 0.01) {
    float lR = getLuma(texture(uTexture, clamp(uv + vec2(px.x * 1.4, 0.0), uvMin, uvMax)).rgb);
    float lL = getLuma(texture(uTexture, clamp(uv - vec2(px.x * 1.4, 0.0), uvMin, uvMax)).rgb);
    float lD = getLuma(texture(uTexture, clamp(uv + vec2(0.0, px.y * 1.4), uvMin, uvMax)).rgb);
    float lU = getLuma(texture(uTexture, clamp(uv - vec2(0.0, px.y * 1.4), uvMin, uvMax)).rgb);
    surfaceNormal = normalize(vec3((lL - lR) * 3.6, (lU - lD) * 3.6, 0.85));
  }

  // 3. PC 高品质 16 盏实时动态多点光照（冷靛暗部可读 + 暖琥珀火光池 + 方向金属/石边高光）
  vec3 lightAccum = uAmbient.rgb;
  vec3 specAccum = vec3(0.0);
  float lightCount = uParams.x;
  float aspect = uParams.y;
  float lightHeat = 0.0;

  for (int i = 0; i < 16; i++) {
    if (float(i) >= lightCount) break;
    vec4 lp = uLightPosRad[i];
    vec4 lc = uLightColor[i];
    vec2 diff = screenUv - lp.xy;
    diff.x *= aspect;
    diff.y /= max(0.45, lc.w);
    float invRad = 1.0 / max(0.001, lp.z);
    vec2 nd = diff * invRad;
    float distSq = dot(nd, nd);
    if (distSq < 1.0) {
      float edge = 1.0 - distSq;
      float att = (edge * edge) / (1.0 + distSq * 1.45);

      // 方向 2.5D 浮雕漫反射 + 砖边镜面高光（随主角移动实时流动）
      vec3 lightDir = normalize(vec3(-nd, 0.34));
      float ndl = dot(surfaceNormal, lightDir);
      float relief = clamp(ndl * 0.72 + 0.54, 0.52, 1.46);
      float rimSpec = pow(max(0.0, ndl - 0.62) / 0.38, 2.0);

      float power = att * lp.w;
      lightAccum += lc.rgb * (power * relief);
      specAccum += lc.rgb * (power * rimSpec * 0.65);
      lightHeat += power;
    }
  }

  // 柔和压制多光源重叠峰值，保留高饱和暖光质感并杜绝主角/猫猫中心过曝发白
  vec3 litFactor = lightAccum / (vec3(1.0) + max(vec3(0.0), lightAccum - vec3(1.06)) * 0.62);
  vec3 litColor = baseRgb * litFactor + specAccum * (baseRgb * 0.80 + vec3(0.12));

  // 电影感冷暖饱和度微调：受光处色彩饱满浓郁（暖金/绯红/碧青），暗处保持冷峻通透
  float litLuma = getLuma(litColor);
  float satBoost = mix(0.94, 1.16, clamp(lightHeat * 0.80, 0.0, 1.0));
  litColor = mix(vec3(litLuma), litColor, satBoost);

  // 保护高饱和自发光元素与高亮白字/标签锐利通透（防止 Sobel 浮雕与暗场压暗把文字糊化）
  float baseMaxC = max(baseRgb.r, max(baseRgb.g, baseRgb.b));
  float baseChroma = baseMaxC - min(baseRgb.r, min(baseRgb.g, baseRgb.b));
  float emissiveMask = max(
    smoothstep(0.62, 0.88, baseLuma) * smoothstep(0.20, 0.42, baseChroma),
    smoothstep(0.82, 0.96, baseLuma) * (1.0 - smoothstep(0.18, 0.36, baseChroma))
  );
  litColor = mix(litColor, baseRgb * 1.02, emissiveMask * 0.92);

  // 4. 选择性双环高光 Bloom（收敛采样半径保持画面锐利紧致，杜绝全屏发雾）
  float bloomStr = uParams.z;
  if (bloomStr > 0.001) {
    float th = uTexel.z;
    vec3 bloom = vec3(0.0);

    // 内环 4 采样（紧致炽热高光）
    vec2 r1 = px * 2.0;
    bloom += extractHotEmissive(texture(uTexture, clamp(uv + vec2( r1.x,  0.0), uvMin, uvMax)).rgb, th) * 0.14;
    bloom += extractHotEmissive(texture(uTexture, clamp(uv + vec2(-r1.x,  0.0), uvMin, uvMax)).rgb, th) * 0.14;
    bloom += extractHotEmissive(texture(uTexture, clamp(uv + vec2( 0.0,  r1.y), uvMin, uvMax)).rgb, th) * 0.14;
    bloom += extractHotEmissive(texture(uTexture, clamp(uv + vec2( 0.0, -r1.y), uvMin, uvMax)).rgb, th) * 0.14;

    // 外环 8 采样（克制氛围晕染）
    vec2 r2 = px * 6.5;
    vec2 r2d = r2 * 0.7071;
    bloom += extractHotEmissive(texture(uTexture, clamp(uv + vec2( r2.x,   0.0), uvMin, uvMax)).rgb, th) * 0.07;
    bloom += extractHotEmissive(texture(uTexture, clamp(uv + vec2(-r2.x,   0.0), uvMin, uvMax)).rgb, th) * 0.07;
    bloom += extractHotEmissive(texture(uTexture, clamp(uv + vec2( 0.0,   r2.y), uvMin, uvMax)).rgb, th) * 0.07;
    bloom += extractHotEmissive(texture(uTexture, clamp(uv + vec2( 0.0,  -r2.y), uvMin, uvMax)).rgb, th) * 0.07;
    bloom += extractHotEmissive(texture(uTexture, clamp(uv + vec2( r2d.x,  r2d.y), uvMin, uvMax)).rgb, th) * 0.06;
    bloom += extractHotEmissive(texture(uTexture, clamp(uv + vec2(-r2d.x,  r2d.y), uvMin, uvMax)).rgb, th) * 0.06;
    bloom += extractHotEmissive(texture(uTexture, clamp(uv + vec2( r2d.x, -r2d.y), uvMin, uvMax)).rgb, th) * 0.06;
    bloom += extractHotEmissive(texture(uTexture, clamp(uv + vec2(-r2d.x, -r2d.y), uvMin, uvMax)).rgb, th) * 0.06;

    litColor += bloom * bloomStr * (1.0 - emissiveMask * 0.55);
  }

  // 5. Art Pass 4 分幕氛围 Shader 增强（第 4~9 层独立电影级光影气质；严格避开高亮弹幕与文字）
  float atmoMode = uAtmo.x;
  float atmoTime = uAtmo.y;
  float atmoStr = uAtmo.z;
  float atmoStatic = uAtmo.w;
  float atmoSafe = (1.0 - emissiveMask * 0.92) * atmoStr;
  vec2 centered = screenUv - vec2(0.5);
  float vigDist = length(centered * vec2(1.12, 1.03));

  if (atmoStr > 0.001 && atmoMode > 0.5) {
    float edgeMask = smoothstep(0.18, 0.78, vigDist);
    float animT = atmoStatic > 0.5 ? 0.0 : atmoTime;

    if (atmoMode < 1.5) {
      // mode 1: 第 4 层 群星裂隙 (rift) — 紫金极光斜纱 + 边缘微弱星尘呼吸
      float band = sin((screenUv.x * 5.2 + screenUv.y * 3.1) - animT * 0.55) * 0.5 + 0.5;
      float band2 = sin((screenUv.x * 8.4 - screenUv.y * 4.8) + animT * 0.35) * 0.5 + 0.5;
      vec3 aurora = mix(vec3(0.45, 0.24, 0.78), vec3(0.95, 0.76, 0.36), band2 * 0.6);
      litColor += aurora * (band * band * edgeMask * 0.14 * atmoSafe);
    } else if (atmoMode < 2.5) {
      // mode 2: 第 5 层 潮汐回廊 (tide) — 双层正弦干涉水光焦散波纹（湿冷石板反光）
      vec2 wuv = vec2(screenUv.x * aspect, screenUv.y) * 9.5;
      float c1 = sin(wuv.x * 1.15 + animT * 1.1 + sin(wuv.y * 0.85 - animT * 0.7));
      float c2 = cos(wuv.y * 1.35 - animT * 0.95 + cos(wuv.x * 0.75 + animT * 0.65));
      float caustic = pow(clamp((c1 + c2) * 0.5 + 0.5, 0.0, 1.0), 3.2);
      float wetMask = smoothstep(0.08, 0.65, vigDist) * 0.65 + 0.35;
      litColor += vec3(0.18, 0.68, 0.82) * (caustic * wetMask * 0.11 * atmoSafe);
    } else if (atmoMode < 3.5) {
      // mode 3: 第 6 层 沉眠之茧 (cocoon) — 琥珀暖脉呼吸雾 + 活体茧膜温光
      float pulse = atmoStatic > 0.5 ? 0.55 : (0.5 + 0.5 * sin(animT * 1.85));
      vec3 amber = vec3(0.86, 0.54, 0.20);
      litColor += amber * (edgeMask * (0.06 + 0.09 * pulse) * atmoSafe);
    } else if (atmoMode < 4.5) {
      // mode 4: 第 7 层 逆星观测穹顶 (observatory) — 黄铜星盘细柔扫光 + 冷冽钢蓝空气感
      float ang = atan(centered.y, centered.x);
      float sweep = atmoStatic > 0.5 ? 0.0 : pow(max(0.0, cos(ang - animT * 0.45)), 16.0);
      float steelHaze = edgeMask * 0.08 * atmoSafe;
      litColor += vec3(0.18, 0.42, 0.62) * steelHaze;
      litColor += vec3(0.95, 0.78, 0.38) * (sweep * edgeMask * 0.12 * atmoSafe);
    } else if (atmoMode < 5.5) {
      // mode 5: 第 8 层 无瞳钟楼 (belfry) — 低频暗金钟声扩散波纹
      float wavePhase = fract(animT * 0.28);
      float ringDist = abs(vigDist - wavePhase * 0.92);
      float ring = atmoStatic > 0.5 ? 0.0 : smoothstep(0.055, 0.0, ringDist) * (1.0 - wavePhase);
      litColor += vec3(0.92, 0.72, 0.32) * (ring * 0.16 * atmoSafe);
      litColor += vec3(0.28, 0.16, 0.32) * (edgeMask * 0.07 * atmoSafe);
    } else {
      // mode 6: 第 9 层 梦魇核心 (dreamcore) — 母神心跳呼吸暗角 + 紫绯深渊虹晕
      float hb = atmoStatic > 0.5 ? 0.45 : (0.5 + 0.5 * sin(animT * 1.45));
      vec3 abyssGlow = mix(vec3(0.55, 0.18, 0.68), vec3(0.76, 0.16, 0.36), hb * 0.65);
      litColor += abyssGlow * (edgeMask * (0.09 + 0.08 * hb) * atmoSafe);
    }
  }

  // 6. 柔和边缘暗角（梦魇层随母神呼吸极其克制地微收，其余保持稳定清晰）
  float dreamVigBoost = (atmoMode > 5.5 && atmoStatic < 0.5 && atmoStr > 0.001)
    ? 0.045 * (0.5 + 0.5 * sin(atmoTime * 1.45)) * atmoStr
    : 0.0;
  float vig = 1.0 - smoothstep(0.46, 0.94, vigDist) * (uAmbient.w + dreamVigBoost);
  litColor *= vig;

  finalColor = vec4(clamp(litColor, 0.0, 1.0), baseSample.a);
}
`;

/**
 * PixiJS v8 WebGL PC 高画质实时光影、2.5D 浮雕法线、双环高光 Bloom 与 GPU 特效层
 * - 原生高分屏 DPR 1:1 对齐 + Filter resolution:'inherit' + nearest 采样，保证像素锋利无雾
 * - 冷蓝阴影 vs 暖金火光的电影级色温对比 + 4-tap Sobel 实时砖边立体高光 + 火盆上升火星
 */
export class PixiWebGLStage {
  private app: Application | null = null;
  private sourceCanvas: HTMLCanvasElement;
  private sceneSource: CanvasSource | null = null;
  private sceneTexture: Texture | null = null;
  private sceneSprite: Sprite | null = null;
  private postFilter: Filter | null = null;
  private uniforms: UniformGroup | null = null;
  private vfxLayer: PixiGpuVfxLayer | null = null;
  private lightPosRad = new Float32Array(MAX_LIGHTS * 4);
  private lightColor = new Float32Array(MAX_LIGHTS * 4);
  private ambientArr = new Float32Array(4);
  private paramsArr = new Float32Array(4);
  private texelArr = new Float32Array(4);
  private atmoArr = new Float32Array(4);
  private ready = false;
  private destroyed = false;
  private viewW = 1280;
  private viewH = 720;
  private lastSrcW = 0;
  private lastSrcH = 0;
  private lastSrcRes = 0;
  private qualityTier: 'high' | 'balanced' | 'low' = 'high';

  constructor(sourceCanvas: HTMLCanvasElement) {
    this.sourceCanvas = sourceCanvas;
    void this.init();
  }

  public setQualityTier(tier: 'high' | 'balanced' | 'low'): void {
    if (this.qualityTier === tier) return;
    this.qualityTier = tier;
    if (this.app) {
      if (tier === 'low') {
        this.app.canvas.style.display = 'none';
        this.sourceCanvas.style.opacity = '1';
      } else {
        this.app.canvas.style.display = 'block';
        this.sourceCanvas.style.opacity = '0';
        this.resize(this.viewW, this.viewH);
      }
    } else if (tier === 'low') {
      this.sourceCanvas.style.opacity = '1';
    }
  }

  public getQualityTier(): 'high' | 'balanced' | 'low' {
    return this.qualityTier;
  }

  /** 获取当前画质档位的统一物理 DPR，保证 2D 源画布与 WebGL 输出层 1:1 像素对齐零模糊 */
  public getTargetResolution(): number {
    const raw = window.devicePixelRatio || 1;
    if (this.qualityTier === 'balanced') {
      return Math.min(raw, 1.5);
    }
    return Math.min(raw, 2);
  }

  private syncSourceTextureIfNeeded(): void {
    if (!this.sceneSprite) return;
    const sw = Math.max(1, this.sourceCanvas.width);
    const sh = Math.max(1, this.sourceCanvas.height);
    const res = this.getTargetResolution();
    if (sw === this.lastSrcW && sh === this.lastSrcH && Math.abs(res - this.lastSrcRes) < 0.01 && this.sceneSource) {
      return;
    }

    const oldTex = this.sceneTexture;
    const oldSrc = this.sceneSource;

    const nextSource = new CanvasSource({
      resource: this.sourceCanvas,
      scaleMode: 'nearest',
      resolution: res,
      autoGenerateMipmaps: false,
      autoDensity: false
    });
    const nextTexture = new Texture({ source: nextSource });
    this.sceneSprite.texture = nextTexture;
    this.sceneSprite.width = this.viewW;
    this.sceneSprite.height = this.viewH;

    this.sceneSource = nextSource;
    this.sceneTexture = nextTexture;
    this.lastSrcW = sw;
    this.lastSrcH = sh;
    this.lastSrcRes = res;

    if (oldTex) oldTex.destroy(false);
    if (oldSrc) oldSrc.destroy();
  }

  private async init(): Promise<void> {
    try {
      const parent = this.sourceCanvas.parentElement;
      if (!parent) return;

      const app = new Application();
      const dpr = this.getTargetResolution();
      await app.init({
        preference: 'webgl',
        width: Math.max(1, this.viewW),
        height: Math.max(1, this.viewH),
        resolution: dpr,
        autoDensity: false,
        antialias: false,
        powerPreference: 'high-performance',
        backgroundAlpha: 0,
        autoStart: false
      });

      if (this.destroyed) {
        app.destroy(true);
        return;
      }

      const webglCanvas = app.canvas;
      webglCanvas.id = 'webgl-stage';
      webglCanvas.style.position = 'absolute';
      webglCanvas.style.inset = '0';
      webglCanvas.style.width = '100%';
      webglCanvas.style.height = '100%';
      webglCanvas.style.pointerEvents = 'none';
      webglCanvas.style.display = 'block';
      webglCanvas.style.imageRendering = 'pixelated';

      this.sourceCanvas.insertAdjacentElement('afterend', webglCanvas);
      const useLow = this.qualityTier === 'low';
      webglCanvas.style.display = useLow ? 'none' : 'block';
      this.sourceCanvas.style.opacity = useLow ? '1' : '0';

      const sceneSource = new CanvasSource({
        resource: this.sourceCanvas,
        scaleMode: 'nearest',
        resolution: dpr,
        autoGenerateMipmaps: false,
        autoDensity: false
      });
      const sceneTexture = new Texture({ source: sceneSource });
      const sceneSprite = new Sprite(sceneTexture);
      sceneSprite.width = this.viewW;
      sceneSprite.height = this.viewH;

      const glProgram = GlProgram.from({
        vertex: EMBER_POST_VERT,
        fragment: EMBER_POST_FRAG,
        name: 'ember-webgl-post-filter-hq'
      });

      const uniforms = new UniformGroup({
        uAmbient: { value: this.ambientArr, type: 'vec4<f32>' },
        uParams: { value: this.paramsArr, type: 'vec4<f32>' },
        uTexel: { value: this.texelArr, type: 'vec4<f32>' },
        uAtmo: { value: this.atmoArr, type: 'vec4<f32>' },
        uLightPosRad: { value: this.lightPosRad, type: 'vec4<f32>', size: MAX_LIGHTS },
        uLightColor: { value: this.lightColor, type: 'vec4<f32>', size: MAX_LIGHTS }
      });

      const postFilter = new Filter({
        glProgram,
        resolution: 'inherit',
        resources: {
          emberUniforms: uniforms
        }
      });

      sceneSprite.filters = [postFilter];
      app.stage.addChild(sceneSprite);

      // Stage 2: 原生 GPU 加法特效层（火盆光晕、上升火星、战斗火花、氛围微尘）
      const vfxLayer = new PixiGpuVfxLayer();
      app.stage.addChild(vfxLayer.container);

      this.app = app;
      this.sceneSource = sceneSource;
      this.sceneTexture = sceneTexture;
      this.sceneSprite = sceneSprite;
      this.postFilter = postFilter;
      this.uniforms = uniforms;
      this.vfxLayer = vfxLayer;
      this.lastSrcW = Math.max(1, this.sourceCanvas.width);
      this.lastSrcH = Math.max(1, this.sourceCanvas.height);
      this.lastSrcRes = dpr;
      this.ready = true;
      this.resize(this.viewW, this.viewH);
      console.info('[PixiWebGLStage] PC 高画质 2.5D 浮雕光照、双环 Bloom 与 GPU 火星特效层已激活');
    } catch (err) {
      console.warn('[PixiWebGLStage] WebGL 初始化失败，已自动回退至 Canvas 2D:', err);
      this.sourceCanvas.style.opacity = '1';
      this.ready = false;
    }
  }

  public isReady(): boolean {
    return this.ready && !this.destroyed && this.app !== null && this.qualityTier !== 'low';
  }

  public resize(viewW: number, viewH: number): void {
    this.viewW = Math.max(1, Math.round(viewW));
    this.viewH = Math.max(1, Math.round(viewH));
    if (!this.ready || !this.app || !this.sceneSprite) return;
    const dpr = this.getTargetResolution();
    this.app.renderer.resize(this.viewW, this.viewH, dpr);
    this.app.canvas.style.width = '100%';
    this.app.canvas.style.height = '100%';
    this.syncSourceTextureIfNeeded();
    this.sceneSprite.width = this.viewW;
    this.sceneSprite.height = this.viewH;
  }

  public renderFrame(
    lights: WebGLLight[],
    mood: WebGLMoodProfile,
    trauma: number,
    nowSec: number,
    vfx?: WebGLVfxFrameInput
  ): void {
    if (
      this.qualityTier === 'low' ||
      !this.ready ||
      !this.app ||
      !this.sceneSprite ||
      !this.postFilter
    ) {
      return;
    }

    this.syncSourceTextureIfNeeded();
    if (!this.sceneSource) return;

    const isBalanced = this.qualityTier === 'balanced';
    const count = Math.min(isBalanced ? 8 : MAX_LIGHTS, lights.length);
    for (let i = 0; i < count; i++) {
      const l = lights[i];
      const base = i * 4;
      this.lightPosRad[base] = l.u;
      this.lightPosRad[base + 1] = l.v;
      this.lightPosRad[base + 2] = l.radius;
      this.lightPosRad[base + 3] = l.intensity;

      this.lightColor[base] = l.r;
      this.lightColor[base + 1] = l.g;
      this.lightColor[base + 2] = l.b;
      this.lightColor[base + 3] = l.squashY ?? 1.0;
    }

    this.ambientArr[0] = mood.ambientR;
    this.ambientArr[1] = mood.ambientG;
    this.ambientArr[2] = mood.ambientB;
    this.ambientArr[3] = mood.vignette;

    // 仅在剧烈重击时触发极轻微瞬时色差（上限 0.0024，避免全屏文字发虚重影）
    const chroma = !isBalanced && trauma > 0.58 ? Math.min(0.0024, (trauma - 0.58) * 0.006) : 0;
    this.paramsArr[0] = count;
    this.paramsArr[1] = this.viewW / Math.max(1, this.viewH);
    this.paramsArr[2] = isBalanced ? mood.bloomStrength * 0.55 : mood.bloomStrength;
    this.paramsArr[3] = chroma;

    const srcW = Math.max(1, this.sourceCanvas.width);
    const srcH = Math.max(1, this.sourceCanvas.height);
    this.texelArr[0] = 1 / srcW;
    this.texelArr[1] = 1 / srcH;
    this.texelArr[2] = isBalanced ? Math.max(0.76, mood.bloomThreshold) : mood.bloomThreshold;
    this.texelArr[3] = isBalanced ? 0.0 : 1.0;

    // Art Pass 4: 映射第 4~9 层独立氛围 Shader 模式（猫窝与前 3 层保持经典锐利冷暖光）
    let atmoMode = 0;
    if (vfx && !vfx.isCatDen) {
      if (vfx.theme === 'rift') atmoMode = 1;
      else if (vfx.theme === 'tide') atmoMode = 2;
      else if (vfx.theme === 'cocoon') atmoMode = 3;
      else if (vfx.theme === 'observatory') atmoMode = 4;
      else if (vfx.theme === 'belfry') atmoMode = 5;
      else if (vfx.theme === 'dreamcore') atmoMode = 6;
    }
    this.atmoArr[0] = atmoMode;
    this.atmoArr[1] = nowSec;
    this.atmoArr[2] = isBalanced ? 0.55 : 1.0;
    this.atmoArr[3] = vfx?.reduceFlash ? 1.0 : 0.0;

    if (this.vfxLayer && vfx) {
      this.vfxLayer.update(
        vfx.particles,
        vfx.camera,
        vfx.theme,
        vfx.isCatDen,
        nowSec,
        vfx.emitters,
        isBalanced
      );
    }

    this.uniforms?.update();
    this.sceneSource.update();
    this.app.render();
  }

  public destroy(): void {
    this.destroyed = true;
    this.ready = false;
    this.sourceCanvas.style.opacity = '1';
    if (this.vfxLayer) {
      this.vfxLayer.destroy();
      this.vfxLayer = null;
    }
    if (this.sceneTexture) {
      this.sceneTexture.destroy(false);
      this.sceneTexture = null;
    }
    if (this.sceneSource) {
      this.sceneSource.destroy();
      this.sceneSource = null;
    }
    if (this.app) {
      this.app.canvas.remove();
      this.app.destroy(true);
      this.app = null;
    }
    this.sceneSprite = null;
    this.postFilter = null;
    this.uniforms = null;
  }
}
