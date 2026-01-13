/**
 * ===================================
 * HEAT WAVE - CONFIGURATION
 * ===================================
 *
 * All game parameters in one place for easy tuning
 */

export const CONFIG = {
    // Arena settings
    GRID_SIZE: 600,

    // Player movement
    TANK_SPEED: 0.055,
    JUMP_FORCE: 0.35,
    BOOST_MULTIPLIER: 2.5,
    GRAVITY: 0.0095,
    HOVER_HEIGHT: 1.6,
    HOVER_DAMPING: 0.975,
    HOVER_STRENGTH: 0.18,
    TERRAIN_FORCE_MULTIPLIER: 3.0,

    // Combat settings
    PLAYER_HEALTH: 150,
    DIFFICULTY_PRESET: 'normal', // easy | normal | hard
    FIRE_RATE: 333, // milliseconds
    PRIMARY_FIRE_RATE: 666, // milliseconds - half the base firing rate
    SECONDARY_FIRE_RATE: 83, // milliseconds - twice as fast as before
    PRIMARY_HITS_TO_KILL: 2,
    SECONDARY_HITS_TO_KILL: 12, // Half the damage per shot
    PLAYER_DAMAGE: 1,
    ENEMY_DAMAGE: 5,
    PROJECTILE_SPEED: 6.3,
    ENEMY_PROJECTILE_SPEED: 2.5,

    // Audio settings
    AUDIO_MASTER_VOLUME: 0.65,
    AUDIO_WEAPON_VOLUME: 0.85,
    AUDIO_IMPACT_VOLUME: 0.9,
    AUDIO_BOOST_VOLUME: 0.6,
    AUDIO_AMBIENT_VOLUME: 0.35,

    // Boss settings
    BOSS_HEALTH: 12800,
    BOSS_FIRE_RATE: 1500,
    BOSS_PROJECTILE_SPEED: 3.4,
    BOSS_DAMAGE: 15,

    // Powerup settings
    POWERUP_COUNT: 4,
    POWERUP_HEAL_AMOUNT: 35,

    // Enemy settings
    ENEMY_COUNT: 25,
    ENEMY_HEALTH: 2,
    ENEMY_FIRE_RATE_MIN: 3000,
    ENEMY_FIRE_RATE_MAX: 5000,
    ENEMY_DETECTION_RANGE: 300,
    ENEMY_FOV: Math.PI / 2, // 90 degrees each side

    // Level settings
    PORTAL_SPAWN_THRESHOLD: 0.25, // 25% enemies remaining
    LEVEL_HEALTH_BONUS: 50,

    // Terrain generation
    HEIGHTMAP_RESOLUTION: 200,
    HEIGHT_SCALE: 10.0,
    BUILDING_COUNT: 150,
    RIDGE_LENGTH_MIN: 120,
    RIDGE_LENGTH_MAX: 260,
    RIDGE_WIDTH_MIN: 20,
    RIDGE_WIDTH_MAX: 45,
    RIDGE_SEGMENTS: 30,

    // Rendering
    FOG_DENSITY: 0.002,
    CAMERA_FOV: 75,
    CAMERA_NEAR: 0.1,
    CAMERA_FAR: 4000,
    MOUSE_SENSITIVITY: 0.002,

    // Developer options (toggle with F3/F4)
    DEBUG_MODE: false,
    SHOW_FPS: false
};

export default CONFIG;
