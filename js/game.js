import CONFIG from './config.js';
import BOSS_ATTACK_POOLS from './data/bossPatterns.js';
import { generateBiomeHeightmap } from './core/terrainGenerator.js';
import { createBeatReactiveGrid } from './game/ground/beatReactiveGrid.js';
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
    TERRAIN_FORCE_MULTIPLIER,
    BASE_FIRE_RATE,
    PRIMARY_FIRE_RATE,
    SECONDARY_FIRE_RATE,
    PRIMARY_HITS_TO_KILL,
    SECONDARY_HITS_TO_KILL,
    ENEMY_BASE_HEALTH,
    AUDIO_MASTER_VOLUME,
    AUDIO_WEAPON_VOLUME,
    AUDIO_IMPACT_VOLUME,
    AUDIO_BOOST_VOLUME,
    AUDIO_AMBIENT_VOLUME,
    BOSS_HEALTH,
    BOSS_FIRE_RATE,
    BOSS_PROJECTILE_SPEED,
    BOSS_DAMAGE,
    POWERUP_COUNT,
    POWERUP_HEAL_AMOUNT,
    BASE_PLAYER_HEALTH,
    BASE_ENEMY_PROJECTILE_DAMAGE,
    DIFFICULTY_PRESETS,
    ENEMY_ARCHETYPE_TEMPLATES,
    heightmapResolution,
    heightScale,
    FIXED_DT,
    MAX_ACCUMULATED_TIME,
    CAMERA_SHAKE_DECAY,
    SEGMENT_EPSILON,
    getDifficultySettings,
    calculateMaxHealth,
    calculateEnemyProjectileDamage,
    refreshEnemyArchetypes
} from './game/state.js';
import {
    scene,
    camera,
    renderer,
    spawnAtmosphereColumns,
    triggerCameraShake,
    applyCameraShake
} from './game/scene.js';
import { getTerrainHeight } from './game/terrain.js';
import {
    initAudio,
    setupAudioUnlockHandlers,
    playExplosionSound,
    playJumpSound,
    playBoostSound,
    playPortalSound,
    playLevelShiftSound,
    analyzeMusicBass,
    ensureMusicPlayerInitialized,
    stopMusic as stopMusicPlayback,
    setMusicVolume as setMusicVolumeLevel,
    getMusicDebugInfo,
    updateAudioListener
} from './game/audio.js';
import {
    initHUDCanvas,
    resizeHudCanvas,
    updateDebugInfo,
    updateFPS,
    toggleDebugMode,
    toggleFPS,
    drawHUD,
    updateHealthUI
} from './game/hud.js';
import {
    createDespawnEffect,
    createSpawnEffect,
    createImpactEffect,
    createExplosionEffect,
    createTankDestructionEffect
} from './game/effects.js';
import {
    spawnPowerups,
    clearPowerups,
    updatePowerups,
    checkPowerupCollisions,
    updatePowerupObjectives,
    checkPowerupObjectives,
    updateTimedPowerups
} from './game/powerups.js';
import { initPlayerControls, updatePlayerPhysics } from './game/player.js';
import {
    createEnemyTanks,
    updateEnemyTanks,
    destroyEnemyTank,
    bossSummonMinions
} from './game/enemies.js';
import {
    attemptWeaponFire,
    updateProjectiles,
    clearProjectiles,
    fireBossProjectile,
    registerProjectileHandlers
} from './game/projectiles.js';

(function attachGlobalErrorHandlers() {
    const ensureBanner = () => {
        let banner = document.getElementById('hw-error-banner');
        if (!banner) {
            banner = document.createElement('div');
            banner.id = 'hw-error-banner';
            banner.style.position = 'fixed';
            banner.style.bottom = '10px';
            banner.style.left = '10px';
            banner.style.right = '10px';
            banner.style.zIndex = '9999';
            banner.style.background = 'rgba(0,0,0,0.85)';
            banner.style.color = '#ff6666';
            banner.style.fontFamily = 'monospace';
            banner.style.fontSize = '12px';
            banner.style.padding = '10px';
            banner.style.border = '1px solid #ff3366';
            banner.style.whiteSpace = 'pre-wrap';
            document.addEventListener('DOMContentLoaded', () => {
                document.body.appendChild(banner);
            }, { once: true });
        }
        return banner;
    };

    window.addEventListener('error', event => {
        const banner = ensureBanner();
        banner.textContent = `Runtime error: ${event.message}\n(see browser console for details)`;
        banner.style.display = 'block';
    });

    window.addEventListener('unhandledrejection', event => {
        const banner = ensureBanner();
        banner.textContent = `Unhandled promise rejection: ${event.reason}`;
        banner.style.display = 'block';
    });
})();

/**
 * ===================================
 * HEAT WAVE - Main Game Logic
 * ===================================
 *
 * A 3D first-person tank combat game built with Three.js
 *
 * This file contains all game logic including:
 * - Physics and movement system
 * - Enemy AI behavior
 * - Combat and projectile systems
 * - Terrain generation
 * - Visual effects and rendering
 * - Input handling
 *
 * FEATURES IN THIS VERSION:
 * 1. Enemy tank shields properly disappear when tanks are destroyed
 * 2. Sun billboard correctly renders from all camera angles
 * 3. Terrain RANDOMIZES on each level transition
 * 4. Enemy positions RANDOMIZE on each level transition
 * 5. Buildings regenerate with new terrain layout
 *
 * ===================================
 */

function setDifficulty(preset = 'normal', options = {}) {
    const normalizedPreset = typeof preset === 'string' ? preset.toLowerCase() : 'normal';
    if (!DIFFICULTY_PRESETS[normalizedPreset]) {
        console.warn(`Unknown difficulty preset "${preset}". Available options: ${Object.keys(DIFFICULTY_PRESETS).join(', ')}`);
        return state.currentDifficulty;
    }

    state.currentDifficulty = normalizedPreset;
    state.maxHealth = calculateMaxHealth(normalizedPreset);
    const shouldResetHealth = options.resetHealth !== false;
    state.playerHealth = shouldResetHealth ? state.maxHealth : Math.min(state.playerHealth, state.maxHealth);
    state.enemyProjectileDamage = calculateEnemyProjectileDamage(normalizedPreset);
    refreshEnemyArchetypes();
    updateHealthUI();

    console.log(`Difficulty set to ${DIFFICULTY_PRESETS[state.currentDifficulty].label}`);
    return state.currentDifficulty;
}

/* ===================================
   BOSS SYSTEM
   =================================== */
function isBossLevel(level) {
    return level > 0 && level % 3 === 0;
}

function setBossHealthVisible(visible) {
    const bossBar = document.getElementById('bossHealth');
    if (!bossBar) return;
    bossBar.style.display = visible ? 'flex' : 'none';
}

function updateBossHealthUI() {
    const fill = document.getElementById('bossHealthFill');
    const label = document.getElementById('bossHealthLabel');
    if (!fill) return;

    if (!state.bossActive || !state.boss || state.boss.destroyed) {
        fill.style.width = '0%';
        if (label) label.textContent = 'BOSS';
        return;
    }

    const percent = (state.boss.health / state.boss.maxHealth) * 100;
    fill.style.width = `${Math.max(0, Math.min(100, percent))}%`;
    if (label) label.textContent = `BOSS - ${Math.round(state.boss.health)}`;
}

function spawnBossIfNeeded() {
    if (isBossLevel(state.currentLevel)) {
        createBossArena();
        spawnBoss();
    } else {
        removeBoss();
        clearBossArena();
    }
}

function createBossArena() {
    clearBossArena();
    const center = new THREE.Vector3(
        state.currentLaneInfo ? state.currentLaneInfo.origin.x : 0,
        0,
        state.currentLaneInfo ? state.currentLaneInfo.origin.z : 0
    );
    const radius = 120;
    const floorY = getTerrainHeight(center.x, center.z) - 5;

    for (let i = state.buildings.length - 1; i >= 0; i--) {
        const building = state.buildings[i];
        const dx = building.x - center.x;
        const dz = building.z - center.z;
        if (Math.sqrt(dx * dx + dz * dz) < radius + 15) {
            scene.remove(building.mesh);
            if (building.mesh.geometry) building.mesh.geometry.dispose();
            if (building.mesh.material) building.mesh.material.dispose();
            state.buildings.splice(i, 1);
        }
    }

    const baseGeometry = new THREE.CylinderGeometry(radius, radius, 2, 64);
    const baseMaterial = new THREE.MeshStandardMaterial({
        color: 0x111133,
        emissive: new THREE.Color().setHSL(state.currentLaneInfo ? state.currentLaneInfo.hue : 0.75, 0.7, 0.35),
        emissiveIntensity: 0.35,
        metalness: 0.4,
        roughness: 0.6
    });
    const base = new THREE.Mesh(baseGeometry, baseMaterial);
    base.position.set(center.x, floorY, center.z);
    base.receiveShadow = true;
    scene.add(base);

    const ringGeometry = new THREE.TorusGeometry(radius * 0.75, 1.2, 16, 64);
    const ringMaterial = new THREE.MeshBasicMaterial({
        color: 0xff00aa,
        transparent: true,
        opacity: 0.35
    });
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(center.x, floorY + 3, center.z);
    scene.add(ring);

    state.bossArena = {
        center,
        radius,
        floorY,
        base,
        ring,
        entryPoint: new THREE.Vector3(center.x, floorY + HOVER_HEIGHT * 4, center.z + radius * 0.7)
    };
}

