/* 易术堂 · 《绵阳图鉴》交互矢量地图与指图认路逻辑 */
(function () {
  "use strict";

  var GEO = window.MIANYANG_GEO;
  var DATA = window.MIANYANG_DATA;
  var STORE_KEY = "mianyang_map_v1";
  var THEME_KEY = "mianyang_theme_v1";

  var scopeKey = "mianyang_scope_v1";
  var focusScope = "fucheng";
  try {
    focusScope = localStorage.getItem(scopeKey) || "fucheng";
  } catch (e) {}
  if (
    ["fucheng", "all"]
      .concat(
        DATA.LIFE_AREAS.map(function (a) {
          return "area:" + a.id;
        }),
      )
      .concat(
        DATA.DISTRICTS.map(function (d) {
          return "district:" + d.id;
        }),
      )
      .indexOf(focusScope) < 0
  )
    focusScope = "fucheng";
  var state = loadState();
  var mapMode = "urban"; // 'urban' 主城三江图 | 'city' 绵阳全域9区县
  var showFengshui = false;
  var activeCats = {
    spot: true,
    food: false,
    mall: false,
    hub: true,
    hosp: true,
    school: true,
  };
  var selectedType = "urban"; // 'urban' | 'city' | 'landmark'
  var selectedId = "oldtown";
  var zonesTab = "city";
  var placeQuery = "";
  var placeCatFilter = "all";

  /* 缩放和平移状态 */
  var scale = 1,
    panX = 0,
    panY = 0;
  var drag = { active: false, sx: 0, sy: 0, px: 0, py: 0, moved: false };
  var scrollPos = {};

  function $(id) {
    return document.getElementById(id);
  }
  function areaName(id) {
    var a = DATA.LIFE_AREAS.find(function (a) {
      return a.id === id;
    });
    return a ? a.name : "外区参照";
  }
  function scopedPlaces(scope) {
    scope = scope || focusScope;
    return DATA.LANDMARKS.filter(function (l) {
      if (scope === "all") return true;
      if (scope.indexOf("district:") === 0)
        return l.districtId === scope.slice(9);
      return scope === "fucheng"
        ? l.focusFucheng
        : l.focusFucheng && l.localArea === scope.slice(5);
    });
  }
  function scopeBox() {
    var p = scopedPlaces().filter(function (l) {
      return l.located !== false;
    });
    if (!p.length) return GEO.urban.viewBox;
    var xs = p.map(function (l) {
        return l.x;
      }),
      ys = p.map(function (l) {
        return l.y;
      }),
      minX = Math.min.apply(null, xs),
      maxX = Math.max.apply(null, xs),
      minY = Math.min.apply(null, ys),
      maxY = Math.max.apply(null, ys);
    var w = Math.max(340, maxX - minX + 150),
      h = Math.max(260, maxY - minY + 160),
      cx = (maxX + minX) / 2,
      cy = (maxY + minY) / 2;
    return [cx - w / 2, cy - h / 2, w, h].join(" ");
  }
  function renderScopes() {
    var html =
      '<option value="fucheng">整个涪城生活圈（重点）</option><option value="all">绵阳全域 · 全部地点</option>' +
      DATA.DISTRICTS.map(function (d) {
        return (
          '<option value="district:' +
          d.id +
          '">' +
          d.name +
          " · 详细地图</option>"
        );
      }).join("") +
      DATA.LIFE_AREAS.map(function (a) {
        return '<option value="area:' + a.id + '">' + a.name + "</option>";
      }).join("");
    ["map-scope", "place-scope"].forEach(function (id) {
      var el = $(id);
      el.innerHTML = html;
      el.value = focusScope;
    });
    $("scope-bar").hidden = mapMode === "city";
    $("scope-caption").textContent =
      "当前范围 " + scopedPlaces().length + " 处 · 学校、医院按校区/院区核对";
  }
  function setScope(value) {
    mapMode = "urban";
    focusScope = value;
    try {
      localStorage.setItem(scopeKey, value);
    } catch (e) {}
    resetZoom();
    if (value.indexOf("district:") === 0) {
      selectedType = "city";
      selectedId = value.slice(9);
    } else if (value.indexOf("area:") === 0) {
      var first = scopedPlaces()[0];
      selectedType = "landmark";
      selectedId = first.id;
      activeCats[first.cat] = true;
    } else {
      selectedType = "urban";
      selectedId = "oldtown";
    }
    renderMapView();
    renderPlacesView();
  }
  function focusPlace(lm) {
    if (!lm || lm.located === false) return;
    if (window.MIANYANG_DETAIL && window.MIANYANG_DETAIL.locate(lm)) return;
    requestAnimationFrame(function () {
      var vp = $("map-viewport"),
        svg = $("map-canvas").querySelector("svg"),
        b = svg.viewBox.baseVal,
        u = Math.min(vp.clientWidth / b.width, vp.clientHeight / b.height);
      scale = 3.2;
      panX = -(lm.x - b.x - b.width / 2) * u * scale;
      panY = -(lm.y - b.y - b.height / 2) * u * scale;
      updateTransform();
    });
  }
  function localGuideHTML() {
    var anchors = {
      core: [
        "lm_linyuan",
        "lm_renmin",
        "lm_tieniu",
        "lm_hosp_zx",
        "hosp_tumor",
      ],
      west: [
        "lm_train",
        "lm_fcwanda",
        "sch_mianzhong",
        "sch_mnu",
        "hosp_women",
      ],
      garden: ["sch_dongchen", "sch_mzsy", "sch_nssy", "sch_med_s", "lm_yydh"],
      north: ["sch_swust", "place_shengshui", "place_luohan", "bridge_qingyi"],
      south: [
        "sch_nanshan",
        "bridge_nanhe",
        "lm_126",
        "lm_airport",
        "hosp_sanjiang",
        "lm_jkwanda",
      ],
      rural: ["town_wujia", "town_yangjia", "town_fenggu", "hub_yuhuang"],
    };
    return (
      '<div class="local-guide-intro">先记这六组方位，再用学校、医院和桥梁把它们串起来。这里是记忆顺序，不是规划好的出行线路。</div><div class="local-guides">' +
      DATA.LIFE_AREAS.map(function (a, i) {
        return (
          '<article class="zitem"><span class="ic-tag">' +
          (i + 1) +
          " / 6 · " +
          scopedPlaces("area:" + a.id).length +
          " 处</span><h3>" +
          a.name +
          "</h3><p>" +
          a.hint +
          '</p><div class="anchor-list">' +
          anchors[a.id]
            .map(function (id, j) {
              var l = DATA.LANDMARKS.find(function (l) {
                return l.id === id;
              });
              return (
                '<button class="act-btn" type="button" data-locate-lm="' +
                id +
                '">' +
                (j + 1) +
                " " +
                l.name +
                "</button>"
              );
            })
            .join("") +
          "</div></article>"
        );
      }).join("") +
      '</div><h3 class="local-section-title">容易叫混的名字</h3><div class="local-guides">' +
      DATA.QUICK_CONFUSIONS.map(function (c) {
        return (
          '<article class="zitem"><h3>' +
          c.title +
          "</h3><p>" +
          c.text +
          '</p><div class="ic-acts">' +
          c.ids
            .map(function (id) {
              return (
                '<button class="act-btn" type="button" data-locate-lm="' +
                id +
                '">看 ' +
                DATA.LANDMARKS.find(function (l) {
                  return l.id === id;
                }).name +
                "</button>"
              );
            })
            .join("") +
          "</div></article>"
        );
      }).join("") +
      "</div>"
    );
  }

  function districtGuideHTML(id) {
    var d = DATA.DISTRICTS.find(function (d) {
        return d.id === id;
      }),
      g = d.guide;
    function anchor(name) {
      var p = DATA.LANDMARKS.find(function (l) {
        return (
          l.districtId === id &&
          l.located !== false &&
          (l.name === name || l.name.indexOf(name) >= 0)
        );
      });
      return p
        ? '<button class="act-btn" type="button" data-locate-lm="' +
            p.id +
            '">' +
            name +
            "</button>"
        : mapLink(name).replace("高德查位置 / 路线 ↗", name);
    }
    return (
      '<div class="district-guide"><h3>' +
      g.title +
      "</h3><p>" +
      g.intro +
      '</p><button class="act-btn on" data-locate-city="' +
      id +
      '">打开' +
      d.name +
      "详细地图</button>" +
      g.sections
        .map(function (a) {
          return (
            '<section class="district-section"><h4>' +
            a[0] +
            "</h4><p>" +
            a[1] +
            '</p><div class="ic-acts">' +
            a.slice(2).map(anchor).join("") +
            "</div></section>"
          );
        })
        .join("") +
      "<h4>道路与方位线索</h4><ul>" +
      g.roads
        .map(function (x) {
          return "<li>" + x + "</li>";
        })
        .join("") +
      "</ul><h4>容易混淆</h4><ul>" +
      g.confusions
        .map(function (x) {
          return "<li>" + x + "</li>";
        })
        .join("") +
      "</ul></div>"
    );
  }
  function renderDistrictCards() {
    $("zones-grid").classList.add("guide-layout");
    $("zones-grid").innerHTML = DATA.DISTRICTS.map(function (d) {
      var count = DATA.LANDMARKS.filter(function (l) {
        return l.districtId === d.id;
      }).length;
      return (
        '<article class="zitem"><div class="zitem-top"><h3>' +
        d.name +
        '</h3><span class="ic-tag">' +
        count +
        '处名称/地标</span></div><details class="district-details"><summary>' +
        d.guide.title +
        " · 展开详解</summary>" +
        districtGuideHTML(d.id) +
        "</details></article>"
      );
    }).join("");
  }
  function getScrollTop() {
    return (
      window.scrollY ||
      window.pageYOffset ||
      (document.documentElement && document.documentElement.scrollTop) ||
      0
    );
  }
  function applyScroll(y) {
    try {
      window.scrollTo(0, y || 0);
    } catch (e) {}
    if (typeof requestAnimationFrame === "function")
      requestAnimationFrame(function () {
        try {
          window.scrollTo(0, y || 0);
        } catch (e) {}
      });
  }

  function loadState() {
    var def = {
      v: 1,
      known: {},
      placeKnown: {},
    };
    try {
      var raw = localStorage.getItem(STORE_KEY);
      var saved = raw ? JSON.parse(raw) : {};
      if (saved && typeof saved === "object") Object.assign(def, saved);
      if (
        !def.known ||
        typeof def.known !== "object" ||
        Array.isArray(def.known)
      )
        def.known = {};
      var valid = DATA.DISTRICTS.map(function (x) {
        return "city:" + x.id;
      }).concat(
        DATA.URBAN_ZONES.map(function (x) {
          return "urban:" + x.id;
        }),
      );
      Object.keys(def.known).forEach(function (k) {
        if (valid.indexOf(k) < 0) delete def.known[k];
      });
      if (
        !def.placeKnown ||
        typeof def.placeKnown !== "object" ||
        Array.isArray(def.placeKnown)
      )
        def.placeKnown = {};
      Object.keys(def.placeKnown).forEach(function (id) {
        if (
          !DATA.LANDMARKS.some(function (l) {
            return l.id === id;
          })
        )
          delete def.placeKnown[id];
      });
      return def;
    } catch (e) {
      return def;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (e) {}
    notifyParent();
  }

  function notifyParent() {
    var k = Object.keys(state.known || {}).filter(function (x) {
      return state.known[x];
    }).length;
    var parts = [];
    if (k) parts.push("已熟 " + k + "/17 域");
    var pk = Object.keys(state.placeKnown || {}).filter(function (k) {
      return state.placeKnown[k];
    }).length;
    if (pk) parts.push("熟悉地标 " + pk + " 处");
    if (!parts.length) parts.push("已熟 0/17 域");
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          { type: "yst-progress", app: "mianyang", text: parts.join(" · ") },
          "*",
        );
      }
    } catch (e) {}
  }

  var toastTimer = null;
  function showToast(msg) {
    var el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.hidden = true;
    }, 2200);
  }

  function copyName(text) {
    var val = "绵阳 " + text;
    function fallback() {
      var area = document.createElement("textarea");
      area.value = val;
      area.style.cssText = "position:fixed;left:-9999px";
      document.body.appendChild(area);
      area.select();
      var copied = false;
      try {
        copied = document.execCommand("copy");
      } catch (e) {}
      area.remove();
      if (copied) showToast("已复制地名，可粘贴到导航");
      else window.prompt("复制地名到导航", val);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(val)
        .then(function () {
          showToast("已复制「" + val + "」，可粘贴到高德/百度导航");
        })
        .catch(function () {
          fallback();
        });
    } else {
      fallback();
    }
  }

  function applyTheme(t) {
    t = t === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", t);
    var lbl = $("theme-lbl");
    if (lbl) lbl.textContent = t === "dark" ? "素纸版" : "玄青版";
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch (e) {}
  }

  function showView(viewId, push, restoreScroll) {
    var cur = document.querySelector(".view.active");
    if (cur && cur.id && cur.id !== viewId) scrollPos[cur.id] = getScrollTop();
    document.querySelectorAll(".view").forEach(function (el) {
      el.classList.toggle("active", el.id === viewId);
    });
    var tabName = viewId.replace("view-", "");
    document.querySelectorAll(".tab").forEach(function (t) {
      t.classList.toggle("active", t.getAttribute("data-tab") === tabName);
    });
    if (window.MIANYANG_DETAIL)
      requestAnimationFrame(function () {
        window.MIANYANG_DETAIL.resize();
      });
    var keepSelf = !!(cur && cur.id === viewId);
    if (!keepSelf) applyScroll(restoreScroll ? scrollPos[viewId] || 0 : 0);
    if (push) {
      try {
        history.replaceState({ view: viewId }, "");
      } catch (e) {}
    }
  }

  /* ===== 地图变换 ===== */
  var layoutFrame = null;
  function updateTransform() {
    var vp = $("map-viewport"),
      limitX = (vp.clientWidth * (scale - 0.7)) / 2,
      limitY = (vp.clientHeight * (scale - 0.7)) / 2;
    panX = Math.max(-limitX, Math.min(limitX, panX));
    panY = Math.max(-limitY, Math.min(limitY, panY));
    requestMapLayout();
  }
  function zoomTo(next, cx, cy) {
    next = Math.max(1, Math.min(8, next));
    cx = cx || 0;
    cy = cy || 0;
    panX = cx - ((cx - panX) * next) / scale;
    panY = cy - ((cy - panY) * next) / scale;
    scale = next;
    updateTransform();
  }
  function resetZoom() {
    scale = 1;
    panX = panY = 0;
    updateTransform();
  }
  function requestMapLayout() {
    if (layoutFrame !== null) return;
    layoutFrame = requestAnimationFrame(function () {
      layoutFrame = null;
      var canvas = $("map-canvas");
      canvas.style.transform = "none";
      var svg = canvas.querySelector("svg");
      if (svg && svg.viewBox && svg.viewBox.baseVal) {
        var base = (svg.dataset.baseViewbox || svg.getAttribute("viewBox"))
          .split(/\s+/)
          .map(Number);
        svg.dataset.baseViewbox = base.join(" ");
        var u = Math.min(
          canvas.clientWidth / base[2],
          canvas.clientHeight / base[3],
        );
        if (u) {
          var w = base[2] / scale,
            h = base[3] / scale;
          svg.setAttribute(
            "viewBox",
            [
              base[0] + (base[2] - w) / 2 - panX / (u * scale),
              base[1] + (base[3] - h) / 2 - panY / (u * scale),
              w,
              h,
            ].join(" "),
          );
        }
      }
      layoutSVG(canvas, scale);
    });
  }
  function layoutSVG(canvas, zoom) {
    var svg = canvas.querySelector("svg");
    if (!svg) return;
    if (!svg.viewBox || !svg.viewBox.baseVal) return;
    var vb = svg.viewBox.baseVal,
      box = canvas.getBoundingClientRect(),
      unit = Math.min(box.width / vb.width, box.height / vb.height);
    if (!unit) return;
    svg.style.setProperty("--label-size", 12 / unit + "px");
    svg.style.setProperty("--minor-size", 10.5 / unit + "px");
    var taken = [];
    svg.querySelectorAll(".map-lbl").forEach(function (t) {
      var x = +t.getAttribute("x"),
        y = +t.getAttribute("y");
      taken.push({
        x: x - 25 / unit,
        y: y - 12 / unit,
        w: 50 / unit,
        h: 17 / unit,
      });
    });
    svg.querySelectorAll(".lm-dot").forEach(function (g) {
      var pin = g.querySelector(".lm-pin"),
        hit = g.querySelector(".lm-hit"),
        text = g.querySelector(".lm-txt");
      pin.setAttribute(
        "r",
        (g.classList.contains("selected") ? 6 : 4.5) / unit,
      );
      hit.setAttribute("r", 13 / unit);
      var x = +text.dataset.lx,
        y = +text.dataset.ly,
        w = (text.textContent.length * 11) / unit,
        h = 15 / unit,
        positions = [
          [8, -h - 3],
          [-w - 8, -h - 3],
          [8, 5],
          [-w - 8, 5],
          [-w / 2, -h - 12],
          [-w / 2, 12],
        ];
      text.setAttribute("hidden", "");
      if (
        canvas.clientWidth < 600 &&
        zoom < 1.6 &&
        svg.querySelectorAll(".lm-dot").length > 18 &&
        !g.classList.contains("selected")
      )
        return;
      for (var i = 0; i < positions.length; i++) {
        var px = x + positions[i][0] / (i < 4 ? unit : 1),
          py = y + positions[i][1] / (i < 4 ? unit : 1);
        if (i < 4) {
          px = x + (i % 2 === 0 ? 8 / unit : -w - 8 / unit);
          py = y + (i < 2 ? -h - 3 / unit : 5 / unit);
        }
        var candidate = { x: px, y: py, w: w, h: h };
        if (
          !g.classList.contains("selected") &&
          taken.some(function (b) {
            return (
              px < b.x + b.w && px + w > b.x && py < b.y + b.h && py + h > b.y
            );
          })
        )
          continue;
        text.setAttribute("x", px);
        text.setAttribute("y", py + h * 0.8);
        text.setAttribute("text-anchor", "start");
        text.removeAttribute("hidden");
        taken.push(candidate);
        break;
      }
    });
  }

  /* ===== 渲染主城三江图 SVG ===== */
  function buildUrbanSVG(opts) {
    opts = opts || {};
    var q = !!opts.quizMode,
      geo = GEO.urban;
    var zones = DATA.URBAN_ZONES.map(function (z, i) {
      var cls = "map-poly";
      if (!q && selectedType === "urban" && selectedId === z.id)
        cls += " selected";
      if (q && opts.pickedId === z.id)
        cls += z.id === opts.targetId ? " quiz-ok" : " quiz-no";
      if (
        q &&
        opts.answered &&
        z.id === opts.targetId &&
        opts.pickedId !== z.id
      )
        cls += " quiz-ok";
      return (
        '<path tabindex="0" role="button" aria-label="' +
        (q && !opts.answered ? "区域 " + (i + 1) : z.name) +
        '" class="' +
        cls +
        '" data-urban-id="' +
        z.id +
        '" d="' +
        z.d +
        '" fill="' +
        z.color +
        '" fill-opacity="' +
        (q ? ".45" : ".16") +
        '"/>' +
        (!q || opts.answered
          ? '<text class="map-lbl" x="' +
            z.cx +
            '" y="' +
            z.cy +
            '" text-anchor="middle">' +
            z.short +
            "</text>"
          : "")
      );
    }).join("");
    var water =
      '<g pointer-events="none">' +
      geo.waters
        .map(function (w) {
          return '<path d="' + w.d + '" fill="var(--water)" opacity=".30"/>';
        })
        .join("") +
      geo.rivers
        .map(function (w) {
          return '<path d="' + w.d + '" class="water-course"/>';
        })
        .join("") +
      geo.riverLabels
        .map(function (l) {
          return (
            '<text class="river-lbl" x="' +
            l.x +
            '" y="' +
            l.y +
            '">' +
            l.name +
            "</text>"
          );
        })
        .join("") +
      "</g>";
    var roads =
      '<g pointer-events="none">' +
      geo.roads
        .map(function (w) {
          return '<path d="' + w.d + '" class="road-course"/>';
        })
        .join("") +
      (q
        ? ""
        : geo.roadLabels
            .map(function (l) {
              return (
                '<text class="road-lbl" x="' +
                l.x +
                '" y="' +
                l.y +
                '">' +
                l.name +
                "</text>"
              );
            })
            .join("")) +
      "</g>";
    var fs =
      !q && showFengshui
        ? '<g pointer-events="none"><text class="terrain-note" x="95" y="75">西北山地 → 东南丘陵</text><path d="M110 100L245 175" class="terrain-arrow"/></g>'
        : "";
    var colors = {};
    DATA.LANDMARK_CATS.forEach(function (c) {
      colors[c.id] = c.color;
    });
    var landmarks = q
      ? ""
      : scopedPlaces()
          .filter(function (l) {
            return l.located !== false && activeCats[l.cat];
          })
          .sort(function (a, b) {
            return Number(b.id === selectedId) - Number(a.id === selectedId);
          })
          .map(function (l) {
            var selected = selectedType === "landmark" && selectedId === l.id;
            return (
              '<g tabindex="0" role="button" aria-label="' +
              l.name +
              '" class="lm-dot' +
              (selected ? " selected" : "") +
              '" data-lm-id="' +
              l.id +
              '"><circle class="lm-hit" cx="' +
              l.x +
              '" cy="' +
              l.y +
              '" r="15" fill="transparent"/><circle class="lm-pin" cx="' +
              l.x +
              '" cy="' +
              l.y +
              '" r="6" fill="' +
              colors[l.cat] +
              '" stroke="white" stroke-width="1.5"/><text class="lm-txt" data-lx="' +
              l.x +
              '" data-ly="' +
              l.y +
              '" x="' +
              l.x +
              '" y="' +
              (l.y - 12) +
              '">' +
              (l.mapLabel || l.name.replace(/（.*）/, "")) +
              "</text></g>"
            );
          })
          .join("");
    return (
      '<svg class="my-svg" viewBox="' +
      (q ? geo.viewBox : scopeBox()) +
      '" role="group" aria-label="主城地理认路图，生活板块范围为示意">' +
      zones +
      roads +
      water +
      fs +
      landmarks +
      "</svg>"
    );
  }

  /* ===== 渲染绵阳全域 9 区县真实边界 SVG ===== */
  function buildCitySVG(opts) {
    opts = opts || {};
    var quizMode = !!opts.quizMode;
    var polys = DATA.DISTRICTS.map(function (dist) {
      var sh = GEO.shapes[dist.id];
      if (!sh) return "";
      var cls = "map-poly";
      if (!quizMode && selectedType === "city" && selectedId === dist.id)
        cls += " selected";
      if (quizMode && opts.pickedId === dist.id)
        cls += dist.id === opts.targetId ? " quiz-ok" : " quiz-no";
      if (
        quizMode &&
        opts.answered &&
        dist.id === opts.targetId &&
        opts.pickedId !== dist.id
      )
        cls += " quiz-ok";
      return (
        '<path tabindex="0" role="button" aria-label="' +
        (quizMode && !opts.answered ? "未标注区域" : dist.name) +
        '" class="' +
        cls +
        '" data-city-id="' +
        dist.id +
        '" d="' +
        sh.d +
        '" fill="' +
        dist.color +
        '" fill-opacity="0.78"/>' +
        (!quizMode || opts.answered
          ? '<text class="map-lbl" x="' +
            sh.cx +
            '" y="' +
            sh.cy +
            '" text-anchor="middle">' +
            dist.short +
            "</text>"
          : "")
      );
    }).join("");

    var rivers = "";
    var fsSvg =
      !quizMode && showFengshui
        ? '<g pointer-events="none"><path d="M230 210L410 540" class="terrain-arrow"/><text class="terrain-note" x="155" y="175">西北山地</text><text class="terrain-note" x="460" y="645">东南丘陵</text></g>'
        : "";

    return (
      '<svg class="my-svg" viewBox="' +
      GEO.viewBox +
      '" role="group" aria-label="绵阳市九区县真实版图交互地图">' +
      polys +
      rivers +
      fsSvg +
      "</svg>"
    );
  }

  /* ===== 渲染主地图页 ===== */
  function renderCatBar() {
    var bar = $("cat-bar");
    bar.hidden = mapMode !== "urban";
    if (mapMode !== "urban") return;
    bar.innerHTML = DATA.LANDMARK_CATS.map(function (c) {
      var on = !!activeCats[c.id];
      return (
        '<button type="button" class="cchip' +
        (on ? " on" : "") +
        '" data-toggle-cat="' +
        c.id +
        '">' +
        '<span class="cdot" style="background:' +
        c.color +
        '"></span>' +
        c.name +
        "</button>"
      );
    }).join("");
  }

  function renderFengshuiPanel() {
    var btn = $("btn-fengshui");
    btn.classList.toggle("on", showFengshui);
    btn.setAttribute("aria-pressed", showFengshui ? "true" : "false");
    var pn = $("fs-panel");
    pn.hidden = !showFengshui;
    if (!showFengshui) return;
    pn.innerHTML =
      "<h3>绵阳山水大势（易术堂视角参考）</h3>" +
      DATA.FENGSHUI_NOTES.map(function (n) {
        return "<div><b>" + n.title + "：</b>" + n.text + "</div>";
      }).join("");
  }

  function mapLink(name) {
    return (
      '<a class="act-btn nav-link" target="_blank" rel="noopener" href="https://uri.amap.com/search?keyword=' +
      encodeURIComponent("绵阳 " + name) +
      '&amp;city=510700&amp;view=map&amp;src=yishutang">高德查位置 / 路线 ↗</a>'
    );
  }
  function nearbyPlaces(lm) {
    var nearby = DATA.LANDMARKS.filter(function (p) {
      return p.id !== lm.id && (p.cat === "food" || p.cat === "mall");
    })
      .map(function (p) {
        var dx = (p.lon - lm.lon) * Math.cos((lm.lat * Math.PI) / 180) * 111.32,
          dy = (p.lat - lm.lat) * 111.32;
        return { place: p, distance: Math.hypot(dx, dy) };
      })
      .filter(function (p) {
        return p.distance < 2;
      })
      .sort(function (a, b) {
        return a.distance - b.distance;
      })
      .slice(0, 3);
    if (!nearby.length)
      return '<p class="ic-sub">周边吃喝可在导航中按具体地点查询，本站没有完整商家清单。</p>';
    return (
      '<div class="nearby"><div class="ic-sub">附近已收录的吃喝/商圈参照（概略直线距离）</div><div class="ic-list">' +
      nearby
        .map(function (p) {
          return (
            '<button type="button" class="act-btn" data-locate-lm="' +
            p.place.id +
            '">' +
            p.place.name +
            " · 约" +
            p.distance.toFixed(1) +
            "公里</button>"
          );
        })
        .join("") +
      "</div></div>"
    );
  }

  function renderMapInfo() {
    var box = $("map-info");
    if (selectedType === "landmark") {
      var lm =
        DATA.LANDMARKS.filter(function (x) {
          return x.id === selectedId;
        })[0] || DATA.LANDMARKS[0];
      var cat = DATA.LANDMARK_CATS.filter(function (c) {
        return c.id === lm.cat;
      })[0];
      var zn = DATA.URBAN_ZONES.filter(function (z) {
        return z.id === lm.zone;
      })[0];
      box.innerHTML =
        '<div class="ic-top">' +
        '<div><span class="ic-tag">' +
        (cat ? cat.name : "地标") +
        (zn ? " · " + zn.short : "") +
        '</span><h2 class="ic-title">' +
        lm.name +
        "</h2></div>" +
        '<div class="ic-acts">' +
        mapLink(lm.name) +
        '<button type="button" class="act-btn" data-copy="' +
        lm.name +
        '">复制去导航</button></div>' +
        "</div>" +
        '<p class="ic-p">' +
        lm.brief +
        '</p><p class="ic-sub">' +
        lm.precision +
        " · 导航时核对具体入口或院区</p>" +
        (zn
          ? '<div class="ic-tip">所属板块：<b>' +
            zn.name +
            "</b> —— " +
            zn.tips +
            "</div>"
          : "");
      box.insertAdjacentHTML(
        "beforeend",
        '<div class="place-context"><p class="ic-sub">' +
          lm.district +
          " · " +
          (lm.localArea ? areaName(lm.localArea) : "城区与周边") +
          (lm.address ? " · " + lm.address : "") +
          "</p>" +
          (lm.memory ? '<p class="ic-tip">' + lm.memory + "</p>" : "") +
          '<button class="act-btn ' +
          (state.placeKnown[lm.id] ? "on" : "") +
          '" type="button" data-place-known="' +
          lm.id +
          '">' +
          (state.placeKnown[lm.id] ? "已熟地标 · 撤销" : "标为已熟地标") +
          "</button></div>",
      );
      box.insertAdjacentHTML("beforeend", nearbyPlaces(lm));
      return;
    }

    if (selectedType === "city") {
      var d =
        DATA.DISTRICTS.filter(function (x) {
          return x.id === selectedId;
        })[0] || DATA.DISTRICTS[0];
      var known = !!state.known["city:" + d.id];
      box.innerHTML =
        '<div class="ic-top">' +
        '<div><span class="ic-tag">' +
        d.type +
        " · " +
        d.tag +
        '</span><h2 class="ic-title">' +
        d.name +
        '</h2><div class="ic-sub">' +
        d.dir +
        " ｜ 出行：" +
        d.drive +
        "</div></div>" +
        '<div class="ic-acts">' +
        mapLink(d.name) +
        '<button type="button" class="act-btn' +
        (known ? " on" : "") +
        '" data-toggle-known="city:' +
        d.id +
        '">' +
        (known ? "已熟（撤销）" : "标为已熟") +
        "</button>" +
        '<button type="button" class="act-btn" data-copy="' +
        d.name +
        '">复制地名</button>' +
        "</div></div>" +
        '<p class="ic-p">' +
        d.intro +
        "</p>" +
        '<div class="ic-sub"><b>地域记忆：</b></div><div class="ic-list">' +
        d.spots
          .map(function (s) {
            return '<span class="pill-tag">' + s + "</span>";
          })
          .join("") +
        "</div>" +
        '<div class="ic-sub"><b>特色美食/特产：</b></div><div class="ic-list">' +
        d.food
          .map(function (f) {
            return '<span class="pill-tag">' + f + "</span>";
          })
          .join("") +
        "</div>" +
        '<div class="ic-tip"><b>认路提示：</b>' +
        d.tips +
        "</div>" +
        districtGuideHTML(d.id);
      return;
    }

    var uz =
      DATA.URBAN_ZONES.filter(function (x) {
        return x.id === selectedId;
      })[0] || DATA.URBAN_ZONES[0];
    var uknown = !!state.known["urban:" + uz.id];
    box.innerHTML =
      '<div class="ic-top">' +
      '<div><span class="ic-tag">主城核心板块 · ' +
      uz.tag +
      '</span><h2 class="ic-title">' +
      uz.name +
      "</h2></div>" +
      '<div class="ic-acts">' +
      '<button type="button" class="act-btn' +
      (uknown ? " on" : "") +
      '" data-toggle-known="urban:' +
      uz.id +
      '">' +
      (uknown ? "已熟（撤销）" : "标为已熟") +
      "</button>" +
      '<button type="button" class="act-btn" data-copy="' +
      uz.short +
      '">复制地名</button>' +
      "</div>" +
      "</div>" +
      '<p class="ic-p">' +
      uz.intro +
      "</p>" +
      '<div class="ic-sub" style="margin-bottom:8px"><b>代表地标：</b>' +
      uz.landmarks +
      "</div>" +
      '<div class="ic-tip"><b>出行与生活贴士：</b>' +
      uz.tips +
      "</div>";
  }

  function renderMapView() {
    renderScopes();
    document.querySelectorAll("#map-mode-seg .seg-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-map-mode") === mapMode);
    });
    renderCatBar();
    renderFengshuiPanel();
    $("map-canvas").innerHTML =
      mapMode === "urban" ? buildUrbanSVG() : buildCitySVG();
    $("map-hint").textContent =
      mapMode === "urban"
        ? "拖动/双指缩放 · 放大查看细节 · 点地标看介绍"
        : "九区县地理概览 · 轮廓经过简化 · 点击看介绍";
    requestMapLayout();
    renderMapInfo();
    if (window.MIANYANG_DETAIL)
      window.MIANYANG_DETAIL.sync({
        mode: mapMode,
        scope: focusScope,
        places: scopedPlaces(),
        cats: activeCats,
        selectedId: selectedType === "landmark" ? selectedId : null,
      });
  }

  /* ===== 渲染板块速览页 ===== */
  function renderZonesView() {
    var kCount = Object.keys(state.known || {}).filter(function (k) {
      return state.known[k];
    }).length;
    $("zones-progress-txt").textContent =
      "已手动标注熟悉 " +
      kCount +
      " / 17 个区县与板块 · 熟悉地标 " +
      Object.keys(state.placeKnown).filter(function (id) {
        return state.placeKnown[id];
      }).length +
      " 处";
    document.querySelectorAll("#zones-seg .seg-btn").forEach(function (b) {
      b.classList.toggle(
        "active",
        b.getAttribute("data-zones-tab") === zonesTab,
      );
    });
    if (zonesTab === "local") {
      $("zones-grid").innerHTML = localGuideHTML();
      $("zones-grid").classList.add("guide-layout");
      return;
    }
    $("zones-grid").classList.remove("guide-layout");
    if (zonesTab === "city") {
      renderDistrictCards();
      return;
    }
    if (zonesTab === "urban") {
      $("zones-grid").innerHTML = DATA.URBAN_ZONES.map(function (z) {
        var kn = !!state.known["urban:" + z.id];
        return (
          '<div class="zitem">' +
          '<div class="zitem-top"><h3>' +
          z.name +
          "</h3>" +
          (kn ? '<span class="known-badge">已熟</span>' : "") +
          "</div>" +
          "<p>" +
          z.intro +
          "</p>" +
          '<div class="ic-acts">' +
          '<button type="button" class="act-btn on" data-locate-urban="' +
          z.id +
          '">在地图上定位</button>' +
          '<button type="button" class="act-btn' +
          (kn ? " on" : "") +
          '" data-toggle-known="urban:' +
          z.id +
          '">' +
          (kn ? "撤销已熟" : "标为已熟") +
          "</button>" +
          "</div>" +
          "</div>"
        );
      }).join("");
    } else {
      $("zones-grid").innerHTML = DATA.DISTRICTS.map(function (d) {
        var kn = !!state.known["city:" + d.id];
        return (
          '<div class="zitem">' +
          '<div class="zitem-top"><h3>' +
          d.name +
          "</h3>" +
          (kn ? '<span class="known-badge">已熟</span>' : "") +
          "</div>" +
          "<p><b>" +
          d.tag +
          "</b> · " +
          d.drive +
          "。" +
          d.intro +
          "</p>" +
          '<div class="ic-acts">' +
          '<button type="button" class="act-btn on" data-locate-city="' +
          d.id +
          '">在全域图定位</button>' +
          '<button type="button" class="act-btn' +
          (kn ? " on" : "") +
          '" data-toggle-known="city:' +
          d.id +
          '">' +
          (kn ? "撤销已熟" : "标为已熟") +
          "</button>" +
          "</div>" +
          "</div>"
        );
      }).join("");
    }
  }

  /* ===== 渲染生活地标页 ===== */
  function renderPlacesView() {
    renderScopes();
    $("place-cat-bar").innerHTML =
      '<button type="button" class="cchip' +
      (placeCatFilter === "all" ? " on" : "") +
      '" data-pcat="all">全部（' +
      scopedPlaces().length +
      "）</button>" +
      DATA.LANDMARK_CATS.map(function (c) {
        return (
          '<button type="button" class="cchip' +
          (placeCatFilter === c.id ? " on" : "") +
          '" data-pcat="' +
          c.id +
          '">' +
          '<span class="cdot" style="background:' +
          c.color +
          '"></span>' +
          c.name +
          "</button>"
        );
      }).join("");

    var q = placeQuery.trim().toLowerCase();
    var list = scopedPlaces().filter(function (l) {
      if (placeCatFilter !== "all" && l.cat !== placeCatFilter) return false;
      if (!q) return true;
      return (
        (
          l.name +
          " " +
          l.brief +
          " " +
          l.district +
          " " +
          (l.aliases || []).join(" ") +
          " " +
          (l.address || "")
        )
          .toLowerCase()
          .indexOf(q) !== -1
      );
    });

    $("places-grid").innerHTML = list.length
      ? list
          .map(function (l) {
            var cat = DATA.LANDMARK_CATS.filter(function (c) {
              return c.id === l.cat;
            })[0];
            var zn = DATA.URBAN_ZONES.filter(function (z) {
              return z.id === l.zone;
            })[0];
            return (
              '<div class="zitem">' +
              '<div class="zitem-top"><h3>' +
              l.name +
              '</h3><span class="ic-tag">' +
              (cat ? cat.name : "") +
              (zn ? " · " + zn.short : "") +
              "</span></div>" +
              "<p>" +
              l.brief +
              '</p><p class="ic-sub">' +
              l.district +
              (l.address ? " · " + l.address : "") +
              (l.located === false ? " · 仅名称/地址，未绘制点位" : "") +
              "</p>" +
              '<div class="ic-acts">' +
              '<button type="button" class="act-btn" data-place-known="' +
              l.id +
              '">' +
              (state.placeKnown[l.id] ? "已熟地标 · 撤销" : "标为已熟地标") +
              "</button>" +
              (l.located === false
                ? ""
                : '<button type="button" class="act-btn on" data-locate-lm="' +
                  l.id +
                  '">在地图上看</button>') +
              mapLink(l.name) +
              '<button type="button" class="act-btn" data-copy="' +
              l.name +
              '">复制去导航</button>' +
              "</div>" +
              "</div>"
            );
          })
          .join("")
      : '<div class="zitem"><p>未搜到匹配地标，可换词如「越王楼」「马家巷」「医院」「万达」。</p></div>';
  }

  /* ===== 指图认路快测 ===== */
  /* ===== 事件绑定（含拖动缩放与点击辨别） ===== */
  function bindEvents() {
    ["map-scope", "place-scope"].forEach(function (id) {
      $(id).addEventListener("change", function () {
        setScope(this.value);
      });
    });
    $("btn-theme").addEventListener("click", function () {
      applyTheme(
        (document.documentElement.getAttribute("data-theme") || "light") ===
          "dark"
          ? "light"
          : "dark",
      );
    });

    $("btn-fengshui").addEventListener("click", function () {
      showFengshui = !showFengshui;
      renderMapView();
    });

    $("btn-zoom-in").addEventListener("click", function () {
      if (!(window.MIANYANG_DETAIL && window.MIANYANG_DETAIL.zoom(1)))
        zoomTo(scale * 1.35);
    });
    $("btn-zoom-out").addEventListener("click", function () {
      if (!(window.MIANYANG_DETAIL && window.MIANYANG_DETAIL.zoom(-1)))
        zoomTo(scale / 1.35);
    });
    $("btn-zoom-reset").addEventListener("click", function () {
      if (!(window.MIANYANG_DETAIL && window.MIANYANG_DETAIL.reset()))
        resetZoom();
    });
    var vp = $("map-viewport"),
      pointers = new Map(),
      pinch = null;
    vp.addEventListener(
      "wheel",
      function (e) {
        e.preventDefault();
        var r = vp.getBoundingClientRect();
        zoomTo(
          scale * Math.exp(-e.deltaY * 0.0015),
          e.clientX - r.left - r.width / 2,
          e.clientY - r.top - r.height / 2,
        );
      },
      { passive: false },
    );
    vp.addEventListener("pointerdown", function (e) {
      if (e.button && e.button !== 0) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      drag.moved = false;
      if (pointers.size === 1)
        drag = {
          active: true,
          sx: e.clientX,
          sy: e.clientY,
          px: panX,
          py: panY,
          moved: false,
        };
      if (pointers.size === 2) {
        var a = Array.from(pointers.values()),
          r = vp.getBoundingClientRect();
        pinch = {
          distance: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y),
          scale: scale,
          cx: (a[0].x + a[1].x) / 2 - r.left - r.width / 2,
          cy: (a[0].y + a[1].y) / 2 - r.top - r.height / 2,
          px: panX,
          py: panY,
        };
        drag.moved = true;
      }
    });
    window.addEventListener("pointermove", function (e) {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2 && pinch) {
        var a = Array.from(pointers.values()),
          r = vp.getBoundingClientRect(),
          dist = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y),
          s = Math.max(
            1,
            Math.min(8, (pinch.scale * dist) / Math.max(1, pinch.distance)),
          ),
          cx = (a[0].x + a[1].x) / 2 - r.left - r.width / 2,
          cy = (a[0].y + a[1].y) / 2 - r.top - r.height / 2;
        scale = s;
        panX = cx - ((pinch.cx - pinch.px) * s) / pinch.scale;
        panY = cy - ((pinch.cy - pinch.py) * s) / pinch.scale;
        drag.moved = true;
        updateTransform();
        return;
      }
      var dx = e.clientX - drag.sx,
        dy = e.clientY - drag.sy;
      if (Math.hypot(dx, dy) > 5) drag.moved = true;
      if (drag.moved) {
        panX = drag.px + dx;
        panY = drag.py + dy;
        updateTransform();
      }
    });
    function endPointer(e) {
      pointers.delete(e.pointerId);
      pinch = null;
      if (!pointers.size) drag.active = false;
      else {
        var p = Array.from(pointers.values())[0];
        drag.sx = p.x;
        drag.sy = p.y;
        drag.px = panX;
        drag.py = panY;
      }
    }
    window.addEventListener("pointerup", endPointer);
    window.addEventListener("pointercancel", endPointer);
    window.addEventListener("resize", requestMapLayout);
    document.addEventListener("keydown", function (e) {
      if (
        (e.key === "Enter" || e.key === " ") &&
        e.target.matches(".map-poly,.lm-dot")
      ) {
        e.preventDefault();
        drag.moved = false;
        e.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      }
    });

    $("place-search").addEventListener("input", function () {
      placeQuery = this.value || "";
      $("place-clear").hidden = !placeQuery;
      renderPlacesView();
    });
    $("place-clear").addEventListener("click", function () {
      placeQuery = "";
      $("place-search").value = "";
      this.hidden = true;
      renderPlacesView();
    });

    document.addEventListener("click", function (e) {
      var mm = e.target.closest ? e.target.closest("[data-map-mode]") : null;
      if (mm) {
        mapMode = mm.getAttribute("data-map-mode") || "urban";
        selectedType = mapMode;
        selectedId = mapMode === "urban" ? "oldtown" : "fucheng";
        resetZoom();
        renderMapView();
        return;
      }

      var tc = e.target.closest ? e.target.closest("[data-toggle-cat]") : null;
      if (tc) {
        var cid = tc.getAttribute("data-toggle-cat");
        activeCats[cid] = !activeCats[cid];
        renderMapView();
        return;
      }

      if (!drag.moved) {
        var lm = e.target.closest ? e.target.closest("[data-lm-id]") : null;
        if (lm) {
          selectedType = "landmark";
          selectedId = lm.getAttribute("data-lm-id");
          renderMapView();
          return;
        }
        var up = e.target.closest
          ? e.target.closest("#map-canvas [data-urban-id]")
          : null;
        if (up) {
          selectedType = "urban";
          selectedId = up.getAttribute("data-urban-id");
          renderMapView();
          return;
        }
        var cp = e.target.closest
          ? e.target.closest("#map-canvas [data-city-id]")
          : null;
        if (cp) {
          selectedType = "city";
          selectedId = cp.getAttribute("data-city-id");
          renderMapView();
          return;
        }
      }

      var pk = e.target.closest && e.target.closest("[data-place-known]");
      if (pk) {
        var id = pk.dataset.placeKnown;
        if (state.placeKnown[id]) delete state.placeKnown[id];
        else state.placeKnown[id] = Date.now();
        saveState();
        renderMapInfo();
        renderPlacesView();
        renderZonesView();
        return;
      }

      var kn = e.target.closest
        ? e.target.closest("[data-toggle-known]")
        : null;
      if (kn) {
        var k = kn.getAttribute("data-toggle-known");
        if (state.known[k]) delete state.known[k];
        else state.known[k] = Date.now();
        saveState();
        renderMapInfo();
        renderZonesView();
        return;
      }

      var cpy = e.target.closest ? e.target.closest("[data-copy]") : null;
      if (cpy) {
        copyName(cpy.getAttribute("data-copy"));
        return;
      }

      var zt = e.target.closest ? e.target.closest("[data-zones-tab]") : null;
      if (zt) {
        zonesTab = zt.getAttribute("data-zones-tab");
        renderZonesView();
        return;
      }

      var lu = e.target.closest
        ? e.target.closest("[data-locate-urban]")
        : null;
      if (lu) {
        mapMode = "urban";
        selectedType = "urban";
        selectedId = lu.getAttribute("data-locate-urban");
        if (["xianhai", "youxian_core", "xiaojian"].indexOf(selectedId) >= 0)
          focusScope = "all";
        resetZoom();
        renderMapView();
        showView("view-map", true);
        return;
      }
      var lc = e.target.closest ? e.target.closest("[data-locate-city]") : null;
      if (lc) {
        setScope("district:" + lc.getAttribute("data-locate-city"));
        showView("view-map", true);
        return;
      }
      var ll = e.target.closest ? e.target.closest("[data-locate-lm]") : null;
      if (ll) {
        var lid = ll.getAttribute("data-locate-lm");
        var lObj = DATA.LANDMARKS.filter(function (x) {
          return x.id === lid;
        })[0];
        if (!lObj || lObj.located === false) {
          showToast("此条目仅收录名称，请按完整名称查导航");
          return;
        }
        if (lObj) {
          activeCats[lObj.cat] = true;
          if (scopedPlaces().indexOf(lObj) < 0) {
            focusScope = lObj.focusFucheng
              ? "fucheng"
              : "district:" + lObj.districtId;
            try {
              localStorage.setItem(scopeKey, focusScope);
            } catch (e) {}
          }
        }
        mapMode = "urban";
        selectedType = "landmark";
        selectedId = lid;
        resetZoom();
        renderMapView();
        showView("view-map", true);
        focusPlace(lObj);
        return;
      }

      var pc = e.target.closest ? e.target.closest("[data-pcat]") : null;
      if (pc) {
        placeCatFilter = pc.getAttribute("data-pcat");
        renderPlacesView();
        return;
      }
    });

    document.querySelectorAll(".tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        var name = tab.getAttribute("data-tab");
        if (name === "zones") renderZonesView();
        if (name === "places") renderPlacesView();
        showView("view-" + name, true, true);
      });
    });

    window.addEventListener("popstate", function (e) {
      var st = e.state;
      var vid = st && st.view ? st.view : "view-map";
      if (vid === "view-zones") renderZonesView();
      if (vid === "view-places") renderPlacesView();
      showView(vid, false, true);
    });
  }

  function boot() {
    try {
      if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    } catch (e) {}
    var savedTheme = "light";
    try {
      savedTheme = localStorage.getItem(THEME_KEY) || "light";
    } catch (e) {}
    applyTheme(savedTheme);
    if (focusScope.indexOf("district:") === 0) {
      selectedType = "city";
      selectedId = focusScope.slice(9);
    } else if (focusScope.indexOf("area:") === 0) {
      var first = scopedPlaces()[0];
      selectedType = "landmark";
      selectedId = first.id;
      activeCats[first.cat] = true;
    }
    renderMapView();
    renderZonesView();
    renderPlacesView();
    bindEvents();
    document.addEventListener("mianyang-map-select", function (e) {
      if (e.detail.type === "district") {
        setScope("district:" + e.detail.id);
      } else {
        selectedType = "landmark";
        selectedId = e.detail.id;
        renderMapView();
      }
    });
    document.addEventListener("mianyang-base-select", function (e) {
      var n = e.detail.name;
      var b = $("map-info");
      b.innerHTML =
        '<span class="ic-tag">底图周边地点</span><h2 class="ic-title"></h2><p>按完整名称查看具体位置与入口。</p>' +
        mapLink(n);
      b.querySelector("h2").textContent = n;
    });
    notifyParent();
    try {
      history.replaceState({ view: "view-map" }, "");
    } catch (e) {}
  }

  if (window.YG && window.YG.ready) window.YG.ready.then(boot);
  else boot();
})();
