import * as THREE from "three";
import { GLTFLoader } from "./vendor/GLTFLoader.js";

// Surface appearance is independent of the coordinate-bearing skin geometry.
function poreTexture() {
  const size = 256,
    pixels = new Uint8Array(size * size * 4);
  let seed = 1729;
  for (let i = 0; i < size * size; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const value = 112 + (seed >>> 26);
    pixels.set([value, value, value, 255], i * 4);
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
function planarUV(geometry, scale = 70, bounds = null) {
  const positions = geometry.attributes.position,
    uv = new Float32Array(positions.count * 2);
  for (let i = 0; i < positions.count; i++) {
    uv[i * 2] = bounds
      ? (positions.getX(i) - bounds.min.x) / (bounds.max.x - bounds.min.x)
      : positions.getX(i) / scale;
    uv[i * 2 + 1] = bounds
      ? (positions.getY(i) - bounds.min.y) / (bounds.max.y - bounds.min.y)
      : positions.getY(i) / scale;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}
function irisTexture() {
  const size = 128,
    pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5 - size / 2) / (size / 2),
        dy = (y + 0.5 - size / 2) / (size / 2),
        r = Math.hypot(dx, dy),
        a = Math.atan2(dy, dx);
      const fiber =
        Math.sin(a * 73 + r * 8) * 0.5 + Math.sin(a * 131 - r * 17) * 0.25;
      const edge = THREE.MathUtils.smoothstep(r, 0.78, 0.98),
        shade = (1 - edge * 0.78) * (1 + fiber * 0.22);
      const rgb = r < 0.31 ? [8, 6, 5] : [78 * shade, 49 * shade, 28 * shade];
      pixels.set([...rgb.map(Math.round), 255], (y * size + x) * 4);
    }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
async function anatomicalEyes() {
  const gltf = await new GLTFLoader().loadAsync("./data/eyes.glb");
  const eyes = gltf.scene,
    irisMap = irisTexture(),
    pupils = [];
  eyes.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.computeVertexNormals();
    if (o.name.startsWith("Sclera"))
      o.material = new THREE.MeshStandardMaterial({
        color: 0xdedbd1,
        roughness: 0.32,
        metalness: 0,
        side: THREE.DoubleSide,
      });
    if (o.name.startsWith("Iris")) {
      o.geometry.computeBoundingBox();
      const bounds = o.geometry.boundingBox;
      planarUV(o.geometry, 1, bounds);
      o.material = new THREE.MeshStandardMaterial({
        map: irisMap,
        roughness: 0.46,
        metalness: 0,
        side: THREE.DoubleSide,
      });
      const pupil = new THREE.Mesh(
        new THREE.CircleGeometry(2.3, 32),
        new THREE.MeshBasicMaterial({ color: 0x080605 }),
      );
      pupil.position.set(
        (bounds.min.x + bounds.max.x) / 2,
        (bounds.min.y + bounds.max.y) / 2,
        bounds.max.z + 0.12,
      );
      pupils.push(pupil);
    }
    if (o.name.startsWith("Cornea"))
      o.material = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.12,
        roughness: 0.07,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        depthWrite: false,
        side: THREE.FrontSide,
      });
  });
  eyes.add(...pupils);
  return eyes;
}
export async function applyHumanAppearance(skin) {
  const pores = poreTexture();
  let appearance;
  try {
    const response = await fetch("./data/skin-appearance.bin");
    if (!response.ok) throw Error("Appearance " + response.status);
    appearance = await response.arrayBuffer();
  } catch (error) {
    console.warn("Using plain skin surface", error);
  }
  skin.traverse((o) => {
    if (!o.isMesh) return;
    const geometry = o.geometry,
      count = geometry.attributes.position.count;
    const valid =
      appearance &&
      appearance.byteLength === 4 + count * 15 &&
      new DataView(appearance).getUint32(0, true) === count;
    if (valid) {
      geometry.setAttribute(
        "normal",
        new THREE.BufferAttribute(
          new Float32Array(appearance, 4, count * 3),
          3,
        ),
      );
      geometry.setAttribute(
        "color",
        new THREE.BufferAttribute(
          new Uint8Array(appearance, 4 + count * 12, count * 3),
          3,
          true,
        ),
      );
    }
    planarUV(geometry);
    o.material = new THREE.MeshStandardMaterial({
      color: valid ? 0xffffff : 0xc4927b,
      vertexColors: !!valid,
      roughness: 0.62,
      metalness: 0,
      bumpMap: pores,
      bumpScale: 0.14,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    o.userData.restingMaterial = o.material;
    o.userData.motionMaterial = o.material.clone();
    o.userData.motionMaterial.bumpMap = null;
  });
  try {
    return await anatomicalEyes();
  } catch (error) {
    console.warn("Eye detail unavailable", error);
    return null;
  }
}

export function browDetail(skin) {
  const ray = new THREE.Raycaster(),
    origin = new THREE.Vector3(),
    direction = new THREE.Vector3(0, 0, -1),
    vertices = [];
  ray.firstHitOnly = true;
  for (const side of [-1, 1])
    for (let strand = 0; strand < 160; strand++) {
      const random = Math.sin(strand * 127.1 + side * 19.3) * 43758.5453,
        r = random - Math.floor(random);
      const t = (strand + r) / 160,
        x = 9 + t * 44,
        arch = 1610 + 6 * Math.sin(t * Math.PI),
        jitter = (r - 0.5) * 2.4;
      for (let segment = 0; segment < 2; segment++)
        for (const step of [segment / 2, (segment + 1) / 2]) {
          origin.set(side * (x + step * 0.7), arch + jitter + step * 1.8, 250);
          ray.set(origin, direction);
          const hit = ray.intersectObject(skin, true)[0];
          if (hit) vertices.push(hit.point.x, hit.point.y, hit.point.z + 0.22);
        }
    }
  return new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute(vertices, 3),
    ),
    new THREE.LineBasicMaterial({
      color: 0x38271e,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
}
