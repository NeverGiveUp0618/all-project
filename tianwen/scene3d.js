/* 易术堂 · 《浑天星象》Three.js 电影级 3D 天体与二十八星宿浑天仪引擎 */
(function (root) {
  'use strict';

  var ASTRO = root.TIANWEN_ASTRO;
  var DATA = root.TIANWEN_DATA;
  var DEG = Math.PI / 180;

  /* 黄道球坐标 -> Three.js 右手 Y-up 坐标 (+X=春分0°, -Z=夏至90°, +Y=北黄极) */
  function eclToVec3(lonDeg, latDeg, r) {
    var l = lonDeg * DEG, b = latDeg * DEG;
    var cb = Math.cos(b);
    return new THREE.Vector3(r * cb * Math.cos(l), r * Math.sin(b), -r * cb * Math.sin(l));
  }

  /* 生成高清发光柔和光晕贴图 */
  function makeGlowTexture(stops) {
    var c = document.createElement('canvas');
    c.width = c.height = 128;
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    stops.forEach(function (s) { g.addColorStop(s[0], s[1]); });
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    var tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  /* 生成土星冰晶光环纹理（含真实卡西尼暗缝） */
  function makeSaturnRingTexture() {
    var c = document.createElement('canvas');
    c.width = 256; c.height = 16;
    var ctx = c.getContext('2d');
    for (var x = 0; x < 256; x++) {
      var t = x / 255;
      var a = 0;
      if (t > 0.14 && t < 0.96) {
        a = 0.72 * Math.sin((t - 0.14) / 0.82 * Math.PI);
        if (t > 0.58 && t < 0.65) a *= 0.08; // 卡西尼缝
        if (t > 0.34 && t < 0.38) a *= 0.45;
        a += 0.08 * Math.sin(t * 90);
      }
      a = Math.max(0, Math.min(0.88, a));
      var r = Math.round(218 + 20 * Math.sin(t * 32));
      var g = Math.round(196 + 18 * Math.sin(t * 32));
      var b = Math.round(148 + 14 * Math.sin(t * 32));
      ctx.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + a.toFixed(3) + ')';
      ctx.fillRect(x, 0, 1, 16);
    }
    var tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  /* 生成清晰文字 Sprite 标签（抗锯齿高分 Canvas） */
  function makeLabelSprite(text, opts) {
    opts = opts || {};
    var fs = opts.fontSize || 28;
    var c = document.createElement('canvas');
    var ctx = c.getContext('2d');
    ctx.font = '700 ' + fs + 'px -apple-system, "PingFang SC", "Noto Sans SC", sans-serif';
    var w = Math.ceil(ctx.measureText(text).width) + 28;
    var h = fs + 20;
    c.width = Math.max(64, w);
    c.height = Math.max(40, h);
    ctx.font = '700 ' + fs + 'px -apple-system, "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (opts.bg) {
      ctx.fillStyle = opts.bg;
      ctx.beginPath();
      var r = 10;
      ctx.moveTo(r, 2); ctx.lineTo(c.width - r, 2); ctx.quadraticCurveTo(c.width - 2, 2, c.width - 2, r);
      ctx.lineTo(c.width - 2, c.height - r); ctx.quadraticCurveTo(c.width - 2, c.height - 2, c.width - r, c.height - 2);
      ctx.lineTo(r, c.height - 2); ctx.quadraticCurveTo(2, c.height - 2, 2, c.height - r);
      ctx.lineTo(2, r); ctx.quadraticCurveTo(2, 2, r, 2); ctx.closePath();
      ctx.fill();
      if (opts.border) { ctx.strokeStyle = opts.border; ctx.lineWidth = 2; ctx.stroke(); }
    }
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(4, 9, 18, 0.85)';
    ctx.strokeText(text, c.width / 2, c.height / 2 + 1);
    ctx.fillStyle = opts.color || '#eef5ff';
    ctx.fillText(text, c.width / 2, c.height / 2 + 1);
    var tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    var mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: opts.opacity || 0.94 });
    var sp = new THREE.Sprite(mat);
    var scaleH = opts.scale || 2.1;
    sp.scale.set(scaleH * (c.width / c.height), scaleH, 1);
    return sp;
  }

  /* 建圆环线（任意半径与倾角） */
  function makeCircleLine(radius, color, opacity, segs) {
    segs = segs || 180;
    var pts = [];
    for (var i = 0; i <= segs; i++) {
      var a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(radius * Math.cos(a), 0, -radius * Math.sin(a)));
    }
    var geo = new THREE.BufferGeometry().setFromPoints(pts);
    var mat = new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: opacity });
    return new THREE.Line(geo, mat);
  }

  /* 自定义地球昼夜融合 + 暮光带 + 海洋反光 GLSL Shader */
  function createEarthMaterial(loader) {
    var dayTex = loader.load('tex/earth_day.webp');
    var nightTex = loader.load('tex/earth_lights.webp');
    var specTex = loader.load('tex/earth_spec.webp');
    dayTex.anisotropy = 4;
    return new THREE.ShaderMaterial({
      uniforms: {
        uDay: { value: dayTex },
        uNight: { value: nightTex },
        uSpec: { value: specTex },
        uSunDir: { value: new THREE.Vector3(1, 0, 0) }
      },
      vertexShader: [
        'varying vec2 vUv;',
        'varying vec3 vWorldNormal;',
        'varying vec3 vWorldPos;',
        'void main(){',
        '  vUv = uv;',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vWorldPos = wp.xyz;',
        '  vWorldNormal = normalize(mat3(modelMatrix) * normal);',
        '  gl_Position = projectionMatrix * viewMatrix * wp;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform sampler2D uDay;',
        'uniform sampler2D uNight;',
        'uniform sampler2D uSpec;',
        'uniform vec3 uSunDir;',
        'varying vec2 vUv;',
        'varying vec3 vWorldNormal;',
        'varying vec3 vWorldPos;',
        'void main(){',
        '  vec3 N = normalize(vWorldNormal);',
        '  vec3 L = normalize(uSunDir);',
        '  vec3 V = normalize(cameraPosition - vWorldPos);',
        '  float ndl = dot(N, L);',
        '  float dayMix = smoothstep(-0.14, 0.22, ndl);',
        '  vec3 dayCol = texture2D(uDay, vUv).rgb;',
        '  vec3 nightCol = texture2D(uNight, vUv).rgb;',
        '  float specMask = texture2D(uSpec, vUv).r;',
        '  float diffuse = max(ndl, 0.0);',
        '  vec3 H = normalize(L + V);',
        '  float spec = pow(max(dot(N, H), 0.0), 28.0) * specMask * 0.42 * dayMix;',
        '  vec3 litDay = dayCol * (0.14 + 0.96 * diffuse) + vec3(0.95, 0.92, 0.85) * spec;',
        '  vec3 litNight = dayCol * 0.075 + nightCol * vec3(1.15, 0.88, 0.52) * 1.15;',
        '  /* 晨昏线橘红暮光带 */',
        '  float twilight = exp(-pow((ndl + 0.02) * 6.5, 2.0)) * 0.24;',
        '  vec3 col = mix(litNight, litDay, dayMix) + vec3(0.95, 0.42, 0.16) * twilight;',
        '  /* 蔚蓝大气边缘微散射 */',
        '  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.2);',
        '  col += vec3(0.24, 0.58, 0.98) * fres * (0.18 + 0.55 * dayMix);',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n')
    });
  }

  /* 蔚蓝大气外层辉光 Shader */
  function createAtmosMesh(radius) {
    var mat = new THREE.ShaderMaterial({
      uniforms: { uSunDir: { value: new THREE.Vector3(1, 0, 0) } },
      vertexShader: [
        'varying vec3 vN; varying vec3 vW;',
        'void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 wp = modelMatrix*vec4(position,1.0); vW = wp.xyz; gl_Position = projectionMatrix*viewMatrix*wp; }'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uSunDir; varying vec3 vN; varying vec3 vW;',
        'void main(){ vec3 V = normalize(cameraPosition - vW); float rim = pow(0.68 - dot(vN, V), 3.0); float sunSide = smoothstep(-0.35, 0.65, dot(vN, normalize(uSunDir))); gl_FragColor = vec4(0.28, 0.66, 1.0, max(0.0, rim) * (0.25 + 0.75 * sunSide) * 0.85); }'
      ].join('\n'),
      transparent: true, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false
    });
    return new THREE.Mesh(new THREE.SphereGeometry(radius * 1.09, 48, 36), mat);
  }

  function createEngine(container, opts) {
    opts = opts || {};
    var onReadyFallback = opts.onFallback || function () {};
    if (typeof THREE === 'undefined') {
      onReadyFallback('Three.js 未加载');
      return null;
    }

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (e) {
      onReadyFallback('当前浏览器暂不支持 WebGL 3D 渲染');
      return null;
    }

    var W = container.clientWidth || 360;
    var H = container.clientHeight || 420;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(W, H);
    renderer.setClearColor(0x030711, 1);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(46, W / H, 0.1, 600);
    var loader = new THREE.TextureLoader();

    /* ===== 灯光 ===== */
    var ambient = new THREE.AmbientLight(0x3a4a66, 0.45);
    scene.add(ambient);
    var sunLight = new THREE.PointLight(0xfff4de, 2.2, 300, 0.35);
    scene.add(sunLight);

    /* ===== 深空星海 + 淡蓝紫银河带 ===== */
    var starGroup = new THREE.Group();
    (function buildStarfield() {
      var N = 3200;
      var pos = new Float32Array(N * 3);
      var col = new Float32Array(N * 3);
      var pal = [
        [0.72, 0.84, 1.0], [0.95, 0.96, 1.0], [1.0, 0.93, 0.78], [1.0, 0.78, 0.58]
      ];
      var seed = 1337;
      function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
      for (var i = 0; i < N; i++) {
        var u = rnd() * 2 - 1;
        var phi = rnd() * Math.PI * 2;
        var R = 165 + rnd() * 75;
        /* 35% 恒星聚集在银河倾斜平面附近 */
        var lat;
        if (i < N * 0.35) {
          lat = (rnd() - 0.5) * 0.34 + 0.52 * Math.sin(phi + 1.1);
        } else {
          lat = Math.asin(u);
        }
        var cl = Math.cos(lat);
        pos[i * 3]     = R * cl * Math.cos(phi);
        pos[i * 3 + 1] = R * Math.sin(lat);
        pos[i * 3 + 2] = R * cl * Math.sin(phi);
        var c = pal[Math.floor(rnd() * pal.length)];
        var br = 0.45 + 0.55 * rnd();
        col[i * 3] = c[0] * br; col[i * 3 + 1] = c[1] * br; col[i * 3 + 2] = c[2] * br;
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      var mat = new THREE.PointsMaterial({ size: 0.95, vertexColors: true, transparent: true, opacity: 0.9, sizeAttenuation: true });
      starGroup.add(new THREE.Points(geo, mat));
    })();
    scene.add(starGroup);

    /* ===== 太阳（等离子贴图 + 双层日冕光晕） ===== */
    var sunGroup = new THREE.Group();
    var sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.35, 48, 36),
      new THREE.MeshBasicMaterial({ map: loader.load('tex/sun.webp') })
    );
    sunGroup.add(sunMesh);
    var glowTex1 = makeGlowTexture([[0, 'rgba(255,250,220,1)'], [0.22, 'rgba(255,204,105,0.85)'], [0.55, 'rgba(255,120,32,0.28)'], [1, 'rgba(255,80,10,0)']]);
    var sunCorona = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex1, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    sunCorona.scale.set(11.5, 11.5, 1);
    sunGroup.add(sunCorona);
    scene.add(sunGroup);

    /* ===== 地球系统（真实 23.44° 倾角 + 昼夜城市灯 Shader + 卫星云层 + 大气辉光 + 地轴 + 引潮力壳） ===== */
    var earthSystem = new THREE.Group(); // 放在公转位置（日心）或原点（地心）
    var earthTiltGroup = new THREE.Group();
    /* 倾斜 23.44°：沿 X 轴(春分方向)倾倒，使北极点偏向夏至点(-Z)方向！
       验证：绕 X 轴旋转 -23.44° 时，(0,1,0) -> (0, cos23.44, -sin23.44)，即北极朝向夏至太阳(-Z)！
       当太阳在夏至(-Z，黄经90°)时，北半球朝向太阳＝夏至！冬至(+Z，黄经270°)时，北半球背离太阳＝冬至！100% 物理精确！ */
    earthTiltGroup.rotation.x = -23.439 * DEG;
    earthSystem.add(earthTiltGroup);

    var EARTH_R = 2.0;
    var earthMat = createEarthMaterial(loader);
    var earthMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, 64, 48), earthMat);
    earthTiltGroup.add(earthMesh);

    var cloudMesh = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_R * 1.016, 48, 36),
      new THREE.MeshLambertMaterial({ map: loader.load('tex/earth_clouds.webp'), transparent: true, opacity: 0.72, depthWrite: false })
    );
    earthTiltGroup.add(cloudMesh);

    var atmosMesh = createAtmosMesh(EARTH_R);
    earthTiltGroup.add(atmosMesh);

    /* 地轴棒（南北极轴线 + 北极光点） */
    var axisLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -EARTH_R * 1.55, 0), new THREE.Vector3(0, EARTH_R * 1.65, 0)]),
      new THREE.LineBasicMaterial({ color: 0x74d4ff, transparent: true, opacity: 0.7 })
    );
    earthTiltGroup.add(axisLine);
    var npLabel = makeLabelSprite('北天极', { fontSize: 22, color: '#8ae2ff', scale: 1.05 });
    npLabel.position.set(0, EARTH_R * 1.85, 0);
    earthTiltGroup.add(npLabel);

    /* 地月引潮力椭圆壳（可视化日月引潮隆起，默认可切换） */
    var tideShell = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_R * 1.15, 36, 24),
      new THREE.MeshBasicMaterial({ color: 0x45c8ff, transparent: true, opacity: 0.18, wireframe: true })
    );
    tideShell.visible = false;
    earthSystem.add(tideShell);
    scene.add(earthSystem);

    /* ===== 月球系统（真实环形山 + 5.14° 白道面 + 罗睺/计都交点） ===== */
    var moonOrbitGroup = new THREE.Group(); // 始终跟随 earthSystem 中心
    var MOON_ORBIT_R = 6.2;
    var moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 36, 28),
      new THREE.MeshStandardMaterial({ map: loader.load('tex/moon.webp'), roughness: 0.92, metalness: 0.02 })
    );
    moonOrbitGroup.add(moonMesh);
    var moonLabel = makeLabelSprite('太阴·月', { fontSize: 22, color: '#dce8f8', scale: 1.05 });
    moonOrbitGroup.add(moonLabel);

    var whitePathLine = makeCircleLine(MOON_ORBIT_R, 0xc8d8ee, 0.58, 128);
    moonOrbitGroup.add(whitePathLine);

    /* 罗睺（升交点）与计都（降交点）光标 */
    var nodeAscDot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff6b5b }));
    var nodeDescDot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: 0x6b9eff }));
    var nodeAscLbl = makeLabelSprite('罗睺(升交)', { fontSize: 20, color: '#ff9b8e', scale: 0.85 });
    var nodeDescLbl = makeLabelSprite('计都(降交)', { fontSize: 20, color: '#9ec2ff', scale: 0.85 });
    moonOrbitGroup.add(nodeAscDot, nodeDescDot, nodeAscLbl, nodeDescLbl);
    scene.add(moonOrbitGroup);

    /* ===== 五大行星（水金火木土 · 五纬） ===== */
    var PLANET_VISUAL = {
      mercury: { r: 0.42, orbit: 6.2,  tex: 'tex/mercury.webp', label: '辰星·水' },
      venus:   { r: 0.68, orbit: 9.6,  tex: 'tex/venus.webp',   label: '太白·金' },
      mars:    { r: 0.56, orbit: 20.5, tex: 'tex/mars.webp',    label: '荧惑·火' },
      jupiter: { r: 1.55, orbit: 28.5, tex: 'tex/jupiter.webp', label: '岁星·木' },
      saturn:  { r: 1.28, orbit: 37.5, tex: 'tex/saturn.webp',  label: '镇星·土', ring: true }
    };
    var EARTH_HELIO_R = 14.8;
    var planetsGroup = new THREE.Group();
    var planetNodes = {};
    var planetOrbitsGroup = new THREE.Group();

    Object.keys(PLANET_VISUAL).forEach(function (id) {
      var cfg = PLANET_VISUAL[id];
      var g = new THREE.Group();
      var mesh = new THREE.Mesh(
        new THREE.SphereGeometry(cfg.r, 36, 28),
        new THREE.MeshStandardMaterial({ map: loader.load(cfg.tex), roughness: 0.78, metalness: 0.05 })
      );
      g.add(mesh);
      if (cfg.ring) {
        var rGeo = new THREE.RingGeometry(cfg.r * 1.32, cfg.r * 2.38, 64);
        /* 修复 RingGeometry UV 使其径向采样 */
        var posAttr = rGeo.attributes.position, uvAttr = rGeo.attributes.uv;
        for (var k = 0; k < posAttr.count; k++) {
          var vx = posAttr.getX(k), vy = posAttr.getY(k);
          var dist = Math.hypot(vx, vy);
          var u = (dist - cfg.r * 1.32) / (cfg.r * 1.06);
          uvAttr.setXY(k, u, 0.5);
        }
        var ring = new THREE.Mesh(rGeo, new THREE.MeshBasicMaterial({ map: makeSaturnRingTexture(), side: THREE.DoubleSide, transparent: true, opacity: 0.92 }));
        ring.rotation.x = Math.PI / 2 - 26.7 * DEG;
        g.add(ring);
      }
      var lb = makeLabelSprite(cfg.label, { fontSize: 22, color: '#f3e5c2', scale: 1.15 });
      lb.position.set(0, cfg.r + 0.95, 0);
      g.add(lb);
      planetsGroup.add(g);
      planetNodes[id] = { group: g, mesh: mesh, cfg: cfg };

      var orb = makeCircleLine(cfg.orbit, 0x3b4d68, 0.34, 140);
      planetOrbitsGroup.add(orb);
    });
    var earthOrbitLine = makeCircleLine(EARTH_HELIO_R, 0x4ca6e8, 0.48, 160);
    planetOrbitsGroup.add(earthOrbitLine);
    scene.add(planetOrbitsGroup);
    scene.add(planetsGroup);

    /* ===== 三大天文参考环（黄道十二宫月将环 + 天赤道环 + 太阳过宫金射线） ===== */
    var CELESTIAL_R = 54;
    var ringsGroup = new THREE.Group();

    /* 1. 黄道环（鎏金色）+ 十二月将宫刻度与标签 */
    var eclGroup = new THREE.Group();
    eclGroup.add(makeCircleLine(CELESTIAL_R, 0xe8b954, 0.82, 240));
    eclGroup.add(makeCircleLine(CELESTIAL_R * 0.92, 0xe8b954, 0.25, 180));
    ASTRO.YUEJIANG.forEach(function (yj) {
      var a1 = yj.start * DEG;
      var p1 = eclToVec3(yj.start, 0, CELESTIAL_R * 0.92);
      var p2 = eclToVec3(yj.start, 0, CELESTIAL_R * 1.05);
      eclGroup.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([p1, p2]),
        new THREE.LineBasicMaterial({ color: 0xe8b954, transparent: true, opacity: 0.55 })
      ));
      var midLon = yj.start + 15;
      var sp = makeLabelSprite(yj.zhi + '·' + yj.name, {
        fontSize: 26, color: '#ffe39c', bg: 'rgba(28, 22, 10, 0.72)', border: 'rgba(232,185,84,0.55)', scale: 2.3
      });
      sp.position.copy(eclToVec3(midLon, -2.5, CELESTIAL_R * 1.06));
      eclGroup.add(sp);
    });
    /* 四大中气点（春分/夏至/秋分/冬至）高亮标牌 */
    [{ lon: 0, t: '春分 0°' }, { lon: 90, t: '夏至 90°' }, { lon: 180, t: '秋分 180°' }, { lon: 270, t: '冬至 270°' }].forEach(function (s) {
      var pt = eclToVec3(s.lon, 0, CELESTIAL_R);
      var dot = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffd56b }));
      dot.position.copy(pt);
      eclGroup.add(dot);
      var sp = makeLabelSprite(s.t, { fontSize: 24, color: '#fff3c4', scale: 1.9 });
      sp.position.copy(eclToVec3(s.lon, 3.8, CELESTIAL_R * 1.02));
      eclGroup.add(sp);
    });
    ringsGroup.add(eclGroup);

    /* 2. 天赤道环（天青色，精准相对黄道倾斜 23.44°） */
    var eqGroup = new THREE.Group();
    var eqRing = makeCircleLine(CELESTIAL_R * 0.99, 0x3ec8e8, 0.72, 240);
    eqRing.rotation.x = -23.439 * DEG;
    eqGroup.add(eqRing);
    var eqLbl = makeLabelSprite('天赤道 (23°26′交角)', { fontSize: 22, color: '#78e3ff', scale: 1.9 });
    var eqPos = eclToVec3(90, 23.44, CELESTIAL_R * 0.99);
    eqLbl.position.copy(eqPos);
    eqGroup.add(eqLbl);
    ringsGroup.add(eqGroup);

    /* 3. 大六壬太阳过宫金色视射线（地球 -> 太阳 -> 黄道月将宫） */
    var rayGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]);
    var sunRayLine = new THREE.Line(rayGeo, new THREE.LineBasicMaterial({ color: 0xffd86b, transparent: true, opacity: 0.92 }));
    var sunRayTargetDot = new THREE.Mesh(new THREE.SphereGeometry(0.95, 18, 14), new THREE.MeshBasicMaterial({ color: 0xffda66 }));
    var sunRayHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex1, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    sunRayHalo.scale.set(5.2, 5.2, 1);
    ringsGroup.add(sunRayLine, sunRayTargetDot, sunRayHalo);
    scene.add(ringsGroup);

    /* ===== 二十八星宿真实立体天球 + 北斗七星 ===== */
    var MANSION_R = 64;
    var mansionsGroup = new THREE.Group();
    var mansionHighlight = new THREE.Mesh(
      new THREE.SphereGeometry(1.6, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xffd56b, wireframe: true, transparent: true, opacity: 0.9 })
    );
    mansionHighlight.visible = false;
    mansionsGroup.add(mansionHighlight);

    var mansionCenters = {};
    var starGlow = makeGlowTexture([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(200,235,255,0.75)'], [1, 'rgba(120,180,255,0)']]);

    DATA.MANSIONS.forEach(function (m) {
      var qColor = DATA.QUADRANTS[m.quad].color;
      var qHex = parseInt(qColor.slice(1), 16);
      var pts3 = m.stars.map(function (st) {
        var ec = ASTRO.eqToEcl(st[0], st[1], 23.439);
        return eclToVec3(ec.lon, ec.lat, MANSION_R);
      });
      /* 距星主星发光点 */
      var mainPos = pts3[0];
      mansionCenters[m.id] = mainPos;
      pts3.forEach(function (p, idx) {
        var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: starGlow, color: idx === 0 ? qHex : 0xddeeff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        var sz = idx === 0 ? 2.8 : 1.7;
        sp.scale.set(sz, sz, 1);
        sp.position.copy(p);
        mansionsGroup.add(sp);
      });
      /* 星官连线 */
      m.lines.forEach(function (pair) {
        var a = pts3[pair[0]], b = pts3[pair[1]];
        if (!a || !b) return;
        mansionsGroup.add(new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([a, b]),
          new THREE.LineBasicMaterial({ color: qHex, transparent: true, opacity: 0.65 })
        ));
      });
      /* 宿名标牌 */
      var lbl = makeLabelSprite(m.name + '宿', { fontSize: 26, color: qColor, scale: 2.15 });
      lbl.position.copy(mainPos.clone().multiplyScalar(1.035));
      lbl.position.y += 1.4;
      mansionsGroup.add(lbl);
    });

    /* 北斗七星（北天极亮金白大勺） */
    var dipperPts = DATA.BIG_DIPPER.map(function (st) {
      var ec = ASTRO.eqToEcl(st.ra, st.dec, 23.439);
      return eclToVec3(ec.lon, ec.lat, MANSION_R * 0.96);
    });
    dipperPts.forEach(function (p) {
      var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: starGlow, color: 0xffeaa8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      sp.scale.set(3.2, 3.2, 1);
      sp.position.copy(p);
      mansionsGroup.add(sp);
    });
    var dipLinePts = [dipperPts[0], dipperPts[1], dipperPts[2], dipperPts[3], dipperPts[0], dipperPts[3], dipperPts[4], dipperPts[5], dipperPts[6]];
    mansionsGroup.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(dipLinePts),
      new THREE.LineBasicMaterial({ color: 0xffe494, transparent: true, opacity: 0.88 })
    ));
    var dipLbl = makeLabelSprite('北斗七星（斗柄定月建）', { fontSize: 26, color: '#ffe596', bg: 'rgba(20, 18, 10, 0.72)', border: 'rgba(255,228,148,0.5)', scale: 2.35 });
    dipLbl.position.copy(dipperPts[4].clone().add(new THREE.Vector3(0, 3.4, 0)));
    mansionsGroup.add(dipLbl);
    scene.add(mansionsGroup);

    /* ===== 平滑阻尼球面相机控制（单指转、双指缩、滚轮缩） ===== */
    var camState = {
      yaw: 0.72, pitch: 0.44, dist: 38,
      tyaw: 0.72, tpitch: 0.44, tdist: 38,
      target: new THREE.Vector3(0, 0, 0),
      ttarget: new THREE.Vector3(0, 0, 0)
    };
    var viewMode = 'geo'; // 'geo' 地心易学视角 | 'helio' 日心太阳系 | 'moon' 地月潮汐 | 'stars' 28宿北斗巡天
    var layers = { ecliptic: true, equator: true, mansions: true, ray: true, planets: true, tide: false };
    var latestSnap = null;

    function setViewMode(mode) {
      viewMode = mode;
      if (mode === 'geo') {
        camState.ttarget.set(0, 0, 0);
        camState.tyaw = 0.92; camState.tpitch = 0.48; camState.tdist = 45;
      } else if (mode === 'helio') {
        camState.ttarget.set(0, 0, 0);
        camState.tyaw = 0.65; camState.tpitch = 0.56; camState.tdist = 64;
      } else if (mode === 'moon') {
        camState.ttarget.set(0, 0, 0);
        camState.tyaw = 0.45; camState.tpitch = 0.34; camState.tdist = 15.5;
      } else if (mode === 'stars') {
        camState.ttarget.set(0, 0, 0);
        camState.tyaw = 1.2; camState.tpitch = 0.32; camState.tdist = 104;
      }
      if (latestSnap) applySnapshot(latestSnap);
    }

    function focusMansion(mansionId) {
      var p = mansionCenters[mansionId];
      if (!p) return;
      mansionHighlight.position.copy(p);
      mansionHighlight.visible = true;
      /* 视角摆到原点背向星宿一侧，正对目标星宿 */
      var dir = p.clone().normalize();
      camState.ttarget.set(0, 0, 0);
      camState.tyaw = Math.atan2(-dir.x, -dir.z);
      camState.tpitch = Math.max(-0.9, Math.min(1.1, Math.asin(-dir.y) + 0.15));
      camState.tdist = 46;
      layers.mansions = true;
      mansionsGroup.visible = true;
    }

    function setLayers(patch) {
      Object.assign(layers, patch);
      eclGroup.visible = !!layers.ecliptic;
      eqGroup.visible = !!layers.equator;
      mansionsGroup.visible = !!layers.mansions;
      sunRayLine.visible = !!layers.ray;
      sunRayTargetDot.visible = !!layers.ray;
      sunRayHalo.visible = !!layers.ray;
      planetsGroup.visible = !!layers.planets;
      planetOrbitsGroup.visible = !!layers.planets && viewMode === 'helio';
      tideShell.visible = !!layers.tide;
    }

    /* 将真实天文快照应用到 3D 场景 */
    function applySnapshot(snap) {
      latestSnap = snap;
      var sun = snap.sun, moon = snap.moon;

      /* 地球自转角：基于格林尼治恒星时 GMST，使地球真实面向太阳（正午经线对准太阳！） */
      earthMesh.rotation.y = (snap.gmst - 180) * DEG;
      cloudMesh.rotation.y = earthMesh.rotation.y * 1.03;

      var isHelio = viewMode === 'helio';
      if (isHelio) {
        /* 日心太阳系：太阳在原点，地球在真实日心黄经，五大行星按真实开普勒轨道环绕 */
        sunGroup.position.set(0, 0, 0);
        sunMesh.scale.setScalar(1.15);
        var ePos = eclToVec3(sun.earthHelioLon, 0, EARTH_HELIO_R);
        earthSystem.position.copy(ePos);
        moonOrbitGroup.position.copy(ePos);
        ringsGroup.position.copy(ePos);
        planetOrbitsGroup.visible = !!layers.planets;

        snap.planets.forEach(function (pl) {
          var node = planetNodes[pl.id];
          if (!node) return;
          var lat = Math.atan2(pl.helio.z, Math.hypot(pl.helio.x, pl.helio.y)) * (180 / Math.PI);
          node.group.position.copy(eclToVec3(pl.helio.helioLon, lat, node.cfg.orbit));
        });
      } else {
        /* 地心易学视角 / 地月潮汐 / 星宿巡天：地球在原点，太阳沿黄道运行，所有星宿/黄道/赤道以地球为中心！ */
        earthSystem.position.set(0, 0, 0);
        moonOrbitGroup.position.set(0, 0, 0);
        ringsGroup.position.set(0, 0, 0);
        planetOrbitsGroup.visible = false;
        sunMesh.scale.setScalar(0.85);
        var sunOrbitR = viewMode === 'moon' ? 28 : 24;
        sunGroup.position.copy(eclToVec3(sun.lon, 0, sunOrbitR));

        snap.planets.forEach(function (pl, idx) {
          var node = planetNodes[pl.id];
          if (!node) return;
          var gr = 32 + idx * 3.6;
          node.group.position.copy(eclToVec3(pl.geoLon, pl.geoLat, gr));
        });
      }

      /* 更新月球 3D 位置与 5.14° 白道升交点(罗睺)朝向 */
      var mVec = eclToVec3(moon.lon, moon.lat, MOON_ORBIT_R);
      moonMesh.position.copy(mVec);
      moonLabel.position.copy(mVec).add(new THREE.Vector3(0, 1.05, 0));
      /* 白道圆环按真实升交点黄经旋转 + 5.145° 倾斜 */
      whitePathLine.rotation.set(0, 0, 0);
      var qNode = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), moon.nodeAsc * DEG);
      var qTilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 5.145 * DEG);
      whitePathLine.quaternion.copy(qNode).multiply(qTilt);
      var ascV = eclToVec3(moon.nodeAsc, 0, MOON_ORBIT_R);
      var descV = eclToVec3(moon.nodeDesc, 0, MOON_ORBIT_R);
      nodeAscDot.position.copy(ascV);
      nodeDescDot.position.copy(descV);
      nodeAscLbl.position.copy(ascV).add(new THREE.Vector3(0, 0.72, 0));
      nodeDescLbl.position.copy(descV).add(new THREE.Vector3(0, 0.72, 0));

      /* 真实太阳光方向 & 地球昼夜 Shader 太阳方向 */
      sunLight.position.copy(sunGroup.position);
      var sunDir = sunGroup.position.clone().sub(earthSystem.position).normalize();
      earthMat.uniforms.uSunDir.value.copy(sunDir);
      atmosMesh.material.uniforms.uSunDir.value.copy(sunDir);

      /* 引潮力壳朝向月球方向拉长（朔望大潮隆起更明显） */
      var mDir = mVec.clone().normalize();
      tideShell.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), mDir);
      var stretch = 1.08 + (moon.tideIndex / 100) * 0.28;
      tideShell.scale.set(stretch, 0.94, 0.94);

      /* 更新太阳过宫月将金色视射线（从地球经太阳射向黄道圈 54 处） */
      var rayEnd = eclToVec3(sun.lon, 0, CELESTIAL_R);
      var posArr = sunRayLine.geometry.attributes.position;
      posArr.setXYZ(0, 0, 0, 0);
      posArr.setXYZ(1, rayEnd.x, rayEnd.y, rayEnd.z);
      posArr.needsUpdate = true;
      sunRayTargetDot.position.copy(rayEnd);
      sunRayHalo.position.copy(rayEnd);

      /* 更新局部可见性（地月特写时隐藏远景行星防干扰） */
      planetsGroup.visible = !!layers.planets && viewMode !== 'moon';
      if (viewMode === 'moon') {
        earthSystem.scale.setScalar(1.15);
      } else {
        earthSystem.scale.setScalar(1.0);
      }
    }

    /* ===== 触控/鼠标丝滑交互（单指旋转 + 双指缩放 + 滚轮缩放） ===== */
    var domEl = renderer.domElement;
    var ptrs = {};
    var prevPinch = 0;

    domEl.addEventListener('pointerdown', function (e) {
      domEl.setPointerCapture && domEl.setPointerCapture(e.pointerId);
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      prevPinch = 0;
    });
    domEl.addEventListener('pointermove', function (e) {
      if (!ptrs[e.pointerId]) return;
      var keys = Object.keys(ptrs);
      if (keys.length === 1) {
        var dx = e.clientX - ptrs[e.pointerId].x;
        var dy = e.clientY - ptrs[e.pointerId].y;
        camState.tyaw -= dx * 0.007;
        camState.tpitch = Math.max(-1.38, Math.min(1.38, camState.tpitch + dy * 0.0065));
        ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      } else if (keys.length >= 2) {
        ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
        var p1 = ptrs[keys[0]], p2 = ptrs[keys[1]];
        var dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
        if (prevPinch > 0) {
          camState.tdist = Math.max(7.5, Math.min(135, camState.tdist * (prevPinch / dist)));
        }
        prevPinch = dist;
      }
    });
    function endPtr(e) { delete ptrs[e.pointerId]; prevPinch = 0; }
    domEl.addEventListener('pointerup', endPtr);
    domEl.addEventListener('pointercancel', endPtr);
    domEl.addEventListener('wheel', function (e) {
      e.preventDefault();
      camState.tdist = Math.max(7.5, Math.min(135, camState.tdist * (1 + e.deltaY * 0.001)));
    }, { passive: false });

    function resize() {
      var w = container.clientWidth || 360;
      var h = container.clientHeight || 420;
      if (w < 10 || h < 10) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener('resize', resize);

    var rafId = 0;
    function tick() {
      rafId = requestAnimationFrame(tick);
      camState.yaw += (camState.tyaw - camState.yaw) * 0.12;
      camState.pitch += (camState.tpitch - camState.pitch) * 0.12;
      camState.dist += (camState.tdist - camState.dist) * 0.12;
      camState.target.lerp(camState.ttarget, 0.12);

      var cp = Math.cos(camState.pitch);
      camera.position.set(
        camState.target.x + camState.dist * cp * Math.sin(camState.yaw),
        camState.target.y + camState.dist * Math.sin(camState.pitch),
        camState.target.z + camState.dist * cp * Math.cos(camState.yaw)
      );
      camera.lookAt(camState.target);
      sunMesh.rotation.y += 0.0018;
      renderer.render(scene, camera);
    }
    tick();

    setViewMode('geo');
    setLayers(layers);

    return {
      applySnapshot: applySnapshot,
      setViewMode: setViewMode,
      setLayers: setLayers,
      focusMansion: focusMansion,
      zoomBy: function (fac) { camState.tdist = Math.max(7.5, Math.min(135, camState.tdist * fac)); },
      resize: resize,
      destroy: function () { cancelAnimationFrame(rafId); renderer.dispose(); }
    };
  }

  root.TIANWEN_3D = { createEngine: createEngine };
})(window);
