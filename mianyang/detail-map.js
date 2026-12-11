/* 本地MapLibre渲染器 + OpenFreeMap矢量底图。按级别请求数据，不拉伸地图截图。 */
(function () {
  "use strict";
  var map = null,
    config = null,
    ready = false,
    simplified = false,
    currentScope = "",
    pendingLocation = null,
    timer;
  var D = window.MIANYANG_DATA;
  var colors = Object.fromEntries(
    D.LANDMARK_CATS.map(function (c) {
      return [c.id, c.color];
    }),
  );
  var el = function (id) {
    return document.getElementById(id);
  };
  function status(message) {
    el("detail-status").textContent = message;
  }
  function activate() {
    if (simplified) return;
    ready = true;
    clearTimeout(timer);
    el("map-stage").classList.add("vector-ready");
    el("detail-retry").hidden = true;
    el("detail-simple").hidden = false;
    describe();
  }
  function fallback(message) {
    ready = false;
    el("map-stage").classList.remove("vector-ready");
    status(message || "当前为简图；详细道路需要联网加载。");
    el("detail-retry").hidden = false;
    el("detail-simple").hidden = true;
  }
  function describe() {
    if (!ready || !map) return;
    var z = map.getZoom();
    status(
      "详细地图 · " +
        (z < 11
          ? "区县与干道"
          : z < 14
            ? "街镇与主要道路"
            : z < 16
              ? "街道、学校与医院"
              : "支路、建筑与周边地点") +
        " · " +
        z.toFixed(1) +
        "级",
    );
  }
  function features() {
    return {
      type: "FeatureCollection",
      features: D.LANDMARKS
        .filter(function (p) {
          return (
            p.located !== false && Number.isFinite(p.lon) && config.cats[p.cat]
          );
        })
        .map(function (p) {
          return {
            type: "Feature",
            geometry: { type: "Point", coordinates: [p.lon, p.lat] },
            properties: {
              id: p.id,
              name: p.name,
              color: colors[p.cat],
              selected: config.selectedId === p.id ? 1 : 0,
              minZoom: p.minZoom || 13,
            },
          };
        }),
    };
  }
  function districtFeatures() {
    return {
      type: "FeatureCollection",
      features: D.DISTRICTS.map(function (d) {
        return {
          type: "Feature",
          geometry: { type: "Point", coordinates: d.guide.center },
          properties: { id: d.id, name: d.name },
        };
      }),
    };
  }
  function layers() {
    map.addSource("yst-places", { type: "geojson", data: features() });
    [11, 13, 15].forEach(function (z) {
      var filter = [
        "all",
        ["<=", ["get", "minZoom"], z],
        [">", ["get", "minZoom"], z === 11 ? 0 : z === 13 ? 11 : 13],
      ];
      map.addLayer({
        id: "yst-pins-" + z,
        type: "circle",
        source: "yst-places",
        minzoom: z,
        filter: filter,
        paint: {
          "circle-radius": 5,
          "circle-color": ["get", "color"],
          "circle-stroke-color": "#fff",
          "circle-stroke-width": 1.5,
        },
      });
      map.addLayer({
        id: "yst-labels-" + z,
        type: "symbol",
        source: "yst-places",
        minzoom: z,
        filter: filter,
        layout: {
          "text-field": ["get", "name"],
          "text-font": ["Noto Sans Regular"],
          "text-size": 13,
          "text-anchor": "top",
          "text-offset": [0, 0.85],
          "text-max-width": 10,
        },
        paint: {
          "text-color": "#193d3b",
          "text-halo-color": "#fff",
          "text-halo-width": 1.5,
        },
      });
    });
    map.addLayer({
      id: "yst-selected",
      type: "circle",
      source: "yst-places",
      filter: ["==", ["get", "selected"], 1],
      paint: {
        "circle-radius": 9,
        "circle-color": "#a6741e",
        "circle-stroke-color": "#fff",
        "circle-stroke-width": 3,
      },
    });
    map.addLayer({
      id: "yst-selected-name",
      type: "symbol",
      source: "yst-places",
      filter: ["==", ["get", "selected"], 1],
      layout: {
        "text-field": ["get", "name"],
        "text-font": ["Noto Sans Regular"],
        "text-size": 14,
        "text-anchor": "bottom",
        "text-offset": [0, -1.15],
        "text-allow-overlap": true,
        "text-max-width": 12,
      },
      paint: {
        "text-color": "#173c35",
        "text-halo-color": "#fff",
        "text-halo-width": 2,
      },
    });
    map.addSource("yst-districts", {
      type: "geojson",
      data: districtFeatures(),
    });
    map.addLayer({
      id: "yst-district-pins",
      type: "circle",
      source: "yst-districts",
      maxzoom: 11,
      paint: {
        "circle-color": "#1b8372",
        "circle-radius": 6,
        "circle-stroke-color": "#fff",
        "circle-stroke-width": 2,
      },
    });
    map.addLayer({
      id: "yst-district-names",
      type: "symbol",
      source: "yst-districts",
      maxzoom: 11,
      layout: {
        "text-field": ["get", "name"],
        "text-font": ["Noto Sans Regular"],
        "text-size": 14,
        "text-anchor": "top",
        "text-offset": [0, 0.9],
      },
      paint: {
        "text-color": "#17483e",
        "text-halo-color": "#fff",
        "text-halo-width": 2,
      },
    });
  }
  function fit() {
    if (!map || !config) return;
    if (config.mode === "city" || config.scope === "all") {
      map.fitBounds(
        [
          [103.75, 30.68],
          [105.8, 33.05],
        ],
        { padding: 35, duration: 0 },
      );
      return;
    }
    var di =
      config.scope.indexOf("district:") === 0 ? config.scope.slice(9) : null;
    if (di) {
      map.jumpTo({ center: D.DISTRICT_GUIDES[di].center, zoom: 12.3 });
      return;
    }
    var pts = (config.places || []).filter(function (p) {
      return p.located !== false;
    });
    if (!pts.length) return;
    var bounds = pts.reduce(function (b, p) {
      return b.extend([p.lon, p.lat]);
    }, new maplibregl.LngLatBounds());
    map.fitBounds(bounds, { padding: 45, maxZoom: 14.5, duration: 0 });
  }
  function init() {
    if (map || simplified) return;
    if (!navigator.onLine) {
      fallback("当前离线：显示本地简图与地点资料。联网后可加载详细地图。");
      return;
    }
    if (!window.maplibregl) {
      fallback("详细地图组件未加载，已保留简图。");
      return;
    }
    try {
      map = new maplibregl.Map({
        container: "detail-map",
        style: "map-style.json?v=96",
        center: [104.74, 31.47],
        zoom: 11.5,
        minZoom: 5,
        maxZoom: 20,
        renderWorldCopies: false,
        maxBounds: [
          [102.6, 29.5],
          [107, 34],
        ],
        pitchWithRotate: false,
        dragRotate: false,
        touchPitch: false,
        pixelRatio: Math.min(window.devicePixelRatio || 1, 3),
        attributionControl: { compact: true },
        localIdeographFontFamily: "PingFang SC, Microsoft YaHei, sans-serif",
      });
      window.MIANYANG_VECTOR_MAP = map;
      map.touchZoomRotate.disableRotation();
      map.addControl(
        new maplibregl.ScaleControl({ unit: "metric" }),
        "bottom-left",
      );
      status("正在加载详细底图，可先浏览简图与区县资料…");
      timer = setTimeout(function () {
        if (!ready)
          fallback("详细底图暂未加载完成，简图仍可使用。可稍后重试。");
      }, 16000);
      map.on("load", function () {
        layers();
        fit();
        if (pendingLocation) {
          map.jumpTo({
            center: [pendingLocation.lon, pendingLocation.lat],
            zoom: 16.5,
          });
          pendingLocation = null;
        }
        activate();
      });
      map.on("idle", function () {
        if (!simplified && map.getSource("yst-places")) activate();
      });
      map.on("zoomend", describe);
      map.on("error", function (e) {
        if (!ready && e.error && /WebGL|context/i.test(e.error.message || ""))
          fallback("当前设备无法加载详细地图，已切换简图。");
      });
      map.on("click", function (e) {
        var ids = [
          "yst-selected",
          "yst-pins-11",
          "yst-pins-13",
          "yst-pins-15",
          "yst-district-pins",
        ];
        var fs = map.queryRenderedFeatures(e.point, {
          layers: ids.filter(function (id) {
            return map.getLayer(id);
          }),
        });
        if (fs.length) {
          var f = fs[0];
          document.dispatchEvent(
            new CustomEvent("mianyang-map-select", {
              detail: {
                type:
                  f.layer.id === "yst-district-pins" ? "district" : "landmark",
                id: f.properties.id,
              },
            }),
          );
          return;
        }
        // Named base-map facilities also open a readable name card and external search.
        var base = map.queryRenderedFeatures(e.point).find(function (f) {
          return (
            f.layer.type === "symbol" &&
            (f.properties.name || f.properties["name:nonlatin"])
          );
        });
        if (base)
          document.dispatchEvent(
            new CustomEvent("mianyang-base-select", {
              detail: {
                name:
                  base.properties["name:zh"] ||
                  base.properties["name:nonlatin"] ||
                  base.properties.name,
              },
            }),
          );
      });
    } catch (e) {
      if (map) {
        map.remove();
        map = null;
      }
      fallback("详细地图暂不可用，已显示本地简图。");
    }
  }
  window.MIANYANG_DETAIL = {
    sync: function (next) {
      config = next;
      init();
      if (!map) return;
      var key = next.mode + ":" + next.scope;
      if (map.getSource("yst-places")) {
        map.getSource("yst-places").setData(features());
        if (key !== currentScope) fit();
      }
      currentScope = key;
    },
    active: function () {
      return ready;
    },
    zoom: function (delta) {
      if (ready) {
        map.easeTo({
          zoom: Math.max(5, Math.min(20, map.getZoom() + delta)),
          duration: 180,
        });
        return true;
      }
      return false;
    },
    reset: function () {
      if (ready) {
        fit();
        return true;
      }
      return false;
    },
    locate: function (p) {
      if (!ready) pendingLocation = p;
      if (map && p && p.located !== false) {
        map.jumpTo({ center: [p.lon, p.lat], zoom: 16.5 });
        return ready;
      }
      return false;
    },
    resize: function () {
      if (map) {
        var r = Math.min(window.devicePixelRatio || 1, 3);
        if (map.getPixelRatio() !== r) map.setPixelRatio(r);
        map.resize();
      }
    },
    retry: function () {
      simplified = false;
      if (map) {
        map.remove();
        map = null;
      }
      ready = false;
      pendingLocation=null;
      el("detail-map").innerHTML = "";
      init();
    },
    simplify: function () {
      simplified = true;
      clearTimeout(timer);
      if (map) {
        map.remove();
        map = null;
      }
      fallback("本地简图 · 放大重新绘制；查看街道和建筑请加载详细地图。");
    },
  };
  el("detail-retry").addEventListener("click", window.MIANYANG_DETAIL.retry);
  el("detail-simple").addEventListener(
    "click",
    window.MIANYANG_DETAIL.simplify,
  );
  window.addEventListener("online", function () {
    if (!ready && !simplified) window.MIANYANG_DETAIL.retry();
  });
})();
