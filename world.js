/* Gimboz Lore Hub - Persistent Real-Time Three.js Cathedral Scroll World */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const canvas = document.getElementById("sanctuary-world");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Renderer & Scene ----------
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const bgColor = new THREE.Color(0x050805);
scene.background = bgColor;
const fog = new THREE.FogExp2(0x050805, 0.036);
scene.fog = fog;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.42;

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.15, 130);

// ---------- Cathedral Atmospheric Lighting ----------
const hemi = new THREE.HemisphereLight(0xc2d8b4, 0x0a0f0a, 0.44);
scene.add(hemi);

const keyDir = new THREE.DirectionalLight(0xffe6bd, 1.45);
keyDir.position.set(-10, 26, 12);
keyDir.castShadow = true;
keyDir.shadow.mapSize.set(1024, 1024);
keyDir.shadow.camera.near = 2;
keyDir.shadow.camera.far = 90;
keyDir.shadow.camera.left = -22;
keyDir.shadow.camera.right = 22;
keyDir.shadow.camera.top = 22;
keyDir.shadow.camera.bottom = -22;
scene.add(keyDir);

// Warm torch lights along Approach Bridge & Nave
const torchPositions = [
  [-2.5, 1.7, 0.0],
  [2.5, 1.7, -10.0],
  [-3.4, 3.4, -15.5],
  [3.4, 3.4, -27.5],
  [-3.4, 3.4, -39.5],
];
const torches = torchPositions.map(([x, y, z], i) => {
  const pl = new THREE.PointLight(0xffb454, 9.0, 18, 1.6);
  pl.position.set(x, y, z);
  scene.add(pl);
  return { light: pl, phase: i * 1.7 };
});

// Council chamber rotunda lighting + central Trapdoor emerald rift
const councilKey = new THREE.PointLight(0xe5c88c, 15, 28, 1.5);
councilKey.position.set(0, 8.6, -48);
scene.add(councilKey);

const councilBackFill = new THREE.PointLight(0xd4b678, 11, 24, 1.5);
councilBackFill.position.set(0, 4.4, -55.0);
scene.add(councilBackFill);

const riftLight = new THREE.PointLight(0x7ae318, 9.5, 20, 1.6);
riftLight.position.set(0, -1.8, -48);
scene.add(riftLight);

// Interactive spotlight that illuminates whichever Council Elder card is hovered
const elderFocusLight = new THREE.PointLight(0x9bff2e, 0, 12, 1.5);
elderFocusLight.position.set(0, 3.6, -48);
scene.add(elderFocusLight);

// Purgatory chasm mid-glow (moody deep emerald, never chalky blowout)
const chasmLight = new THREE.PointLight(0x56c818, 8.5, 20, 1.55);
chasmLight.position.set(0, -11.5, -48);
scene.add(chasmLight);

// Subterranean Reliquary Rembrandt lighting on living 3D Gimboz #1 (matching App 2 sculptural quality!)
const shrineSpot = new THREE.SpotLight(0xffe8c6, 26, 18, Math.PI * 0.34, 0.56, 1.35);
shrineSpot.position.set(-2.3, -18.5, -45.3);
shrineSpot.target.position.set(0, -21.25, -48.0);
shrineSpot.castShadow = true;
shrineSpot.shadow.mapSize.set(1024, 1024);
scene.add(shrineSpot);
scene.add(shrineSpot.target);

const shrineFill = new THREE.PointLight(0xbad2e8, 5.2, 10, 1.6);
shrineFill.position.set(2.4, -20.4, -45.0);
scene.add(shrineFill);

const shrineRim = new THREE.PointLight(0x8dff00, 11.5, 10, 1.55);
shrineRim.position.set(0.5, -20.1, -50.1);
scene.add(shrineRim);

