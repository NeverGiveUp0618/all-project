const fs = require("fs"),
  path = require("path"),
  assert = require("assert/strict");
let JSDOM;
try {
  ({ JSDOM } = require("jsdom"));
} catch {
  ({ JSDOM } = require("../bazi-course/node_modules/jsdom"));
}
const root = path.join(__dirname, "mianyang");
let n = 0;
const ok = (v, m) => {
  assert.ok(v, m);
  n++;
};
function app(saved, scope) {
  const dom = new JSDOM(
    fs.readFileSync(path.join(root, "index.html"), "utf8"),
    {
      runScripts: "outside-only",
      url: "https://example.org/mianyang/",
      pretendToBeVisual: true,
    },
  );
  const w = dom.window;
  w.scrollTo = () => {};
  if (saved) w.localStorage.setItem("mianyang_map_v1", saved);
  if (scope) w.localStorage.setItem("mianyang_scope_v1", scope);
  for (const f of [
    "geo_data.js",
    "data.js",
    "details.js",
    "detail-map.js",
    "app.js",
  ])
    w.eval(fs.readFileSync(path.join(root, f), "utf8"));
  return dom;
}
const dom = app(),
  w = dom.window,
  d = w.document,
  D = w.MIANYANG_DATA,
  G = w.MIANYANG_GEO;
const click = (sel) => {
  const e = d.querySelector(sel);
  assert.ok(e, "Missing " + sel);
  e.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
};
const scope = (value) => {
  d.getElementById("map-scope").value = value;
  d.getElementById("map-scope").dispatchEvent(new w.Event("change"));
};
const stored = () => JSON.parse(w.localStorage.mianyang_map_v1);
ok(
  D.DISTRICTS.length === 9 && Object.keys(D.DISTRICT_GUIDES).length === 9,
  "Nine district guides",
);
ok(
  D.DISTRICTS.every(
    (x) =>
      x.guide.sections.length >= 5 &&
      x.guide.roads.length >= 4 &&
      x.guide.confusions.length >= 3,
  ),
  "Every district has detailed areas, road notes and confusions",
);
ok(
  D.LANDMARKS.length === 170 &&
    new Set(D.LANDMARKS.map((l) => l.id)).size === 170,
  "170 unique names/landmarks",
);
ok(
  D.LANDMARKS.filter((l) => l.located !== false).length === 161,
  "161 geographically sourced pins; no made-up location for directory entries",
);
ok(
  D.DISTRICTS.every((x) =>
    ["school", "hosp"].every((cat) =>
      D.LANDMARKS.some((l) => l.districtId === x.id && l.cat === cat),
    ),
  ),
  "School and hospital directory covers every district",
);
ok(
  D.LANDMARKS.every((l) =>
    l.located === false
      ? l.lon === null && l.lat === null
      : Number.isFinite(l.lon) &&
        Number.isFinite(l.lat) &&
        Number.isFinite(l.x) &&
        l.lon > 103 &&
        l.lon < 107 &&
        l.lat > 30 &&
        l.lat < 34,
  ),
  "Coordinates valid and missing coordinates explicitly null",
);
ok(
  D.LANDMARKS.every(
    (l) =>
      D.DISTRICTS.some((x) => x.id === l.districtId) &&
      D.LANDMARK_CATS.some((c) => c.id === l.cat),
  ),
  "District and category references valid",
);
ok(
  D.LANDMARKS.filter((l) => l.located !== false).every(
    (l) => (l.source || l.approx) && l.precision,
  ),
  "Every pin has provenance and precision",
);
ok(
  !d.querySelector("[data-tab=quiz],#view-quiz,[data-local-start],#quiz-stage"),
  "All quiz and mistake UI removed",
);
ok(
  !fs
    .readFileSync(path.join(root, "app.js"), "utf8")
    .includes("function startQuiz"),
  "Quiz engine removed",
);
ok(
  d.querySelectorAll("[data-tab]").length === 3,
  "Three browsing navigation tabs",
);
ok(
  d.querySelectorAll('#map-scope option[value^="district:"]').length === 9,
  "Every district has its own detail-map scope",
);
ok(!w.localStorage.mianyang_map_v1, "Browsing does not auto-mark familiarity");
click("[data-tab=zones]");
ok(
  d.querySelectorAll(".district-details").length === 9,
  "Nine expandable detailed guides",
);
click("[data-locate-city=jiangyou]");
ok(
  d.getElementById("map-scope").value === "district:jiangyou" &&
    d.querySelector("#map-info .ic-title").textContent === "江油市",
  "Opening district guide selects actual detail scope",
);
ok(
  d
    .querySelector('[data-guide="jiangyou"] .district-guide')
    .textContent.includes("江油北站"),
  "Detailed reading remains available outside compact map card",
);
click("[data-tab=places]");
ok(
  d.querySelectorAll("#places-grid .zitem").length === 31,
  "Directory follows selected district",
);
for (const di of D.DISTRICTS) {
  scope("district:" + di.id);
  ok(
    d.querySelectorAll("#places-grid .zitem").length ===
      D.LANDMARKS.filter((l) => l.districtId === di.id).length,
    "Scoped count " + di.id,
  );
}
scope("district:yanting");
ok(
  !d.querySelector('#places-grid [data-locate-lm^="directory_"]'),
  "Unlocated directory entry cannot pretend to be a pin",
);
scope("district:fucheng");
d.getElementById("place-search").value = "绵中";
d.getElementById("place-search").dispatchEvent(new w.Event("input"));
ok(
  d.querySelector("#places-grid [data-open-place=sch_mianzhong]") &&
    d.querySelector("#places-grid [data-open-place=sch_mzsy]"),
  "School alias search retained",
);
click("[data-open-place=sch_mzsy]");
click("#map-info [data-place-known]");
ok(
  stored().placeKnown.sch_mzsy && Object.keys(stored().known).length === 0,
  "Manual place familiarity separate from regions",
);
scope("district:beichuan");
click("#map-info [data-toggle-known]");
ok(stored().known["city:beichuan"], "Manual district familiarity retained");
const old = app(
  JSON.stringify({
    known: { "city:zitong": 1 },
    placeKnown: { sch_swust: 1 },
    quizDone: 7,
    quizWrong: { "place:lm_train": true },
  }),
  "district:anzhou",
);
ok(
  old.window.document.querySelector("#map-info .ic-title").textContent ===
    "安州区",
  "District selection survives reload",
);
ok(
  old.window.localStorage.mianyang_map_v1.includes("quizDone"),
  "Removing quizzes does not erase older saved data",
);
old.window.close();
const malformed = app("{broken", "area:north");
ok(
  malformed.window.document.querySelector("#map-canvas svg"),
  "Malformed saved state does not break startup",
);
malformed.window.close();
const west = app(null, "area:west");
ok(
  west.window.document.querySelector("#map-canvas [data-lm-id=lm_fcwanda]"),
  "Restored west scope still shows selected pin",
);
west.window.close();
const style = JSON.parse(
  fs.readFileSync(path.join(root, "map-style.json"), "utf8"),
);
ok(
  style.sources.openmaptiles.type === "vector",
  "Actual vector tiles instead of stretched map image",
);
ok(
  style.layers.some((l) => l.id === "building" && l.minzoom >= 13) &&
    style.layers.some((l) => l.id === "highway-name-minor" && l.minzoom >= 14),
  "Buildings and street names appear at closer zoom",
);
ok(
  fs.existsSync(path.join(root, "vendor/maplibre/LICENSE.txt")) &&
    fs
      .readFileSync(path.join(root, "sources.html"), "utf8")
      .includes("OpenStreetMap"),
  "Local renderer licence and attribution provided",
);
const simple = app(),
  sw = simple.window,
  sd = sw.document;
