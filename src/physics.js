import * as CANNON from 'cannon-es';
import { getWorldHeight, TERRAIN_SIZE, TERRAIN_SEGMENTS } from './terrain.js';

export function createPhysicsWorld() {
  const world = new CANNON.World({
    gravity: new CANNON.Vec3(0, -20, 0),
  });

  world.broadphase = new CANNON.NaiveBroadphase();
  world.solver.iterations = 10;
  world.defaultContactMaterial.friction = 0.3;
  world.defaultContactMaterial.restitution = 0.1;

  return world;
}

export function createTerrainBody(world) {
  // Create a heightfield from our terrain
  const size = TERRAIN_SEGMENTS + 1;
  const matrix = [];
  const elementSize = TERRAIN_SIZE / TERRAIN_SEGMENTS;

  for (let i = 0; i < size; i++) {
    matrix.push([]);
    for (let j = 0; j < size; j++) {
      // Map grid indices to normalized coordinates
      const nx = (i / TERRAIN_SEGMENTS - 0.5) * 2;
      const nz = (j / TERRAIN_SEGMENTS - 0.5) * 2;
      let h = getWorldHeight(nx * TERRAIN_SIZE / 2, nz * TERRAIN_SIZE / 2);
      // Clamp minimum height to prevent falling through
      h = Math.max(h, -3);
      matrix[i].push(h);
    }
  }

  const heightfieldShape = new CANNON.Heightfield(matrix, {
    elementSize: elementSize,
  });

  const terrainBody = new CANNON.Body({
    mass: 0, // Static
    type: CANNON.Body.STATIC,
  });

  terrainBody.addShape(heightfieldShape);

  // Position the heightfield so it matches the visual terrain
  terrainBody.position.set(
    -TERRAIN_SIZE / 2,
    0,
    -TERRAIN_SIZE / 2
  );

  world.addBody(terrainBody);
  return terrainBody;
}

export function createPlayerBody(world, startX, startY, startZ) {
  // Player represented as a sphere for smooth physics
  const radius = 0.5;
  const playerShape = new CANNON.Sphere(radius);

  const playerBody = new CANNON.Body({
    mass: 70,
    shape: playerShape,
    linearDamping: 0.9,
    angularDamping: 1.0, // Prevent rolling
    fixedRotation: true,
  });

  playerBody.position.set(startX, startY, startZ);
  world.addBody(playerBody);

  return playerBody;
}