// Soft Ambient Occlusion contact shadow disc under Gimboz #1 + grounded base shadow under FirstEntryAltar
function makeRadialDiscTexture(innerAlpha, midAlpha) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, `rgba(0,0,0,${innerAlpha})`);
  grad.addColorStop(0.55, `rgba(0,0,0,${midAlpha})`);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const altarShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(1.35, 1.2),
  new THREE.MeshBasicMaterial({
    map: makeRadialDiscTexture(0.82, 0.42),
    transparent: true,
    depthWrite: false,
  })
);
altarShadow.rotation.x = -Math.PI / 2;
altarShadow.position.set(0, -21.995, -48.0);
scene.add(altarShadow);

const plinthFloorAO = new THREE.Mesh(
  new THREE.PlaneGeometry(6.8, 6.8),
  new THREE.MeshBasicMaterial({
    map: makeRadialDiscTexture(0.78, 0.36),
    transparent: true,
    depthWrite: false,
  })
);
plinthFloorAO.rotation.x = -Math.PI / 2;
plinthFloorAO.position.set(0, -23.385, -48.0);
scene.add(plinthFloorAO);

// ---------- Volumetric Sanctuary Spores & Embers ----------
function makeBokehTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.65)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const EMBER_COUNT = 240;
const emberPos = new Float32Array(EMBER_COUNT * 3);
const emberColors = new Float32Array(EMBER_COUNT * 3);
const emberSeed = new Float32Array(EMBER_COUNT);
const cLime = new THREE.Color(0x9be31e);
const cGold = new THREE.Color(0xdfb86c);

for (let i = 0; i < EMBER_COUNT; i++) {
  const inChasm = i >= 145;
  if (inChasm) {
    const a = Math.random() * Math.PI * 2;
    const rad = 1.4 + Math.random() * 4.4;
    emberPos[i * 3 + 0] = Math.cos(a) * rad;
    emberPos[i * 3 + 1] = -23.0 + Math.random() * 23.5;
    emberPos[i * 3 + 2] = -48.0 + Math.sin(a) * rad;
  } else {
    emberPos[i * 3 + 0] = (Math.random() - 0.5) * 12.0;
    emberPos[i * 3 + 1] = 0.4 + Math.random() * 9.5;
    emberPos[i * 3 + 2] = 6.0 - Math.random() * 62.0;
  }
  const col = i % 3 === 0 ? cLime : cGold;
  emberColors[i * 3 + 0] = col.r;
  emberColors[i * 3 + 1] = col.g;
  emberColors[i * 3 + 2] = col.b;
  emberSeed[i] = Math.random() * Math.PI * 2;
}
const emberGeo = new THREE.BufferGeometry();
emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPos, 3));
emberGeo.setAttribute("color", new THREE.BufferAttribute(emberColors, 3));
const emberMat = new THREE.PointsMaterial({
  size: 0.14,
  map: makeBokehTexture(),
  vertexColors: true,
  transparent: true,
  opacity: 0.68,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
scene.add(new THREE.Points(emberGeo, emberMat));

// ---------- Load Seam-Free Blender Sanctuary World + Animated 3D Gimboz #1 ----------
const loader = new GLTFLoader();
let worldReady = false;
let gimboReady = false;
let gimboMixer = null;
let gimboGroup = null;
const councilThrones = new Map();
const purgatoryRings = [];

loader.load(
  "assets/sanctuary_world.glb",
  (gltf) => {
    const root = gltf.scene;
    root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.material && o.material.isMeshStandardMaterial) {
          o.material.envMapIntensity = 0.72;
        }
      }
      if (/^CouncilThrone_(\d{2})$/.test(o.name)) {
        const idx = parseInt(o.name.slice(-2), 10);
        councilThrones.set(idx, o);
      }
      if (/^PurgatoryRing_(\d)$/.test(o.name) || /^PurgatoryTrim_(\d)$/.test(o.name)) {
        const idx = parseInt(o.name.slice(-1), 10);
        purgatoryRings.push({ obj: o, speed: (idx % 2 === 0 ? -1 : 1) * (0.04 + idx * 0.01) });
      }
    });
    scene.add(root);
    worldReady = true;
  },
  undefined,
  (e) => console.error("Failed to load sanctuary_world.glb:", e)
);

