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
  if (scope) w.localStorage.setItem("mianyang_scope_v1", scope);
  if (saved) w.localStorage.setItem("mianyang_map_v1", saved);
  for (const f of ["geo_data.js", "data.js", "app.js"])
    w.eval(fs.readFileSync(path.join(root, f), "utf8"));
  return dom;
}
const dom = app(),
  w = dom.window,
  d = w.document,
  D = w.MIANYANG_DATA,
  G = w.MIANYANG_GEO;
let n = 0;
const ok = (condition, message) => {
  assert.ok(condition, message);
  n++;
};
const click = (selector) => {
  const el = d.querySelector(selector);
  assert.ok(el, "Missing " + selector);
  el.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
};
const stored = () => JSON.parse(w.localStorage.getItem("mianyang_map_v1"));
ok(
  D.DISTRICTS.length === 9 && D.URBAN_ZONES.length === 8,
  "Nine districts and eight informal zones",
);
ok(
  new Set(D.DISTRICTS.map((x) => x.id)).size === 9 &&
    Object.keys(G.shapes).length === 9,
  "Unique district shapes",
);
ok(
  D.QUIZ_ITEMS.length === 17 &&
    new Set(D.QUIZ_ITEMS.map((x) => x.mode + ":" + x.target)).size === 17,
  "Every district/zone has a quiz",
);
ok(
  G.urban.roads.length > 30 &&
    new Set(G.urban.rivers.map((x) => x.name)).size === 3,
  "Roads and three independently traced rivers",
);
ok(
  D.LANDMARKS.length === 55 && D.LANDMARK_CATS.length === 6,
  "55 landmarks across six layers",
);
ok(
  D.LANDMARKS.every(
    (l) =>
      l.lon > 104 &&
      l.lon < 106 &&
      l.lat > 31 &&
      l.lat < 32 &&
      (l.zone === null || D.URBAN_ZONES.some((z) => z.id === l.zone)) &&
      D.LANDMARK_CATS.some((c) => c.id === l.cat),
  ),
  "All pin coordinates and references valid",
);
ok(
  D.DISTRICTS.every(
    (x) =>
      G.shapes[x.id] &&
      /M/.test(G.shapes[x.id].d) &&
      !G.shapes[x.id].d.includes("NaN"),
  ),
  "All geometry paths finite",
);
ok(
  !D.DISTRICTS.find((x) => x.id === "youxian").spots.some((s) =>
    s.includes("两弹城"),
  ) && D.DISTRICTS.find((x) => x.id === "zitong").spots.includes("中国两弹城"),
  "Two-bomb city assigned to Zitong",
);
ok(
  d.querySelectorAll("#map-canvas [data-urban-id]").length === 8,
  "Default main-city map renders",
);
ok(
  !w.localStorage.getItem("mianyang_map_v1"),
  "Opening does not auto-mark familiarity",
);
ok(
  D.LANDMARKS.filter((l) => l.cat === "school").length === 15 &&
    D.LANDMARKS.filter((l) => l.cat === "hosp").length === 8,
  "Schools and hospitals distinguish campuses",
);
ok(
  D.LANDMARKS.filter((l) => l.focusFucheng).length === 52 &&
    D.LIFE_AREAS.length === 6,
  "Entire Fucheng focus with six memory groups",
);
const changeScope = (value) => {
  const el = d.getElementById("map-scope");
  el.value = value;
  el.dispatchEvent(new w.Event("change"));
};
changeScope("area:north");
ok(
  d.querySelector("#map-info .ic-title").textContent.includes("西南科技大学") &&
    d.querySelectorAll("#map-canvas [data-lm-id]").length === 4,
  "North scope selects matching campus and four reference pins",
);
ok(
  w.localStorage.mianyang_scope_v1 === "area:north",
  "Scope preference persists",
);
changeScope("fucheng");
click("[data-tab=zones]");
ok(
  d.querySelectorAll("#zones-grid .local-guides").length === 2 &&
    d.querySelectorAll("#zones-grid .zitem").length === 12,
  "Six area guides and six name confusion cards",
);
click("[data-locate-lm=sch_mzsy]");
ok(
  d.querySelector("#map-info .ic-title").textContent.includes("实验学校") &&
    !w.localStorage.mianyang_map_v1,
  "Locating school does not auto mark",
);
click("#map-info [data-place-known]");
ok(
  stored().placeKnown.sch_mzsy && Object.keys(stored().known).length === 0,
  "Manual landmark familiarity is separate from regional progress",
);
click("[data-tab=places]");
d.getElementById("place-search").value = "绵中";
d.getElementById("place-search").dispatchEvent(new w.Event("input"));
ok(
  !!d.querySelector("#places-grid [data-locate-lm=sch_mianzhong]") &&
    !!d.querySelector("#places-grid [data-locate-lm=sch_mzsy]"),
  "Alias search finds both similarly named schools",
);
click("#place-clear");
click("[data-tab=map]");
click("[data-map-mode=city]");
ok(
  d.querySelectorAll("#map-canvas [data-city-id]").length === 9,
  "Switch to full prefecture",
);
click("#map-canvas [data-city-id=zitong]");
ok(
  d.querySelector("#map-info .ic-title").textContent === "梓潼县",
  "Click region opens detail",
);
ok(
  !d.querySelector("#map-info .ic-top .ic-p"),
  "Detail paragraphs outside flex heading",
);
ok(
  d
    .querySelector("#map-info .nav-link")
    .href.includes("uri.amap.com/search?keyword="),
  "External navigation searches names",
);
click("#map-info [data-toggle-known]");
ok(stored().known["city:zitong"], "Explicit familiarity persists");
click("[data-tab=places]");
const input = d.getElementById("place-search");
input.value = "涪城万达";
input.dispatchEvent(new w.Event("input"));
ok(
  d.querySelectorAll("#places-grid .zitem").length === 1,
  "Search filters places",
);
click("[data-locate-lm=lm_fcwanda]");
ok(
  d.querySelector("#view-map").classList.contains("active") &&
    d.querySelector("#map-info .ic-title").textContent.includes("涪城万达"),
  "Locate opens selected pin",
);
click("[data-tab=quiz]");
click("[data-quiz-start]");
ok(
  !d.querySelector("#quiz-map-canvas .map-lbl"),
  "Quiz hides names before answer",
);
let q = D.QUIZ_ITEMS.find(
  (x) => x.q === d.querySelector(".quiz-q").textContent,
);
let wrong = [...d.querySelectorAll("#quiz-map-canvas .map-poly")].find(
  (el) => (el.dataset.cityId || el.dataset.urbanId) !== q.target,
);
wrong.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
ok(
  stored().quizDone === 1 && Object.keys(stored().quizWrong).length === 1,
  "Wrong answer stored",
);
click("#quiz-map-canvas .map-poly");
ok(stored().quizDone === 1, "Double click cannot count twice");
ok(
  d.querySelectorAll("#quiz-map-canvas .map-lbl").length >= 8 &&
    d.querySelector(".quiz-fb.err"),
  "Answer reveals correct name and outline",
);
for (let i = 0; i < 7; i++) {
  click("[data-quiz-next]");
  q = D.QUIZ_ITEMS.find((x) => x.q === d.querySelector(".quiz-q").textContent);
  click(
    "#quiz-map-canvas [data-" +
      (q.mode === "city" ? "city" : "urban") +
      '-id="' +
      q.target +
      '"]',
  );
}
click("[data-quiz-next]");
ok(
  stored().quizDone === 8 &&
    stored().quizRight === 7 &&
    d.querySelector(".quiz-q").textContent.includes("7 / 8"),
  "Round score persisted",
);
click("[data-quiz-wrong]");
q = D.QUIZ_ITEMS.find((x) => x.q === d.querySelector(".quiz-q").textContent);
click(
  "#quiz-map-canvas [data-" +
    (q.mode === "city" ? "city" : "urban") +
    '-id="' +
    q.target +
    '"]',
);
ok(
  Object.keys(stored().quizWrong).length === 0,
  "Correct retry removes wrong item",
);
click("[data-quiz-next]");
click("[data-quiz-start]");
// Return to the quiz landing without changing the saved regional answer history.
click("[data-tab=map]");
click("[data-tab=quiz]");
// The local start button lives on the initial landing, so use a fresh app with old progress.
const localDom = app(w.localStorage.mianyang_map_v1),
  lw = localDom.window,
  ld = lw.document;
