import {
    state,
    GRID_SIZE,
    POWERUP_COUNT,
    POWERUP_HEAL_AMOUNT
} from './state.js';
import { scene } from './scene.js';
import { getTerrainHeight } from './terrain.js';
import {
    playPowerupPickup
} from './audio.js';
import {
    createSpawnEffect
} from './effects.js';
import { updateHealthUI } from './hud.js';

const THREE = globalThis.THREE;

const POWERUP_TYPES = ['heal', 'shield', 'overdrive', 'cannon_overdrive', 'spread'];
const POWERUP_COLORS = {
    heal: 0x55ff99,
    shield: 0x66ccff,
    overdrive: 0xffaa33,
    cannon_overdrive: 0xff4444,
    spread: 0xff66cc
};
const POWERUP_LABELS = {
    heal: 'NANITE INFUSION +35',
    shield: 'PHASE SHIELD',
    overdrive: 'OVERDRIVE ONLINE',
    cannon_overdrive: 'CANNON OVERDRIVE',
    spread: 'SPREAD SHOT ONLINE'
};

function upsertPowerupMessage(type, expiresAt, options = {}) {
    const now = Date.now();
    const label = options.label || POWERUP_LABELS[type] || type.toUpperCase();
    const color = options.color || `#${(POWERUP_COLORS[type] || 0xffffff).toString(16).padStart(6, '0')}`;
    const existing = state.powerupMessages.find(msg => msg.type === type);
    if (existing) {
        existing.acquiredAt = now;
        existing.expiresAt = expiresAt;
        existing.label = label;
        existing.color = color;
    } else {
        state.powerupMessages.push({
            id: `${type}-${now}`,
            type,
            label,
            color,
            acquiredAt: now,
            expiresAt
        });
    }
}

function removePowerupMessage(type) {
    state.powerupMessages = state.powerupMessages.filter(msg => msg.type !== type);
}

export function clearPowerups() {
    state.powerups.forEach(powerup => {
        if (powerup.mesh) {
            scene.remove(powerup.mesh);
            if (powerup.mesh.geometry) powerup.mesh.geometry.dispose();
            if (powerup.mesh.material) powerup.mesh.material.dispose();
        }
    });
    state.powerups.length = 0;
    state.powerupObjectives.forEach(objective => {
        if (objective.mesh) {
            scene.remove(objective.mesh);
            if (objective.mesh.geometry) objective.mesh.geometry.dispose();
            if (objective.mesh.material) objective.mesh.material.dispose();
        }
    });
    state.powerupObjectives.length = 0;
}

export function spawnPowerups() {
    clearPowerups();
    for (let i = 0; i < POWERUP_COUNT; i++) {
        const type = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
        const position = getRandomPowerupPosition();
        const powerup = createPowerupMesh(type, position);
        state.powerups.push(powerup);
        scene.add(powerup.mesh);
    }
}

function getRandomPowerupPosition() {
    if (state.currentLaneInfo) {
        const laneDir = state.currentLaneInfo.direction.clone().normalize();
        const lanePerp = new THREE.Vector3(-laneDir.z, 0, laneDir.x);
        const offset = (Math.random() - 0.5) * state.currentLaneInfo.width * 0.6;
        const forward = (Math.random() - 0.5) * GRID_SIZE * 0.4;
        const position = state.currentLaneInfo.origin.clone()
            .add(laneDir.clone().multiplyScalar(forward))
            .add(lanePerp.multiplyScalar(offset));
        const terrainY = getTerrainHeight(position.x, position.z);
        position.y = terrainY + 5;
        return position;
    }

    const position = new THREE.Vector3(
        (Math.random() - 0.5) * GRID_SIZE * 1.2,
        0,
        (Math.random() - 0.5) * GRID_SIZE * 1.2
    );
    position.y = getTerrainHeight(position.x, position.z) + 5;
    return position;
}

