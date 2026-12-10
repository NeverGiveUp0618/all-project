import * as THREE from "three";
import { applyHumanAppearance, browDetail } from "./appearance.js?v=87";
import { OrbitControls } from "./vendor/OrbitControls.js";
import { GLTFLoader } from "./vendor/GLTFLoader.js";
import { computeBoundsTree, acceleratedRaycast } from "./vendor/mesh-bvh.js";
const $ = (id) => document.getElementById(id),
  KEY = "yishi_acu_study_v1";
const colors = [
  "#287b77",
  "#5b8881",
  "#bc5b45",
  "#9a8259",
  "#9b555b",
  "#b68851",
  "#647d9d",
  "#545985",
  "#b55d75",
  "#8d70a1",
  "#6f8e4e",
  "#477b58",
  "#845b49",
  "#287f86",
  "#bb8b3c",
];
let records = [],
  channels = [],
  selected = null,
  filter = "",
  subset = "",
  mode = "learn",
  question = null,
  answered = false,
  score = { correct: 0, total: 0 },
  scene,
  camera,
  renderer,
  controls,
  skin,
  instanced,
  markers = [],
  lines = [],
  ready = false;
let learned = new Set(),
  mistakes = new Set(),
  quizStats = { correct: 0, total: 0 };
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
  learned = new Set(Array.isArray(saved.learned) ? saved.learned : []);
  mistakes = new Set(Array.isArray(saved.mistakes) ? saved.mistakes : []);
  quizStats = saved.quiz || quizStats;
} catch {}
function save() {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        version: 1,
        learned: [...learned],
        mistakes: [...mistakes],
        quiz: quizStats,
        updated: new Date().toISOString(),
      }),
    );
  } catch {
    $("progress-text").title = "浏览器存储不可用，本次记忆仅保留至关闭页面";
  }
}
const channelName = (c) => channels.find((x) => x[0] === c)?.[1] || c;
const color = (c) =>
  colors[
    Math.max(
      0,
      channels.findIndex((x) => x[0] === c),
    )
  ];
