/* 易术堂 · 《浑天星象》V2 高清写实 3D 天体与专题教学剧场引擎
   升级：2K NASA 地形法线凹凸地球、Retina 屏幕空间防重叠高清标签、半透明黄赤白道面、
         太阳直射点实时光斑、地月本影锥与引潮力、五大单焦点易学专题自动清场运镜 */
(function (root) {
  'use strict';

  var ASTRO = root.TIANWEN_ASTRO;
  var DATA = root.TIANWEN_DATA;
  var DEG = Math.PI / 180;
  var RAD = 180 / Math.PI;

  function eclToVec3(lonDeg, latDeg, r) {
    var l = lonDeg * DEG, b = latDeg * DEG, cb = Math.cos(b);
    return new THREE.Vector3(r * cb * Math.cos(l), r * Math.sin(b), -r * cb * Math.sin(l));
  }

  /* 地理经纬度 -> 地球局部坐标系 (Three.js SphereGeometry UV: lon=0 在 -X? 校验后标准对齐) */
  function geoToLocal(latDeg, lonDeg, r) {
    var phi = (90 - latDeg) * DEG;
    var theta = (lonDeg + 180) * DEG;
    return new THREE.Vector3(
      -r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi),
      r * Math.sin(phi) * Math.sin(theta)
    );
  }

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

  function makeSaturnRingTexture() {
    var c = document.createElement('canvas');
    c.width = 256; c.height = 16;
    var ctx = c.getContext('2d');
    for (var x = 0; x < 256; x++) {
      var t = x / 255, a = 0;
      if (t > 0.14 && t < 0.96) {
        a = 0.78 * Math.sin((t - 0.14) / 0.82 * Math.PI);
        if (t > 0.58 && t < 0.65) a *= 0.08;
        if (t > 0.34 && t < 0.38) a *= 0.45;
      }
      a = Math.max(0, Math.min(0.9, a));
      ctx.fillStyle = 'rgba(' + Math.round(224 + 18 * Math.sin(t * 30)) + ',' + Math.round(202 + 16 * Math.sin(t * 30)) + ',' + Math.round(154 + 12 * Math.sin(t * 30)) + ',' + a.toFixed(3) + ')';
      ctx.fillRect(x, 0, 1, 16);
    }
    var tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeCircleLine(radius, color, opacity, segs) {
    segs = segs || 200;
    var pts = [];
    for (var i = 0; i <= segs; i++) {
      var a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(radius * Math.cos(a), 0, -radius * Math.sin(a)));
    }
    return new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: opacity })
    );
  }

  function makeLatRing(latDeg, r, color, opacity) {
    var rr = r * Math.cos(latDeg * DEG);
    var yy = r * Math.sin(latDeg * DEG);
    var line = makeCircleLine(rr, color, opacity, 128);
    line.position.y = yy;
    return line;
  }

  /* 2K 地球超清着色器（接入法线凹凸浮雕 + 海洋高光 + 晨昏暮光 + 夜间万家灯火 + 大气微散射） */
  function createEarthMaterial(loader, maxAniso) {
    var dayTex = loader.load('tex/earth_day.webp');
    var normTex = loader.load('tex/earth_normal.webp');
    var nightTex = loader.load('tex/earth_lights.webp');
    var specTex = loader.load('tex/earth_spec.webp');
    [dayTex, normTex, nightTex, specTex].forEach(function (t) {
      t.anisotropy = maxAniso;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
    });
    return new THREE.ShaderMaterial({
      uniforms: {
        uDay: { value: dayTex },
        uNormal: { value: normTex },
        uNight: { value: nightTex },
        uSpec: { value: specTex },
        uSunDir: { value: new THREE.Vector3(1, 0, 0) }
      },
      vertexShader: [
        'varying vec2 vUv;',
        'varying vec3 vWorldNormal;',
        'varying vec3 vWorldPos;',
        'varying vec3 vWorldTangent;',
        'void main(){',
        '  vUv = uv;',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vWorldPos = wp.xyz;',
        '  vWorldNormal = normalize(mat3(modelMatrix) * normal);',
        '  vec3 up = abs(normal.y) > 0.98 ? vec3(1.0,0.0,0.0) : vec3(0.0,1.0,0.0);',
        '  vec3 localT = normalize(cross(up, normal));',
        '  vWorldTangent = normalize(mat3(modelMatrix) * localT);',
        '  gl_Position = projectionMatrix * viewMatrix * wp;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform sampler2D uDay;',
        'uniform sampler2D uNormal;',
        'uniform sampler2D uNight;',
        'uniform sampler2D uSpec;',
        'uniform vec3 uSunDir;',
        'varying vec2 vUv;',
        'varying vec3 vWorldNormal;',
        'varying vec3 vWorldPos;',
        'varying vec3 vWorldTangent;',
        'void main(){',
        '  vec3 N0 = normalize(vWorldNormal);',
        '  vec3 T = normalize(vWorldTangent);',
        '  vec3 B = normalize(cross(N0, T));',
        '  vec3 mapN = texture2D(uNormal, vUv).xyz * 2.0 - 1.0;',
        '  mapN.xy *= 0.85;',
        '  vec3 N = normalize(T * mapN.x + B * mapN.y + N0 * mapN.z);',
        '  vec3 L = normalize(uSunDir);',
        '  vec3 V = normalize(cameraPosition - vWorldPos);',
        '  float ndl0 = dot(N0, L);',
        '  float ndl = dot(N, L);',
        '  float dayMix = smoothstep(-0.12, 0.20, ndl0);',
        '  vec3 dayCol = texture2D(uDay, vUv).rgb;',
        '  vec3 nightCol = texture2D(uNight, vUv).rgb;',
        '  float specMask = texture2D(uSpec, vUv).r;',
        '  float diff = max(ndl, 0.0);',
        '  vec3 H = normalize(L + V);',
        '  float spec = pow(max(dot(N, H), 0.0), 34.0) * specMask * 0.48 * dayMix;',
        '  vec3 litDay = dayCol * (0.16 + 1.02 * diff) + vec3(1.0, 0.96, 0.88) * spec;',
        '  vec3 litNight = dayCol * 0.08 + nightCol * vec3(1.25, 0.92, 0.50) * 1.35;',
        '  float twilight = exp(-pow((ndl0 + 0.02) * 7.0, 2.0)) * 0.28;',
        '  vec3 col = mix(litNight, litDay, dayMix) + vec3(0.98, 0.45, 0.16) * twilight;',
        '  float fres = pow(1.0 - max(dot(N0, V), 0.0), 3.0);',
        '  col += vec3(0.25, 0.62, 1.0) * fres * (0.20 + 0.58 * dayMix);',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n')
    });
  }

  function createAtmosMesh(radius) {
    var mat = new THREE.ShaderMaterial({
      uniforms: { uSunDir: { value: new THREE.Vector3(1, 0, 0) } },
      vertexShader: 'varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 wp = modelMatrix*vec4(position,1.0); vW = wp.xyz; gl_Position = projectionMatrix*viewMatrix*wp; }',
      fragmentShader: 'uniform vec3 uSunDir; varying vec3 vN; varying vec3 vW; void main(){ vec3 V = normalize(cameraPosition - vW); float rim = pow(0.69 - dot(vN, V), 3.1); float s = smoothstep(-0.32, 0.65, dot(vN, normalize(uSunDir))); gl_FragColor = vec4(0.30, 0.68, 1.0, max(0.0, rim) * (0.26 + 0.74 * s) * 0.88); }',
      transparent: true, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false
    });
    return new THREE.Mesh(new THREE.SphereGeometry(radius * 1.085, 64, 48), mat);
  }

  function createEngine(container, opts) {
    opts = opts || {};
    var onFallback = opts.onFallback || function () {};
    if (typeof THREE === 'undefined') { onFallback('Three.js 未加载'); return null; }

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (e) {
      onFallback('当前环境不支持 WebGL 3D 渲染');
      return null;
    }

    var W = container.clientWidth || 360;
    var H = container.clientHeight || 460;
    /* 高分屏 3x 像素全开，刀锋级清晰度 */
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 3));
    renderer.setSize(W, H);
    renderer.setClearColor(0x030712, 1);
    if (THREE.ACESFilmicToneMapping) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
    }
    var maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    /* Retina 屏幕空间矢量标签覆盖层（永不模糊 + 自动防重叠） */
    var labelLayer = document.createElement('div');
    labelLayer.className = 'gl-labels';
    container.appendChild(labelLayer);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(44, W / H, 0.1, 650);
    var loader = new THREE.TextureLoader();

    scene.add(new THREE.AmbientLight(0x465c80, 0.52));
    var sunLight = new THREE.PointLight(0xfff5e2, 2.4, 340, 0.3);
    scene.add(sunLight);

    /* ===== 深空星海 ===== */
    (function buildStars() {
      var N = 3400, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
      var pal = [[0.72, 0.85, 1.0], [0.96, 0.97, 1.0], [1.0, 0.94, 0.80], [1.0, 0.78, 0.58]];
      var seed = 2026;
      function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
      for (var i = 0; i < N; i++) {
        var phi = rnd() * Math.PI * 2, R = 175 + rnd() * 80;
        var lat = i < N * 0.36 ? (rnd() - 0.5) * 0.32 + 0.52 * Math.sin(phi + 1.1) : Math.asin(rnd() * 2 - 1);
        var cl = Math.cos(lat);
        pos[i * 3] = R * cl * Math.cos(phi); pos[i * 3 + 1] = R * Math.sin(lat); pos[i * 3 + 2] = R * cl * Math.sin(phi);
        var c = pal[Math.floor(rnd() * pal.length)], br = 0.42 + 0.58 * rnd();
        col[i * 3] = c[0] * br; col[i * 3 + 1] = c[1] * br; col[i * 3 + 2] = c[2] * br;
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.9, vertexColors: true, transparent: true, opacity: 0.88 })));
    })();

    /* ===== 太阳 ===== */
    var sunGroup = new THREE.Group();
    var sunTex = loader.load('tex/sun.webp');
    sunTex.anisotropy = maxAniso;
    var sunMesh = new THREE.Mesh(new THREE.SphereGeometry(2.4, 56, 42), new THREE.MeshBasicMaterial({ map: sunTex }));
    sunGroup.add(sunMesh);
    var glowTex = makeGlowTexture([[0, 'rgba(255,252,228,1)'], [0.22, 'rgba(255,205,104,0.88)'], [0.55, 'rgba(255,118,30,0.28)'], [1, 'rgba(255,70,10,0)']]);
    var sunCorona = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    sunCorona.scale.set(12.2, 12.2, 1);
    sunGroup.add(sunCorona);
    scene.add(sunGroup);

    /* ===== 地球系统（2K 法线凹凸 + 纬线 + 城市钉 + 太阳直射点光斑 + 引潮力壳 + 本影锥） ===== */
    var EARTH_R = 2.6;
    var earthSystem = new THREE.Group();
    var earthTiltGroup = new THREE.Group();
    earthTiltGroup.rotation.x = -23.439 * DEG;
    earthSystem.add(earthTiltGroup);

    var earthMat = createEarthMaterial(loader, maxAniso);
    var earthMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, 80, 60), earthMat);
    earthTiltGroup.add(earthMesh);

    var cloudTex = loader.load('tex/earth_clouds.webp');
    cloudTex.anisotropy = maxAniso;
    var cloudMesh = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_R * 1.015, 64, 48),
      new THREE.MeshLambertMaterial({ map: cloudTex, transparent: true, opacity: 0.68, depthWrite: false })
    );
    earthTiltGroup.add(cloudMesh);
    var atmosMesh = createAtmosMesh(EARTH_R);
    earthTiltGroup.add(atmosMesh);

    /* 地表教学辅助线：赤道 + 南北回归线（黄赤节气专题极度直观！） */
    var earthGuides = new THREE.Group();
    earthGuides.add(makeLatRing(0, EARTH_R * 1.022, 0x4de0ff, 0.9));
    earthGuides.add(makeLatRing(23.44, EARTH_R * 1.022, 0xffc857, 0.78));
    earthGuides.add(makeLatRing(-23.44, EARTH_R * 1.022, 0xffc857, 0.78));
    earthTiltGroup.add(earthGuides);

    /* 观测城市地标光钉（随地球自转，直观演示十二时辰昼夜交替！） */
    var cityPin = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd859 }));
    earthMesh.add(cityPin);

    /* 太阳直射点红金光斑（精准落在地表赤纬位置！） */
    var subSolarDot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), new THREE.MeshBasicMaterial({ color: 0xff4d3d }));
    var subSolarRing = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.34, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd25a, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    var subSolarGroup = new THREE.Group();
    subSolarGroup.add(subSolarDot, subSolarRing);
    earthSystem.add(subSolarGroup);

    /* 倾斜 23.44° 地轴 */
    var axisLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -EARTH_R * 1.5, 0), new THREE.Vector3(0, EARTH_R * 1.62, 0)]),
      new THREE.LineBasicMaterial({ color: 0x76d8ff, transparent: true, opacity: 0.85 })
    );
    earthTiltGroup.add(axisLine);

    /* 地盘十二方位环（大六壬专题专用：直观对比固定地盘方位 vs 旋转天盘！） */
    var dipanGroup = new THREE.Group();
    var DIPAN_R = EARTH_R * 2.15;
    dipanGroup.add(makeCircleLine(DIPAN_R, 0x4cd4a9, 0.65, 120));
    dipanGroup.add(makeCircleLine(DIPAN_R * 0.86, 0x4cd4a9, 0.25, 120));
    earthSystem.add(dipanGroup);

    /* 地月引潮力海洋形变壳（清爽通透，不遮挡 2K 高清地球） + 地球本影锥（月食演示） */
    var tideShell = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_R * 1.16, 26, 18),
      new THREE.MeshBasicMaterial({ color: 0x4ccbff, transparent: true, opacity: 0.13, wireframe: true })
    );
    earthSystem.add(tideShell);

    var umbraCone = new THREE.Mesh(
      new THREE.ConeGeometry(EARTH_R * 0.96, 13, 32, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x162238, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })
    );
    umbraCone.rotation.x = Math.PI / 2;
    var umbraGroup = new THREE.Group();
    umbraCone.position.z = 6.5;
    umbraGroup.add(umbraCone);
    earthSystem.add(umbraGroup);

    /* 月相专题专用：太阳平行光来向指引束（一看就懂为何月球一半亮、一半暗！） */
    var sunBeamGroup = new THREE.Group();
    [-2.4, 0, 2.4].forEach(function (off) {
      var bGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(off, 0, 14.5),
        new THREE.Vector3(off, 0, 7.6)
      ]);
      sunBeamGroup.add(new THREE.Line(bGeo, new THREE.LineBasicMaterial({ color: 0xffd66e, transparent: true, opacity: 0.58 })));
      var cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 10), new THREE.MeshBasicMaterial({ color: 0xffda75 }));
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(off, 0, 7.4);
      sunBeamGroup.add(cone);
    });
    earthSystem.add(sunBeamGroup);
    scene.add(earthSystem);

    /* ===== 月球系统（2K 清晰环形山 + 5.14° 半透明白道倾角盘 + 罗睺/计都） ===== */
    var MOON_ORBIT_R = 7.4;
    var moonOrbitGroup = new THREE.Group();
    var moonTex = loader.load('tex/moon.webp');
    moonTex.anisotropy = maxAniso;
    var moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.76, 48, 36),
      new THREE.MeshStandardMaterial({ map: moonTex, roughness: 0.88, metalness: 0.02 })
    );
    moonOrbitGroup.add(moonMesh);

    var whitePlaneGroup = new THREE.Group();
    var whitePathLine = makeCircleLine(MOON_ORBIT_R, 0xd8e6f8, 0.82, 160);
    var whiteDisc = new THREE.Mesh(
      new THREE.RingGeometry(EARTH_R * 1.25, MOON_ORBIT_R, 96),
      new THREE.MeshBasicMaterial({ color: 0xa8c8f0, transparent: true, opacity: 0.10, side: THREE.DoubleSide, depthWrite: false })
    );
    whiteDisc.rotation.x = Math.PI / 2;
    whitePlaneGroup.add(whitePathLine, whiteDisc);
    moonOrbitGroup.add(whitePlaneGroup);

    var nodeAscDot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff6b5b }));
    var nodeDescDot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), new THREE.MeshBasicMaterial({ color: 0x6ba6ff }));
    moonOrbitGroup.add(nodeAscDot, nodeDescDot);
    scene.add(moonOrbitGroup);

    /* ===== 五大行星（五纬） + 逆行视射线 ===== */
    var PLANET_VISUAL = {
      mercury: { r: 0.45, orbit: 7.0,  tex: 'tex/mercury.webp', label: '辰星·水' },
      venus:   { r: 0.72, orbit: 10.6, tex: 'tex/venus.webp',   label: '太白·金' },
      mars:    { r: 0.62, orbit: 21.8, tex: 'tex/mars.webp',    label: '荧惑·火' },
      jupiter: { r: 1.72, orbit: 30.2, tex: 'tex/jupiter.webp', label: '岁星·木' },
      saturn:  { r: 1.42, orbit: 39.8, tex: 'tex/saturn.webp',  label: '镇星·土', ring: true }
    };
    var EARTH_HELIO_R = 16.0;
    var planetsGroup = new THREE.Group();
    var planetOrbitsGroup = new THREE.Group();
    var planetNodes = {};

    Object.keys(PLANET_VISUAL).forEach(function (id) {
      var cfg = PLANET_VISUAL[id];
      var g = new THREE.Group();
      var pTex = loader.load(cfg.tex); pTex.anisotropy = maxAniso;
      var mesh = new THREE.Mesh(new THREE.SphereGeometry(cfg.r, 42, 32), new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.75, metalness: 0.05 }));
      g.add(mesh);
      if (cfg.ring) {
        var rGeo = new THREE.RingGeometry(cfg.r * 1.32, cfg.r * 2.42, 72);
        var pa = rGeo.attributes.position, ua = rGeo.attributes.uv;
        for (var k = 0; k < pa.count; k++) {
          var d = Math.hypot(pa.getX(k), pa.getY(k));
          ua.setXY(k, (d - cfg.r * 1.32) / (cfg.r * 1.1), 0.5);
        }
        var ring = new THREE.Mesh(rGeo, new THREE.MeshBasicMaterial({ map: makeSaturnRingTexture(), side: THREE.DoubleSide, transparent: true, opacity: 0.94 }));
        ring.rotation.x = Math.PI / 2 - 26.7 * DEG;
        g.add(ring);
      }
      planetsGroup.add(g);
      planetNodes[id] = { group: g, mesh: mesh, cfg: cfg };
      planetOrbitsGroup.add(makeCircleLine(cfg.orbit, id === 'jupiter' ? 0xeab955 : 0x3f5475, id === 'jupiter' ? 0.65 : 0.40, 160));
    });
    planetOrbitsGroup.add(makeCircleLine(EARTH_HELIO_R, 0x4db5f5, 0.72, 180));
    scene.add(planetOrbitsGroup, planetsGroup);

    /* 地球->木星岁星视射线（五纬专题） */
    var jupRayLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]),
      new THREE.LineBasicMaterial({ color: 0xe6a85c, transparent: true, opacity: 0.65 })
    );
    scene.add(jupRayLine);

    /* ===== 三大天文参考盘（鎏金黄道面 + 天青赤道面 + 太阳过宫月将光束） ===== */
    var CELESTIAL_R = 46;
    var ringsGroup = new THREE.Group();

    /* 黄道环 + 半透明黄道盘面 */
    var eclGroup = new THREE.Group();
    eclGroup.add(makeCircleLine(CELESTIAL_R, 0xebb950, 0.88, 240));
    eclGroup.add(makeCircleLine(CELESTIAL_R * 0.90, 0xebb950, 0.28, 180));
    var eclDisc = new THREE.Mesh(
      new THREE.RingGeometry(EARTH_R * 1.4, CELESTIAL_R, 128),
      new THREE.MeshBasicMaterial({ color: 0xe8b950, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false })
    );
    eclDisc.rotation.x = Math.PI / 2;
    eclGroup.add(eclDisc);
    ASTRO.YUEJIANG.forEach(function (yj) {
      var p1 = eclToVec3(yj.start, 0, CELESTIAL_R * 0.90), p2 = eclToVec3(yj.start, 0, CELESTIAL_R * 1.04);
      eclGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p1, p2]), new THREE.LineBasicMaterial({ color: 0xebb950, transparent: true, opacity: 0.55 })));
    });
    /* 当前月将高亮扇区弧 */
    var activeSectorMesh = new THREE.Mesh(
      new THREE.RingGeometry(CELESTIAL_R * 0.90, CELESTIAL_R * 1.02, 24, 1, 0, 30 * DEG),
      new THREE.MeshBasicMaterial({ color: 0xffd562, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
    );
    activeSectorMesh.rotation.x = -Math.PI / 2;
    eclGroup.add(activeSectorMesh);
    ringsGroup.add(eclGroup);

    /* 天赤道环 + 半透明天赤道盘面（斜交 23°26′！） */
    var eqGroup = new THREE.Group();
    var eqRing = makeCircleLine(CELESTIAL_R * 0.98, 0x42d2f5, 0.82, 240);
    eqRing.rotation.x = -23.439 * DEG;
    var eqDisc = new THREE.Mesh(
      new THREE.RingGeometry(EARTH_R * 1.4, CELESTIAL_R * 0.98, 128),
      new THREE.MeshBasicMaterial({ color: 0x42d2f5, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false })
    );
    eqDisc.rotation.x = Math.PI / 2 - 23.439 * DEG;
    eqGroup.add(eqRing, eqDisc);
    ringsGroup.add(eqGroup);

    /* 春分-秋分交线 + 23°26′ 黄赤交角醒目弧线扇面 */
    var eqxLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([eclToVec3(0, 0, CELESTIAL_R), eclToVec3(180, 0, CELESTIAL_R)]),
      new THREE.LineBasicMaterial({ color: 0x8ef0ff, transparent: true, opacity: 0.5 })
    );
    var obArcR = 9.2;
    var obArcPts = [];
    for (var oa = 0; oa <= 24; oa++) {
      var ang = (oa / 24) * 23.439 * DEG;
      obArcPts.push(new THREE.Vector3(0, obArcR * Math.sin(ang), obArcR * Math.cos(ang)));
    }
    var obArcLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(obArcPts),
      new THREE.LineBasicMaterial({ color: 0xffd86b, transparent: true, opacity: 0.95 })
    );
    var obWedgeShape = new THREE.Shape();
    obWedgeShape.moveTo(0, 0);
    for (var ow = 0; ow <= 24; ow++) {
      var angw = (ow / 24) * 23.439 * DEG;
      obWedgeShape.lineTo(obArcR * Math.cos(angw), obArcR * Math.sin(angw));
    }
    obWedgeShape.closePath();
    var obWedge = new THREE.Mesh(
      new THREE.ShapeGeometry(obWedgeShape),
      new THREE.MeshBasicMaterial({ color: 0xffd562, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
    );
    obWedge.rotation.y = -Math.PI / 2;
    eqGroup.add(eqxLine, obArcLine, obWedge);

    /* 太阳过宫金色视射线 */
    var sunRayLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]),
      new THREE.LineBasicMaterial({ color: 0xffda66, transparent: true, opacity: 0.96 })
    );
    var sunRayDot = new THREE.Mesh(new THREE.SphereGeometry(0.88, 18, 14), new THREE.MeshBasicMaterial({ color: 0xffe074 }));
    var sunRayHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    sunRayHalo.scale.set(5.4, 5.4, 1);
    ringsGroup.add(sunRayLine, sunRayDot, sunRayHalo);
    scene.add(ringsGroup);

    /* ===== 二十八星宿（支持按四象单独高亮过滤，告别杂乱） + 北斗七星 ===== */
    var MANSION_R = 58;
    var mansionsGroup = new THREE.Group();
    var quadGroups = { east: new THREE.Group(), north: new THREE.Group(), west: new THREE.Group(), south: new THREE.Group() };
    Object.keys(quadGroups).forEach(function (q) { mansionsGroup.add(quadGroups[q]); });

    var mansionHighlight = new THREE.Mesh(
      new THREE.SphereGeometry(1.7, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xffd56b, wireframe: true, transparent: true, opacity: 0.92 })
    );
    mansionHighlight.visible = false;
    mansionsGroup.add(mansionHighlight);

    var mansionCenters = {};
    var starGlow = makeGlowTexture([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(210,240,255,0.78)'], [1, 'rgba(120,180,255,0)']]);

    DATA.MANSIONS.forEach(function (m) {
      var qColor = DATA.QUADRANTS[m.quad].color;
      var qHex = parseInt(qColor.slice(1), 16);
      var pts3 = m.stars.map(function (st) {
        var ec = ASTRO.eqToEcl(st[0], st[1], 23.439);
        return eclToVec3(ec.lon, ec.lat, MANSION_R);
      });
      mansionCenters[m.id] = pts3[0];
      pts3.forEach(function (p, idx) {
        var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: starGlow, color: idx === 0 ? qHex : 0xddeeff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        var sz = idx === 0 ? 2.9 : 1.7;
        sp.scale.set(sz, sz, 1);
        sp.position.copy(p);
        quadGroups[m.quad].add(sp);
      });
      m.lines.forEach(function (pair) {
        var a = pts3[pair[0]], b = pts3[pair[1]];
        if (!a || !b) return;
        quadGroups[m.quad].add(new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([a, b]),
          new THREE.LineBasicMaterial({ color: qHex, transparent: true, opacity: 0.72 })
        ));
      });
    });

    /* 北斗七星（北天极亮金大勺） */
    var dipperGroup = new THREE.Group();
    var dipPts = DATA.BIG_DIPPER.map(function (st) {
      var ec = ASTRO.eqToEcl(st.ra, st.dec, 23.439);
      return eclToVec3(ec.lon, ec.lat, MANSION_R * 0.95);
    });
    dipPts.forEach(function (p) {
      var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: starGlow, color: 0xffebb0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      sp.scale.set(3.4, 3.4, 1);
      sp.position.copy(p);
      dipperGroup.add(sp);
    });
    var dipLinePts = [dipPts[0], dipPts[1], dipPts[2], dipPts[3], dipPts[0], dipPts[3], dipPts[4], dipPts[5], dipPts[6]];
    dipperGroup.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(dipLinePts),
      new THREE.LineBasicMaterial({ color: 0xffe494, transparent: true, opacity: 0.92 })
    ));
    mansionsGroup.add(dipperGroup);
    scene.add(mansionsGroup);

    /* ===== Retina 屏幕空间可点击高清标签池（单焦点防重叠 + 点即飞镜出速懂卡） ===== */
    var onPinSelect = opts.onPinSelect || function () {};
    var pinNodes = [];
    function clearPins() { labelLayer.innerHTML = ''; pinNodes = []; }
    function addPin(worldPos, text, cls, priority, info) {
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'gl-pin ' + (cls || '') + (info ? ' clickable' : '');
      el.textContent = text;
      var node = { el: el, pos: worldPos.clone(), p: priority || 1, info: info || null };
      if (info) {
        el.addEventListener('click', function (ev) {
          ev.stopPropagation();
          flyToPoint(info.focusPos || node.pos, info.dist || 18);
          onPinSelect(info);
        });
      }
      labelLayer.appendChild(el);
      pinNodes.push(node);
    }
    function flyToPoint(pt, dist, yawOffset, pitchVal) {
      camState.ttarget.copy(pt);
      if (typeof dist === 'number') camState.tdist = Math.max(5.5, Math.min(155, dist));
      if (typeof yawOffset === 'number') camState.tyaw = yawOffset;
      if (typeof pitchVal === 'number') camState.tpitch = pitchVal;
    }
    function projectPins() {
      var w = renderer.domElement.clientWidth || W;
      var h = renderer.domElement.clientHeight || H;
      var placed = [];
      pinNodes.sort(function (a, b) { return b.p - a.p; });
      for (var i = 0; i < pinNodes.length; i++) {
        var item = pinNodes[i];
        var v = item.pos.clone().project(camera);
        if (v.z > 1 || v.z < -1 || v.x < -0.96 || v.x > 0.96 || v.y < -0.92 || v.y > 0.92) {
          item.el.style.display = 'none';
          continue;
        }
        var sx = (v.x * 0.5 + 0.5) * w;
        var sy = (-v.y * 0.5 + 0.5) * h;
        /* 避开左上/右上 HUD 与底部漫游栏区域 */
        if ((sx < 215 && sy < 112) || (sx > w - 102 && sy < 105) || (sy > h - 46)) {
          item.el.style.display = 'none';
          continue;
        }
        var collide = false;
        for (var j = 0; j < placed.length; j++) {
          if (Math.abs(sx - placed[j][0]) < 72 && Math.abs(sy - placed[j][1]) < 24) { collide = true; break; }
        }
        if (collide) {
          item.el.style.display = 'none';
          continue;
        }
        placed.push([sx, sy]);
        item.el.style.display = 'block';
        item.el.style.transform = 'translate(-50%,-50%) translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px)';
      }
    }

    /* ===== 五大单焦点教学专题机位与自动清场 ===== */
    var camState = { yaw: 0.78, pitch: 0.56, dist: 46, tyaw: 0.78, tpitch: 0.56, tdist: 46, target: new THREE.Vector3(), ttarget: new THREE.Vector3() };
    var currentTopic = 'liuren'; // 'liuren' | 'season' | 'moon' | 'stars' | 'solar'
    var starQuadFilter = 'east'; // 默认只点亮青龙七宿，绝不杂乱
    var latestSnap = null;
    var userCity = { name: '绵阳', lon: 104.74, lat: 31.46 };
    var extraLayers = { ecliptic: true, equator: false, mansions: false, ray: true, planets: false, tide: false };

    function frameLiurenCamera(sunLonDeg) {
      /* 自动转向正对当前太阳与当令月将扇区，绝不跑出画面外！ */
      camState.ttarget.set(0, 0, 0);
      camState.tyaw = (sunLonDeg - 62) * DEG;
      camState.tpitch = 0.56;
      camState.tdist = 50;
    }

    function setTopic(topic, snap) {
      currentTopic = topic;
      mansionHighlight.visible = false;
      var s = snap || latestSnap;
      if (topic === 'liuren') {
        extraLayers = { ecliptic: true, equator: false, mansions: false, ray: true, planets: false, tide: false };
        if (s) frameLiurenCamera(s.sun.lon);
        else { camState.ttarget.set(0, 0, 0); camState.tyaw = 3.5; camState.tpitch = 0.56; camState.tdist = 50; }
      } else if (topic === 'season') {
        extraLayers = { ecliptic: true, equator: true, mansions: false, ray: true, planets: false, tide: false };
        camState.ttarget.set(0, 0, 0);
        camState.tyaw = 0.72; camState.tpitch = 0.25; camState.tdist = 18.5;
      } else if (topic === 'moon') {
        extraLayers = { ecliptic: false, equator: false, mansions: false, ray: false, planets: false, tide: true };
        camState.ttarget.set(0, 0, 0);
        camState.tyaw = s ? (s.sun.lon - 35) * DEG : 0.62;
        camState.tpitch = 0.44; camState.tdist = 21.0;
      } else if (topic === 'stars') {
        extraLayers = { ecliptic: true, equator: false, mansions: true, ray: true, planets: false, tide: false };
        camState.ttarget.set(0, 0, 0);
        var qYaw = { east: (235 - 90) * DEG, north: (315 - 90) * DEG, west: (50 - 90) * DEG, south: (135 - 90) * DEG, all: 1.05 };
        camState.tyaw = qYaw[starQuadFilter] !== undefined ? qYaw[starQuadFilter] : 1.05;
        camState.tpitch = 0.24; camState.tdist = 76;
      } else if (topic === 'solar') {
        extraLayers = { ecliptic: true, equator: false, mansions: false, ray: false, planets: true, tide: false };
        camState.ttarget.set(0, 0, 0);
        camState.tyaw = 0.62; camState.tpitch = 0.62; camState.tdist = 74;
      }
      if (s) applySnapshot(s, userCity);
    }

    function setStarQuadFilter(q) {
      starQuadFilter = q || 'all';
      Object.keys(quadGroups).forEach(function (k) {
        quadGroups[k].visible = (starQuadFilter === 'all' || starQuadFilter === k);
      });
      if (currentTopic === 'stars') {
        var qYaw = { east: (235 - 90) * DEG, north: (315 - 90) * DEG, west: (50 - 90) * DEG, south: (135 - 90) * DEG, all: 1.05 };
        camState.ttarget.set(0, 0, 0);
        camState.tyaw = qYaw[starQuadFilter] !== undefined ? qYaw[starQuadFilter] : 1.05;
        camState.tpitch = 0.24;
        camState.tdist = starQuadFilter === 'all' ? 92 : 76;
      }
      if (latestSnap) rebuildPins(latestSnap);
    }

    function focusMansion(mansionId) {
      var p = mansionCenters[mansionId];
      if (!p) return;
      currentTopic = 'stars';
      extraLayers.mansions = true;
      var mObj = DATA.MANSIONS.filter(function (x) { return x.id === mansionId; })[0];
      if (mObj) setStarQuadFilter(mObj.quad);
      mansionHighlight.position.copy(p);
      mansionHighlight.visible = true;
      var dir = p.clone().normalize();
      camState.ttarget.set(0, 0, 0);
      camState.tyaw = Math.atan2(-dir.x, -dir.z);
      camState.tpitch = Math.max(-0.85, Math.min(1.05, Math.asin(-dir.y) + 0.14));
      camState.tdist = 46;
      if (latestSnap) applySnapshot(latestSnap, userCity);
    }

    function rebuildPins(snap, sunDir) {
      clearPins();
      var sun = snap.sun, moon = snap.moon;
      var yj = snap.terms.yuejiang;
      sunDir = sunDir || sunGroup.position.clone().sub(earthSystem.position).normalize();

      if (currentTopic === 'liuren') {
        addPin(sunGroup.position.clone().add(new THREE.Vector3(0, 2.8, 0)), '太阳（' + sun.lon.toFixed(0) + '°）', 'pin-sun', 11, {
          title: '太阳视黄经 ' + sun.lon.toFixed(1) + '°',
          body: '从地球仰望，太阳每年沿黄金大圆（黄道）走满 360°，每过一个「中气」（约 30°）就跨入下一个黄道宫位。',
          yixue: '大六壬把太阳所在的黄道宫位称为「月将」，代表此刻宇宙中太阳阳气的主导方位。',
          focusPos: sunGroup.position.clone(), dist: 20
        });
        var yjPos = eclToVec3(yj.start + 15, 1.5, CELESTIAL_R * 1.02);
        addPin(yjPos, '当令月将：' + yj.name + '（' + yj.zhi + '）', 'pin-gold-hi', 13, {
          title: '当令月将：' + yj.name + '（' + yj.zhi + '宫 · ' + yj.ci + '）',
          body: '太阳金色射线正指着这片发光的 30° 扇区，过「' + yj.zhong + '」中气后正式换将。',
          yixue: '起大六壬天地盘时，把天盘的「' + yj.zhi + '」直接加临到地盘的占时「' + snap.tst.shichenZhi + '」位上，其余十一宫顺排即成！',
          focusPos: yjPos, dist: 32
        });
        ASTRO.YUEJIANG.forEach(function (item) {
          if (item.zhi === yj.zhi) return;
          var ip = eclToVec3(item.start + 15, -1.2, CELESTIAL_R * 1.02);
          addPin(ip, item.zhi + '·' + item.name, 'pin-gold', 4, {
            title: item.name + '（' + item.zhi + '宫 · ' + item.ci + '）',
            body: '太阳于「' + item.zhong + '」中气后进入此宫，古配星宿「' + item.xiu + '」。',
            yixue: '大六壬十二月将之一，太阳行至此 30° 区间时以此宫为当令月将。',
            focusPos: ip, dist: 34
          });
        });
        addPin(earthSystem.position.clone().add(new THREE.Vector3(0, EARTH_R * 1.65, 0)), '地球（' + userCity.name + ' ' + snap.tst.shichenZhi + '时）', 'pin-cyan', 10, {
          title: '地球自转与「' + userCity.name + ' ' + snap.tst.shichenZhi + '时」',
          body: '地球每天自西向东自转一圈，表面金色光钉即' + userCity.name + '位置，此刻地方真太阳时 ' + snap.tst.str + '。',
          yixue: '大六壬、八字定十二时辰均以当地「真太阳时」为准，太阳东升为卯、正南为午、西落为酉、正北背阳为子。',
          focusPos: new THREE.Vector3(0, 0, 0), dist: 12
        });
        /* 地球脚下地盘四正方位（子午卯酉） */
        var cardinals = [
          { a: 90,  t: '地盘·午(南)', d: '太阳当顶正南之位（11–13点）' },
          { a: 270, t: '地盘·子(北)', d: '背对太阳子夜正北之位（23–1点）' },
          { a: 0,   t: '地盘·卯(东)', d: '日出正东之位（5–7点）' },
          { a: 180, t: '地盘·酉(西)', d: '日落正西之位（17–19点）' }
        ];
        cardinals.forEach(function (cd) {
          var cp = eclToVec3(cd.a, 0, DIPAN_R * 1.06);
          addPin(cp, cd.t, 'pin-jade', 6, {
            title: cd.t,
            body: '地球脚下青环代表固定不动的「地盘十二方位」，' + cd.d + '。',
            yixue: '地盘永远不动，天盘随「月将加占时」转动，天地二盘叠加就构成大六壬宇宙模型。',
            focusPos: new THREE.Vector3(0, 0, 0), dist: 15
          });
        });
      } else if (currentTopic === 'season') {
        var subW = subSolarGroup.position.clone().multiplyScalar(earthSystem.scale.x);
        addPin(subW.clone().multiplyScalar(1.18), '太阳直射点（赤纬 ' + (sun.dec >= 0 ? '+' : '') + sun.dec.toFixed(1) + '°）', 'pin-red', 13, {
          title: '太阳直射点（当前赤纬 ' + (sun.dec >= 0 ? '+' : '') + sun.dec.toFixed(1) + '°）',
          body: '太阳光线与地表垂直 90° 的落点。一年中在北回归线（+23.4°）与南回归线（-23.4°）之间往返。',
          yixue: '夏至直射北回归线（阳气极盛、一阴初生），冬至直射南回归线（阴气极盛、一阳复生），正是易学「阴阳消长」的物理根源。',
          focusPos: subW, dist: 10
        });
        addPin(new THREE.Vector3(0, 3.6, 10.6), '黄赤交角 23°26′', 'pin-gold-hi', 12, {
          title: '黄赤交角 23°26′（四季成因）',
          body: '地球自转轴歪斜 23°26′，使赤道面（青盘）与公转黄道面（金盘）形成这个黄金夹角。',
          yixue: '没有这 23°26′ 倾角就没有春夏秋冬、没有二十四节气，更不会有五行四季旺相休囚死！',
          focusPos: new THREE.Vector3(0, 1.2, 4.5), dist: 15
        });
        addPin(new THREE.Vector3(0, EARTH_R * 1.85, -EARTH_R * 0.78), '北极（23°26′地轴）', 'pin-cyan', 10, {
          title: '地轴北极（指向北极星）',
          body: '地球在公转轨道上无论走到哪里，自转轴始终固执指向北天极（勾陈一），绝不乱晃。',
          yixue: '古称「北辰居其所而众星拱之」，因此夏至北极向阳出现极昼，冬至北极背阳出现极夜。',
          focusPos: new THREE.Vector3(0, 2.5, -1), dist: 13
        });
        addPin(eclToVec3(0, 0, CELESTIAL_R * 0.35), '春分点（黄赤交点）', 'pin-gold', 8, {
          title: '春分点（太阳黄经 0°）',
          body: '黄道与天赤道的升交点，这天太阳直射赤道，全球昼夜等长。',
          yixue: '春分后进入白羊/戌宫，大六壬月将换为「河魁（戌）」。',
          focusPos: eclToVec3(0, 0, CELESTIAL_R * 0.25), dist: 20
        });
        addPin(eclToVec3(90, 0, CELESTIAL_R * 0.35), '夏至（直射北回归线）', 'pin-gold', 8, {
          title: '夏至点（太阳黄经 90°）',
          body: '太阳行至黄道最北端，直射北纬 23°26′，北半球白昼最长。',
          yixue: '夏至一阴生，大六壬月将换为「小吉（未）」。',
          focusPos: eclToVec3(90, 0, CELESTIAL_R * 0.25), dist: 20
        });
        addPin(eclToVec3(270, 0, CELESTIAL_R * 0.35), '冬至（直射南回归线）', 'pin-gold', 8, {
          title: '冬至点（太阳黄经 270°）',
          body: '太阳行至黄道最南端，直射南纬 23°26′，北半球黑夜最长。',
          yixue: '冬至一阳复生（地雷复卦），大六壬月将换为「大吉（丑）」。',
          focusPos: eclToVec3(270, 0, CELESTIAL_R * 0.25), dist: 20
        });
        addPin(sunGroup.position.clone().add(new THREE.Vector3(0, 2.5, 0)), '太阳 · ' + snap.terms.current.name, 'pin-sun', 9, {
          title: '当前节气：' + snap.terms.current.name + '（' + snap.terms.yuejianLabel + '）',
          body: '太阳每走 15° 黄经就是一个节气，一年 24 节气（12节+12气）。',
          yixue: '八字以「十二节」（立春/惊蛰/清明…）定月令换柱，大六壬以「十二中气」（雨水/春分/谷雨…）换月将！',
          focusPos: sunGroup.position.clone(), dist: 16
        });
      } else if (currentTopic === 'moon') {
        addPin(moonMesh.position.clone().add(new THREE.Vector3(0, 1.35, 0)), '太阴·月（' + moon.phaseName.split('（')[0] + ' ' + Math.round(moon.illum * 100) + '%）', 'pin-moon', 13, {
          title: '太阴月球 · ' + moon.phaseName,
          body: '月球不发光，只反射太阳光。此刻受照面 ' + Math.round(moon.illum * 100) + '%，地月距离 ' + (moon.distKm / 10000).toFixed(2) + ' 万公里。',
          yixue: '《周易参同契》以月相盈亏配八卦纳甲（初三震、初八兑、十五乾、十六巽、廿三艮、晦日坤），亦是农历初一朔、十五望的根本。',
          focusPos: moonMesh.position.clone(), dist: 7.5
        });
        addPin(nodeAscDot.position.clone().add(new THREE.Vector3(0, 0.9, 0)), '罗睺（白道升交点）', 'pin-red', 10, {
          title: '罗睺（黄白升交点）',
          body: '月球白道面与黄道面斜交 5.14°，月球由南向北穿过黄道的交点即古称「罗睺」。',
          yixue: '七政四余四余星之一！只有朔望发生在罗睺或计都附近，日月地三点一线，才会发生日食或月食。',
          focusPos: nodeAscDot.position.clone(), dist: 12
        });
        addPin(nodeDescDot.position.clone().add(new THREE.Vector3(0, 0.9, 0)), '计都（白道降交点）', 'pin-cyan', 10, {
          title: '计都（黄白降交点）',
          body: '月球由北向南穿过黄道的交点即古称「计都」，与罗睺永远相差 180°，约 18.6 年逆行黄道一周。',
          yixue: '古称「蚀神」，看懂罗睺计都就彻底明白为何并非每个初一、十五都会发生日月食。',
          focusPos: nodeDescDot.position.clone(), dist: 12
        });
        addPin(new THREE.Vector3(0, EARTH_R * 1.55, 0), '地球（潮汐指数 ' + moon.tideIndex + '）', 'pin-cyan', 9, {
          title: '地球海洋引潮力（' + moon.tideLabel + '）',
          body: '月球引力把地球向月与背月两侧海水拉成椭球隆起；朔望时太阳与月球引力叠加形成「大潮」。',
          yixue: '潮汐与人体气血盈亏同频，中医《黄帝内经》讲「月始生则血气始精，月郭满则血气实」，正源于此。',
          focusPos: new THREE.Vector3(0, 0, 0), dist: 11
        });
        var beamTip = sunDir.clone().multiplyScalar(11.5);
        addPin(beamTip, '太阳光来向 →', 'pin-sun', 11, {
          title: '太阳平行光来向',
          body: '太阳远在 1.5 亿公里外，平行光线从这一侧照亮地球与月球的向阳半面，背光一侧则拖出暗影本影锥。',
          yixue: '满月恰好钻入地球暗影锥内便是「月食」，新月挡在日地之间便是「日食」。',
          focusPos: new THREE.Vector3(0, 0, 0), dist: 20
        });
      } else if (currentTopic === 'stars') {
        addPin(dipPts[4].clone().add(new THREE.Vector3(0, 3.2, 0)), '北斗七星（' + snap.terms.yuejianZhi + '建）', 'pin-gold-hi', 13, {
          title: '北斗七星（天枢→摇光 · ' + snap.terms.yuejianLabel + '）',
          body: '北天极最耀眼的亮金大勺。随地球公转，每天黄昏斗柄（玉衡-开阳-摇光）指向随月份旋转一宫。',
          yixue: '《鹖冠子》云「斗柄东指，天下皆春；南指皆夏；西指皆秋；北指皆冬」，正是干支历「正月建寅、二月建卯…」十二月建之本！',
          focusPos: dipPts[3].clone(), dist: 40
        });
        DATA.MANSIONS.forEach(function (m) {
          if (starQuadFilter !== 'all' && m.quad !== starQuadFilter) return;
          var p = mansionCenters[m.id];
          if (!p) return;
          addPin(p.clone().multiplyScalar(1.03), m.name + '宿(' + m.zhi + ')', 'pin-q-' + m.quad, 7, {
            title: m.name + '宿 · ' + m.full + '（' + m.zhi + '宫 · ' + m.ci + '）',
            body: '距星：' + m.star + '，宿度 ' + m.du + '°。' + m.meaning,
            yixue: m.yixue,
            focusPos: p.clone(), dist: 42
          });
        });
      } else if (currentTopic === 'solar') {
        addPin(new THREE.Vector3(0, 3.4, 0), '太阳（太阳系主星）', 'pin-sun', 12, {
          title: '太阳（占太阳系 99.86% 质量）',
          body: '九大天体全部绕太阳在近乎同一平面（黄道面）内逆时针公转。',
          yixue: '易学称「太阳君火」，是全宇宙光热、节气、阴阳消长的绝对总开关。',
          focusPos: new THREE.Vector3(0, 0, 0), dist: 26
        });
        addPin(earthSystem.position.clone().add(new THREE.Vector3(0, 3.2, 0)), '地球（1年/周）', 'pin-cyan', 11, {
          title: '地球（公转 365.2422 天/周）',
          body: '位于金星与火星之间，每年绕太阳走 1 整圈。内道速度比外行星快，超车时便造成外行星「逆行」。',
          yixue: '人类站在地球这个移动观星台上，所以看到的太阳绕天一周即「黄道」，看到的木星停顿倒走即「行星逆行」。',
          focusPos: earthSystem.position.clone(), dist: 18
        });
        var pLore = {
          mercury: ['水星（古称辰星）', '公转最快（88 天/周），紧随太阳左右不超过 28°。', '五行属水，古占主智慧、文书与雨泽。'],
          venus:   ['金星（古称太白/启明/长庚）', '夜空最亮行星（225 天/周），晨见东方称启明、昏见西方称长庚。', '五行属金，兵家占候极重太白昼见与顺逆。'],
          mars:    ['火星（古称荧惑）', '公转 1.88 年，因地球频繁超车而呈现显著「荧惑守心」逆行留守。', '五行属火，荧惑守心（心宿二）为古代天文第一异象。'],
          jupiter: ['木星（古称岁星）', '太阳系最大行星，公转 11.86 年约 12 年一周，每年刚好行进黄道十二次之一宫！', '这正是十二地支纪年（子丑寅卯…）与「太岁」概念的直接天文学起源！'],
          saturn:  ['土星（古称镇星/填星）', '携壮丽冰晶光环，公转 29.46 年，恰好每年镇守二十八星宿之一宿！', '五行属土，与木星每 20 年一次「土木合相」即三元九运「二十年一运」周期来源！']
        };
        snap.planets.forEach(function (pl) {
          var nd = planetNodes[pl.id];
          if (!nd) return;
          var extra = pl.id === 'jupiter' ? '（12年/周·' + snap.jupCi.zhi + '宫）' : (pl.retrograde ? ' [逆行]' : '');
          var info = pLore[pl.id];
          addPin(nd.group.position.clone().add(new THREE.Vector3(0, nd.cfg.r + 1.3, 0)), pl.cn + '·' + pl.name + extra, pl.id === 'jupiter' ? 'pin-gold-hi' : 'pin-moon', pl.id === 'jupiter' ? 12 : 8, {
            title: info[0] + (pl.retrograde ? '（当前正处视觉逆行！）' : ''),
            body: info[1] + ' 此刻地心视黄经 ' + pl.geoLon.toFixed(1) + '°。',
            yixue: info[2],
            focusPos: nd.group.position.clone(), dist: pl.id === 'saturn' ? 12 : 14
          });
        });
      }
    }

    function applySnapshot(snap, city) {
      latestSnap = snap;
      if (city) userCity = city;
      var sun = snap.sun, moon = snap.moon;
      var isHelio = currentTopic === 'solar';

      /* 地球自转 & 城市钉定位（GMST=0° 时本初子午线朝向春分点 +X，昼夜与真太阳时严格同步） */
      earthMesh.rotation.y = snap.gmst * DEG;
      cloudMesh.rotation.y = earthMesh.rotation.y + 0.06;
      cityPin.position.copy(geoToLocal(userCity.lat, userCity.lon, EARTH_R * 1.02));

      /* 专题元素精细显隐（彻底消除杂乱！） */
      earthGuides.visible = (currentTopic === 'season' || currentTopic === 'liuren');
      subSolarGroup.visible = (currentTopic === 'season');
      dipanGroup.visible = (currentTopic === 'liuren');
      eclDisc.visible = (currentTopic === 'season');
      eqDisc.visible = (currentTopic === 'season');
      eclGroup.visible = !!extraLayers.ecliptic;
      eqGroup.visible = !!extraLayers.equator;
      mansionsGroup.visible = !!extraLayers.mansions;
      sunRayLine.visible = !!extraLayers.ray;
      sunRayDot.visible = !!extraLayers.ray;
      sunRayHalo.visible = !!extraLayers.ray;
      planetsGroup.visible = !!extraLayers.planets;
      planetOrbitsGroup.visible = isHelio;
      jupRayLine.visible = isHelio;
      moonOrbitGroup.visible = (currentTopic === 'moon' || currentTopic === 'liuren');
      whiteDisc.visible = (currentTopic === 'moon');
      nodeAscDot.visible = (currentTopic === 'moon');
      nodeDescDot.visible = (currentTopic === 'moon');
      tideShell.visible = !!extraLayers.tide;
      umbraGroup.visible = (currentTopic === 'moon');
      sunBeamGroup.visible = (currentTopic === 'moon');
      obArcLine.visible = (currentTopic === 'season');
      obWedge.visible = (currentTopic === 'season');

      if (isHelio) {
        sunGroup.position.set(0, 0, 0);
        sunMesh.scale.setScalar(1.25);
        var ePos = eclToVec3(sun.earthHelioLon, 0, EARTH_HELIO_R);
        earthSystem.position.copy(ePos);
        earthSystem.scale.setScalar(0.55);
        moonOrbitGroup.position.copy(ePos);
        ringsGroup.position.set(0, 0, 0);
        snap.planets.forEach(function (pl) {
          var nd = planetNodes[pl.id];
          if (!nd) return;
          var lat = Math.atan2(pl.helio.z, Math.hypot(pl.helio.x, pl.helio.y)) * RAD;
          nd.group.position.copy(eclToVec3(pl.helio.helioLon, lat, nd.cfg.orbit));
        });
        /* 地球 -> 木星连线 */
        var jp = planetNodes.jupiter.group.position;
        var jArr = jupRayLine.geometry.attributes.position;
        jArr.setXYZ(0, ePos.x, ePos.y, ePos.z);
        jArr.setXYZ(1, jp.x, jp.y, jp.z);
        jArr.needsUpdate = true;
      } else {
        earthSystem.position.set(0, 0, 0);
        earthSystem.scale.setScalar(currentTopic === 'season' ? 1.25 : 1.0);
        moonOrbitGroup.position.set(0, 0, 0);
        ringsGroup.position.set(0, 0, 0);
        sunMesh.scale.setScalar(currentTopic === 'season' ? 0.72 : 0.92);
        var sR = currentTopic === 'season' ? 18 : 24;
        sunGroup.position.copy(eclToVec3(sun.lon, 0, sR));
      }

      /* 更新太阳直射点红金光斑（地球表面正对太阳点） */
      var sunDir = sunGroup.position.clone().sub(earthSystem.position).normalize();
      subSolarGroup.position.copy(sunDir.clone().multiplyScalar(EARTH_R * 1.03));
      subSolarGroup.lookAt(sunDir.clone().multiplyScalar(EARTH_R * 3));

      /* 地球本影锥指向背离太阳方向；太阳平行光束朝向太阳方向 */
      umbraGroup.lookAt(sunDir.clone().multiplyScalar(-20));
      sunBeamGroup.lookAt(sunDir.clone().multiplyScalar(20));

      /* 月球与 5.14° 白道盘 */
      var mVec = eclToVec3(moon.lon, moon.lat, MOON_ORBIT_R);
      moonMesh.position.copy(mVec);
      var qN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), moon.nodeAsc * DEG);
      var qT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 5.145 * DEG);
      whitePlaneGroup.quaternion.copy(qN).multiply(qT);
      nodeAscDot.position.copy(eclToVec3(moon.nodeAsc, 0, MOON_ORBIT_R));
      nodeDescDot.position.copy(eclToVec3(moon.nodeDesc, 0, MOON_ORBIT_R));

      /* 更新真实光照方向与地球 Shader */
      sunLight.position.copy(sunGroup.position);
      earthMat.uniforms.uSunDir.value.copy(sunDir);
      atmosMesh.material.uniforms.uSunDir.value.copy(sunDir);

      /* 引潮力壳朝向月球拉长 */
      tideShell.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), mVec.clone().normalize());
      var st = 1.08 + (moon.tideIndex / 100) * 0.30;
      tideShell.scale.set(st, 0.93, 0.93);

      /* 太阳过宫金射线 + 当前月将高亮扇区 */
      var rayEnd = eclToVec3(sun.lon, 0, CELESTIAL_R);
      var rArr = sunRayLine.geometry.attributes.position;
      rArr.setXYZ(0, 0, 0, 0);
      rArr.setXYZ(1, rayEnd.x, rayEnd.y, rayEnd.z);
      rArr.needsUpdate = true;
      sunRayDot.position.copy(rayEnd);
      sunRayHalo.position.copy(rayEnd);
      activeSectorMesh.rotation.z = snap.terms.yuejiang.start * DEG;

      rebuildPins(snap, sunDir);
    }

    /* ===== 全方位触控/鼠标 360° 轨道旋转 + 右键/双指平移(Pan) + 超广缩放 ===== */
    var domEl = renderer.domElement;
    var ptrs = {}, prevPinch = 0, prevMid = null, panMode = false;
    domEl.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    function panByPixels(dx, dy) {
      var scale = camState.dist * 0.0016;
      var right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0);
      var up = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);
      camState.ttarget.addScaledVector(right, -dx * scale);
      camState.ttarget.addScaledVector(up, dy * scale);
      if (camState.ttarget.length() > 70) camState.ttarget.setLength(70);
    }
    domEl.addEventListener('pointerdown', function (e) {
      domEl.setPointerCapture && domEl.setPointerCapture(e.pointerId);
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      panMode = (e.button === 2 || e.button === 1 || e.shiftKey);
      prevPinch = 0; prevMid = null;
    });
    domEl.addEventListener('pointermove', function (e) {
      if (!ptrs[e.pointerId]) return;
      var ks = Object.keys(ptrs);
      if (ks.length === 1) {
        var dx = e.clientX - ptrs[e.pointerId].x;
        var dy = e.clientY - ptrs[e.pointerId].y;
        if (panMode) {
          panByPixels(dx, dy);
        } else {
          camState.tyaw -= dx * 0.007;
          camState.tpitch = Math.max(-1.45, Math.min(1.45, camState.tpitch + dy * 0.0065));
        }
        ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      } else if (ks.length >= 2) {
        ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
        var p0 = ptrs[ks[0]], p1 = ptrs[ks[1]];
        var d = Math.hypot(p0.x - p1.x, p0.y - p1.y);
        var mx = (p0.x + p1.x) * 0.5, my = (p0.y + p1.y) * 0.5;
        if (prevPinch > 0 && d > 1) camState.tdist = Math.max(5.5, Math.min(155, camState.tdist * (prevPinch / d)));
        if (prevMid) panByPixels(mx - prevMid.x, my - prevMid.y);
        prevPinch = d; prevMid = { x: mx, y: my };
      }
    });
    function endP(e) { delete ptrs[e.pointerId]; prevPinch = 0; prevMid = null; panMode = false; }
    domEl.addEventListener('pointerup', endP);
    domEl.addEventListener('pointercancel', endP);
    domEl.addEventListener('wheel', function (e) {
      e.preventDefault();
      camState.tdist = Math.max(5.5, Math.min(155, camState.tdist * (1 + e.deltaY * 0.001)));
    }, { passive: false });

    function flyToBody(kind) {
      if (kind === 'earth') {
        flyToPoint(earthSystem.position.clone(), currentTopic === 'solar' ? 14 : 10.5);
      } else if (kind === 'sun') {
        flyToPoint(sunGroup.position.clone(), 14);
      } else if (kind === 'moon') {
        flyToPoint(moonMesh.position.clone(), 7.5);
      } else if (kind === 'dipper') {
        flyToPoint(dipPts[3].clone(), 38);
      } else if (kind === 'jupiter') {
        flyToPoint(planetNodes.jupiter.group.position.clone(), 14);
      } else if (kind === 'saturn') {
        flyToPoint(planetNodes.saturn.group.position.clone(), 12);
      } else if (kind === 'subsolar') {
        var sw = subSolarGroup.position.clone().multiplyScalar(earthSystem.scale.x);
        flyToPoint(sw, 9.5);
      } else if (kind === 'obliquity') {
        flyToPoint(new THREE.Vector3(0, 0.8, 0), 17, 0.88, 0.14);
      } else if (kind === 'umbra') {
        flyToPoint(new THREE.Vector3(0, 0, 0), 19, latestSnap ? (latestSnap.sun.lon + 65) * DEG : 1.2, 0.32);
      } else if (kind === 'liuren_ray') {
        if (latestSnap) frameLiurenCamera(latestSnap.sun.lon);
      } else if (kind === 'top') {
        camState.ttarget.set(0, 0, 0);
        camState.tpitch = 1.38;
        camState.tdist = currentTopic === 'solar' ? 92 : (currentTopic === 'stars' ? 105 : 64);
      } else if (kind === 'reset') {
        setTopic(currentTopic, latestSnap);
      }
    }

    function nudgeCamera(dYaw, dPitch, zoomFac) {
      if (dYaw) camState.tyaw += dYaw;
      if (dPitch) camState.tpitch = Math.max(-1.45, Math.min(1.45, camState.tpitch + dPitch));
      if (zoomFac) camState.tdist = Math.max(5.5, Math.min(155, camState.tdist * zoomFac));
    }

    function resize() {
      var w = container.clientWidth || 360, h = container.clientHeight || 460;
      if (w < 10 || h < 10) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener('resize', resize);

    var rafId = 0;
    function tick() {
      rafId = requestAnimationFrame(tick);
      var dy = camState.tyaw - camState.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      camState.yaw += dy * 0.12;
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
      sunMesh.rotation.y += 0.0015;
      renderer.render(scene, camera);
      projectPins();
    }
    tick();

    setTopic('liuren');

    return {
      applySnapshot: applySnapshot,
      setTopic: setTopic,
      setStarQuadFilter: setStarQuadFilter,
      focusMansion: focusMansion,
      flyToBody: flyToBody,
      frameLiurenCamera: frameLiurenCamera,
      nudgeCamera: nudgeCamera,
      setLayers: function (patch) { Object.assign(extraLayers, patch); if (latestSnap) applySnapshot(latestSnap, userCity); },
      getLayers: function () { return Object.assign({}, extraLayers); },
      zoomBy: function (fac) { camState.tdist = Math.max(5.5, Math.min(155, camState.tdist * fac)); },
      resize: resize,
      destroy: function () { cancelAnimationFrame(rafId); renderer.dispose(); }
    };
  }

  root.TIANWEN_3D = { createEngine: createEngine };
})(window);
