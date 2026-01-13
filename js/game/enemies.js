import CONFIG from '../config.js';
import {
    state,
    GRID_SIZE,
    HOVER_HEIGHT,
    ENEMY_BASE_HEALTH
} from './state.js';
import { scene } from './scene.js';
import { getTerrainHeight } from './terrain.js';
import {
    createTankDestructionEffect
} from './effects.js';
import { playExplosionSound } from './audio.js';
import { fireEnemyProjectile } from './projectiles.js';

const THREE = globalThis.THREE;

export function createEnemyTanks() {
    console.log('Creating enemy tanks...');

    const enemyCount = CONFIG.ENEMY_COUNT;
    const enemyPositions = [];

    for (let i = 0; i < enemyCount; i++) {
        let validPosition = false;
        let attempts = 0;
        let x, z;

        while (!validPosition && attempts < 60) {
            x = (Math.random() - 0.5) * GRID_SIZE * 1.6;
            z = (Math.random() - 0.5) * GRID_SIZE * 1.6;

            const distFromPlayer = Math.sqrt(x * x + z * z);
            if (distFromPlayer < 100) {
                attempts++;
                continue;
            }

            validPosition = enemyPositions.every(pos => {
                const dx = x - pos[0];
                const dz = z - pos[1];
                return Math.sqrt(dx * dx + dz * dz) >= 80;
            });

            attempts++;
        }

        if (validPosition) {
            enemyPositions.push([x, z]);
        }
    }

    state.enemyTanks.length = 0;
    enemyPositions.forEach(([x, z]) => spawnEnemyAtPosition(x, z));
    console.log(`Created ${state.enemyTanks.length} enemy tanks`);
}

function chooseEnemyArchetype(x, z) {
    const edgeDistance = Math.max(0, Math.abs(x) - GRID_SIZE * 0.6, Math.abs(z) - GRID_SIZE * 0.6);
    const edgeBias = Math.min(0.4, edgeDistance / (GRID_SIZE * 0.4));
    const coverage = state.enemyTanks.length / (CONFIG.ENEMY_COUNT || 1);

    const weights = {
        trooper: state.enemyArchetypes.trooper.weight,
        sniper: state.enemyArchetypes.sniper.weight + edgeBias,
        dasher: state.enemyArchetypes.dasher.weight + coverage * 0.15,
        support: state.enemyArchetypes.support.weight + coverage * 0.2
    };

    const totalWeight = Object.values(weights).reduce((sum, w) => sum + w, 0);
    let roll = Math.random() * totalWeight;
    for (const [key, weight] of Object.entries(weights)) {
        if (roll < weight) {
            return state.enemyArchetypes[key];
        }
        roll -= weight;
    }
    return state.enemyArchetypes.trooper;
}

