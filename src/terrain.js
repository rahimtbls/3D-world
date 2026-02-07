import * as THREE from 'three';

// Island heightmap generation based on the map image
// The map shows:
// - Irregular island shape surrounded by ocean
// - 3 volcanic craters in the north (top-left, top-center, top-right)
// - 1 large mountain on the west side
// - Central relatively flat area
// - Sandy beaches around edges (especially south)
// - Inland lakes (between northern mountains, small ones in south)
// - Rocky ridges between areas
// - Small separate island to the southwest

const TERRAIN_SIZE = 200;
const TERRAIN_SEGMENTS = 256;

// Helper: 2D distance
function dist(x1, z1, x2, z2) {
  return Math.sqrt((x1 - x2) ** 2 + (z1 - z2) ** 2);
}

// Helper: smooth step
function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Simplex-like noise using sine combinations
function noise2D(x, z) {
  return (
    Math.sin(x * 0.3 + z * 0.7) * 0.5 +
    Math.sin(x * 0.8 - z * 0.4) * 0.3 +
    Math.sin(x * 1.5 + z * 1.2) * 0.15 +
    Math.sin(x * 2.7 - z * 2.1) * 0.05
  );
}

function fbm(x, z, octaves = 5) {
  let val = 0;
  let amp = 1;
  let freq = 1;
  let max = 0;
  for (let i = 0; i < octaves; i++) {
    val += noise2D(x * freq, z * freq) * amp;
    max += amp;
    amp *= 0.5;
    freq *= 2.1;
  }
  return val / max;
}

// Define the island shape mask - returns 0 (ocean) to 1 (island center)
export function islandMask(nx, nz) {
  // nx, nz in [-1, 1] range, representing normalized terrain coordinates

  // Main island - irregularly shaped, roughly centered
  // Use multiple overlapping ellipses to create the paw-like shape

  let mask = 0;

  // Central body of the island (large ellipse)
  const centerDist = dist(nx, nz, 0.0, 0.05) / 0.55;
  mask = Math.max(mask, 1 - smoothstep(0.0, 1.0, centerDist));

  // Northern lobe (top center) - extends upward
  const northDist = dist(nx, nz, 0.05, -0.35) / 0.35;
  mask = Math.max(mask, 1 - smoothstep(0.0, 1.0, northDist));

  // Northwest lobe
  const nwDist = dist(nx, nz, -0.3, -0.25) / 0.25;
  mask = Math.max(mask, 1 - smoothstep(0.0, 1.0, nwDist));

  // Northeast lobe
  const neDist = dist(nx, nz, 0.35, -0.2) / 0.25;
  mask = Math.max(mask, 1 - smoothstep(0.0, 1.0, neDist));

  // Southwest extension
  const swDist = dist(nx, nz, -0.25, 0.25) / 0.3;
  mask = Math.max(mask, 1 - smoothstep(0.0, 1.0, swDist));

  // Southeast extension
  const seDist = dist(nx, nz, 0.2, 0.3) / 0.3;
  mask = Math.max(mask, 1 - smoothstep(0.0, 1.0, seDist));

  // Southern beach area
  const southDist = dist(nx, nz, -0.05, 0.35) / 0.35;
  mask = Math.max(mask, 0.7 * (1 - smoothstep(0.0, 1.0, southDist)));

  // Small separate island to the southwest
  const smallIslandDist = dist(nx, nz, -0.4, 0.45) / 0.08;
  mask = Math.max(mask, 1 - smoothstep(0.0, 1.0, smallIslandDist));

  return Math.max(0, Math.min(1, mask));
}

// Height function for a volcanic crater/mountain
function craterHeight(nx, nz, cx, cz, outerRadius, innerRadius, rimHeight, craterDepth) {
  const d = dist(nx, nz, cx, cz);

  if (d > outerRadius) return 0;

  // Outer slope going up
  if (d > innerRadius) {
    const t = 1 - (d - innerRadius) / (outerRadius - innerRadius);
    return rimHeight * smoothstep(0, 1, t);
  }

  // Inner crater going down
  const t = d / innerRadius;
  const rimPart = rimHeight;
  const depth = craterDepth * (1 - t * t);
  return rimPart - depth;
}

