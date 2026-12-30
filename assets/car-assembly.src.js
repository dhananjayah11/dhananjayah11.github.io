// Source of car-assembly.js. Rebuild with:
//   esbuild car-assembly.src.js --bundle --minify --format=iife --loader:.glb=binary --outfile=car-assembly.js
// Model: "Car Concept" (c) 2024 Darmstadt Graphics Group GmbH, by Eric Chadwick, CC BY 4.0.
// Modified: logos and material variants removed, compressed.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import modelBytes from "./car.glb";

// [name pattern, x (outwards from the centre line), y (up), z (forward), delay]
const EXPLODE = [
  [/^Wheel.*Rim/, 1.25, 0, 0, 0.1],
  [/^Wheel.*BrakeDisc/, 0.8, 0, 0, 0.2],
  [/^Wheel.*BrakePad/, 0.55, 0.3, 0, 0.25],
  [/^Wheel/, 1.85, 0, 0, 0],
  [/^BodyDoor.WindowGasket/, 1.55, 0.75, 0, 0.1],
  [/^BodyDoor.Window/, 1.55, 0.45, 0, 0.1],
  [/^BodyDoor.MirrorColor1/, 2.1, 0.65, 0.2, 0.05],
  [/^BodyDoor.MirrorColor2/, 2.1, 0.35, 0.2, 0.05],
  [/^BodyDoor.Mirror/, 2.1, 0.5, -0.15, 0.05],
  [/^BodyDoor.Handle/, 2.1, 0.1, -0.2, 0.05],
  [/^BodyDoor.Color2/, 1.8, -0.2, 0, 0],
  [/^BodyDoor/, 1.55, 0, 0, 0.05],
  [/^InteriorDoor.0[1]/, 1.15, 0, 0, 0.15],
  [/^InteriorDoor.0[2]/, 0.95, 0, 0, 0.2],
  [/^InteriorDoor/, 0.75, 0.1, 0, 0.25],
  [/^BodyRoofPanel/, 0, 2.05, 0, 0],
  [/^InteriorCage/, 0, 1.6, 0, 0.1],
  [/^BodyWindshieldWipersBase/, 0, 1.25, 1.0, 0.05],
  [/^BodyWindshieldWipers/, 0, 1.45, 1.1, 0],
  [/^BodyWindshieldGasket/, 0, 1.0, 0.75, 0.1],
  [/^BodyWindshield/, 0, 1.25, 0.65, 0.05],
  [/^BodyPillars/, 0, 1.05, 0, 0.15],
  [/^InteriorPillar/, 0, 0.85, -0.2, 0.2],
  [/^BodyHoodTopgrill/, 0, 1.4, 1.1, 0],
  [/^BodyHoodInterior02/, 0, 1.2, 1.1, 0.05],
  [/^BodyHoodInterior01/, 0, 0.55, 1.05, 0.15],
  [/^BodyHoodUnder/, 0, -0.2, 1.6, 0.1],
  [/^BodyHeadlights/, 0, 0.15, 1.8, 0.05],
  [/^BodyHood/, 0, 0.95, 1.1, 0.05],
  [/^Engine/, 0, 0.35, 0.85, 0.3],
  [/^InteriorRearHatch/, 0, 1.15, -0.8, 0.1],
  [/^InteriorRearPanels/, 0, 0.25, -0.75, 0.2],
  [/^BodyRearPanels/, 0, 0.4, -1.3, 0.1],
  [/^BodyRearwindow/, 0, 1.35, -1.3, 0],
  [/^BodyWindowsRear/, 0, 1.05, -0.55, 0.1],
  [/^BodyTaillightsPanels/, 0, 0.35, -1.85, 0.05],
  [/^BodyTaillights/, 0, 0.25, -2.15, 0],
  [/^BodyTurnsignals/, 0, 0.6, -2.05, 0],
  [/^License/, 0, -0.1, -2.1, 0],
  [/^InteriorSeatsColor1/, 0, 0.8, 0, 0.2],
  [/^InteriorSeatsColor2/, 0, 0.55, 0, 0.25],
  [/^InteriorSeatsFrame1/, 0, 0.3, 0, 0.3],
  [/^InteriorSeatsFrame2/, 0, 0.1, 0, 0.35],
  [/^InteriorSteeringWheel|^InteriorSteeringEmblem/, 0, 0.95, -0.15, 0.2],
  [/^InteriorSteering/, 0, 0.75, 0.25, 0.3],
  [/^InteriorDashSides/, 0, 0.6, 0.4, 0.25],
  [/^InteriorDashMid/, 0, 0.35, 0.55, 0.3],
  [/^InteriorPedal/, 0, 0.2, 0.3, 0.35],
  [/^InteriorMid/, 0, 0.1, 0, 0.35],
  [/^InteriorFloormats/, 0, -0.2, 0, 0.35],
  [/^InteriorFloor/, 0, -0.45, 0, 0.3],
  [/^BodyPanelsColor2/, 0, -0.7, 0, 0.15],
  [/^Axles/, 0, -0.95, 0, 0.2],
  [/^BodyUnderside/, 0, -1.25, 0, 0.1],
];

const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

// Assemble, separate, orbit 145° to the side view, rejoin, then finish the circle.
const PERIOD = 24, START = -55, ORBIT = 145;
function stateAt(seconds) {
  const t = seconds % PERIOD;
  const amount = t < 15 ? smooth((t - 2) / 4) : 1 - smooth((t - 15) / 4);
  const angle = START + ORBIT * smooth((t - 7) / 5) + (360 - ORBIT) * smooth((t - 19) / 5);
  return { amount, angle };
}