const sc = (sel) =>
  sd
    .querySelector(sel)
    .dispatchEvent(new sw.MouseEvent("click", { bubbles: true }));
ok(
  sd.querySelectorAll("#map-scope option").length === 10 &&
    !sd.querySelector("#map-mode-seg"),
  "One district selector replaces duplicate map modes",
);
ok(
  sd.querySelector("#map-search") && !sd.querySelector("#map-more").open,
  "Search available directly on map, extra options collapsed",
);
let si = sd.querySelector("#map-search");
si.value='三医院';si.dispatchEvent(new sw.Event('input'));
ok(sd.querySelector('#map-results [data-open-place=lm_hosp_3]')&&!sd.querySelector('#map-results [data-open-place=hosp_sanjiang]'),'Local hospital abbreviation finds third hospital, not Sanjiang');
si.value = "江油市人民医院";
si.dispatchEvent(new sw.Event("input"));
ok(
  sd.querySelectorAll("#map-results [data-open-place]").length === 1,
  "Map search finds landmarks across district boundaries",
);
si.dispatchEvent(
  new sw.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
);
si.dispatchEvent(
  new sw.KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
);
ok(
  sd.querySelector("#map-info .ic-title").textContent === "江油市人民医院" &&
    sd.querySelector("#map-scope").value === "district:jiangyou" &&
    sd.querySelector("#map-results").hidden,
  "Keyboard search selects point and switches district",
);
ok(
  sd.querySelector("#map-info .ic-acts").children.length === 2 &&
    !sd.querySelector("#map-info .place-more").open,
  "Place card offers two primary actions, secondary info folded",
);
sc("[data-map-cat=school]");
ok(
  sd.querySelectorAll("[data-map-cat][aria-pressed=true]").length === 1 &&
    [...sd.querySelectorAll("#map-canvas [data-lm-id]")].every(
      (el) =>
        D.LANDMARKS.find((l) => l.id === el.dataset.lmId).cat === "school",
    ),
  "Single category selection is predictable",
);
si.value = "盐亭县人民医院";
si.dispatchEvent(new sw.Event("input"));
sc("#map-results [data-open-place]");
ok(
  sd.querySelector("#map-info .ic-title").textContent === "盐亭县人民医院" &&
    sd.querySelector("#map-info .nav-link") &&
    sd.querySelector("#map-info .place-more").textContent.includes("未绘制"),
  "Name-only directory entry has useful detail and navigation without false point",
);
si.value = "zzzzzz";
si.dispatchEvent(new sw.Event("input"));
ok(
  sd.querySelector(".search-empty") && !sd.querySelector("#map-results").hidden,
  "Clear no-result message",
);
si.dispatchEvent(
  new sw.KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
);
ok(
  sd.querySelector("#map-results").hidden &&
    si.getAttribute("aria-expanded") === "false",
  "Escape closes search",
);
ok(
  !sw.localStorage.mianyang_map_v1,
  "Search and reading do not auto-mark familiarity",
);
simple.window.close();
dom.window.close();
console.log(
  "PASS: " + n + " Mianyang district, directory, map and state checks",
);
