/**
 * Terrain Collision System
 * Uses raycasting for accurate collision detection with terrain mesh
 */

const THREE = globalThis.THREE;

// Reusable raycasters for performance
const raycaster = new THREE.Raycaster();
const downVector = new THREE.Vector3(0, -1, 0);
const upVector = new THREE.Vector3(0, 1, 0);

/**
 * Get accurate terrain height at a position using raycasting
 * @param {THREE.Vector3} position - World position to check
 * @param {THREE.Mesh[]} terrainMeshes - Array of terrain meshes to check against
 * @param {number} fallbackHeight - Default height if no collision found
 * @returns {number} Terrain height at position
 */
export function getTerrainHeightRaycast(position, terrainMeshes, fallbackHeight = -2) {
    // Cast ray from above the position downward
    const rayOrigin = new THREE.Vector3(position.x, 1000, position.z);
    raycaster.set(rayOrigin, downVector);

    const intersects = raycaster.intersectObjects(terrainMeshes, true);

    if (intersects.length > 0) {
        return intersects[0].point.y;
    }

    // No intersection found, return fallback
    return fallbackHeight;
}

/**
 * Sample terrain height at multiple points around a position
 * Useful for collision detection and hover mechanics
 * @param {THREE.Vector3} centerPos - Center position
 * @param {number} radius - Sample radius
 * @param {number} sampleCount - Number of samples (4 or 8 recommended)
 * @param {THREE.Mesh[]} terrainMeshes - Terrain meshes to check
 * @returns {object} Sample results
 */
export function sampleTerrainHeights(centerPos, radius, sampleCount, terrainMeshes) {
    const samples = [];
    let minHeight = Infinity;
    let maxHeight = -Infinity;
    let avgHeight = 0;

    // Sample center point
    const centerHeight = getTerrainHeightRaycast(centerPos, terrainMeshes);
    samples.push({ x: centerPos.x, z: centerPos.z, height: centerHeight });
    minHeight = Math.min(minHeight, centerHeight);
    maxHeight = Math.max(maxHeight, centerHeight);
    avgHeight += centerHeight;

    // Sample points in a circle around center
    for (let i = 0; i < sampleCount; i++) {
        const angle = (i / sampleCount) * Math.PI * 2;
        const x = centerPos.x + Math.cos(angle) * radius;
        const z = centerPos.z + Math.sin(angle) * radius;

        const samplePos = new THREE.Vector3(x, centerPos.y, z);
        const height = getTerrainHeightRaycast(samplePos, terrainMeshes);

        samples.push({ x, z, height });
        minHeight = Math.min(minHeight, height);
        maxHeight = Math.max(maxHeight, height);
        avgHeight += height;
    }

    avgHeight /= (sampleCount + 1);

    return {
        samples,
        minHeight,
        maxHeight,
        avgHeight,
        centerHeight
    };
}

/**
 * Check if a position is inside terrain (for preventing clipping)
 * @param {THREE.Vector3} position - Position to check
 * @param {THREE.Mesh[]} terrainMeshes - Terrain meshes
 * @returns {boolean} True if position is below terrain surface
 */
export function isInsideTerrain(position, terrainMeshes) {
    const terrainHeight = getTerrainHeightRaycast(position, terrainMeshes);
    return position.y < terrainHeight;
}

/**
 * Get terrain normal at a position (useful for surface alignment)
 * @param {THREE.Vector3} position - Position to check
 * @param {THREE.Mesh[]} terrainMeshes - Terrain meshes
 * @returns {THREE.Vector3} Normal vector at surface
 */
export function getTerrainNormal(position, terrainMeshes) {
    const rayOrigin = new THREE.Vector3(position.x, 1000, position.z);
    raycaster.set(rayOrigin, downVector);

    const intersects = raycaster.intersectObjects(terrainMeshes, true);

    if (intersects.length > 0 && intersects[0].face) {
        return intersects[0].face.normal.clone();
    }

    // Default to up vector if no intersection
    return upVector.clone();
}

/**
 * Cast a ray in any direction to check for terrain collision
 * @param {THREE.Vector3} origin - Ray origin
 * @param {THREE.Vector3} direction - Ray direction (normalized)
 * @param {THREE.Mesh[]} terrainMeshes - Terrain meshes
 * @param {number} maxDistance - Maximum ray distance
 * @returns {object|null} Collision info or null
 */
export function raycastTerrain(origin, direction, terrainMeshes, maxDistance = 1000) {
    raycaster.set(origin, direction);
    raycaster.far = maxDistance;

    const intersects = raycaster.intersectObjects(terrainMeshes, true);

    if (intersects.length > 0) {
        return {
            point: intersects[0].point,
            distance: intersects[0].distance,
            normal: intersects[0].face ? intersects[0].face.normal : upVector.clone(),
            object: intersects[0].object
        };
    }

    return null;
}

/**
 * Get slope angle at a position (in degrees)
 * @param {THREE.Vector3} position - Position to check
 * @param {THREE.Mesh[]} terrainMeshes - Terrain meshes
 * @returns {number} Slope angle in degrees
 */
export function getTerrainSlope(position, terrainMeshes) {
    const normal = getTerrainNormal(position, terrainMeshes);
    const angle = Math.acos(normal.dot(upVector));
    return THREE.MathUtils.radToDeg(angle);
}

/**
 * Create an invisible collision mesh for the terrain
 * This can be used for physics engines that need a dedicated collision mesh
 * @param {THREE.BufferGeometry} terrainGeometry - The terrain geometry
 * @param {THREE.Vector3} position - Position of terrain
 * @param {THREE.Euler} rotation - Rotation of terrain
 * @returns {THREE.Mesh} Invisible collision mesh
 */
export function createTerrainCollisionMesh(terrainGeometry, position, rotation) {
    const colliderGeometry = terrainGeometry.clone();
    const colliderMaterial = new THREE.MeshBasicMaterial({
        visible: false,
        side: THREE.DoubleSide
    });

    const colliderMesh = new THREE.Mesh(colliderGeometry, colliderMaterial);
    colliderMesh.position.copy(position);
    colliderMesh.rotation.copy(rotation);
    colliderMesh.userData.isTerrainCollider = true;
    colliderMesh.name = 'TerrainCollider';

    return colliderMesh;
}
