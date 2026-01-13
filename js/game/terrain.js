import {
    state,
    GRID_SIZE,
    heightmapResolution
} from './state.js';

export function getTerrainHeight(x, z) {
    const normalizedX = (x + GRID_SIZE) / (GRID_SIZE * 2);
    const normalizedZ = (z + GRID_SIZE) / (GRID_SIZE * 2);
    const i0 = Math.max(0, Math.min(heightmapResolution - 1, Math.floor(normalizedX * heightmapResolution)));
    const j0 = Math.max(0, Math.min(heightmapResolution - 1, Math.floor(normalizedZ * heightmapResolution)));
    const i1 = Math.min(heightmapResolution - 1, i0 + 1);
    const j1 = Math.min(heightmapResolution - 1, j0 + 1);

    const dx = normalizedX * heightmapResolution - i0;
    const dz = normalizedZ * heightmapResolution - j0;

    const h00 = state.heightmapData[i0][j0];
    const h10 = state.heightmapData[i1][j0];
    const h01 = state.heightmapData[i0][j1];
    const h11 = state.heightmapData[i1][j1];

    const hx0 = h00 * (1 - dx) + h10 * dx;
    const hx1 = h01 * (1 - dx) + h11 * dx;
    const height = hx0 * (1 - dz) + hx1 * dz;

    const nearEdge = Math.max(
        Math.abs(x) / GRID_SIZE,
        Math.abs(z) / GRID_SIZE
    );
    const edgeFalloff = Math.max(0, 1 - Math.pow(nearEdge, 3));
    return height * edgeFalloff;
}
