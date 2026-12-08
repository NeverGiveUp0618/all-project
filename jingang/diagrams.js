/* 道门武功秘籍 · 古籍白描身法与真气轨迹 60fps 骨骼动画 SVG 图谱引擎
   支持静态缩略图渲染 + 详情页/行功台真人招式循环动画演示（平滑关键帧关节插值） */
(function (root) {
  'use strict';

  /* 标准直立基础骨架（各招式关键帧从此派生或覆盖） */
  var BASE = {
    head: [160, 76], neck: [160, 98], chest: [160, 128], waist: [160, 186],
    hipL: [145, 198], hipR: [175, 198],
    shL: [132, 116], elL: [122, 158], haL: [124, 202],
    shR: [188, 116], elR: [198, 158], haR: [196, 202],
    knL: [144, 256], ftL: [140, 312], knR: [176, 256], ftR: [180, 312]
  };

  var JOINT_KEYS = ['head', 'neck', 'chest', 'waist', 'hipL', 'hipR', 'shL', 'elL', 'haL', 'shR', 'elR', 'haR', 'knL', 'ftL', 'knR', 'ftR'];

  function pose(ov) {
    var out = {};
    for (var i = 0; i < JOINT_KEYS.length; i++) {
      var k = JOINT_KEYS[i];
      out[k] = ov && ov[k] ? ov[k] : BASE[k];
    }
    return out;
  }

  /* 18 式：静态代表帧 + 完整动作循环关键帧（frames） */
  var POSES = {
    'jg-0': {
      title: '预备归中', seal: '聚气', qi: 'yang', cycleSec: 5.5,
      qiPaths: ['M 160 54 C 160 95, 160 135, 160 176', 'M 110 156 Q 130 184 156 180', 'M 210 156 Q 190 184 164 180'],
      points: [{ x: 160, y: 58, n: '百会' }, { x: 160, y: 180, n: '下丹田' }],
      frames: [
        pose({ knL: [150, 256], ftL: [150, 312], knR: [170, 256], ftR: [170, 312] }),
        pose({ elL: [110, 146], haL: [114, 178], elR: [210, 146], haR: [206, 178], knL: [140, 256], ftL: [134, 312], knR: [180, 256], ftR: [186, 312] }),
        pose({ elL: [118, 152], haL: [148, 174], elR: [202, 152], haR: [172, 184], knL: [140, 256], ftL: [134, 312], knR: [180, 256], ftR: [186, 312] })
      ]
    },
    'jg-1': {
      title: '双手插顶', seal: '三焦', qi: 'yang', cycleSec: 5.6,
      qiPaths: ['M 160 300 L 160 190 L 160 44', 'M 136 52 C 92 84, 86 156, 108 214', 'M 184 52 C 228 84, 234 156, 212 214'],
      points: [{ x: 160, y: 42, n: '插顶' }, { x: 160, y: 146, n: '中焦' }, { x: 160, y: 196, n: '下焦' }],
      frames: [
        /* 腹前合掌 */
        pose({ elL: [122, 156], haL: [152, 182], elR: [198, 156], haR: [168, 182] }),
        /* 沿中线直插顶天+踮脚拔长 */
        pose({ head: [160, 68], neck: [160, 88], chest: [160, 118], waist: [160, 176], hipL: [146, 188], hipR: [174, 188], shL: [134, 106], elL: [138, 66], haL: [152, 30], shR: [186, 106], elR: [182, 66], haR: [168, 30], knL: [146, 248], ftL: [145, 298], knR: [174, 248], ftR: [175, 298] }),
        /* 双臂向两侧推展划大弧下落 */
        pose({ elL: [84, 112], haL: [52, 138], elR: [236, 112], haR: [268, 138] }),
        /* 回落腹前 */
        pose({ elL: [116, 158], haL: [144, 192], elR: [204, 158], haR: [176, 192] })
      ]
    },
    'jg-2': {
      title: '固肾腰', seal: '命门', qi: 'yang', cycleSec: 6.0,
      qiPaths: ['M 122 186 Q 152 150 202 152', 'M 126 204 C 122 248, 152 292, 206 300', 'M 138 176 Q 112 128 158 92'],
      points: [{ x: 134, y: 184, n: '命门' }, { x: 208, y: 298, n: '涌泉' }],
      frames: [
        /* 直立起势 */
        pose({ elL: [122, 150], haL: [146, 178], elR: [198, 150], haR: [174, 178], ftL: [134, 312], ftR: [186, 312] }),
        /* 前俯双手推至脚背 */
        pose({ head: [212, 166], neck: [194, 170], chest: [168, 174], waist: [136, 184], hipL: [128, 194], hipR: [144, 196], shL: [180, 168], elL: [198, 224], haL: [204, 294], shR: [188, 178], elR: [208, 232], haR: [214, 298], knL: [140, 252], ftL: [132, 312], knR: [174, 254], ftR: [196, 312] }),
        /* 抬头挺胸微后仰双臂上展 */
        pose({ head: [142, 74], neck: [148, 96], chest: [156, 126], waist: [164, 184], shL: [132, 114], elL: [110, 74], haL: [106, 40], shR: [184, 116], elR: [186, 74], haR: [174, 42], ftL: [134, 312], ftR: [186, 312] })
      ]
    },
    'jg-3': {
      title: '调理脾肤', seal: '单举', qi: 'yang', cycleSec: 6.2,
      qiPaths: ['M 142 186 C 120 144, 118 86, 136 38', 'M 178 156 C 198 178, 208 202, 210 236'],
      points: [{ x: 136, y: 38, n: '擎天' }, { x: 160, y: 166, n: '脾胃' }, { x: 208, y: 212, n: '按地' }],
      frames: [
        /* 左手擎天右手按地 */
        pose({ elL: [122, 76], haL: [136, 36], elR: [202, 166], haR: [210, 214] }),
        /* 腹前交错 */
        pose({ elL: [118, 152], haL: [152, 166], elR: [202, 152], haR: [168, 178] }),
        /* 右手擎天左手按地 */
        pose({ elL: [118, 166], haL: [110, 214], elR: [198, 76], haR: [184, 36] }),
        /* 腹前交错 */
        pose({ elL: [118, 152], haL: [152, 178], elR: [202, 152], haR: [168, 166] })
      ]
    },
    'jg-4': {
      title: '左肝右肺', seal: '射雕', qi: 'yang', cycleSec: 6.4,
      qiPaths: ['M 194 134 L 54 134', 'M 132 162 Q 160 122 230 134'],
      points: [{ x: 46, y: 134, n: '剑指' }, { x: 146, y: 164, n: '肝区' }, { x: 178, y: 142, n: '肺区' }],
      frames: [
        /* 马步向左开弓 */
        pose({ head: [148, 96], neck: [158, 116], chest: [160, 144], waist: [160, 198], hipL: [140, 210], hipR: [180, 210], shL: [132, 134], elL: [92, 134], haL: [46, 134], shR: [188, 134], elR: [228, 134], haR: [194, 138], knL: [106, 254], ftL: [96, 312], knR: [214, 254], ftR: [224, 312] }),
        /* 稍起回中胸前交叉 */
        pose({ elL: [126, 146], haL: [164, 136], elR: [194, 146], haR: [156, 136], knL: [120, 256], ftL: [102, 312], knR: [200, 256], ftR: [218, 312] }),
        /* 马步向右开弓 */
        pose({ head: [172, 96], neck: [162, 116], chest: [160, 144], waist: [160, 198], hipL: [140, 210], hipR: [180, 210], shL: [132, 134], elL: [92, 134], haL: [126, 138], shR: [188, 134], elR: [228, 134], haR: [274, 134], knL: [106, 254], ftL: [96, 312], knR: [214, 254], ftR: [224, 312] }),
        /* 稍起回中 */
        pose({ elL: [126, 146], haL: [164, 136], elR: [194, 146], haR: [156, 136], knL: [120, 256], ftL: [102, 312], knR: [200, 256], ftR: [218, 312] })
      ]
    },
    'jg-5': {
      title: '回头望足', seal: '心经', qi: 'yang', cycleSec: 6.4,
      qiPaths: ['M 186 92 C 228 140, 240 230, 218 304', 'M 160 140 C 136 116, 114 90, 96 58'],
      points: [{ x: 160, y: 140, n: '膻中' }, { x: 218, y: 310, n: '望足' }],
      frames: [
        /* 向右后方回头望足 */
        pose({ head: [182, 86], neck: [164, 108], chest: [158, 136], waist: [158, 192], hipL: [142, 204], hipR: [176, 204], shL: [130, 126], elL: [106, 94], haL: [94, 56], shR: [186, 134], elR: [204, 174], haR: [214, 214], knL: [122, 254], ftL: [110, 312], knR: [194, 256], ftR: [218, 312] }),
        /* 回中 */
        pose({ elL: [118, 152], haL: [146, 178], elR: [202, 152], haR: [174, 178] }),
        /* 向左后方回头望足 */
        pose({ head: [138, 86], neck: [156, 108], chest: [162, 136], waist: [162, 192], hipL: [144, 204], hipR: [178, 204], shL: [134, 134], elL: [116, 174], haL: [106, 214], shR: [190, 126], elR: [214, 94], haR: [226, 56], knL: [126, 256], ftL: [102, 312], knR: [198, 254], ftR: [210, 312] }),
        /* 回中 */
        pose({ elL: [118, 152], haL: [146, 178], elR: [202, 152], haR: [174, 178] })
      ]
    },
    'jg-6': {
      title: '向后瞧', seal: '五劳', qi: 'yang', cycleSec: 5.6,
      qiPaths: ['M 176 74 C 216 66, 246 78, 266 96', 'M 160 106 L 160 192'],
      points: [{ x: 160, y: 108, n: '大椎' }, { x: 180, y: 74, n: '神光' }],
      frames: [
        pose({ head: [176, 76], shL: [134, 118], elL: [114, 162], haL: [104, 208], shR: [186, 118], elR: [208, 162], haR: [218, 208] }),
        pose({ head: [160, 76], elL: [122, 158], haL: [124, 202], elR: [198, 158], haR: [196, 202] }),
        pose({ head: [144, 76], shL: [134, 118], elL: [112, 162], haL: [102, 208], shR: [186, 118], elR: [206, 162], haR: [216, 208] }),
        pose({ head: [160, 76], elL: [122, 158], haL: [124, 202], elR: [198, 158], haR: [196, 202] })
      ]
    },
    'jg-7': {
      title: '凤凰展翅', seal: '周身', qi: 'yang', cycleSec: 5.4,
      qiPaths: ['M 62 204 C 66 108, 164 44, 262 62', 'M 256 76 C 248 164, 164 218, 70 206'],
      points: [{ x: 262, y: 62, n: '展翼' }, { x: 160, y: 150, n: '周身劲' }, { x: 62, y: 204, n: '下探' }],
      frames: [
        /* 左下右高展翅 */
        pose({ head: [148, 86], neck: [154, 108], chest: [158, 136], shL: [128, 124], elL: [84, 152], haL: [62, 204], shR: [188, 122], elR: [232, 92], haR: [262, 62], knL: [122, 256], ftL: [112, 312], knR: [198, 256], ftR: [208, 312] }),
        /* 双翼平展 */
        pose({ elL: [86, 116], haL: [44, 116], elR: [234, 116], haR: [276, 116], knL: [126, 256], ftL: [114, 312], knR: [194, 256], ftR: [206, 312] }),
        /* 右下左高展翅 */
        pose({ head: [172, 86], neck: [166, 108], chest: [162, 136], shL: [132, 122], elL: [88, 92], haL: [58, 62], shR: [192, 124], elR: [236, 152], haR: [258, 204], knL: [122, 256], ftL: [112, 312], knR: [198, 256], ftR: [208, 312] }),
        /* 双翼平展 */
        pose({ elL: [86, 116], haL: [44, 116], elR: [234, 116], haR: [276, 116], knL: [126, 256], ftL: [114, 312], knR: [194, 256], ftR: [206, 312] })
      ]
    },
    'jg-8': {
      title: '两足顿顿', seal: '顿足', qi: 'yang', cycleSec: 3.4,
      qiPaths: ['M 160 66 L 160 296', 'M 122 308 Q 160 324 198 308', 'M 104 318 Q 160 338 216 318'],
      points: [{ x: 160, y: 60, n: '百会' }, { x: 160, y: 306, n: '顿震' }],
      frames: [
        /* 提踵向上拔长 */
        pose({ head: [160, 60], neck: [160, 82], chest: [160, 112], waist: [160, 172], hipL: [148, 184], hipR: [172, 184], shL: [132, 100], elL: [124, 146], haL: [124, 194], shR: [188, 100], elR: [196, 146], haR: [196, 194], knL: [148, 240], ftL: [148, 294], knR: [172, 240], ftR: [172, 294] }),
        /* 脚跟轻顿沉落 */
        pose({ head: [160, 82], neck: [160, 104], chest: [160, 134], waist: [160, 192], hipL: [148, 204], hipR: [172, 204], shL: [132, 122], elL: [122, 168], haL: [122, 214], shR: [188, 122], elR: [198, 168], haR: [198, 214], knL: [148, 260], ftL: [148, 314], knR: [172, 260], ftR: [172, 314] })
      ]
    },
    'jg-9': {
      title: '万气归丹', seal: '收功', qi: 'yang', cycleSec: 5.8,
      qiPaths: ['M 106 86 C 122 52, 198 52, 214 86', 'M 160 60 L 160 180'],
      points: [{ x: 160, y: 182, n: '归丹' }],
      frames: [
        pose({ elL: [88, 92], haL: [134, 48], elR: [232, 92], haR: [186, 48] }),
        pose({ elL: [112, 134], haL: [152, 134], elR: [208, 134], haR: [168, 134] }),
        pose({ elL: [118, 156], haL: [156, 184], elR: [202, 156], haR: [164, 184] })
      ]
    },

    /* 内八部 · 长寿功（柔和圆融循环） */
    'cs-1': {
      title: '窃吃长生酒', seal: '玉液', qi: 'yin', cycleSec: 5.2,
      qiPaths: ['M 160 88 C 160 120, 160 152, 160 184', 'M 146 78 A 14 14 0 1 1 174 78'],
      points: [{ x: 160, y: 84, n: '玉液' }, { x: 160, y: 184, n: '丹田' }],
      frames: [
        pose({ elL: [122, 156], haL: [146, 184], elR: [198, 156], haR: [174, 184] }),
        pose({ head: [160, 73], elL: [118, 154], haL: [148, 180], elR: [202, 154], haR: [172, 180] })
      ]
    },
    'cs-2': {
      title: '升降日月', seal: '任督', qi: 'yin', cycleSec: 6.0,
      qiPaths: ['M 142 196 C 102 162, 102 90, 146 58', 'M 174 58 C 218 90, 218 162, 178 196'],
      points: [{ x: 160, y: 62, n: '泥丸' }, { x: 160, y: 188, n: '丹田' }],
      frames: [
        /* 丹田抱球微蹲 */
        pose({ head: [160, 86], neck: [160, 108], chest: [160, 138], waist: [160, 196], hipL: [145, 208], hipR: [175, 208], shL: [132, 126], elL: [114, 164], haL: [144, 192], shR: [188, 126], elR: [206, 164], haR: [176, 192], knL: [138, 260], knR: [182, 260] }),
        /* 捧日升天 */
        pose({ head: [160, 72], neck: [160, 94], chest: [160, 124], waist: [160, 182], shL: [132, 112], elL: [112, 92], haL: [138, 56], shR: [188, 112], elR: [208, 92], haR: [182, 56] }),
        /* 翻掌沿中线降月 */
        pose({ elL: [114, 134], haL: [146, 134], elR: [206, 134], haR: [174, 134] })
      ]
    },
    'cs-3': {
      title: '内转太极', seal: '八卦', qi: 'yin', cycleSec: 5.6,
      qiPaths: ['M 116 158 C 116 118, 204 118, 204 158 C 204 198, 116 198, 116 158'],
      points: [{ x: 160, y: 158, n: '太极中宫' }],
      frames: [
        pose({ head: [154, 78], elL: [104, 144], haL: [132, 146], elR: [212, 158], haR: [182, 174] }),
        pose({ head: [160, 76], elL: [116, 124], haL: [154, 122], elR: [204, 130], haR: [176, 134] }),
        pose({ head: [166, 78], elL: [108, 158], haL: [138, 174], elR: [216, 144], haR: [188, 146] }),
        pose({ head: [160, 82], elL: [116, 168], haL: [148, 192], elR: [204, 168], haR: [172, 192] })
      ]
    },
    'cs-4': {
      title: '大转逍遥', seal: '无忧', qi: 'yin', cycleSec: 6.2,
      qiPaths: ['M 64 134 C 72 62, 248 62, 256 124', 'M 252 146 C 234 214, 84 214, 68 152'],
      points: [{ x: 160, y: 138, n: '舒胸' }, { x: 160, y: 188, n: '带脉' }],
      frames: [
        pose({ head: [152, 80], elL: [88, 92], haL: [66, 128], elR: [232, 148], haR: [250, 110] }),
        pose({ head: [160, 74], elL: [96, 76], haL: [122, 48], elR: [224, 76], haR: [198, 48] }),
        pose({ head: [168, 80], elL: [88, 148], haL: [70, 110], elR: [232, 92], haR: [254, 128] }),
        pose({ head: [160, 86], elL: [108, 168], haL: [138, 198], elR: [212, 168], haR: [182, 198] })
      ]
    },
    'cs-5': {
      title: '大雁腾空', seal: '吉祥', qi: 'yin', cycleSec: 5.2,
      qiPaths: ['M 46 138 Q 86 84 130 118', 'M 274 138 Q 234 84 190 118'],
      points: [{ x: 46, y: 124, n: '左翼' }, { x: 160, y: 132, n: '肺腑' }, { x: 274, y: 124, n: '右翼' }],
      frames: [
        /* 垂翼微屈 */
        pose({ head: [160, 84], neck: [160, 106], chest: [160, 136], waist: [160, 194], shL: [132, 124], elL: [116, 168], haL: [108, 214], shR: [188, 124], elR: [204, 168], haR: [212, 214], knL: [140, 260], knR: [180, 260] }),
        /* 御风展翅飘起 */
        pose({ head: [160, 72], neck: [160, 94], chest: [160, 124], waist: [160, 182], shL: [130, 112], elL: [86, 94], haL: [46, 114], shR: [190, 112], elR: [234, 94], haR: [274, 114] })
      ]
    },
    'cs-6': {
      title: '浪里行舟', seal: '行舟', qi: 'yin', cycleSec: 5.4,
      qiPaths: ['M 64 192 Q 112 164 160 192 T 256 192', 'M 78 214 Q 118 190 160 214 T 242 214'],
      points: [{ x: 160, y: 186, n: '中稳' }],
      frames: [
        /* 前涌乘浪 */
        pose({ head: [176, 80], neck: [172, 102], chest: [170, 132], waist: [164, 188], shL: [142, 120], elL: [130, 152], haL: [164, 162], shR: [196, 122], elR: [224, 146], haR: [252, 154], knL: [138, 254], ftL: [120, 312], knR: [198, 252], ftR: [206, 312] }),
        /* 后坐回引 */
        pose({ head: [144, 84], neck: [148, 106], chest: [150, 136], waist: [152, 192], shL: [122, 124], elL: [100, 160], haL: [130, 178], shR: [178, 124], elR: [196, 160], haR: [170, 178], knL: [126, 254], ftL: [120, 312], knR: [182, 254], ftR: [206, 312] })
      ]
    },
    'cs-7': {
      title: '白鹤踏波', seal: '定神', qi: 'yin', cycleSec: 6.4,
      qiPaths: ['M 160 62 L 160 184', 'M 110 296 Q 160 284 210 296'],
      points: [{ x: 160, y: 66, n: '灵台' }, { x: 136, y: 274, n: '踏波' }],
      frames: [
        /* 提左足展翼 */
        pose({ elL: [92, 124], haL: [62, 146], elR: [228, 124], haR: [258, 146], knL: [122, 234], ftL: [136, 272], knR: [172, 254], ftR: [172, 312] }),
        /* 落足回中 */
        pose({ elL: [118, 156], haL: [122, 198], elR: [202, 156], haR: [198, 198] }),
        /* 提右足展翼 */
        pose({ elL: [92, 124], haL: [62, 146], elR: [228, 124], haR: [258, 146], knL: [148, 254], ftL: [148, 312], knR: [198, 234], ftR: [184, 272] }),
        /* 落足回中 */
        pose({ elL: [118, 156], haL: [122, 198], elR: [202, 156], haR: [198, 198] })
      ]
    },
    'cs-8': {
      title: '鱼沉海底', seal: '归根', qi: 'yin', cycleSec: 6.0,
      qiPaths: ['M 160 80 L 160 212', 'M 122 146 C 122 188, 142 208, 160 212', 'M 198 146 C 198 188, 178 208, 160 212'],
      points: [{ x: 160, y: 204, n: '海底丹田' }],
      frames: [
        pose({ elL: [106, 134], haL: [142, 128], elR: [214, 134], haR: [178, 128] }),
        pose({ head: [160, 86], neck: [160, 108], chest: [160, 138], waist: [160, 196], shL: [132, 126], elL: [116, 166], haL: [146, 206], shR: [188, 126], elR: [204, 166], haR: [174, 206], knL: [138, 260], knR: [182, 260] })
      ]
    }
  };

  function robePath(p) {
    return 'M ' + p.shL[0].toFixed(1) + ' ' + p.shL[1].toFixed(1) +
      ' L ' + p.shR[0].toFixed(1) + ' ' + p.shR[1].toFixed(1) +
      ' L ' + (p.hipR[0] + 8).toFixed(1) + ' ' + (p.hipR[1] + 22).toFixed(1) +
      ' Q ' + p.waist[0].toFixed(1) + ' ' + (p.hipR[1] + 28).toFixed(1) + ' ' + (p.hipL[0] - 8).toFixed(1) + ' ' + (p.hipL[1] + 22).toFixed(1) + ' Z';
  }

  function renderMoveSVG(id, opts) {
    opts = opts || {};
    var cfg = POSES[id] || POSES['jg-1'];
    var p = cfg.frames[0];
    var uid = 'dg_' + id.replace(/[^a-z0-9]/gi, '_') + '_' + (opts.uid || 'm');
    var isYang = cfg.qi === 'yang';
    var qiStroke = isYang ? 'var(--qi-yang)' : 'var(--qi-yin)';
    var compact = !!opts.compact;

    var qiHtml = cfg.qiPaths.map(function (d, idx) {
      return '<path d="' + d + '" class="dg-qi-glow" stroke="' + qiStroke + '" fill="none"/>' +
        '<path d="' + d + '" class="dg-qi-flow" stroke="' + qiStroke + '" fill="none" style="animation-delay:' + (idx * 0.35) + 's" marker-end="url(#' + uid + '_arr)"/>';
    }).join('');

    var ptsHtml = (cfg.points || []).map(function (pt) {
      return '<g class="dg-pt">' +
        '<circle cx="' + pt.x + '" cy="' + pt.y + '" r="8" fill="' + qiStroke + '" opacity="0.22" class="dg-pt-ring"/>' +
        '<circle cx="' + pt.x + '" cy="' + pt.y + '" r="3.4" fill="' + qiStroke + '"/>' +
        (compact ? '' : '<text x="' + (pt.x + 10) + '" y="' + (pt.y + 4) + '" class="dg-pt-txt">' + pt.n + '</text>') +
      '</g>';
    }).join('');

    var vertTitle = cfg.title.split('').map(function (ch, i) {
      return '<tspan x="288" dy="' + (i === 0 ? 0 : 21) + '">' + ch + '</tspan>';
    }).join('');

    return '<svg class="move-svg ' + (isYang ? 'is-yang' : 'is-yin') + '" data-move-svg="' + id + '" viewBox="0 0 320 350" role="img" aria-label="' + cfg.title + '动态身法图谱">' +
      '<defs>' +
        '<marker id="' + uid + '_arr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">' +
          '<path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="' + qiStroke + '"/>' +
        '</marker>' +
      '</defs>' +
      '<rect x="10" y="10" width="300" height="330" rx="6" class="dg-frame-out" fill="none"/>' +
      '<rect x="16" y="16" width="288" height="318" rx="3" class="dg-frame-in" fill="none"/>' +
      '<circle cx="160" cy="172" r="102" class="dg-halo" fill="none"/>' +
      '<circle cx="160" cy="172" r="76" class="dg-halo-in" fill="none" stroke-dasharray="4 6"/>' +
      '<line x1="56" y1="318" x2="264" y2="318" class="dg-ground"/>' +
      '<g class="dg-qi-layer">' + qiHtml + '</g>' +
      '<path data-part="robe" d="' + robePath(p) + '" class="dg-robe"/>' +
      '<g class="dg-figure">' +
        '<circle data-part="bun" cx="' + p.head[0] + '" cy="' + (p.head[1] - 18) + '" r="5" class="dg-bun"/>' +
        '<circle data-part="head" cx="' + p.head[0] + '" cy="' + p.head[1] + '" r="14" class="dg-head"/>' +
        '<line data-part="spine" x1="' + p.neck[0] + '" y1="' + p.neck[1] + '" x2="' + p.waist[0] + '" y2="' + p.waist[1] + '" class="dg-spine" stroke-width="2.4" stroke-linecap="round"/>' +
        '<line data-part="uaL" x1="' + p.shL[0] + '" y1="' + p.shL[1] + '" x2="' + p.elL[0] + '" y2="' + p.elL[1] + '" class="dg-body" stroke-width="3.2" stroke-linecap="round"/>' +
        '<line data-part="laL" x1="' + p.elL[0] + '" y1="' + p.elL[1] + '" x2="' + p.haL[0] + '" y2="' + p.haL[1] + '" class="dg-body" stroke-width="2.8" stroke-linecap="round"/>' +
        '<line data-part="uaR" x1="' + p.shR[0] + '" y1="' + p.shR[1] + '" x2="' + p.elR[0] + '" y2="' + p.elR[1] + '" class="dg-body" stroke-width="3.2" stroke-linecap="round"/>' +
        '<line data-part="laR" x1="' + p.elR[0] + '" y1="' + p.elR[1] + '" x2="' + p.haR[0] + '" y2="' + p.haR[1] + '" class="dg-body" stroke-width="2.8" stroke-linecap="round"/>' +
        '<circle data-part="haL" cx="' + p.haL[0] + '" cy="' + p.haL[1] + '" r="4.2" class="dg-hand"/>' +
        '<circle data-part="haR" cx="' + p.haR[0] + '" cy="' + p.haR[1] + '" r="4.2" class="dg-hand"/>' +
        '<line data-part="ulL" x1="' + p.hipL[0] + '" y1="' + p.hipL[1] + '" x2="' + p.knL[0] + '" y2="' + p.knL[1] + '" class="dg-body" stroke-width="3.4" stroke-linecap="round"/>' +
        '<line data-part="llL" x1="' + p.knL[0] + '" y1="' + p.knL[1] + '" x2="' + p.ftL[0] + '" y2="' + p.ftL[1] + '" class="dg-body" stroke-width="3.0" stroke-linecap="round"/>' +
        '<line data-part="ulR" x1="' + p.hipR[0] + '" y1="' + p.hipR[1] + '" x2="' + p.knR[0] + '" y2="' + p.knR[1] + '" class="dg-body" stroke-width="3.4" stroke-linecap="round"/>' +
        '<line data-part="llR" x1="' + p.knR[0] + '" y1="' + p.knR[1] + '" x2="' + p.ftR[0] + '" y2="' + p.ftR[1] + '" class="dg-body" stroke-width="3.0" stroke-linecap="round"/>' +
        '<line data-part="ftL" x1="' + (p.ftL[0] - 11) + '" y1="' + p.ftL[1] + '" x2="' + (p.ftL[0] + 9) + '" y2="' + p.ftL[1] + '" class="dg-body" stroke-width="3" stroke-linecap="round"/>' +
        '<line data-part="ftR" x1="' + (p.ftR[0] - 9) + '" y1="' + p.ftR[1] + '" x2="' + (p.ftR[0] + 11) + '" y2="' + p.ftR[1] + '" class="dg-body" stroke-width="3" stroke-linecap="round"/>' +
      '</g>' +
      ptsHtml +
      (compact ? '' :
        '<g class="dg-inscribe">' +
          '<text x="288" y="44" class="dg-vert" text-anchor="middle">' + vertTitle + '</text>' +
          '<rect x="26" y="28" width="24" height="44" rx="2" class="dg-seal-box"/>' +
          '<text x="38" y="46" class="dg-seal-txt" text-anchor="middle">' + cfg.seal.charAt(0) + '</text>' +
          '<text x="38" y="64" class="dg-seal-txt" text-anchor="middle">' + (cfg.seal.charAt(1) || '') + '</text>' +
        '</g>') +
    '</svg>';
  }

  /* ===== 60fps 骨骼关键帧插值动画控制器 ===== */
  var activeAnims = typeof WeakMap === 'function' ? new WeakMap() : null;

  function ease(t) { return 0.5 - 0.5 * Math.cos(Math.PI * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function applyPoseToSVG(svg, p) {
    function setLine(part, a, b) {
      var el = svg.querySelector('[data-part="' + part + '"]');
      if (!el) return;
      el.setAttribute('x1', a[0].toFixed(1)); el.setAttribute('y1', a[1].toFixed(1));
      el.setAttribute('x2', b[0].toFixed(1)); el.setAttribute('y2', b[1].toFixed(1));
    }
    function setCircle(part, x, y) {
      var el = svg.querySelector('[data-part="' + part + '"]');
      if (!el) return;
      el.setAttribute('cx', x.toFixed(1)); el.setAttribute('cy', y.toFixed(1));
    }
    var robe = svg.querySelector('[data-part="robe"]');
    if (robe) robe.setAttribute('d', robePath(p));
    setCircle('head', p.head[0], p.head[1]);
    setCircle('bun', p.head[0], p.head[1] - 18);
    setLine('spine', p.neck, p.waist);
    setLine('uaL', p.shL, p.elL); setLine('laL', p.elL, p.haL);
    setLine('uaR', p.shR, p.elR); setLine('laR', p.elR, p.haR);
    setCircle('haL', p.haL[0], p.haL[1]); setCircle('haR', p.haR[0], p.haR[1]);
    setLine('ulL', p.hipL, p.knL); setLine('llL', p.knL, p.ftL);
    setLine('ulR', p.hipR, p.knR); setLine('llR', p.knR, p.ftR);
    setLine('ftL', [p.ftL[0] - 11, p.ftL[1]], [p.ftL[0] + 9, p.ftL[1]]);
    setLine('ftR', [p.ftR[0] - 9, p.ftR[1]], [p.ftR[0] + 11, p.ftR[1]]);
  }

  function stopMoveAnimation(container) {
    if (!container || !activeAnims) return;
    var ctrl = activeAnims.get(container);
    if (ctrl && ctrl.raf) cancelAnimationFrame(ctrl.raf);
    activeAnims.delete(container);
  }

  function startMoveAnimation(container, id, opts) {
    if (!container) return null;
    stopMoveAnimation(container);
    var svg = container.querySelector ? container.querySelector('svg[data-move-svg]') : null;
    var cfg = POSES[id] || POSES['jg-1'];
    if (!svg || !cfg.frames || cfg.frames.length < 2 || typeof requestAnimationFrame !== 'function') return null;

    var ctrl = {
      paused: false,
      speed: (opts && opts.speed) || 1.0,
      elapsed: 0,
      lastTs: 0,
      raf: 0
    };
    var n = cfg.frames.length;
    var segSec = (cfg.cycleSec || 5.4) / n;

    function tick(ts) {
      if (!svg.isConnected) { stopMoveAnimation(container); return; }
      if (!ctrl.lastTs) ctrl.lastTs = ts;
      var dt = Math.min(0.1, (ts - ctrl.lastTs) / 1000);
      ctrl.lastTs = ts;
      if (!ctrl.paused) {
        ctrl.elapsed += dt * ctrl.speed;
        var pos = (ctrl.elapsed / segSec) % n;
        var i0 = Math.floor(pos);
        var i1 = (i0 + 1) % n;
        var t = ease(pos - i0);
        var f0 = cfg.frames[i0], f1 = cfg.frames[i1], cur = {};
        for (var k = 0; k < JOINT_KEYS.length; k++) {
          var jk = JOINT_KEYS[k];
          cur[jk] = [lerp(f0[jk][0], f1[jk][0], t), lerp(f0[jk][1], f1[jk][1], t)];
        }
        applyPoseToSVG(svg, cur);
      }
      ctrl.raf = requestAnimationFrame(tick);
    }

    ctrl.raf = requestAnimationFrame(tick);
    if (activeAnims) activeAnims.set(container, ctrl);
    return ctrl;
  }

  function setMoveFrame(container, id, frameIdx) {
    if (!container) return;
    var svg = container.querySelector ? container.querySelector('svg[data-move-svg]') : null;
    var cfg = POSES[id] || POSES['jg-1'];
    if (!svg || !cfg.frames || !cfg.frames.length) return;
    var idx = ((frameIdx || 0) % cfg.frames.length + cfg.frames.length) % cfg.frames.length;
    if (activeAnims && activeAnims.has(container)) {
      activeAnims.get(container).paused = true;
    }
    applyPoseToSVG(svg, cfg.frames[idx]);
  }

  root.JINGANG_DIAGRAMS = {
    renderMoveSVG: renderMoveSVG,
    startMoveAnimation: startMoveAnimation,
    stopMoveAnimation: stopMoveAnimation,
    setMoveFrame: setMoveFrame,
    POSES: POSES
  };
})(window);