// Generate height at a given normalized position
export function getHeight(nx, nz) {
  const mask = islandMask(nx, nz);

  if (mask < 0.01) return -2; // Ocean floor

  let height = 0;

  // Base terrain elevation (gentle hills)
  height += 1.5 * mask;

  // Fractal noise for natural terrain variation
  const noiseVal = fbm(nx * 8 + 3.7, nz * 8 + 1.2, 5);
  height += noiseVal * 2.0 * mask;

  // === VOLCANIC CRATERS (matching the map) ===

  // Top-left crater (northwest) - large with sandy interior
  height += craterHeight(nx, nz, -0.3, -0.28, 0.2, 0.1, 12, 5);

  // Top-center-right crater - medium
  height += craterHeight(nx, nz, 0.1, -0.38, 0.15, 0.07, 10, 4);

  // Top-right crater - with sandy interior
  height += craterHeight(nx, nz, 0.38, -0.22, 0.18, 0.09, 11, 5);

  // === LARGE MOUNTAIN on the west side ===
  const westMtnDist = dist(nx, nz, -0.25, -0.0) / 0.2;
  if (westMtnDist < 1) {
    const mtnHeight = 8 * (1 - smoothstep(0, 1, westMtnDist));
    height += mtnHeight;
    // Add some structures on top (small bumps for ruins)
    if (westMtnDist < 0.5) {
      height += Math.abs(noise2D(nx * 30, nz * 30)) * 1.5;
    }
  }

  // === CENTRAL RIDGE connecting northern mountains ===
  // Rocky ridge between craters
  const ridgeZ = -0.15;
  const ridgeDist = Math.abs(nz - ridgeZ) * 3;
  if (ridgeDist < 1 && nx > -0.4 && nx < 0.4) {
    height += 3 * (1 - ridgeDist) * mask * (0.5 + 0.5 * Math.sin(nx * 15));
  }

  // === SOUTHEASTERN ROCKY AREA ===
  const seRockDist = dist(nx, nz, 0.25, 0.15) / 0.15;
  if (seRockDist < 1) {
    height += 4 * (1 - smoothstep(0, 1, seRockDist));
    height += Math.abs(noise2D(nx * 20, nz * 20)) * 1.0;
  }

  // === SOUTHERN CRESCENT RIDGE ===
  const crescentAngle = Math.atan2(nz - 0.25, nx + 0.15);
  const crescentDist = dist(nx, nz, -0.15, 0.25);
  if (crescentDist > 0.12 && crescentDist < 0.2 && crescentAngle > -1.5 && crescentAngle < 1.2) {
    const ridgeT = 1 - Math.abs(crescentDist - 0.16) / 0.04;
    height += 4 * Math.max(0, ridgeT);
  }

  // === BEACH AREAS (lower elevation near edges) ===
  if (mask < 0.4) {
    height *= mask / 0.4;
  }

  // === Small southwest island ===
  const smallIslandDist2 = dist(nx, nz, -0.4, 0.45);
  if (smallIslandDist2 < 0.08) {
    const t = smallIslandDist2 / 0.08;
    height = Math.max(height, 2 * (1 - smoothstep(0, 1, t)));
  }

  // Smooth transition at island edges
  height *= smoothstep(0, 0.15, mask);

  // Ensure minimum height on land
  if (mask > 0.1) {
    height = Math.max(height, 0.2 * mask);
  }

  return height;
}

// Lake detection - returns depth of lake at position (0 if no lake)
export function getLakeDepth(nx, nz) {
  let depth = 0;

  // Northern lake (between the craters, visible on the map as blue area)
  const northLakeDist = dist(nx, nz, -0.05, -0.2) / 0.12;
  if (northLakeDist < 1) {
    depth = Math.max(depth, 2 * (1 - northLakeDist * northLakeDist));
  }

  // Small southern lake
  const southLakeDist = dist(nx, nz, -0.05, 0.18) / 0.05;
  if (southLakeDist < 1) {
    depth = Math.max(depth, 1.5 * (1 - southLakeDist * southLakeDist));
  }

  // Southeast pools (small blue areas on map)
  const sePoolDist1 = dist(nx, nz, 0.1, 0.28) / 0.04;
  if (sePoolDist1 < 1) {
    depth = Math.max(depth, 1 * (1 - sePoolDist1 * sePoolDist1));
  }

  const sePoolDist2 = dist(nx, nz, 0.18, 0.3) / 0.03;
  if (sePoolDist2 < 1) {
    depth = Math.max(depth, 0.8 * (1 - sePoolDist2 * sePoolDist2));
  }

  // East side pool
  const eastPoolDist = dist(nx, nz, 0.3, 0.0) / 0.04;
  if (eastPoolDist < 1) {
    depth = Math.max(depth, 1.2 * (1 - eastPoolDist * eastPoolDist));
  }

  return depth;
}

