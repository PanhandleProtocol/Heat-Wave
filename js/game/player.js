import CONFIG from '../config.js';
import {
    state,
    GRID_SIZE,
    TANK_SPEED,
    JUMP_FORCE,
    BOOST_MULTIPLIER,
    GRAVITY,
    HOVER_HEIGHT,
    HOVER_DAMPING,
    HOVER_STRENGTH,
    FIXED_DT
} from './state.js';
import { camera, renderer, applyCameraShake } from './scene.js';
import { getTerrainHeight } from './terrain.js';
import { getTerrainHeightRaycast, sampleTerrainHeights } from './ground/terrainCollision.js';
import { playJumpSound, playBoostSound } from './audio.js';
import { attemptWeaponFire } from './projectiles.js';
import { toggleDebugMode, toggleFPS } from './hud.js';

const THREE = globalThis.THREE;
const mouseSensitivity = CONFIG.MOUSE_SENSITIVITY;

let controlsAttached = false;
let restartGameHandler = null;

function lockPointer() {
    const element = renderer?.domElement;
    if (!element) return;

    const requestPointerLock =
        element.requestPointerLock ||
        element.mozRequestPointerLock ||
        element.webkitRequestPointerLock;

    if (requestPointerLock) {
        requestPointerLock.call(element);
    }
}

function onMouseMove(event) {
    const element = renderer?.domElement;
    if (
        !element ||
        !(
            document.pointerLockElement === element ||
            document.mozPointerLockElement === element ||
            document.webkitPointerLockElement === element
        )
    ) {
        return;
    }

    const mouseX = event.movementX || event.mozMovementX || event.webkitMovementX || 0;
    const mouseY = event.movementY || event.mozMovementY || event.webkitMovementY || 0;

    state.targetRotationY -= mouseX * mouseSensitivity;
    state.targetRotationX -= mouseY * mouseSensitivity;
    state.targetRotationX = Math.max(-Math.PI / 2.5, Math.min(Math.PI / 2.5, state.targetRotationX));
}

function onKeyDown(event) {
    if (state.gameOver) {
        if (typeof restartGameHandler === 'function') {
            restartGameHandler();
        }
        return;
    }

    switch (event.code) {
        case 'F3':
            event.preventDefault();
            toggleDebugMode();
            return;
        case 'F4':
            event.preventDefault();
            toggleFPS();
            return;
    }

    if (state.isTransitioning) return;

    switch (event.code) {
        case 'KeyW':
            state.moveForward = true;
            break;
        case 'KeyS':
            state.moveBackward = true;
            break;
        case 'KeyA':
            state.moveLeft = true;
            break;
        case 'KeyD':
            state.moveRight = true;
            break;
        case 'Space':
            if (!state.jumping) {
                state.jumping = true;
                state.velocity.y = JUMP_FORCE;
                playJumpSound();
            }
            break;
        case 'ShiftLeft':
        case 'ShiftRight':
            if (!state.boosting) {
                state.boosting = true;
                playBoostSound();
                if (state.soundManager) state.soundManager.setBoostState(true);
            }
            break;
    }
}

function onKeyUp(event) {
    if (state.gameOver) return;

    switch (event.code) {
        case 'KeyW':
            state.moveForward = false;
            break;
        case 'KeyS':
            state.moveBackward = false;
            break;
        case 'KeyA':
            state.moveLeft = false;
            break;
        case 'KeyD':
            state.moveRight = false;
            break;
        case 'ShiftLeft':
        case 'ShiftRight':
            state.boosting = false;
            if (state.soundManager) state.soundManager.setBoostState(false);
            break;
    }
}

function onMouseDown(event) {
    if (state.gameOver) return;

    if (event.button === 0) {
        state.primaryFiring = true;
        attemptWeaponFire('primary');
    } else if (event.button === 2) {
        state.secondaryFiring = true;
        attemptWeaponFire('secondary');
    }
}

function onMouseUp(event) {
    if (state.gameOver) return;

    if (event.button === 0) {
        state.primaryFiring = false;
    } else if (event.button === 2) {
        state.secondaryFiring = false;
    }
}

function preventContextMenu(event) {
    event.preventDefault();
}

export function initPlayerControls(options = {}) {
    if (options.restartGame) {
        restartGameHandler = options.restartGame;
    }

    if (controlsAttached) return;

    document.addEventListener('click', lockPointer);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('contextmenu', preventContextMenu);

    controlsAttached = true;
}

export function disposePlayerControls() {
    if (!controlsAttached) return;

    document.removeEventListener('click', lockPointer);
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('keyup', onKeyUp);
    document.removeEventListener('mousedown', onMouseDown);
    document.removeEventListener('mouseup', onMouseUp);
    document.removeEventListener('contextmenu', preventContextMenu);

    controlsAttached = false;
}