// Load living animated 3D Gimboz #1 onto FirstEntryAltar (0, -22.0, -48.0)
// Idle weight damped to 0.42 to eliminate arm-through-cape skinning penetration!
Promise.all([
  new Promise((res, rej) => loader.load("assets/gimbo_1.glb", res, undefined, rej)),
  new Promise((res) => loader.load("assets/gimbo-idle.glb", res, undefined, () => res(null))),
])
  .then(([g1, idleGltf]) => {
    const root = g1.scene;
    root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
      }
    });

    gimboGroup = new THREE.Group();
    gimboGroup.name = "FirstEntryGimbo1";
    root.scale.setScalar(1.32);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const center = box.getCenter(new THREE.Vector3());
    root.position.set(-center.x, -box.min.y, -center.z);

    gimboGroup.add(root);
    gimboGroup.position.set(0, -22.0, -48.0);
    scene.add(gimboGroup);

    if (idleGltf && idleGltf.animations && idleGltf.animations[0]) {
      gimboMixer = new THREE.AnimationMixer(root);
      const act = gimboMixer.clipAction(idleGltf.animations[0]);
      act.setLoop(THREE.LoopRepeat, Infinity);
      act.setEffectiveWeight(0.42);
      act.play();
      gimboMixer.update(0.016);
    }
    gimboReady = true;
  })
  .catch((e) => console.error("Failed to load 3D Gimboz #1:", e));

// ---------- Deterministic Section-Locked Scroll Cinematography ----------
// Notice Council has TWO range keyframes (council-top & council-end) so the camera stays inside
// the Council Rotunda framing the 12 stone thrones across the ENTIRE grid height!
const KEYFRAMES = [
  {
    anchorId: "top",
    anchorMode: "top",
    chapterIdx: 0,
    pos: [0.0, 2.9, 5.4],
    look: [0.0, 3.4, -22.0],
    fov: 46,
    fogDensity: 0.032,
    bg: 0x050805,
  },
  {
    anchorId: "record",
    anchorMode: "top",
    chapterIdx: 1,
    pos: [0.0, 3.1, -6.5],
    look: [0.0, 3.8, -32.0],
    fov: 45,
    fogDensity: 0.030,
    bg: 0x050905,
  },
  {
    anchorId: "congregation",
    anchorMode: "top",
    chapterIdx: 2,
    pos: [1.25, 3.8, -22.5],
    look: [0.0, 3.1, -46.0],
    fov: 46,
    fogDensity: 0.028,
    bg: 0x060906,
  },
  {
    anchorId: "council",
    anchorMode: "top",
    chapterIdx: 3,
    pos: [-0.5, 5.1, -37.2],
    look: [0.0, 2.0, -52.5],
    fov: 50,
    fogDensity: 0.025,
    bg: 0x050805,
  },
  {
    anchorId: "council",
    anchorMode: "bottom",
    chapterIdx: 3,
    pos: [0.5, 4.7, -38.4],
    look: [0.0, 1.9, -52.5],
    fov: 50,
    fogDensity: 0.025,
    bg: 0x050805,
  },
  {
    anchorId: "purgatory",
    anchorMode: "top",
    chapterIdx: 4,
    pos: [0.0, 3.3, -44.8],
    look: [0.0, -10.5, -48.0],
    fov: 50,
    fogDensity: 0.044,
    bg: 0x040705,
  },
  {
    anchorId: "missions",
    anchorMode: "top",
    chapterIdx: 5,
    pos: [1.45, -8.4, -46.25],
    look: [0.0, -15.8, -48.0],
    fov: 48,
    fogDensity: 0.044,
    bg: 0x050805,
  },
  {
    anchorId: "first",
    anchorMode: "top",
    chapterIdx: 6,
    pos: [1.55, -20.52, -43.95],
    look: [0.92, -21.22, -48.0],
    fov: 38,
    fogDensity: 0.048,
    bg: 0x050805,
  },
  {
    anchorId: "service",
    anchorMode: "top",
    chapterIdx: 7,
    pos: [2.55, -20.1, -45.6],
    look: [0.0, -21.1, -48.0],
    fov: 42,
    fogDensity: 0.034,
    bg: 0x050805,
  },
  {
    anchorId: "worlds",
    anchorMode: "top",
    chapterIdx: 8,
    pos: [0.0, -14.2, -43.0],
    look: [0.0, -3.5, -48.0],
    fov: 52,
    fogDensity: 0.030,
    bg: 0x050805,
  },
];