// Get terrain type at a position
// Returns: 'ocean', 'beach', 'grass', 'rock', 'crater_sand', 'lake'
export function getTerrainType(nx, nz) {
  const mask = islandMask(nx, nz);
  const height = getHeight(nx, nz);

  if (mask < 0.05) return 'ocean';

  if (getLakeDepth(nx, nz) > 0.3) return 'lake';

  if (mask < 0.2 && height < 1.5) return 'beach';

  // Check if inside a crater
  const craters = [
    { x: -0.3, z: -0.28, r: 0.1 },
    { x: 0.1, z: -0.38, r: 0.07 },
    { x: 0.38, z: -0.22, r: 0.09 },
  ];
  for (const c of craters) {
    if (dist(nx, nz, c.x, c.z) < c.r) return 'crater_sand';
  }

  if (height > 8) return 'rock';
  if (height > 5) return 'rock';

  return 'grass';
}

// Create terrain geometry and mesh
export function createTerrain() {
  const geometry = new THREE.PlaneGeometry(
    TERRAIN_SIZE, TERRAIN_SIZE,
    TERRAIN_SEGMENTS, TERRAIN_SEGMENTS
  );
  geometry.rotateX(-Math.PI / 2);

  const positions = geometry.attributes.position.array;
  const colors = new Float32Array(positions.length);
  const vertexCount = positions.length / 3;

  for (let i = 0; i < vertexCount; i++) {
    const x = positions[i * 3];
    const z = positions[i * 3 + 2];

    // Normalize to [-1, 1]
    const nx = x / (TERRAIN_SIZE / 2);
    const nz = z / (TERRAIN_SIZE / 2);

    // Set height
    let h = getHeight(nx, nz);

    // Apply lake depth
    const lakeD = getLakeDepth(nx, nz);
    if (lakeD > 0.3) {
      h -= lakeD;
    }

    positions[i * 3 + 1] = h;

    // Set vertex colors based on terrain type
    const type = getTerrainType(nx, nz);
    let r, g, b;

    const noiseVal = noise2D(nx * 15, nz * 15) * 0.05;

    switch (type) {
      case 'ocean':
        r = 0.15 + noiseVal; g = 0.4 + noiseVal; b = 0.5 + noiseVal;
        break;
      case 'beach':
        r = 0.85 + noiseVal; g = 0.8 + noiseVal; b = 0.6 + noiseVal;
        break;
      case 'grass':
        const grassVar = noise2D(nx * 20, nz * 20) * 0.1;
        r = 0.35 + grassVar; g = 0.55 + grassVar + 0.05; b = 0.2 + grassVar;
        break;
      case 'rock':
        r = 0.45 + noiseVal; g = 0.43 + noiseVal; b = 0.38 + noiseVal;
        break;
      case 'crater_sand':
        r = 0.9 + noiseVal; g = 0.88 + noiseVal; b = 0.75 + noiseVal;
        break;
      case 'lake':
        r = 0.2 + noiseVal; g = 0.45 + noiseVal; b = 0.6 + noiseVal;
        break;
      default:
        r = 0.4; g = 0.5; b = 0.3;
    }

    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.05,
    flatShading: false,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.castShadow = true;

  return { mesh, geometry, getHeight, getTerrainType, size: TERRAIN_SIZE };
}

// Get world-space height at a world position
export function getWorldHeight(worldX, worldZ) {
  const nx = worldX / (TERRAIN_SIZE / 2);
  const nz = worldZ / (TERRAIN_SIZE / 2);
  let h = getHeight(nx, nz);
  const lakeD = getLakeDepth(nx, nz);
  if (lakeD > 0.3) {
    h -= lakeD;
  }
  return h;
}

export { TERRAIN_SIZE, TERRAIN_SEGMENTS };