export function spawnEnemyAtPosition(x, z, archetypeKey = null, options = {}) {
    const archetype = archetypeKey
        ? state.enemyArchetypes[archetypeKey] || state.enemyArchetypes.trooper
        : chooseEnemyArchetype(x, z);

    const terrainHeight = getTerrainHeight(x, z);
    const enemyTankGroup = new THREE.Group();

    const bodyGeometry = new THREE.BoxGeometry(8, 2.8, 12);
    const bodyMaterial = new THREE.MeshStandardMaterial({
        color: archetype.bodyColor || 0xff6600,
        emissive: new THREE.Color(archetype.bodyColor || 0xff3300).multiplyScalar(0.6),
        emissiveIntensity: 0.45,
        metalness: 0.75,
        roughness: 0.25
    });
    const bodyMesh = new THREE.Mesh(bodyGeometry, bodyMaterial);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    enemyTankGroup.add(bodyMesh);

    const turretGeometry = new THREE.CylinderGeometry(2.8, 3.2, 2, 8);
    const turretMaterial = new THREE.MeshStandardMaterial({
        color: bodyMaterial.color,
        emissive: bodyMaterial.emissive,
        emissiveIntensity: 0.5
    });
    const turretMesh = new THREE.Mesh(turretGeometry, turretMaterial);
    turretMesh.position.y = 2.4;
    turretMesh.castShadow = true;
    enemyTankGroup.add(turretMesh);

    const cannonGeometry = new THREE.CylinderGeometry(0.35, 0.35, 6.2, 8);
    const cannonMaterial = new THREE.MeshStandardMaterial({
        color: 0xf5f5f5,
        emissive: new THREE.Color(archetype.projectileColor),
        emissiveIntensity: 0.4
    });
    const cannonMesh = new THREE.Mesh(cannonGeometry, cannonMaterial);
    cannonMesh.position.set(0, 2.4, 4.8);
    cannonMesh.rotation.x = Math.PI / 2;
    cannonMesh.castShadow = true;
    enemyTankGroup.add(cannonMesh);

    enemyTankGroup.position.set(x, terrainHeight + HOVER_HEIGHT * 4, z);
    enemyTankGroup.rotation.y = Math.random() * Math.PI * 2;
    scene.add(enemyTankGroup);

    const glowGeometry = new THREE.SphereGeometry(12, 10, 10);
    const glowMaterial = new THREE.MeshBasicMaterial({
        color: archetype.projectileColor,
        transparent: true,
        opacity: 0.08,
        depthWrite: false
    });
    const glow = new THREE.Mesh(glowGeometry, glowMaterial);
    glow.position.set(0, 2, 0);
    enemyTankGroup.add(glow);

    const baseHealth = Math.max(
        1,
        Math.round((options.healthOverride ?? ENEMY_BASE_HEALTH) * (archetype.healthMultiplier ?? 1))
    );
    const enemy = {
        mesh: enemyTankGroup,
        turret: turretMesh,
        cannon: cannonMesh,
        glow,
        x,
        y: terrainHeight + HOVER_HEIGHT * 4,
        z,
        health: baseHealth,
        maxHealth: baseHealth,
        destroyed: false,
        id: state.enemyTanks.length,
        lastFireTime: Date.now() + Math.random() * 3000,
        fireRate: THREE.MathUtils.randInt(archetype.fireRateRange[0], archetype.fireRateRange[1]),
        initialRotation: enemyTankGroup.rotation.y,
        archetype: archetype.key,
        detectionRange: archetype.detectionRange,
        projectileSpeed: archetype.projectileSpeed,
        projectileColor: archetype.projectileColor,
        damage: archetype.damage,
        nextDashTime: Date.now() + (archetype.dashInterval || 0),
        supportReadyAt: Date.now() + (archetype.supportCooldown || 0),
        tempShieldUntil: 0,
        shieldFX: null,
        isSummoned: options.summoned || false,
        sniperStrafeDir: archetype.key === 'sniper' ? (Math.random() < 0.5 ? 1 : -1) : null,
        sniperOrbitPhase: archetype.key === 'sniper' ? Math.random() * Math.PI * 2 : 0,
        nextStrafeFlip: archetype.key === 'sniper'
            ? Date.now() + 2000 + Math.random() * 3000
            : 0,
        supportWanderTarget: archetype.key === 'support' ? null : undefined,
        nextSupportWander: archetype.key === 'support'
            ? Date.now() + 1500 + Math.random() * 2500
            : 0
    };

    state.enemyTanks.push(enemy);
    return enemy;
}

function applyEnemyShield(enemy, duration = 3000) {
    enemy.tempShieldUntil = Date.now() + duration;
    if (!enemy.shieldFX) {
        const geometry = new THREE.SphereGeometry(9, 12, 12);
        const material = new THREE.MeshBasicMaterial({
            color: 0x88ddff,
            transparent: true,
            opacity: 0.25,
            depthWrite: false
        });
        enemy.shieldFX = new THREE.Mesh(geometry, material);
        enemy.mesh.add(enemy.shieldFX);
    }
    enemy.shieldFX.visible = true;
}

function clearEnemyShield(enemy) {
    if (enemy.shieldFX) {
        enemy.mesh.remove(enemy.shieldFX);
        if (enemy.shieldFX.geometry) enemy.shieldFX.geometry.dispose();
        if (enemy.shieldFX.material) enemy.shieldFX.material.dispose();
        enemy.shieldFX = null;
    }
}

export function updateEnemyTanks() {
    if (state.gameOver || state.isTransitioning) return;

    const currentTime = Date.now();

    state.enemyTanks.forEach(enemy => {
        if (enemy.destroyed || !enemy.mesh) return;

        const dx = state.tankMesh.position.x - enemy.mesh.position.x;
        const dz = state.tankMesh.position.z - enemy.mesh.position.z;
        const distanceToPlayer = Math.sqrt(dx * dx + dz * dz);
        const detectionRange = enemy.detectionRange || 300;

        if (enemy.archetype === 'support') {
            handleSupportBehavior(enemy, currentTime);
            handleSupportWander(enemy, currentTime);
        }
        if (enemy.archetype === 'dasher') {
            handleDasherBehavior(enemy, currentTime, dx, dz);
        }
        if (enemy.archetype === 'sniper') {
            handleSniperBehavior(enemy, currentTime, distanceToPlayer, dx, dz);
        }

        if (distanceToPlayer < detectionRange) {
            const angleToPlayer = Math.atan2(dx, dz);
            const enemyFacing = enemy.mesh.rotation.y;
            let angleDiff = angleToPlayer - enemyFacing;
            while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
            while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;

            const inFieldOfView = Math.abs(angleDiff) < Math.PI / 2;

            if (inFieldOfView) {
                const rotationSpeed = enemy.archetype === 'sniper' ? 0.02 : 0.03;
                enemy.mesh.rotation.y += angleDiff * rotationSpeed;
                enemy.turret.rotation.y = 0;

                const facingAccuracy = Math.abs(angleDiff) < Math.PI / 12;

                if (facingAccuracy && currentTime - enemy.lastFireTime > enemy.fireRate) {
                    const direction = new THREE.Vector3(
                        state.tankMesh.position.x - enemy.mesh.position.x,
                        state.tankMesh.position.y - enemy.mesh.position.y + 1,
                        state.tankMesh.position.z - enemy.mesh.position.z
                    ).normalize();

                    fireEnemyProjectile(enemy, direction, currentTime);
                }
            } else {
                enemy.mesh.rotation.y += 0.01;
            }
        } else {
            enemy.mesh.rotation.y += 0.005;
        }

        keepEnemyWithinArena(enemy, currentTime);
        positionEnemyOnTerrain(enemy);

        if (enemy.tempShieldUntil && enemy.tempShieldUntil < currentTime) {
            clearEnemyShield(enemy);
            enemy.tempShieldUntil = 0;
        }
    });
}