const CHAPTER_META = [
  { id: "top", code: "00", label: "THE THRESHOLD" },
  { id: "record", code: "I", label: "THE RECORD OF THE SPLIT" },
  { id: "congregation", code: "II", label: "THE CONGREGATION" },
  { id: "council", code: "III", label: "THE COUNCIL OF TWELVE" },
  { id: "purgatory", code: "IV", label: "PURGATORY" },
  { id: "missions", code: "V", label: "THE TWO MISSIONS" },
  { id: "first", code: "VI", label: "THE FIRST ENTRY" },
  { id: "service", code: "VII", label: "ON SERVICE" },
  { id: "worlds", code: "VIII", label: "THE WORLDS" },
];

let keyframeAnchors = [];
function measureAnchors() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  keyframeAnchors = KEYFRAMES.map((kf, idx) => {
    const el = document.getElementById(kf.anchorId);
    if (!el) return idx / (KEYFRAMES.length - 1);
    if (idx === 0) return 0;
    const rect = el.getBoundingClientRect();
    const top = rect.top + window.scrollY;
    let targetY;
    if (kf.anchorMode === "bottom") {
      // Pin camera inside section until user scrolls past the bottom cards of Council
      targetY = Math.max(top, top + rect.height - window.innerHeight * 0.68);
    } else {
      targetY = Math.max(0, top - window.innerHeight * 0.24);
    }
    return Math.min(1, targetY / maxScroll);
  });
  for (let i = 1; i < keyframeAnchors.length; i++) {
    if (keyframeAnchors[i] <= keyframeAnchors[i - 1] + 0.008) {
      keyframeAnchors[i] = Math.min(1, keyframeAnchors[i - 1] + 0.012);
    }
  }
}

const rig = {
  target: 0,
  smooth: 0,
  activeChapterIdx: 0,
  mouseX: 0,
  mouseY: 0,
  smoothMouseX: 0,
  smoothMouseY: 0,
  hoveredSeat: 0,
};

function computeScrollProgress() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return Math.max(0, Math.min(1, window.scrollY / maxScroll));
}

const navChapterEl = document.getElementById("nav-chapter");
const railFillEl = document.getElementById("rail-fill");
const railDots = Array.from(document.querySelectorAll(".rail-dot"));

function updateChapterChrome(p) {
  let chIdx = 0;
  if (p >= 0.015) {
    for (let i = 1; i < keyframeAnchors.length; i++) {
      if (p >= keyframeAnchors[i] - 0.018) {
        chIdx = KEYFRAMES[i].chapterIdx;
      }
    }
  }
  if (chIdx !== rig.activeChapterIdx) {
    rig.activeChapterIdx = chIdx;
    const ch = CHAPTER_META[chIdx];
    if (navChapterEl) navChapterEl.textContent = `${ch.code} \u00b7 ${ch.label}`;
    railDots.forEach((d, idx) => d.classList.toggle("is-active", idx === chIdx));
  }
  if (railFillEl) railFillEl.style.height = (p * 100).toFixed(2) + "%";
}

