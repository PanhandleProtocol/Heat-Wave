#!/usr/bin/env node
import process from 'node:process';
import { generateBiomeHeightmap } from '../js/core/terrainGenerator.js';

const seedArg = process.argv[2];
const seed = Number.isFinite(Number(seedArg)) ? Number(seedArg) : Date.now();

const resolution = 64;
const gridSize = 600;
const heightScale = 10;

const { data, laneInfo } = generateBiomeHeightmap(seed, resolution, gridSize, heightScale);

let min = Infinity;
let max = -Infinity;
for (const row of data) {
    for (const value of row) {
        min = Math.min(min, value);
        max = Math.max(max, value);
    }
}

console.log(`Seed Inspector`);
console.log(`Seed: ${seed}`);
console.log(`Resolution: ${resolution}x${resolution}`);
console.log(`Height min/max: ${min.toFixed(2)} / ${max.toFixed(2)}`);
console.log(`Lane origin: (${laneInfo.origin.x.toFixed(1)}, ${laneInfo.origin.z.toFixed(1)})`);
console.log(`Lane width: ${laneInfo.width.toFixed(1)}`);
console.log(`Lane direction: (${laneInfo.direction.x.toFixed(2)}, ${laneInfo.direction.z.toFixed(2)})`);