function positionEnemyOnTerrain(enemy) {
    if (!enemy.mesh) return;
    const terrainHeight = getTerrainHeight(enemy.mesh.position.x, enemy.mesh.position.z);
    enemy.mesh.position.y = terrainHeight + HOVER_HEIGHT * 4;
    enemy.x = enemy.mesh.position.x;
    enemy.y = enemy.mesh.position.y;
    enemy.z = enemy.mesh.position.z;
}

function handleSupportBehavior(enemy, currentTime) {
    const archetype = state.enemyArchetypes[enemy.archetype] || state.enemyArchetypes.support;
    if (!archetype) return;
    if (currentTime < enemy.supportReadyAt) return;

    enemy.supportReadyAt = currentTime + (archetype.supportCooldown || 6000);
    const allies = state.enemyTanks
        .filter(target => !target.destroyed && target !== enemy)
        .filter(target => target.mesh.position.distanceTo(enemy.mesh.position) < (archetype.supportRadius || 120))
        .slice(0, 3);

    allies.forEach(ally => applyEnemyShield(ally, archetype.shieldDuration || 4000));

    const pulseGeometry = new THREE.RingGeometry(5, archetype.supportRadius || 120, 32);
    const pulseMaterial = new THREE.MeshBasicMaterial({
        color: 0x55ffee,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide
    });
    const pulse = new THREE.Mesh(pulseGeometry, pulseMaterial);
    pulse.rotation.x = -Math.PI / 2;
    pulse.position.copy(enemy.mesh.position);
    scene.add(pulse);
    setTimeout(() => {
        scene.remove(pulse);
        pulseGeometry.dispose();
        pulseMaterial.dispose();
    }, 500);
}

function handleSupportWander(enemy, currentTime) {
    if (enemy.archetype !== 'support' || !enemy.mesh) return;
    const archetype = state.enemyArchetypes.support;
    if (!archetype) return;

    if (!enemy.supportWanderTarget || currentTime >= enemy.nextSupportWander) {
        const radius = archetype.wanderRadius || 25;
        const angle = Math.random() * Math.PI * 2;
        const targetX = enemy.mesh.position.x + Math.cos(angle) * radius;
        const targetZ = enemy.mesh.position.z + Math.sin(angle) * radius;
        enemy.supportWanderTarget = new THREE.Vector3(targetX, enemy.mesh.position.y, targetZ);
        enemy.nextSupportWander = currentTime + (archetype.wanderPause || 3000);
    }

    const target = enemy.supportWanderTarget;
    if (!target) return;

    const direction = new THREE.Vector3(
        target.x - enemy.mesh.position.x,
        0,
        target.z - enemy.mesh.position.z
    );
    const distance = direction.length();
    if (distance < 1.25) {
        enemy.supportWanderTarget = null;
        enemy.nextSupportWander = currentTime + 1000 + Math.random() * 2000;
        return;
    }

    direction.normalize().multiplyScalar(archetype.wanderSpeed || 0.25);
    enemy.mesh.position.add(direction);
}

function handleDasherBehavior(enemy, currentTime, dx, dz) {
    const archetype = state.enemyArchetypes[enemy.archetype] || state.enemyArchetypes.dasher;
    if (!archetype) return;
    if (currentTime < enemy.nextDashTime) return;

    enemy.nextDashTime = currentTime + (archetype.dashInterval || 4000);
    const direction = new THREE.Vector3(dx, 0, dz).normalize();
    direction.multiplyScalar(archetype.dashStrength || 25);
    enemy.mesh.position.x += direction.x;
    enemy.mesh.position.z += direction.z;
}

