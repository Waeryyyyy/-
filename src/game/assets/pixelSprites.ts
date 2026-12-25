import type { SpriteId, StageThemeId } from '../types';

/**
 * 精致 16-bit 色相偏移调色板（每组材质含高光、中间调、阴影与深紫黑描边）
 */
const PALETTE: Record<string, string> = {
  '.': 'transparent',
  '#': '#110c1e', // 像素深紫黑外描边
  k: '#241b38', // 内层暗阴影 / 头盔缝隙
  W: '#ffffff', // 纯白高光点
  I: '#e8f1ff', // 银白冷光
  S: '#aab8d4', // 精钢中间调
  D: '#636c8c', // 精钢阴影
  d: '#393f59', // 重甲暗部
  F: '#ffd3b6', // 肤色亮面
  f: '#d99375', // 肤色暗面
  Y: '#e8c474', // 暖琥珀古铜亮金
  y: '#b88c42', // 氧化古铜金中间调
  u: '#735221', // 深青铜暗部
  R: '#d94f62', // 古教团暗绯亮面
  r: '#9e2a3b', // 暗绯蜡印中间调
  a: '#591620', // 深酒红暗部
  O: '#e88b45', // 暖烛橙亮面
  o: '#b55622', // 铁锈橙/旧革亮
  T: '#7d563c', // 旧木/皮革中间调
  t: '#4a3122', // 深棕暗部
  G: '#5fd4a0', // 腐苔幽绿高光（收敛荧光）
  g: '#2b8f68', // 幽苔绿中间调
  v: '#164d3a', // 深墨绿阴影
  C: '#8fe6e8', // 清亮冰青（弹幕高可读）
  c: '#3f9ea8', // 氧化青中间调
  B: '#5882bd', // 冷灰宝石蓝亮面
  b: '#2b4770', // 深海蓝阴影
  P: '#b888d4', // 幽邃暗紫高光（去霓虹）
  p: '#6b3d8f', // 暗紫中间调
  m: '#3a2052', // 深渊暗紫阴影
  n: '#211330', // 黑紫阴影
  L: '#d4c3b0', // 狸花猫浅银棕毛
  l: '#9c8876', // 狸花猫灰棕毛
  z: '#4a3d36', // 狸花猫深虎斑纹
  E: '#9ee356', // 橄榄绿猫眼
  N: '#ff94ad', // 粉嫩猫鼻/内耳
  // A+C 古教团板岩扩展材质色（低饱和高级感）
  h: '#2c303a', // 深铁灰猎帽/风衣暗部
  H: '#4a505e', // 暗铁灰亮面
  q: '#5a4a42', // 炭褐旧风衣/皮甲
  w: '#d9cfbc', // 泛黄羊皮/骨灰白亮面
  U: '#a39682', // 羊皮/骨灰白阴影
  e: '#255259', // 墨青古铜法袍暗面
  x: '#3f7f87'  // 氧化铜绿法袍高光
};

interface SpriteMatrix {
  rows: string[];
}

/**
 * 高细节 16-bit 点阵精灵定义
 * 角色 20x22，怪物 18x16 ~ 24x24，Boss 30x30
 */