function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const gradient = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  gradient.addColorStop(0, "rgba(20,35,45,.4)");
  gradient.addColorStop(1, "rgba(20,35,45,0)");
  g.fillStyle = gradient;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

window.initCarAssembly = async function (demo) {
  const canvas = demo.querySelector("canvas");
  const toggle = demo.querySelector(".assembly-toggle");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(3, 6, 4);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(28, 16 / 10, 0.1, 100);

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.parseAsync(modelBytes.slice().buffer, "");
  const car = gltf.scene;
  scene.add(car);
  car.updateMatrixWorld(true);

  const meshes = [];
  car.traverse(o => { if (o.isMesh) meshes.push(o); });
  const parts = meshes.map(mesh => {
    let node = mesh;
    while (node.parent && !node.userData.name) node = node.parent;
    const name = node.userData.name || "";
    const box = new THREE.Box3().setFromObject(mesh);
    const side = Math.sign(box.getCenter(new THREE.Vector3()).x);
    const rule = EXPLODE.find(r => r[0].test(name)) || [null, 0, 0, 0, 0];
    const material = mesh.material;
    if (material.name === "Glass") {
      Object.assign(material, { transparent: true, opacity: 0.38, depthWrite: false, roughness: 0.05 });
      material.color.set(0x8fb6c8);
    }
    return { mesh, box, offset: new THREE.Vector3(side * rule[1], rule[2], rule[3]), delay: rule[4] };
  });
  parts.forEach(p => { car.attach(p.mesh); p.home = p.mesh.position.clone(); });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);

  const bounds = new THREE.Box3(), moved = new THREE.Box3(), shift = new THREE.Vector3();
  const corners = Array.from({ length: 8 }, () => new THREE.Vector3());
  const centre = new THREE.Vector3(), toCamera = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  let elapsed = 0, previous = null, frame = null, dragAngle = 0, dragX = null, visible = true;
  let playing = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function draw() {
    const { amount, angle } = stateAt(elapsed);
    bounds.makeEmpty();
    const boxes = parts.map(p => {
      const e = smooth((amount - p.delay) / (1 - p.delay));
      shift.copy(p.offset).multiplyScalar(e);
      p.mesh.position.copy(p.home).add(shift);
      moved.copy(p.box).translate(shift);
      bounds.union(moved);
      return moved.clone();
    });

    bounds.getCenter(centre);
    const a = THREE.MathUtils.degToRad(angle + dragAngle);
    const elevation = THREE.MathUtils.degToRad(17);
    toCamera.set(Math.sin(a) * Math.cos(elevation), Math.sin(elevation), Math.cos(a) * Math.cos(elevation));
    right.set(Math.cos(a), 0, -Math.sin(a));
    up.crossVectors(toCamera, right);

    // Smallest distance at which every part stays inside the view.
    const tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.92;
    const tanX = tanY * camera.aspect;
    let distance = 0;
    for (const box of boxes) {
      corners.forEach((c, i) => {
        c.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(centre);
        const depth = c.dot(toCamera);
        distance = Math.max(distance, Math.abs(c.dot(right)) / tanX + depth, Math.abs(c.dot(up)) / tanY + depth);
      });
    }
    camera.position.copy(toCamera).multiplyScalar(distance).add(centre);
    camera.lookAt(centre);

    shadow.position.set(centre.x, bounds.min.y - 0.02, centre.z);
    shadow.scale.set((bounds.max.x - bounds.min.x) * 1.2, (bounds.max.z - bounds.min.z) * 1.15, 1);
    renderer.render(scene, camera);
  }

  function resize() {
    const width = canvas.clientWidth;
    if (!width) return;
    const height = Math.round(width * (width < 520 ? 0.8 : 0.625));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    draw();
  }

  function step(now) {
    if (previous !== null) elapsed += Math.min(now - previous, 100) / 1000;
    previous = now;
    draw();
    frame = requestAnimationFrame(step);
  }
  function update() {
    cancelAnimationFrame(frame);
    previous = null;
    if (playing && visible) frame = requestAnimationFrame(step);
    toggle.textContent = playing ? "Pause animation" : "Play animation";
  }

  const resizer = new ResizeObserver(resize);
  resizer.observe(canvas);
  const watcher = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); });
  watcher.observe(canvas);
  const release = () => {
    if (canvas.isConnected) return;
    window.removeEventListener("hashchange", release);
    cancelAnimationFrame(frame);
    resizer.disconnect();
    watcher.disconnect();
    renderer.dispose();
    renderer.forceContextLoss();
  };
  window.addEventListener("hashchange", release);

  toggle.addEventListener("click", () => { playing = !playing; update(); });
  canvas.addEventListener("pointerdown", e => { dragX = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", e => {
    if (dragX === null) return;
    dragAngle -= (e.clientX - dragX) * 0.4;
    dragX = e.clientX;
    if (!playing) draw();
  });
  for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => { dragX = null; });

  toggle.disabled = false;
  resize();
  update();
  demo.dataset.parts = parts.length;
  // Lets a frame be inspected at a chosen time.
  demo.seek = seconds => { playing = false; update(); elapsed = seconds; draw(); };
};
