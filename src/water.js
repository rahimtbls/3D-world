import * as THREE from 'three';

export function createOcean(terrainSize) {
  // Large ocean plane
  const oceanGeo = new THREE.PlaneGeometry(terrainSize * 4, terrainSize * 4, 128, 128);
  oceanGeo.rotateX(-Math.PI / 2);

  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x1a6e7a,
    transparent: true,
    opacity: 0.75,
    roughness: 0.1,
    metalness: 0.3,
    side: THREE.DoubleSide,
  });

  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.y = -0.3;
  ocean.receiveShadow = true;

  return ocean;
}

export function createLakeWater(terrainSize) {
  // Small water planes for inland lakes
  const lakes = [];

  const lakePositions = [
    { x: -0.05, z: -0.2, radius: 0.12, y: 1.0 },
    { x: -0.05, z: 0.18, radius: 0.05, y: 0.8 },
    { x: 0.1, z: 0.28, radius: 0.04, y: 0.5 },
    { x: 0.18, z: 0.3, radius: 0.03, y: 0.5 },
    { x: 0.3, z: 0.0, radius: 0.04, y: 0.8 },
  ];

  const lakeMat = new THREE.MeshStandardMaterial({
    color: 0x3a8ea0,
    transparent: true,
    opacity: 0.7,
    roughness: 0.05,
    metalness: 0.4,
  });

  for (const lake of lakePositions) {
    const scale = terrainSize / 2;
    const size = lake.radius * scale * 2;
    const geo = new THREE.CircleGeometry(size, 32);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, lakeMat);
    mesh.position.set(lake.x * scale, lake.y, lake.z * scale);
    mesh.receiveShadow = true;
    lakes.push(mesh);
  }

  return lakes;
}

// Animate ocean waves
export function animateOcean(ocean, time) {
  const positions = ocean.geometry.attributes.position.array;
  const count = positions.length / 3;

  for (let i = 0; i < count; i++) {
    const x = positions[i * 3];
    const z = positions[i * 3 + 2];
    positions[i * 3 + 1] =
      Math.sin(x * 0.05 + time * 0.8) * 0.3 +
      Math.sin(z * 0.07 + time * 0.6) * 0.2 +
      Math.sin((x + z) * 0.03 + time * 1.2) * 0.15 - 0.3;
  }

  ocean.geometry.attributes.position.needsUpdate = true;
}
