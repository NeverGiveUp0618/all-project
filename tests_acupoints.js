// Data integrity checks for the 3D learning atlas. Browser interactions are verified separately.
const fs = require("fs");
const path = require("path");
const assert = require("assert/strict");
const root = path.join(__dirname, "yishi/acupoints");
const read = (name) =>
  JSON.parse(fs.readFileSync(path.join(root, "data", name + ".json")));
const data = read("points"),
  supplement = read("supplement"),
  channels = read("channels");
const points = data.points;
const codes = new Set(points.map((p) => p.code));
assert.equal(codes.size, 361);
assert.equal(points.length, 670);
const expected = {
  LU: 11,
  LI: 20,
  ST: 45,
  SP: 21,
  HT: 9,
  SI: 19,
  BL: 67,
  KI: 27,
  PC: 9,
  TE: 23,
  GB: 44,
  LR: 14,
  GV: 28,
  CV: 24,
};
for (const [channel, count] of Object.entries(expected)) {
  assert.equal(
    new Set(points.filter((p) => p.meridian === channel).map((p) => p.code))
      .size,
    count,
    channel,
  );
}
assert.equal(supplement.points.length, 52);
assert.equal(supplement.points.find((p) => p.name === "印堂").code, "GV24+");
assert.equal(supplement.points.filter((p) => p.meridian === "EX").length, 51);
const expectedExtras =
  "四神聪 当阳 鱼腰 太阳 耳尖 球后 上迎香 内迎香 聚泉 海泉 金津玉液 翳明 安眠 牵正 新设 颈百劳 血压点 提托 子宫 定喘 夹脊 胃脘下俞 接脊 痞根 腰宜 腰眼 十七椎 肩前 肘尖 二白 中泉 中魁 大骨空 小骨空 腰痛点 外劳宫 八邪 四缝 十宣 髋骨 鹤顶 百虫窝 内膝眼 胆囊 阑尾 内踝尖 外踝尖 八风 里内庭 独阴 气端".split(
    " ",
  );
assert.deepEqual(
  supplement.points
    .filter((p) => p.meridian === "EX")
    .map((p) => p.name)
    .sort(),
  expectedExtras.sort(),
);
assert.equal(
  new Set([...codes, ...supplement.points.map((p) => p.code)]).size,
  413,
);
assert.equal(
  channels.reduce((n, c) => n + c[2], 0),
  413,
);
for (const p of points)
  assert.ok(p.pos.length === 3 && p.pos.every(Number.isFinite), p.id);
for (const p of supplement.points) {
  assert.ok(p.estimated, p.name + " must be distinguished as approximate");
  assert.ok(
    p.positions.length &&
      p.positions.every((v) => v.length === 3 && v.every(Number.isFinite)),
    p.name,
  );
}
const group = (name) => supplement.points.find((p) => p.name === name);
assert.equal(group("夹脊").positions.length * 2, 34);
assert.equal(group("四神聪").positions.length, 4);
assert.equal(group("十宣").positions.length * 2, 10);
assert.equal(group("气端").positions.length * 2, 10);
for (const name of ["内迎香", "聚泉", "海泉", "金津玉液"])
  assert.ok(group(name).internal);
const glb = fs.readFileSync(path.join(root, "data/skin.glb"));
assert.equal(glb.toString("ascii", 0, 4), "glTF");
assert.equal(glb.readUInt32LE(4), 2);
assert.equal(glb.readUInt32LE(8), glb.length);
for (const file of [
  "vendor/three.module.js",
  "vendor/three.core.js",
  "vendor/OrbitControls.js",
  "vendor/GLTFLoader.js",
  "vendor/BufferGeometryUtils.js",
  "appearance.js",
  "data/eyes.glb",
  "data/skin-appearance.bin",
  "data/skin-appearance.json",
  "vendor/LICENSE",
  "vendor/mesh-bvh.js",
  "vendor/mesh-bvh.LICENSE",
  "data/LICENSE",
  "data/ATTRIBUTIONS.md",
  "sources.html",
])
  assert.ok(fs.existsSync(path.join(root, file)), file);
assert.ok(
  fs
    .readFileSync(path.join(root, "vendor/GLTFLoader.js"), "utf8")
    .includes("from './BufferGeometryUtils.js'"),
);
console.log(
  "PASS: 413 unique entries, all standard counts and 51 extra names, group multiplicity, internal projections, valid GLB and local licenses/assets.",
);

const appearance = read("skin-appearance");
const bytes = fs.readFileSync(path.join(root, "data/skin-appearance.bin"));
const crypto = require("crypto");
assert.equal(
  appearance.sourceSkinSHA256,
  crypto.createHash("sha256").update(glb).digest("hex"),
);
assert.equal(bytes.readUInt32LE(0), 28271);
assert.equal(bytes.length, 4 + 28271 * 15);
for (let offset = 4; offset < 4 + 28271 * 12; offset += 4)
  assert.ok(Number.isFinite(bytes.readFloatLE(offset)));
const eyes = fs.readFileSync(path.join(root, "data/eyes.glb"));
assert.equal(eyes.readUInt32LE(8), eyes.length);
const eyeJSON = JSON.parse(
  eyes.toString("utf8", 20, 20 + eyes.readUInt32LE(12)),
);
assert.equal(eyeJSON.nodes.length, 6);
assert.deepEqual(
  new Set(eyeJSON.nodes.map((n) => n.name.split(".")[0])),
  new Set(["Sclera", "Iris", "Cornea"]),
);
console.log(
  "PASS: appearance matches original geometry, finite baked normals, six original eye meshes and complete local assets.",
);