function clearBossArena() {
    if (!state.bossArena) return;
    ['base', 'ring'].forEach(key => {
        const mesh = state.bossArena[key];
        if (mesh) {
            scene.remove(mesh);
            if (mesh.geometry) mesh.geometry.dispose();
            if (mesh.material) mesh.material.dispose();
        }
    });
    state.bossArena = null;
}

function spawnBoss() {
    removeBoss();
    if (!state.bossArena) {
        createBossArena();
    }

    const bossGroup = new THREE.Group();
    const coreGeometry = new THREE.SphereGeometry(6, 32, 32);
    const coreMaterial = new THREE.MeshStandardMaterial({
        color: 0xff5500,
        emissive: 0xff2200,
        emissiveIntensity: 0.8,
        metalness: 0.6,
        roughness: 0.2
    });
    const coreMesh = new THREE.Mesh(coreGeometry, coreMaterial);
    coreMesh.castShadow = true;
    bossGroup.add(coreMesh);

    const ringGeometry = new THREE.TorusGeometry(10, 0.6, 16, 60);
    const ringMaterial = new THREE.MeshBasicMaterial({
        color: 0xff00aa,
        transparent: true,
        opacity: 0.7
    });
    const ringMesh = new THREE.Mesh(ringGeometry, ringMaterial);
    ringMesh.rotation.x = Math.PI / 2;
    bossGroup.add(ringMesh);

    const arenaCenter = state.bossArena ? state.bossArena.center : new THREE.Vector3(0, 0, 0);
    const spawnY = state.bossArena ? state.bossArena.floorY + 60 : getTerrainHeight(arenaCenter.x, arenaCenter.z) + 20;
    bossGroup.position.set(arenaCenter.x, spawnY, arenaCenter.z);
    scene.add(bossGroup);

    state.boss = {
        mesh: bossGroup,
        health: BOSS_HEALTH,
        maxHealth: BOSS_HEALTH,
        destroyed: false,
        introLandingY: (state.bossArena ? state.bossArena.floorY + 12 : spawnY - 10),
        introActive: true,
        phase: 'phase1',
        nextAttackTime: Date.now() + 2000
    };

    state.bossActive = true;
    setBossHealthVisible(true);
    updateBossHealthUI();
    createSpawnEffect(bossGroup.position.clone(), 0xffaa00);
    if (state.soundManager) {
        state.soundManager.setBossState(true);
    }

    if (state.bossArena && state.tankMesh) {
        state.tankMesh.position.copy(state.bossArena.entryPoint);
        state.tankMesh.position.y = state.bossArena.floorY + HOVER_HEIGHT * 4;
        state.velocity.set(0, 0, 0);
    }

    console.log(`Boss spawned for level ${state.currentLevel}!`);
}

function removeBoss() {
    if (state.boss && state.boss.mesh) {
        scene.remove(state.boss.mesh);
        state.boss.mesh.traverse(child => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) child.material.dispose();
        });
    }
    state.boss = null;
    state.bossActive = false;
    setBossHealthVisible(false);
    if (state.soundManager) {
        state.soundManager.setBossState(false);
    }
}

function damageBoss(amount) {
    if (!state.bossActive || !state.boss || state.boss.destroyed) return;
    state.boss.health = Math.max(0, state.boss.health - amount);
    updateBossHealthUI();
    if (state.boss.health <= 0) {
        handleBossDefeat();
    }
}

function handleBossDefeat() {
    if (!state.boss || state.boss.destroyed) return;
    state.boss.destroyed = true;
    createTankDestructionEffect(state.boss.mesh.position.clone());
    playExplosionSound(state.boss.mesh.position.clone(), 'enemy');
    setTimeout(() => removeBoss(), 500);
}

function getBossPhase() {
    if (!state.boss) return 'phase1';
    const ratio = state.boss.health / state.boss.maxHealth;
    if (ratio > 0.66) return 'phase1';
    if (ratio > 0.33) return 'phase2';
    return 'phase3';
}

function handleBossAttacks(currentTime) {
    if (!state.boss || state.boss.destroyed || state.boss.introActive) return;
    const phase = getBossPhase();
    const pool = BOSS_ATTACK_POOLS[phase] || BOSS_ATTACK_POOLS.phase1;
    const attack = pool[Math.floor(Math.random() * pool.length)];
    switch (attack) {
        case 'spiral':
            bossSpiralBarrage();
            break;
        case 'cone':
            bossConeBlast();
            break;
        case 'summon':
            bossSummonMinions(3);
            break;
        case 'burst':
        default:
            bossFireBurst();
            break;
    }
    const delay = phase === 'phase3' ? 1200 : phase === 'phase2' ? 1600 : 2000;
    state.boss.nextAttackTime = currentTime + delay;
}

function updateBoss() {
    if (!state.bossActive || !state.boss || state.boss.destroyed || !state.tankMesh) return;

    const currentTime = Date.now();
    if (state.boss.introActive) {
        state.boss.mesh.position.y = THREE.MathUtils.lerp(state.boss.mesh.position.y, state.boss.introLandingY, 0.08);
        if (Math.abs(state.boss.mesh.position.y - state.boss.introLandingY) < 0.5) {
            state.boss.introActive = false;
        } else {
            return;
        }
    }

    const direction = new THREE.Vector3(
        state.tankMesh.position.x - state.boss.mesh.position.x,
        (state.tankMesh.position.y + 2) - state.boss.mesh.position.y,
        state.tankMesh.position.z - state.boss.mesh.position.z
    ).normalize();

    const bossTargetRotation = Math.atan2(direction.x, direction.z);
    state.boss.mesh.rotation.y = THREE.MathUtils.lerp(state.boss.mesh.rotation.y, bossTargetRotation, 0.05);
    state.boss.mesh.position.y = THREE.MathUtils.lerp(
        state.boss.mesh.position.y,
        state.bossArena ? state.bossArena.floorY + 15 + Math.sin(currentTime * 0.002) * 1.5 : state.boss.mesh.position.y,
        0.05
    );

    if (currentTime >= state.boss.nextAttackTime) {
        handleBossAttacks(currentTime);
    }
}

function bossFireBurst() {
    if (!state.tankMesh) return;
    const origin = state.boss.mesh.position.clone();
    const baseDir = new THREE.Vector3(
        state.tankMesh.position.x - origin.x,
        (state.tankMesh.position.y + 2) - origin.y,
        state.tankMesh.position.z - origin.z
    ).normalize();
    for (let i = 0; i < 6; i++) {
        const dir = baseDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (Math.random() - 0.5) * 0.4);
        dir.y += (Math.random() - 0.5) * 0.2;
        dir.normalize();
        fireBossProjectile(dir);
    }
}

function bossSpiralBarrage() {
    const steps = 12;
    for (let i = 0; i < steps; i++) {
        const angle = (i / steps) * Math.PI * 2 + Date.now() * 0.002;
        const dir = new THREE.Vector3(Math.cos(angle), 0.05, Math.sin(angle)).normalize();
        fireBossProjectile(dir);
    }
}

function bossConeBlast() {
    if (!state.tankMesh) return;
    const origin = state.boss.mesh.position.clone();
    const baseDir = new THREE.Vector3(
        state.tankMesh.position.x - origin.x,
        (state.tankMesh.position.y + 1) - origin.y,
        state.tankMesh.position.z - origin.z
    ).normalize();
    const spread = 0.5;
    for (let i = -3; i <= 3; i++) {
        const dir = baseDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), i * spread * 0.2);
        fireBossProjectile(dir);
    }
}

function updateEmissiveSurfaces() {
    const pulse = (Math.sin(Date.now() * 0.0025) + 1) * 0.5;
    state.emissiveMeshes.forEach(mesh => {
        if (mesh && mesh.material && mesh.material.emissive) {
            mesh.material.emissiveIntensity = 0.4 + pulse * 0.4;
        }
    });
    state.volumetricColumns.forEach((column, index) => {
        if (column && column.material) {
            column.material.opacity = 0.06 + Math.sin(Date.now() * 0.0015 + index) * 0.02;
        }
    });
}

/* ===================================
   POWERUP SYSTEM
   =================================== */
/* ===================================
   TERRAIN GENERATION SYSTEM
   =================================== */

/**
 * Generates procedural heightmap for terrain
 * Uses multi-octave noise for realistic terrain variation
 * Adds randomized hills and ridges for interesting gameplay
 * @param {number} seed - Random seed for terrain generation (optional)
 */
