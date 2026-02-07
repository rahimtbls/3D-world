import RAPIER from '@dimforge/rapier3d-compat';

let rapierInstance = null;

export async function initRapier() {
  await RAPIER.init();
  rapierInstance = RAPIER;
  return RAPIER;
}

export function createPhysicsWorld() {
  const gravity = { x: 0.0, y: -25.0, z: 0.0 };
  const world = new rapierInstance.World(gravity);
  return world;
}

export function createTerrainCollider(world, terrainGeometry) {
  // Extract vertices and indices directly from the Three.js geometry
  // This guarantees the physics mesh matches the visual mesh exactly
  const positions = terrainGeometry.attributes.position.array;
  const index = terrainGeometry.index;

  // Build vertices array (flat Float32Array of x,y,z)
  const vertices = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i++) {
    vertices[i] = positions[i];
  }

  // Build indices array
  let indices;
  if (index) {
    indices = new Uint32Array(index.array);
  } else {
    // Non-indexed geometry - generate indices
    const vertCount = positions.length / 3;
    indices = new Uint32Array(vertCount);
    for (let i = 0; i < vertCount; i++) {
      indices[i] = i;
    }
  }

  // Create trimesh collider - exact match to visual geometry
  const groundBodyDesc = rapierInstance.RigidBodyDesc.fixed();
  const groundBody = world.createRigidBody(groundBodyDesc);

  const groundColliderDesc = rapierInstance.ColliderDesc.trimesh(vertices, indices)
    .setFriction(0.8)
    .setRestitution(0.0);
  world.createCollider(groundColliderDesc, groundBody);

  return groundBody;
}

export function createPlayerBody(world, startX, startY, startZ) {
  // Capsule: half-height 0.4, radius 0.3
  const bodyDesc = rapierInstance.RigidBodyDesc.dynamic()
    .setTranslation(startX, startY, startZ)
    .setLinearDamping(2.0)
    .setAngularDamping(10.0)
    .lockRotations(); // Prevent tumbling

  const body = world.createRigidBody(bodyDesc);

  const colliderDesc = rapierInstance.ColliderDesc.capsule(0.4, 0.3)
    .setFriction(0.5)
    .setRestitution(0.0)
    .setMass(70);
  world.createCollider(colliderDesc, body);

  return body;
}

export function getRapier() {
  return rapierInstance;
}