const byCode = (c) => records.find((x) => x.code === c);
function visibleRecords() {
  const q = $("search").value.trim().toLowerCase().replace(/\s+/g, "");
  return records.filter(
    (p) =>
      (!filter || p.meridian === filter) &&
      (!q ||
        (
          p.name +
          (p.code === "TE11" ? "清冷渊" : "") +
          p.code +
          p.pinyin +
          channelName(p.meridian)
        )
          .toLowerCase()
          .replace(/\s+/g, "")
          .includes(q)) &&
      (!subset ||
        (subset === "unlearned" ? !learned.has(p.code) : mistakes.has(p.code))),
  );
}
function region(p) {
  if (p.region) return p.region;
  const [x, y, z] = p.positions[0];
  if (y > 1500) return "头面与颈项";
  if (Math.abs(x) > 200 && y < 900) return "腕手部";
  if (Math.abs(x) > 180 && y > 900) return "肩臂部";
  if (y < 150) return "踝足部";
  if (y < 480) return "膝与小腿";
  if (y < 850) return "髋与大腿";
  return z < 0 ? "背腰部" : "胸腹部";
}
function renderList() {
  const visible = visibleRecords();
  $("point-list").replaceChildren();
  for (const p of visible) {
    const b = document.createElement("button");
    b.className = "point-row" + (selected?.code === p.code ? " active" : "");
    b.dataset.code = p.code;
    b.setAttribute("aria-label", `${p.code} ${p.name}`);
    const dot = document.createElement("span");
    dot.className = "channel-dot";
    dot.style.background = color(p.meridian);
    const text = document.createElement("span");
    const name = document.createElement("strong");
    name.textContent = mode === "quiz" ? "•••" : p.name;
    const small = document.createElement("small");
    small.textContent =
      mode === "quiz"
        ? channelName(p.meridian)
        : p.code + " · " + channelName(p.meridian);
    text.append(name, small);
    const state = document.createElement("span");
    state.className = "state";
    state.textContent = learned.has(p.code) ? "✓" : "";
    b.append(dot, text, state);
    b.onclick = () => {
      if (mode === "quiz") return;
      selectPoint(p);
      if (innerWidth <= 650)
        $("viewport").scrollIntoView({ behavior: "smooth", block: "start" });
    };
    $("point-list").append(b);
  }
  if (!visible.length)
    $("point-list").innerHTML =
      '<p class="empty">没有匹配的穴位，试试清空搜索或切换筛选。</p>';
  $("result-count").textContent = `显示 ${visible.length}`;
  $("progress-text").textContent = `已记 ${learned.size} / 413`;
  $("progress").value = learned.size;
  updateMarkers();
}
function neighbors(p) {
  const group = records.filter((x) => x.meridian === p.meridian);
  const i = group.indexOf(p);
  return [group[i - 1], group[i + 1]].filter(Boolean);
}
function selectPoint(p, { focus = true } = {}) {
  selected = p;
  renderDetail();
  renderList();
  if (ready && focus) focusPoint();
}
function renderDetail() {
  if (!selected) return;
  const p = selected;
  const detail = $("detail");
  detail.replaceChildren();
  const code = document.createElement("div");
  code.className = "point-code";
  code.textContent = p.code;
  const name = document.createElement("h2");
  name.className = "point-name";
  name.textContent = p.name;
  const py = document.createElement("div");
  py.className = "pinyin";
  py.textContent = p.pinyin || "经外奇穴 · 名称记忆";
  const badge = document.createElement("span");
  badge.className = "badge";
  badge.textContent = channelName(p.meridian);
  detail.append(code, name, py, badge);
  function fact(title, text) {
    const div = document.createElement("div");
    div.className = "fact";
    const b = document.createElement("b");
    b.textContent = title;
    div.append(b, document.createTextNode(text));
    detail.append(div);
  }
  fact(
    "空间线索",
    `${region(p)} · ${p.positions.length > 2 ? "一名多点的穴位组" : p.positions.length === 2 ? "左右成对" : "正中 / 单点"}${p.internal ? " · 内部穴投影" : ""}`,
  );
  if (p.hint) fact("记忆提示", p.hint);
  else
    fact(
      "记忆方法",
      "先在人体上找出大致区域，再沿所属经络对照相邻穴名。放大模型后换个方向回忆。",
    );
  const near = neighbors(p);
  if (near.length) {
    fact("相邻条目", near.map((n) => `${n.name} ${n.code}`).join(" ↔ "));
    const wrap = document.createElement("div");
    wrap.className = "neighbors";
    for (const n of near) {
      const b = document.createElement("button");
      b.textContent = n.name + " →";
      b.onclick = () => selectPoint(n);
      wrap.append(b);
    }
    detail.append(wrap);
  }
  if (p.estimated) {
    const note = document.createElement("p");
    note.className = "estimate-note";
    note.textContent = p.internal
      ? "本点位于口鼻内部，模型仅作体表投影，不能据此确定实际位置。"
      : "本站补充的近似示意坐标；穴位组的分点仅作布局记忆。准确位置和姿势请核对国标。";
    detail.append(note);
  }
  const done = document.createElement("button");
  done.id = "mark-learned";
  done.className = "learn-button" + (learned.has(p.code) ? " done" : "");
  done.textContent = learned.has(p.code)
    ? "✓ 已记住 · 点此撤销"
    : "＋ 标记为已记住";
  done.onclick = () => {
    learned.has(p.code) ? learned.delete(p.code) : learned.add(p.code);
    save();
    renderDetail();
    renderList();
  };
  detail.append(done);
  const link = document.createElement("a");
  link.href = "sources.html";
  link.textContent = "核对收录标准与定位边界 ↗";
  link.style.cssText =
    "display:block;font-size:11px;margin-top:16px;color:#81917e";
  detail.append(link);
}
function setMode(next) {
  mode = next;
  $("show-names").disabled = next === "quiz";
  $("name-labels").hidden = next === "quiz" || !$("show-names").checked;
  if (next === "quiz") $("point-label").hidden = true;
  $("detail").hidden = next === "quiz";
  $("quiz").hidden = next !== "quiz";
  $("learn-mode").classList.toggle("active", next === "learn");
  $("quiz-mode").classList.toggle("active", next === "quiz");
  if (next === "quiz") newQuestion();
  else {
    question = null;
    renderDetail();
    renderList();
  }
}
function newQuestion() {
  const pool = visibleRecords();
  answered = false;
  if (!pool.length) {
    question = null;
    $("quiz").innerHTML =
      '<p class="quiz-prompt">当前筛选没有可练穴位，请切换经络或清空搜索。</p>';
    renderList();
    return;
  }
  question = pool[Math.floor(Math.random() * pool.length)];
  selected = question;
  const distractors = records
    .filter((p) => p.code !== question.code && p.name !== question.name)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);
  const options = [question, ...distractors].sort(() => Math.random() - 0.5);
  $("quiz").innerHTML =
    `<div class="point-code">看位置，想穴名</div><h2 class="point-name">这是哪一穴？</h2><div class="quiz-score">本轮 ${score.correct} / ${score.total} · 累计 ${quizStats.correct} / ${quizStats.total}</div><p class="quiz-prompt">观察红色高亮的位置，选择对应穴名。<br>可旋转人体，查看另一侧。</p><div class="answers"></div><div id="quiz-feedback"></div><button id="quiz-next" hidden>下一题 →</button>`;
  if (question.estimated) {
    const note = document.createElement("p");
    note.className = "estimate-note";
    note.textContent = "补充示意题：结合文字线索记忆。" + question.hint;
    $("quiz").querySelector(".answers").before(note);
  }
  for (const p of options) {
    const b = document.createElement("button");
    b.textContent = p.name;
    b.dataset.answer = p.code;
    b.onclick = () => answer(p, b);
    $("quiz").querySelector(".answers").append(b);
  }
  $("quiz-next").onclick = newQuestion;
  renderList();
  focusPoint();
}
function answer(p, button) {
  if (answered || !question) return;
  answered = true;
  score.total++;
  quizStats.total++;
  const correct = p.code === question.code;
  if (correct) {
    score.correct++;
    quizStats.correct++;
    mistakes.delete(question.code);
  } else {
    mistakes.add(question.code);
    button.classList.add("wrong");
  }
  for (const b of $("quiz").querySelectorAll("[data-answer]")) {
    b.disabled = true;
    if (b.dataset.answer === question.code) b.classList.add("correct");
  }
  $("quiz-feedback").textContent =
    (correct ? "答对了。" : "再记一次：") +
    question.name +
    " " +
    question.code +
    "，" +
    channelName(question.meridian) +
    "。" +
    (question.estimated ? "本穴位置为补充示意。" : "");
  $("quiz-next").hidden = false;
  $("quiz").querySelector(".quiz-score").textContent =
    "本轮 " +
    score.correct +
    " / " +
    score.total +
    " · 累计 " +
    quizStats.correct +
    " / " +
    quizStats.total;
  save();
  updateMarkers();
}
function filterChanged() {
  filter = $("channel").value;
  if (mode === "quiz") newQuestion();
  else {
    renderList();
    const list = visibleRecords();
    if (list.length && !list.includes(selected))
      selectPoint(list[0], { focus: false });
  }
  $("scene-title").textContent = filter ? channelName(filter) : "全身经穴";
}
for (const id of ["all", "unlearned", "mistakes"])
  $(id).onclick = () => {
    subset = id === "all" ? "" : id;
    for (const other of ["all", "unlearned", "mistakes"])
      $(other).classList.toggle("active", other === id);
    filterChanged();
  };
