/**
 * Beat-Reactive Grid System
 * Creates individual grid lines that pulse with music beats
 */

const THREE = globalThis.THREE;

/**
 * Creates a grid with individual lines that can react to beats independently
 * @param {THREE.Scene} scene - The Three.js scene
 * @param {number} gridSize - Size of the grid
 * @param {number} lineCount - Number of lines in each direction
 * @param {object} options - Configuration options
 * @returns {object} Grid system with update function
 */
export function createBeatReactiveGrid(scene, gridSize, lineCount = 60, options = {}) {
    const {
        baseColor = 0x3366ff,
        baseOpacity = 0.35,
        maxOpacity = 0.95,
        pulseSpeed = 4.0,
        wavePattern = 'radial', // 'radial', 'linear', 'random'
        height = 0.1
    } = options;

    const lines = [];
    const spacing = (gridSize * 2) / lineCount;
    const baseColorObj = new THREE.Color(baseColor);
    const accentColor = new THREE.Color(0x00fff0);

    // Create lines parallel to X-axis
    for (let i = 0; i <= lineCount; i++) {
        const zPos = -gridSize + i * spacing;
        const geometry = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-gridSize, height, zPos),
            new THREE.Vector3(gridSize, height, zPos)
        ]);

        const material = new THREE.LineBasicMaterial({
            color: baseColor,
            transparent: true,
            opacity: baseOpacity
        });

        const line = new THREE.Line(geometry, material);
        line.userData.isGridLine = true;
        line.userData.direction = 'x';
        line.userData.index = i;
        line.userData.baseOpacity = baseOpacity;
        line.userData.beatPhase = (i / lineCount) * Math.PI * 2;
        line.userData.position = zPos;

        scene.add(line);
        lines.push(line);
    }

    // Create lines parallel to Z-axis
    for (let i = 0; i <= lineCount; i++) {
        const xPos = -gridSize + i * spacing;
        const geometry = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(xPos, height, -gridSize),
            new THREE.Vector3(xPos, height, gridSize)
        ]);

        const material = new THREE.LineBasicMaterial({
            color: baseColor,
            transparent: true,
            opacity: baseOpacity
        });

        const line = new THREE.Line(geometry, material);
        line.userData.isGridLine = true;
        line.userData.direction = 'z';
        line.userData.index = i;
        line.userData.baseOpacity = baseOpacity;
        line.userData.beatPhase = (i / lineCount) * Math.PI * 2;
        line.userData.position = xPos;

        scene.add(line);
        lines.push(line);
    }

    /**
     * Update grid lines based on music beat
     * @param {boolean} isKick - Whether a kick/beat is detected
     * @param {number} bassEnergy - Current bass energy (0-1)
     * @param {object} playerPosition - Player position {x, z} for radial effects
     */
    function update(isKick, bassEnergy = 0, playerPosition = null) {
        const energy = THREE.MathUtils.clamp(bassEnergy ?? 0, 0, 1);
        const hasSignal = energy > 0.02;
        const time = performance.now() * 0.001;

        lines.forEach(line => {
            const baseOp = line.userData.baseOpacity;
            let targetOpacity = baseOp;

            if (wavePattern === 'radial' && playerPosition && hasSignal) {
                // Radial wave emanating from player
                const linePos = line.userData.position;
                const distance = line.userData.direction === 'x'
                    ? Math.abs(linePos - playerPosition.z)
                    : Math.abs(linePos - playerPosition.x);

                const normalizedDistance = distance / gridSize;

                // Create traveling wave
                const wavePhase = time * pulseSpeed - normalizedDistance * Math.PI * 4;
                const wave = Math.sin(wavePhase) * 0.5 + 0.5;

                const bassBoost = energy;
                targetOpacity = baseOp + wave * (maxOpacity - baseOp) * bassBoost;

                // Extra flash on kick
                if (isKick) {
                    targetOpacity = Math.min(1.0, targetOpacity + 0.25 + bassBoost * 0.4);
                }

            } else if (wavePattern === 'linear' && hasSignal) {
                // Linear wave traveling across grid
                const phase = line.userData.beatPhase;
                const wave = Math.sin(time * pulseSpeed + phase) * 0.5 + 0.5;

                const bassBoost = energy;
                targetOpacity = baseOp + wave * (maxOpacity - baseOp) * bassBoost;

                if (isKick) {
                    targetOpacity = Math.min(1.0, targetOpacity + 0.25 + bassBoost * 0.4);
                }

            } else if (hasSignal) {
                // Simple uniform pulsing - always visible
                const pulse = Math.sin(time * pulseSpeed) * 0.5 + 0.5;
                const bassBoost = energy;

                targetOpacity = baseOp + pulse * 0.3 * bassBoost;

                // Strong flash on kick
                if (isKick) {
                    targetOpacity = Math.min(maxOpacity, targetOpacity + 0.25 + bassBoost * 0.35);
                }
            } else {
                targetOpacity = baseOp;
            }

            const lerpSpeed = hasSignal ? 0.4 : 0.15;
            line.material.opacity += (targetOpacity - line.material.opacity) * lerpSpeed;

            // Color shift toward cyan on bass energy
            if (hasSignal) {
                const mixAmount = Math.pow(energy, 0.55);
                line.material.color.lerpColors(baseColorObj, accentColor, mixAmount);
            } else {
                line.material.color.lerp(baseColorObj, 0.2);
            }
        });
    }

    /**
     * Cleanup function to remove all grid lines from scene
     */
    function dispose() {
        lines.forEach(line => {
            scene.remove(line);
            line.geometry.dispose();
            line.material.dispose();
        });
        lines.length = 0;
    }

    return {
        lines,
        update,
        dispose
    };
}