function handleSniperBehavior(enemy, currentTime, distanceToPlayer, dx, dz) {
    const archetype = state.enemyArchetypes[enemy.archetype] || state.enemyArchetypes.sniper;
    if (!archetype || !enemy.mesh) return;

    if (typeof enemy.sniperStrafeDir !== 'number' || enemy.sniperStrafeDir === 0) {
        enemy.sniperStrafeDir = Math.random() < 0.5 ? 1 : -1;
    }
    if (!enemy.nextStrafeFlip) {
        enemy.nextStrafeFlip = currentTime + 2500 + Math.random() * 3000;
    } else if (currentTime >= enemy.nextStrafeFlip) {
        const keepDirection = Math.random() > 0.85;
        enemy.sniperStrafeDir = keepDirection ? enemy.sniperStrafeDir : enemy.sniperStrafeDir * -1;
        enemy.nextStrafeFlip = currentTime + 2200 + Math.random() * 3500;
    }

    if (typeof enemy.sniperOrbitPhase !== 'number') {
        enemy.sniperOrbitPhase = Math.random() * Math.PI * 2;
    }
    enemy.sniperOrbitPhase += 0.01;

    const toPlayer = new THREE.Vector3(dx, 0, dz);
    const distance = Math.max(1, distanceToPlayer);
    const radialDir = toPlayer.clone().normalize();
    const tangentDir = new THREE.Vector3(-radialDir.z, 0, radialDir.x).normalize().multiplyScalar(enemy.sniperStrafeDir);

    const desired = archetype.preferredDistance || 260;
    const slack = Math.max(28, desired * 0.15);
    const delta = distance - desired;
    const radialMove = radialDir.clone();
    if (Math.abs(delta) > slack) {
        radialMove.multiplyScalar(delta > 0 ? 1.6 : -2.1);
    } else {
        radialMove.multiplyScalar((delta / slack) * 0.6);
    }

    const retreatCap = 0.9;
    const advanceCap = 2.3;
    const radialMagnitude = radialMove.length();
    if (delta > 0 && radialMagnitude > retreatCap) {
        radialMove.setLength(retreatCap);
    } else if (delta <= 0 && radialMagnitude > advanceCap) {
        radialMove.setLength(advanceCap);
    }

    const orbitSpeed = 0.95 + Math.sin(enemy.sniperOrbitPhase) * 0.25;
    const pacing = 0.9 + Math.cos(currentTime * 0.001 + enemy.id) * 0.12;
    tangentDir.multiplyScalar(orbitSpeed * pacing);

    const jitter = (Math.random() - 0.5) * 0.18;
    tangentDir.multiplyScalar(1 + jitter);

    enemy.mesh.position.x += tangentDir.x + radialMove.x;
    enemy.mesh.position.z += tangentDir.z + radialMove.z;
}

function keepEnemyWithinArena(enemy, currentTime = Date.now()) {
    if (!enemy.mesh) return;
    const limit = GRID_SIZE - 25;
    const pos = enemy.mesh.position;
    let bounced = false;

    if (pos.x > limit) { pos.x = limit; bounced = true; }
    if (pos.x < -limit) { pos.x = -limit; bounced = true; }
    if (pos.z > limit) { pos.z = limit; bounced = true; }
    if (pos.z < -limit) { pos.z = -limit; bounced = true; }

    if (bounced && enemy.archetype === 'sniper' && typeof enemy.sniperStrafeDir === 'number') {
        enemy.sniperStrafeDir *= -1;
        enemy.nextStrafeFlip = currentTime + 1200 + Math.random() * 1800;
    }
}

export function destroyEnemyTank(enemy, options = {}) {
    if (!enemy || enemy.destroyed) return false;

    const { playSound = true } = options;
    enemy.destroyed = true;

    const impactPosition = enemy.mesh && enemy.mesh.position
        ? enemy.mesh.position.clone()
        : new THREE.Vector3();

    createTankDestructionEffect(impactPosition.clone());
    if (playSound) {
        playExplosionSound(impactPosition, 'enemy');
    }

    if (enemy.mesh) {
        scene.remove(enemy.mesh);
    }

    clearEnemyShield(enemy);

    if (enemy.glow) {
        if (enemy.glow.parent) enemy.glow.parent.remove(enemy.glow);
        if (enemy.glow.geometry) enemy.glow.geometry.dispose();
        if (enemy.glow.material) enemy.glow.material.dispose();
        enemy.glow = null;
    }

    console.log(`Enemy tank ${enemy.id ?? '?'} destroyed!`);
    return true;
}

export function bossSummonMinions(count = 2) {
    if (!state.bossArena) return;
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const radius = state.bossArena.radius * 0.6;
        const x = state.bossArena.center.x + Math.cos(angle) * radius;
        const z = state.bossArena.center.z + Math.sin(angle) * radius;
        spawnEnemyAtPosition(x, z, null, { summoned: true });
    }
}