function generateHeightmap(seed = Date.now()) {
    console.log("Generating biome-weighted heightmap with seed:", seed);

    // Regional masking options for better terrain distribution
    const terrainOptions = {
        hillCoverage: 0.5,      // Hills appear in 50% of map
        hillThreshold: 0.45,    // Lower threshold = more hills
        flatZones: [
            { x: 0, z: 0, radius: 60 }  // Flat spawn area (reduced from 80)
        ],
        reducedHeightScale: 0.7  // More pronounced hills (increased from 0.5)
    };

    const { data, laneInfo } = generateBiomeHeightmap(seed, heightmapResolution, GRID_SIZE, heightScale, terrainOptions);
    for (let i = 0; i < heightmapResolution; i++) {
        state.heightmapData[i] = [];
        for (let j = 0; j < heightmapResolution; j++) {
            state.heightmapData[i][j] = data[i][j];
        }
    }

    // Add 3-10 random distinct hills
    let hillSeed = seed;
    const seededRandom = () => {
        const x = Math.sin(hillSeed++) * 10000;
        return x - Math.floor(x);
    };

    const hillCount = Math.floor(3 + seededRandom() * 3); // 3-5 hills (reduced for performance)
    console.log(`Generating ${hillCount} random hills...`);

    for (let i = 0; i < hillCount; i++) {
        // Random position avoiding center spawn area
        let hillX, hillZ;
        do {
            hillX = (seededRandom() - 0.5) * GRID_SIZE * 1.5;
            hillZ = (seededRandom() - 0.5) * GRID_SIZE * 1.5;
        } while (Math.sqrt(hillX * hillX + hillZ * hillZ) < 50); // Keep away from spawn

        const hillRadius = 25 + seededRandom() * 20; // 25-45 radius (smaller range)
        const hillHeight = 10 + seededRandom() * 8; // 10-18 height (smaller range)

        addHill(hillX, hillZ, hillRadius, hillHeight);
        console.log(`Hill ${i + 1}: pos(${hillX.toFixed(1)}, ${hillZ.toFixed(1)}) radius:${hillRadius.toFixed(1)} height:${hillHeight.toFixed(1)}`);
    }

    state.currentLaneInfo = {
        direction: new THREE.Vector3(laneInfo.direction.x, 0, laneInfo.direction.z),
        origin: new THREE.Vector3(laneInfo.origin.x, 0, laneInfo.origin.z),
        width: laneInfo.width,
        hue: laneInfo.hue
    };
    console.log("Heightmap generated with sparse hills, max height:", Math.max(...state.heightmapData.flat()));
}

/**
 * Adds a hill to the heightmap
 * @param {number} centerX - X coordinate of hill center
 * @param {number} centerZ - Z coordinate of hill center
 * @param {number} radius - Radius of hill base
 * @param {number} height - Maximum height of hill
 */
function addHill(centerX, centerZ, radius, height) {
    const centerI = Math.floor(((centerX + GRID_SIZE) / (GRID_SIZE * 2)) * heightmapResolution);
    const centerJ = Math.floor(((centerZ + GRID_SIZE) / (GRID_SIZE * 2)) * heightmapResolution);
    const radiusInIndices = Math.floor((radius / (GRID_SIZE * 2)) * heightmapResolution);
    
    for (let i = Math.max(0, centerI - radiusInIndices); i < Math.min(heightmapResolution, centerI + radiusInIndices); i++) {
        for (let j = Math.max(0, centerJ - radiusInIndices); j < Math.min(heightmapResolution, centerJ + radiusInIndices); j++) {
            const dx = (i - centerI) / radiusInIndices;
            const dz = (j - centerJ) / radiusInIndices;
            const distance = Math.sqrt(dx * dx + dz * dz);
            
            if (distance < 1.0) {
                const falloff = (Math.cos(distance * Math.PI) + 1) * 0.5;
                state.heightmapData[i][j] += falloff * height;
            }
        }
    }
}

/**
 * Creates a ridge connecting two points by adding sequential hills
 * @param {number} x1 - Start X coordinate
 * @param {number} z1 - Start Z coordinate
 * @param {number} x2 - End X coordinate
 * @param {number} z2 - End Z coordinate
 * @param {number} height - Maximum ridge height
 * @param {number} width - Ridge width
 */
function addRidge(x1, z1, x2, z2, height, width, segments = CONFIG.RIDGE_SEGMENTS) {
    const steps = Math.max(1, segments);
    for (let step = 0; step <= steps; step++) {
        const t = step / steps;
        const heightFalloff = Math.max(0, 1 - Math.abs(t - 0.5) * 2);
        if (heightFalloff <= 0) continue;

        const x = x1 + (x2 - x1) * t;
        const z = z1 + (z2 - z1) * t;
        addHill(x, z, width, height * heightFalloff);
    }
}

/**
 * Gets terrain height at specific world coordinates
 * Uses bilinear interpolation for smooth height values
 * @param {number} x - World X coordinate
 * @param {number} z - World Z coordinate
 * @returns {number} Terrain height at position
 */

/**
 * Calculate terrain normal vector at position
 * Used for proper slope handling and tank orientation
 * @param {number} x - World X coordinate
 * @param {number} z - World Z coordinate
 * @returns {THREE.Vector3} Normalized terrain normal vector
 */
function getTerrainNormal(x, z) {
    const delta = 1.0;
    const hL = getTerrainHeight(x - delta, z);
    const hR = getTerrainHeight(x + delta, z);
    const hD = getTerrainHeight(x, z - delta);
    const hU = getTerrainHeight(x, z + delta);
    
    const normal = new THREE.Vector3(hL - hR, 2.0 * delta, hD - hU);
    normal.normalize();
    return normal;
}

/* ===================================
   UTILITY FUNCTIONS
   Reusable helper functions
   =================================== */

/**
 * Clamps a value between min and max
 * @param {number} value - Value to clamp
 * @param {number} min - Minimum value
 * @param {number} max - Maximum value
 * @returns {number} Clamped value
 */
function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

/**
 * Linear interpolation between two values
 * @param {number} a - Start value
 * @param {number} b - End value
 * @param {number} t - Interpolation factor (0-1)
 * @returns {number} Interpolated value
 */
function lerp(a, b, t) {
    return a + (b - a) * t;
}

/**
 * Calculates distance between two 2D points
 * @param {number} x1 - First point X
 * @param {number} z1 - First point Z
 * @param {number} x2 - Second point X
 * @param {number} z2 - Second point Z
 * @returns {number} Distance between points
 */
function distance2D(x1, z1, x2, z2) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    return Math.sqrt(dx * dx + dz * dz);
}

/**
 * Generates random number in range
 * @param {number} min - Minimum value
 * @param {number} max - Maximum value
 * @returns {number} Random number in range
 */
function randomRange(min, max) {
    return min + Math.random() * (max - min);
}

/**
 * Checks if point is within bounds
 * @param {number} x - X coordinate
 * @param {number} z - Z coordinate
 * @param {number} boundary - Boundary limit
 * @returns {boolean} True if within bounds
 */
function isWithinBounds(x, z, boundary) {
    return Math.abs(x) < boundary && Math.abs(z) < boundary;
}

/* ===================================
   LEVEL TRANSITION & MORPHING EFFECTS
   =================================== */

/**
 * Creates a despawn particle effect for an object
 * @param {THREE.Vector3} position - World position
 * @param {number} color - Particle color
 */
function morphTerrain(progress) {
    if (!state.terrainMeshToMorph || !state.terrainMeshToMorph.geometry) return;

    const geometry = state.terrainMeshToMorph.geometry;
    const positions = geometry.attributes.position;

    // Smooth easing function (ease-in-out)
    const t = progress < 0.5
        ? 2 * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 2) / 2;

    // Update vertex positions
    for (let i = 0; i < heightmapResolution; i++) {
        for (let j = 0; j < heightmapResolution; j++) {
            const index = i * heightmapResolution + j;
            const oldHeight = state.oldHeightmapData[i] && state.oldHeightmapData[i][j] ? state.oldHeightmapData[i][j] : 0;
            const newHeight = state.heightmapData[i] && state.heightmapData[i][j] ? state.heightmapData[i][j] : 0;

            // Lerp between old and new height
            const morphedHeight = lerp(oldHeight, newHeight, t);
            positions.setZ(index, morphedHeight);
        }
    }

    positions.needsUpdate = true;
    geometry.computeVertexNormals();
}

/**
 * Updates the countdown display
 * @param {number} seconds - Seconds remaining
 */
function updateCountdown(seconds) {
    const countdownText = document.getElementById('countdownText');
    if (countdownText) {
        countdownText.textContent = Math.ceil(seconds);
        // Trigger animation restart
        countdownText.style.animation = 'none';
        setTimeout(() => {
            countdownText.style.animation = 'countdownPulse 1s ease-in-out';
        }, 10);
    }
}

/**
 * Main transition update function - called every frame during transition
 */
function updateTransition() {
    if (!state.isTransitioning) return;

    const elapsed = Date.now() - state.transitionStartTime;
    state.transitionProgress = Math.min(elapsed / state.transitionDuration, 1);

    // Update countdown display
    const secondsLeft = 3 - (state.transitionProgress * 3);
    updateCountdown(secondsLeft);

    // Morph terrain
    morphTerrain(state.transitionProgress);

    // Check if transition is complete
    if (state.transitionProgress >= 1) {
        endTransition();
    }
}