const lc = (sel) =>
  ld
    .querySelector(sel)
    .dispatchEvent(new lw.MouseEvent("click", { bubbles: true }));
const ls = () => JSON.parse(lw.localStorage.mianyang_map_v1);
lc("[data-tab=quiz]");
lc("[data-local-start]");
let lp = D.LANDMARKS.find((l) =>
  ld.querySelector(".quiz-q").textContent.includes("“" + l.name + "”"),
);
let bad = [...ld.querySelectorAll("[data-local-answer]")].find(
  (b) => b.dataset.localAnswer !== lp.localArea,
);
lc('[data-local-answer="' + bad.dataset.localAnswer + '"]');
ok(
  ls().quizDone === 10 && ls().quizWrong["place:" + lp.id],
  "Local wrong answer adds to shared stats and its own mistake pool",
);
lc("[data-local-answer]");
ok(ls().quizDone === 10, "Local answers count once");
for (let i = 1; i < 8; i++) {
  lc("[data-local-next]");
  lp = D.LANDMARKS.find((l) =>
    ld.querySelector(".quiz-q").textContent.includes("“" + l.name + "”"),
  );
  lc('[data-local-answer="' + lp.localArea + '"]');
}
lc("[data-local-next]");
ok(
  ld.querySelector(".quiz-q").textContent.includes("7 / 8"),
  "Local round completes with score",
);
lc("[data-local-wrong]");
lp = D.LANDMARKS.find((l) =>
  ld.querySelector(".quiz-q").textContent.includes("“" + l.name + "”"),
);
lc('[data-local-answer="' + lp.localArea + '"]');
ok(
  Object.keys(ls().quizWrong).length === 0 &&
    Object.keys(ls().placeKnown).length === 1,
  "Retry clears local error without automatically marking places",
);
localDom.window.close();
const second = app(w.localStorage.mianyang_map_v1);
ok(
  second.window.document
    .getElementById("zones-progress-txt")
    .textContent.includes("1 / 17"),
  "Familiarity survives reload",
);
second.window.close();
const scopedReload=app(null,'area:north');
ok(scopedReload.window.document.querySelector('#map-info .ic-title').textContent.includes('西南科技大学'), 'Reloaded scope has matching selected landmark');
scopedReload.window.close();
const westReload=app(null,'area:west');
ok(westReload.window.document.querySelector('#map-canvas [data-lm-id=lm_fcwanda]'), 'Reloaded west scope enables selected shopping anchor layer');
westReload.window.close();
const malformed = app(
  '{"known":null,"quizDone":-5,"quizRight":20,"quizWrong":null}',
);
ok(
  malformed.window.document.querySelector("#map-canvas svg"),
  "Malformed state does not break startup",
);
malformed.window.close();
ok(
  fs
    .readFileSync(path.join(root, "sources.html"), "utf8")
    .includes("OpenStreetMap") &&
    fs.existsSync(path.join(root, "osm-vectors.json")),
  "Data attribution and derived vectors provided",
);
dom.window.close();
console.log(
  "PASS: " + n + " Mianyang data, map, navigation, learning and quiz checks",
);
