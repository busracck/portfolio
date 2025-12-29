import * as THREE from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";

/* ================= GLOBAL ================= */
let scene, camera, renderer;
let mixer, model;
let waveAction, jumpAction, idleAction;
let targetRotationY = 0;
let dustParticles = [];
let headBone = null;
let lookTime = 0;



/* ================= SCENE ================= */
scene = new THREE.Scene();

const textureLoader = new THREE.TextureLoader();
const bgTexture = textureLoader.load("textures/bg.jpg");
bgTexture.colorSpace = THREE.SRGBColorSpace;
scene.background = bgTexture;

/* ================= CAMERA ================= */
camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(0, 1.7, 4);
camera.lookAt(0, 1.3, 0);

/* ================= RENDERER ================= */
renderer = new THREE.WebGLRenderer({
  canvas: document.getElementById("three"),
  antialias: true,
  alpha: true
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);

/* ================= LIGHT ================= */
scene.add(new THREE.AmbientLight(0xffffff, 0.7));

const frontLight = new THREE.DirectionalLight(0xffffff, 0.8);
frontLight.position.set(0, 3, 4);
scene.add(frontLight);

// Koyu alanları dolduran yumuşak ışık
const fillLight = new THREE.DirectionalLight(0xfff2e5, 0.6);
fillLight.position.set(-2, 1.5, 2);
scene.add(fillLight);



/* ================= LOAD FBX ================= */
const loader = new FBXLoader();
let loadedCount = 0;

function ready() {
  loadedCount++;
  if (loadedCount === 3) startSequence();
}

loader.load("models/Wave.fbx", (obj) => {
  model = obj;
  model.scale.set(0.01, 0.01, 0.01);
  model.position.y = -0.35;
  scene.add(model);

  // 👀 HEAD BONE BUL (DOĞRU YER)
  model.traverse((child) => {
    if (
      child.isBone &&
      child.name.toLowerCase().includes("head")
    ) {
      headBone = child;
    }
  });

  mixer = new THREE.AnimationMixer(model);


  waveAction = mixer.clipAction(obj.animations[0]);
  waveAction.setLoop(THREE.LoopOnce);
  waveAction.clampWhenFinished = true;
  waveAction.play();

  ready();

  loader.load("models/Jumping.fbx", (jumpObj) => {
    jumpAction = mixer.clipAction(jumpObj.animations[0]);
    jumpAction.setLoop(THREE.LoopRepeat, 3); // 🔁 3 KERE
    jumpAction.clampWhenFinished = true;
    jumpAction.timeScale = 0.8;
    ready();
  });

  loader.load("models/Idle.fbx", (idleObj) => {
    idleAction = mixer.clipAction(idleObj.animations[0]);
    idleAction.setLoop(THREE.LoopRepeat);
    ready();
  });
});


/* ================= SEQUENCE ================= */
function startSequence() {
  const waveTime = waveAction.getClip().duration * 1000;

  setTimeout(() => {
    waveAction.stop();
    jumpAction.reset().play();

    const jumpTime =
      (jumpAction.getClip().duration * 3 * 1000) /
      (jumpAction.timeScale || 1);

    setTimeout(() => {
      jumpAction.stop();
      idleAction.reset().play();
    }, jumpTime);

  }, waveTime);
}

/* ================= MOUSE ================= */
window.addEventListener("mousemove", (e) => {
  const x = (e.clientX / window.innerWidth) * 2 - 1;
  targetRotationY = THREE.MathUtils.clamp(
    Math.sign(x) * Math.pow(Math.abs(x), 0.5) * 0.8,
    -0.8,
    0.8
  );
});

/* ================= LOOP ================= */
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const dt = clock.getDelta();
  if (mixer) mixer.update(dt);

  // MODEL SAĞ-SOL DÖNÜŞ
  if (model) {
    model.rotation.y = THREE.MathUtils.lerp(
      model.rotation.y,
      targetRotationY,
      0.15
    );
  }

  // 👀 IDLE'DA ETRAFA BAKMA / DÜŞÜNME
  if (headBone && idleAction?.isRunning()) {
    lookTime += dt;
    headBone.rotation.y = Math.sin(lookTime * 0.6) * 0.3;
  }

  renderer.render(scene, camera);
}


animate();

/* ================= RESIZE ================= */
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});


function createDust() {
  const count = 40;

  const geometry = new THREE.BufferGeometry();
  const positions = [];

  for (let i = 0; i < count; i++) {
    positions.push(
      (Math.random() - 0.5) * 0.6,  // X
      -0.4 + Math.random() * 0.05, // Y (ayak hizası)
      (Math.random() - 0.5) * 0.6  // Z
    );
  }

  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );

  const material = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.05,
    transparent: true,
    opacity: 0.8
  });

  const points = new THREE.Points(geometry, material);
  points.position.copy(model.position);

  scene.add(points);

  dustParticles.push({
    mesh: points,
    life: 1.2
  });
}

const glowTexture = new THREE.TextureLoader().load("textures/glow.png");

function addLampGlow(x, y, z) {
  const material = new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0xffd27d,
    transparent: true,
    opacity: 0.6,
    depthWrite: false
  });

  const sprite = new THREE.Sprite(material);
  sprite.position.set(x, y, z);
  sprite.scale.set(1.2, 1.2, 1.2);
  scene.add(sprite);
}

// örnek konumlar
addLampGlow(-1.5, 1.2, -2);
addLampGlow(1.5, 1.2, -2);

const spot = new THREE.SpotLight(0xffffff, 1.2);
spot.position.set(0, 3, 3);
spot.target.position.set(0, 1, 0);
spot.angle = Math.PI / 6;
spot.penumbra = 0.4;
scene.add(spot);
scene.add(spot.target);


// KARAKTER VURGUSU
const keyLight = new THREE.SpotLight(0xffffff, 1.9);
keyLight.position.set(0.5, 3, 3);
keyLight.target.position.set(0, 1.2, 0);
keyLight.angle = Math.PI / 7;
keyLight.penumbra = 0.5;
keyLight.decay = 2;

scene.add(keyLight);
scene.add(keyLight.target);