function checkBuildingCollisions() {
    const tankRadius = 6.0;
    const nearby = state.buildingGrid.queryCircle(
        state.tankMesh.position.x,
        state.tankMesh.position.z,
        tankRadius + 12
    );

    for (const building of nearby) {
        if (!building || state.tankMesh.position.y > building.topY) continue;

        const halfWidth = building.width / 2;
        const halfDepth = building.depth / 2;

        const closestX = Math.max(
            building.x - halfWidth,
            Math.min(state.tankMesh.position.x, building.x + halfWidth)
        );
        const closestZ = Math.max(
            building.z - halfDepth,
            Math.min(state.tankMesh.position.z, building.z + halfDepth)
        );

        const distanceX = state.tankMesh.position.x - closestX;
        const distanceZ = state.tankMesh.position.z - closestZ;
        const distance = Math.sqrt(distanceX * distanceX + distanceZ * distanceZ);

        if (distance < tankRadius && distance > 0) {
            const overlap = tankRadius - distance;
            const pushX = distanceX / distance;
            const pushZ = distanceZ / distance;

            state.tankMesh.position.x += pushX * overlap;
            state.tankMesh.position.z += pushZ * overlap;

            state.velocity.x *= -0.5;
            state.velocity.z *= -0.5;
        }
    }
}