window.addEventListener(
  "scroll",
  () => {
    rig.target = computeScrollProgress();
    if (reducedMotion) rig.smooth = rig.target;
  },
  { passive: true }
);

window.addEventListener("pointermove", (e) => {
  rig.mouseX = (e.clientX / window.innerWidth) * 2 - 1;
  rig.mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
});

document.querySelectorAll(".elder[data-seat]").forEach((card) => {
  const seat = parseInt(card.dataset.seat, 10);
  card.addEventListener("mouseenter", () => {
    rig.hoveredSeat = seat;
  });
  card.addEventListener("focusin", () => {
    rig.hoveredSeat = seat;
  });
  card.addEventListener("mouseleave", () => {
    if (rig.hoveredSeat === seat) rig.hoveredSeat = 0;
  });
  card.addEventListener("focusout", () => {
    if (rig.hoveredSeat === seat) rig.hoveredSeat = 0;
  });
});

// Sample blended keyframe at normalized progress p
const tmpPos = new THREE.Vector3();
const tmpLook = new THREE.Vector3();
const tmpColA = new THREE.Color();
const tmpColB = new THREE.Color();
const tmpThroneWorld = new THREE.Vector3();

function sampleWorldAt(p) {
  let segIdx = 0;
  for (let i = 0; i < keyframeAnchors.length - 1; i++) {
    if (p >= keyframeAnchors[i]) segIdx = i;
  }
  const a0 = keyframeAnchors[segIdx];
  const a1 = keyframeAnchors[segIdx + 1] ?? 1;
  const localT = a1 > a0 ? Math.max(0, Math.min(1, (p - a0) / (a1 - a0))) : 0;
  const s = localT * localT * (3 - 2 * localT);

  const cA = KEYFRAMES[segIdx];
  const cB = KEYFRAMES[Math.min(KEYFRAMES.length - 1, segIdx + 1)];

  const portrait = window.innerWidth / Math.max(1, window.innerHeight) < 0.85;
  const mobileFovBoost = portrait ? 9 : 0;
  const inFirstEntry = cA.chapterIdx === 6 || (cB.chapterIdx === 6 && s > 0.65);

  const rawPosX = THREE.MathUtils.lerp(cA.pos[0], cB.pos[0], s);
  const rawLookX = THREE.MathUtils.lerp(cA.look[0], cB.look[0], s);
  tmpPos.set(
    portrait ? (inFirstEntry ? 0.16 : rawPosX * 0.45) : rawPosX,
    THREE.MathUtils.lerp(cA.pos[1], cB.pos[1], s) + (portrait && inFirstEntry ? -0.35 : 0),
    THREE.MathUtils.lerp(cA.pos[2], cB.pos[2], s) + (portrait && inFirstEntry ? 1.15 : 0)
  );
  tmpLook.set(
    portrait ? 0.0 : rawLookX,
    THREE.MathUtils.lerp(cA.look[1], cB.look[1], s) + (portrait && inFirstEntry ? -0.85 : 0),
    THREE.MathUtils.lerp(cA.look[2], cB.look[2], s)
  );
  const fov = THREE.MathUtils.lerp(cA.fov, cB.fov, s) + mobileFovBoost;
  const fogD = THREE.MathUtils.lerp(cA.fogDensity, cB.fogDensity, s);
  tmpColA.setHex(cA.bg);
  tmpColB.setHex(cB.bg);
  bgColor.copy(tmpColA).lerp(tmpColB, s);
  fog.color.copy(bgColor);
  fog.density = fogD;

  return { fov };
}

function handleResize() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
  measureAnchors();
}
window.addEventListener("resize", handleResize);

measureAnchors();
rig.target = computeScrollProgress();
rig.smooth = rig.target;
updateChapterChrome(rig.smooth);

window.addEventListener("load", () => {
  measureAnchors();
  rig.target = computeScrollProgress();
});