$("search").oninput = filterChanged;
$("channel").onchange = filterChanged;
$("learn-mode").onclick = () => setMode("learn");
$("quiz-mode").onclick = () => setMode("quiz");
$("browse").onclick = () => {
  $("search").scrollIntoView({ behavior: "smooth", block: "center" });
  $("search").focus({ preventScroll: true });
};
$("help").onclick = () => {
  $("instructions").hidden = !$("instructions").hidden;
  $("help").setAttribute("aria-expanded", String(!$("instructions").hidden));
};
let destination = null;
let requestScene = () => {};
function moveCamera(position, target) {
  destination = {
    position: position.clone(),
    target: target.clone(),
    fromPosition: camera.position.clone(),
    fromTarget: controls.target.clone(),
    started: performance.now(),
  };
  requestScene();
}
function view(direction) {
  if (!ready) return;
  const target = controls.target.clone();
  const distance = camera.position.distanceTo(target);
  const vectors = {
    front: [0, 0, 1],
    back: [0, 0, -1],
    left: [1, 0, 0],
    right: [-1, 0, 0],
  };
  moveCamera(
    target
      .clone()
      .add(new THREE.Vector3(...vectors[direction]).multiplyScalar(distance)),
    target,
  );
  document
    .querySelectorAll("[data-view]")
    .forEach((b) => b.classList.toggle("active", b.dataset.view === direction));
}
function focusPoint() {
  if (!ready || !selected) return;
  const p = new THREE.Vector3(...selected.positions[0]);
  let outward =
    Math.abs(p.x) > 180 || p.y > 1500
      ? new THREE.Vector3(p.x, 0, p.z)
      : new THREE.Vector3(0, 0, p.z >= 0 ? 1 : -1);
  if (p.y < 12) outward.set(0, -1, 0.2);
  if (outward.length() < 1) outward.set(0, 0, 1);
  outward.normalize();
  if (p.y > 1670) outward.y = 0.65;
  const distance =
    p.y < 150 || Math.abs(p.x) > 200 ? 300 : p.y > 1500 ? 420 : 660;
  moveCamera(p.clone().add(outward.multiplyScalar(distance)), p);
}
$("focus").onclick = focusPoint;
$("reset").onclick = () => {
  if (ready)
    moveCamera(new THREE.Vector3(0, 900, 2600), new THREE.Vector3(0, 850, 0));
};
document
  .querySelectorAll("[data-view]")
  .forEach((b) => (b.onclick = () => view(b.dataset.view)));
