export const ENEMY_ARCHETYPES = {
    trooper: {
        key: 'trooper',
        weight: 0.45,
        detectionRange: 300,
        fireRateRange: [2500, 4000],
        projectileSpeed: 2.6,
        projectileColor: 0xff6600,
        damage: 5,
        bodyColor: 0xff6600
    },
    sniper: {
        key: 'sniper',
        weight: 0.2,
        detectionRange: 480,
        fireRateRange: [3600, 5200],
        projectileSpeed: 4.2,
        projectileColor: 0x66ccff,
        damage: 9,
        bodyColor: 0x66ccff,
        preferredDistance: 260
    },
    dasher: {
        key: 'dasher',
        weight: 0.2,
        detectionRange: 240,
        fireRateRange: [1800, 3000],
        projectileSpeed: 2.3,
        projectileColor: 0x11ff88,
        damage: 6,
        bodyColor: 0x11ff88,
        dashInterval: 4000,
        dashStrength: 32
    },
    support: {
        key: 'support',
        weight: 0.15,
        detectionRange: 280,
        fireRateRange: [3200, 4800],
        projectileSpeed: 2.4,
        projectileColor: 0xffaaff,
        damage: 4,
        bodyColor: 0xffaaff,
        supportRadius: 140,
        supportCooldown: 6500,
        shieldDuration: 4000
    }
};

export default ENEMY_ARCHETYPES;
