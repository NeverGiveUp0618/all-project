/* 易术堂 · 《浑天星象》高精度天文历算引擎
   基于 Jean Meeus《天文算法》与 NASA JPL J2000.0 轨道根数：
   1. 太阳视黄经/赤经赤纬、均时差与地方真太阳时
   2. 二十四节气精确判定 + 大六壬中气换月将 + 占时天地盘
   3. 月球 ELP 简化黄经黄纬、5.14°白道交点(罗睺/计都)、实时月相与引潮力
   4. 五大行星(水金火木土)开普勒轨道日心/地心坐标与顺逆行
   5. 恒星时(GMST/LST)与北斗斗柄指向(十二月建) */
(function (root) {
  'use strict';

  var DEG = Math.PI / 180;
  var RAD = 180 / Math.PI;

  function norm360(x) {
    var r = x % 360;
    return r < 0 ? r + 360 : r;
  }
  function norm180(x) {
    var r = norm360(x);
    return r > 180 ? r - 360 : r;
  }

  /* Date -> 儒略日 JD (UTC) */
  function toJD(date) {
    return date.getTime() / 86400000 + 2440587.5;
  }
  function fromJD(jd) {
    return new Date((jd - 2440587.5) * 86400000);
  }

  /* 格林尼治恒星时 (度, 0-360) */
  function gmstDeg(jd) {
    var T = (jd - 2451545.0) / 36525.0;
    return norm360(280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T - T * T * T / 38710000);
  }

  /* 黄道倾角 (度) */
  function obliquityDeg(jd) {
    var T = (jd - 2451545.0) / 36525.0;
    return 23.439291 - 0.0130042 * T;
  }

  /* 黄道坐标 (lon, lat) -> 赤道坐标 (ra, dec) [度] */
  function eclToEq(lonDeg, latDeg, epsDeg) {
    var l = lonDeg * DEG, b = latDeg * DEG, e = epsDeg * DEG;
    var sinDec = Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l);
    var dec = Math.asin(Math.max(-1, Math.min(1, sinDec))) * RAD;
    var y = Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e);
    var x = Math.cos(l);
    var ra = norm360(Math.atan2(y, x) * RAD);
    return { ra: ra, dec: dec };
  }

  /* 赤道坐标 (ra, dec) -> 黄道坐标 (lon, lat) [度] */
  function eqToEcl(raDeg, decDeg, epsDeg) {
    var a = raDeg * DEG, d = decDeg * DEG, e = epsDeg * DEG;
    var sinB = Math.sin(d) * Math.cos(e) - Math.cos(d) * Math.sin(e) * Math.sin(a);
    var lat = Math.asin(Math.max(-1, Math.min(1, sinB))) * RAD;
    var y = Math.sin(a) * Math.cos(e) + Math.tan(d) * Math.sin(e);
    var x = Math.cos(a);
    var lon = norm360(Math.atan2(y, x) * RAD);
    return { lon: lon, lat: lat };
  }

  /* 太阳真实视黄经、日地距、赤经赤纬与均时差 */
  function sunState(jd) {
    var T = (jd - 2451545.0) / 36525.0;
    var L0 = norm360(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
    var M = norm360(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
    var Mr = M * DEG;
    var C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mr)
          + (0.019993 - 0.000101 * T) * Math.sin(2 * Mr)
          + 0.000289 * Math.sin(3 * Mr);
    var trueLon = norm360(L0 + C);
    var omega = (125.04 - 1934.136 * T) * DEG;
    var appLon = norm360(trueLon - 0.00569 - 0.00478 * Math.sin(omega));
    var eps = obliquityDeg(jd);
    var eq = eclToEq(appLon, 0, eps);
    var e = 0.016708634 - 0.000042037 * T;
    var nu = (M + C) * DEG;
    var distAU = (1.000001018 * (1 - e * e)) / (1 + e * Math.cos(nu));
    /* 均时差 (分钟): 平太阳时 + eotMin ≈ 真太阳时 */
    var eotMin = norm180(L0 - 0.0057183 - eq.ra) * 4;
    return {
      lon: appLon,
      earthHelioLon: norm360(appLon + 180),
      ra: eq.ra,
      dec: eq.dec,
      eps: eps,
      distAU: distAU,
      eotMin: eotMin
    };
  }

  /* 月球位置、月相、5.14°白道升/降交点(罗睺/计都)、引潮力 */
  function moonState(jd, sunLon) {
    var T = (jd - 2451545.0) / 36525.0;
    var Lp = norm360(218.3164477 + 481267.88123421 * T - 0.0015786 * T * T);
    var D  = norm360(297.8501921 + 445267.1114034 * T - 0.0018819 * T * T);
    var M  = norm360(357.5291092 + 35999.0502909 * T - 0.0001536 * T * T);
    var Mp = norm360(134.9633964 + 477198.8675055 * T + 0.0087414 * T * T);
    var F  = norm360(93.2720950  + 483202.0175233 * T - 0.0036539 * T * T);
    /* 白道升交点黄经 Ω (罗睺) */
    var nodeAsc = norm360(125.04452 - 1934.136261 * T + 0.0020708 * T * T);
    var nodeDesc = norm360(nodeAsc + 180);

    var Dr = D * DEG, Mr = M * DEG, Mpr = Mp * DEG, Fr = F * DEG;
    var dLon = 6.288774 * Math.sin(Mpr)
             + 1.274027 * Math.sin(2 * Dr - Mpr)
             + 0.658314 * Math.sin(2 * Dr)
             + 0.213618 * Math.sin(2 * Mpr)
             - 0.185116 * Math.sin(Mr)
             - 0.114332 * Math.sin(2 * Fr)
             + 0.058793 * Math.sin(2 * Dr - 2 * Mpr)
             + 0.057066 * Math.sin(2 * Dr - Mr - Mpr)
             + 0.053322 * Math.sin(2 * Dr + Mpr);
    var lat = 5.128122 * Math.sin(Fr)
            + 0.280602 * Math.sin(Mpr + Fr)
            + 0.277693 * Math.sin(Mpr - Fr)
            + 0.173237 * Math.sin(2 * Dr - Fr);
    var distKm = 385000.56 - 20905.355 * Math.cos(Mpr) - 3699.111 * Math.cos(2 * Dr - Mpr) - 2955.968 * Math.cos(2 * Dr);

    var lon = norm360(Lp + dLon);
    var phaseAngle = norm360(lon - sunLon); // 0=朔(新月), 90=上弦, 180=望(满月), 270=下弦
    var illum = (1 - Math.cos(phaseAngle * DEG)) / 2;
    var ageDays = (phaseAngle / 360) * 29.530588853;

    var phaseName = '朔（新月）';
    if (phaseAngle < 12 || phaseAngle >= 348) phaseName = '朔（新月）';
    else if (phaseAngle < 78) phaseName = '蛾眉月（初三至初六）';
    else if (phaseAngle < 102) phaseName = '上弦月（初七初八）';
    else if (phaseAngle < 168) phaseName = '盈凸月（初九至十四）';
    else if (phaseAngle < 192) phaseName = '望（满月 · 十五十六）';
    else if (phaseAngle < 258) phaseName = '亏凸月（十七至廿一）';
    else if (phaseAngle < 282) phaseName = '下弦月（廿二廿三）';
    else phaseName = '残月（晦前）';

    /* 引潮力相对指数 (0-100)：朔望叠加最大、弦月最小，近地点增强 */
    var distFactor = Math.pow(384400 / distKm, 3);
    var alignFactor = 0.68 + 0.32 * Math.cos(2 * phaseAngle * DEG);
    var tideIndex = Math.round(Math.max(20, Math.min(100, alignFactor * distFactor * 88)));
    var tideLabel = tideIndex >= 82 ? '朔望大潮期（日月引力叠加）' : (tideIndex <= 58 ? '上下弦小潮期（引力垂直抵消）' : '平潮过渡期');

    var eps = obliquityDeg(jd);
    var eq = eclToEq(lon, lat, eps);

    return {
      lon: lon,
      lat: lat,
      ra: eq.ra,
      dec: eq.dec,
      distKm: Math.round(distKm),
      phaseAngle: phaseAngle,
      illum: illum,
      ageDays: ageDays,
      phaseName: phaseName,
      nodeAsc: nodeAsc,
      nodeDesc: nodeDesc,
      tideIndex: tideIndex,
      tideLabel: tideLabel
    };
  }

  /* 五大行星 (水金火木土) J2000.0 开普勒轨道根数 (NASA JPL) */
  var PLANET_ELEMS = [
    { id: 'mercury', name: '水星', cn: '辰星', wuxing: '水', color: '#a8b2be', a: 0.387099, e: 0.205636, I: 7.004979, L0: 252.25032, Lr: 149472.67411, w0: 77.45779, wr: 0.16047, O0: 48.33076, Or: -0.12534 },
    { id: 'venus',   name: '金星', cn: '太白', wuxing: '金', color: '#e8cfa0', a: 0.723336, e: 0.006777, I: 3.394676, L0: 181.97910, Lr: 58517.81539,  w0: 131.60247, wr: 0.00268, O0: 76.67984, Or: -0.27769 },
    { id: 'mars',    name: '火星', cn: '荧惑', wuxing: '火', color: '#d46a47', a: 1.523710, e: 0.093394, I: 1.849691, L0: 355.43300, Lr: 19140.30268,  w0: 336.05637, wr: 0.44441, O0: 49.55954, Or: -0.29257 },
    { id: 'jupiter', name: '木星', cn: '岁星', wuxing: '木', color: '#d9a875', a: 5.202887, e: 0.048386, I: 1.304397, L0: 34.39644,  Lr: 3034.74612,   w0: 14.72848, wr: 0.21253,  O0: 100.47391, Or: 0.20469 },
    { id: 'saturn',  name: '土星', cn: '镇星', wuxing: '土', color: '#dec78c', a: 9.536676, e: 0.053862, I: 2.485992, L0: 49.95424,  Lr: 1222.49362,   w0: 92.59888, wr: -0.41897, O0: 113.66242, Or: -0.28868 }
  ];

  function solveKepler(Mrad, e) {
    var E = Mrad;
    for (var i = 0; i < 6; i++) {
      E = E - (E - e * Math.sin(E) - Mrad) / (1 - e * Math.cos(E));
    }
    return E;
  }

  function planetHelio(p, jd) {
    var T = (jd - 2451545.0) / 36525.0;
    var L = norm360(p.L0 + p.Lr * T);
    var w = norm360(p.w0 + p.wr * T);
    var O = norm360(p.O0 + p.Or * T);
    var M = norm360(L - w);
    var E = solveKepler(M * DEG, p.e);
    var xv = p.a * (Math.cos(E) - p.e);
    var yv = p.a * Math.sqrt(1 - p.e * p.e) * Math.sin(E);
    var v = Math.atan2(yv, xv);
    var r = Math.hypot(xv, yv);
    var u = v + (w - O) * DEG;
    var Or = O * DEG, Ir = p.I * DEG;
    var x = r * (Math.cos(Or) * Math.cos(u) - Math.sin(Or) * Math.sin(u) * Math.cos(Ir));
    var y = r * (Math.sin(Or) * Math.cos(u) + Math.cos(Or) * Math.sin(u) * Math.cos(Ir));
    var z = r * (Math.sin(u) * Math.sin(Ir));
    return { x: x, y: y, z: z, r: r, helioLon: norm360(Math.atan2(y, x) * RAD) };
  }

  function planetsState(jd, sun) {
    var eLonR = sun.earthHelioLon * DEG;
    var ex = sun.distAU * Math.cos(eLonR);
    var ey = sun.distAU * Math.sin(eLonR);
    var ez = 0;
    var jdNext = jd + 1.0;
    var sunNext = sunState(jdNext);
    var eLonR2 = sunNext.earthHelioLon * DEG;
    var ex2 = sunNext.distAU * Math.cos(eLonR2);
    var ey2 = sunNext.distAU * Math.sin(eLonR2);

    return PLANET_ELEMS.map(function (p) {
      var h1 = planetHelio(p, jd);
      var h2 = planetHelio(p, jdNext);
      var gx = h1.x - ex, gy = h1.y - ey, gz = h1.z - ez;
      var gx2 = h2.x - ex2, gy2 = h2.y - ey2;
      var geoLon = norm360(Math.atan2(gy, gx) * RAD);
      var geoLon2 = norm360(Math.atan2(gy2, gx2) * RAD);
      var geoLat = Math.atan2(gz, Math.hypot(gx, gy)) * RAD;
      var dLon = norm180(geoLon2 - geoLon);
      return {
        id: p.id, name: p.name, cn: p.cn, wuxing: p.wuxing, color: p.color,
        helio: h1,
        geoLon: geoLon,
        geoLat: geoLat,
        retrograde: dLon < 0,
        dailySpeed: dLon
      };
    });
  }

  /* 二十四节气（黄经 0°春分起，每 15° 一气） */
  var SOLAR_TERMS = [
    { name: '春分', lon: 0,   isZhong: true,  season: '春' },
    { name: '清明', lon: 15,  isZhong: false, season: '春' },
    { name: '谷雨', lon: 30,  isZhong: true,  season: '春' },
    { name: '立夏', lon: 45,  isZhong: false, season: '夏' },
    { name: '小满', lon: 60,  isZhong: true,  season: '夏' },
    { name: '芒种', lon: 75,  isZhong: false, season: '夏' },
    { name: '夏至', lon: 90,  isZhong: true,  season: '夏' },
    { name: '小暑', lon: 105, isZhong: false, season: '夏' },
    { name: '大暑', lon: 120, isZhong: true,  season: '夏' },
    { name: '立秋', lon: 135, isZhong: false, season: '秋' },
    { name: '处暑', lon: 150, isZhong: true,  season: '秋' },
    { name: '白露', lon: 165, isZhong: false, season: '秋' },
    { name: '秋分', lon: 180, isZhong: true,  season: '秋' },
    { name: '寒露', lon: 195, isZhong: false, season: '秋' },
    { name: '霜降', lon: 210, isZhong: true,  season: '秋' },
    { name: '立冬', lon: 225, isZhong: false, season: '冬' },
    { name: '小雪', lon: 240, isZhong: true,  season: '冬' },
    { name: '大雪', lon: 255, isZhong: false, season: '冬' },
    { name: '冬至', lon: 270, isZhong: true,  season: '冬' },
    { name: '小寒', lon: 285, isZhong: false, season: '冬' },
    { name: '大寒', lon: 300, isZhong: true,  season: '冬' },
    { name: '立春', lon: 315, isZhong: false, season: '春' },
    { name: '雨水', lon: 330, isZhong: true,  season: '春' },
    { name: '惊蛰', lon: 345, isZhong: false, season: '春' }
  ];

  /* 大六壬十二月将（中气换将，与回归黄道 30° 十二次严格对应） */
  var YUEJIANG = [
    { start: 0,   end: 30,  zhong: '春分', zhi: '戌', name: '河魁', ci: '降娄', xiu: '奎·娄',  desc: '春分至谷雨前，太阳躔降娄之次（戌宫）' },
    { start: 30,  end: 60,  zhong: '谷雨', zhi: '酉', name: '从魁', ci: '大梁', xiu: '胃·昴·毕', desc: '谷雨至小满前，太阳躔大梁之次（酉宫）' },
    { start: 60,  end: 90,  zhong: '小满', zhi: '申', name: '传送', ci: '实沈', xiu: '觜·参',  desc: '小满至夏至前，太阳躔实沈之次（申宫）' },
    { start: 90,  end: 120, zhong: '夏至', zhi: '未', name: '小吉', ci: '鹑首', xiu: '井·鬼',  desc: '夏至至大暑前，太阳躔鹑首之次（未宫）' },
    { start: 120, end: 150, zhong: '大暑', zhi: '午', name: '胜光', ci: '鹑火', xiu: '柳·星·张', desc: '大暑至处暑前，太阳躔鹑火之次（午宫）' },
    { start: 150, end: 180, zhong: '处暑', zhi: '巳', name: '太乙', ci: '鹑尾', xiu: '翼·轸',  desc: '处暑至秋分前，太阳躔鹑尾之次（巳宫）' },
    { start: 180, end: 210, zhong: '秋分', zhi: '辰', name: '天罡', ci: '寿星', xiu: '角·亢',  desc: '秋分至霜降前，太阳躔寿星之次（辰宫）' },
    { start: 210, end: 240, zhong: '霜降', zhi: '卯', name: '太冲', ci: '大火', xiu: '氐·房·心', desc: '霜降至小雪前，太阳躔大火之次（卯宫）' },
    { start: 240, end: 270, zhong: '小雪', zhi: '寅', name: '功曹', ci: '析木', xiu: '尾·箕',  desc: '小雪至冬至前，太阳躔析木之次（寅宫）' },
    { start: 270, end: 300, zhong: '冬至', zhi: '丑', name: '大吉', ci: '星纪', xiu: '斗·牛',  desc: '冬至至大寒前，太阳躔星纪之次（丑宫）' },
    { start: 300, end: 330, zhong: '大寒', zhi: '子', name: '神后', ci: '玄枵', xiu: '女·虚·危', desc: '大寒至雨水前，太阳躔玄枵之次（子宫）' },
    { start: 330, end: 360, zhong: '雨水', zhi: '亥', name: '登明', ci: '娵訾', xiu: '室·壁',  desc: '雨水至春分前，太阳躔娵訾之次（亥宫）' }
  ];

  var ZHI_LIST = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var YUEJIAN_NAMES = ['建寅（立春·正月）', '建卯（惊蛰·二月）', '建辰（清明·三月）', '建巳（立夏·四月）',
    '建午（芒种·五月）', '建未（小暑·六月）', '建申（立秋·七月）', '建酉（白露·八月）',
    '建戌（寒露·九月）', '建亥（立冬·十月）', '建子（大雪·十一月）', '建丑（小寒·十二月）'];

  function solarTermInfo(sunLon) {
    var idx = Math.floor(norm360(sunLon) / 15) % 24;
    var cur = SOLAR_TERMS[idx];
    var nxt = SOLAR_TERMS[(idx + 1) % 24];
    var degLeft = norm360(nxt.lon - sunLon);
    var daysLeft = degLeft / 0.985647;
    /* 找下一个中气（换月将点） */
    var zIdx = Math.floor(norm360(sunLon) / 30) % 12;
    var yj = YUEJIANG[zIdx];
    var nextYj = YUEJIANG[(zIdx + 1) % 12];
    var degToNextZhong = norm360(nextYj.start - sunLon);
    var daysToNextZhong = degToNextZhong / 0.985647;
    /* 十二月建（以立春 315° 起建寅） */
    var jianIdx = Math.floor(norm360(sunLon - 315) / 30) % 12;
    var jianZhi = ZHI_LIST[(jianIdx + 2) % 12];

    return {
      current: cur,
      next: nxt,
      daysToNextTerm: daysLeft,
      yuejiang: yj,
      nextYuejiang: nextYj,
      daysToNextZhong: daysToNextZhong,
      yuejianZhi: jianZhi,
      yuejianLabel: YUEJIAN_NAMES[jianIdx]
    };
  }

  /* 计算地方真太阳时与占时地支 */
  function trueSolarTime(date, lonDeg, eotMin) {
    var utcMin = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
    var localMeanMin = utcMin + lonDeg * 4;
    var trueMin = localMeanMin + eotMin;
    while (trueMin < 0) trueMin += 1440;
    while (trueMin >= 1440) trueMin -= 1440;
    var h = Math.floor(trueMin / 60);
    var m = Math.floor(trueMin % 60);
    var zhiIdx = Math.floor(((h + 1) % 24) / 2);
    return {
      hour: h,
      minute: m,
      str: String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'),
      shichenZhi: ZHI_LIST[zhiIdx],
      shichenIdx: zhiIdx
    };
  }

  /* 赤道坐标 (ra, dec) -> 地平坐标 (alt 高度角, az 方位角: 北0°/东90°/南180°/西270°) */
  function eqToHoriz(raDeg, decDeg, lstDeg, latDeg) {
    var ha = (lstDeg - raDeg) * DEG;
    var d = decDeg * DEG, phi = latDeg * DEG;
    var sinAlt = Math.sin(d) * Math.sin(phi) + Math.cos(d) * Math.cos(phi) * Math.cos(ha);
    var alt = Math.asin(Math.max(-1, Math.min(1, sinAlt))) * RAD;
    var y = -Math.cos(d) * Math.sin(ha);
    var x = Math.sin(d) * Math.cos(phi) - Math.cos(d) * Math.sin(phi) * Math.cos(ha);
    var az = norm360(Math.atan2(y, x) * RAD);
    return { alt: alt, az: az };
  }

  /* 采样当日 24 小时太阳地平轨迹（用于地面仰望天穹绘制真实太阳弧线） */
  function computeDaySunArc(date, latDeg, lonDeg) {
    var base = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0);
    var pts = [];
    for (var i = 0; i <= 48; i++) {
      var t = new Date(base.getTime() + i * 1800000);
      var jd = toJD(t);
      var s = sunState(jd);
      var lst = norm360(gmstDeg(jd) + lonDeg);
      var h = eqToHoriz(s.ra, s.dec, lst, latDeg);
      pts.push({ alt: h.alt, az: h.az, hour: i * 0.5 });
    }
    return pts;
  }

  /* 计算当日日出、日落、正午最高仰角与白昼时长（地面仰望教学用） */
  function computeDaySunStats(date, latDeg, lonDeg) {
    var base = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0);
    var N = 96; // 每 15 分钟采样一次
    var prevAlt = null, riseH = null, setH = null, maxAlt = -90, upCount = 0;
    for (var i = 0; i <= N; i++) {
      var h = (i / N) * 24;
      var t = new Date(base.getTime() + h * 3600000);
      var jd = toJD(t);
      var s = sunState(jd);
      var lst = norm360(gmstDeg(jd) + lonDeg);
      var hz = eqToHoriz(s.ra, s.dec, lst, latDeg);
      if (hz.alt > maxAlt) maxAlt = hz.alt;
      if (i < N && hz.alt >= 0) upCount++;
      if (prevAlt !== null) {
        if (prevAlt < 0 && hz.alt >= 0 && riseH === null) {
          var f1 = -prevAlt / (hz.alt - prevAlt);
          riseH = ((i - 1 + f1) / N) * 24;
        } else if (prevAlt >= 0 && hz.alt < 0 && setH === null) {
          var f2 = prevAlt / (prevAlt - hz.alt);
          setH = ((i - 1 + f2) / N) * 24;
        }
      }
      prevAlt = hz.alt;
    }
    function fmtH(hr) {
      if (hr === null) return '—';
      var hh = Math.floor(hr), mm = Math.round((hr - hh) * 60);
      if (mm === 60) { hh++; mm = 0; }
      return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
    }
    return {
      sunriseStr: fmtH(riseH),
      sunsetStr: fmtH(setH),
      maxAlt: maxAlt,
      daylightHours: (upCount / N) * 24
    };
  }

  /* 寻找到下一个真实月全食('lunar')或日全食('solar')时刻（朔望恰好落在白道交点罗睺/计都附近） */
  function findNextEclipse(fromDate, type) {
    var targetPhase = type === 'solar' ? 0 : 180;
    var d = findNextMoonPhase(fromDate, targetPhase);
    for (var k = 0; k < 48; k++) {
      var jd = toJD(d);
      var s = sunState(jd);
      var m = moonState(jd, s.lon);
      if (Math.abs(m.lat) < 0.72) return d;
      d = findNextMoonPhase(new Date(d.getTime() + 15 * 86400000), targetPhase);
    }
    return d;
  }

  /* 大六壬十天干昼夜贵人（甲戊庚牛羊口诀）与十二天将顺逆布盘 */
  var GAN_LIST = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var GUIREN_MAP = {
    '甲': { day: '丑', night: '未' }, '戊': { day: '丑', night: '未' }, '庚': { day: '丑', night: '未' },
    '乙': { day: '子', night: '申' }, '己': { day: '子', night: '申' },
    '丙': { day: '亥', night: '酉' }, '丁': { day: '亥', night: '酉' },
    '辛': { day: '午', night: '寅' },
    '壬': { day: '巳', night: '卯' }, '癸': { day: '巳', night: '卯' }
  };
  var TWELVE_GENERALS = [
    { short: '贵', name: '贵人' }, { short: '腾', name: '螣蛇' }, { short: '朱', name: '朱雀' },
    { short: '六', name: '六合' }, { short: '勾', name: '勾陈' }, { short: '青', name: '青龙' },
    { short: '空', name: '天空' }, { short: '白', name: '白虎' }, { short: '常', name: '太常' },
    { short: '玄', name: '玄武' }, { short: '阴', name: '太阴' }, { short: '后', name: '天后' }
  ];
  var YANG_HALF = ['亥', '子', '丑', '寅', '卯', '辰'];

  function computeLiurenGenerals(tianpan, dayGan, shichenIdx) {
    var gan = GUIREN_MAP[dayGan] ? dayGan : '甲';
    var isDay = shichenIdx >= 3 && shichenIdx <= 8; // 卯辰巳午未申为昼占
    var guirenZhi = isDay ? GUIREN_MAP[gan].day : GUIREN_MAP[gan].night;
    /* 找到天盘贵人支落在地盘的哪一宫 */
    var guirenDiZhi = '子';
    for (var i = 0; i < 12; i++) {
      var dz = ZHI_LIST[i];
      if (tianpan[dz] === guirenZhi) { guirenDiZhi = dz; break; }
    }
    var clockwise = YANG_HALF.indexOf(guirenDiZhi) >= 0;
    var diStart = ZHI_LIST.indexOf(guirenDiZhi);
    var mapByDi = {};
    for (var k = 0; k < 12; k++) {
      var diIdx = clockwise ? (diStart + k) % 12 : (diStart - k + 12) % 12;
      mapByDi[ZHI_LIST[diIdx]] = TWELVE_GENERALS[k];
    }
    return {
      dayGan: gan,
      isDay: isDay,
      guirenZhi: guirenZhi,
      guirenDiZhi: guirenDiZhi,
      clockwise: clockwise,
      mapByDi: mapByDi
    };
  }

  /* 查某黄经所属的传统回归十二次地支与当前恒星实测二十八宿 */
  function findMansionByRA(raDeg, mansions) {
    if (!mansions || !mansions.length) return null;
    var ra = norm360(raDeg);
    /* 按距星 RA 排序找到最近前导距星 */
    var sorted = mansions.slice().sort(function (a, b) { return a.ra - b.ra; });
    var hit = sorted[sorted.length - 1];
    for (var i = 0; i < sorted.length; i++) {
      if (ra >= sorted[i].ra) hit = sorted[i];
      else break;
    }
    return hit;
  }

  /* 计算指定日期完整天文与易学快照 */
  function computeSnapshot(date, lonDeg, mansions, latDeg) {
    lonDeg = (typeof lonDeg === 'number') ? lonDeg : 104.74; // 默认绵阳东经
    latDeg = (typeof latDeg === 'number') ? latDeg : 31.46;  // 默认绵阳北纬
    var jd = toJD(date);
    var sun = sunState(jd);
    var moon = moonState(jd, sun.lon);
    var planets = planetsState(jd, sun);
    var terms = solarTermInfo(sun.lon);
    var tst = trueSolarTime(date, lonDeg, sun.eotMin);
    var gmst = gmstDeg(jd);
    var lst = norm360(gmst + lonDeg);
    var sunHoriz = eqToHoriz(sun.ra, sun.dec, lst, latDeg);
    var moonHoriz = eqToHoriz(moon.ra, moon.dec, lst, latDeg);
    /* 岁星(木星)传统对应宫位 */
    var jup = planets.filter(function (p) { return p.id === 'jupiter'; })[0];
    var jupCi = YUEJIANG[Math.floor(norm360(jup.geoLon) / 30) % 12];
    var sunRealXiu = findMansionByRA(sun.ra, mansions);
    var moonRealXiu = findMansionByRA(moon.ra, mansions);

    /* 大六壬天地盘映射：月将加临占时 -> 天盘十二支对应地盘十二支 */
    var yjIdx = ZHI_LIST.indexOf(terms.yuejiang.zhi);
    var stIdx = tst.shichenIdx;
    var tianpan = {};
    for (var i = 0; i < 12; i++) {
      var diZhi = ZHI_LIST[(stIdx + i) % 12];
      var tianZhi = ZHI_LIST[(yjIdx + i) % 12];
      tianpan[diZhi] = tianZhi;
    }

    return {
      date: date,
      jd: jd,
      lonDeg: lonDeg,
      latDeg: latDeg,
      gmst: gmst,
      lst: lst,
      sun: sun,
      sunHoriz: sunHoriz,
      moon: moon,
      moonHoriz: moonHoriz,
      planets: planets,
      terms: terms,
      tst: tst,
      jupCi: jupCi,
      sunRealXiu: sunRealXiu,
      moonRealXiu: moonRealXiu,
      tianpan: tianpan
    };
  }

  /* 寻找到下一个目标太阳黄经的精确时刻（偏移 +0.15° 防浮点落在交界前 0.001° 导致未过宫） */
  function findNextSolarLon(fromDate, targetLon) {
    var tgt = norm360(targetLon + 0.15);
    var jd = toJD(fromDate);
    var cur = sunState(jd).lon;
    var diff = norm360(tgt - cur);
    if (diff < 1) diff += 360;
    jd += diff / 0.985647;
    for (var i = 0; i < 6; i++) {
      var err = norm180(tgt - sunState(jd).lon);
      jd += err / 0.985647;
    }
    return fromJD(jd);
  }

  /* 寻找到下一个朔日(0°)或望日(180°)的精确时刻 */
  function findNextMoonPhase(fromDate, targetPhase) {
    var jd = toJD(fromDate);
    var s = sunState(jd), m = moonState(jd, s.lon);
    var diff = norm360(targetPhase - m.phaseAngle);
    if (diff < 2) diff += 360;
    jd += (diff / 360) * 29.53059;
    for (var i = 0; i < 6; i++) {
      var s2 = sunState(jd), m2 = moonState(jd, s2.lon);
      var err = norm180(targetPhase - m2.phaseAngle);
      jd += (err / 360) * 29.53059;
    }
    return fromJD(jd);
  }

  root.TIANWEN_ASTRO = {
    DEG: DEG,
    RAD: RAD,
    norm360: norm360,
    toJD: toJD,
    fromJD: fromJD,
    obliquityDeg: obliquityDeg,
    eclToEq: eclToEq,
    eqToEcl: eqToEcl,
    eqToHoriz: eqToHoriz,
    computeDaySunArc: computeDaySunArc,
    computeDaySunStats: computeDaySunStats,
    findNextEclipse: findNextEclipse,
    GAN_LIST: GAN_LIST,
    TWELVE_GENERALS: TWELVE_GENERALS,
    computeLiurenGenerals: computeLiurenGenerals,
    SOLAR_TERMS: SOLAR_TERMS,
    YUEJIANG: YUEJIANG,
    ZHI_LIST: ZHI_LIST,
    computeSnapshot: computeSnapshot,
    findNextSolarLon: findNextSolarLon,
    findNextMoonPhase: findNextMoonPhase
  };
})(window);
