import CONFIG from '../config.js';
import {
    state,
    GRID_SIZE,
    CAMERA_SHAKE_DECAY
} from './state.js';

const THREE = globalThis.THREE;

export const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x1a1a2e);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

export const camera = new THREE.PerspectiveCamera(
    CONFIG.CAMERA_FOV,
    window.innerWidth / window.innerHeight,
    CONFIG.CAMERA_NEAR,
    CONFIG.CAMERA_FAR
);

export const scene = new THREE.Scene();
scene.add(camera);
scene.fog = new THREE.FogExp2(0x1a1a2e, CONFIG.FOG_DENSITY);

const ambientLight = new THREE.AmbientLight(0x262040, 0.6);
scene.add(ambientLight);

const sunLight = new THREE.DirectionalLight(0xff9966, 0.85);
sunLight.position.set(50, 80, 20);
sunLight.castShadow = true;
scene.add(sunLight);

const rimLightA = new THREE.DirectionalLight(0x44b0ff, 0.35);
rimLightA.position.set(-60, 40, -40);
scene.add(rimLightA);

const rimLightB = new THREE.DirectionalLight(0xff33aa, 0.3);
rimLightB.position.set(60, 20, 40);
scene.add(rimLightB);

export function spawnAtmosphereColumns() {
    const columnGeometry = new THREE.CylinderGeometry(6, 12, 200, 16, 1, true);
    for (let i = 0; i < 6; i++) {
        const columnMaterial = new THREE.MeshBasicMaterial({
            color: i % 2 ? 0x55ccff : 0xff66aa,
            transparent: true,
            opacity: 0.12,
            depthWrite: false
        });
        const column = new THREE.Mesh(columnGeometry, columnMaterial);
        column.position.set(
            (Math.random() - 0.5) * GRID_SIZE * 1.2,
            100,
            (Math.random() - 0.5) * GRID_SIZE * 1.2
        );
        column.material.opacity = 0.08 + Math.random() * 0.04;
        column.material.side = THREE.DoubleSide;
        scene.add(column);
        state.volumetricColumns.push(column);
    }
}

export function triggerCameraShake(intensity = 0.02) {
    state.cameraShakePower = Math.min(state.cameraShakePower + Math.max(0, intensity), 0.18);
}

export function applyCameraShake() {
    if (state.cameraShakePower <= 0) return;
    state.cameraShakeOffset.set(
        (Math.random() - 0.5) * state.cameraShakePower,
        (Math.random() - 0.5) * state.cameraShakePower * 0.6,
        (Math.random() - 0.5) * state.cameraShakePower
    );
    camera.position.add(state.cameraShakeOffset);
    state.cameraShakePower *= CAMERA_SHAKE_DECAY;
    if (state.cameraShakePower < 0.0005) {
        state.cameraShakePower = 0;
    }
}
