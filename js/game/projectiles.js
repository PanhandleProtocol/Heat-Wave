import CONFIG from '../config.js';
import {
    state,
    PRIMARY_FIRE_RATE,
    SECONDARY_FIRE_RATE,
    PRIMARY_HITS_TO_KILL,
    SECONDARY_HITS_TO_KILL,
    ENEMY_BASE_HEALTH,
    BOSS_PROJECTILE_SPEED,
    BOSS_DAMAGE
} from './state.js';
import { scene, camera, triggerCameraShake } from './scene.js';
import { getTerrainHeight } from './terrain.js';
import {
    createMuzzleFlash,
    createEnemyMuzzleFlash,
    createImpactEffect,
    createExplosionEffect,
    createSpawnEffect
} from './effects.js';
import {
    playShootSound,
    playEnemyShootSound,
    playHitSound
} from './audio.js';
import { updateHealthUI } from './hud.js';
import { destroyEnemyTank } from './enemies.js';

const THREE = globalThis.THREE;

let bossDamageHandler = null;
let playerDeathHandler = null;
let enemyDestroyedHandler = null;

export function registerProjectileHandlers({ onBossDamage, onPlayerDeath, onEnemyDestroyed } = {}) {
    if (typeof onBossDamage === 'function') {
        bossDamageHandler = onBossDamage;
    }
    if (typeof onPlayerDeath === 'function') {
        playerDeathHandler = onPlayerDeath;
    }
    if (typeof onEnemyDestroyed === 'function') {
        enemyDestroyedHandler = onEnemyDestroyed;
    }
}

export function attemptWeaponFire(weaponType = 'primary') {
    const currentTime = Date.now();
    const baseInterval = weaponType === 'primary' ? PRIMARY_FIRE_RATE : SECONDARY_FIRE_RATE;
    const fireInterval = weaponType === 'primary' && state.cannonOverdriveActive
        ? baseInterval * 0.5
        : baseInterval;
    const lastFire = weaponType === 'primary' ? state.lastPrimaryFireTime : state.lastSecondaryFireTime;

    if (currentTime - lastFire < fireInterval) return;

    firePlayerProjectile(weaponType);

    if (weaponType === 'primary') {
        state.lastPrimaryFireTime = currentTime;
    } else {
        state.lastSecondaryFireTime = currentTime;
    }
}

function firePlayerProjectile(weaponType) {
    const baseDirection = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const spawnDirections = [baseDirection.clone()];

    if (weaponType === 'secondary' && state.spreadShotActive) {
        const yawAxis = new THREE.Vector3(0, 1, 0);
        const offset = 0.12;
        spawnDirections.push(baseDirection.clone().applyAxisAngle(yawAxis, offset));
        spawnDirections.push(baseDirection.clone().applyAxisAngle(yawAxis, -offset));
    }

    const isPrimary = weaponType === 'primary';
    const projectileRadius = isPrimary ? 0.06 : 0.045;
    const projectileLength = isPrimary ? 1.2 : 0.9;
    const projectileColor = isPrimary ? 0xcccccc : 0x66ccff;
    const projectileGeometry = new THREE.CylinderGeometry(
        projectileRadius,
        projectileRadius,
        projectileLength,
        6
    );
    const projectileMaterial = new THREE.MeshBasicMaterial({
        color: projectileColor
    });

    const muzzleAnchor = new THREE.Vector3(0.4, -0.3, -1.1);
    const muzzleWorld = muzzleAnchor.clone().applyMatrix4(camera.matrixWorld);
    createMuzzleFlash(muzzleWorld.clone());
    playShootSound(weaponType, muzzleWorld);

    spawnDirections.forEach((direction, index) => {
        const projectile = new THREE.Mesh(
            projectileGeometry.clone(),
            projectileMaterial.clone()
        );
        projectile.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);

        const spawnPosition = camera.position.clone();
        spawnPosition.x += 0.4;
        spawnPosition.y -= 0.3;

        const lateral = new THREE.Vector3().crossVectors(direction, new THREE.Vector3(0, 1, 0)).normalize();
        const lateralOffset = (index - (spawnDirections.length - 1) / 2) * 0.15;
        if (isFinite(lateralOffset)) {
            spawnPosition.add(lateral.multiplyScalar(lateralOffset));
        }
        spawnPosition.add(direction.clone().multiplyScalar(1));
        projectile.position.copy(spawnPosition);

        projectile.direction = direction.clone().normalize();
        projectile.speed = CONFIG.PROJECTILE_SPEED * (state.overdriveActive ? 1.1 : 1);
        projectile.created = Date.now();
        projectile.lifetime = 8000;
        projectile.weaponType = weaponType;
        projectile.hitsToKill = isPrimary ? PRIMARY_HITS_TO_KILL : SECONDARY_HITS_TO_KILL;

        const glowGeometry = new THREE.SphereGeometry(projectileRadius * 1.6, 8, 8);
        const glowMaterial = new THREE.MeshBasicMaterial({
            color: projectileColor,
            transparent: true,
            opacity: 0.6,
            depthWrite: false
        });
        const glow = new THREE.Mesh(glowGeometry, glowMaterial);
        glow.position.y = projectileLength * 0.25;
        projectile.add(glow);
        projectile.userData.glow = glow;

        const trailGeometry = new THREE.ConeGeometry(projectileRadius * 0.9, 2, 8, 1, true);
        const trailMaterial = new THREE.MeshBasicMaterial({
            color: projectileColor,
            transparent: true,
            opacity: 0.35,
            depthWrite: false
        });
        const trail = new THREE.Mesh(trailGeometry, trailMaterial);
        trail.rotation.x = Math.PI;
        trail.position.y = -projectileLength * 0.4;
        projectile.add(trail);
        projectile.userData.trail = trail;

        scene.add(projectile);
        state.projectiles.push(projectile);
    });

    projectileGeometry.dispose();
    projectileMaterial.dispose();

    const recoilBoost = weaponType === 'secondary' ? 0.08 : 0.06;
    const spreadBonus = state.spreadShotActive && weaponType === 'secondary' ? 1.4 : 1;
    state.weaponRecoil.target = Math.min(state.weaponRecoil.target + recoilBoost * spreadBonus, 0.4);
    const shakeAmount = weaponType === 'primary' ? 0.035 : 0.02;
    const shakeBonus = state.spreadShotActive && weaponType === 'secondary' ? 1.25 : 1;
    triggerCameraShake(shakeAmount * shakeBonus);
}

