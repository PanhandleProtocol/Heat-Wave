import test from 'node:test';
import assert from 'node:assert/strict';
import { generateBiomeHeightmap } from '../js/core/terrainGenerator.js';

test('generateBiomeHeightmap is deterministic for a given seed', () => {
    const seed = 123456;
    const first = generateBiomeHeightmap(seed, 32, 100, 10);
    const second = generateBiomeHeightmap(seed, 32, 100, 10);
    assert.deepEqual(first.data, second.data);
    assert.deepEqual(first.laneInfo, second.laneInfo);
});

test('generateBiomeHeightmap responds to different seeds', () => {
    const a = generateBiomeHeightmap(1, 16, 80, 8);
    const b = generateBiomeHeightmap(2, 16, 80, 8);
    assert.notDeepEqual(a.data, b.data);
});
