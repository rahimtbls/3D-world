import * as THREE from 'three';
import { getHeight, islandMask, getTerrainType, TERRAIN_SIZE } from './terrain.js';

// Pseudo-random seeded function
function seededRandom(seed) {
  let s = seed;
  return function() {
    s = (s * 16807 + 0) % 2147483647;
    return s / 2147483647;
  };
}

// Create a simple low-poly tree
function createTree(height, trunkColor, leafColor) {
  const group = new THREE.Group();

  // Trunk
  const trunkGeo = new THREE.CylinderGeometry(0.15, 0.25, height * 0.4, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: trunkColor, roughness: 0.9 });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = height * 0.2;
  trunk.castShadow = true;
  group.add(trunk);

  // Foliage layers
  const layers = 3;
  for (let i = 0; i < layers; i++) {
    const radius = (height * 0.35) * (1 - i * 0.2);
    const coneHeight = height * 0.3;
    const coneGeo = new THREE.ConeGeometry(radius, coneHeight, 7);
    const coneMat = new THREE.MeshStandardMaterial({
      color: leafColor,
      roughness: 0.8,
      flatShading: true,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.y = height * 0.4 + i * coneHeight * 0.55;
    cone.castShadow = true;
    group.add(cone);
  }

  return group;
}

// Create a palm tree
function createPalmTree(height) {
  const group = new THREE.Group();

  // Curved trunk using multiple segments
  const segments = 8;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.2, height * 0.3, 0.1),
    new THREE.Vector3(0.1, height * 0.6, -0.1),
    new THREE.Vector3(-0.1, height * 0.85, 0.05),
    new THREE.Vector3(0, height, 0),
  ]);

  const tubeGeo = new THREE.TubeGeometry(curve, segments, 0.12, 6, false);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8B6914, roughness: 0.9 });
  const trunk = new THREE.Mesh(tubeGeo, trunkMat);
  trunk.castShadow = true;
  group.add(trunk);

  // Palm leaves
  const leafCount = 7;
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x2d7d2d,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });

  for (let i = 0; i < leafCount; i++) {
    const angle = (i / leafCount) * Math.PI * 2;
    const leafLen = height * 0.5;

    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(leafLen * 0.3, 0.3, leafLen, -0.5);
    leafShape.quadraticCurveTo(leafLen * 0.3, -0.1, 0, 0);

    const leafGeo = new THREE.ShapeGeometry(leafShape);
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.set(0, height, 0);
    leaf.rotation.y = angle;
    leaf.rotation.x = -0.3;
    leaf.castShadow = true;
    group.add(leaf);
  }

  return group;
}

// Create a simple bush
function createBush(size) {
  const group = new THREE.Group();
  const bushMat = new THREE.MeshStandardMaterial({
    color: 0x2a6e2a,
    roughness: 0.85,
    flatShading: true,
  });

  const count = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < count; i++) {
    const s = size * (0.5 + Math.random() * 0.5);
    const geo = new THREE.SphereGeometry(s, 6, 5);
    const mesh = new THREE.Mesh(geo, bushMat);
    mesh.position.set(
      (Math.random() - 0.5) * size,
      s * 0.5,
      (Math.random() - 0.5) * size
    );
    mesh.castShadow = true;
    group.add(mesh);
  }

  return group;
}

// Create a rock
function createRock(size) {
  const geo = new THREE.DodecahedronGeometry(size, 1);
  // Deform vertices
  const positions = geo.attributes.position.array;
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] *= 0.7 + Math.random() * 0.6;
    positions[i + 1] *= 0.5 + Math.random() * 0.5;
    positions[i + 2] *= 0.7 + Math.random() * 0.6;
  }
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: 0x666660,
    roughness: 0.95,
    flatShading: true,
  });

  const rock = new THREE.Mesh(geo, mat);
  rock.castShadow = true;
  rock.receiveShadow = true;
  return rock;
}

export function populateVegetation(scene) {
  const rand = seededRandom(42);
  const halfSize = TERRAIN_SIZE / 2;
  const objects = [];

  // Place trees
  for (let i = 0; i < 300; i++) {
    const wx = (rand() - 0.5) * TERRAIN_SIZE * 0.9;
    const wz = (rand() - 0.5) * TERRAIN_SIZE * 0.9;
    const nx = wx / halfSize;
    const nz = wz / halfSize;

    const type = getTerrainType(nx, nz);
    if (type !== 'grass') continue;

    const h = getHeight(nx, nz);
    if (h < 1 || h > 10) continue;

    const treeHeight = 1.5 + rand() * 2;
    let tree;

    if (h < 3 && rand() < 0.3) {
      // Palm trees near beaches
      tree = createPalmTree(treeHeight * 1.2);
    } else {
      // Regular trees
      const leafHue = rand() < 0.3 ? 0x3a7a3a : 0x2d6b2d;
      tree = createTree(treeHeight, 0x5a3a1a, leafHue);
    }

    tree.position.set(wx, h, wz);
    tree.rotation.y = rand() * Math.PI * 2;
    const scale = 0.8 + rand() * 0.5;
    tree.scale.set(scale, scale, scale);
    scene.add(tree);
    objects.push(tree);
  }

  // Place bushes
  for (let i = 0; i < 200; i++) {
    const wx = (rand() - 0.5) * TERRAIN_SIZE * 0.9;
    const wz = (rand() - 0.5) * TERRAIN_SIZE * 0.9;
    const nx = wx / halfSize;
    const nz = wz / halfSize;

    const type = getTerrainType(nx, nz);
    if (type !== 'grass') continue;

    const h = getHeight(nx, nz);
    if (h < 0.5 || h > 9) continue;

    const bush = createBush(0.3 + rand() * 0.4);
    bush.position.set(wx, h, wz);
    scene.add(bush);
    objects.push(bush);
  }

  // Place rocks (especially near mountains and ridges)
  for (let i = 0; i < 150; i++) {
    const wx = (rand() - 0.5) * TERRAIN_SIZE * 0.9;
    const wz = (rand() - 0.5) * TERRAIN_SIZE * 0.9;
    const nx = wx / halfSize;
    const nz = wz / halfSize;

    const type = getTerrainType(nx, nz);
    if (type === 'ocean' || type === 'lake') continue;

    const h = getHeight(nx, nz);
    if (h < 0) continue;

    const rockSize = 0.3 + rand() * 0.8;
    const rock = createRock(rockSize);
    rock.position.set(wx, h + rockSize * 0.2, wz);
    rock.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    scene.add(rock);
    objects.push(rock);
  }

  // Place some rocks along the coastline
  for (let i = 0; i < 80; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 0.45 + rand() * 0.15;
    const nx = Math.cos(angle) * radius;
    const nz = Math.sin(angle) * radius;

    const mask = islandMask(nx, nz);
    if (mask < 0.05 || mask > 0.3) continue;

    const wx = nx * halfSize;
    const wz = nz * halfSize;
    const h = getHeight(nx, nz);

    const rockSize = 0.4 + rand() * 1.0;
    const rock = createRock(rockSize);
    rock.position.set(wx, h + rockSize * 0.1, wz);
    rock.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);

    // Coastal rocks are more gray
    rock.material = new THREE.MeshStandardMaterial({
      color: 0x777770,
      roughness: 0.9,
      flatShading: true,
    });

    scene.add(rock);
    objects.push(rock);
  }

  return objects;
}

// Re-export islandMask for vegetation
export { islandMask } from './terrain.js';