export function fireEnemyProjectile(enemy, direction, currentTime) {
    if (!enemy || !enemy.mesh) return;

    const projectileGeometry = new THREE.CylinderGeometry(0.2, 0.2, 4.0, 6);
    const projectileMaterial = new THREE.MeshBasicMaterial({
        color: enemy.projectileColor || 0xff6600,
        transparent: true,
        opacity: 0.9
    });
    const projectile = new THREE.Mesh(projectileGeometry, projectileMaterial);
    projectile.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);

    projectile.position.copy(enemy.mesh.position);
    projectile.position.y += 2.4;
    const cannonOffset = new THREE.Vector3(0, 0, 8);
    cannonOffset.applyQuaternion(enemy.mesh.quaternion);
    projectile.position.add(cannonOffset);

    projectile.direction = direction.clone();
    projectile.speed = enemy.projectileSpeed || 2.5;
    projectile.created = currentTime;
    projectile.lifetime = 6000;
    projectile.isEnemyProjectile = true;
    projectile.damageAmount = enemy.damage || state.enemyProjectileDamage;

    const glowGeometry = new THREE.SphereGeometry(0.45, 8, 8);
    const glowMaterial = new THREE.MeshBasicMaterial({
        color: enemy.projectileColor || 0xff6600,
        transparent: true,
        opacity: 0.55,
        depthWrite: false
    });
    const glow = new THREE.Mesh(glowGeometry, glowMaterial);
    glow.position.y = 2;
    projectile.add(glow);
    projectile.userData.glow = glow;

    const trailGeometry = new THREE.ConeGeometry(0.35, 1.8, 6, 1, true);
    const trailMaterial = new THREE.MeshBasicMaterial({
        color: enemy.projectileColor || 0xff6600,
        transparent: true,
        opacity: 0.3,
        depthWrite: false
    });
    const trail = new THREE.Mesh(trailGeometry, trailMaterial);
    trail.rotation.x = Math.PI;
    trail.position.y = -2;
    projectile.add(trail);
    projectile.userData.trail = trail;

    scene.add(projectile);
    state.projectiles.push(projectile);

    enemy.lastFireTime = currentTime;
    createEnemyMuzzleFlash(enemy.mesh.position, enemy.projectileColor || 0xff6600);
    playEnemyShootSound(enemy.mesh.position.clone());
}