/**
 * Starts the level transition sequence
 */
function startTransition() {
    console.log("Starting level transition...");
    state.isTransitioning = true;
    state.transitionProgress = 0;
    state.transitionStartTime = Date.now();

    // Show transition overlay
    const overlay = document.getElementById('transitionOverlay');
    if (overlay) {
        overlay.classList.add('active');
    }

    // Disable player input
    state.moveForward = false;
    state.moveBackward = false;
    state.moveLeft = false;
    state.moveRight = false;
    state.jumping = false;
    state.boosting = false;
    state.primaryFiring = false;
    state.secondaryFiring = false;
}

/**
 * Ends the level transition sequence
 */
function endTransition() {
    console.log("Transition complete!");
    state.isTransitioning = false;
    state.transitionProgress = 0;

    // Hide transition overlay
    const overlay = document.getElementById('transitionOverlay');
    if (overlay) {
        overlay.classList.remove('active');
    }

    // Clear old heightmap data
    state.oldHeightmapData = [];
}

/* ===================================
   WORLD GENERATION
   =================================== */

/**
 * Creates the terrain floor with grid overlay
 * Generates heightmap and applies it to terrain mesh
 * @param {number} seed - Optional seed for terrain generation
 * @param {boolean} skipHeightmapGen - Skip heightmap generation (use existing data)
 */
function createGridFloor(seed, skipHeightmapGen = false) {
    console.log("Starting ground creation...");
    if (!skipHeightmapGen) {
        generateHeightmap(seed);
    }
    
    // Basic flat ground
    const basicGeometry = new THREE.PlaneGeometry(GRID_SIZE * 2, GRID_SIZE * 2);
    const basicMaterial = new THREE.MeshBasicMaterial({
        color: 0x000066,
        side: THREE.DoubleSide
    });
    
    const basicGround = new THREE.Mesh(basicGeometry, basicMaterial);
    basicGround.rotation.x = -Math.PI / 2;
    basicGround.position.y = -2;
    scene.add(basicGround);
    state.terrainMeshes.push(basicGround); // Track for cleanup

    // Grid overlay - BASS REACTIVE (individual lines) - THIS IS THE FLOOR
    const beatGrid = createBeatReactiveGrid(scene, GRID_SIZE, 20, {  // Reduced from 60 to 20 for better performance
        baseColor: 0x00ff88,  // Bright cyan/green
        baseOpacity: 0.7,     // Much more visible
        maxOpacity: 1.0,
        pulseSpeed: 4.0,
        wavePattern: 'radial',
        height: 0.2          // Slightly higher to be above terrain
    });

    // Store reference for bass reaction and cleanup
    window.bassReactiveGrid = beatGrid;
    state.beatReactiveGrid = beatGrid;
    
    // Terrain with heightmap
    const terrainGeometry = new THREE.PlaneGeometry(
        GRID_SIZE * 2, 
        GRID_SIZE * 2, 
        heightmapResolution - 1, 
        heightmapResolution - 1
    );
    
    const positionAttr = terrainGeometry.attributes.position;
    
    for (let i = 0; i < heightmapResolution; i++) {
        for (let j = 0; j < heightmapResolution; j++) {
            const vertexIndex = i * heightmapResolution + j;
            if (vertexIndex < positionAttr.count) {
                positionAttr.setZ(vertexIndex, state.heightmapData[i][j]);
            }
        }
    }
    
    positionAttr.needsUpdate = true;
    terrainGeometry.computeVertexNormals();
    
    const terrainMaterial = new THREE.MeshBasicMaterial({
        color: 0x0a2d7c,
        map: getTerrainGridTexture(),
        transparent: true,
        opacity: 0.15,  // Very transparent - only visible on hills
        side: THREE.DoubleSide,
        depthWrite: false  // Don't block the grid lines
    });
    
    const terrainMesh = new THREE.Mesh(terrainGeometry, terrainMaterial);
    terrainMesh.rotation.x = -Math.PI / 2;
    terrainMesh.position.y = 0;
    scene.add(terrainMesh);
    state.terrainMeshes.push(terrainMesh); // Track for cleanup
    state.terrainMeshToMorph = terrainMesh; // Save reference for morphing transitions

    console.log("Ground creation complete!");
    applyLaneGuidance();
    spawnAtmosphereColumns();
}

function getTerrainGridTexture() {
    if (state.terrainGridTexture) {
        return state.terrainGridTexture;
    }

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#0a2d7c';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(64, 140, 255, 0.4)';
    ctx.lineWidth = 1.6;
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
        const offset = (i / steps) * size;
        ctx.beginPath();
        ctx.moveTo(offset, 0);
        ctx.lineTo(offset, size);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, offset);
        ctx.lineTo(size, offset);
        ctx.stroke();
    }

    state.terrainGridTexture = new THREE.CanvasTexture(canvas);
    state.terrainGridTexture.wrapS = state.terrainGridTexture.wrapT = THREE.RepeatWrapping;
    state.terrainGridTexture.repeat.set(GRID_SIZE / 30, GRID_SIZE / 30);
    if (renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy) {
        state.terrainGridTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    }
    state.terrainGridTexture.needsUpdate = true;
    return state.terrainGridTexture;
}

/**
 * Creates a single building at specified position
 * @param {number} x - X position
 * @param {number} z - Z position
 * @param {boolean} isTall - Whether to make this a tall skyscraper
 */
function createSingleBuilding(x, z, isTall = false) {
    const terrainHeight = getTerrainHeight(x, z);

    // Height variation: small state.buildings, medium, tall skyscrapers
    let height;
    if (isTall) {
        height = 35 + Math.random() * 45; // Skyscrapers: 35-80 units tall!
    } else {
        height = 5 + Math.random() * 25; // Regular: 5-30 units
    }

    const width = 2 + Math.random() * 6;
    const depth = 2 + Math.random() * 6;

    const buildingGeometry = new THREE.BoxGeometry(width, height, depth);
    const buildingMaterial = new THREE.MeshStandardMaterial({
        color: isTall ? 0x444477 : 0x333366, // Taller state.buildings slightly lighter
        emissive: isTall ? 0x2a2a4a : 0x1a1a3a,
        emissiveIntensity: isTall ? 0.6 : 0.5
    });

    const buildingMesh = new THREE.Mesh(buildingGeometry, buildingMaterial);
    buildingMesh.position.set(x, terrainHeight + (height / 2), z);
    buildingMesh.castShadow = true;
    buildingMesh.receiveShadow = true;
    scene.add(buildingMesh);

    const edges = new THREE.EdgesGeometry(buildingGeometry);
    const lineMaterial = new THREE.LineBasicMaterial({
        color: new THREE.Color(
            0.3 + Math.random() * 0.7,
            0.2 + Math.random() * 0.6,
            0.8 + Math.random() * 0.2
        ),
        transparent: true,
        opacity: 1.0
    });
    const outlineMesh = new THREE.LineSegments(edges, lineMaterial);
    outlineMesh.position.copy(buildingMesh.position);
    outlineMesh.userData.isBassReactive = true; // Mark for bass reaction
    outlineMesh.userData.baseOpacity = 1.0; // Store base opacity
    scene.add(outlineMesh);
    state.bassReactiveMeshes.add(outlineMesh);

    const bounds = {
        minX: x - width / 2,
        maxX: x + width / 2,
        minZ: z - depth / 2,
        maxZ: z + depth / 2,
        minY: terrainHeight,
        maxY: terrainHeight + height
    };

    const building = {
        mesh: buildingMesh,
        outline: outlineMesh,
        width,
        height,
        depth,
        x,
        y: terrainHeight + (height / 2),
        z,
        topY: terrainHeight + height,
        bounds
    };

    state.buildings.push(building);
    state.buildingGrid.insert(building, bounds);
    state.emissiveMeshes.add(buildingMesh);
}

/**
 * Creates a cluster of 4 state.buildings in a group formation
 * @param {number} centerX - Center X position of cluster
 * @param {number} centerZ - Center Z position of cluster
 */
function createBuildingCluster(centerX, centerZ) {
    const spacing = 8 + Math.random() * 4; // 8-12 units between state.buildings
    const isTallCluster = Math.random() > 0.7; // 30% chance of tall cluster

    // Create 4 state.buildings in a square pattern
    const offsets = [
        [-spacing / 2, -spacing / 2],
        [spacing / 2, -spacing / 2],
        [-spacing / 2, spacing / 2],
        [spacing / 2, spacing / 2]
    ];

    offsets.forEach(([offsetX, offsetZ]) => {
        const x = centerX + offsetX;
        const z = centerZ + offsetZ;
        createSingleBuilding(x, z, isTallCluster);
    });
}

/**
 * Creates state.buildings scattered across the arena
 * Buildings are placed on flat terrain areas to avoid clipping
 * Some state.buildings are grouped into clusters of 4
 */
