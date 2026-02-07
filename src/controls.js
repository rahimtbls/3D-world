import * as THREE from 'three';

export class FirstPersonControls {
  constructor(camera, playerBody, physicsWorld, domElement) {
    this.camera = camera;
    this.playerBody = playerBody;
    this.physicsWorld = physicsWorld;
    this.domElement = domElement;

    this.enabled = false;
    this.mouseSensitivity = 0.002;

    // Euler angles
    this.pitchAngle = 0;
    this.yawAngle = 0;

    // Movement
    this.moveForward = false;
    this.moveBackward = false;
    this.moveLeft = false;
    this.moveRight = false;
    this.wantJump = false;
    this.sprint = false;

    this.walkSpeed = 18;
    this.sprintSpeed = 35;
    this.jumpImpulse = 8;

    // Player height (camera offset from physics body center)
    this.playerHeight = 0.7;

    // Grounded detection
    this.grounded = false;

    // Vectors for computation
    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();

    this._setupEventListeners();
  }

  _setupEventListeners() {
    // Pointer lock
    this.domElement.addEventListener('click', () => {
      if (!this.enabled) {
        this.domElement.requestPointerLock();
      }
    });

    document.addEventListener('pointerlockchange', () => {
      this.enabled = document.pointerLockElement === this.domElement;
      const instructions = document.getElementById('instructions');
      if (instructions) {
        instructions.style.display = this.enabled ? 'none' : 'flex';
      }
    });

    // Mouse movement
    document.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;

      this.yawAngle -= e.movementX * this.mouseSensitivity;
      this.pitchAngle -= e.movementY * this.mouseSensitivity;

      // Clamp pitch
      this.pitchAngle = Math.max(-Math.PI / 2 + 0.1, Math.min(Math.PI / 2 - 0.1, this.pitchAngle));
    });

    // Keyboard
    document.addEventListener('keydown', (e) => {
      this._handleKey(e.code, true);
    });
    document.addEventListener('keyup', (e) => {
      this._handleKey(e.code, false);
    });
  }

  _handleKey(code, pressed) {
    switch (code) {
      case 'KeyW':
      case 'KeyZ': // AZERTY
      case 'ArrowUp':
        this.moveForward = pressed;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.moveBackward = pressed;
        break;
      case 'KeyA':
      case 'KeyQ': // AZERTY
      case 'ArrowLeft':
        this.moveLeft = pressed;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.moveRight = pressed;
        break;
      case 'Space':
        if (pressed) this.wantJump = true;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.sprint = pressed;
        break;
    }
  }

  update(deltaTime) {
    if (!this.enabled) return;

    const pos = this.playerBody.translation();
    const vel = this.playerBody.linvel();

    // Ground check via velocity: if vertical velocity is very small, we're likely grounded
    // Also use a simple ray cast approach
    this.grounded = this._isGrounded(pos);

    // Calculate movement direction based on camera yaw
    const speed = this.sprint ? this.sprintSpeed : this.walkSpeed;

    this._forward.set(
      -Math.sin(this.yawAngle),
      0,
      -Math.cos(this.yawAngle)
    ).normalize();

    this._right.set(
      Math.cos(this.yawAngle),
      0,
      -Math.sin(this.yawAngle)
    ).normalize();

    // Build desired velocity
    let desiredVx = 0;
    let desiredVz = 0;

    if (this.moveForward) {
      desiredVx += this._forward.x * speed;
      desiredVz += this._forward.z * speed;
    }
    if (this.moveBackward) {
      desiredVx -= this._forward.x * speed;
      desiredVz -= this._forward.z * speed;
    }
    if (this.moveLeft) {
      desiredVx -= this._right.x * speed;
      desiredVz -= this._right.z * speed;
    }
    if (this.moveRight) {
      desiredVx += this._right.x * speed;
      desiredVz += this._right.z * speed;
    }

    // Apply as impulse for responsive movement
    const accel = this.grounded ? 12.0 : 4.0;
    const impulseX = (desiredVx - vel.x) * accel * deltaTime;
    const impulseZ = (desiredVz - vel.z) * accel * deltaTime;

    this.playerBody.applyImpulse({ x: impulseX, y: 0, z: impulseZ }, true);

    // Jump
    if (this.wantJump && this.grounded) {
      this.playerBody.applyImpulse({ x: 0, y: this.jumpImpulse, z: 0 }, true);
      this.grounded = false;
    }
    this.wantJump = false;

    // Update camera position from physics body
    const newPos = this.playerBody.translation();
    this.camera.position.set(
      newPos.x,
      newPos.y + this.playerHeight,
      newPos.z
    );

    // Update camera rotation
    const euler = new THREE.Euler(this.pitchAngle, this.yawAngle, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);

    // Respawn if fell below the world
    if (newPos.y < -15) {
      this.playerBody.setTranslation({ x: 0, y: 15, z: 10 }, true);
      this.playerBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }
  }

  _isGrounded(pos) {
    // Cast a ray downward from below the capsule
    const rayOrigin = { x: pos.x, y: pos.y - 0.3, z: pos.z };
    const rayDir = { x: 0.0, y: -1.0, z: 0.0 };

    if (!this._RayClass) return false;

    const ray = new this._RayClass(rayOrigin, rayDir);
    const hit = this.physicsWorld.castRay(ray, 0.6, true);

    if (hit !== null) {
      // Compare handles to exclude self-hit
      const hitBody = hit.collider.parent();
      if (hitBody.handle !== this.playerBody.handle) {
        return hit.timeOfImpact < 0.6;
      }
    }
    return false;
  }

  setRapierRef(RAPIER) {
    this._rapierRef = RAPIER;
    this._RayClass = RAPIER.Ray;
  }
}
