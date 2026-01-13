import CONFIG from '../config.js';
import SpatialGrid from '../modules/spatialGrid.js';

const THREE = globalThis.THREE;

export const GRID_SIZE = CONFIG.GRID_SIZE;
export const TANK_SPEED = CONFIG.TANK_SPEED;
export const JUMP_FORCE = CONFIG.JUMP_FORCE;
export const BOOST_MULTIPLIER = CONFIG.BOOST_MULTIPLIER;
export const GRAVITY = CONFIG.GRAVITY;
export const HOVER_HEIGHT = CONFIG.HOVER_HEIGHT;
export const HOVER_DAMPING = CONFIG.HOVER_DAMPING;
export const HOVER_STRENGTH = CONFIG.HOVER_STRENGTH;
export const TERRAIN_FORCE_MULTIPLIER = CONFIG.TERRAIN_FORCE_MULTIPLIER;
export const BASE_FIRE_RATE = CONFIG.FIRE_RATE;
export const PRIMARY_FIRE_RATE = CONFIG.PRIMARY_FIRE_RATE ?? BASE_FIRE_RATE * 2;
export const SECONDARY_FIRE_RATE = CONFIG.SECONDARY_FIRE_RATE ?? BASE_FIRE_RATE / 2;
export const PRIMARY_HITS_TO_KILL = CONFIG.PRIMARY_HITS_TO_KILL ?? 2;
export const SECONDARY_HITS_TO_KILL = CONFIG.SECONDARY_HITS_TO_KILL ?? 6;
export const ENEMY_BASE_HEALTH = CONFIG.ENEMY_HEALTH;
export const AUDIO_MASTER_VOLUME = CONFIG.AUDIO_MASTER_VOLUME ?? 0.65;
export const AUDIO_WEAPON_VOLUME = CONFIG.AUDIO_WEAPON_VOLUME ?? 0.85;
export const AUDIO_IMPACT_VOLUME = CONFIG.AUDIO_IMPACT_VOLUME ?? 0.9;
export const AUDIO_BOOST_VOLUME = CONFIG.AUDIO_BOOST_VOLUME ?? 0.6;
export const AUDIO_AMBIENT_VOLUME = CONFIG.AUDIO_AMBIENT_VOLUME ?? 0.35;
export const BOSS_HEALTH = CONFIG.BOSS_HEALTH ?? 800;
export const BOSS_FIRE_RATE = CONFIG.BOSS_FIRE_RATE ?? 1500;
export const BOSS_PROJECTILE_SPEED = CONFIG.BOSS_PROJECTILE_SPEED ?? 3.4;
export const BOSS_DAMAGE = CONFIG.BOSS_DAMAGE ?? 15;
export const POWERUP_COUNT = CONFIG.POWERUP_COUNT ?? 4;
export const POWERUP_HEAL_AMOUNT = CONFIG.POWERUP_HEAL_AMOUNT ?? 35;
export const BASE_PLAYER_HEALTH = CONFIG.PLAYER_HEALTH ?? 150;
export const BASE_ENEMY_PROJECTILE_DAMAGE = CONFIG.ENEMY_DAMAGE ?? 5;
export const heightmapResolution = CONFIG.HEIGHTMAP_RESOLUTION;
export const heightScale = CONFIG.HEIGHT_SCALE;
export const FIXED_DT = 1 / 60;
export const MAX_ACCUMULATED_TIME = 0.25;
export const CAMERA_SHAKE_DECAY = 0.88;
export const SEGMENT_EPSILON = 1e-6;

export const DIFFICULTY_PRESETS = {
    easy: {
        label: 'Easy',
        playerHealthMultiplier: 1.25,
        enemyDamageMultiplier: 0.7
    },
    normal: {
        label: 'Normal',
        playerHealthMultiplier: 1.0,
        enemyDamageMultiplier: 1.0
    },
    hard: {
        label: 'Hard',
        playerHealthMultiplier: 0.85,
        enemyDamageMultiplier: 1.3
    }
};

export const ENEMY_ARCHETYPE_TEMPLATES = {
    trooper: {
        label: 'Line Trooper',
        weight: 1.0,
        bodyColor: 0xff5b2d,
        projectileColor: 0xffc24b,
        fireRateRange: [2200, 3600],
        detectionRange: 280,
        projectileSpeed: 2.7,
        damageMultiplier: 1.0,
        healthMultiplier: 1.0
    },
    sniper: {
        label: 'Skyline Sniper',
        weight: 0.25,
        bodyColor: 0x4fa2ff,
        projectileColor: 0x9fe9ff,
        fireRateRange: [4000, 5600],
        detectionRange: 440,
        projectileSpeed: 4.4,
        damageMultiplier: 1.6,
        healthMultiplier: 0.85,
        preferredDistance: 210
    },
    dasher: {
        label: 'Mirage Dasher',
        weight: 0.4,
        bodyColor: 0xff3f81,
        projectileColor: 0xff95d6,
        fireRateRange: [1800, 2600],
        detectionRange: 240,
        projectileSpeed: 2.4,
        damageMultiplier: 0.85,
        healthMultiplier: 1.1,
        dashInterval: 2600,
        dashStrength: 24
    },
    support: {
        label: 'Aegis Support',
        weight: 0.3,
        bodyColor: 0x53ffd2,
        projectileColor: 0x86ffee,
        fireRateRange: [2600, 3800],
        detectionRange: 300,
        projectileSpeed: 2.3,
        damageMultiplier: 0.75,
        healthMultiplier: 1.3,
        supportCooldown: 6000,
        supportRadius: 140,
        shieldDuration: 4500,
        wanderSpeed: 0.25,
        wanderRadius: 28,
        wanderPause: 3200
    }
};

