/* 道门武功秘籍 · 古籍白描身法与真气轨迹 SVG 图谱生成器
   18 幅招式独立构图：白描人物骨骼衣袂 + 动态发光真气运行箭弧 + 关键穴位光点 + 竖排古籍题字与朱砂印 */
(function (root) {
  'use strict';

  /* 每一式的姿态几何（坐标系 0..320 x 0..360，中心 x=160） */
  var POSES = {
    'jg-0': {
      title: '预备归中', seal: '聚气', qi: 'yang',
      head: [160, 74], neck: [160, 96], chest: [160, 126], waist: [160, 186], hipL: [145, 198], hipR: [175, 198],
      shL: [130, 114], elL: [118, 152], haL: [148, 174],
      shR: [190, 114], elR: [202, 152], haR: [172, 184],
      knL: [142, 256], ftL: [136, 312], knR: [178, 256], ftR: [184, 312],
      qiPaths: [
        'M 160 54 C 160 95, 160 135, 160 176',
        'M 110 156 Q 130 184 156 180',
        'M 210 156 Q 190 184 164 180'
      ],
      points: [{ x: 160, y: 58, n: '百会' }, { x: 160, y: 180, n: '下丹田' }]
    },
    'jg-1': {
      title: '双手插顶', seal: '三焦', qi: 'yang',
      head: [160, 92], neck: [160, 112], chest: [160, 140], waist: [160, 196], hipL: [147, 208], hipR: [173, 208],
      shL: [134, 126], elL: [138, 80], haL: [152, 42],
      shR: [186, 126], elR: [182, 80], haR: [168, 42],
      knL: [146, 260], ftL: [145, 306], knR: [174, 260], ftR: [175, 306],
      tiptoe: true,
      qiPaths: [
        'M 160 300 L 160 190 L 160 44',
        'M 136 52 C 92 84, 86 156, 108 214',
        'M 184 52 C 228 84, 234 156, 212 214'
      ],
      points: [{ x: 160, y: 42, n: '插顶' }, { x: 160, y: 146, n: '中焦' }, { x: 160, y: 196, n: '下焦' }]
    },
    'jg-2': {
      title: '固肾腰', seal: '命门', qi: 'yang',
      head: [212, 166], neck: [194, 170], chest: [168, 174], waist: [136, 184], hipL: [128, 194], hipR: [144, 196],
      shL: [180, 168], elL: [198, 224], haL: [204, 294],
      shR: [188, 178], elR: [208, 232], haR: [214, 298],
      knL: [140, 252], ftL: [132, 312], knR: [174, 254], ftR: [196, 312],
      qiPaths: [
        'M 122 186 Q 152 150 202 152',
        'M 126 204 C 122 248, 152 292, 206 300',
        'M 138 176 Q 112 128 158 92'
      ],
      points: [{ x: 134, y: 184, n: '命门' }, { x: 208, y: 298, n: '涌泉' }]
    },
    'jg-3': {
      title: '调理脾肤', seal: '单举', qi: 'yang',
      head: [160, 86], neck: [160, 106], chest: [160, 134], waist: [160, 192], hipL: [145, 204], hipR: [175, 204],
      shL: [132, 122], elL: [124, 78], haL: [136, 38],
      shR: [188, 122], elR: [202, 166], haR: [208, 212],
      knL: [142, 258], ftL: [136, 312], knR: [178, 258], ftR: [184, 312],
      qiPaths: [
        'M 142 186 C 120 144, 118 86, 136 38',
        'M 178 156 C 198 178, 208 202, 210 236'
      ],
      points: [{ x: 136, y: 38, n: '擎天' }, { x: 160, y: 166, n: '脾胃' }, { x: 208, y: 212, n: '按地' }]
    },
    'jg-4': {
      title: '左肝右肺', seal: '射雕', qi: 'yang',
      head: [148, 96], neck: [158, 116], chest: [160, 144], waist: [160, 198], hipL: [140, 210], hipR: [180, 210],
      shL: [132, 134], elL: [92, 134], haL: [46, 134],
      shR: [188, 134], elR: [228, 134], haR: [194, 138],
      knL: [106, 254], ftL: [96, 312], knR: [214, 254], ftR: [224, 312],
      qiPaths: [
        'M 194 134 L 54 134',
        'M 132 162 Q 160 122 230 134'
      ],
      points: [{ x: 46, y: 134, n: '剑指' }, { x: 146, y: 164, n: '肝区' }, { x: 178, y: 142, n: '肺区' }]
    },
    'jg-5': {
      title: '回头望足', seal: '心经', qi: 'yang',
      head: [182, 86], neck: [164, 108], chest: [158, 136], waist: [158, 192], hipL: [142, 204], hipR: [176, 204],
      shL: [130, 126], elL: [106, 94], haL: [94, 56],
      shR: [186, 134], elR: [204, 174], haR: [214, 214],
      knL: [122, 254], ftL: [110, 312], knR: [194, 256], ftR: [218, 312],
      qiPaths: [
        'M 186 92 C 228 140, 240 230, 218 304',
        'M 160 140 C 136 116, 114 90, 96 58'
      ],
      points: [{ x: 160, y: 140, n: '膻中' }, { x: 218, y: 310, n: '望足' }]
    },
    'jg-6': {
      title: '向后瞧', seal: '五劳', qi: 'yang',
      head: [174, 76], neck: [160, 98], chest: [160, 128], waist: [160, 188], hipL: [145, 200], hipR: [175, 200],
      shL: [130, 118], elL: [114, 162], haL: [106, 208],
      shR: [190, 118], elR: [208, 162], haR: [216, 208],
      knL: [144, 256], ftL: [138, 312], knR: [176, 256], ftR: [182, 312],
      qiPaths: [
        'M 176 74 C 216 66, 246 78, 266 96',
        'M 160 106 L 160 192',
        'M 124 126 Q 100 170 104 218',
        'M 196 126 Q 220 170 216 218'
      ],
      points: [{ x: 160, y: 108, n: '大椎' }, { x: 180, y: 74, n: '神光' }]
    },
    'jg-7': {
      title: '凤凰展翅', seal: '周身', qi: 'yang',
      head: [148, 86], neck: [154, 108], chest: [158, 136], waist: [160, 192], hipL: [140, 204], hipR: [180, 204],
      shL: [128, 124], elL: [84, 152], haL: [62, 204],
      shR: [188, 122], elR: [232, 92], haR: [262, 62],
      knL: [122, 256], ftL: [112, 312], knR: [198, 256], ftR: [208, 312],
      qiPaths: [
        'M 62 204 C 66 108, 164 44, 262 62',
        'M 256 76 C 248 164, 164 218, 70 206'
      ],
      points: [{ x: 262, y: 62, n: '展翼' }, { x: 160, y: 150, n: '周身劲' }, { x: 62, y: 204, n: '下探' }]
    },
    'jg-8': {
      title: '两足顿顿', seal: '顿足', qi: 'yang',
      head: [160, 74], neck: [160, 96], chest: [160, 126], waist: [160, 186], hipL: [148, 198], hipR: [172, 198],
      shL: [132, 114], elL: [124, 160], haL: [124, 208],
      shR: [188, 114], elR: [196, 160], haR: [196, 208],
      knL: [148, 252], ftL: [148, 298], knR: [172, 252], ftR: [172, 298],
      tiptoe: true,
      shockwave: true,
      qiPaths: [
        'M 160 66 L 160 296',
        'M 122 308 Q 160 324 198 308',
        'M 104 318 Q 160 338 216 318'
      ],
      points: [{ x: 160, y: 60, n: '百会' }, { x: 160, y: 306, n: '顿震' }]
    },
    'jg-9': {
      title: '万气归丹', seal: '收功', qi: 'yang',
      head: [160, 76], neck: [160, 98], chest: [160, 128], waist: [160, 186], hipL: [146, 198], hipR: [174, 198],
      shL: [132, 116], elL: [116, 152], haL: [156, 182],
      shR: [188, 116], elR: [204, 152], haR: [164, 182],
      knL: [145, 256], ftL: [142, 312], knR: [175, 256], ftR: [178, 312],
      qiPaths: [
        'M 106 86 C 122 52, 198 52, 214 86',
        'M 160 60 L 160 180',
        'M 134 180 A 26 26 0 1 0 186 180 A 26 26 0 1 0 134 180'
      ],
      points: [{ x: 160, y: 182, n: '归丹' }]
    },

    /* 内八部 · 长寿功（青玉阴柔气脉） */
    'cs-1': {
      title: '窃吃长生酒', seal: '玉液', qi: 'yin',
      head: [160, 76], neck: [160, 98], chest: [160, 128], waist: [160, 188], hipL: [146, 200], hipR: [174, 200],
      shL: [132, 116], elL: [122, 158], haL: [144, 186],
      shR: [188, 116], elR: [198, 158], haR: [176, 186],
      knL: [144, 256], ftL: [140, 312], knR: [176, 256], ftR: [180, 312],
      qiPaths: [
        'M 160 88 C 160 120, 160 152, 160 184',
        'M 146 78 A 14 14 0 1 1 174 78'
      ],
      points: [{ x: 160, y: 84, n: '玉液' }, { x: 160, y: 184, n: '丹田' }]
    },
    'cs-2': {
      title: '升降日月', seal: '任督', qi: 'yin',
      head: [160, 82], neck: [160, 102], chest: [160, 132], waist: [160, 190], hipL: [145, 202], hipR: [175, 202],
      shL: [132, 120], elL: [112, 102], haL: [138, 70],
      shR: [188, 120], elR: [208, 102], haR: [182, 70],
      knL: [142, 256], ftL: [136, 312], knR: [178, 256], ftR: [184, 312],
      qiPaths: [
        'M 142 196 C 102 162, 102 90, 146 58',
        'M 174 58 C 218 90, 218 162, 178 196'
      ],
      points: [{ x: 160, y: 62, n: '泥丸' }, { x: 160, y: 188, n: '丹田' }]
    },
    'cs-3': {
      title: '内转太极', seal: '八卦', qi: 'yin',
      head: [160, 78], neck: [160, 100], chest: [160, 130], waist: [160, 188], hipL: [144, 200], hipR: [176, 200],
      shL: [130, 118], elL: [104, 148], haL: [134, 152],
      shR: [190, 118], elR: [216, 152], haR: [184, 172],
      knL: [140, 256], ftL: [132, 312], knR: [180, 256], ftR: [188, 312],
      qiPaths: [
        'M 116 158 C 116 118, 204 118, 204 158 C 204 198, 116 198, 116 158',
        'M 134 158 C 146 142, 174 174, 186 158'
      ],
      points: [{ x: 160, y: 158, n: '太极中宫' }]
    },
    'cs-4': {
      title: '大转逍遥', seal: '无忧', qi: 'yin',
      head: [154, 80], neck: [158, 102], chest: [160, 132], waist: [160, 190], hipL: [142, 202], hipR: [178, 202],
      shL: [130, 120], elL: [88, 92], haL: [66, 128],
      shR: [190, 120], elR: [232, 148], haR: [250, 110],
      knL: [136, 256], ftL: [126, 312], knR: [184, 256], ftR: [194, 312],
      qiPaths: [
        'M 64 134 C 72 62, 248 62, 256 124',
        'M 252 146 C 234 214, 84 214, 68 152'
      ],
      points: [{ x: 160, y: 138, n: '舒胸' }, { x: 160, y: 188, n: '带脉' }]
    },
    'cs-5': {
      title: '大雁腾空', seal: '吉祥', qi: 'yin',
      head: [160, 78], neck: [160, 100], chest: [160, 130], waist: [160, 188], hipL: [146, 200], hipR: [174, 200],
      shL: [130, 118], elL: [86, 104], haL: [46, 124],
      shR: [190, 118], elR: [234, 104], haR: [274, 124],
      knL: [144, 256], ftL: [138, 312], knR: [176, 256], ftR: [182, 312],
      qiPaths: [
        'M 46 138 Q 86 84 130 118',
        'M 274 138 Q 234 84 190 118',
        'M 160 184 L 160 112'
      ],
      points: [{ x: 46, y: 124, n: '左翼' }, { x: 160, y: 132, n: '肺腑' }, { x: 274, y: 124, n: '右翼' }]
    },
    'cs-6': {
      title: '浪里行舟', seal: '行舟', qi: 'yin',
      head: [170, 82], neck: [166, 104], chest: [164, 134], waist: [158, 190], hipL: [142, 202], hipR: [174, 202],
      shL: [136, 122], elL: [118, 156], haL: [144, 174],
      shR: [192, 124], elR: [216, 152], haR: [238, 162],
      knL: [132, 254], ftL: [120, 312], knR: [188, 254], ftR: [204, 312],
      qiPaths: [
        'M 64 192 Q 112 164 160 192 T 256 192',
        'M 78 214 Q 118 190 160 214 T 242 214'
      ],
      points: [{ x: 160, y: 186, n: '中稳' }]
    },
    'cs-7': {
      title: '白鹤踏波', seal: '定神', qi: 'yin',
      head: [160, 74], neck: [160, 96], chest: [160, 126], waist: [160, 184], hipL: [146, 196], hipR: [174, 196],
      shL: [130, 114], elL: [92, 124], haL: [62, 146],
      shR: [190, 114], elR: [228, 124], haR: [258, 146],
      knL: [122, 236], ftL: [136, 274], knR: [172, 254], ftR: [172, 312],
      qiPaths: [
        'M 160 62 L 160 184',
        'M 110 296 Q 160 284 210 296'
      ],
      points: [{ x: 160, y: 66, n: '灵台' }, { x: 136, y: 274, n: '踏波' }]
    },
    'cs-8': {
      title: '鱼沉海底', seal: '归根', qi: 'yin',
      head: [160, 82], neck: [160, 104], chest: [160, 134], waist: [160, 192], hipL: [145, 204], hipR: [175, 204],
      shL: [132, 122], elL: [116, 162], haL: [146, 202],
      shR: [188, 122], elR: [204, 162], haR: [174, 202],
      knL: [138, 256], ftL: [136, 312], knR: [182, 256], ftR: [184, 312],
      qiPaths: [
        'M 160 80 L 160 212',
        'M 122 146 C 122 188, 142 208, 160 212',
        'M 198 146 C 198 188, 178 208, 160 212'
      ],
      points: [{ x: 160, y: 204, n: '海底丹田' }]
    }
  };

  function line(a, b, cls, w) {
    return '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" class="' + cls + '" stroke-width="' + (w || 3) + '" stroke-linecap="round"/>';
  }

  function renderMoveSVG(id, opts) {
    opts = opts || {};
    var p = POSES[id] || POSES['jg-1'];
    var uid = 'dg_' + id.replace(/[^a-z0-9]/gi, '_') + '_' + (opts.uid || 'm');
    var isYang = p.qi === 'yang';
    var qiStroke = isYang ? 'var(--qi-yang)' : 'var(--qi-yin)';
    var compact = !!opts.compact;

    var robe = 'M ' + p.shL[0] + ' ' + p.shL[1] +
      ' L ' + p.shR[0] + ' ' + p.shR[1] +
      ' L ' + (p.hipR[0] + 8) + ' ' + (p.hipR[1] + 22) +
      ' Q ' + p.waist[0] + ' ' + (p.hipR[1] + 28) + ' ' + (p.hipL[0] - 8) + ' ' + (p.hipL[1] + 22) + ' Z';

    var qiHtml = p.qiPaths.map(function (d, idx) {
      return '<path d="' + d + '" class="dg-qi-glow" stroke="' + qiStroke + '" fill="none"/>' +
        '<path d="' + d + '" class="dg-qi-flow" stroke="' + qiStroke + '" fill="none" style="animation-delay:' + (idx * 0.35) + 's" marker-end="url(#' + uid + '_arr)"/>';
    }).join('');

    var ptsHtml = (p.points || []).map(function (pt) {
      return '<g class="dg-pt">' +
        '<circle cx="' + pt.x + '" cy="' + pt.y + '" r="8" fill="' + qiStroke + '" opacity="0.22" class="dg-pt-ring"/>' +
        '<circle cx="' + pt.x + '" cy="' + pt.y + '" r="3.4" fill="' + qiStroke + '"/>' +
        (compact ? '' : '<text x="' + (pt.x + 10) + '" y="' + (pt.y + 4) + '" class="dg-pt-txt">' + pt.n + '</text>') +
      '</g>';
    }).join('');

    var groundY = p.tiptoe ? 316 : 318;
    var footL = p.tiptoe
      ? '<path d="M ' + (p.ftL[0] - 10) + ' ' + (p.ftL[1] + 10) + ' Q ' + p.ftL[0] + ' ' + (p.ftL[1] + 2) + ' ' + (p.ftL[0] + 8) + ' ' + (p.ftL[1] + 12) + '" class="dg-body" fill="none" stroke-width="2.5"/>'
      : '<line x1="' + (p.ftL[0] - 11) + '" y1="' + p.ftL[1] + '" x2="' + (p.ftL[0] + 9) + '" y2="' + p.ftL[1] + '" class="dg-body" stroke-width="3" stroke-linecap="round"/>';
    var footR = p.tiptoe
      ? '<path d="M ' + (p.ftR[0] - 8) + ' ' + (p.ftR[1] + 12) + ' Q ' + p.ftR[0] + ' ' + (p.ftR[1] + 2) + ' ' + (p.ftR[0] + 10) + ' ' + (p.ftR[1] + 10) + '" class="dg-body" fill="none" stroke-width="2.5"/>'
      : '<line x1="' + (p.ftR[0] - 9) + '" y1="' + p.ftR[1] + '" x2="' + (p.ftR[0] + 11) + '" y2="' + p.ftR[1] + '" class="dg-body" stroke-width="3" stroke-linecap="round"/>';

    var vertTitle = p.title.split('').map(function (ch, i) {
      return '<tspan x="288" dy="' + (i === 0 ? 0 : 21) + '">' + ch + '</tspan>';
    }).join('');

    return '<svg class="move-svg ' + (isYang ? 'is-yang' : 'is-yin') + '" viewBox="0 0 320 350" role="img" aria-label="' + p.title + '身法图谱">' +
      '<defs>' +
        '<marker id="' + uid + '_arr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">' +
          '<path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="' + qiStroke + '"/>' +
        '</marker>' +
      '</defs>' +
      /* 古籍内框与八卦暗圆 */
      '<rect x="10" y="10" width="300" height="330" rx="6" class="dg-frame-out" fill="none"/>' +
      '<rect x="16" y="16" width="288" height="318" rx="3" class="dg-frame-in" fill="none"/>' +
      '<circle cx="160" cy="172" r="102" class="dg-halo" fill="none"/>' +
      '<circle cx="160" cy="172" r="76" class="dg-halo-in" fill="none" stroke-dasharray="4 6"/>' +
      /* 地脉线 */
      '<line x1="56" y1="' + groundY + '" x2="264" y2="' + groundY + '" class="dg-ground"/>' +
      /* 真气运行轨 */
      '<g class="dg-qi-layer">' + qiHtml + '</g>' +
      /* 道袍轮廓（古籍版画质感） */
      '<path d="' + robe + '" class="dg-robe"/>' +
      /* 人物骨架白描 */
      '<g class="dg-figure">' +
        /* 发髻与头 */
        '<circle cx="' + p.head[0] + '" cy="' + (p.head[1] - 18) + '" r="5" class="dg-bun"/>' +
        '<circle cx="' + p.head[0] + '" cy="' + p.head[1] + '" r="14" class="dg-head"/>' +
        line(p.neck, p.waist, 'dg-spine', 2.4) +
        /* 双臂 */
        line(p.shL, p.elL, 'dg-body', 3.2) +
        line(p.elL, p.haL, 'dg-body', 2.8) +
        line(p.shR, p.elR, 'dg-body', 3.2) +
        line(p.elR, p.haR, 'dg-body', 2.8) +
        '<circle cx="' + p.haL[0] + '" cy="' + p.haL[1] + '" r="4.2" class="dg-hand"/>' +
        '<circle cx="' + p.haR[0] + '" cy="' + p.haR[1] + '" r="4.2" class="dg-hand"/>' +
        /* 双腿 */
        line(p.hipL, p.knL, 'dg-body', 3.4) +
        line(p.knL, p.ftL, 'dg-body', 3.0) +
        line(p.hipR, p.knR, 'dg-body', 3.4) +
        line(p.knR, p.ftR, 'dg-body', 3.0) +
        footL + footR +
      '</g>' +
      /* 穴位光点 */
      ptsHtml +
      /* 古籍竖排题款 + 朱砂篆印 */
      (compact ? '' :
        '<g class="dg-inscribe">' +
          '<text x="288" y="44" class="dg-vert" text-anchor="middle">' + vertTitle + '</text>' +
          '<rect x="26" y="28" width="24" height="44" rx="2" class="dg-seal-box"/>' +
          '<text x="38" y="46" class="dg-seal-txt" text-anchor="middle">' + p.seal.charAt(0) + '</text>' +
          '<text x="38" y="64" class="dg-seal-txt" text-anchor="middle">' + (p.seal.charAt(1) || '') + '</text>' +
        '</g>') +
    '</svg>';
  }

  root.JINGANG_DIAGRAMS = {
    renderMoveSVG: renderMoveSVG,
    POSES: POSES
  };
})(window);
