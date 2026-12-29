import type { CatBlessingId, HeroWeaponId, WeaponEngraveId } from '../types';

export interface WeaponEngraveConfig {
  id: WeaponEngraveId;
  name: string;
  badge: string;
  accent: string;
  desc: string;
  /** 开局注入的轻量克制数值修正（不破坏 Boss TTK 史诗带） */
  dmgMult: number;
  rangeBonus: number;
  fireRateBonus: number;
  critBonus: number;
  moveSpeedBonus: number;
}

export interface CatBlessingConfig {
  id: CatBlessingId;
  name: string;
  icon: string;
  accent: string;
  desc: string;
  /** 当日/本次出征生效的轻量祈愿效果 */
  startShield?: number;
  startFish?: number;
  startKey?: number;
  startMaxHpBonus?: number;
  startMoveSpeedBonus?: number;
}

/** 东翼「淬烬铁匠铺」武器铭刻（Lv.1+ 免费随时切换，打造本命流派） */
export const WEAPON_ENGRAVINGS: WeaponEngraveConfig[] = [
  {
    id: 'keen',
    name: '锋锐古铭',
    badge: '🗡 稳健',
    accent: '#e2be76',
    desc: '出征伤害 +6%、射程/剑气长度 +6%',
    dmgMult: 1.06,
    rangeBonus: 0.06,
    fireRateBonus: 0,
    critBonus: 0,
    moveSpeedBonus: 0
  },
  {
    id: 'ember',
    name: '炽烬余火',
    badge: '🔥 疾速',
    accent: '#e67c46',
    desc: '出征伤害 +4%、攻击速率 +5%',
    dmgMult: 1.04,
    rangeBonus: 0,
    fireRateBonus: 0.05,
    critBonus: 0,
    moveSpeedBonus: 0
  },
  {
    id: 'storm',
    name: '雷引星纹',
    badge: '⚡ 灵动',
    accent: '#9ac5cc',
    desc: '出征暴击率 +5%、移动速度 +5%',
    dmgMult: 1.0,
    rangeBonus: 0,
    fireRateBonus: 0,
    critBonus: 0.05,
    moveSpeedBonus: 0.05
  }
];

/** 西翼「猫神祈愿龛」每日出征猫猫赐福（每日免费祈愿 1 次，可随时在营地查看/重选） */
export const CAT_BLESSINGS: CatBlessingConfig[] = [
  {
    id: 'soft_paw',
    name: '软爪护佑',
    icon: '🛡',
    accent: '#e6c67c',
    desc: '开局自带 1 层环绕圣盾，首战更稳健',
    startShield: 1
  },
  {
    id: 'fish_sense',
    name: '寻鱼敏觉',
    icon: '🐟',
    accent: '#f29e8e',
    desc: '开局额外携带 1 份炙星鱼干，缓解心智侵蚀',
    startFish: 1
  },
  {
    id: 'cat_eye',
    name: '喵灵之瞳',
    icon: '🗝',
    accent: '#8fe6e8',
    desc: '开局额外携带 1 把星铜钥匙，开启秘藏门扉',
    startKey: 1
  },
  {
    id: 'nine_lives',
    name: '九命余温',
    icon: '❤',
    accent: '#d97886',
    desc: '开局生命上限 +15 且移动速度 +4%',
    startMaxHpBonus: 15,
    startMoveSpeedBonus: 0.04
  }
];

export function getWeaponEngraveConfig(id?: WeaponEngraveId | null): WeaponEngraveConfig | null {
  if (!id) return null;
  return WEAPON_ENGRAVINGS.find((e) => e.id === id) ?? null;
}

export function getCatBlessingConfig(id?: CatBlessingId | null): CatBlessingConfig | null {
  if (!id) return null;
  return CAT_BLESSINGS.find((b) => b.id === id) ?? null;
}

export const HERO_WEAPON_LABELS: Record<HeroWeaponId, string> = {
  knight: '艾伦 · 断誓长剑',
  ranger: '琳 · 影羽长弓',
  mage: '索菲亚 · 星泪法杖'
};
