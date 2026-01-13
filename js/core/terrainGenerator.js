import { createSeededRandom, SimplexNoise } from './noise.js';

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Generate terrain heightmap data using seeded simplex noise with regional masking.
 * @param {number} seed
 * @param {number} resolution
 * @param {number} gridSize
 * @param {number} heightScale
 * @param {object} options - Generation options
 * @returns {{data:number[][], laneInfo:{direction:{x:number,z:number}, origin:{x:number,z:number}, width:number, hue:number}}}
 */
export function generateBiomeHeightmap(seed, resolution, gridSize, heightScale, options = {}) {
    const {
        hillCoverage = 0.4,  // 0-1, percentage of map with hills
        hillThreshold = 0.6,  // Biome mask threshold for hills to appear
        flatZones = [{ x: 0, z: 0, radius: 80 }],  // Flat safe zones
        reducedHeightScale = 0.5  // Multiplier for gentler terrain (0.5 = half height)
    } = options;
    const seededRandom = createSeededRandom(seed);
    const simplexLow = new SimplexNoise(seed * 0.91 + 11);
    const simplexMid = new SimplexNoise(seed * 1.37 + 23);
    const simplexHigh = new SimplexNoise(seed * 2.07 + 197);

    const data = Array.from({ length: resolution }, () => Array(resolution).fill(0));

    const laneAngle = seededRandom() * Math.PI * 2;
    const laneDirection = {
        x: Math.cos(laneAngle),
        z: Math.sin(laneAngle)
    };
    const dirLength = Math.hypot(laneDirection.x, laneDirection.z) || 1;
    laneDirection.x /= dirLength;
    laneDirection.z /= dirLength;

    const laneOrigin = {
        x: (seededRandom() - 0.5) * gridSize * 0.4,
        z: (seededRandom() - 0.5) * gridSize * 0.4
    };
    const laneWidth = 35 + seededRandom() * 30;
    const lanePerp = {
        x: -laneDirection.z,
        z: laneDirection.x
    };
    const laneInfo = {
        direction: laneDirection,
        origin: laneOrigin,
        width: laneWidth,
        hue: (laneAngle / (Math.PI * 2) + 1) % 1
    };

    // Create a completely flat base - no noise-based terrain!
    for (let i = 0; i < resolution; i++) {
        for (let j = 0; j < resolution; j++) {
            data[i][j] = 0;  // Start completely flat
        }
    }

    return { data, laneInfo };
}

export default generateBiomeHeightmap;
