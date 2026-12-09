/* 易术堂 · 医门《识症医鉴》直观医学特征 SVG 图谱引擎
   含：① 首页可点击人体 8 大区域交互图 ② 各病症高辨识度临床特征对比 / 疼痛热区定位图谱 */
(function (root) {
  'use strict';

  /* ===== 首页交互式人体分区图 ===== */
  function renderBodyMapSVG(activeRegion) {
    function cls(id) { return 'bm-zone' + (activeRegion === id ? ' active' : ''); }
    return '<svg class="bodymap-svg" viewBox="0 0 320 340" role="img" aria-label="人体部位交互识症图">' +
      /* 背景微网格圆环 */
      '<circle cx="160" cy="170" r="142" fill="none" stroke="var(--line)" stroke-dasharray="3 6"/>' +
      '<circle cx="160" cy="170" r="108" fill="none" stroke="var(--line-soft)"/>' +
      /* 人体柔和底廓 */
      '<g class="bm-silhouette" opacity="0.28">' +
        '<circle cx="160" cy="48" r="22"/>' +
        '<rect x="148" y="70" width="24" height="16" rx="6"/>' +
        '<path d="M114 92 Q160 82 206 92 L214 198 Q160 208 106 198 Z"/>' +
        '<path d="M112 98 L82 186 L96 192 L120 118 Z"/>' +
        '<path d="M208 98 L238 186 L224 192 L200 118 Z"/>' +
        '<path d="M118 198 L112 312 L138 312 L152 212 Z"/>' +
        '<path d="M202 198 L208 312 L182 312 L168 212 Z"/>' +
      '</g>' +

      /* 可点击热点分区 */
      '<g class="' + cls('head') + '" data-region="head" tabindex="0">' +
        '<circle cx="160" cy="48" r="24"/>' +
        '<line x1="184" y1="42" x2="226" y2="32" class="bm-leader"/>' +
        '<text x="230" y="36" class="bm-lbl">头面五官</text>' +
      '</g>' +

      '<g class="' + cls('throat') + '" data-region="throat" tabindex="0">' +
        '<rect x="144" y="70" width="32" height="20" rx="8"/>' +
        '<line x1="144" y1="80" x2="94" y2="66" class="bm-leader"/>' +
        '<text x="90" y="70" text-anchor="end" class="bm-lbl">咽喉口腔</text>' +
      '</g>' +

      '<g class="' + cls('chest') + '" data-region="chest" tabindex="0">' +
        '<rect x="118" y="94" width="84" height="48" rx="14"/>' +
        '<line x1="202" y1="116" x2="236" y2="108" class="bm-leader"/>' +
        '<text x="240" y="112" class="bm-lbl">胸肺心脏</text>' +
      '</g>' +

      '<g class="' + cls('abdomen') + '" data-region="abdomen" tabindex="0">' +
        '<rect x="120" y="146" width="80" height="50" rx="14"/>' +
        '<line x1="120" y1="170" x2="84" y2="164" class="bm-leader"/>' +
        '<text x="80" y="168" text-anchor="end" class="bm-lbl">腹部消化</text>' +
      '</g>' +

      '<g class="' + cls('spine') + '" data-region="spine" tabindex="0">' +
        '<rect x="153" y="98" width="14" height="94" rx="7"/>' +
        '<line x1="167" y1="186" x2="236" y2="196" class="bm-leader"/>' +
        '<text x="240" y="200" class="bm-lbl">颈肩腰背</text>' +
      '</g>' +

      '<g class="' + cls('limbs') + '" data-region="limbs" tabindex="0">' +
        '<rect x="114" y="208" width="32" height="98" rx="12"/>' +
        '<rect x="174" y="208" width="32" height="98" rx="12"/>' +
        '<line x1="206" y1="262" x2="236" y2="262" class="bm-leader"/>' +
        '<text x="240" y="266" class="bm-lbl">四肢关节</text>' +
      '</g>' +

      /* 皮肤体表与全身急症快捷徽章 */
      '<g class="' + cls('skin') + '" data-region="skin" tabindex="0">' +
        '<rect x="14" y="220" width="80" height="30" rx="15"/>' +
        '<text x="54" y="239" text-anchor="middle" class="bm-lbl-pill">皮肤体表</text>' +
      '</g>' +
      '<g class="' + cls('systemic') + '" data-region="systemic" tabindex="0">' +
        '<rect x="14" y="262" width="80" height="30" rx="15"/>' +
        '<text x="54" y="281" text-anchor="middle" class="bm-lbl-pill">全身急症</text>' +
      '</g>' +
    '</svg>';
  }

  /* ===== 病症临床特征直观图谱 ===== */
  function frame(title, body, legend) {
    return '<svg class="vis-svg" viewBox="0 0 360 220" role="img" aria-label="' + title + '">' +
      '<rect x="4" y="4" width="352" height="212" rx="10" class="vis-bg"/>' +
      '<text x="16" y="24" class="vis-cap">' + title + '</text>' +
      body +
      (legend ? '<text x="180" y="205" text-anchor="middle" class="vis-note">' + legend + '</text>' : '') +
    '</svg>';
  }

  function torsoBase(cx) {
    return '<g class="vis-torso">' +
      '<circle cx="' + cx + '" cy="54" r="14"/>' +
      '<path d="M' + (cx - 34) + ' 74 Q' + cx + ' 66 ' + (cx + 34) + ' 74 L' + (cx + 30) + ' 176 Q' + cx + ' 184 ' + (cx - 30) + ' 176 Z"/>' +
    '</g>';
  }

  function renderDiseaseVisual(type, name) {
    switch (type) {
      /* 1. 荨麻疹 vs 蚊子叮咬（用户最核心痛点：左右对照一眼看懂） */
      case 'skin_urticaria_vs_mosquito':
        return frame('直观对比：荨麻疹风团 vs 蚊子叮咬',
          /* 左框：荨麻疹 */
          '<rect x="14" y="34" width="158" height="150" rx="8" class="vis-skin-box"/>' +
          '<text x="93" y="52" text-anchor="middle" class="vis-sub-red">荨麻疹（风团）</text>' +
          /* 不规则隆起地图状风团，无中心针眼 */
          '<path d="M36 92 Q52 72 78 82 Q102 74 116 92 Q122 114 96 118 Q68 126 42 114 Q28 106 36 92 Z" fill="#e56b6f" fill-opacity=".35" stroke="#e56b6f" stroke-width="2"/>' +
          '<path d="M52 94 Q68 84 94 92 Q104 104 86 110 Q60 112 52 94 Z" fill="#f7d6d8" fill-opacity=".55"/>' +
          '<ellipse cx="132" cy="134" rx="22" ry="12" fill="#e56b6f" fill-opacity=".35" stroke="#e56b6f" stroke-width="1.8"/>' +
          '<ellipse cx="64" cy="144" rx="18" ry="10" fill="#e56b6f" fill-opacity=".3" stroke="#e56b6f" stroke-width="1.5"/>' +
          '<text x="93" y="174" text-anchor="middle" class="vis-small">无针眼 · 成片隆起 · 24h搬家消退</text>' +

          /* 右框：蚊子包 */
          '<rect x="188" y="34" width="158" height="150" rx="8" class="vis-skin-box"/>' +
          '<text x="267" y="52" text-anchor="middle" class="vis-sub-jade">蚊子叮咬</text>' +
          '<circle cx="267" cy="108" r="24" fill="#e89a78" fill-opacity=".28" stroke="#e89a78" stroke-width="1.8"/>' +
          '<circle cx="267" cy="108" r="10" fill="#e05252" fill-opacity=".45"/>' +
          '<circle cx="267" cy="108" r="2.6" fill="#ff2a2a"/>' +
          '<line x1="274" y1="102" x2="306" y2="82" stroke="var(--gold)" stroke-width="1.2"/>' +
          '<text x="308" y="84" class="vis-tiny">中心针眼</text>' +
          '<text x="267" y="174" text-anchor="middle" class="vis-small">孤立圆包 · 中心红点 · 固定数天</text>',
          '关键：按压褪色、几小时内此起彼伏不留痕 ＝ 高度警惕荨麻疹');

      /* 2. 带状疱疹：严格单侧不过中线 */
      case 'skin_zoster':
        return frame('特征图谱：单侧神经带状水疱（通常不过中线）',
          torsoBase(130) +
          '<line x1="130" y1="64" x2="130" y2="184" stroke="var(--jade)" stroke-width="1.6" stroke-dasharray="4 4"/>' +
          '<text x="130" y="194" text-anchor="middle" class="vis-tiny">身体正中线（界限）</text>' +
          /* 右侧带状红斑与成簇水疱 */
          '<path d="M133 114 Q152 118 162 126 Q154 138 133 134 Z" fill="#e05252" fill-opacity=".42"/>' +
          '<circle cx="139" cy="120" r="3" fill="#fff6d6" stroke="#e05252" stroke-width="1"/>' +
          '<circle cx="146" cy="124" r="3.2" fill="#fff6d6" stroke="#e05252" stroke-width="1"/>' +
          '<circle cx="153" cy="126" r="2.8" fill="#fff6d6" stroke="#e05252" stroke-width="1"/>' +
          '<circle cx="143" cy="130" r="2.8" fill="#fff6d6" stroke="#e05252" stroke-width="1"/>' +
          '<circle cx="151" cy="132" r="2.5" fill="#fff6d6" stroke="#e05252" stroke-width="1"/>' +
          /* 右侧文字说明 */
          '<text x="196" y="88" class="vis-sub-red">1. 先痛后出疹</text>' +
          '<text x="196" y="106" class="vis-small">轻触表皮像针扎、火烧</text>' +
          '<text x="196" y="132" class="vis-sub-jade">2. 成簇透明小水疱</text>' +
          '<text x="196" y="150" class="vis-small">常见于单侧，通常不过中线</text>' +
          '<text x="196" y="174" class="vis-small">出疹 72h 内抗病毒最关键</text>', '');

      /* 3. 湿疹 */
      case 'skin_eczema':
        return frame('特征图谱：湿疹（对称分布 · 境界模糊 · 易渗液）',
          '<rect x="26" y="42" width="136" height="128" rx="8" class="vis-skin-box"/>' +
          '<rect x="198" y="42" width="136" height="128" rx="8" class="vis-skin-box"/>' +
          '<text x="94" y="60" text-anchor="middle" class="vis-small">左侧（如肘窝/小腿）</text>' +
          '<text x="266" y="60" text-anchor="middle" class="vis-small">右侧（常对称出现）</text>' +
          '<ellipse cx="94" cy="112" rx="42" ry="30" fill="#e06c6c" fill-opacity=".22"/>' +
          '<ellipse cx="266" cy="112" rx="42" ry="30" fill="#e06c6c" fill-opacity=".22"/>' +
          '<g fill="#e05252">' +
            '<circle cx="76" cy="102" r="2.2"/><circle cx="88" cy="112" r="2.5"/><circle cx="102" cy="100" r="2"/><circle cx="110" cy="118" r="2.2"/><circle cx="84" cy="124" r="2"/><circle cx="96" cy="122" r="2.5"/>' +
            '<circle cx="248" cy="104" r="2.2"/><circle cx="262" cy="112" r="2.5"/><circle cx="278" cy="102" r="2"/><circle cx="284" cy="118" r="2.2"/><circle cx="256" cy="124" r="2"/><circle cx="270" cy="122" r="2.5"/>' +
          '</g>',
          '边界模糊、密集小红丘疹，慢性期皮肤粗糙脱屑，勿热水烫洗');

      /* 4. 丹毒 */
      case 'skin_erysipelas':
        return frame('特征图谱：丹毒 / 蜂窝织炎（单侧大片鲜红灼热）',
          '<path d="M96 42 L132 42 L126 174 L100 174 Z" class="vis-torso"/>' +
          '<path d="M100 84 Q114 78 128 86 L126 156 Q113 162 100 154 Z" fill="#e04848" fill-opacity=".55" stroke="#ff6b6b" stroke-width="2"/>' +
          '<text x="164" y="84" class="vis-sub-red">大片鲜红肿胀 · 摸着发烫</text>' +
          '<text x="164" y="108" class="vis-small">· 边缘较清，数小时内肉眼可见扩大</text>' +
          '<text x="164" y="128" class="vis-small">· 常伴高热寒战、按压剧痛</text>' +
          '<text x="164" y="148" class="vis-small">· 多由同侧脚气/小破口细菌侵入</text>' +
          '<text x="164" y="170" class="vis-sub-jade">建议：用笔沿红边画线观察扩散</text>', '');

      /* 5. 毛囊炎 */
      case 'skin_folliculitis':
        return frame('特征图谱：毛囊炎 / 疖肿（硬结压痛 · 顶现脓头）',
          '<line x1="36" y1="142" x2="324" y2="142" stroke="var(--line)" stroke-width="2"/>' +
          '<path d="M110 142 Q180 62 250 142 Z" fill="#e05252" fill-opacity=".34" stroke="#e05252" stroke-width="2"/>' +
          '<circle cx="180" cy="94" r="10" fill="#f7e28b" stroke="#d9a63a" stroke-width="1.5"/>' +
          '<line x1="180" y1="62" x2="180" y2="94" stroke="var(--ink-dim)" stroke-width="1.6"/>' +
          '<text x="262" y="96" class="vis-tiny">顶部黄白脓头</text>' +
          '<line x1="192" y1="94" x2="256" y2="94" stroke="var(--gold)" stroke-width="1.2"/>',
          '底座发硬、按压痛为主（非痒）；面部危险三角区严禁挤压！');

      /* 6. 脑卒中 120 识别图 */
      case 'head_stroke_fast':
        return frame('救命识别：中风 1-2-0 口诀（符合任一项立刻打 120）',
          /* 1看脸歪 */
          '<circle cx="72" cy="96" r="32" fill="none" stroke="var(--ink)" stroke-width="2"/>' +
          '<circle cx="60" cy="88" r="3" fill="var(--ink)"/><circle cx="84" cy="88" r="3" fill="var(--ink)"/>' +
          '<path d="M58 108 Q72 110 86 118" fill="none" stroke="#ff5c5c" stroke-width="3" stroke-linecap="round"/>' +
          '<text x="72" y="148" text-anchor="middle" class="vis-sub-red">1 看脸歪</text>' +
          '<text x="72" y="166" text-anchor="middle" class="vis-tiny">微笑一侧嘴角下垂</text>' +
          /* 2查臂垂 */
          '<circle cx="180" cy="74" r="11" fill="none" stroke="var(--ink)" stroke-width="2"/>' +
          '<line x1="180" y1="85" x2="180" y2="128" stroke="var(--ink)" stroke-width="2.2"/>' +
          '<line x1="180" y1="96" x2="140" y2="96" stroke="var(--jade)" stroke-width="3" stroke-linecap="round"/>' +
          '<line x1="180" y1="96" x2="218" y2="118" stroke="#ff5c5c" stroke-width="3" stroke-linecap="round"/>' +
          '<text x="180" y="148" text-anchor="middle" class="vis-sub-red">2 查臂垂</text>' +
          '<text x="180" y="166" text-anchor="middle" class="vis-tiny">平举一侧无力下掉</text>' +
          /* 0听语糊 */
          '<rect x="256" y="72" width="66" height="44" rx="10" fill="#e05252" fill-opacity=".18" stroke="#ff5c5c" stroke-width="1.8"/>' +
          '<text x="289" y="99" text-anchor="middle" class="vis-sub-red">大舌头?</text>' +
          '<text x="289" y="148" text-anchor="middle" class="vis-sub-red">0 听说话</text>' +
          '<text x="289" y="166" text-anchor="middle" class="vis-tiny">口齿不清/听不懂</text>',
          '记下准确发病时间，不喂药不喝水，立刻拨打 120');

      /* 7. 急性青光眼 */
      case 'head_eye_glaucoma':
        return frame('特征图谱：急性青光眼（眼红硬胀 + 看灯有彩虹圈）',
          '<ellipse cx="104" cy="110" rx="54" ry="30" fill="#e05252" fill-opacity=".22" stroke="#ff6b6b" stroke-width="2"/>' +
          '<circle cx="104" cy="110" r="16" fill="#2a3548" stroke="var(--gold)" stroke-width="2"/>' +
          '<circle cx="104" cy="110" r="9" fill="#090c12"/>' +
          '<text x="104" y="160" text-anchor="middle" class="vis-small">眼白充血 · 眼球摸着发硬</text>' +
          /* 虹视 */
          '<circle cx="262" cy="108" r="36" fill="none" stroke="#ff6b6b" stroke-width="3" stroke-opacity=".7"/>' +
          '<circle cx="262" cy="108" r="28" fill="none" stroke="#f0c975" stroke-width="3" stroke-opacity=".7"/>' +
          '<circle cx="262" cy="108" r="20" fill="none" stroke="#6cd4bd" stroke-width="3" stroke-opacity=".7"/>' +
          '<circle cx="262" cy="108" r="9" fill="#fff6d6"/>' +
          '<text x="262" y="160" text-anchor="middle" class="vis-sub-red">看灯光出现彩色光圈（虹视）</text>',
          '常伴剧烈半边头痛、恶心呕吐，极易误当胃肠炎，务必立刻测眼压！');

      /* 8. 急性心肌梗死放射痛图 */
      case 'chest_mi':
        return frame('疼痛热区：心绞痛 / 急性心梗压榨与放射路径',
          torsoBase(130) +
          '<line x1="96" y1="82" x2="72" y2="152" stroke="var(--ink-dim)" stroke-width="8" stroke-linecap="round" opacity=".35"/>' +
          /* 胸骨后核心压榨区 */
          '<ellipse cx="134" cy="108" rx="22" ry="18" fill="#e04848" fill-opacity=".55" stroke="#ff6b6b" stroke-width="2"/>' +
          /* 向左臂、下颌放射线 */
          '<path d="M114 102 Q90 100 76 144" fill="none" stroke="#ff6b6b" stroke-width="3" stroke-dasharray="5 4"/>' +
          '<path d="M130 90 Q130 72 134 62" fill="none" stroke="#ff6b6b" stroke-width="2.6" stroke-dasharray="4 4"/>' +
          '<text x="192" y="84" class="vis-sub-red">胸骨后巴掌大压榨憋闷</text>' +
          '<text x="192" y="106" class="vis-small">· 可向左肩、左臂内侧放射</text>' +
          '<text x="192" y="126" class="vis-small">· 可放射至下颌牙痛或上腹胃区</text>' +
          '<text x="192" y="146" class="vis-small">· 常伴大汗淋漓、气短濒死感</text>' +
          '<text x="192" y="168" class="vis-sub-red">持续 >15分钟不缓解立刻打 120</text>', '');

      /* 9. 急性阑尾炎转移性右下腹痛 */
      case 'abd_appendicitis':
        return frame('疼痛路径：急性阑尾炎「转移性右下腹痛」',
          torsoBase(128) +
          /* 起点：上腹/脐周 */
          '<circle cx="128" cy="126" r="11" fill="#e5c07b" fill-opacity=".35" stroke="#e5c07b" stroke-width="1.8" stroke-dasharray="3 3"/>' +
          /* 转移箭头 */
          '<path d="M126 136 Q116 146 112 156" fill="none" stroke="#ff6b6b" stroke-width="2.5"/>' +
          /* 终点：右下腹麦氏点（人体正面视图左侧为患者右侧） */
          '<circle cx="110" cy="160" r="13" fill="#e04848" fill-opacity=".62" stroke="#ff6b6b" stroke-width="2"/>' +
          '<text x="186" y="88" class="vis-sub-jade">第 1 步：起病前几小时</text>' +
          '<text x="186" y="106" class="vis-small">先在上腹（胃口）或肚脐周隐痛</text>' +
          '<text x="186" y="132" class="vis-sub-red">第 2 步：6–8 小时后转移</text>' +
          '<text x="186" y="150" class="vis-small">固定在「右下腹」按压反跳痛</text>' +
          '<text x="186" y="172" class="vis-small">确诊前禁食水、勿吃止痛药热敷</text>', '');

      /* 10. 胆囊炎 */
      case 'abd_gallbladder':
        return frame('疼痛热区：胆囊炎（右上腹剧痛 → 右肩背放射）',
          torsoBase(128) +
          '<ellipse cx="112" cy="124" rx="14" ry="11" fill="#e05252" fill-opacity=".55" stroke="#ff6b6b" stroke-width="2"/>' +
          '<path d="M108 114 Q96 96 102 80" fill="none" stroke="#f0c975" stroke-width="2.5" stroke-dasharray="4 4"/>' +
          '<text x="186" y="96" class="vis-sub-red">痛在右侧肋骨下缘</text>' +
          '<text x="186" y="118" class="vis-small">· 常在油腻大餐后夜间突然发作</text>' +
          '<text x="186" y="138" class="vis-small">· 向上放射至右肩胛骨/右后背</text>' +
          '<text x="186" y="158" class="vis-small">· 易误当老胃病，B超几分钟确诊</text>', '');

      /* 11. 急性胰腺炎 */
      case 'abd_pancreatitis':
        return frame('疼痛热区：急性胰腺炎（中上腹腰带状剧痛）',
          torsoBase(128) +
          '<rect x="98" y="118" width="60" height="18" rx="9" fill="#e04848" fill-opacity=".58" stroke="#ff6b6b" stroke-width="2"/>' +
          '<text x="186" y="92" class="vis-sub-red">腰带捆绑样刀割剧痛</text>' +
          '<text x="186" y="114" class="vis-small">· 暴饮暴食、饮酒后突发</text>' +
          '<text x="186" y="134" class="vis-small">· 向正后背放射，弯腰抱膝略轻</text>' +
          '<text x="186" y="154" class="vis-sub-red">· 吐完肚子依然剧痛不缓解！</text>' +
          '<text x="186" y="174" class="vis-small">立刻绝对禁食禁水，去急诊！</text>', '');

      /* 12. 泌尿系结石 */
      case 'abd_kidney_stone':
        return frame('疼痛路径：肾绞痛（单侧腰肋 → 同侧下腹腹股沟）',
          torsoBase(128) +
          '<circle cx="152" cy="128" r="10" fill="#e05252" fill-opacity=".55" stroke="#ff6b6b" stroke-width="2"/>' +
          '<path d="M150 138 Q148 158 138 176" fill="none" stroke="#ff6b6b" stroke-width="2.8" stroke-dasharray="4 4"/>' +
          '<text x="186" y="96" class="vis-sub-red">突发单侧腰腹打滚样绞痛</text>' +
          '<text x="186" y="118" class="vis-small">· 沿输尿管向同侧下腹/会阴放射</text>' +
          '<text x="186" y="138" class="vis-small">· 坐立不安，可伴尿频或血尿</text>' +
          '<text x="186" y="158" class="vis-small">· 伴高烧寒战必须立刻急诊！</text>', '');

      /* 13. 痛风大脚趾高亮图 */
      case 'limb_gout':
        return frame('经典部位：急性痛风（第一跖趾关节红肿热痛）',
          /* 足部轮廓 */
          '<path d="M74 148 Q68 92 98 76 Q120 70 124 94 L142 152 Q112 164 74 148 Z" class="vis-torso"/>' +
          '<ellipse cx="96" cy="96" rx="18" ry="15" fill="#e04848" fill-opacity=".62" stroke="#ff6b6b" stroke-width="2.2"/>' +
          '<text x="172" y="88" class="vis-sub-red">大脚趾根部突发剧痛</text>' +
          '<text x="172" y="110" class="vis-small">· 常在深夜痛醒，连被子压都痛</text>' +
          '<text x="172" y="130" class="vis-small">· 局部发红、肿胀、摸着发烫</text>' +
          '<text x="172" y="152" class="vis-sub-jade">可冷敷、多喝水，严禁热水泡脚</text>', '');

      /* 14. 深静脉血栓单腿对比图 */
      case 'limb_dvt':
        return frame('高危识别：下肢深静脉血栓（单腿突然肿粗 · 严禁按摩）',
          /* 正常腿 vs 肿胀腿 */
          '<rect x="64" y="48" width="24" height="122" rx="11" class="vis-torso"/>' +
          '<text x="76" y="184" text-anchor="middle" class="vis-tiny">正常腿</text>' +
          '<rect x="108" y="48" width="38" height="122" rx="15" fill="#e05252" fill-opacity=".35" stroke="#ff6b6b" stroke-width="2"/>' +
          '<text x="127" y="184" text-anchor="middle" class="vis-sub-red">单侧肿粗</text>' +
          '<text x="174" y="84" class="vis-sub-red">一条腿突然比另一条粗胀</text>' +
          '<text x="174" y="106" class="vis-small">· 久坐长途/术后卧床后高发</text>' +
          '<text x="174" y="126" class="vis-small">· 绝对禁止按摩揉捏小腿！</text>' +
          '<text x="174" y="146" class="vis-small">· 血栓脱落入肺可致致命肺栓塞</text>' +
          '<text x="174" y="168" class="vis-sub-jade">立刻做下肢静脉彩超</text>', '');

      /* 15. 急性会厌炎气道梗阻示意 */
      case 'throat_epiglottitis':
        return frame('致命急症：急性会厌炎（会厌肿大堵住气道）',
          '<rect x="34" y="46" width="128" height="124" rx="8" class="vis-skin-box"/>' +
          '<text x="98" y="64" text-anchor="middle" class="vis-sub-jade">正常气道（通畅）</text>' +
          '<path d="M84 78 L84 156 M112 78 L112 156" stroke="var(--jade)" stroke-width="2.5"/>' +
          '<ellipse cx="98" cy="100" rx="10" ry="5" fill="var(--jade)" fill-opacity=".5"/>' +
          '<rect x="198" y="46" width="128" height="124" rx="8" class="vis-skin-box"/>' +
          '<text x="262" y="64" text-anchor="middle" class="vis-sub-red">会厌高度水肿（窒息风险）</text>' +
          '<path d="M248 78 L248 156 M276 78 L276 156" stroke="#ff6b6b" stroke-width="2.5"/>' +
          '<ellipse cx="262" cy="108" rx="15" ry="15" fill="#e04848" fill-opacity=".75" stroke="#ff6b6b" stroke-width="2"/>',
          '咽喉剧痛＋吞咽困难＋吸气发堵 ＝ 立刻耳鼻喉急诊，绝不可睡一觉再说！');

      /* 16. 体癣环状边界 */
      case 'skin_tinea':
        return frame('特征对比：体癣 / 股癣（清晰圆环扩散 · 禁涂激素）',
          '<rect x="26" y="40" width="144" height="136" rx="8" class="vis-skin-box"/>' +
          '<circle cx="98" cy="108" r="36" fill="#e06c6c" fill-opacity=".14" stroke="#e05252" stroke-width="3.5" stroke-dasharray="6 3"/>' +
          '<circle cx="98" cy="108" r="22" fill="var(--card)" fill-opacity=".85"/>' +
          '<text x="98" y="164" text-anchor="middle" class="vis-sub-red">边缘隆起起皮 · 中间淡</text>' +
          '<text x="188" y="84" class="vis-sub-jade">极易误当湿疹！</text>' +
          '<text x="188" y="106" class="vis-small">· 呈铜钱/圆环状向外扩散</text>' +
          '<text x="188" y="126" class="vis-small">· 涂激素药膏会喂大真菌！</text>' +
          '<text x="188" y="146" class="vis-small">· 皮肤科刮皮屑 5 分钟确诊</text>', '');

      /* 17. 黑素瘤 ABCDE */
      case 'skin_melanoma':
        return frame('高危自查：良性黑痣 vs 可疑恶变黑素瘤（ABCDE）',
          '<rect x="18" y="42" width="148" height="132" rx="8" class="vis-skin-box"/>' +
          '<circle cx="92" cy="102" r="20" fill="#4b3628"/>' +
          '<text x="92" y="148" text-anchor="middle" class="vis-sub-jade">良性痣：圆润对称色匀</text>' +
          '<rect x="194" y="42" width="148" height="132" rx="8" class="vis-skin-box"/>' +
          '<path d="M242 94 Q256 68 282 80 Q302 82 294 108 Q304 128 272 126 Q246 134 242 94 Z" fill="#1e1714" stroke="#e05252" stroke-width="2"/>' +
          '<circle cx="268" cy="96" r="10" fill="#6b442a" opacity=".7"/>' +
          '<circle cx="282" cy="112" r="6" fill="#c9443a" opacity=".8"/>' +
          '<text x="268" y="148" text-anchor="middle" class="vis-sub-red">可疑：不对称/锯齿/杂色</text>',
          '手掌脚底摩擦处或短期变大破溃，严禁美容院激光点痣，立刻做皮肤镜！');

      /* 18. 视网膜脱离 */
      case 'head_retina':
        return frame('视力警报：视网膜脱离（飞蚊暴增 + 闪光 + 黑幕遮挡）',
          '<circle cx="102" cy="110" r="52" fill="#1d2f3a" stroke="var(--jade)" stroke-width="2"/>' +
          '<path d="M50 110 A52 52 0 0 1 118 60 L102 122 L54 134 Z" fill="#04070a"/>' +
          '<circle cx="116" cy="96" r="2.5" fill="#090d12"/><circle cx="128" cy="108" r="3" fill="#090d12"/><circle cx="112" cy="126" r="2" fill="#090d12"/>' +
          '<path d="M126 76 L116 90 L128 90 L118 106" fill="none" stroke="#f7e28b" stroke-width="2.2"/>' +
          '<text x="174" y="84" class="vis-sub-red">视野像被拉上一块黑窗帘</text>' +
          '<text x="174" y="106" class="vis-small">· 突然大量黑影飞蚊飘动</text>' +
          '<text x="174" y="126" class="vis-small">· 闭眼/暗处见闪电样亮光</text>' +
          '<text x="174" y="146" class="vis-small">· 眼球不痛不红极易被忽视！</text>',
          '高度近视及中老年高发，当天散瞳查眼底保视力！');

      /* 19. 主动脉夹层 */
      case 'chest_dissection':
        return frame('极危撕裂痛：急性主动脉夹层（前胸直穿后背）',
          torsoBase(128) +
          '<path d="M128 84 L128 170" stroke="#ff3b3b" stroke-width="6" stroke-linecap="round"/>' +
          '<path d="M122 92 L134 106 L122 120 L134 136 L124 152" fill="none" stroke="#fff3c4" stroke-width="2"/>' +
          '<text x="184" y="88" class="vis-sub-red">一开始即达极点刀劈撕裂痛</text>' +
          '<text x="184" y="110" class="vis-small">· 常直穿肩胛间正后背向腰腹移动</text>' +
          '<text x="184" y="130" class="vis-small">· 双臂血压不对称，高血压者高发</text>' +
          '<text x="184" y="152" class="vis-sub-red">绝对卧床打120 · 禁乱吃阿司匹林！</text>', '');

      /* 20. 上消化道出血 */
      case 'abd_bleeding':
        return frame('隐匿大出血警报：上消化道出血（柏油样黑便）',
          torsoBase(116) +
          '<ellipse cx="122" cy="124" rx="16" ry="12" fill="#e04848" fill-opacity=".55" stroke="#ff6b6b" stroke-width="2"/>' +
          '<path d="M122 136 L122 168" stroke="#222" stroke-width="4" stroke-dasharray="4 3"/>' +
          '<text x="174" y="88" class="vis-sub-red">乌黑发亮粘稠「柏油便」</text>' +
          '<text x="174" y="110" class="vis-small">· 或呕吐深褐色「咖啡渣」样物</text>' +
          '<text x="174" y="130" class="vis-small">· 伴起身头晕眼黑、心慌出冷汗</text>' +
          '<text x="174" y="152" class="vis-small">· 长期吃阿司匹林/止痛药者高发</text>',
          '未吃动物血/铁剂却拉黑亮粘便 ＝ 立刻禁食水前往急诊！');

      /* 21. 肩袖撕裂 vs 肩周炎 */
      case 'spine_shoulder':
        return frame('防坑对照：肩袖撕裂 vs 肩周炎（禁盲目甩臂）',
          '<rect x="18" y="42" width="150" height="132" rx="8" class="vis-skin-box"/>' +
          '<text x="93" y="64" text-anchor="middle" class="vis-sub-red">肩袖撕裂（肌腱断了）</text>' +
          '<text x="93" y="96" text-anchor="middle" class="vis-small">自己抬不起来</text>' +
          '<text x="93" y="116" text-anchor="middle" class="vis-sub-jade">别人帮着能抬高！</text>' +
          '<text x="93" y="144" text-anchor="middle" class="vis-tiny">甩臂拉吊环会越撕越大</text>' +
          '<rect x="192" y="42" width="150" height="132" rx="8" class="vis-skin-box"/>' +
          '<text x="267" y="64" text-anchor="middle" class="vis-sub-jade">肩周炎（关节粘连）</text>' +
          '<text x="267" y="96" text-anchor="middle" class="vis-small">自己抬不起来</text>' +
          '<text x="267" y="116" text-anchor="middle" class="vis-small">别人帮也硬邦邦抬不起</text>' +
          '<text x="267" y="144" text-anchor="middle" class="vis-tiny">先拍肩关节 MRI 区分</text>', '');

      /* 22. 急性接触性皮炎 */
      case 'skin_contact':
        return frame('特征图谱：急性接触性皮炎（形状贴合接触物 · 边界如尺画）',
          '<rect x="34" y="54" width="118" height="106" rx="10" class="vis-skin-box"/>' +
          '<rect x="58" y="76" width="70" height="62" rx="4" fill="#e05252" fill-opacity=".32" stroke="#e05252" stroke-width="2.2" stroke-dasharray="4 2"/>' +
          '<circle cx="76" cy="94" r="3" fill="#fff3c4" stroke="#e05252"/><circle cx="106" cy="116" r="3.5" fill="#fff3c4" stroke="#e05252"/><circle cx="88" cy="122" r="2.6" fill="#fff3c4" stroke="#e05252"/>' +
          '<text x="93" y="176" text-anchor="middle" class="vis-tiny">方正膏药印 / 表带印</text>' +
          '<text x="172" y="84" class="vis-sub-red">边界清晰如尺子画出来</text>' +
          '<text x="172" y="106" class="vis-small">· 形状完全对应膏药/金属/染发处</text>' +
          '<text x="172" y="126" class="vis-small">· 接触数小时至48h内爆发红肿水疱</text>' +
          '<text x="172" y="148" class="vis-sub-jade">关键：立刻清水冲净并脱离致敏物</text>', '');

      /* 23. 偏头痛 */
      case 'head_migraine':
        return frame('特征图谱：偏头痛（单侧太阳穴跳痛 · 怕光怕吵）',
          '<circle cx="104" cy="112" r="46" fill="none" stroke="var(--ink)" stroke-width="2"/>' +
          '<path d="M104 66 A46 46 0 0 1 150 112 A46 46 0 0 1 104 158 Z" fill="#e05252" fill-opacity=".28"/>' +
          '<path d="M120 96 L132 88 L126 104 L138 100 L124 118" fill="none" stroke="#ff5c5c" stroke-width="2.2"/>' +
          '<circle cx="128" cy="102" r="14" fill="none" stroke="#ff6b6b" stroke-width="1.5" stroke-dasharray="3 3"/>' +
          '<text x="172" y="84" class="vis-sub-red">一跳一跳搏动性疼痛</text>' +
          '<text x="172" y="106" class="vis-small">· 多偏于一侧太阳穴，活动后加重</text>' +
          '<text x="172" y="126" class="vis-small">· 怕光、怕吵、恶心，想关灯静卧</text>' +
          '<text x="172" y="148" class="vis-sub-jade">警报：突发炸裂痛须排除脑出血！</text>', '');

      /* 24. 周围性面瘫 vs 中风 */
      case 'head_facial_palsy':
        return frame('特征鉴别：周围性面瘫（抬头纹消失 · 闭眼不严）',
          '<circle cx="104" cy="110" r="46" fill="none" stroke="var(--ink)" stroke-width="2"/>' +
          '<line x1="104" y1="60" x2="104" y2="160" stroke="var(--line)" stroke-dasharray="3 3"/>' +
          /* 健侧：有额纹、闭眼 */
          '<path d="M72 82 Q84 78 96 82 M74 88 Q84 85 95 88" fill="none" stroke="var(--jade)" stroke-width="1.6"/>' +
          '<path d="M76 102 Q86 108 96 102" fill="none" stroke="var(--jade)" stroke-width="2"/>' +
          /* 患侧：无额纹、眼闭不严、口角下垂 */
          '<ellipse cx="124" cy="102" rx="10" ry="6" fill="#e05252" fill-opacity=".22" stroke="#ff5c5c" stroke-width="2"/>' +
          '<path d="M84 132 Q104 128 128 140" fill="none" stroke="#ff5c5c" stroke-width="2.4"/>' +
          '<text x="168" y="84" class="vis-sub-red">患侧三大标志</text>' +
          '<text x="168" y="106" class="vis-small">1. 抬不起眉、额头皱纹彻底消失</text>' +
          '<text x="168" y="126" class="vis-small">2. 眼睛闭不严实、流泪、漱口漏水</text>' +
          '<text x="168" y="148" class="vis-sub-jade">3. 手脚力气正常（若无力＝中风！）</text>',
          '72 小时内规范神经内科用药恢复最佳，切勿只靠偏方拖延');

      /* 25. 急性结膜炎 */
      case 'head_eye_red':
        return frame('特征图谱：急性结膜炎（眼白弥漫充血 · 分泌物多 · 视力正常）',
          '<ellipse cx="104" cy="112" rx="54" ry="28" fill="#e05252" fill-opacity=".18" stroke="#e05252" stroke-width="2"/>' +
          '<path d="M58 106 Q74 102 82 110 M62 120 Q76 118 84 114 M130 104 Q142 106 150 112 M128 120 Q140 122 148 116" fill="none" stroke="#ef5b5b" stroke-width="1.6"/>' +
          '<circle cx="104" cy="112" r="14" fill="#3a4c56"/><circle cx="104" cy="112" r="6" fill="#0c1418"/>' +
          '<circle cx="62" cy="114" r="5" fill="#f7e28b" stroke="#d9a63a" stroke-width="1.2"/>' +
          '<text x="174" y="84" class="vis-sub-jade">与青光眼的关键区别</text>' +
          '<text x="174" y="106" class="vis-small">· 眼白发红、眼屎多糊眼、异物感</text>' +
          '<text x="174" y="126" class="vis-small">· 视力不骤降、眼球不硬、不头痛呕吐</text>' +
          '<text x="174" y="148" class="vis-sub-red">强传染：毛巾枕套独立，禁揉眼</text>', '');

      /* 26. 突发性耳聋 */
      case 'head_sudden_deafness':
        return frame('72h 黄金抢救窗：突发性耳聋（单耳骤然听不清）',
          '<path d="M88 70 Q124 62 126 106 Q126 146 98 156 Q80 154 84 134 Q96 124 94 108 Q92 94 82 96" fill="none" stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round"/>' +
          '<path d="M44 96 Q54 110 44 124 M58 88 Q72 110 58 132" fill="none" stroke="var(--jade)" stroke-width="2"/>' +
          '<line x1="68" y1="90" x2="94" y2="130" stroke="#ff5c5c" stroke-width="3" stroke-linecap="round"/>' +
          '<line x1="94" y1="90" x2="68" y2="130" stroke="#ff5c5c" stroke-width="3" stroke-linecap="round"/>' +
          '<text x="154" y="82" class="vis-sub-red">单耳突然闷堵 / 听力骤降</text>' +
          '<text x="154" y="104" class="vis-small">· 接电话突然听不清，常伴持续耳鸣</text>' +
          '<text x="154" y="124" class="vis-small">· 绝不是「上火」或「耳屎堵了」</text>' +
          '<text x="154" y="148" class="vis-sub-jade">72 小时内耳鼻喉科治疗恢复率最高</text>', '');

      /* 27. 耳石症 */
      case 'head_bppv':
        return frame('特征图谱：耳石症（翻身/低头触发 · 天旋地转几十秒）',
          '<circle cx="104" cy="112" r="42" fill="none" stroke="var(--jade)" stroke-width="2" stroke-dasharray="8 4"/>' +
          '<path d="M138 92 L148 104 L134 106" fill="none" stroke="var(--jade)" stroke-width="2"/>' +
          '<circle cx="104" cy="112" r="18" fill="var(--jade-bg)" stroke="var(--jade)" stroke-width="1.8"/>' +
          '<circle cx="96" cy="118" r="3.2" fill="var(--gold)"/><circle cx="106" cy="122" r="3" fill="var(--gold)"/><circle cx="114" cy="116" r="2.8" fill="var(--gold)"/>' +
          '<text x="168" y="84" class="vis-sub-jade">内耳小耳石脱落滚动</text>' +
          '<text x="168" y="106" class="vis-small">· 仅在躺下、起床、翻身时诱发眩晕</text>' +
          '<text x="168" y="126" class="vis-small">· 每次剧烈旋转仅持续数秒至1分钟</text>' +
          '<text x="168" y="148" class="vis-sub-red">伴语糊/重影/手脚麻须排脑中风！</text>',
          '耳鼻喉科手法复位几分钟见效，多数无需打针输液');

      /* 28. 急性化脓性扁桃体炎 */
      case 'throat_tonsillitis':
        return frame('特征图谱：急性化脓性扁桃体炎（双侧红肿 · 见黄白脓点）',
          '<path d="M52 106 Q104 60 156 106 Q104 164 52 106 Z" fill="#e06c6c" fill-opacity=".18" stroke="var(--ink)" stroke-width="2"/>' +
          '<path d="M98 84 Q104 108 110 84" fill="#e06c6c" stroke="#e05252" stroke-width="1.4"/>' +
          '<ellipse cx="76" cy="112" rx="14" ry="18" fill="#e04848" fill-opacity=".55" stroke="#e04848" stroke-width="1.8"/>' +
          '<ellipse cx="132" cy="112" rx="14" ry="18" fill="#e04848" fill-opacity=".55" stroke="#e04848" stroke-width="1.8"/>' +
          '<circle cx="74" cy="108" r="3.2" fill="#fff7d6"/><circle cx="80" cy="118" r="2.8" fill="#fff7d6"/>' +
          '<circle cx="130" cy="106" r="3.2" fill="#fff7d6"/><circle cx="136" cy="118" r="3" fill="#fff7d6"/>' +
          '<text x="176" y="84" class="vis-sub-red">张嘴可见扁桃体肿大化脓</text>' +
          '<text x="176" y="106" class="vis-small">· 高热39℃+、吞咽痛、下颌淋巴结肿</text>' +
          '<text x="176" y="126" class="vis-small">· 与会厌炎区别：一般不引起吸气窒息</text>' +
          '<text x="176" y="148" class="vis-sub-jade">若出现憋气喘鸣/流口水立刻急诊！</text>', '');

      /* 29. 急性牙髓炎 */
      case 'throat_tooth':
        return frame('特征图谱：急性牙髓炎（夜间躺下痛翻倍 · 冷热刺激剧痛）',
          '<path d="M74 72 Q104 62 134 72 L130 120 L118 164 L104 134 L90 164 L78 120 Z" fill="var(--card-hi)" stroke="var(--ink)" stroke-width="2"/>' +
          '<path d="M94 94 Q104 88 114 94 L112 138 L104 120 L96 138 Z" fill="#e04848" fill-opacity=".6" stroke="#ff5c5c" stroke-width="1.5"/>' +
          '<circle cx="86" cy="76" r="7" fill="#3a2c24"/>' +
          '<text x="162" y="84" class="vis-sub-red">四大经典痛感标志</text>' +
          '<text x="162" y="106" class="vis-small">1. 夜间平躺痛得翻来覆去睡不着</text>' +
          '<text x="162" y="126" class="vis-small">2. 冷热刺激引发持续放射痛</text>' +
          '<text x="162" y="146" class="vis-small">3. 自己常分不清具体哪颗牙痛</text>' +
          '<text x="162" y="168" class="vis-sub-jade">消炎药治标不治本，须口腔科开髓</text>', '');

      /* 30. 经久不愈口腔溃疡 */
      case 'throat_ulcer':
        return frame('高危警报：普通口疮 vs 超过 2 周不愈溃疡（排癌查）',
          '<rect x="18" y="42" width="148" height="132" rx="8" class="vis-skin-box"/>' +
          '<circle cx="92" cy="96" r="16" fill="#fff5cc" stroke="#e05252" stroke-width="2"/>' +
          '<text x="92" y="136" text-anchor="middle" class="vis-sub-jade">普通复发性溃疡</text>' +
          '<text x="92" y="156" text-anchor="middle" class="vis-tiny">痛感明显 · 7–14天自愈</text>' +
          '<rect x="194" y="42" width="148" height="132" rx="8" class="vis-skin-box"/>' +
          '<path d="M246 92 Q264 74 288 86 Q296 106 276 116 Q250 118 246 92 Z" fill="#8b2c2c" fill-opacity=".45" stroke="#ff5c5c" stroke-width="2.5"/>' +
          '<text x="268" y="136" text-anchor="middle" class="vis-sub-red">超过 2 周不愈警报</text>' +
          '<text x="268" y="156" text-anchor="middle" class="vis-tiny">边缘隆起发硬 · 易出血</text>',
          '同一位置溃疡超过 14 天不愈合，必须到口腔颌面外科活检排查！');

      /* 31. 自发性气胸 */
      case 'chest_pneumothorax':
        return frame('急症图谱：自发性气胸（单侧肺破漏气被压瘪）',
          '<path d="M62 72 Q90 66 94 114 Q92 154 62 156 Q48 136 52 96 Z" fill="var(--jade-bg)" stroke="var(--jade)" stroke-width="2"/>' +
          '<path d="M116 72 Q144 66 154 96 Q158 136 144 156 Q114 154 112 114 Z" fill="#e05252" fill-opacity=".14" stroke="#ff5c5c" stroke-width="1.8" stroke-dasharray="4 3"/>' +
          '<path d="M118 94 Q130 98 130 124 Q122 138 114 128 Z" fill="#e05252" fill-opacity=".55" stroke="#ff5c5c" stroke-width="1.8"/>' +
          '<text x="72" y="172" text-anchor="middle" class="vis-tiny">正常肺</text>' +
          '<text x="134" y="172" text-anchor="middle" class="vis-sub-red">漏气压瘪</text>' +
          '<text x="176" y="84" class="vis-sub-red">突发单侧针刺胸痛 + 憋气</text>' +
          '<text x="176" y="106" class="vis-small">· 瘦高年轻男性或老慢支高发</text>' +
          '<text x="176" y="126" class="vis-small">· 搬重物、剧咳、甚至静坐时突发</text>' +
          '<text x="176" y="148" class="vis-sub-jade">静坐少动立刻急诊拍胸片！</text>', '');

      /* 32. 肺炎 */
      case 'chest_pneumonia':
        return frame('特征图谱：肺炎（持续高热不退 · 脓痰 · 气促胸痛）',
          '<path d="M66 72 Q94 66 98 114 Q96 154 66 156 Q52 136 56 96 Z" fill="var(--jade-bg)" stroke="var(--jade)" stroke-width="2"/>' +
          '<path d="M114 72 Q142 66 152 96 Q156 136 142 156 Q112 154 110 114 Z" fill="var(--jade-bg)" stroke="var(--jade)" stroke-width="2"/>' +
          '<ellipse cx="132" cy="134" rx="16" ry="14" fill="#e05252" fill-opacity=".48" stroke="#ff5c5c" stroke-width="1.8"/>' +
          '<text x="174" y="84" class="vis-sub-red">别把肺炎当普通感冒硬扛</text>' +
          '<text x="174" y="106" class="vis-small">· 发热超 3 天不退或退而复升</text>' +
          '<text x="174" y="126" class="vis-small">· 咳嗽加重、咳黄绿浓痰或铁锈痰</text>' +
          '<text x="174" y="148" class="vis-sub-jade">血氧 &lt;93% 或老人精神差立刻急诊</text>', '');

      /* 33. 胃食管反流病 */
      case 'chest_gerd':
        return frame('特征图谱：胃食管反流（胸骨后烧心 · 饭后平躺加重）',
          torsoBase(108) +
          '<line x1="108" y1="78" x2="108" y2="132" stroke="#f0b44c" stroke-width="5" stroke-linecap="round"/>' +
          '<path d="M108 124 L108 88 M102 96 L108 86 L114 96" fill="none" stroke="#ff5c5c" stroke-width="2.2"/>' +
          '<ellipse cx="114" cy="140" rx="16" ry="12" fill="#f0b44c" fill-opacity=".35" stroke="#f0b44c" stroke-width="1.8"/>' +
          '<text x="164" y="84" class="vis-sub-jade">胃酸逆流灼烧食管</text>' +
          '<text x="164" y="106" class="vis-small">· 胸骨后烧灼感、反酸水、嘴发苦</text>' +
          '<text x="164" y="126" class="vis-small">· 饱餐后弯腰或睡前平躺明显加重</text>' +
          '<text x="164" y="148" class="vis-sub-red">若伴大汗压榨痛先做心电图排心梗</text>', '');

      /* 34. 病毒性心肌炎 */
      case 'chest_myocarditis':
        return frame('致命警示：病毒性心肌炎（感冒后 1–3 周 · 禁运动）',
          '<path d="M104 148 C62 120 56 84 82 74 C96 68 104 82 104 86 C104 82 112 68 126 74 C152 84 146 120 104 148 Z" fill="#e04848" fill-opacity=".32" stroke="#ff5c5c" stroke-width="2.2"/>' +
          '<path d="M72 110 L90 110 L96 92 L106 128 L114 102 L120 110 L138 110" fill="none" stroke="#fff3c4" stroke-width="2.2"/>' +
          '<text x="168" y="80" class="vis-sub-red">感冒没好透切忌跑步健身！</text>' +
          '<text x="168" y="104" class="vis-small">· 感冒/腹泻后 1–3 周突发胸闷心慌</text>' +
          '<text x="168" y="124" class="vis-small">· 轻微走动就气短、极度乏力、早搏</text>' +
          '<text x="168" y="146" class="vis-sub-jade">立刻静卧查：心电图 + 肌钙蛋白</text>',
          '暴发性心肌炎进展极快，感冒期绝对禁止剧烈运动与熬夜');

      /* 35. 急性肺栓塞 */
      case 'chest_pe':
        return frame('极危血栓链：下肢血栓脱落 → 堵塞肺动脉（急性肺栓塞）',
          '<path d="M62 72 Q90 66 94 114 Q92 152 62 154 Q48 134 52 96 Z" fill="var(--jade-bg)" stroke="var(--jade)" stroke-width="2"/>' +
          '<path d="M114 72 Q142 66 150 96 Q154 134 140 154 Q110 152 108 114 Z" fill="#e05252" fill-opacity=".22" stroke="#ff5c5c" stroke-width="2"/>' +
          '<path d="M102 164 L102 108 L126 108" fill="none" stroke="#ff5c5c" stroke-width="3.5"/>' +
          '<circle cx="122" cy="108" r="7" fill="#c92a2a" stroke="#fff3c4" stroke-width="1.5"/>' +
          '<text x="172" y="82" class="vis-sub-red">久坐/术后突发喘不上气！</text>' +
          '<text x="172" y="104" class="vis-small">· 突发不明原因呼吸困难、胸痛咯血</text>' +
          '<text x="172" y="124" class="vis-small">· 常合并单侧小腿肿胀（深静脉血栓）</text>' +
          '<text x="172" y="148" class="vis-sub-red">立刻静卧打 120 · 严禁揉腿走动</text>', '');

      /* 36. 急性胃肠炎 */
      case 'abd_gastro':
        return frame('特征图谱：急性胃肠炎（全腹/脐周阵痛 · 上吐下泻）',
          torsoBase(108) +
          '<circle cx="108" cy="144" r="22" fill="#f0b44c" fill-opacity=".28" stroke="#f0b44c" stroke-width="2" stroke-dasharray="4 3"/>' +
          '<path d="M98 144 Q108 134 118 144 Q108 154 98 144" fill="none" stroke="#e05252" stroke-width="1.8"/>' +
          '<text x="164" y="84" class="vis-sub-jade">与阑尾炎的关键区分</text>' +
          '<text x="164" y="106" class="vis-small">· 脐周/全腹阵发性绞痛，排便后略轻</text>' +
          '<text x="164" y="126" class="vis-small">· 重点防脱水：少量多次喝口服补液盐</text>' +
          '<text x="164" y="148" class="vis-sub-red">若疼痛固定右下腹/便血/高烧立刻急诊</text>', '');

      /* 37. 宫外孕破裂 */
      case 'abd_ectopic':
        return frame('妇科极危红牌：宫外孕破裂（停经 + 单侧下腹撕裂痛）',
          torsoBase(108) +
          '<ellipse cx="94" cy="160" rx="14" ry="11" fill="#e04848" fill-opacity=".6" stroke="#ff5c5c" stroke-width="2"/>' +
          '<path d="M94 160 L82 146 M94 160 L108 172" stroke="#ff5c5c" stroke-width="1.8" stroke-dasharray="3 2"/>' +
          '<text x="164" y="82" class="vis-sub-red">育龄女性下腹剧痛必排宫外孕</text>' +
          '<text x="164" y="104" class="vis-small">· 停经或异常点滴阴道流血</text>' +
          '<text x="164" y="124" class="vis-small">· 单侧下腹突发撕裂样痛 + 肛门坠胀</text>' +
          '<text x="164" y="146" class="vis-sub-red">伴头晕冒冷汗面色惨白＝内出血打120</text>', '');

      /* 38. 急性肠梗阻 */
      case 'abd_obstruction':
        return frame('外科急症四字诀：急性肠梗阻（痛 · 吐 · 胀 · 闭）',
          torsoBase(108) +
          '<path d="M88 134 Q108 126 128 134 Q108 148 88 154 Q108 164 128 158" fill="none" stroke="#f0b44c" stroke-width="6" stroke-linecap="round"/>' +
          '<line x1="108" y1="142" x2="122" y2="156" stroke="#ff3b3b" stroke-width="3.2"/>' +
          '<line x1="122" y1="142" x2="108" y2="156" stroke="#ff3b3b" stroke-width="3.2"/>' +
          '<text x="164" y="82" class="vis-sub-red">四大经典特征：痛、吐、胀、闭</text>' +
          '<text x="164" y="104" class="vis-small">· 阵发性腹部绞痛 + 频繁呕吐</text>' +
          '<text x="164" y="124" class="vis-small">· 肚子明显鼓胀 + 停止放屁和排便</text>' +
          '<text x="164" y="148" class="vis-sub-red">严禁喝水吃饭与吃泻药，立刻急诊！</text>', '');

      /* 39. 腰椎间盘突出症 */
      case 'spine_lumbar':
        return frame('特征图谱：腰椎间盘突出（腰痛伴下肢过电麻痛）',
          '<path d="M96 58 L96 118 L86 176 M108 58 L108 118 L118 176" fill="none" stroke="var(--ink-dim)" stroke-width="2"/>' +
          '<circle cx="102" cy="108" r="9" fill="#e04848" fill-opacity=".55" stroke="#ff5c5c" stroke-width="2"/>' +
          '<path d="M106 112 Q122 126 122 146 L128 176" fill="none" stroke="#ff5c5c" stroke-width="2.8" stroke-dasharray="5 3"/>' +
          '<text x="158" y="82" class="vis-sub-red">压迫坐骨神经：串痛过电感</text>' +
          '<text x="158" y="104" class="vis-small">· 腰痛沿臀部→大腿后侧→小腿脚面放散</text>' +
          '<text x="158" y="124" class="vis-small">· 咳嗽打喷嚏、弯腰久坐时加重</text>' +
          '<text x="158" y="148" class="vis-sub-red">红线：大小便失禁/脚下垂立刻急诊！</text>', '');

      /* 40. 颈椎病 */
      case 'spine_cervical':
        return frame('特征图谱：颈椎病（手麻放射 vs 踩棉花感脊髓警报）',
          torsoBase(108) +
          '<rect x="101" y="68" width="14" height="22" rx="4" fill="#e04848" fill-opacity=".55" stroke="#ff5c5c" stroke-width="1.8"/>' +
          '<path d="M112 80 Q134 94 144 128" fill="none" stroke="#ff5c5c" stroke-width="2.4" stroke-dasharray="4 3"/>' +
          '<text x="164" y="82" class="vis-sub-jade">区分两大常见类型</text>' +
          '<text x="164" y="104" class="vis-small">· 神经根型：颈肩痛向单侧手臂手指过电麻</text>' +
          '<text x="164" y="126" class="vis-sub-red">· 脊髓型（危险）：走路像踩棉花、手系扣笨拙</text>' +
          '<text x="164" y="148" class="vis-small">严禁去非医疗馆暴力「咔咔」扳脖子！</text>', '');

      /* 41. 急性落枕 / 腰扭伤 */
      case 'spine_strain':
        return frame('特征图谱：急性落枕 / 闪腰（深层肌筋拉伤 · 48h内先冰敷）',
          '<rect x="20" y="44" width="146" height="128" rx="8" class="vis-skin-box"/>' +
          '<text x="93" y="72" text-anchor="middle" class="vis-sub-jade">48 小时内（急性期）</text>' +
          '<text x="93" y="100" text-anchor="middle" class="vis-small">冷敷消肿止痛</text>' +
          '<text x="93" y="122" text-anchor="middle" class="vis-small">制动休息 · 忌大力揉按</text>' +
          '<text x="93" y="144" text-anchor="middle" class="vis-tiny">热敷会加重出血肿胀</text>' +
          '<rect x="194" y="44" width="146" height="128" rx="8" class="vis-skin-box"/>' +
          '<text x="267" y="72" text-anchor="middle" class="vis-sub-red">48 小时后（缓解期）</text>' +
          '<text x="267" y="100" text-anchor="middle" class="vis-small">温热敷促循环</text>' +
          '<text x="267" y="122" text-anchor="middle" class="vis-small">温和拉伸恢复活动</text>' +
          '<text x="267" y="144" text-anchor="middle" class="vis-tiny">若伴腿麻或起水疱须就医</text>', '');

      /* 42. 腱鞘炎 */
      case 'limb_wrist':
        return frame('特征图谱：腱鞘炎（握拳尺偏测试 · 拇指根部剧痛）',
          '<path d="M68 158 L72 108 Q74 86 96 86 Q116 86 122 106 L122 158" fill="none" stroke="var(--ink)" stroke-width="2.2"/>' +
          '<path d="M78 112 Q96 102 108 116 Q98 128 80 124" fill="var(--card-hi)" stroke="var(--ink)" stroke-width="2"/>' +
          '<circle cx="72" cy="128" r="12" fill="#e04848" fill-opacity=".42" stroke="#ff5c5c" stroke-width="2"/>' +
          '<text x="154" y="82" class="vis-sub-jade">一招自查「妈妈手」</text>' +
          '<text x="154" y="104" class="vis-small">1. 四指包住大拇指握成拳</text>' +
          '<text x="154" y="124" class="vis-small">2. 手腕向小指侧轻轻下压</text>' +
          '<text x="154" y="146" class="vis-sub-red">手腕大拇指侧剧痛 ＝ 高度疑似腱鞘炎</text>',
          '核心治疗是减少抱娃/刷手机制动，勿反复硬掰弹响手指');

      /* 43. 睾丸扭转 */
      case 'limb_torsion':
        return frame('6 小时黄金抢救窗：急性睾丸扭转（精索打结缺血）',
          '<path d="M98 64 L98 106 Q112 114 96 124 Q84 130 98 140" fill="none" stroke="#ff5c5c" stroke-width="4" stroke-linecap="round"/>' +
          '<ellipse cx="98" cy="154" rx="18" ry="14" fill="#e04848" fill-opacity=".5" stroke="#ff5c5c" stroke-width="2"/>' +
          '<text x="148" y="80" class="vis-sub-red">青少年半夜突发阴囊剧痛！</text>' +
          '<text x="148" y="102" class="vis-small">· 常在睡眠中或运动后突发剧痛肿胀</text>' +
          '<text x="148" y="122" class="vis-small">· 6 小时内复位保睾率 &gt;90%，超 24h 多坏死</text>' +
          '<text x="148" y="146" class="vis-sub-red">切忌害羞拖到天亮！立刻泌尿外科急诊</text>', '');

      /* 44. 下肢动脉硬化闭塞 */
      case 'limb_pad':
        return frame('缺血警报：下肢动脉闭塞（走几百米腿疼 · 脚凉发白）',
          '<path d="M84 52 L112 52 L106 168 L88 168 Z" class="vis-torso"/>' +
          '<line x1="98" y1="60" x2="98" y2="112" stroke="#e05252" stroke-width="3.5"/>' +
          '<circle cx="98" cy="116" r="6" fill="#f0b44c" stroke="#ff5c5c" stroke-width="1.8"/>' +
          '<line x1="98" y1="122" x2="98" y2="162" stroke="#7c9197" stroke-width="2" stroke-dasharray="3 3"/>' +
          '<text x="144" y="82" class="vis-sub-red">典型「间歇性跛行」</text>' +
          '<text x="144" y="104" class="vis-small">· 走几百米小腿酸胀抽痛，歇几分钟又好</text>' +
          '<text x="144" y="124" class="vis-small">· 脚冰凉苍白发紫、足背脉搏减弱消失</text>' +
          '<text x="144" y="148" class="vis-sub-red">严禁高温烫脚烤电（极易烫烂截肢！）</text>', '');

      /* 45. 严重过敏反应 */
      case 'sys_anaphylaxis':
        return frame('极速致命红牌：严重过敏性休克（多系统同时爆发）',
          '<circle cx="88" cy="84" r="24" fill="#e05252" fill-opacity=".22" stroke="#ff5c5c" stroke-width="2"/>' +
          '<text x="88" y="88" text-anchor="middle" class="vis-tiny">皮肤风团/肿</text>' +
          '<circle cx="136" cy="134" r="24" fill="#e05252" fill-opacity=".35" stroke="#ff5c5c" stroke-width="2"/>' +
          '<text x="136" y="138" text-anchor="middle" class="vis-tiny">喉紧喘憋</text>' +
          '<circle cx="64" cy="144" r="24" fill="#e05252" fill-opacity=".28" stroke="#ff5c5c" stroke-width="2"/>' +
          '<text x="64" y="148" text-anchor="middle" class="vis-tiny">头晕晕厥</text>' +
          '<text x="176" y="84" class="vis-sub-red">数分钟内可致窒息休克！</text>' +
          '<text x="176" y="106" class="vis-small">· 吃食物/用药/蜂蛰后速发风团+憋气</text>' +
          '<text x="176" y="126" class="vis-small">· 伴声音嘶哑、腹痛呕吐、眼前发黑</text>' +
          '<text x="176" y="148" class="vis-sub-red">立刻打 120 · 有肾上腺素笔立刻肌注</text>', '');

      /* 46. 急性低血糖 */
      case 'sys_hypoglycemia':
        return frame('急救法则：急性低血糖（手抖心慌冒冷汗 · 15g 速效糖）',
          '<rect x="26" y="54" width="120" height="108" rx="10" class="vis-skin-box"/>' +
          '<text x="86" y="82" text-anchor="middle" class="vis-sub-red">血糖 &lt; 3.9 mmol/L</text>' +
          '<text x="86" y="110" text-anchor="middle" class="vis-small">清醒：立刻吃 15g 糖</text>' +
          '<text x="86" y="132" text-anchor="middle" class="vis-tiny">3–4块方糖 / 半杯甜果汁</text>' +
          '<text x="86" y="150" text-anchor="middle" class="vis-tiny">15 分钟后再复测</text>' +
          '<text x="166" y="84" class="vis-sub-jade">识别典型三联征</text>' +
          '<text x="166" y="106" class="vis-small">· 突发心慌手抖、大汗淋漓、强烈饥饿</text>' +
          '<text x="166" y="126" class="vis-small">· 进展后反应迟钝、胡言乱语甚至昏迷</text>' +
          '<text x="166" y="148" class="vis-sub-red">已昏迷严禁往嘴里灌糖水！立刻打120</text>', '');

      /* 47. 流行性感冒 */
      case 'sys_flu_vs_cold':
        return frame('防坑对照：流行性感冒（甲/乙流）vs 普通感冒',
          '<rect x="18" y="42" width="150" height="132" rx="8" class="vis-skin-box"/>' +
          '<text x="93" y="64" text-anchor="middle" class="vis-sub-red">流感（48h内抗病毒）</text>' +
          '<text x="93" y="92" text-anchor="middle" class="vis-small">突发高烧 39–40℃</text>' +
          '<text x="93" y="114" text-anchor="middle" class="vis-small">全身肌肉剧烈酸痛乏力</text>' +
          '<text x="93" y="138" text-anchor="middle" class="vis-tiny">易并发肺炎/心肌炎</text>' +
          '<rect x="192" y="42" width="150" height="132" rx="8" class="vis-skin-box"/>' +
          '<text x="267" y="64" text-anchor="middle" class="vis-sub-jade">普通感冒</text>' +
          '<text x="267" y="92" text-anchor="middle" class="vis-small">不发烧或仅低烧</text>' +
          '<text x="267" y="114" text-anchor="middle" class="vis-small">以鼻塞、打喷嚏流涕为主</text>' +
          '<text x="267" y="138" text-anchor="middle" class="vis-tiny">一般 5–7 天自愈</text>', '');

      /* 48. 高血压急症 */
      case 'sys_bp_crisis':
        return frame('极危红牌：高血压急症（≥180/120 + 靶器官警报）',
          '<rect x="24" y="54" width="124" height="106" rx="10" class="vis-skin-box"/>' +
          '<text x="86" y="88" text-anchor="middle" class="vis-sub-red">≥ 180 / 120</text>' +
          '<text x="86" y="108" text-anchor="middle" class="vis-tiny">mmHg 极危红线</text>' +
          '<line x1="42" y1="122" x2="130" y2="122" stroke="var(--line)"/>' +
          '<text x="86" y="144" text-anchor="middle" class="vis-small">伴胸痛/头痛/视糊</text>' +
          '<text x="166" y="82" class="vis-sub-red">千万别自行狂吃加倍降压药！</text>' +
          '<text x="166" y="104" class="vis-small">· 血压骤降过猛反会诱发脑梗死</text>' +
          '<text x="166" y="124" class="vis-small">· 伴胸背撕裂痛、嘴歪手麻立刻打120</text>' +
          '<text x="166" y="146" class="vis-sub-jade">静坐平复情绪，由急诊静脉平稳降压</text>', '');

      /* 49. 糖尿病酮症酸中毒 */
      case 'sys_dka':
        return frame('极危急症：糖尿病酮症酸中毒（烂苹果味呼吸 + 腹痛呕吐）',
          '<rect x="24" y="54" width="126" height="106" rx="10" class="vis-skin-box"/>' +
          '<text x="87" y="84" text-anchor="middle" class="vis-sub-red">血糖常 &gt; 16.7</text>' +
          '<text x="87" y="108" text-anchor="middle" class="vis-small">呼吸又深又快</text>' +
          '<text x="87" y="130" text-anchor="middle" class="vis-sub-red">呼气带烂苹果味</text>' +
          '<text x="87" y="150" text-anchor="middle" class="vis-tiny">易误当急性胃肠炎</text>' +
          '<text x="166" y="82" class="vis-sub-red">糖友呕吐腹痛必测指尖血糖！</text>' +
          '<text x="166" y="104" class="vis-small">· 极度口渴多饮、恶心呕吐、烦躁嗜睡</text>' +
          '<text x="166" y="124" class="vis-small">· 切勿因生病没胃口就自行停胰岛素</text>' +
          '<text x="166" y="146" class="vis-sub-jade">立刻急诊补液、降糖、纠酸保命</text>', '');

      /* 50. 热射病 */
      case 'sys_heatstroke':
        return frame('致命急症：热射病（体温 &gt;40℃ + 说胡话/抽搐/昏迷）',
          '<rect x="76" y="56" width="20" height="90" rx="10" fill="none" stroke="var(--ink)" stroke-width="2"/>' +
          '<rect x="81" y="64" width="10" height="80" rx="5" fill="#e04848"/>' +
          '<circle cx="86" cy="154" r="15" fill="#e04848" stroke="var(--ink)" stroke-width="2"/>' +
          '<text x="86" y="158" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">40+</text>' +
          '<text x="132" y="80" class="vis-sub-red">分水岭：出现神经意识异常！</text>' +
          '<text x="132" y="102" class="vis-small">· 说胡话、抽搐、站不稳、昏迷 + 高热</text>' +
          '<text x="132" y="122" class="vis-small">· 黄金 30 分钟：边打 120 边冷水泼身强风吹</text>' +
          '<text x="132" y="146" class="vis-sub-red">昏迷严禁灌水/灌藿香正气水！退烧药无效</text>', '');

      /* 兜底（50 症均已专属覆盖） */
      default:
        return frame('临床特征与就医要点 · ' + (name || '识症图鉴'),
          torsoBase(108) +
          '<circle cx="108" cy="112" r="24" fill="var(--jade)" fill-opacity=".18" stroke="var(--jade)" stroke-width="1.8" stroke-dasharray="4 4"/>' +
          '<circle cx="108" cy="112" r="7" fill="var(--gold)"/>' +
          '<text x="166" y="88" class="vis-sub-jade">识症三步法</text>' +
          '<text x="166" y="112" class="vis-small">1. 核对下方「典型症状」是否吻合</text>' +
          '<text x="166" y="134" class="vis-small">2. 看「易混淆鉴别」避免当小毛病扛</text>' +
          '<text x="166" y="156" class="vis-small">3. 出现「红线警报」立刻急诊/120</text>',
          '日常科普参考 · 请结合专业医生面诊检查确诊');
    }
  }

  /* ===== 中医舌诊 8 大舌象高辨识度 SVG 图谱 ===== */
  function renderTongueSVG(id) {
    var basePath = 'M46 22 Q90 14 134 22 Q142 86 124 128 Q90 156 56 128 Q38 86 46 22 Z';
    var bodyFill = '#e2888b';
    var extra = '';
    switch (id) {
      case 'pale':
        bodyFill = '#f0c4c7';
        extra = '<ellipse cx="90" cy="84" rx="28" ry="42" fill="#ffffff" fill-opacity=".35"/>';
        break;
      case 'crimson':
        bodyFill = '#c93842';
        extra = '<g fill="#8f141e" opacity=".75"><circle cx="72" cy="114" r="2.2"/><circle cx="84" cy="126" r="2.4"/><circle cx="96" cy="126" r="2.2"/><circle cx="108" cy="114" r="2.2"/><circle cx="90" cy="134" r="2.5"/></g>';
        break;
      case 'cracked':
        bodyFill = '#d96b70';
        extra = '<path d="M90 36 L90 122 M90 62 L74 74 M90 76 L108 88 M90 96 L76 106" fill="none" stroke="#8b222a" stroke-width="2.4" stroke-linecap="round"/>';
        break;
      case 'teeth':
        bodyFill = '#ebb4b8';
        basePath = 'M42 22 Q90 14 138 22 Q144 46 135 58 Q144 72 132 86 Q140 100 126 116 Q116 146 90 152 Q64 146 54 116 Q40 100 48 86 Q36 72 45 58 Q36 46 42 22 Z';
        extra = '<ellipse cx="90" cy="78" rx="34" ry="44" fill="#ffffff" fill-opacity=".42"/>';
        break;
      case 'thin_white':
        bodyFill = '#e38c91';
        extra = '<ellipse cx="90" cy="78" rx="30" ry="42" fill="#ffffff" fill-opacity=".28"/>';
        break;
      case 'yellow_greasy':
        bodyFill = '#d46368';
        extra = '<ellipse cx="90" cy="76" rx="35" ry="48" fill="#dfc458" fill-opacity=".78"/><ellipse cx="90" cy="72" rx="24" ry="34" fill="#c9a52c" fill-opacity=".45"/>';
        break;
      case 'white_greasy':
        bodyFill = '#e2a3a7';
        extra = '<ellipse cx="90" cy="76" rx="36" ry="50" fill="#f3f2e8" fill-opacity=".88"/><ellipse cx="90" cy="74" rx="24" ry="34" fill="#e2e0d0" fill-opacity=".6"/>';
        break;
      case 'purple_stasis':
        bodyFill = '#9a6884';
        extra = '<g fill="#4f2242" opacity=".78"><circle cx="66" cy="96" r="4"/><circle cx="112" cy="106" r="4.5"/><circle cx="78" cy="122" r="3.2"/><circle cx="104" cy="82" r="3"/></g>';
        break;
    }
    return '<svg class="tongue-svg" viewBox="0 0 180 166" role="img" aria-label="舌象示意图">' +
      '<rect x="4" y="4" width="172" height="158" rx="12" class="vis-bg"/>' +
      '<path d="' + basePath + '" fill="' + bodyFill + '" stroke="#a84c54" stroke-width="2"/>' +
      '<line x1="90" y1="30" x2="90" y2="128" stroke="#000" stroke-opacity=".08" stroke-width="1.5"/>' +
      extra +
    '</svg>';
  }

  /* ===== 家庭常用穴位部位定位示意 SVG ===== */
  function renderAcupointSVG(zone) {
    var inner = '';
    if (zone === 'hand') {
      inner = '<path d="M52 108 L52 54 Q52 44 60 44 Q68 44 68 54 L68 78 L72 40 Q72 32 80 32 Q88 32 88 40 L88 76 L94 42 Q94 34 102 34 Q110 34 110 42 L110 80 L118 56 Q118 48 126 48 Q132 48 132 58 L128 108 Z" fill="var(--card-hi)" stroke="var(--ink-dim)" stroke-width="1.8"/>' +
        '<path d="M52 94 L32 76 Q26 70 32 64 Q38 60 46 68 L54 78" fill="var(--card-hi)" stroke="var(--ink-dim)" stroke-width="1.8"/>' +
        '<circle cx="52" cy="82" r="7" fill="#e05252" fill-opacity=".35" stroke="#e05252" stroke-width="2"/><circle cx="52" cy="82" r="2.8" fill="#e05252"/>';
    } else if (zone === 'arm') {
      inner = '<path d="M36 48 L144 48 L144 86 L36 86 Z" fill="var(--card-hi)" stroke="var(--ink-dim)" stroke-width="1.8"/>' +
        '<line x1="120" y1="48" x2="120" y2="86" stroke="var(--line)" stroke-dasharray="3 3"/>' +
        '<circle cx="96" cy="67" r="7" fill="#e05252" fill-opacity=".35" stroke="#e05252" stroke-width="2"/><circle cx="96" cy="67" r="2.8" fill="#e05252"/>' +
        '<text x="120" y="102" text-anchor="middle" class="vis-tiny">腕横纹上2寸</text>';
    } else if (zone === 'head') {
      inner = '<circle cx="90" cy="64" r="34" fill="var(--card-hi)" stroke="var(--ink-dim)" stroke-width="1.8"/>' +
        '<circle cx="64" cy="58" r="6" fill="#e05252" fill-opacity=".35" stroke="#e05252" stroke-width="1.8"/>' +
        '<circle cx="116" cy="58" r="6" fill="#e05252" fill-opacity=".35" stroke="#e05252" stroke-width="1.8"/>' +
        '<circle cx="90" cy="70" r="4" fill="var(--jade)"/>';
    } else if (zone === 'torso') {
      inner = '<path d="M56 26 Q90 18 124 26 L120 108 Q90 116 60 108 Z" fill="var(--card-hi)" stroke="var(--ink-dim)" stroke-width="1.8"/>' +
        '<line x1="90" y1="22" x2="90" y2="112" stroke="var(--line)" stroke-dasharray="3 3"/>' +
        '<circle cx="90" cy="56" r="7" fill="#e05252" fill-opacity=".35" stroke="#e05252" stroke-width="2"/><circle cx="90" cy="56" r="2.8" fill="#e05252"/>';
    } else {
      inner = '<path d="M74 18 L106 18 L102 108 L78 108 Z" fill="var(--card-hi)" stroke="var(--ink-dim)" stroke-width="1.8"/>' +
        '<circle cx="90" cy="62" r="7" fill="#e05252" fill-opacity=".35" stroke="#e05252" stroke-width="2"/><circle cx="90" cy="62" r="2.8" fill="#e05252"/>';
    }
    return '<svg class="acu-svg" viewBox="0 0 180 120" role="img" aria-label="穴位部位示意图">' +
      '<rect x="3" y="3" width="174" height="114" rx="10" class="vis-bg"/>' +
      inner +
    '</svg>';
  }

  root.YISHI_VISUALS = {
    renderBodyMapSVG: renderBodyMapSVG,
    renderDiseaseVisual: renderDiseaseVisual,
    renderTongueSVG: renderTongueSVG,
    renderAcupointSVG: renderAcupointSVG
  };
})(window);
