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
        return frame('特征图谱：单侧神经带状水疱（绝不过中线）',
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
          '<text x="196" y="150" class="vis-small">只长左或右半边，不过中线</text>' +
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

      /* 22. 通用临床特征聚焦图（其余病症均有清晰定位与要点图） */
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

  root.YISHI_VISUALS = {
    renderBodyMapSVG: renderBodyMapSVG,
    renderDiseaseVisual: renderDiseaseVisual
  };
})(window);