function createBuildings() {
    console.log("Creating buildings on enhanced terrain...");

    const totalBuildingSlots = CONFIG.BUILDING_COUNT;
    const clusterCount = Math.floor(totalBuildingSlots * 0.25); // 25% in clusters
    const individualCount = totalBuildingSlots - (clusterCount * 4);

    // Create building clusters
    for (let i = 0; i < clusterCount; i++) {
        let x, z, terrainHeight;
        let attempts = 0;

        // Find flat spot for cluster
        do {
            x = (Math.random() - 0.5) * GRID_SIZE * 1.8;
            z = (Math.random() - 0.5) * GRID_SIZE * 1.8;
            terrainHeight = getTerrainHeight(x, z);
            attempts++;
        } while (terrainHeight > 2 && attempts < 20);

        createBuildingCluster(x, z);
    }

    // Create individual state.buildings
    for (let i = 0; i < individualCount; i++) {
        let x, z, terrainHeight;
        let attempts = 0;

        // Find flat spot
        do {
            x = (Math.random() - 0.5) * GRID_SIZE * 1.8;
            z = (Math.random() - 0.5) * GRID_SIZE * 1.8;
            terrainHeight = getTerrainHeight(x, z);
            attempts++;
        } while (terrainHeight > 2 && attempts < 20);

        // 20% chance of being a tall skyscraper
        const isTall = Math.random() > 0.8;
        createSingleBuilding(x, z, isTall);
    }

    console.log(`Created ${state.buildings.length} buildings (${clusterCount} clusters + ${individualCount} individual)`);
}

function clearTerrain() {
    console.log("Clearing terrain...");

    // Remove all terrain meshes
    state.terrainMeshes.forEach(mesh => {
        scene.remove(mesh);
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
            if (Array.isArray(mesh.material)) {
                mesh.material.forEach(mat => mat.dispose());
            } else {
                mesh.material.dispose();
            }
        }
    });
    state.terrainMeshes.length = 0;
    clearGuidanceStrips();
    clearBossArena();
    while (state.volumetricColumns.length) {
        const column = state.volumetricColumns.pop();
        scene.remove(column);
        if (column.geometry) column.geometry.dispose();
        if (column.material) column.material.dispose();
    }

    console.log("Terrain cleared");
}

function clearGuidanceStrips() {
    while (state.guidanceStrips.length) {
        const strip = state.guidanceStrips.pop();
        scene.remove(strip);
        if (strip.geometry) strip.geometry.dispose();
        if (strip.material) strip.material.dispose();
    }
}

function applyLaneGuidance() {
    clearGuidanceStrips();
    if (!state.currentLaneInfo) return;

    const guidanceMaterial = new THREE.MeshBasicMaterial({
        color: new THREE.Color().setHSL(state.currentLaneInfo.hue, 0.75, 0.55),
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
        depthWrite: false
    });

    const stripGeometry = new THREE.PlaneGeometry(18, GRID_SIZE * 1.8);
    const perpendicular = new THREE.Vector3(-state.currentLaneInfo.direction.z, 0, state.currentLaneInfo.direction.x).normalize();

    for (let offsetIndex = -2; offsetIndex <= 2; offsetIndex++) {
        const strip = new THREE.Mesh(stripGeometry, guidanceMaterial.clone());
        strip.rotation.x = -Math.PI / 2;
        strip.position.set(
            state.currentLaneInfo.origin.x + perpendicular.x * offsetIndex * state.currentLaneInfo.width * 0.55,
            0.05,
            state.currentLaneInfo.origin.z + perpendicular.z * offsetIndex * state.currentLaneInfo.width * 0.55
        );
        strip.material.opacity = 0.35 - Math.abs(offsetIndex) * 0.05;
        scene.add(strip);
        state.guidanceStrips.push(strip);
    }

    updateAtmosphereForLane(state.currentLaneInfo);
}

function updateAtmosphereForLane(laneInfo) {
    if (!scene.fog) return;
    const fogColor = new THREE.Color().setHSL(0.62 - laneInfo.hue * 0.32, 0.45, 0.2);
    scene.fog.color.set(fogColor);
    renderer.setClearColor(fogColor.clone().multiplyScalar(0.35));
}

/**
 * Clears all state.buildings from the scene
 * Prepares for building regeneration
 */
function clearBuildings() {
    console.log("Clearing buildings...");

    // Remove all building meshes and outlines
    state.buildings.forEach(building => {
        scene.remove(building.mesh);
        if (building.mesh.geometry) building.mesh.geometry.dispose();
        if (building.mesh.material) building.mesh.material.dispose();
        state.emissiveMeshes.delete(building.mesh);

        // Clean up outline mesh
        if (building.outline) {
            state.bassReactiveMeshes.delete(building.outline);
            scene.remove(building.outline);
            if (building.outline.geometry) building.outline.geometry.dispose();
            if (building.outline.material) building.outline.material.dispose();
        }
    });
    state.buildings.length = 0;
    state.buildingGrid.clear();

    console.log("Buildings cleared");
}

// Respawn all enemy tanks
function respawnAllEnemyTanks() {
    console.log("Respawning all enemy tanks...");
    
    // Hide portal message
    document.getElementById('portalMessage').style.display = 'none';
    
    // Clear portal if it exists
    if (state.levelPortal) {
        scene.remove(state.levelPortal);
        if (state.levelPortal.userData.glow) scene.remove(state.levelPortal.userData.glow);
        if (state.levelPortal.userData.beacon) scene.remove(state.levelPortal.userData.beacon);
        state.levelPortal = null;
    }
    state.portalActive = false;
    removeBoss();
    clearBossArena();
    clearPowerups();
    
    state.enemyTanks.forEach(tank => {
        if (tank.destroyed) {
            scene.remove(tank.mesh);
            // FIXED: Also remove glow when cleaning up
            if (tank.glow) {
                scene.remove(tank.glow);
                tank.glow.geometry.dispose();
                tank.glow.material.dispose();
            }
        }
    });
    
    createEnemyTanks();
    spawnBossIfNeeded();
}

/* ===================================
   VISUAL EFFECTS & SKYBOX
   =================================== */

/**
 * Creates vaporwave-style skybox with gradient sun
 * Includes scan lines and glow effects
 */