export const state = {
    currentDifficulty: DIFFICULTY_PRESETS[CONFIG.DIFFICULTY_PRESET]
        ? CONFIG.DIFFICULTY_PRESET
        : 'normal',
    moveForward: false,
    moveBackward: false,
    moveLeft: false,
    moveRight: false,
    jumping: false,
    boosting: false,
    primaryFiring: false,
    secondaryFiring: false,
    gameOver: false,
    velocity: new THREE.Vector3(0, 0, 0),
    tankMesh: null,
    weaponRig: null,
    weaponRecoil: { offset: 0, target: 0 },
    cameraShakeOffset: new THREE.Vector3(),
    cameraShakePower: 0,
    hudCanvas: null,
    hudCtx: null,
    hudScale: 1,
    damageFlash: 0,
    maxHealth: 0,
    playerHealth: 0,
    enemyProjectileDamage: 0,
    enemyArchetypes: {},
    godModeEnabled: false,
    shieldActive: false,
    shieldExpiresAt: 0,
    overdriveActive: false,
    overdriveExpiresAt: 0,
    cannonOverdriveActive: false,
    cannonOverdriveExpiresAt: 0,
    spreadShotActive: false,
    spreadShotExpiresAt: 0,
    lastPrimaryFireTime: 0,
    lastSecondaryFireTime: 0,
    buildings: [],
    projectiles: [],
    particles: [],
    enemyTanks: [],
    terrainMeshes: [],
    terrainGridTexture: null,
    buildingGrid: new SpatialGrid(60),
    tempImpactPoint: new THREE.Vector3(),
    volumetricColumns: [],
    emissiveMeshes: new Set(),
    bassReactiveMeshes: new Set(),
    powerups: [],
    powerupObjectives: [],
    powerupMessages: [],
    guidanceStrips: [],
    currentLaneInfo: null,
    boss: null,
    bossActive: false,
    bossArena: null,
    currentLevel: 1,
    levelPortal: null,
    portalActive: false,
    sunGroup: null,
    isTransitioning: false,
    transitionProgress: 0,
    transitionDuration: 3000,
    transitionStartTime: 0,
    oldHeightmapData: [],
    newHeightmapData: [],
    terrainMeshToMorph: null,
    accumulator: 0,
    lastFrameTime: performance.now(),
    fpsFrames: [],
    lastFpsUpdate: Date.now(),
    debugMode: CONFIG.DEBUG_MODE,
    showFps: CONFIG.SHOW_FPS,
    soundManager: null,
    musicPlayer: null,
    targetRotationY: 0,
    targetRotationX: 0,
    heightmapData: Array.from({ length: heightmapResolution }, () => [])
};

export function getDifficultySettings(preset = state.currentDifficulty) {
    return DIFFICULTY_PRESETS[preset] || DIFFICULTY_PRESETS.normal;
}

export function calculateMaxHealth(preset = state.currentDifficulty) {
    return Math.max(
        1,
        Math.round(BASE_PLAYER_HEALTH * getDifficultySettings(preset).playerHealthMultiplier)
    );
}

export function calculateEnemyProjectileDamage(preset = state.currentDifficulty) {
    return Math.max(
        1,
        Math.round(BASE_ENEMY_PROJECTILE_DAMAGE * getDifficultySettings(preset).enemyDamageMultiplier)
    );
}

export function refreshEnemyArchetypes() {
    Object.entries(ENEMY_ARCHETYPE_TEMPLATES).forEach(([key, template]) => {
        state.enemyArchetypes[key] = {
            key,
            ...template,
            fireRateRange: template.fireRateRange.slice(),
            damage: Math.max(
                1,
                Math.round(state.enemyProjectileDamage * (template.damageMultiplier ?? 1))
            ),
            healthMultiplier: template.healthMultiplier ?? 1
        };
    });
}

export function initializeDerivedState() {
    state.maxHealth = calculateMaxHealth();
    state.playerHealth = state.maxHealth;
    state.enemyProjectileDamage = calculateEnemyProjectileDamage();
    refreshEnemyArchetypes();
}

initializeDerivedState();