export function fireBossProjectile(direction) {
    if (!state.boss || !state.boss.mesh) return;
    const projectileGeometry = new THREE.SphereGeometry(0.9, 16, 16);
    const projectileMaterial = new THREE.MeshStandardMaterial({
        color: 0xffaa00,
        emissive: 0xff6600
    });
    const projectile = new THREE.Mesh(projectileGeometry, projectileMaterial);
    projectile.position.copy(state.boss.mesh.position);
    projectile.position.y += 2;
    projectile.direction = direction.clone();
    projectile.speed = BOSS_PROJECTILE_SPEED;
    projectile.created = Date.now();
    projectile.lifetime = 8000;
    projectile.isEnemyProjectile = true;
    projectile.damageAmount = BOSS_DAMAGE;
    scene.add(projectile);
    state.projectiles.push(projectile);
}

export function clearProjectiles() {
    state.projectiles.forEach(projectile => {
        scene.remove(projectile);
        if (projectile.geometry) projectile.geometry.dispose();
        if (projectile.material) projectile.material.dispose();
        disposeProjectileVisuals(projectile);
    });
    state.projectiles.length = 0;
}

export function updateProjectiles() {
    const now = Date.now();

    for (let i = state.projectiles.length - 1; i >= 0; i--) {
        const projectile = state.projectiles[i];
        const previousPosition = projectile.position.clone();

        const moveAmount = projectile.direction.clone().multiplyScalar(projectile.speed);
        projectile.position.add(moveAmount);
        const travelDistance = moveAmount.length();

        if (now - projectile.created > projectile.lifetime) {
            removeProjectileAtIndex(i);
            continue;
        }

        if (projectile.isEnemyProjectile) {
            if (handlePlayerCollision(projectile, i)) {
                continue;
            }
        } else {
            if (handleEnemyCollision(projectile, i, now)) {
                continue;
            }
            if (handleBossCollision(projectile, i)) {
                continue;
            }
        }

        if (i >= state.projectiles.length) continue;

        const buildingHit = checkBuildingIntersection(projectile, previousPosition, travelDistance);
        if (buildingHit) {
            removeProjectileAtIndex(i);
            continue;
        }

        if (i >= state.projectiles.length) continue;

        const terrainHeight = getTerrainHeight(projectile.position.x, projectile.position.z);
        if (projectile.position.y <= terrainHeight) {
            createImpactEffect(projectile.position.clone());
            removeProjectileAtIndex(i);
            continue;
        }
    }
}

function handlePlayerCollision(projectile, index) {
    const distanceToPlayer = projectile.position.distanceTo(state.tankMesh.position);
    if (distanceToPlayer >= 8.0) return false;

    const incomingDamage = typeof projectile.damageAmount === 'number'
        ? projectile.damageAmount
        : state.enemyProjectileDamage;
    const now = Date.now();
    const shieldBlocking = state.shieldActive && now < state.shieldExpiresAt;

    if (shieldBlocking) {
        console.log('Shield absorbed incoming damage.');
        createSpawnEffect(state.tankMesh.position.clone(), 0x66ffcc);
    } else if (!state.godModeEnabled) {
        state.playerHealth -= incomingDamage;
        console.log(`Player hit! Health: ${state.playerHealth}`);
        playHitSound(projectile.position.clone());
        updateHealthUI();
        state.damageFlash = 1;

        const healthElement = document.getElementById('healthValue');
        if (healthElement) {
            healthElement.style.color = '#ff0000';
            setTimeout(() => {
                healthElement.style.color = '#ff0066';
            }, 200);
        }

        if (state.playerHealth <= 0) {
            state.playerHealth = 0;
            updateHealthUI();
            if (typeof playerDeathHandler === 'function') {
                playerDeathHandler();
            }
        }
    } else {
        console.log('God mode active -- damage ignored.');
    }

    createExplosionEffect(projectile.position.clone());
    removeProjectileAtIndex(index);
    return true;
}

function handleEnemyCollision(projectile, index, now) {
    for (let j = state.enemyTanks.length - 1; j >= 0; j--) {
        const enemy = state.enemyTanks[j];
        if (enemy.destroyed) continue;

        const distance = projectile.position.distanceTo(enemy.mesh.position);
        if (distance >= 10.0) continue;

        createExplosionEffect(projectile.position.clone());
        playHitSound(enemy.mesh.position.clone());
        const hitsToKill = projectile.hitsToKill || PRIMARY_HITS_TO_KILL;
        const enemyMaxHealth = enemy.maxHealth || ENEMY_BASE_HEALTH;
        const shielded = enemy.tempShieldUntil && enemy.tempShieldUntil > now;
        const damage = (enemyMaxHealth / hitsToKill) * (shielded ? 0.45 : 1);
        enemy.health = Math.max(enemy.health - damage, 0);
        console.log(`Enemy tank ${enemy.id ?? '?'} hit! Health: ${enemy.health.toFixed(2)}`);

        if (shielded && enemy.shieldFX) {
            enemy.shieldFX.material.opacity = 0.35;
        }

        if (enemy.health <= 0) {
            const destroyed = destroyEnemyTank(enemy);
            if (destroyed && typeof enemyDestroyedHandler === 'function') {
                enemyDestroyedHandler();
            }
        } else {
            const tankBody = enemy.mesh.children[0];
            const originalColor = tankBody.material.color.clone();
            tankBody.material.color.setHex(0xff0000);
            setTimeout(() => {
                tankBody.material.color.copy(originalColor);
            }, 200);
        }

        removeProjectileAtIndex(index);
        return true;
    }

    return false;
}