$("lines").onchange = updateMarkers;
try {
  $("show-names").checked = localStorage.getItem("yishi_acu_labels_v1") !== "0";
} catch {}
$("show-names").onchange = () => {
  const enabled = $("show-names").checked;
  requestScene();
  $("name-labels").hidden = !enabled || mode === "quiz";
  if (!enabled) $("point-label").hidden = true;
  try {
    localStorage.setItem("yishi_acu_labels_v1", enabled ? "1" : "0");
  } catch {}
};
let labelRevision = 0;
function updateMarkers() {
  labelRevision++;
  requestScene();
  if (!instanced) return;
  const visible = new Set(visibleRecords().map((p) => p.code));
  const dummy = new THREE.Object3D();
  markers.forEach((m, i) => {
    const chosen = selected?.code === m.record.code;
    const show = mode === "quiz" ? chosen : visible.has(m.record.code);
    dummy.position.copy(m.position);
    dummy.scale.setScalar(show ? (chosen ? 6.5 : 3.4) : 0);
    dummy.updateMatrix();
    instanced.setMatrixAt(i, dummy.matrix);
    instanced.setColorAt(
      i,
      new THREE.Color(
        chosen
          ? "#bd4a36"
          : m.record.estimated
            ? "#b17b26"
            : color(m.record.meridian),
      ),
    );
  });
  instanced.instanceMatrix.needsUpdate = true;
  if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
  for (const l of lines)
    l.visible =
      mode !== "quiz" &&
      $("lines").checked &&
      (!filter || l.userData.meridian === filter);
}
async function init3D(meridians) {
  try {
    const viewport = $("viewport");
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    const restingRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    let currentRatio = restingRatio;
    let interacting = false,
      lastMotionTime = -Infinity;
    renderer.setPixelRatio(restingRatio);
    renderer.setClearColor(0, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    viewport.prepend(renderer.domElement);
    renderer.domElement.setAttribute(
      "aria-label",
      "可旋转的三维人体；也可以使用穴位目录选择穴位",
    );
    renderer.domElement.setAttribute("role", "img");
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(43, 1, 1, 12000);
    camera.position.set(0, 900, 2600);
    controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 850, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.18;
    controls.minDistance = 100;
    controls.maxDistance = 5500;
    controls.enablePan = true;
    controls.addEventListener("start", () => {
      destination = null;
      interacting = true;
      lastMotionTime = performance.now();
      requestScene();
    });
    const previousPosition = camera.position.clone();
    const previousRotation = camera.quaternion.clone();
    controls.addEventListener("change", () => {
      if (
        previousPosition.distanceToSquared(camera.position) > 0.25 ||
        1 - Math.abs(previousRotation.dot(camera.quaternion)) > 1e-8
      ) {
        lastMotionTime = performance.now();
      }
      previousPosition.copy(camera.position);
      previousRotation.copy(camera.quaternion);
      requestScene();
    });
    controls.addEventListener("end", () => {
      interacting = false;
      lastMotionTime = performance.now();
      requestScene();
    });
    scene.add(new THREE.HemisphereLight(0xfff2e0, 0x6b7a79, 1.15));
    const key = new THREE.DirectionalLight(0xfff3e5, 2.2);
    key.position.set(-800, 1800, 1400);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xdce8ff, 1.2);
    fill.position.set(800, 800, -1000);
    scene.add(fill);
    const frontFill = new THREE.DirectionalLight(0xffe9dc, 0.4);
    frontFill.position.set(200, 1300, 1800);
    scene.add(frontFill);
    const gltf = await new GLTFLoader().loadAsync("./data/skin.glb");
    skin = gltf.scene;
    const eyes = await applyHumanAppearance(skin);
    if (eyes) scene.add(eyes);
    // Build once: surface picking and label occlusion no longer scan all 50k triangles.
    skin.traverse((o) => {
      if (!o.isMesh) return;
      computeBoundsTree.call(o.geometry, { indirect: true });
      o.raycast = acceleratedRaycast;
    });
    scene.add(skin);
    skin.updateMatrixWorld(true);
    scene.add(browDetail(skin));
    // Supplemental points are visibly approximate; snap to nearest mesh vertex so markers remain on this body's exterior.
    let vertexArray;
    skin.traverse((o) => {
      if (o.isMesh) vertexArray = o.geometry.attributes.position.array;
    });
    for (const rec of records) {
      for (const raw of rec.positions) {
        const position = new THREE.Vector3(...raw);
        if (rec.estimated && vertexArray) {
          let min = Infinity,
            best = 0;
          for (let j = 0; j < vertexArray.length; j += 3) {
            const d =
              (vertexArray[j] - position.x) ** 2 +
              (vertexArray[j + 1] - position.y) ** 2 +
              (vertexArray[j + 2] - position.z) ** 2;
            if (d < min) {
              min = d;
              best = j;
            }
          }
          position.set(
            vertexArray[best],
            vertexArray[best + 1],
            vertexArray[best + 2],
          );
          raw.splice(0, 3, position.x, position.y, position.z);
        }
        markers.push({ record: rec, position });
      }
    }
    instanced = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 10, 8),
      new THREE.MeshBasicMaterial(),
      markers.length,
    );
    instanced.frustumCulled = false;
    scene.add(instanced);
    for (const [meridian, obj] of Object.entries(meridians.meridians)) {
      for (const arr of Object.values(obj.lines)) {
        for (const segment of arr) {
          const line = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(
              segment.points.map((p) => new THREE.Vector3(...p)),
            ),
            new THREE.LineBasicMaterial({
              color: color(meridian),
              transparent: true,
              opacity: 0.55,
            }),
          );
          line.userData.meridian = meridian;
          lines.push(line);
          scene.add(line);
        }
      }
    }
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(300, 302, 96),
      new THREE.MeshBasicMaterial({
        color: 0xabb9a1,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.4,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -4;
    scene.add(ring);
    const raycaster = new THREE.Raycaster(),
      pointer = new THREE.Vector2();
    let down = null;
    renderer.domElement.addEventListener("pointerdown", (e) => {
      down = { x: e.clientX, y: e.clientY };
    });
    renderer.domElement.addEventListener("pointerup", (e) => {
      if (
        mode === "quiz" ||
        !down ||
        Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6
      )
        return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        (-(e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(instanced);
      if (!hits.length) return;
      const body = raycaster.intersectObject(skin, true)[0];
      const hit = hits.find((h) => !body || h.distance < body.distance + 10);
      if (hit) selectPoint(markers[hit.instanceId].record);
    });
    const resize = () => {
      const w = viewport.clientWidth,
        h = viewport.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      requestScene();
    };
    new ResizeObserver(resize).observe(viewport);
    resize();
    ready = true;
    $("loading").hidden = true;
    document.body.dataset.ready = "true";
    updateMarkers();
    const label = $("point-label");
    const projected = new THREE.Vector3();
    const labelPosition = new THREE.Vector3();
    const labelRay = new THREE.Raycaster();
    labelRay.firstHitOnly = true;
    let labelVisible = false;
    const nameLayer = $("name-labels");
    let lastNameState = "";
    const nameVector = new THREE.Vector3();
    const nameRay = new THREE.Raycaster();
    nameRay.firstHitOnly = true;
    const nameNodes = new Map();
    function nearestPosition(point, target) {
      let best = point.positions[0],
        bestDistance = Infinity;
      for (const pos of point.positions) {
        const distance =
          (pos[0] - camera.position.x) ** 2 +
          (pos[1] - camera.position.y) ** 2 +
          (pos[2] - camera.position.z) ** 2;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = pos;
        }
      }
      return target.set(...best);
    }
    function renderNames() {
      const enabled = $("show-names").checked && mode !== "quiz";
      nameLayer.hidden = !enabled;
      if (!enabled) return;
      const state = [
        camera.position.toArray().map((n) => n.toFixed(1)),
        camera.quaternion.toArray().map((n) => n.toFixed(4)),
        labelRevision,
        viewport.clientWidth,
        viewport.clientHeight,
        filter,
        subset,
        $("search").value,
        selected?.code,
      ].join("|");
      if (state === lastNameState) return;
      lastNameState = state;
      for (const node of nameNodes.values()) node.hidden = true;
      const boxes = [];
      if (selected) {
        nameVector.set(...selected.positions[0]).project(camera);
        boxes.push({
          x: (nameVector.x * 0.5 + 0.5) * viewport.clientWidth - 72,
          y: (-nameVector.y * 0.5 + 0.5) * viewport.clientHeight - 42,
          w: 144,
          h: 32,
        });
      }
      const available = visibleRecords();
      // Give the selected channel priority without piling names on top of each other.
      available.sort(
        (a, b) =>
          Number(b.meridian === selected?.meridian) -
          Number(a.meridian === selected?.meridian),
      );
      for (const point of available) {
        if (point.code === selected?.code) continue;
        nearestPosition(point, nameVector);
        const nearest = nameVector.clone();
        nameVector.project(camera);
        if (
          nameVector.z > 1 ||
          Math.abs(nameVector.x) > 0.97 ||
          Math.abs(nameVector.y) > 0.97
        )
          continue;
        const x = (nameVector.x * 0.5 + 0.5) * viewport.clientWidth + 8;
        const y = (-nameVector.y * 0.5 + 0.5) * viewport.clientHeight - 10;
        const box = { x, y, w: point.name.length * 11 + 6, h: 18 };
        if (
          x + box.w > viewport.clientWidth ||
          y < 0 ||
          y + 18 > viewport.clientHeight
        )
          continue;
        if (
          boxes.some(
            (b) =>
              x < b.x + b.w + 3 &&
              x + box.w + 3 > b.x &&
              y < b.y + b.h + 2 &&
              y + 20 > b.y,
          )
        )
          continue;
        const position = nearest;
        const direction = position.clone().sub(camera.position);
        const distance = direction.length();
        nameRay.set(camera.position, direction.normalize());
        const hit = nameRay.intersectObject(skin, true)[0];
        if (hit && hit.distance < distance - 5) continue;
        boxes.push(box);
        if (point.code === selected?.code) continue;
        let span = nameNodes.get(point.code);
        if (!span) {
          span = document.createElement("span");
          span.className = "acu-name-label";
          span.dataset.code = point.code;
          span.textContent = point.name;
          nameNodes.set(point.code, span);
          nameLayer.append(span);
        }
        span.hidden = false;
        span.style.left = x + "px";
        span.style.top = y + "px";
      }
    }
    // Warm both skin variants before interaction, so the first gesture does not compile a shader.
    skin.traverse((o) => {
      if (o.isMesh && o.userData.motionMaterial)
        o.material = o.userData.motionMaterial;
    });
    renderer.compile(scene, camera);
    skin.traverse((o) => {
      if (o.isMesh && o.userData.restingMaterial)
        o.material = o.userData.restingMaterial;
    });
    renderer.compile(scene, camera);
    let frame = null;
    function render() {
      frame = null;
      if (document.hidden) return;
      if (destination) {
        const progress = Math.min(
          1,
          (performance.now() - destination.started) / 420,
        );
        const eased = 1 - (1 - progress) ** 3;
        camera.position.lerpVectors(
          destination.fromPosition,
          destination.position,
          eased,
        );
        controls.target.lerpVectors(
          destination.fromTarget,
          destination.target,
          eased,
        );
        if (progress === 1) destination = null;
      }
      const changed = controls.update();
      const moving =
        interacting ||
        !!destination ||
        performance.now() - lastMotionTime < 180;
      const ratio = moving ? Math.min(restingRatio, 1) : restingRatio;
      if (ratio !== currentRatio) {
        currentRatio = ratio;
        renderer.setPixelRatio(ratio);
      }
      skin.traverse((o) => {
        if (o.isMesh && o.userData.restingMaterial) {
          o.material = moving
            ? o.userData.motionMaterial
            : o.userData.restingMaterial;
        }
      });
      renderer.render(scene, camera);
      if (moving) {
        // Keep the gesture path free of label layout and occlusion work.
        nameLayer.hidden = true;
        label.hidden = true;
      } else {
        renderNames();
        if (selected && mode !== "quiz" && $("show-names").checked) {
          nearestPosition(selected, labelPosition);
          const direction = projected.copy(labelPosition).sub(camera.position);
          const distance = direction.length();
          labelRay.set(camera.position, direction.normalize());
          const obstruction = labelRay.intersectObject(skin, true)[0];
          labelVisible = !obstruction || obstruction.distance >= distance - 8;
          projected.copy(labelPosition).project(camera);
          label.hidden = !(
            labelVisible &&
            projected.z < 1 &&
            Math.abs(projected.x) < 1 &&
            Math.abs(projected.y) < 1
          );
          label.textContent = selected.name + " · " + selected.code;
          label.style.left =
            (projected.x * 0.5 + 0.5) * viewport.clientWidth + "px";
          label.style.top =
            (-projected.y * 0.5 + 0.5) * viewport.clientHeight + "px";
        } else label.hidden = true;
      }
      if (changed || moving) requestScene();
    }
    requestScene = () => {
      if (frame === null) frame = requestAnimationFrame(render);
    };
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) requestScene();
    });
    window.addEventListener("pageshow", requestScene);
    requestScene();
    renderer.domElement.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      cancelAnimationFrame(frame);
      $("webgl-error").hidden = false;
    });
  } catch (error) {
    console.error(error);
    $("loading").hidden = true;
    $("webgl-error").hidden = false;
    document.body.dataset.ready = "fallback";
  }
}
async function start() {
  try {
    const files = await Promise.all(
      ["points", "supplement", "channels", "meridians"].map(async (name) => {
        const r = await fetch("./data/" + name + ".json");
        if (!r.ok) throw Error(name + " " + r.status);
        return r.json();
      }),
    );
    const [data, extra, ch, meridians] = files;
    channels = ch;
    const grouped = new Map();
    for (const p of data.points) {
      if (!grouped.has(p.code))
        grouped.set(p.code, {
          name: p.code === "TE11" ? "清泠渊" : p.name_zh,
          pinyin: p.name_pinyin,
          code: p.code,
          meridian: p.meridian,
          positions: [],
          estimated: false,
        });
      grouped.get(p.code).positions.push([...p.pos]);
    }
    records = [...grouped.values()];
    for (const p of extra.points) {
      const positions = p.positions.map((x) => [...x]);
      if (p.mirror)
        positions.push(...p.positions.map(([x, y, z]) => [-x, y, z]));
      records.push({ ...p, positions });
    }
    records.sort(
      (a, b) =>
        channels.findIndex((x) => x[0] === a.meridian) -
          channels.findIndex((x) => x[0] === b.meridian) ||
        (a.code === "GV24+" ? 24.5 : parseFloat(a.code.replace(/\D/g, ""))) -
          (b.code === "GV24+" ? 24.5 : parseFloat(b.code.replace(/\D/g, ""))),
    );
    const valid = new Set(records.map((x) => x.code));
    learned = new Set([...learned].filter((x) => valid.has(x)));
    mistakes = new Set([...mistakes].filter((x) => valid.has(x)));
    for (const [code, name, count] of channels) {
      const o = document.createElement("option");
      o.value = code;
      o.textContent = `${name} · ${count}`;
      $("channel").append(o);
    }
    selected = byCode("ST36");
    renderList();
    renderDetail();
    await init3D(meridians);
    window.ACU_ATLAS = {
      get records() {
        return records;
      },
      get markers() {
        return markers;
      },
      get selected() {
        return selected?.code;
      },
      get ready() {
        return ready;
      },
      get quiz() {
        return { code: question?.code, answered };
      },
      select: (code) => selectPoint(byCode(code)),
    };
  } catch (error) {
    console.error(error);
    $("loading").textContent = "资料加载失败，请刷新重试。";
  }
}
start();