// ---------- Main Render Loop ----------
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (reducedMotion) {
    rig.smooth = rig.target;
  } else {
    rig.smooth += (rig.target - rig.smooth) * (1 - Math.exp(-7.5 * dt));
  }
  updateChapterChrome(rig.smooth);

  rig.smoothMouseX += (rig.mouseX - rig.smoothMouseX) * Math.min(1, dt * 3.5);
  rig.smoothMouseY += (rig.mouseY - rig.smoothMouseY) * Math.min(1, dt * 3.5);

  const { fov } = sampleWorldAt(rig.smooth);
  if (Math.abs(camera.fov - fov) > 0.05) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  const px = reducedMotion ? 0 : rig.smoothMouseX * 0.28 + Math.sin(t * 0.35) * 0.07;
  const py = reducedMotion ? 0 : rig.smoothMouseY * 0.14 + Math.cos(t * 0.28) * 0.04;

  // Hovering a Council elder warms their 3D stone throne & focuses the rotunda camera gently
  if (rig.hoveredSeat > 0 && councilThrones.has(rig.hoveredSeat)) {
    const throne = councilThrones.get(rig.hoveredSeat);
    throne.getWorldPosition(tmpThroneWorld);
    elderFocusLight.position.set(tmpThroneWorld.x, tmpThroneWorld.y + 2.8, tmpThroneWorld.z);
    elderFocusLight.color.setHex(rig.hoveredSeat === 12 ? 0x8dff00 : 0xffd275);
    elderFocusLight.intensity += (26 - elderFocusLight.intensity) * Math.min(1, dt * 6);
    if (rig.activeChapterIdx === 3) {
      tmpLook.lerp(tmpThroneWorld.clone().add(new THREE.Vector3(0, 1.5, 0)), 0.32);
    }
  } else {
    elderFocusLight.intensity += (0 - elderFocusLight.intensity) * Math.min(1, dt * 5);
  }

  camera.position.set(tmpPos.x + px, tmpPos.y + py, tmpPos.z);
  camera.lookAt(tmpLook);

  torches.forEach(({ light, phase }) => {
    light.intensity = 8.8 + Math.sin(t * 4.9 + phase) * 1.0 + Math.cos(t * 8.1 + phase) * 0.45;
  });
  riftLight.intensity = 9.5 + Math.sin(t * 2.2) * 1.4;
  chasmLight.intensity = 8.5 + Math.cos(t * 1.8) * 1.2;

  if (!reducedMotion) {
    for (let i = 0; i < purgatoryRings.length; i++) {
      purgatoryRings[i].obj.rotation.y += purgatoryRings[i].speed * dt;
    }
    const ep = emberGeo.attributes.position;
    for (let i = 0; i < EMBER_COUNT; i++) {
      let y = ep.getY(i) + dt * 0.30;
      if (i >= 145 && y > 1.2) y = -23.0;
      else if (i < 145 && y > 10.2) y = 0.3;
      ep.setY(i, y);
      ep.setX(i, ep.getX(i) + Math.sin(t * 0.5 + emberSeed[i]) * dt * 0.06);
    }
    ep.needsUpdate = true;
  }

  if (gimboMixer) {
    gimboMixer.update(dt);
  }
  if (gimboGroup && !reducedMotion) {
    gimboGroup.rotation.y = Math.sin(t * 0.42) * 0.32;
  }

  renderer.render(scene, camera);
}
animate();

window.__LORE_WORLD__ = {
  getState: () => ({
    worldReady,
    gimboReady,
    scrollTarget: rig.target,
    scrollSmooth: rig.smooth,
    activeChapter: CHAPTER_META[rig.activeChapterIdx]?.id,
    cameraPos: camera.position.toArray().map((n) => +n.toFixed(2)),
    thronesFound: councilThrones.size,
  }),
  jumpToChapter: (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "instant" });
      measureAnchors();
      rig.target = computeScrollProgress();
      rig.smooth = rig.target;
      updateChapterChrome(rig.smooth);
    }
  },
};