export function updatePlayerPhysics(dt = FIXED_DT) {
    if (state.gameOver || state.isTransitioning) return;

    const nominalStep = FIXED_DT;
    const timeScale = dt / nominalStep;

    state.tankMesh.rotation.y = state.targetRotationY;

    let currentSpeed = TANK_SPEED;
    let effectiveBoost = BOOST_MULTIPLIER;
    if (state.overdriveActive) {
        currentSpeed *= 1.25;
        effectiveBoost *= 1.15;
    }
    if (state.boosting) {
        currentSpeed *= effectiveBoost;
    }

    const tankDirection = new THREE.Vector3(0, 0, -1).applyQuaternion(state.tankMesh.quaternion);
    const tankRight = new THREE.Vector3(1, 0, 0).applyQuaternion(state.tankMesh.quaternion);

    if (state.moveForward) {
        state.velocity.x += tankDirection.x * currentSpeed * timeScale;
        state.velocity.z += tankDirection.z * currentSpeed * timeScale;
    }
    if (state.moveBackward) {
        state.velocity.x -= tankDirection.x * currentSpeed * timeScale;
        state.velocity.z -= tankDirection.z * currentSpeed * timeScale;
    }
    if (state.moveLeft) {
        state.velocity.x -= tankRight.x * currentSpeed * timeScale;
        state.velocity.z -= tankRight.z * currentSpeed * timeScale;
    }
    if (state.moveRight) {
        state.velocity.x += tankRight.x * currentSpeed * timeScale;
        state.velocity.z += tankRight.z * currentSpeed * timeScale;
    }

    state.velocity.x *= Math.pow(HOVER_DAMPING, timeScale);
    state.velocity.z *= Math.pow(HOVER_DAMPING, timeScale);

    // Use simple heightmap sampling for better performance
    const currentTerrainHeight = getTerrainHeight(state.tankMesh.position.x, state.tankMesh.position.z);

    const lookAheadDistance = 8.0;
    const movementDir = new THREE.Vector3(state.velocity.x, 0, state.velocity.z).normalize();
    const lookAheadX = state.tankMesh.position.x + movementDir.x * lookAheadDistance;
    const lookAheadZ = state.tankMesh.position.z + movementDir.z * lookAheadDistance;
    const lookAheadHeight = getTerrainHeight(lookAheadX, lookAheadZ);

    const sampleRadius = 4.0;
    const frontHeight = getTerrainHeight(
        state.tankMesh.position.x + tankDirection.x * sampleRadius,
        state.tankMesh.position.z + tankDirection.z * sampleRadius
    );
    const backHeight = getTerrainHeight(
        state.tankMesh.position.x - tankDirection.x * sampleRadius,
        state.tankMesh.position.z - tankDirection.z * sampleRadius
    );
    const leftHeight = getTerrainHeight(
        state.tankMesh.position.x - tankRight.x * sampleRadius,
        state.tankMesh.position.z - tankRight.z * sampleRadius
    );
    const rightHeight = getTerrainHeight(
        state.tankMesh.position.x + tankRight.x * sampleRadius,
        state.tankMesh.position.z + tankRight.z * sampleRadius
    );

    const avgSurroundingHeight = (frontHeight + backHeight + leftHeight + rightHeight) / 4;
    const highestSampledHeight = Math.max(
        currentTerrainHeight,
        lookAheadHeight,
        frontHeight,
        backHeight,
        leftHeight,
        rightHeight
    );
    const blendedTerrainHeight =
        currentTerrainHeight * 0.4 + avgSurroundingHeight * 0.3 + highestSampledHeight * 0.3;

    const targetHoverHeight = highestSampledHeight + HOVER_HEIGHT * 4;

    const terrainSlope = Math.abs(lookAheadHeight - currentTerrainHeight);
    const isClimbingHill = lookAheadHeight > currentTerrainHeight + 0.2;
    const isJumping = state.tankMesh.position.y > targetHoverHeight + 4.0;

    const heightDifference = targetHoverHeight - state.tankMesh.position.y;
    let hoverForce = 0;

    if (!isJumping && heightDifference > 0) {
        hoverForce = heightDifference * HOVER_STRENGTH;

        if (heightDifference > 5.0) {
            hoverForce *= 3.0;
        } else if (heightDifference > 2.0) {
            hoverForce *= 2.0;
        }

        if (isClimbingHill) {
            hoverForce *= 1.5;
            if (terrainSlope > 2.0) {
                hoverForce += terrainSlope * 0.05;
            }
        }

        if (state.boosting && heightDifference > 1.0) {
            hoverForce *= 1.5;
        }
    } else if (!isJumping && heightDifference < -1.0) {
        hoverForce = heightDifference * HOVER_STRENGTH * 0.3;
    }

    if (!isJumping) {
        state.velocity.y += hoverForce * timeScale;
    }

    state.velocity.y -= GRAVITY * timeScale;

    const maxVerticalSpeed = 0.8;
    state.velocity.y = Math.max(-maxVerticalSpeed, Math.min(maxVerticalSpeed, state.velocity.y));

    if (isJumping) {
        state.velocity.y *= Math.pow(0.98, timeScale);
    } else {
        state.velocity.y *= Math.pow(0.92, timeScale);
    }

    state.tankMesh.position.x += state.velocity.x;
    state.tankMesh.position.y += state.velocity.y;
    state.tankMesh.position.z += state.velocity.z;

    const finalTerrainHeight = highestSampledHeight;
    const minAllowedHeight = finalTerrainHeight + HOVER_HEIGHT * 3.2;

    if (state.tankMesh.position.y < minAllowedHeight) {
        state.tankMesh.position.y = minAllowedHeight;
        if (state.velocity.y < 0) {
            state.velocity.y = 0;
        }
        state.velocity.y += 0.02 * timeScale;
        state.jumping = false;
    }

    if (!isJumping) {
        // Close-range collision detection using simple heightmap
        const veryCloseRadius = 1.0;
        let maxCloseHeight = currentTerrainHeight;

        for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
            const sampleX = state.tankMesh.position.x + Math.cos(angle) * veryCloseRadius;
            const sampleZ = state.tankMesh.position.z + Math.sin(angle) * veryCloseRadius;
            const sampleHeight = getTerrainHeight(sampleX, sampleZ);
            maxCloseHeight = Math.max(maxCloseHeight, sampleHeight);
        }

        // Push player up if too close to terrain
        const minSafeHeight = maxCloseHeight + HOVER_HEIGHT * 3;
        if (state.tankMesh.position.y < minSafeHeight) {
            const pushUp = minSafeHeight - state.tankMesh.position.y;
            state.tankMesh.position.y += pushUp * 0.3;
            if (state.velocity.y < 0.1) {
                state.velocity.y = 0.1;
            }
        }
    }

    checkBuildingCollisions();

    const boundaryLimit = GRID_SIZE - 30;
    if (state.tankMesh.position.x > boundaryLimit) {
        state.tankMesh.position.x = boundaryLimit;
        state.velocity.x *= -0.5;
    }
    if (state.tankMesh.position.x < -boundaryLimit) {
        state.tankMesh.position.x = -boundaryLimit;
        state.velocity.x *= -0.5;
    }
    if (state.tankMesh.position.z > boundaryLimit) {
        state.tankMesh.position.z = boundaryLimit;
        state.velocity.z *= -0.5;
    }
    if (state.tankMesh.position.z < -boundaryLimit) {
        state.tankMesh.position.z = -boundaryLimit;
        state.velocity.z *= -0.5;
    }

    const horizontalVelocity = Math.sqrt(state.velocity.x ** 2 + state.velocity.z ** 2);
    const movementInputActive =
        state.moveForward || state.moveBackward || state.moveLeft || state.moveRight;
    if (state.soundManager) {
        state.soundManager.updateMovementSound(horizontalVelocity, 0.3, movementInputActive);
    }

    const cameraOffset = new THREE.Vector3(0, 4.8, 0);
    camera.position.copy(state.tankMesh.position).add(cameraOffset);
    applyCameraShake();

    camera.quaternion.setFromEuler(
        new THREE.Euler(state.targetRotationX, state.tankMesh.rotation.y, 0, 'YXZ')
    );
}