function createPowerupMesh(type, position) {
    const geometry = new THREE.CylinderGeometry(1.5, 1.5, 5, 12, 1, true);
    const tint = POWERUP_COLORS[type] || 0xffffff;
    const material = new THREE.MeshStandardMaterial({
        color: tint,
        emissive: tint,
        emissiveIntensity: 0.4,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(position);
    mesh.castShadow = true;
    mesh.receiveShadow = false;

    const haloGeometry = new THREE.RingGeometry(0.5, 2.2, 32);
    const haloMaterial = new THREE.MeshBasicMaterial({
        color: tint,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide
    });
    const halo = new THREE.Mesh(haloGeometry, haloMaterial);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = -2.5;
    mesh.add(halo);

    return {
        type,
        value: POWERUP_HEAL_AMOUNT,
        mesh,
        halo
    };
}

export function updatePowerups() {
    state.powerups.forEach(powerup => {
        if (!powerup.mesh) return;
        powerup.mesh.rotation.y += 0.01;
        powerup.mesh.position.y += Math.sin(Date.now() * 0.002 + powerup.mesh.position.x) * 0.005;
        if (powerup.halo) {
            powerup.halo.material.opacity = 0.2 + (Math.sin(Date.now() * 0.003 + powerup.mesh.position.x) + 1) * 0.2;
        }
    });
}

export function checkPowerupCollisions() {
    if (!state.tankMesh) return;
    const playerPos = state.tankMesh.position;
    for (let i = state.powerups.length - 1; i >= 0; i--) {
        const powerup = state.powerups[i];
        if (!powerup.mesh) continue;
        const distance = powerup.mesh.position.distanceTo(playerPos);
        if (distance < 6) {
            collectPowerup(powerup);
            scene.remove(powerup.mesh);
            if (powerup.mesh.geometry) powerup.mesh.geometry.dispose();
            if (powerup.mesh.material) powerup.mesh.material.dispose();
            state.powerups.splice(i, 1);
        }
    }
}

function collectPowerup(powerup) {
    const now = Date.now();
    switch (powerup.type) {
        case 'shield':
            state.shieldActive = true;
            state.shieldExpiresAt = now + 8000;
            createSpawnEffect(state.tankMesh.position.clone(), 0x66ccff);
            upsertPowerupMessage('shield', state.shieldExpiresAt);
            break;
        case 'overdrive':
            state.overdriveActive = true;
            state.overdriveExpiresAt = now + 7000;
            createSpawnEffect(state.tankMesh.position.clone(), 0xffaa33);
            upsertPowerupMessage('overdrive', state.overdriveExpiresAt);
            break;
        case 'cannon_overdrive':
            state.cannonOverdriveActive = true;
            state.cannonOverdriveExpiresAt = now + 10000;
            createSpawnEffect(state.tankMesh.position.clone(), 0xff4444);
            upsertPowerupMessage('cannon_overdrive', state.cannonOverdriveExpiresAt);
            break;
        case 'spread':
            state.spreadShotActive = true;
            state.spreadShotExpiresAt = now + 9000;
            createSpawnEffect(state.tankMesh.position.clone(), 0xff66cc);
            upsertPowerupMessage('spread', state.spreadShotExpiresAt);
            break;
        case 'heal':
        default:
            state.playerHealth = Math.min(state.maxHealth, state.playerHealth + powerup.value);
            updateHealthUI();
            createSpawnEffect(state.tankMesh.position.clone(), 0x55ff99);
            upsertPowerupMessage('heal', now + 1500);
            break;
    }
    playPowerupPickup(powerup.type);
}

export function updatePowerupObjectives() {
    state.powerupObjectives.forEach(objective => {
        if (!objective.mesh) return;
        objective.mesh.rotation.y += 0.01;
    });
}

export function checkPowerupObjectives() {
    // Placeholder for future objective logic
}

export function updateTimedPowerups() {
    const now = Date.now();
    if (state.shieldActive && now >= state.shieldExpiresAt) {
        state.shieldActive = false;
        console.log('Shield expired.');
        removePowerupMessage('shield');
    }
    if (state.overdriveActive && now >= state.overdriveExpiresAt) {
        state.overdriveActive = false;
        console.log('Overdrive faded.');
        removePowerupMessage('overdrive');
    }
    if (state.cannonOverdriveActive && now >= state.cannonOverdriveExpiresAt) {
        state.cannonOverdriveActive = false;
        console.log('Cannon overdrive offline.');
        removePowerupMessage('cannon_overdrive');
    }
    if (state.spreadShotActive && now >= state.spreadShotExpiresAt) {
        state.spreadShotActive = false;
        console.log('Spread shot offline.');
        removePowerupMessage('spread');
    }
    state.damageFlash = Math.max(0, state.damageFlash - 0.04);
}