const SPRITE_MATRICES: Record<SpriteId, SpriteMatrix> = {
  // === 英雄1：断誓守夜人 · 艾伦 (20x22, 宽檐暗铁猎帽 + 铁面面罩 + 琥珀肩灯 + 炭褐长风衣) ===
  hero_knight_0: {
    rows: [
      '......######........',
      '.....#HHHHhh#.......',
      '....#Hhhhhhh#.......',
      '....#qqYYYYq#.......',
      '..###HHHHHHhhh###...',
      '.#HHHHHHHHhhhhhh#...',
      '..###H#SSDD#H###....',
      '....#S#kDDk#D#......',
      '....#S#kYYk#D#......',
      '....#S#kkkk#D#......',
      '....##qyyyyq##......',
      '..#Y##qHHHHq###.....',
      '.#OOW#qqqqqqq#h#....',
      '..#u##qH#qq#H#h#....',
      '....#qqq#yy#qqq#....',
      '....#hh#qqqq#hh#....',
      '....#hh#h##h#hh#....',
      '....#h#..##..#h#....',
      '....#T#......#t#....',
      '....###......###....',
      '....................',
      '....................'
    ]
  },
  hero_knight_1: {
    rows: [
      '....................',
      '......######........',
      '.....#HHHHhh#.......',
      '....#Hhhhhhh#.......',
      '....#qqYYYYq#.......',
      '..###HHHHHHhhh###...',
      '.#HHHHHHHHhhhhhh#...',
      '..###H#SSDD#H###....',
      '....#S#kDDk#D#......',
      '....#S#kYYk#D#......',
      '....#S#kkkk#D#......',
      '....##qyyyyq##......',
      '..#O##qHHHHq###.....',
      '.#YYW#qqqqqqq#h#....',
      '..#u##qH#qq#H#h#....',
      '....#qqq#yy#qqq#....',
      '....#hh#qqqq#hh#....',
      '.....#h##hh##h#.....',
      '.....#T#.##.#t#.....',
      '.....###....###.....',
      '....................',
      '....................'
    ]
  },

  // === 英雄2：鸦羽斥候 · 琳 (20x22, 骨灰兜帽 + 暗银鸟喙面罩 + 暗绯围巾 + 骨灰短披肩) ===
  hero_ranger_0: {
    rows: [
      '.....#####..........',
      '...##wwwww##........',
      '..#UUwwwwwUU#.......',
      '..#UwwUUUwww#.......',
      '..#Uw#SSDD###.......',
      '..#Uw#S#kSSS##......',
      '..#Uw#S#WSSDD#......',
      '..#UU#DDDD##........',
      '...##RRRRrr##.......',
      '..#rRRRRRRaa#.......',
      '..#a#rrwwrr#q#......',
      '..#w#wwUUww#U#......',
      '..#U#q#qq#q#U#......',
      '..#U#h#yy#h#q#......',
      '...##h#qq#h##.......',
      '.....#t#.#T#........',
      '.....#T#.#t#........',
      '....#tt#.#TT#.......',
      '....#TT#..###.......',
      '....###.............',
      '....................',
      '....................'
    ]
  },
  hero_ranger_1: {
    rows: [
      '....................',
      '.....#####..........',
      '...##wwwww##........',
      '..#UUwwwwwUU#.......',
      '..#UwwUUUwww#.......',
      '..#Uw#SSDD###.......',
      '..#Uw#S#kSSS##......',
      '..#Uw#S#WSSDD#......',
      '..#UU#DDDD##........',
      '...##RRRRrr##.......',
      '..#rRRRRRRaa#.......',
      '..#a#rrwwrr#q#......',
      '..#w#wwUUww#U#......',
      '..#U#q#qq#q#U#......',
      '..#U#h#yy#h#q#......',
      '...##h#qq#h##.......',
      '.....#t##T#.........',
      '.....#T##t#.........',
      '.....#TT#TT#........',
      '.....###.###........',
      '....................',
      '....................'
    ]
  },

  // === 英雄3：盲卷抄经僧 · 索菲亚 (20x22, 羊皮裹头巾 + 垂布眼带 + 墨青古铜法袍) ===
  hero_mage_0: {
    rows: [
      '.....######.........',
      '...##wwwwww##.......',
      '..#UUwwUUwwUU#......',
      '..#wwUUUUwwUU#......',
      '..#UU#wwww#UU#......',
      '..#w#UUUUUU#w#......',
      '..#U#wwFFww#U#......',
      '..#w#UUffUU#U#......',
      '..###FffffF###......',
      '....#yyyyyy#........',
      '...#xeexxee#........',
      '..#xx#yYYy#e#.......',
      '..#ee#exxe#e#.......',
      '..#ee#yYYy#e#.......',
      '..#xx#exxe#x#.......',
      '..#ee#exxe#e#.......',
      '..#hh#yYYy#h#.......',
      '...#h#eeee#h#.......',
      '...#t#....#t#.......',
      '...###....###.......',
      '....................',
      '....................'
    ]
  },
  hero_mage_1: {
    rows: [
      '....................',
      '.....######.........',
      '...##wwwwww##.......',
      '..#UUwwUUwwUU#......',
      '..#wwUUUUwwUU#......',
      '..#UU#wwww#UU#......',
      '..#w#UUUUUU#w#......',
      '..#U#wwFFww#U#......',
      '..#w#UUffUU#U#......',
      '..###FffffF###......',
      '....#yyyyyy#........',
      '...#xeexxee#........',
      '..#xx#yYYy#e#.......',
      '..#ee#exxe#e#.......',
      '..#ee#yYYy#e#.......',
      '..#xx#exxe#x#.......',
      '..#ee#exxe#e#.......',
      '..#hh#yYYy#h#.......',
      '....#t#..#t#........',
      '....###..###........',
      '....................',
      '....................'
    ]
  },

  // === 怪物1：毒液史莱姆 (18x16) ===
  slime_0: {
    rows: [
      '..................',
      '.....########.....',
      '...##GGGGGGGG##...',
      '..#GGWWGGGGgggg#..',
      '.#GGWWGGGGgggggg#.',
      '.#GGGGGGgCCggggv#.',
      '#GGG#kGGGG#kGGGGv#',
      '#GGG#WGGGG#WGGGGv#',
      '#GGGGGGGGggggggvv#',
      '#GGGGggggggggvvvv#',
      '#gggggvvvvvvvvvvv#',
      '.#vvvvvvvvvvvvvv#.',
      '..##############..',
      '..................',
      '..................',
      '..................'
    ]
  },
  slime_1: {
    rows: [
      '..................',
      '..................',
      '..................',
      '....##########....',
      '..##GGGGGGGGGG##..',
      '.#GGWWGGGGgggggg#.',
      '#GGWWGGGGCCgggggv#',
      '#GG#kGGGG#kGGGGvv#',
      '#GG#WGGGG#WGGGGvv#',
      '#GGGGggggggggvvvv#',
      '#ggggvvvvvvvvvvvv#',
      '#vvvvvvvvvvvvvvvv#',
      '.################.',
      '..................',
      '..................',
      '..................'
    ]
  },

  // === 怪物2：暗夜血蝠 (22x16) ===
  bat_0: {
    rows: [
      '.##................##.',
      '#PP##............##PP#',
      '#PppP##..####..##PppP#',
      '#PppmPP##PppP##PPmppP#',
      '.#pmmPPppPppPppPPmmp#.',
      '.#m##mmPPRkkRPPmm##m#.',
      '..#...#ppPWWPpp#...#..',
      '......#ppWWWWpp#......',
      '.......#ppmmpp#.......',
      '........######........',
      '......................',
      '......................',
      '......................',
      '......................',
      '......................',
      '......................'
    ]
  },
  bat_1: {
    rows: [
      '......................',
      '......................',
      '........######........',
      '.......#PppppP#.......',
      '......#PPRkkRPP#......',
      '.....##ppPWWPpp##.....',
      '...##PPppWWWWppPP##...',
      '.##Pppmm#pppp#mmppP##.',
      '#Ppmm###.####.###mmpP#',
      '#Pm##............##mP#',
      '.##................##.',
      '......................',
      '......................',
      '......................',
      '......................',
      '......................'
    ]
  },

  // === 怪物3：骸骨士兵 (18x22) ===
  skeleton_0: {
    rows: [
      '.....########.....',
      '....#IIIIIIII#....',
      '...#IIWWWWSSSD#...',
      '...#ISkkkkSSkD#...',
      '...#ISkGGkSSkD#...',
      '...#ISkkkkSSSD#...',
      '....#IISSSSSD#....',
      '.....#I#I#I#D#....',
      '....##########....',
      '...#r#II#DD#S##...',
      '..#ra#SS#II#SS#I#.',
      '..#a.#II#SS#DD#I#.',
      '.....#DD#II#..#S#.',
      '......######..#S#.',
      '......#I##I#..#y#.',
      '......#S##S#...#..',
      '......#D##D#......',
      '.....#II##II#.....',
      '.....#DD##DD#.....',
      '.....###..###.....',
      '..................',
      '..................'
    ]
  },
  skeleton_1: {
    rows: [
      '.....########.....',
      '....#IIIIIIII#....',
      '...#IIWWWWSSSD#...',
      '...#ISkkkkSSkD#...',
      '...#ISkGGkSSkD#...',
      '...#ISkkkkSSSD#...',
      '....#IISSSSSD#....',
      '.....#I#I#I#D#....',
      '....##########....',
      '...#r#II#DD#S##...',
      '..#ra#SS#II#SS#I#.',
      '.....#II#SS#DD#I#.',
      '.....#DD#II#..#S#.',
      '......######..#S#.',
      '.....#I#..#I#.#y#.',
      '.....#S#..#S#..#..',
      '....#DD#..#DD#....',
      '....#II#..#II#....',
      '....###....###....',
      '..................',
      '..................',
      '..................'
    ]
  },

  // === 怪物5：执灯侍僧 (18x22，兜帽下绿灯眼，手持不灭绿灯) ===
  acolyte_0: {
    rows: [
      '......######......',
      '....##pppppp##....',
      '...#pppppppppp#...',
      '..#ppppmmmmpppp#..',
      '..#ppm#....#mpp#..',
      '..#ppm#.EE.#mpp#..',
      '..#pppm#..#mpp#...',
      '...#ppmmmmmmpp#...',
      '..#pppppppppppp#..',
      '..#pppppppppp#G#..',
      '..#ppppppppp#GGg#.',
      '..#ppppppppp#Gg#..',
      '..#pppppppppp#y#..',
      '..#pppppppppppp#..',
      '..#pmppppppppmp#..',
      '...#pppppppppp#...',
      '...#pppppppppp#...',
      '...#pppppppppp#...',
      '..#pppppppppppp#..',
      '..#mmmmmmmmmmmm#..',
      '..##############..',
      '..................'
    ]
  },
  acolyte_1: {
    rows: [
      '......######......',
      '....##pppppp##....',
      '...#pppppppppp#...',
      '..#ppppmmmmpppp#..',
      '..#ppm#....#mpp#..',
      '..#ppm#.EE.#mpp#..',
      '..#pppm#..#mpp#...',
      '...#ppmmmmmmpp#...',
      '..#pppppppppppp#..',
      '..#pppppppppp#W#..',
      '..#ppppppppp#WWg#.',
      '..#ppppppppp#Gg#..',
      '..#pppppppppp#y#..',
      '..#pppppppppppp#..',
      '..#pmppppppppmp#..',
      '..#pppppppppppp#..',
      '...#pppppppppp#...',
      '..#pppppppppppp#..',
      '..#pppppppppppp#..',
      '..#mmmmmmmmmmmm#..',
      '..##############..',
      '..................'
    ]
  },

  // === 怪物4：黑铁重骑 (24x24) ===
  knight_0: {
    rows: [
      '....##............##....',
      '...#II#..######..#II#...',
      '...#SS#.#DDDDDD#.#SS#...',
      '....#S##DDSSSSDD##S#....',
      '.....#DDSSSSSSSSDD#.....',
      '.....#D#kkkkkkkk#D#.....',
      '.....#DkRRkWWkRRkD#.....',
      '.....#D#kkkkkkkk#D#.....',
      '......##DDSSSSDD##......',
      '..######YYYYYYYY######..',
      '.#SSDDSS#DDDDDD#SSDDSS#.',
      '.#SDddSS#DrYYrD#SSddDS#.',
      '.#DDddDD#DrrrrD#DDddDD#.',
      '.#d#DD#d#DaaaaD#d#DD#d#.',
      '.#d#YY#d#DDDDDD#d#YY#d#.',
      '.#d#SS#d#dddddd#d#SS#d#.',
      '..#####.#DD##DD#.#####..',
      '........#SS##SS#........',
      '........#DD##DD#........',
      '........#dd##dd#........',
      '.......#DDD##DDD#.......',
      '.......####..####.......',
      '........................',
      '........................'
    ]
  },
  knight_1: {
    rows: [
      '....##............##....',
      '...#II#..######..#II#...',
      '...#SS#.#DDDDDD#.#SS#...',
      '....#S##DDSSSSDD##S#....',
      '.....#DDSSSSSSSSDD#.....',
      '.....#D#kkkkkkkk#D#.....',
      '.....#DkRRkWWkRRkD#.....',
      '.....#D#kkkkkkkk#D#.....',
      '......##DDSSSSDD##......',
      '..######YYYYYYYY######..',
      '.#SSDDSS#DDDDDD#SSDDSS#.',
      '.#SDddSS#DrYYrD#SSddDS#.',
      '.#DDddDD#DrrrrD#DDddDD#.',
      '.#d#DD#d#DaaaaD#d#DD#d#.',
      '.#d#YY#d#DDDDDD#d#YY#d#.',
      '..#####.#dddddd#.#####..',
      '........#DD##DD#........',
      '.......#SS#..#SS#.......',
      '.......#DD#..#DD#.......',
      '......#dd#....#dd#......',
      '......#DD#....#DD#......',
      '......###......###......',
      '........................',
      '........................'
    ]
  },

  // === Boss：深渊死神 · 卡尔萨斯 (28x28) ===
  boss_reaper_0: {
    rows: [
      '...........######...........',
      '.........##PPPPPP##.........',
      '........#PPppppppmm#........',
      '.......#Ppp######ppm#.......',
      '......#Pp#IIIIIIII#pm#......',
      '......#p#IIkkkkkkII#m#......',
      '......#p#IkPPkkPPkI#m#......',
      '......#p#IkRWkkWRkI#m#......',
      '......#m#IIkkkkkkII#n#......',
      '.......##m#IIIIII#m##.......',
      '....#####m##SSSS##m#####....',
      '..##WWWWII#ppCCpp#mmpppp##..',
      '.#WWIIIIII#pCWWCp#mppppmmm#.',
      '#WIISSS###p#pCCp#m#mmnnnnnn#',
      '#IS##....#p#mmmm#m#.#nnnnn#.',
      '##.......#p#mmmm#m#..#nnnn#.',
      '.........#p#mmmm#m#...####..',
      '........#pp#nnnn#mm#........',
      '........#p#nnnnnn#m#........',
      '.......#pp#nnnnnn#mm#.......',
      '.......#p#nn#nn#nn#m#.......',
      '......#pp#n#....#n#mm#......',
      '......#m#n#......#n#m#......',
      '.....#mm##........##mm#.....',
      '.....###............###.....',
      '............................',
      '............................',
      '............................'
    ]
  },
  // === Boss 1：司钟修道士 · 莫尔斯 (28x28，黑袍司钟人 + 背负古铜破钟 + 燃蜡提灯) ===
  boss_bell_0: {
    rows: [
      '..........########..........',
      '........##YYYYyyyy##........',
      '.......#YYWWWWYYYYuu#.......',
      '......#YYyyYYYYyyYYuu#......',
      '......#Yy###dddd###uu#......',
      '.....#YY#ddkIIIIkdd#uu#.....',
      '.....#y#d#kCCkkCCk#d#u#.....',
      '.....#y#d#kWWkkWWk#d#u#.....',
      '.....#u#d##kkkkkk##d#u#.....',
      '....##u#dd#YYYYYY#dd#u##....',
      '...#YY#ddd#yrrrrry#ddd#u#...',
      '..#YY#dddd#yaaaaay#ddd#OO#..',
      '.#yy#ddkk#d#rrrrr#d#kk#YYO#.',
      '.#u#ddkkk#d#YYYYY#d#kk#WYO#.',
      '.###dkkk#dd#rrrrr#dd#k#ooo#.',
      '....#kk#dd##aaaaa##dd#..#...',
      '....#dd#d#..#####..#d#......',
      '....#dd#d#..#yyy#..#d#......',
      '...#ddd#d#..#YYY#..#d#......',
      '...#dd#dd#..#uuu#..#dd#.....',
      '...#kk#dd#...###...#dd#.....',
      '...#dd#k#..........#k#......',
      '..#ddd#d#..........#d#......',
      '..#kkkk#............##......',
      '..######....................',
      '............................',
      '............................',
      '............................'
    ]
  },
  boss_bell_1: {
    rows: [
      '............................',
      '..........########..........',
      '........##YYYYyyyy##........',
      '.......#YYWWWWYYYYuu#.......',
      '......#YYyyYYYYyyYYuu#......',
      '......#Yy###dddd###uu#......',
      '.....#YY#ddkIIIIkdd#uu#.....',
      '.....#y#d#kCCkkCCk#d#u#.....',
      '.....#y#d#kWWkkWWk#d#u#.....',
      '.....#u#d##kkkkkk##d#u#.....',
      '....##u#dd#YYYYYY#dd#u##....',
      '...#YY#ddd#yrrrrry#ddd#OO#..',
      '..#YY#dddd#yaaaaay#ddd#WYO#.',
      '.#yy#ddkk#d#rrrrr#d#kk#YYO#.',
      '.#u#ddkkk#d#YYYYY#d#kk#ooo#.',
      '.###dkkk#dd#rrrrr#dd#k..#...',
      '....#kk#dd##aaaaa##dd#......',
      '....#dd#d#..#####..#d#......',
      '....#dd#d#..#yyy#..#d#......',
      '...#ddd#d#..#YYY#..#d#......',
      '...#dd#dd#..#uuu#..#dd#.....',
      '...#kk#dd#...###...#dd#.....',
      '...#dd#k#..........#k#......',
      '..#ddd#d#..........#d#......',
      '..#kkkk#............##......',
      '..######....................',
      '............................',
      '............................'
    ]
  },

  // === Boss 2：寒霜圣骸大领主 · 维克托 (28x28，冰蓝王冠 + 霜白披风 + 寒晶巨盾) ===
  boss_warden_0: {
    rows: [
      '......##...####...##........',
      '.....#CC###CCCC###CC#.......',
      '......#CWWCCCCCCWWC#........',
      '......#cCCIIIIIIICc#........',
      '......#IIISSSSSSSSD#........',
      '.....#IIS#kkkkkkkkSD#.......',
      '.....#IS#kCCkkkkCCkD#.......',
      '.....#IS#kWWkkkkWWkD#.......',
      '.....#ID#kCCkkkkCCkD#.......',
      '....##DD##kkkkkkkk##DD##....',
      '..##CCCC#ISSSSSSSSI#WWWW##..',
      '.#CCWWWW#IS#BBBB#SI#WIIIIW#.',
      '.#cCBBBC#SD#BWWB#SD#ISSSSD#.',
      '#CCBBBCC#SD#BWWB#SD#IDDDDD#.',
      '#cBWWBBc#DD#BBBB#DD#ISSSSD#.',
      '#cBWWBBc##d#IIII#d##IDDDDD#.',
      '.#cBBBc#..#d#CC#d#..#DDDD#..',
      '.#ccbcc#..#d#cc#d#..#SSSS#..',
      '..#bbb#...#d#CC#d#...####...',
      '..#bbb#..#dd#..#dd#.........',
      '...###...#SS#..#SS#.........',
      '.........#DD#..#DD#.........',
      '........#DDD#..#DDD#........',
      '........####....####........',
      '............................',
      '............................',
      '............................',
      '............................'
    ]
  },
  boss_warden_1: {
    rows: [
      '............................',
      '......##...####...##........',
      '.....#CC###CCCC###CC#.......',
      '......#CWWCCCCCCWWC#........',
      '......#cCCIIIIIIICc#........',
      '......#IIISSSSSSSSD#........',
      '.....#IIS#kkkkkkkkSD#.......',
      '.....#IS#kCCkkkkCCkD#.......',
      '.....#IS#kWWkkkkWWkD#.......',
      '.....#ID#kCCkkkkCCkD#.......',
      '....##DD##kkkkkkkk##DD##....',
      '..##CCCC#ISSSSSSSSI#WWWW##..',
      '.#CCWWWW#IS#BBBB#SI#WIIIIW#.',
      '.#cCBBBC#SD#BWWB#SD#ISSSSD#.',
      '#CCBBBCC#SD#BWWB#SD#IDDDDD#.',
      '#cBWWBBc#DD#BBBB#DD#ISSSSD#.',
      '#cBWWBBc##d#IIII#d##IDDDDD#.',
      '.#cBBBc#..#d#CC#d#..#DDDD#..',
      '.#ccbcc#..#d#cc#d#..#SSSS#..',
      '..#bbb#...#d#CC#d#...####...',
      '..#bbb#...#dd##dd#..........',
      '...###....#SS##SS#..........',
      '..........#DD##DD#..........',
      '..........####.###..........',
      '............................',
      '............................',
      '............................',
      '............................'
    ]
  },

  // === Boss 4（无尽终局）：尤格之瞳 · 投影 (28x28，巨大悬浮紫红古神巨眼 + 金纹触须) ===
  boss_eye_0: {
    rows: [
      '.....###....####....###.....',
      '....#pm#..##PPPP##..#mp#....',
      '...#p#..##PPWWWWPP##..#p#...',
      '..#m#.##PPIIIIIIIIPP##.#m#..',
      '..##.#PPIIWWPPPPWWIIPP#.##..',
      '....#PIWIIP#YYYY#PIIWIP#....',
      '...#PIWWIP#yYRRyy#PIWWIP#...',
      '...#PIIIP#YYRWWYY#PIIIP#....',
      '..#PPIIIP#YRWkkWRY#PIIIPP#..',
      '..#PpIIIP#YRWkkWRY#PIIIpP#..',
      '..#PpIIIP#YYRWWYY#PIIIpP#...',
      '...#PpIIIP#yYRRyy#PIIIpP#...',
      '...#mmPIIIP#YYYY#PIIIPmm#...',
      '....#mmPPIIIPPPPIIIPPmm#....',
      '.....##mmPPPPPPPPPPmm##.....',
      '....#p#nn##mmmmmm##nn#p#....',
      '...#pm#n#.#p#nn#p#.#n#mp#...',
      '..#mm#n#..#m#..#m#..#n#mm#..',
      '..#n#.#...#n#..#n#...#.#n#..',
      '.#nn#.....##....##.....#nn#.',
      '.###....................###.',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................'
    ]
  },
  boss_eye_1: {
    rows: [
      '............................',
      '.....###....####....###.....',
      '....#pm#..##PPPP##..#mp#....',
      '...#p#..##PPWWWWPP##..#p#...',
      '..#m#.##PPIIIIIIIIPP##.#m#..',
      '..##.#PPIIWWPPPPWWIIPP#.##..',
      '....#PIWIIP#YYYY#PIIWIP#....',
      '...#PIWWIP#yYRRyy#PIWWIP#...',
      '...#PIIIP#YYRWWYY#PIIIP#....',
      '..#PPIIIP#YRWkkWRY#PIIIPP#..',
      '..#PpIIIP#YRWkkWRY#PIIIpP#..',
      '..#PpIIIP#YYRWWYY#PIIIpP#...',
      '...#PpIIIP#yYRRyy#PIIIpP#...',
      '...#mmPIIIP#YYYY#PIIIPmm#...',
      '....#mmPPIIIPPPPIIIPPmm#....',
      '.....##mmPPPPPPPPPPmm##.....',
      '...#p#nn##mmmmmm##nn#p#.....',
      '..#pm#n#..#p#nn#p#..#n#mp#..',
      '.#mm#n#...#m#..#m#...#n#mm#.',
      '.#n#.#....#n#..#n#....#.#n#.',
      '.###......##....##......###.',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................'
    ]
  },

  // === Boss 5（潮汐回廊）：溺海唱诗长 · 塞壬娜 (28x28 回退精灵) ===
  boss_sirena_0: {
    rows: [
      '...........##YY##...........',
      '........##Y#YIIY#Y##........',
      '......#Y#I#Y#II#Y#I#Y#......',
      '.....#Y#I#Y##cc##Y#I#Y#.....',
      '....#Y#I###cccccc###I#Y#....',
      '....#Y###ccWWWWWWcc###Y#....',
      '....###ccW#cIIIIc#Wcc###....',
      '.....##ccW#cWWWWc#Wcc##.....',
      '......##cWWccccccWWc##......',
      '....###cc#mYYYYYYm#cc###....',
      '..##cc#ccc#mmRRmm#ccc#cc##..',
      '.#WW##cccc#mmRRmm#cccc##WW#.',
      '.#cc#ccccc#mYRRmY#ccccc#cc#.',
      '..###ccccc#mYRRmY#ccccc###..',
      '.....#cccc#mYRRmY#cccc#.....',
      '....#ccccc#mYRRmY#ccccc#....',
      '....#ccccc#mmRRmm#ccccc#....',
      '...#cccccc#mmRRmm#cccccc#...',
      '...#cIIccc#mmRRmm#cccIIc#...',
      '..#ccIIIIcc#mRRm#ccIIIIcc#..',
      '..#ccc##ccc#mRRm#ccc##ccc#..',
      '..##cc..#cc#mRRm#cc#..cc##..',
      '...##....#c##mm##c#....##...',
      '..........#..##..#..........',
      '....##................##....',
      '...#II#..............#II#...',
      '....##................##....',
      '............................'
    ]
  },
  boss_sirena_1: {
    rows: [
      '............................',
      '...........##YY##...........',
      '........##Y#YIIY#Y##........',
      '......#Y#I#Y#II#Y#I#Y#......',
      '.....#Y#I#Y##cc##Y#I#Y#.....',
      '....#Y#I###cccccc###I#Y#....',
      '....#Y###ccWWWWWWcc###Y#....',
      '....###ccW#cIIIIc#Wcc###....',
      '.....##ccW#cWWWWc#Wcc##.....',
      '......##cWWccIIccWWc##......',
      '....###cc#mYYYYYYm#cc###....',
      '.##ccc#ccc#mmRRmm#ccc#ccc##.',
      '#WW###cccc#mmRRmm#cccc###WW#',
      '.##.#ccccc#mYRRmY#ccccc#.##.',
      '.....#cccc#mYRRmY#cccc#.....',
      '....#ccccc#mYRRmY#ccccc#....',
      '...#cccccc#mYRRmY#cccccc#...',
      '...#cccccc#mmRRmm#cccccc#...',
      '..#ccIIccc#mmRRmm#cccIIcc#..',
      '..#ccIIIIcc#mRRm#ccIIIIcc#..',
      '..#ccc##ccc#mRRm#ccc##ccc#..',
      '...#cc..#cc#mRRm#cc#..cc#...',
      '....#....#c##mm##c#....#....',
      '..........#..##..#..........',
      '...##..................##...',
      '..#II#................#II#..',
      '...##..................##...',
      '............................'
    ]
  },

  // === Boss 6（沉眠之茧）：茧壳织梦者 · 玛拉 (28x28 回退精灵) ===
  boss_mara_0: {
    rows: [
      '..........##YYYY##..........',
      '.......##Y##pppp##Y##.......',
      '.....##Y#ppYYYYYYpp#Y##.....',
      '....#Y#pp#YWWWWWWY#pp#Y#....',
      '...#Y#p#Y#WWppppWW#Y#p#Y#...',
      '..#Y#p#Y#Wp#YYYY#pW#Y#p#Y#..',
      '.#Y#p#Y#Wp#YWWWWY#pW#Y#p#Y#.',
      '.#Y#p##Wp#Y#Y##Y#Y#pW##p#Y#.',
      '..##Y#Wp##YYYYYYYY##pW#Y##..',
      '...##Wp#pp#mYYYYm#pp#pW##...',
      '..##pp#ppp#mmYYmm#ppp#pp##..',
      '.#YY##pppp#mmYYmm#pppp##YY#.',
      '.#pp#ppppp#mYWWYm#ppppp#pp#.',
      '..###ppppp#mYWWYm#ppppp###..',
      '.....#pppp#mYWWYm#pppp#.....',
      '....#ppppp#mYWWYm#ppppp#....',
      '....#ppppp#mmYYmm#ppppp#....',
      '...#pppppp#mmYYmm#pppppp#...',
      '...#pYYppp#mmYYmm#pppYYp#...',
      '..#ppYYYYpp#mYYm#ppYYYYpp#..',
      '..#ppp##ppp#mYYm#ppp##ppp#..',
      '..##pp..#pp#mYYm#pp#..pp##..',
      '...##....#p##mm##p#....##...',
      '..........#..##..#..........',
      '....##................##....',
      '...#YY#..............#YY#...',
      '....##................##....',
      '............................'
    ]
  },
  boss_mara_1: {
    rows: [
      '............................',
      '..........##YYYY##..........',
      '.......##Y##pppp##Y##.......',
      '.....##Y#ppYYYYYYpp#Y##.....',
      '....#Y#pp#YWWWWWWY#pp#Y#....',
      '...#Y#p#Y#WWppppWW#Y#p#Y#...',
      '..#Y#p#Y#Wp#YYYY#pW#Y#p#Y#..',
      '.#Y#p#Y#Wp#YWWWWY#pW#Y#p#Y#.',
      '.#Y#p##Wp#Y#YWWY#Y#pW##p#Y#.',
      '..##Y#Wp##YYYYYYYY##pW#Y##..',
      '...##Wp#pp#mYYYYm#pp#pW##...',
      '.##ppp#ppp#mmYYmm#ppp#ppp##.',
      '#YY###pppp#mmYYmm#pppp###YY#',
      '.##.#ppppp#mYWWYm#ppppp#.##.',
      '.....#pppp#mYWWYm#pppp#.....',
      '....#ppppp#mYWWYm#ppppp#....',
      '...#pppppp#mYWWYm#pppppp#...',
      '...#pppppp#mmYYmm#pppppp#...',
      '..#ppYYppp#mmYYmm#pppYYpp#..',
      '..#ppYYYYpp#mYYm#ppYYYYpp#..',
      '..#ppp##ppp#mYYm#ppp##ppp#..',
      '...#pp..#pp#mYYm#pp#..pp#...',
      '....#....#p##mm##p#....#....',
      '..........#..##..#..........',
      '...##..................##...',
      '..#YY#................#YY#..',
      '...##..................##...',
      '............................'
    ]
  },
  boss_august_0: {
    rows: [
      '..........##YYYY##..........',
      '.......##Y##pppp##Y##.......',
      '.....##Y#ppYYYYYYpp#Y##.....',
      '....#Y#pp#YWWWWWWY#pp#Y#....',
      '...#Y#p#Y#WWppppWW#Y#p#Y#...',
      '..#Y#p#Y#Wp#YYYY#pW#Y#p#Y#..',
      '.#Y#p#Y#Wp#YWWWWY#pW#Y#p#Y#.',
      '..##Y#Wp##YYYYYYYY##pW#Y##..',
      '...##Wp#pp#mYYYYm#pp#pW##...',
      '..#ppYYppp#mmYYmm#pppYYpp#..',
      '...#pp..#pp#mYYm#pp#..pp#...',
      '..........#..##..#..........'
    ]
  },
  boss_august_1: {
    rows: [
      '..........##YYYY##..........',
      '.......##Y##pppp##Y##.......',
      '.....##Y#ppYYYYYYpp#Y##.....',
      '....#Y#pp#YWWWWWWY#pp#Y#....',
      '...#Y#p#Y#WWppppWW#Y#p#Y#...',
      '..#Y#p#Y#Wp#YYYY#pW#Y#p#Y#..',
      '.#Y#p#Y#Wp#YWWWWY#pW#Y#p#Y#.',
      '..##Y#Wp##YYYYYYYY##pW#Y##..',
      '...##Wp#pp#mYYYYm#pp#pW##...',
      '..#ppYYYYpp#mYYm#ppYYYYpp#..',
      '...#pp..#pp#mYYm#pp#..pp#...',
      '..........#..##..#..........'
    ]
  },
  boss_chorus_0: {
    rows: [
      '..........##YYYY##..........',
      '.......##Y##pppp##Y##.......',
      '.....##Y#ppYYYYYYpp#Y##.....',
      '....#Y#pp#YWWWWWWY#pp#Y#....',
      '...#Y#p#Y#WWppppWW#Y#p#Y#...',
      '..#Y#p#Y#Wp#YYYY#pW#Y#p#Y#..',
      '.#Y#p#Y#Wp#YWWWWY#pW#Y#p#Y#.',
      '..##Y#Wp##YYYYYYYY##pW#Y##..',
      '...##Wp#pp#mYYYYm#pp#pW##...',
      '..#ppYYppp#mmYYmm#pppYYpp#..',
      '...#pp..#pp#mYYm#pp#..pp#...',
      '..........#..##..#..........'
    ]
  },
  boss_chorus_1: {
    rows: [
      '..........##YYYY##..........',
      '.......##Y##pppp##Y##.......',
      '.....##Y#ppYYYYYYpp#Y##.....',
      '....#Y#pp#YWWWWWWY#pp#Y#....',
      '...#Y#p#Y#WWppppWW#Y#p#Y#...',
      '..#Y#p#Y#Wp#YYYY#pW#Y#p#Y#..',
      '.#Y#p#Y#Wp#YWWWWY#pW#Y#p#Y#.',
      '..##Y#Wp##YYYYYYYY##pW#Y##..',
      '...##Wp#pp#mYYYYm#pp#pW##...',
      '..#ppYYYYpp#mYYm#ppYYYYpp#..',
      '...#pp..#pp#mYYm#pp#..pp#...',
      '..........#..##..#..........'
    ]
  },
  boss_mother_0: {
    rows: [
      '..........##YYYY##..........',
      '.......##Y##pppp##Y##.......',
      '.....##Y#ppYYYYYYpp#Y##.....',
      '....#Y#pp#YWWWWWWY#pp#Y#....',
      '...#Y#p#Y#WWppppWW#Y#p#Y#...',
      '..#Y#p#Y#Wp#YYYY#pW#Y#p#Y#..',
      '.#Y#p#Y#Wp#YWWWWY#pW#Y#p#Y#.',
      '..##Y#Wp##YYYYYYYY##pW#Y##..',
      '...##Wp#pp#mYYYYm#pp#pW##...',
      '..#ppYYppp#mmYYmm#pppYYpp#..',
      '...#pp..#pp#mYYm#pp#..pp#...',
      '..........#..##..#..........'
    ]
  },
  boss_mother_1: {
    rows: [
      '..........##YYYY##..........',
      '.......##Y##pppp##Y##.......',
      '.....##Y#ppYYYYYYpp#Y##.....',
      '....#Y#pp#YWWWWWWY#pp#Y#....',
      '...#Y#p#Y#WWppppWW#Y#p#Y#...',
      '..#Y#p#Y#Wp#YYYY#pW#Y#p#Y#..',
      '.#Y#p#Y#Wp#YWWWWY#pW#Y#p#Y#.',
      '..##Y#Wp##YYYYYYYY##pW#Y##..',
      '...##Wp#pp#mYYYYm#pp#pW##...',
      '..#ppYYYYpp#mYYm#ppYYYYpp#..',
      '...#pp..#pp#mYYm#pp#..pp#...',
      '..........#..##..#..........'
    ]
  },

  // === R8 6 种新怪物 16x16 兜底精灵 ===
  drowned_acolyte_0: {
    rows: [
      '.....######.....',
      '...##bbbbbb##...',
      '..#bbCCbbCCbb#..',
      '..#b#......#b#..',
      '..#b#.CC.CC#b#..',
      '...#b######b#...',
      '..#bbbbbbbb#C#..',
      '..#bbCbbbb#CWC#.',
      '..#bbbbbbb#CC#..',
      '..#bbbbbbbbbb#..',
      '...#bbbbbbbb#...',
      '...#bb#bb#bb#...',
      '..#bbb#bb#bbb#..',
      '..#bbbbbbbbbb#..',
      '...##########...',
      '................'
    ]
  },
  drowned_acolyte_1: {
    rows: [
      '.....######.....',
      '...##bbbbbb##...',
      '..#bbCCbbCCbb#..',
      '..#b#......#b#..',
      '..#b#.WW.WW#b#..',
      '...#b######b#...',
      '..#bbbbbbbb#W#..',
      '..#bbCbbbb#WWC#.',
      '..#bbbbbbb#CC#..',
      '..#bbbbbbbbbb#..',
      '..#bbbbbbbbbb#..',
      '...#bb#bb#bb#...',
      '..#bbb#bb#bbb#..',
      '..#bbbbbbbbbb#..',
      '...##########...',
      '................'
    ]
  },
  silk_skeleton_0: {
    rows: [
      '....########....',
      '...#WWWWWWWW#...',
      '..#WWkkWWkkWW#..',
      '..#WWYYWWYYWW#..',
      '...#WWWWWWWW#...',
      '....##W##W##....',
      '..###YYYYYY###..',
      '.#YY#WWYYWW#YY#.',
      '.#Y.#WWYYWW#.Y#.',
      '..###WWWWWW###..',
      '....#YY##YY#....',
      '....#WW..WW#....',
      '....#WW..WW#....',
      '...#YY#..#YY#...',
      '...###....###...',
      '................'
    ]
  },
  silk_skeleton_1: {
    rows: [
      '....########....',
      '...#WWWWWWWW#...',
      '..#WWkkWWkkWW#..',
      '..#WWYYWWYYWW#..',
      '...#WWWWWWWW#...',
      '....##W##W##....',
      '.####YYYYYY####.',
      '#YY.#WWYYWW#.YY#',
      '.#Y.#WWYYWW#.Y#.',
      '..###WWWWWW###..',
      '....#YY##YY#....',
      '...#WW....WW#...',
      '...#WW....WW#...',
      '..#YY#....#YY#..',
      '..###......###..',
      '................'
    ]
  },
  brass_sentinel_0: {
    rows: [
      '....########....',
      '...#YYYYYYYY#...',
      '..#YYCCYYCCYY#..',
      '..#Y#kkkkkk#Y#..',
      '..#Y#kCCkCC#Y#..',
      '...#YYYYYYYY#...',
      '.####yYYYYy####.',
      '#CCYY#YYYY#YYCC#',
      '#CYYY#YCCY#YYYC#',
      '#CYYY#YYYY#YYYC#',
      '#CCYY#yYYy#YYCC#',
      '.####yYYYYy####.',
      '....#YY##YY#....',
      '...#YY#..#YY#...',
      '...###....###...',
      '................'
    ]
  },
  brass_sentinel_1: {
    rows: [
      '....########....',
      '...#YYYYYYYY#...',
      '..#YYWWYYWWYY#..',
      '..#Y#kkkkkk#Y#..',
      '..#Y#kWWkWW#Y#..',
      '...#YYYYYYYY#...',
      '.####yYYYYy####.',
      '#WWYY#YYYY#YYWW#',
      '#CYYY#YWWY#YYYC#',
      '#CYYY#YYYY#YYYC#',
      '#CCYY#yYYy#YYCC#',
      '.####yYYYYy####.',
      '...#YY#..#YY#...',
      '..#YY#....#YY#..',
      '..###......###..',
      '................'
    ]
  },
  tide_choirist_0: {
    rows: [
      '.....######.....',
      '...##CCCCCC##...',
      '..#CCWWWWWWCC#..',
      '..#CWbbWWbbWC#..',
      '..#CCWWWWWWCC#..',
      '...##CCCCCC##...',
      '..#bbCCCCCCbb#..',
      '.#bCCbbCCbbCCb#.',
      '.#bC.CCCCCC.Cb#.',
      '..##.bCCCCb.##..',
      '....#bCCCCb#....',
      '...#bb#CC#bb#...',
      '...#b..##..b#...',
      '....#......#....',
      '................',
      '................'
    ]
  },
  tide_choirist_1: {
    rows: [
      '....########....',
      '...#CCCCCCCC#...',
      '..#CCWWWWWWCC#..',
      '..#CWCCWWCCWC#..',
      '..#CCWWWWWWCC#..',
      '...##CCCCCC##...',
      '.#bbbCCCCCCbbb#.',
      '#bCCCbbCCbbCCCb#',
      '.#bC.CCCCCC.Cb#.',
      '..##.bCCCCb.##..',
      '...#bbCCCCbb#...',
      '..#bb.#CC#.bb#..',
      '..#b...##...b#..',
      '................',
      '................',
      '................'
    ]
  },
  prism_eye_0: {
    rows: [
      '.......##.......',
      '.....##YY##.....',
      '....#YCCCCY#....',
      '...#YCWWWWCY#...',
      '..#YCW#RR#WCY#..',
      '.#YCCW#RW#WCCY#.',
      '.#YCCW#RR#WCCY#.',
      '..#YCW####WCY#..',
      '...#YCWWWWCY#...',
      '....#YCCCCY#....',
      '.....##YY##.....',
      '.......##.......',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  prism_eye_1: {
    rows: [
      '.......##.......',
      '.....##YY##.....',
      '....#YWWWWY#....',
      '...#YCWCCWCY#...',
      '..#YCW#WW#WCY#..',
      '.#YCCW#RR#WCCY#.',
      '.#YCCW#WW#WCCY#.',
      '..#YCW####WCY#..',
      '...#YCWWWWCY#...',
      '....#YCCCCY#....',
      '.....##YY##.....',
      '.......##.......',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  dream_moth_0: {
    rows: [
      '..####....####..',
      '.#PPPP#..#PPPP#.',
      '#PPYYPP##PPYYPP#',
      '#PYYYYPppPYYYYP#',
      '#PPYYPPWWPPYYPP#',
      '.#PPPPppppPPPP#.',
      '..##PPPppPPP##..',
      '...#PPppppPP#...',
      '..#PPp#pp#pPP#..',
      '..#Ppp#pp#ppP#..',
      '...###.pp.###...',
      '.......##.......',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  dream_moth_1: {
    rows: [
      '................',
      '.####......####.',
      '#PPPP##..##PPPP#',
      '#PYYPPPppPPPYYP#',
      '#PYYYYPWWPYYYYP#',
      '#PPYYPPppPPYYPP#',
      '.##PPPPppPPPP##.',
      '..#PPPppppPPP#..',
      '...##P#pp#P##...',
      '......#pp#......',
      '.......##.......',
      '................',
      '................',
      '................',
      '................',
      '................'
    ]
  },

  boss_reaper_1: {
    rows: [
      '...........######...........',
      '.........##PPPPPP##.........',
      '........#PPppppppmm#........',
      '.......#Ppp######ppm#.......',
      '......#Pp#IIIIIIII#pm#......',
      '......#p#IIkkkkkkII#m#......',
      '......#p#IkPPkkPPkI#m#......',
      '......#p#IkRWkkWRkI#m#......',
      '......#m#IIkkkkkkII#n#......',
      '.......##m#IIIIII#m##.......',
      '....#####m##SSSS##m#####....',
      '..##WWWWII#ppCCpp#mmpppp##..',
      '.#WWIIIIII#pCWWCp#mppppmmm#.',
      '#WIISSS###p#pCCp#m#mmnnnnnn#',
      '#IS##....#p#mmmm#m#.#nnnnn#.',
      '##.......#p#mmmm#m#..#nnnn#.',
      '........#pp#mmmm#mm#..####..',
      '........#p#nnnnnn#m#........',
      '.......#pp#nnnnnn#mm#.......',
      '.......#p#nn#nn#nn#m#.......',
      '......#pp#n#....#n#mm#......',
      '......#m#n#......#n#m#......',
      '.....#mm##........##mm#.....',
      '.....###............###.....',
      '............................',
      '............................',
      '............................',
      '............................'
    ]
  },

  // === 武器实体投射物 ===
  proj_dagger: {
    rows: [
      '......##......',
      '.#y#.#WW#.....',
      '#YY##IWWW##...',
      '#y#Y#ICCCWW##.',
      '#YY##ISSSCCWW#',
      '.#y#.#DDDDD##.',
      '......#####...'
    ]
  },
  proj_sword: {
    rows: [
      '.....#.....',
      '....#W#....',
      '...#WCW#...',
      '...#WCW#...',
      '...#ICW#...',
      '...#ICW#...',
      '...#ICI#...',
      '...#ICI#...',
      '...#ICI#...',
      '...#ICI#...',
      '...#SCI#...',
      '...#SCI#...',
      '..#YSSSY#..',
      '.#YYWWWYY#.',
      '..#uYYYu#..',
      '....#T#....',
      '....#T#....',
      '...#YYY#...',
      '....###....'
    ]
  },
  proj_tear: {
    rows: [
      '...####...',
      '..#CCCC#..',
      '.#CCWWcc#.',
      '.#CWccBB#.',
      '.#CcBBBB#.',
      '..#BBBB#..',
      '..#bbbb#..',
      '...####...'
    ]
  },
  proj_tear_homing: {
    rows: [
      '...####...',
      '..#PPPP#..',
      '.#PPWWpp#.',
      '.#PWppmm#.',
      '.#Ppmmmm#.',
      '..#mmmm#..',
      '..#nnnn#..',
      '...####...'
    ]
  },
  proj_tear_fire: {
    rows: [
      '...####...',
      '..#YYYY#..',
      '.#YYWWOO#.',
      '.#YWOOoo#.',
      '.#YOooRR#.',
      '..#oRRR#..',
      '..#aaaa#..',
      '...####...'
    ]
  },
  proj_cat_paw: {
    rows: [
      '.##..##.',
      '#YY##YY#',
      '.##YY##.',
      '#YYNNYY#',
      '.#YNNY#.',
      '.#YYYY#.',
      '..####..'
    ]
  },

  // === 狸花猫伙伴 (18x18，不含静态尾——由引擎实时绘制动态摇摆长尾) ===
  cat_tabby_0: {
    rows: [
      '..................',
      '...###......###...',
      '..#zLz#....#zLz#..',
      '..#zNz######zNz#..',
      '.#LLzLzLLLLzLzLL#.',
      '.#LzLLzLLLLzLLzL#.',
      '.#L#E#LLLLLL#E#L#.',
      '.#L#W#LWNNWL#W#L#.',
      '..#LLWWWWWWWWLL#..',
      '...#zWWWWWWWWz#...',
      '...#lWWLLLLWWl#...',
      '...#zLLLLLLLLz#...',
      '...#lLLzLLzLLl#...',
      '....#zllzzllz#....',
      '....#WW#..#WW#....',
      '....###....###....',
      '..................',
      '..................'
    ]
  },
  cat_tabby_1: {
    rows: [
      '..................',
      '..................',
      '...###......###...',
      '..#zLz#....#zLz#..',
      '..#zNz######zNz#..',
      '.#LLzLzLLLLzLzLL#.',
      '.#LzLLzLLLLzLLzL#.',
      '.#L#E#LLLLLL#E#L#.',
      '.#L#W#LWNNWL#W#L#.',
      '..#LLWWWWWWWWLL#..',
      '...#zWWWWWWWWz#...',
      '...#lWWLLLLWWl#...',
      '...#zLLLLLLLLz#...',
      '...#lLLzLLzLLl#...',
      '...#zllz##zllz#...',
      '...#WW#....#WW#...',
      '...###......###...',
      '..................'
    ]
  },

  // === 橘纹狸花伙伴（大橘）(18x18，不含静态尾——由引擎实时绘制动态摇摆长尾) ===
  cat_orange_0: {
    rows: [
      '..................',
      '...###......###...',
      '..#oOo#....#oOo#..',
      '..#oNo######oNo#..',
      '.#OOoOoOOOOoOoOO#.',
      '.#OoOOoOOOOoOOoO#.',
      '.#O#E#OOOOOO#E#O#.',
      '.#O#W#OWNNWO#W#O#.',
      '..#OOWWWWWWWWOO#..',
      '...#oWWWWWWWWo#...',
      '...#uWWOOOOOWu#...',
      '...#oOOOOOOOOo#...',
      '...#uOOoOOoOOu#...',
      '....#ouuooouo#....',
      '....#WW#..#WW#....',
      '....###....###....',
      '..................',
      '..................'
    ]
  },
  cat_orange_1: {
    rows: [
      '..................',
      '..................',
      '...###......###...',
      '..#oOo#....#oOo#..',
      '..#oNo######oNo#..',
      '.#OOoOoOOOOoOoOO#.',
      '.#OoOOoOOOOoOOoO#.',
      '.#O#E#OOOOOO#E#O#.',
      '.#O#W#OWNNWO#W#O#.',
      '..#OOWWWWWWWWOO#..',
      '...#oWWWWWWWWo#...',
      '...#uWWOOOOOWu#...',
      '...#oOOOOOOOOo#...',
      '...#uOOoOOoOOu#...',
      '...#ouuo##ouuo#...',
      '...#WW#....#WW#...',
      '...###......###...',
      '..................'
    ]
  },

  // === 掉落拾取物 ===
  xp_small: {
    rows: [
      '....##....',
      '...#CC#...',
      '..#CWWc#..',
      '.#CCWWcc#.',
      '.#CcCCcb#.',
      '..#ccbb#..',
      '...#bb#...',
      '....##....'
    ]
  },
  xp_medium: {
    rows: [
      '....##....',
      '...#GG#...',
      '..#GWWg#..',
      '.#GGWWgg#.',
      '.#GgGGgv#.',
      '..#ggvv#..',
      '...#vv#...',
      '....##....'
    ]
  },
  xp_large: {
    rows: [
      '.....##.....',
      '....#RR#....',
      '...#RWWY#...',
      '..#RRWWYY#..',
      '.#RRRrrraY#.',
      '.#Rrrraaaa#.',
      '..#rraaaa#..',
      '...#aaaa#...',
      '....####....'
    ]
  },
  meat: {
    rows: [
      '....#####...',
      '..##OOOOO#..',
      '.#OOWWOOoT#.',
      '.#OOTTOOTt#.',
      '..#TTTTTT##.',
      '...######WI#',
      '.......#IWI#',
      '........###.'
    ]
  },
  magnet_orb: {
    rows: [
      '..######..',
      '.#RR##BB#.',
      '#RW#..#BW#',
      '#Rr#..#Bb#',
      '#SS#..#SS#',
      '#II#..#II#',
      '.##....##.'
    ]
  },
  gold: {
    rows: [
      '...#####..',
      '..#yYYYy#.',
      '.#yYYYYYy#',
      '.#YYWWYYY#',
      '.#YWWYYYY#',
      '.#YYYYYYy#',
      '.#yYYYYyu#',
      '..######..'
    ]
  },
  stardust: {
    rows: [
      '....##....',
      '...#CC#...',
      '..#CWWC#..',
      '.#CPWWPC#.',
      '#CPWWWWPC#',
      '.#CPWWPC#.',
      '..#CWWC#..',
      '...#CC#...',
      '....##....'
    ]
  },
  key: {
    rows: [
      '.####.....',
      '.#..#.....',
      '.#..######',
      '.#..#SSSS#',
      '.####..#.#',
      '.....###.#',
      '........##',
      '..........'
    ]
  },
  chest: {
    rows: [
      '..########..',
      '.#YYYYYYYY#.',
      '#YooooooooY#',
      '#Y########Y#',
      '#y#YYWWYY#y#',
      '#y#YYYYYY#y#',
      '#u########u#',
      '#uTTTTTTTTu#',
      '.##########.'
    ]
  },

  // === 武器与被动图标 (10x10) ===
  icon_dagger: {
    rows: [
      '.......###',
      '......#WW#',
      '.....#CW#.',
      '....#IC#..',
      '...#SI#...',
      '.##SS#....',
      '#YY##.....',
      '#Y#.......',
      '##........',
      '..........'
    ]
  },
  icon_orbit_blade: {
    rows: [
      '...####...',
      '.##CCCC##.',
      '#CW#..#WC#',
      '#C#.##.#C#',
      '#C.#YY#.C#',
      '#C.#YY#.C#',
      '#C#.##.#C#',
      '#CW#..#WC#',
      '.##CCCC##.',
      '...####...'
    ]
  },
  icon_lightning: {
    rows: [
      '.....####.',
      '....#YYW#.',
      '...#YYW#..',
      '..#YYYY#..',
      '.#YYYYYY#.',
      '....#YYW#.',
      '...#YYW#..',
      '..#YYW#...',
      '.#YY#.....',
      '.###......'
    ]
  },
  icon_ember_nova: {
    rows: [
      '....##....',
      '..##OO##..',
      '.#OOWWOO#.',
      '#OOYYYYOO#',
      '#OYWWWWYO#',
      '#OOYYYYOO#',
      '.#OORROO#.',
      '..##RR##..',
      '....##....',
      '..........'
    ]
  },
  icon_might: {
    rows: [
      '....##....',
      '...#RR#...',
      '..#RWW#...',
      '.#RRRRR#..',
      '#RROORRR#.',
      '#RRRRRRR#.',
      '.#RRRRR#..',
      '..#rrr#...',
      '...###....',
      '..........'
    ]
  },
  icon_haste: {
    rows: [
      '...####...',
      '..#SSSS#..',
      '.#SWWWWS#.',
      '#SW#WW#WS#',
      '#SW#WWWWW#',
      '#SWWWWWWS#',
      '.#SSSSSS#.',
      '..#DDDD#..',
      '...####...',
      '..........'
    ]
  },
  icon_magnet: {
    rows: [
      '..######..',
      '.#RR##BB#.',
      '#RR#..#BB#',
      '#RR#..#BB#',
      '#RR#..#BB#',
      '#SS#..#SS#',
      '#II#..#II#',
      '.##....##.',
      '..........',
      '..........'
    ]
  },
  icon_swiftness: {
    rows: [
      '.....###..',
      '....#CCW#.',
      '...#CCW#..',
      '.##CCW#...',
      '#CCWW#....',
      '#CCCCC##..',
      '.#CCCCCC#.',
      '..######..',
      '..........',
      '..........'
    ]
  },
  icon_vitality: {
    rows: [
      '.###..###.',
      '#RRR##RRR#',
      '#RWRRRRRR#',
      '#RRRRRRRR#',
      '#RRRRRRRR#',
      '.#RRRRRR#.',
      '..#RRRR#..',
      '...#RR#...',
      '....##....',
      '..........'
    ]
  },
  icon_multishot: {
    rows: [
      '..#....#..',
      '.#W#..#W#.',
      '#YY#.#YY#.',
      '#Y#.#Y#.#.',
      '.#..#..#..',
      '...#W#....',
      '..#YY#....',
      '..#Y#.....',
      '...#......',
      '..........'
    ]
  },
  icon_homing: {
    rows: [
      '..######..',
      '.#PPPPPP#.',
      '#PPWWWWPP#',
      '#PW#kk#WP#',
      '#PWkPPkWP#',
      '#PP#kk#PP#',
      '.#PPppPP#.',
      '..#mmmm#..',
      '...####...',
      '..........'
    ]
  },
  icon_ricochet: {
    rows: [
      '........##',
      '...##..#C#',
      '..#CC##W#.',
      '.#CWCCW#..',
      '#C#..#C#..',
      '.#....#...',
      '..#WW#....',
      '.#CWWC#...',
      '.#CC#.....',
      '..##......'
    ]
  },
  icon_cat: {
    rows: [
      '.##....##.',
      '#zL#..#Lz#',
      '#zN####Nz#',
      '#LLzLLzLL#',
      '#LE#LL#EL#',
      '#LLWWWWLL#',
      '.#lWNNWl#.',
      '..#WWWW#..',
      '...####...',
      '..........'
    ]
  },
  icon_boomerang: {
    rows: [
      '..######..',
      '.#CCWWCC#.',
      '#C#....#C#',
      '.##...#CW#',
      '......#C#.',
      '.....#CW#.',
      '....#CC#..',
      '..##CW#...',
      '.#CC##....',
      '..##......'
    ]
  },
  icon_shield: {
    rows: [
      '.########.',
      '#IIWWWWII#',
      '#IBBBBBBI#',
      '#IBBWWBBI#',
      '#IBCCCCBI#',
      '.#IBBBBI#.',
      '.#bBBBBb#.',
      '..#bBBb#..',
      '...#bb#...',
      '....##....'
    ]
  },
  icon_glass_cannon: {
    rows: [
      '...####...',
      '..#CCWC#..',
      '.#CW##WC#.',
      '.#C#RR#C#.',
      '#CCRWWRC##',
      '#C#RRRR#W#',
      '.#CCRRCC#.',
      '..#a##a#..',
      '...####...',
      '..........'
    ]
  },
  icon_blood_pact: {
    rows: [
      '....##....',
      '...#RR#...',
      '..#RWRR#..',
      '.#RRWWRR#.',
      '#RRRRrRR#.',
      '#RRrrrRR#.',
      '#rRRRRrr#.',
      '.#rraar#..',
      '..#aaa#...',
      '...###....'
    ]
  },
  icon_heavy: {
    rows: [
      '...####...',
      '.##SSSS##.',
      '#SSWWWWDD#',
      '#SWSSSSDD#',
      '#SSSSSSdd#',
      '#SDDDDDdd#',
      '#SDDDDDdd#',
      '.##dddd##.',
      '...####...',
      '..........'
    ]
  },
  icon_greed: {
    rows: [
      '...####...',
      '..#YYYY#..',
      '.#YYWWYY#.',
      '#YY#YY#YY#',
      '#YY#PP#YY#',
      '#yY#pp#Yy#',
      '.#yyYYyy#.',
      '..#yyyy#..',
      '...####...',
      '..........'
    ]
  },
  icon_cat_eye: {
    rows: [
      '..........',
      '..######..',
      '.#EEEEEE#.',
      '#EE#kk#EE#',
      '#EW#kk#EE#',
      '#EE#kk#EE#',
      '#vv#kk#vv#',
      '.#vvvvvv#.',
      '..######..',
      '..........'
    ]
  },
  icon_cat_collar: {
    rows: [
      '..######..',
      '.#rRRRRr#.',
      '..#YYYY#..',
      '.#YYWWYY#.',
      '.#Y#YY#Y#.',
      '.#y#kk#y#.',
      '..#yyyy#..',
      '..##..##..',
      '...#..#...',
      '..........'
    ]
  },
  icon_moon_seal: {
    rows: [
      '..######..',
      '.#mmmmmm#.',
      '#mmmIIIIm#',
      '#mmIIIIIm#',
      '#mmIIIImm#',
      '#mmIIIIIm#',
      '#mmmIIIIm#',
      '.#mmmmmm#.',
      '..######..',
      '..........'
    ]
  },
  icon_bell: {
    rows: [
      '....##....',
      '...#yy#...',
      '..#yYYy#..',
      '..#YYYY#..',
      '.#yYYYYy#.',
      '.#YYYYYY#.',
      '.#YYYYYY#.',
      '#yYYYYYYy#',
      '##########',
      '....##....'
    ]
  },
  icon_greedy_paw: {
    rows: [
      '.##....##.',
      '#NN#..#NN#',
      '#NN#..#NN#',
      '.##....##.',
      '...####...',
      '..#LLLL#..',
      '.#LLLLLL#.',
      '.#LLYYLL#.',
      '.#LYWWYL#.',
      '..######..'
    ]
  }
};

interface CachedSprite {
  normal: HTMLCanvasElement;
  flash: HTMLCanvasElement;
  width: number;
  height: number;
}

const spriteCache = new Map<SpriteId, CachedSprite>();

/**
 * 构建单个精灵的离屏 Canvas 缓存（常规帧 + 受击纯白帧）
 */
function buildSprite(id: SpriteId): CachedSprite {
  const cached = spriteCache.get(id);
  if (cached) return cached;

  const matrix = SPRITE_MATRICES[id];
  const height = matrix.rows.length;
  const width = matrix.rows[0].length;

  const normal = document.createElement('canvas');
  normal.width = width;
  normal.height = height;
  const nCtx = normal.getContext('2d')!;

  const flash = document.createElement('canvas');
  flash.width = width;
  flash.height = height;
  const fCtx = flash.getContext('2d')!;

  for (let y = 0; y < height; y++) {
    const row = matrix.rows[y];
    for (let x = 0; x < width; x++) {
      const ch = row[x];
      if (ch === '.' || !PALETTE[ch]) continue;
      nCtx.fillStyle = PALETTE[ch];
      nCtx.fillRect(x, y, 1, 1);

      fCtx.fillStyle = '#ffffff';
      fCtx.fillRect(x, y, 1, 1);
    }
  }

  const result = { normal, flash, width, height };
  spriteCache.set(id, result);
  return result;
}

/**
 * 在主画布绘制指定点阵精灵（支持翻转、受击闪白、旋转与挤压拉伸形变）
 */
export function drawPixelSprite(
  ctx: CanvasRenderingContext2D,
  id: SpriteId,
  x: number,
  y: number,
  scale: number,
  flipX = false,
  flashWhite = false,
  rotation = 0,
  squashX = 1,
  squashY = 1
): void {
  const sprite = buildSprite(id);
  const drawW = sprite.width * scale;
  const drawH = sprite.height * scale;

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (rotation !== 0) {
    ctx.rotate(rotation);
  }
  ctx.scale((flipX ? -1 : 1) * squashX, squashY);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    flashWhite ? sprite.flash : sprite.normal,
    -drawW / 2,
    -drawH / 2,
    drawW,
    drawH
  );
  ctx.restore();
}

/**
 * 生成用于 DOM UI 展示的小图标 Canvas
 */
export function createSpriteIconCanvas(id: SpriteId, scale = 3): HTMLCanvasElement {
  const sprite = buildSprite(id);
  const canvas = document.createElement('canvas');
  canvas.width = sprite.width * scale;
  canvas.height = sprite.height * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite.normal, 0, 0, canvas.width, canvas.height);
  return canvas;
}

const groundPatternCache = new Map<StageThemeId, HTMLCanvasElement>();

export interface ThemeWallPalette {
  voidBg: string;
  wallTop: string;
  wallTopHi: string;
  wallFace: string;
  wallFaceLo: string;
  wallBorder: string;
  mortar: string;
  accentGlow: string;
  torchFlame: 'fire' | 'soul';
}

export const THEME_WALL_PALETTES: Record<StageThemeId, ThemeWallPalette> = {
  // 冷峻板岩 + 氧化青铜 + 暖琥珀火光（A+C 融合主色调）
  crypt: {
    voidBg: '#0c1015',
    wallTop: '#43515c',
    wallTopHi: '#5e707d',
    wallFace: '#2c3740',
    wallFaceLo: '#1c242b',
    wallBorder: '#8c7250',
    mortar: '#141a20',
    accentGlow: '#e6bc6a',
    torchFlame: 'fire'
  },
  ossuary: {
    voidBg: '#091017',
    wallTop: '#3c505e',
    wallTopHi: '#587182',
    wallFace: '#25343f',
    wallFaceLo: '#162028',
    wallBorder: '#7c8d8f',
    mortar: '#10181f',
    accentGlow: '#7bf5ff',
    torchFlame: 'soul'
  },
  abyss: {
    voidBg: '#100c0d',
    wallTop: '#4a3536',
    wallTopHi: '#6b4d4c',
    wallFace: '#2e2022',
    wallFaceLo: '#1c1315',
    wallBorder: '#996244',
    mortar: '#160f10',
    accentGlow: '#ff9e2c',
    torchFlame: 'fire'
  },
  rift: {
    voidBg: '#0a0f18',
    wallTop: '#304154',
    wallTopHi: '#4a627a',
    wallFace: '#1d2936',
    wallFaceLo: '#111922',
    wallBorder: '#a88a54',
    mortar: '#0d141c',
    accentGlow: '#7bf5ff',
    torchFlame: 'soul'
  },
  tide: {
    voidBg: '#07111a',
    wallTop: '#24465c',
    wallTopHi: '#3d6f8a',
    wallFace: '#142938',
    wallFaceLo: '#0b1822',
    wallBorder: '#b89452',
    mortar: '#071018',
    accentGlow: '#5eead4',
    torchFlame: 'soul'
  },
  cocoon: {
    voidBg: '#110a16',
    wallTop: '#4a2c44',
    wallTopHi: '#704364',
    wallFace: '#2b182a',
    wallFaceLo: '#190d1a',
    wallBorder: '#e2a856',
    mortar: '#110814',
    accentGlow: '#f6c46d',
    torchFlame: 'fire'
  },
  observatory: {
    voidBg: '#090d1a',
    wallTop: '#243054',
    wallTopHi: '#3d5182',
    wallFace: '#161e36',
    wallFaceLo: '#0c1122',
    wallBorder: '#d8aa54',
    mortar: '#080b16',
    accentGlow: '#6ce8ff',
    torchFlame: 'soul'
  },
  belfry: {
    voidBg: '#100d18',
    wallTop: '#3c344c',
    wallTopHi: '#5b4f70',
    wallFace: '#251f32',
    wallFaceLo: '#15111d',
    wallBorder: '#c9a66b',
    mortar: '#0d0a13',
    accentGlow: '#e8ce92',
    torchFlame: 'fire'
  },
  dreamcore: {
    voidBg: '#12071e',
    wallTop: '#482068',
    wallTopHi: '#7436a3',
    wallFace: '#291042',
    wallFaceLo: '#170826',
    wallBorder: '#ffd66c',
    mortar: '#0e0518',
    accentGlow: '#dc8cff',
    torchFlame: 'soul'
  }
};

/**
 * 根据关卡主题创建高质感复古 16-bit 128x128 石砖平铺纹理
 * （含不规则砖面色调差、内倒角高光、颗粒抖动、细碎裂纹与主题专属苔藓/霜晶/余烬）
 */
export function getGroundTileCanvas(theme: StageThemeId = 'crypt'): HTMLCanvasElement {
  const cached = groundPatternCache.get(theme);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const palettes: Record<
    StageThemeId,
    {
      mortar: string;
      stones: string[];
      hi: string;
      lo: string;
      speck1: string;
      speck2: string;
      accent1: string;
      accent2: string;
      accent3: string;
    }
  > = {
    crypt: {
      mortar: '#1a2229',
      stones: ['#35424c', '#2f3b45', '#3a4854', '#2b363f'],
      hi: '#4c5d6a',
      lo: '#212a32',
      speck1: '#42515d',
      speck2: '#252f38',
      accent1: '#28453d',
      accent2: '#3f6b5a',
      accent3: '#689c7f'
    },
    ossuary: {
      mortar: '#141e26',
      stones: ['#2c3d4a', '#263642', '#324554', '#22303b'],
      hi: '#465f70',
      lo: '#1a252e',
      speck1: '#3a505e',
      speck2: '#1f2c36',
      accent1: '#2f5261',
      accent2: '#5d8a9c',
      accent3: '#b8d3db'
    },
    abyss: {
      mortar: '#171112',
      stones: ['#332728', '#2c2122', '#3b2d2e', '#261c1d'],
      hi: '#523e3f',
      lo: '#1e1617',
      speck1: '#423334',
      speck2: '#211819',
      accent1: '#59241e',
      accent2: '#8c4427',
      accent3: '#d99a48'
    },
    rift: {
      mortar: '#101821',
      stones: ['#233140', '#1e2a38', '#29394a', '#1a2430'],
      hi: '#3c5269',
      lo: '#141d26',
      speck1: '#314457',
      speck2: '#16202b',
      accent1: '#364d59',
      accent2: '#5e848f',
      accent3: '#8fe6e8'
    },
    tide: {
      mortar: '#08121b',
      stones: ['#162c3d', '#122433', '#1c364a', '#0f1f2c'],
      hi: '#2f5873',
      lo: '#0c1824',
      speck1: '#23455c',
      speck2: '#0f202e',
      accent1: '#18424d',
      accent2: '#2d7a85',
      accent3: '#5eead4'
    },
    cocoon: {
      mortar: '#140b18',
      stones: ['#301c2f', '#271627', '#3a2338', '#211222'],
      hi: '#593654',
      lo: '#1a0e1b',
      speck1: '#492b45',
      speck2: '#231324',
      accent1: '#5c3b20',
      accent2: '#b37a3a',
      accent3: '#f6c46d'
    },
    observatory: {
      mortar: '#0a0f1f',
      stones: ['#1a2340', '#141c34', '#222e50', '#11182c'],
      hi: '#374a7a',
      lo: '#0d1224',
      speck1: '#2a3960',
      speck2: '#131b30',
      accent1: '#6e5628',
      accent2: '#c69e54',
      accent3: '#6ce8ff'
    },
    belfry: {
      mortar: '#120e1a',
      stones: ['#2c2638', '#231e2e', '#362f45', '#1d1926'],
      hi: '#4f4562',
      lo: '#17131f',
      speck1: '#3e364f',
      speck2: '#201b2a',
      accent1: '#5c4b2e',
      accent2: '#ba9a66',
      accent3: '#e8ce92'
    },
    dreamcore: {
      mortar: '#140822',
      stones: ['#2f164a', '#24103a', '#3c1c5e', '#1e0d30'],
      hi: '#643096',
      lo: '#170926',
      speck1: '#4b2373',
      speck2: '#220f36',
      accent1: '#66288a',
      accent2: '#c068ec',
      accent3: '#ffd66c'
    }
  };

  const p = palettes[theme];
  ctx.fillStyle = p.mortar;
  ctx.fillRect(0, 0, size, size);

  // 交错不规则石板（兼顾 32/64 宽，视觉更像手工铺设的古老石地）
  const bricks = [
    { x: 0, y: 0, w: 64, h: 32, c: 0 },
    { x: 64, y: 0, w: 32, h: 32, c: 1 },
    { x: 96, y: 0, w: 32, h: 32, c: 2 },
    { x: -16, y: 32, w: 48, h: 32, c: 3 },
    { x: 32, y: 32, w: 64, h: 32, c: 0 },
    { x: 96, y: 32, w: 48, h: 32, c: 1 },
    { x: 0, y: 64, w: 32, h: 32, c: 2 },
    { x: 32, y: 64, w: 32, h: 32, c: 3 },
    { x: 64, y: 64, w: 64, h: 32, c: 0 },
    { x: -16, y: 96, w: 64, h: 32, c: 1 },
    { x: 48, y: 96, w: 48, h: 32, c: 2 },
    { x: 96, y: 96, w: 48, h: 32, c: 3 }
  ];

  for (const b of bricks) {
    // 主石面（留出 2px 砖缝，四角削圆 2px）
    ctx.fillStyle = p.stones[b.c];
    ctx.fillRect(b.x + 2, b.y + 1, b.w - 4, b.h - 2);
    ctx.fillRect(b.x + 1, b.y + 2, b.w - 2, b.h - 4);

    // 顶/左内倒角高光
    ctx.fillStyle = p.hi;
    ctx.fillRect(b.x + 3, b.y + 2, b.w - 6, 2);
    ctx.fillRect(b.x + 2, b.y + 3, 2, b.h - 6);
    // 亮角点
    ctx.fillStyle = p.speck1;
    ctx.fillRect(b.x + 4, b.y + 4, 2, 2);

    // 底/右厚重阴影棱
    ctx.fillStyle = p.lo;
    ctx.fillRect(b.x + 2, b.y + b.h - 3, b.w - 4, 2);
    ctx.fillRect(b.x + b.w - 3, b.y + 2, 2, b.h - 4);

    // 表面复古像素颗粒（轻微磨损感）
    const seed = Math.abs(b.x * 31 + b.y * 17);
    for (let k = 0; k < 5; k++) {
      const gx = b.x + 6 + ((seed + k * 19) % Math.max(8, b.w - 12));
      const gy = b.y + 6 + ((seed + k * 13) % Math.max(6, b.h - 12));
      ctx.fillStyle = k % 2 === 0 ? p.speck1 : p.speck2;
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  // 细微石砖裂纹
  ctx.fillStyle = p.mortar;
  ctx.fillRect(18, 12, 6, 2);
  ctx.fillRect(24, 14, 4, 2);
  ctx.fillRect(28, 16, 2, 4);
  ctx.fillRect(88, 74, 8, 2);
  ctx.fillRect(92, 76, 2, 4);
  ctx.fillRect(58, 44, 4, 2);
  ctx.fillRect(60, 46, 2, 6);

  // 主题细节（砖缝苔藓 / 寒霜晶簇 / 深渊余烬）
  const patches = [
    { x: 46, y: 27, w: 10 },
    { x: 104, y: 92, w: 12 },
    { x: 24, y: 61, w: 8 }
  ];
  for (const pt of patches) {
    ctx.fillStyle = p.accent1;
    ctx.fillRect(pt.x, pt.y, pt.w, 4);
    ctx.fillRect(pt.x + 2, pt.y - 2, pt.w - 4, 2);
    ctx.fillStyle = p.accent2;
    ctx.fillRect(pt.x + 2, pt.y, pt.w - 5, 2);
    ctx.fillStyle = p.accent3;
    ctx.fillRect(pt.x + 3, pt.y - 1, 2, 2);
  }

  // 微弱星尘石屑
  ctx.fillStyle = p.hi;
  ctx.fillRect(14, 8, 2, 2);
  ctx.fillRect(74, 42, 2, 2);
  ctx.fillRect(42, 108, 2, 2);
  ctx.fillRect(114, 18, 2, 2);

  groundPatternCache.set(theme, canvas);
  return canvas;
}
