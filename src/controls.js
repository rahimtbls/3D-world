import * as THREE from 'three';
import * as CANNON from 'cannon-es';

export class FirstPersonControls {
  constructor(camera, playerBody, domElement) {
    this.camera = camera;
    this.playerBody = playerBody;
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
    this.canJump = false;
    this.sprint = false;

    this.walkSpeed = 40;
    this.sprintSpeed = 70;
    this.jumpForce = 12;

    // Player height (camera offset from physics body)
    this.playerHeight = 1.6;

    // Vectors for computation
    this._direction = new THREE.Vector3();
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

    // Ground contact detection
    this.playerBody.addEventListener('collide', (e) => {
      // Check if collision is from below (ground contact)
      const contact = e.contact;
      const normal = contact.ni;

      // If the contact normal points upward, we're on the ground
      if (contact.bi === this.playerBody) {
        if (normal.y < -0.5) this.canJump = true;
      } else {
        if (normal.y > 0.5) this.canJump = true;
      }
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
        if (pressed && this.canJump) {
          this.playerBody.velocity.y = this.jumpForce;
          this.canJump = false;
        }
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.sprint = pressed;
        break;
    }
  }

  update(deltaTime) {
    if (!this.enabled) return;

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

    // Build movement force
    const force = new CANNON.Vec3(0, 0, 0);

    if (this.moveForward) {
      force.x += this._forward.x * speed;
      force.z += this._forward.z * speed;
    }
    if (this.moveBackward) {
      force.x -= this._forward.x * speed;
      force.z -= this._forward.z * speed;
    }
    if (this.moveLeft) {
      force.x -= this._right.x * speed;
      force.z -= this._right.z * speed;
    }
    if (this.moveRight) {
      force.x += this._right.x * speed;
      force.z += this._right.z * speed;
    }

    // Apply force
    this.playerBody.applyForce(force);

    // Update camera position from physics body
    this.camera.position.set(
      this.playerBody.position.x,
      this.playerBody.position.y + this.playerHeight,
      this.playerBody.position.z
    );

    // Update camera rotation
    const euler = new THREE.Euler(this.pitchAngle, this.yawAngle, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);

    // Prevent falling below the world
    if (this.playerBody.position.y < -10) {
      this.playerBody.position.set(0, 15, 0);
      this.playerBody.velocity.set(0, 0, 0);
    }
  }
}