function handleBossCollision(projectile, index) {
    if (!state.bossActive || !state.boss || state.boss.destroyed || !state.boss.mesh) {
        return false;
    }

    const distanceToBoss = projectile.position.distanceTo(state.boss.mesh.position);
    if (distanceToBoss >= 12) return false;

    const hitsToKill = projectile.hitsToKill || PRIMARY_HITS_TO_KILL;
    const bossDamage = state.boss.maxHealth / (hitsToKill * 3);
    if (typeof bossDamageHandler === 'function') {
        bossDamageHandler(bossDamage);
    }

    createExplosionEffect(projectile.position.clone());
    playHitSound(state.boss.mesh.position.clone());
    removeProjectileAtIndex(index);
    return true;
}

function checkBuildingIntersection(projectile, previousPosition, travelDistance) {
    const buildingCandidates = state.buildingGrid.queryCircle(
        projectile.position.x,
        projectile.position.z,
        12 + travelDistance
    );
    for (const building of buildingCandidates) {
        if (!building || !building.bounds) continue;
        const hitRatio = segmentIntersectionRatio(previousPosition, projectile.position, building.bounds);
        if (hitRatio === null) continue;

        const impactPoint = state.tempImpactPoint.copy(previousPosition).lerp(
            projectile.position,
            Math.min(1, Math.max(0, hitRatio))
        );
        createImpactEffect(impactPoint);
        return true;
    }
    return false;
}

function removeProjectileAtIndex(index) {
    const projectile = state.projectiles[index];
    if (!projectile) return;
    scene.remove(projectile);
    if (projectile.geometry) projectile.geometry.dispose();
    if (projectile.material) projectile.material.dispose();
    disposeProjectileVisuals(projectile);
    state.projectiles.splice(index, 1);
}

function segmentIntersectionRatio(start, end, bounds) {
    const dir = end.clone().sub(start);
    const invDir = new THREE.Vector3(
        dir.x !== 0 ? 1 / dir.x : Infinity,
        dir.y !== 0 ? 1 / dir.y : Infinity,
        dir.z !== 0 ? 1 / dir.z : Infinity
    );

    let tMin = 0;
    let tMax = 1;

    const axisCheck = (startVal, inv, min, max) => {
        if (inv === Infinity || inv === -Infinity) {
            return startVal >= min && startVal <= max;
        }
        const t1 = (min - startVal) * inv;
        const t2 = (max - startVal) * inv;
        const tNear = Math.min(t1, t2);
        const tFar = Math.max(t1, t2);
        tMin = Math.max(tMin, tNear);
        tMax = Math.min(tMax, tFar);
        return tMin <= tMax;
    };

    if (!axisCheck(start.x, invDir.x, bounds.minX, bounds.maxX)) return null;
    if (!axisCheck(start.y, invDir.y, bounds.minY, bounds.maxY)) return null;
    if (!axisCheck(start.z, invDir.z, bounds.minZ, bounds.maxZ)) return null;

    if (tMax < 0 || tMin > 1) return null;
    return Math.max(tMin, 0);
}

function disposeProjectileVisuals(projectile) {
    if (!projectile.userData) return;
    if (projectile.userData.glow) {
        if (projectile.userData.glow.parent) {
            projectile.userData.glow.parent.remove(projectile.userData.glow);
        }
        if (projectile.userData.glow.geometry) projectile.userData.glow.geometry.dispose();
        if (projectile.userData.glow.material) projectile.userData.glow.material.dispose();
        projectile.userData.glow = null;
    }
    if (projectile.userData.trail) {
        if (projectile.userData.trail.parent) {
            projectile.userData.trail.parent.remove(projectile.userData.trail);
        }
        if (projectile.userData.trail.geometry) projectile.userData.trail.geometry.dispose();
        if (projectile.userData.trail.material) projectile.userData.trail.material.dispose();
        projectile.userData.trail = null;
    }
}
