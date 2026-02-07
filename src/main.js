import * as THREE from 'three';
import { createTerrain, getWorldHeight, TERRAIN_SIZE } from './terrain.js';
import { createOcean, createLakeWater, animateOcean } from './water.js';
import { populateVegetation } from './vegetation.js';
import { initRapier, createPhysicsWorld, createTerrainCollider, createPlayerBody } from './physics.js';
import { FirstPersonControls } from './controls.js';

async function main() {
  // ============ RAPIER INIT (must be first - loads WASM) ============
  const RAPIER = await initRapier();

  // ============ SCENE SETUP ============
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.FogExp2(0x87ceeb, 0.006);

  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 500);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  document.body.appendChild(renderer.domElement);

  // ============ LIGHTING ============
  const ambientLight = new THREE.AmbientLight(0x6688cc, 0.5);
  scene.add(ambientLight);

  const sunLight = new THREE.DirectionalLight(0xffeedd, 1.5);
  sunLight.position.set(60, 80, 40);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 0.5;
  sunLight.shadow.camera.far = 250;
  sunLight.shadow.camera.left = -120;
  sunLight.shadow.camera.right = 120;
  sunLight.shadow.camera.top = 120;
  sunLight.shadow.camera.bottom = -120;
  scene.add(sunLight);

  const hemisphereLight = new THREE.HemisphereLight(0x88bbff, 0x445522, 0.4);
  scene.add(hemisphereLight);

  // ============ TERRAIN ============
  const terrain = createTerrain();
  scene.add(terrain.mesh);

  // ============ WATER ============
  const ocean = createOcean(TERRAIN_SIZE);
  scene.add(ocean);

  const lakes = createLakeWater(TERRAIN_SIZE);
  lakes.forEach(lake => scene.add(lake));

  // ============ VEGETATION ============
  populateVegetation(scene);

  // ============ SKY / CLOUDS ============
  function createClouds() {
    const cloudGroup = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.7,
      roughness: 1,
      flatShading: true,
    });

    for (let i = 0; i < 30; i++) {
      const cloud = new THREE.Group();
      const puffCount = 3 + Math.floor(Math.random() * 4);

      for (let j = 0; j < puffCount; j++) {
        const size = 3 + Math.random() * 5;
        const geo = new THREE.SphereGeometry(size, 7, 5);
        const puff = new THREE.Mesh(geo, cloudMat);
        puff.position.set(
          (Math.random() - 0.5) * 8,
          (Math.random() - 0.5) * 2,
          (Math.random() - 0.5) * 8
        );
        puff.scale.y = 0.4;
        cloud.add(puff);
      }

      cloud.position.set(
        (Math.random() - 0.5) * TERRAIN_SIZE * 2,
        35 + Math.random() * 20,
        (Math.random() - 0.5) * TERRAIN_SIZE * 2
      );
      cloudGroup.add(cloud);
    }

    return cloudGroup;
  }

  const clouds = createClouds();
  scene.add(clouds);

  // ============ PHYSICS ============
  const physicsWorld = createPhysicsWorld();

  // Create terrain collider from the actual Three.js geometry (exact match)
  createTerrainCollider(physicsWorld, terrain.geometry);

  // Spawn player on the central flat area of the island
  const spawnX = 0;
  const spawnZ = 10;
  const spawnY = getWorldHeight(spawnX, spawnZ) + 5;
  const playerBody = createPlayerBody(physicsWorld, spawnX, spawnY, spawnZ);

  // ============ CONTROLS ============
  const controls = new FirstPersonControls(camera, playerBody, physicsWorld, document.body);
  controls.setRapierRef(RAPIER);

  // ============ STRUCTURES (ruins/buildings on the map) ============
  function createRuins() {
    const group = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x998877,
      roughness: 0.95,
      flatShading: true,
    });

    const ruinPositions = [
      { x: 5, z: -5, w: 3, h: 2, d: 3 },
      { x: 8, z: -3, w: 2, h: 1.5, d: 2 },
      { x: 3, z: -7, w: 1.5, h: 2.5, d: 1.5 },
      { x: 7, z: -7, w: 2.5, h: 1, d: 4 },
    ];

    for (const r of ruinPositions) {
      const geo = new THREE.BoxGeometry(r.w, r.h, r.d);
      const mesh = new THREE.Mesh(geo, stoneMat);
      const y = getWorldHeight(r.x, r.z);
      mesh.position.set(r.x, y + r.h / 2, r.z);
      mesh.rotation.y = Math.random() * 0.3;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    const westRuins = [
      { x: -23, z: 0, w: 2, h: 1.5, d: 2 },
      { x: -25, z: 2, w: 1.5, h: 2, d: 1.5 },
      { x: -21, z: -2, w: 2.5, h: 1, d: 2.5 },
    ];

    for (const r of westRuins) {
      const geo = new THREE.BoxGeometry(r.w, r.h, r.d);
      const mesh = new THREE.Mesh(geo, stoneMat);
      const y = getWorldHeight(r.x, r.z);
      mesh.position.set(r.x, y + r.h / 2, r.z);
      mesh.rotation.y = Math.random() * 0.5;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    return group;
  }

  scene.add(createRuins());

  // ============ RESIZE ============
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // ============ ANIMATION LOOP ============
  const clock = new THREE.Clock();
  const infoEl = document.getElementById('info');

  function animate() {
    requestAnimationFrame(animate);

    const delta = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.getElapsedTime();

    // Step physics
    physicsWorld.step();

    // Update controls
    controls.update(delta);

    // Animate ocean
    animateOcean(ocean, elapsed);

    // Slowly move clouds
    clouds.children.forEach((cloud, i) => {
      cloud.position.x += Math.sin(i * 0.5) * 0.02;
      cloud.position.z += 0.01;
      if (cloud.position.z > TERRAIN_SIZE) {
        cloud.position.z = -TERRAIN_SIZE;
      }
    });

    // HUD info
    if (infoEl) {
      const pos = playerBody.translation();
      infoEl.textContent = `Position: ${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}, ${pos.z.toFixed(1)}`;
    }

    renderer.render(scene, camera);
  }

  animate();
}

main().catch(err => {
  console.error('Failed to initialize:', err);
  document.body.innerHTML = `<div style="color:white;padding:40px;font-family:sans-serif;">
    <h1>Error</h1><p>${err.message}</p></div>`;
});