function createSkybox() {
    const skyGeometry = new THREE.BoxGeometry(2000, 2000, 2000);
    const materialArray = [];
    
    // Create gradient sky colors
    for (let i = 0; i < 6; i++) {
        let color;
        if (i === 2) { // Top
            color = new THREE.Color(0x051033);
        } else if (i === 3) { // Bottom
            color = new THREE.Color(0x000000);
        } else { // Sides
            color = new THREE.Color(0x1a0044);
        }
        materialArray.push(new THREE.MeshBasicMaterial({
            color: color,
            side: THREE.BackSide
        }));
    }
    
    const skybox = new THREE.Mesh(skyGeometry, materialArray);
    scene.add(skybox);
    
    // FIXED: Create vaporwave sun with horizontal scan lines as a billboard group
    // All sun elements are grouped together and will rotate to face camera
    const sunDistance = -800;
    state.sunGroup = new THREE.Group();
    state.sunGroup.position.set(0, 180, sunDistance);

    // Background gradient disc for sun
    const bgDiscGeometry = new THREE.CircleGeometry(350, 64);
    const bgDiscMaterial = new THREE.MeshBasicMaterial({
        color: 0x220044,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide
    });
    const bgDisc = new THREE.Mesh(bgDiscGeometry, bgDiscMaterial);
    bgDisc.position.set(0, 0, -50);
    bgDisc.renderOrder = 5;
    state.sunGroup.add(bgDisc);
    
    // Main sun with gradient effect
    const sunGeometry = new THREE.CircleGeometry(250, 64);
    
    // Create custom shader material for gradient sun
    const sunMaterial = new THREE.ShaderMaterial({
        uniforms: {
            topColor: { value: new THREE.Color(0xff0066) },
            bottomColor: { value: new THREE.Color(0xffaa00) }
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 topColor;
            uniform vec3 bottomColor;
            varying vec2 vUv;
            void main() {
                gl_FragColor = vec4(mix(bottomColor, topColor, vUv.y), 1.0);
            }
        `,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide
    });
    
    const sun = new THREE.Mesh(sunGeometry, sunMaterial);
    sun.position.set(0, 0, 0); // Relative to group
    sun.renderOrder = 6;
    state.sunGroup.add(sun);

    // Add horizontal scan lines across the sun
    const lineCount = 12;
    const lineHeight = 500 / lineCount;
    for (let i = 0; i < lineCount; i++) {
        const lineGeometry = new THREE.PlaneGeometry(800, 3);
        const lineMaterial = new THREE.MeshBasicMaterial({
            color: 0x000000,
            transparent: true,
            opacity: 0.4,
            depthWrite: false,
            depthTest: true,
            side: THREE.DoubleSide
        });
        const line = new THREE.Mesh(lineGeometry, lineMaterial);
        const yPos = -250 + (i * lineHeight) + lineHeight/2; // Relative to group center
        line.position.set(0, yPos, 10);
        line.renderOrder = 7;
        state.sunGroup.add(line);
    }
    
    // Add glow layers for depth
    const glowLayers = [
        { radius: 400, color: 0xff0066, opacity: 0.05, offset: -100 },
        { radius: 320, color: 0xff3366, opacity: 0.08, offset: -70 },
        { radius: 280, color: 0xff6600, opacity: 0.1, offset: -40 }
    ];
    
    glowLayers.forEach(layer => {
        const glowGeometry = new THREE.CircleGeometry(layer.radius, 32);
        const glowMaterial = new THREE.MeshBasicMaterial({
            color: layer.color,
            transparent: true,
            opacity: layer.opacity,
            depthWrite: false,
            depthTest: true,
            side: THREE.DoubleSide
        });
        const glow = new THREE.Mesh(glowGeometry, glowMaterial);
        glow.position.set(0, 0, layer.offset); // Relative to group
        glow.renderOrder = 4;
        state.sunGroup.add(glow);
    });

    // Add reflection rays below sun
    for (let i = 0; i < 8; i++) {
        const rayGeometry = new THREE.PlaneGeometry(1200, 2 + i * 0.5);
        const rayMaterial = new THREE.MeshBasicMaterial({
            color: 0xff0066,
            transparent: true,
            opacity: 0.05 - (i * 0.005),
            depthWrite: false,
            depthTest: true,
            side: THREE.DoubleSide
        });
        const ray = new THREE.Mesh(rayGeometry, rayMaterial);
        ray.position.set(0, -230 - (i * 60), -20); // Relative to group
        ray.renderOrder = 3;
        state.sunGroup.add(ray);
    }

    // Add the sun group to the scene
    scene.add(state.sunGroup);
}

/* ===================================
   PLAYER TANK & WEAPON
   =================================== */

/**
 * Creates first-person weapon model attached to camera
 * Includes barrel, handle, and accent pieces with crosshair
 */
function createFirstPersonWeapon() {
    const weaponGroup = new THREE.Group();
    
    const handleGeometry = new THREE.BoxGeometry(0.15, 0.15, 0.3);
    const handleMaterial = new THREE.MeshStandardMaterial({
        color: 0x222222,
        metalness: 0.8,
        roughness: 0.2
    });
    const handleMesh = new THREE.Mesh(handleGeometry, handleMaterial);
    handleMesh.position.set(0.4, -0.3, -0.3);
    weaponGroup.add(handleMesh);
    
    const barrelGeometry = new THREE.CylinderGeometry(0.08, 0.08, 0.7, 8);
    const barrelMaterial = new THREE.MeshStandardMaterial({
        color: 0x666666,
        metalness: 0.9,
        roughness: 0.1
    });
    const barrelMesh = new THREE.Mesh(barrelGeometry, barrelMaterial);
    barrelMesh.rotation.x = Math.PI / 2;
    barrelMesh.position.set(0.4, -0.3, -0.7);
    weaponGroup.add(barrelMesh);
    
    const accentGeometry = new THREE.BoxGeometry(0.17, 0.04, 0.15);
    const accentMaterial = new THREE.MeshBasicMaterial({
        color: 0xff0066
    });
    const accentMesh = new THREE.Mesh(accentGeometry, accentMaterial);
    accentMesh.position.set(0.4, -0.22, -0.3);
    weaponGroup.add(accentMesh);
    
    camera.add(weaponGroup);
    state.weaponRig = weaponGroup;
    
    const crosshairGroup = new THREE.Group();
    
    const hLineGeometry = new THREE.BoxGeometry(0.02, 0.001, 0.001);
    const crosshairMaterial = new THREE.MeshBasicMaterial({ color: 0xff0066 });
    const hLine = new THREE.Mesh(hLineGeometry, crosshairMaterial);
    crosshairGroup.add(hLine);
    
    const vLineGeometry = new THREE.BoxGeometry(0.001, 0.02, 0.001);
    const vLine = new THREE.Mesh(vLineGeometry, crosshairMaterial);
    crosshairGroup.add(vLine);
    
    crosshairGroup.position.set(0, 0, -0.5);
    camera.add(crosshairGroup);
    state.weaponRig.position.z = -0.2;
}

// Create tank
function createTank() {
    const tankGroup = new THREE.Group();
    
    // 4x bigger player tank body
    const bodyGeometry = new THREE.BoxGeometry(8, 2.8, 12);
    const bodyMaterial = new THREE.MeshStandardMaterial({
        color: 0xff0066,
        emissive: 0xff0033,
        emissiveIntensity: 0.5,
        metalness: 0.8,
        roughness: 0.2
    });
    
    const bodyMesh = new THREE.Mesh(bodyGeometry, bodyMaterial);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    tankGroup.add(bodyMesh);
    
    // 4x bigger turret
    const turretGeometry = new THREE.CylinderGeometry(2.8, 3.2, 2, 8);
    const turretMaterial = new THREE.MeshStandardMaterial({
        color: 0xff0066,
        emissive: 0xff0033,
        emissiveIntensity: 0.5
    });
    
    const turretMesh = new THREE.Mesh(turretGeometry, turretMaterial);
    turretMesh.position.y = 2.4;
    turretMesh.castShadow = true;
    tankGroup.add(turretMesh);
    
    // 4x bigger cannon
    const cannonGeometry = new THREE.CylinderGeometry(0.4, 0.4, 6, 8);
    const cannonMaterial = new THREE.MeshStandardMaterial({
        color: 0x888888,
        emissive: 0x333333
    });
    
    const cannonMesh = new THREE.Mesh(cannonGeometry, cannonMaterial);
    cannonMesh.position.set(0, 2.4, 4.8);
    cannonMesh.rotation.x = Math.PI / 2;
    cannonMesh.castShadow = true;
    tankGroup.add(cannonMesh);
    
    const terrainHeight = getTerrainHeight(0, 0);
    tankGroup.position.y = terrainHeight + HOVER_HEIGHT * 4; // 4x hover height
    
    scene.add(tankGroup);
    return tankGroup;
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    resizeHudCanvas();
}

/**
 * Creates temporary muzzle flash effect at position
 * @param {THREE.Vector3} position - World position for flash
 */

function updateWeaponRig() {
    if (!state.weaponRig) return;
    state.weaponRecoil.offset = THREE.MathUtils.lerp(state.weaponRecoil.offset, state.weaponRecoil.target, 0.35);
    state.weaponRecoil.target = THREE.MathUtils.lerp(state.weaponRecoil.target, 0, 0.18);
    state.weaponRig.position.z = -0.2 - state.weaponRecoil.offset;
}

// Check level progress and spawn portal if needed
function checkLevelProgress() {
    if (state.portalActive) return;
    if (state.isTransitioning) return;

    if (state.bossActive && state.boss && !state.boss.destroyed) {
        // Portal won't spawn until state.boss is defeated
        return;
    }

    const aliveEnemies = state.enemyTanks.filter(tank => !tank.destroyed);
    const totalEnemies = state.enemyTanks.length;

    if (totalEnemies === 0) {
        if (!state.levelPortal) {
            spawnLevelPortal();
        }
        return;
    }

    const remainingPercentage = (aliveEnemies.length / totalEnemies) * 100;
    
    // Spawn portal when 25% or fewer enemies remain
    if (remainingPercentage <= 25 && !state.levelPortal) {
        spawnLevelPortal();
    }
}

function handleEnemyDestroyed() {
    const remainingTanks = state.enemyTanks.filter(tank => !tank.destroyed);
    if (remainingTanks.length === 0) {
        console.log('All enemy tanks destroyed!');
        if (!state.portalActive) {
            setTimeout(() => {
                if (!state.portalActive) {
                    startNextLevel();
                }
            }, 2000);
        }
    } else {
        checkLevelProgress();
    }
}

// Spawn the level transition portal
function spawnLevelPortal() {
    console.log("Level portal spawning! Enemies remaining: " + state.enemyTanks.filter(t => !t.destroyed).length);
    
    // Show portal message
    document.getElementById('portalMessage').style.display = 'block';
    
    // Create glowing pink cylinder
    const portalGeometry = new THREE.CylinderGeometry(10, 10, 50, 16);
    const portalMaterial = new THREE.MeshBasicMaterial({
        color: 0xff00ff,
        transparent: true,
        opacity: 0.8
    });
    
    state.levelPortal = new THREE.Mesh(portalGeometry, portalMaterial);
    
    // Position portal in a clear area near center
    const portalX = (Math.random() - 0.5) * 100;
    const portalZ = (Math.random() - 0.5) * 100;
    const terrainHeight = getTerrainHeight(portalX, portalZ);
    
    state.levelPortal.position.set(portalX, terrainHeight + 25, portalZ);
    scene.add(state.levelPortal);
    
    // Add glow effect
    const glowGeometry = new THREE.CylinderGeometry(15, 15, 55, 16);
    const glowMaterial = new THREE.MeshBasicMaterial({
        color: 0xff66ff,
        transparent: true,
        opacity: 0.3
    });
    const glowMesh = new THREE.Mesh(glowGeometry, glowMaterial);
    glowMesh.position.copy(state.levelPortal.position);
    scene.add(glowMesh);
    
    // Add spinning animation to portal
    const animatePortal = () => {
        if (state.levelPortal) {
            state.levelPortal.rotation.y += 0.02;
            glowMesh.rotation.y -= 0.01;
            
            // Pulse effect
            const pulse = Math.sin(Date.now() * 0.003) * 0.1 + 1;
            state.levelPortal.scale.x = pulse;
            state.levelPortal.scale.z = pulse;
            glowMesh.scale.x = pulse * 1.2;
            glowMesh.scale.z = pulse * 1.2;
        }
    };
    
    // Add to animation loop
    state.levelPortal.userData.animate = animatePortal;
    state.levelPortal.userData.glow = glowMesh;
    
    // Add beacon light
    const beaconGeometry = new THREE.CylinderGeometry(2, 8, 500, 8);
    const beaconMaterial = new THREE.MeshBasicMaterial({
        color: 0xff00ff,
        transparent: true,
        opacity: 0.1
    });
    const beacon = new THREE.Mesh(beaconGeometry, beaconMaterial);
    beacon.position.copy(state.levelPortal.position);
    beacon.position.y += 250;
    scene.add(beacon);
    state.levelPortal.userData.beacon = beacon;
    
    state.portalActive = true;
    
    // Play portal spawn sound
    playPortalSound('spawn', state.levelPortal.position.clone());
}

// Check if player entered the portal
function checkPortalEntry() {
    if (!state.levelPortal || !state.portalActive) return;
    
    const distanceToPortal = Math.sqrt(
        Math.pow(state.tankMesh.position.x - state.levelPortal.position.x, 2) +
        Math.pow(state.tankMesh.position.z - state.levelPortal.position.z, 2)
    );
    
    // Check if player is inside the portal cylinder (radius 10)
    if (distanceToPortal < 12) {
        const heightDiff = Math.abs(state.tankMesh.position.y - state.levelPortal.position.y);
        if (heightDiff < 30) {
            // Player entered the portal!
            startNextLevel();
        }
    }
}

// Start the next level
function startNextLevel() {
    console.log("Starting next level with morphing transition!");
    state.currentLevel++;

    // Hide portal message
    document.getElementById('portalMessage').style.display = 'none';

    // Play level transition sound
    playLevelShiftSound();

    // Remove portal
    if (state.levelPortal) {
        scene.remove(state.levelPortal);
        if (state.levelPortal.userData.glow) scene.remove(state.levelPortal.userData.glow);
        if (state.levelPortal.userData.beacon) scene.remove(state.levelPortal.userData.beacon);
        state.levelPortal = null;
    }
    state.portalActive = false;

    // PHASE 1: Save old heightmap data for morphing
    state.oldHeightmapData = [];
    for (let i = 0; i < heightmapResolution; i++) {
        state.oldHeightmapData[i] = [];
        for (let j = 0; j < heightmapResolution; j++) {
            state.oldHeightmapData[i][j] = state.heightmapData[i] && state.heightmapData[i][j] ? state.heightmapData[i][j] : 0;
        }
    }

    // PHASE 2: Despawn enemies with particle effects (staggered)
    state.enemyTanks.forEach((tank, index) => {
        if (!tank.destroyed) {
            setTimeout(() => {
                createDespawnEffect(tank.mesh.position.clone(), 0xff6600);
                scene.remove(tank.mesh);
                if (tank.glow) {
                    scene.remove(tank.glow);
                    tank.glow.geometry.dispose();
                    tank.glow.material.dispose();
                }
            }, index * 30); // Stagger despawns
        }
    });

    // PHASE 3: Despawn state.buildings with particle effects (staggered)
    state.buildings.forEach((building, index) => {
        setTimeout(() => {
            createDespawnEffect(building.mesh.position.clone(), 0x3366ff);
        }, 500 + index * 10); // Start after enemies, stagger
    });

    clearProjectiles();

    // PHASE 4: Generate new terrain data (but don't clear old terrain yet)
    const levelSeed = Date.now() + state.currentLevel * 1000;
    generateHeightmap(levelSeed);

    // Start the transition countdown and morphing
    startTransition();

    // PHASE 5: After 1.5 seconds, clear state.buildings
    setTimeout(() => {
        clearBuildings();
    }, 1500);

    // PHASE 6: After transition completes (3 seconds), clear old terrain and spawn everything new
    setTimeout(() => {
        // CRITICAL: Clear all old terrain meshes to prevent memory leak
        console.log("Clearing old terrain meshes after morph...");
        clearTerrain();

        // Regenerate fresh terrain meshes (skip heightmap gen - already done)
        createGridFloor(levelSeed, true);

        // Create new state.buildings with spawn effects
        createBuildings();
        state.buildings.forEach((building, index) => {
            setTimeout(() => {
                createSpawnEffect(building.mesh.position.clone(), 0x00ffff);
            }, index * 15);
        });

        // Reset player position to spawn point
        const spawnTerrainHeight = getTerrainHeight(0, 0);
        state.tankMesh.position.set(0, spawnTerrainHeight + HOVER_HEIGHT * 4, 0);
        state.velocity.set(0, 0, 0);

        // Spawn new enemies with effects
        state.enemyTanks.length = 0;
        createEnemyTanks();

        // Increase enemy stats for new level
        const levelEnemyHealth = ENEMY_BASE_HEALTH + Math.floor(state.currentLevel / 2);
        state.enemyTanks.forEach((tank, index) => {
            tank.maxHealth = levelEnemyHealth;
            tank.health = levelEnemyHealth;
            tank.fireRate = Math.max(1500, 3000 - (state.currentLevel * 200));

            // Spawn effect (staggered)
            setTimeout(() => {
                createSpawnEffect(tank.mesh.position.clone(), 0x00ff00);
            }, index * 40);
        });

        spawnBossIfNeeded();
        spawnPowerups();
        updateBossHealthUI();

        // Heal player partially
        state.playerHealth = Math.min(state.playerHealth + 50, state.maxHealth);
        updateHealthUI();

        console.log(`Level ${state.currentLevel} started! Enemy health: ${levelEnemyHealth}`);
    }, 3000);
}

// Create muzzle flash for enemy tanks

// Game over function
function showGameOver() {
    state.gameOver = true;
    document.getElementById('gameOverScreen').style.display = 'flex';
    console.log("Game Over!");
}

registerProjectileHandlers({
    onBossDamage: damageBoss,
    onPlayerDeath: showGameOver,
    onEnemyDestroyed: handleEnemyDestroyed
});

// Restart game function
function restartGame() {
    console.log("Restarting game...");
    
    // Reset game state
    state.gameOver = false;
    state.playerHealth = state.maxHealth;
    updateHealthUI();
    state.currentLevel = 1; // Reset level
    state.shieldActive = false;
    state.overdriveActive = false;
    state.spreadShotActive = false;
    state.weaponRecoil.offset = 0;
    state.weaponRecoil.target = 0;
    
    // Hide portal message
    document.getElementById('portalMessage').style.display = 'none';
    
    // Clear portal if it exists
    if (state.levelPortal) {
        scene.remove(state.levelPortal);
        if (state.levelPortal.userData.glow) scene.remove(state.levelPortal.userData.glow);
        if (state.levelPortal.userData.beacon) scene.remove(state.levelPortal.userData.beacon);
        state.levelPortal = null;
    }
    state.portalActive = false;
    
    // Hide game over screen
    document.getElementById('gameOverScreen').style.display = 'none';
    
    clearProjectiles();
    
    state.particles.forEach(particle => {
        scene.remove(particle);
        particle.geometry.dispose();
        particle.material.dispose();
    });
    state.particles.length = 0;
    
    // Reset player tank position
    const terrainHeight = getTerrainHeight(0, 0);
    state.tankMesh.position.set(0, terrainHeight + HOVER_HEIGHT * 4, 0);
    state.velocity.set(0, 0, 0);
    
    // Reset enemy tanks
    respawnAllEnemyTanks();
    spawnPowerups();
    updateBossHealthUI();
    if (state.soundManager) {
        state.soundManager.setBossState(false);
        state.soundManager.setBoostState(false);
    }
    
    console.log("Game restarted!");
}

function updateParticles() {
    for (let i = state.particles.length - 1; i >= 0; i--) {
        const particle = state.particles[i];
        const data = particle.userData;
        
        particle.position.x += data.velocityX;
        particle.position.y += data.velocityY;
        particle.position.z += data.velocityZ;
        
        data.velocityY -= data.gravity;
        
        if (data.rotationX !== undefined) {
            particle.rotation.x += data.rotationX;
            particle.rotation.y += data.rotationY;
            particle.rotation.z += data.rotationZ;
        }
        
        data.age++;
        
        if (data.age >= data.maxAge) {
            scene.remove(particle);
            particle.geometry.dispose();
            particle.material.dispose();
            state.particles.splice(i, 1);
        }
    }
}

// Player movement and collision logic now lives in ./game/player.js.

/* ===================================
   GAME INITIALIZATION
   =================================== */

function eliminateAllEnemies() {
    let destroyedCount = 0;
    state.enemyTanks.forEach(enemy => {
        if (!enemy.destroyed) {
            destroyEnemyTank(enemy);
            destroyedCount++;
        }
    });

    if (state.bossActive && state.boss && !state.boss.destroyed) {
        damageBoss(state.boss.health);
        destroyedCount++;
    }

    if (destroyedCount > 0) {
        handleEnemyDestroyed();
    }

    if (destroyedCount === 0) {
        console.log('No active enemies to eliminate.');
    } else {
        console.log(`Eliminated ${destroyedCount} enemy tank${destroyedCount === 1 ? '' : 's'}.`);
    }

    return destroyedCount;
}

function setGodMode(enabled = true) {
    state.godModeEnabled = !!enabled;
    if (state.godModeEnabled) {
        state.playerHealth = state.maxHealth;
        updateHealthUI();
    }
    console.log(`God mode ${state.godModeEnabled ? 'ENABLED' : 'DISABLED'}`);
    return state.godModeEnabled;
}

function showConsoleHelp() {
    const entries = [
        ['HeatWave.restartGame()', 'Restart the current run'],
        ['HeatWave.toggleDebug()', 'Toggle the debug panel'],
        ['HeatWave.toggleFPS()', 'Toggle FPS counter'],
        ['HeatWave.getPlayerHealth()', 'View current player health'],
        ['HeatWave.setPlayerHealth(value)', 'Set player health (clamped to max)'],
        ['HeatWave.getEnemyCount()', 'Alive enemies'],
        ['HeatWave.getCurrentLevel()', 'Current level'],
        ['HeatWave.teleportPlayer(x, y, z)', 'Teleport the hover tank'],
        ['HeatWave.getConfig()', 'Snapshot of configurable values'],
        ['HeatWave.getDifficulty()', 'Read current difficulty preset'],
        ['HeatWave.setDifficulty(name)', 'Apply easy | normal | hard'],
        ['HeatWave.godMode(true/false)', 'Toggle damage immunity'],
        ['HeatWave.killAllEnemies()', 'Destroy every active enemy tank'],
        ['HeatWave.help()', 'Display this list']
    ];

    const lines = ['HeatWave Console Commands:'];
    entries.forEach(([command, description]) => {
        lines.push(` - ${command} - ${description}`);
    });

    const output = lines.join('\n');
    console.info(output);
    return output;
}

/**
 * Initializes the entire game
 * - Sets up audio system
 * - Generates terrain and state.buildings
 * - Spawns enemies
 * - Creates skybox and visual effects
 * - Attaches event listeners
 * - Starts animation loop
 */
function init() {
    console.log("Initializing Heat Wave...");
    createGridFloor();
    createBuildings();
    createEnemyTanks();
    spawnBossIfNeeded();
    spawnPowerups();
    updateBossHealthUI();
    createSkybox();
    createFirstPersonWeapon();
    state.tankMesh = createTank();
    initPlayerControls({ restartGame });
    
    console.log("Tank initial position:", state.tankMesh.position);
    console.log("Terrain height at tank position:", getTerrainHeight(state.tankMesh.position.x, state.tankMesh.position.z));
    console.log("Enemy tanks created:", state.enemyTanks.length);

    // Initialize audio on first user interaction (mouse, touch, or key)
    // Music will auto-start on first interaction
    setupAudioUnlockHandlers();

    window.addEventListener('resize', onWindowResize);
    initHUDCanvas();
    updateHealthUI();
    animate();
    
    console.log("Initialization complete!");
}

/* ===================================
   MAIN ANIMATION LOOP
   =================================== */

/**
 * Main game loop - runs every frame
 * Handles all game updates and rendering
 */
function animate(timestamp = performance.now()) {
    requestAnimationFrame(animate);

    // Analyze bass frequencies from music
    analyzeMusicBass();

    const deltaSeconds = (timestamp - state.lastFrameTime) / 1000;
    state.lastFrameTime = timestamp;
    state.accumulator = Math.min(state.accumulator + deltaSeconds, MAX_ACCUMULATED_TIME);

    while (state.accumulator >= FIXED_DT) {
        stepSimulation(FIXED_DT);
        state.accumulator -= FIXED_DT;
    }

    renderFrame();
}

function stepSimulation(dt) {
    if (!state.gameOver) {
        if (state.primaryFiring) {
            attemptWeaponFire('primary');
        }
        if (state.secondaryFiring) {
            attemptWeaponFire('secondary');
        }

        updatePlayerPhysics(dt);
        updatePowerupObjectives();
        checkPowerupCollisions();
        updateEnemyTanks();
        checkLevelProgress();
        updateBoss();
        checkPortalEntry();

        if (state.levelPortal && state.levelPortal.userData.animate) {
            state.levelPortal.userData.animate();
        }
    }

    updateProjectiles();
    updateParticles();
    updatePowerups();
    updateTimedPowerups();
    updateWeaponRig();
    updateEmissiveSurfaces();
}

function renderFrame() {
    updateFPS();

    updateAudioListener(camera);

    updateHealthUI();
    document.getElementById('info').textContent = `HEAT WAVE - Level ${state.currentLevel}`;
    updateDebugInfo();
    updateTransition();
    drawHUD();

    if (state.sunGroup && camera) {
        state.sunGroup.lookAt(camera.position);
    }

    // BASS-REACTIVE VISUALS
    let normalizedBassEnergy = 0;
    let isKick = false;
    if (state.musicPlayer && state.musicPlayer.initialized) {
        const rawBass = state.musicPlayer.getBassEnergy() || 0;
        normalizedBassEnergy = Math.min(1, Math.max(0, rawBass / 180));
        isKick = state.musicPlayer.isKick();
    }

    if (window.bassReactiveGrid && window.bassReactiveGrid.update) {
        const grid = window.bassReactiveGrid;
        const playerPos = state.tankMesh
            ? { x: state.tankMesh.position.x, z: state.tankMesh.position.z }
            : { x: 0, z: 0 };
        grid.update(isKick, normalizedBassEnergy, playerPos);
    }

    if (state.bassReactiveMeshes.size) {
        const resetScale = new THREE.Vector3(1, 1, 1);
        state.bassReactiveMeshes.forEach(mesh => {
            if (!mesh || !mesh.material) return;

            const baseOpacity = mesh.userData?.baseOpacity ?? 1.0;
            const targetOpacity = Math.min(baseOpacity + normalizedBassEnergy * 0.4, 1);
            mesh.material.opacity += (targetOpacity - mesh.material.opacity) * 0.45;

            if (isKick && normalizedBassEnergy > 0.01) {
                const scalePulse = 1 + normalizedBassEnergy * 0.4;
                mesh.scale.set(scalePulse, scalePulse, scalePulse);
            } else {
                mesh.scale.lerp(resetScale, 0.2);
            }
        });
    }

    renderer.render(scene, camera);
}

/* ===================================
   GLOBAL API FOR CONSOLE ACCESS
   Expose useful functions to browser console for debugging
   =================================== */

// Make functions globally accessible for console debugging
window.HeatWave = {
    // Game control
    restartGame: restartGame,
    help: showConsoleHelp,

    // Debug tools
    toggleDebug: toggleDebugMode,
    toggleFPS: toggleFPS,

    // Game state access
    getPlayerHealth: () => state.playerHealth,
    setPlayerHealth: (health) => {
        state.playerHealth = clamp(health, 0, state.maxHealth);
        updateHealthUI();
    },
    getEnemyCount: () => state.enemyTanks.filter(t => !t.destroyed).length,
    getCurrentLevel: () => state.currentLevel,
    getConfig: () => ({ ...CONFIG }),
    getDifficulty: () => state.currentDifficulty,
    setDifficulty: (preset, options) => setDifficulty(preset, options),
    godMode: (enabled = true) => setGodMode(enabled),
    killAllEnemies: () => eliminateAllEnemies(),

    // Utility functions
    teleportPlayer: (x, y, z) => {
        if (!state.tankMesh) {
            console.warn('HeatWave.teleportPlayer: Tank not initialized yet.');
            return;
        }

        const targetX = typeof x === 'number' ? x : state.tankMesh.position.x;
        const targetZ = typeof z === 'number' ? z : state.tankMesh.position.z;

        let targetY;
        if (typeof y === 'number') {
            targetY = y;
        } else {
            const terrainY = getTerrainHeight(targetX, targetZ);
            targetY = terrainY + HOVER_HEIGHT * 2;
        }

        state.tankMesh.position.set(targetX, targetY, targetZ);
        state.velocity.set(0, 0, 0);

        console.log(`Teleported to (${targetX.toFixed(1)}, ${targetY.toFixed(1)}, ${targetZ.toFixed(1)})`);
    },

    // Music control
    playMusic: () => ensureMusicPlayerInitialized(true),
    stopMusic: () => {
        stopMusicPlayback();
        console.log('Music stopped');
    },
    setMusicVolume: vol => {
        setMusicVolumeLevel(vol);
        console.log('Music volume set to:', vol);
    },
    getMusicInfo: () => {
        const info = getMusicDebugInfo();
        if (!info) {
            console.log('Music player not initialized');
            return null;
        }
        return info;
    }
};

window.addEventListener('DOMContentLoaded', () => {
    init();
});












