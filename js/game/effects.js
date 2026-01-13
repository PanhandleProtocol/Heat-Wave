import { state } from './state.js';
import { scene, camera } from './scene.js';

const THREE = globalThis.THREE;

export function createDespawnEffect(position, color = 0xff00ff) {
    const particleCount = 30;
    for (let i = 0; i < particleCount; i++) {
        const particleGeometry = new THREE.SphereGeometry(0.3, 4, 4);
        const particleMaterial = new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 1
        });
        const particle = new THREE.Mesh(particleGeometry, particleMaterial);
        particle.position.copy(position);

        const angle = (i / particleCount) * Math.PI * 2;
        const speed = 2 + Math.random() * 3;
        particle.userData.velocityX = Math.cos(angle) * speed;
        particle.userData.velocityY = Math.random() * 5 + 2;
        particle.userData.velocityZ = Math.sin(angle) * speed;
        particle.userData.gravity = 0.15;
        particle.userData.age = 0;
        particle.userData.maxAge = 60;
        particle.userData.rotationX = Math.random() * 0.2 - 0.1;
        particle.userData.rotationY = Math.random() * 0.2 - 0.1;
        particle.userData.rotationZ = Math.random() * 0.2 - 0.1;

        scene.add(particle);
        state.particles.push(particle);
    }
}

export function createSpawnEffect(position, color = 0x00ffff) {
    const particleCount = 20;
    for (let i = 0; i < particleCount; i++) {
        const particleGeometry = new THREE.SphereGeometry(0.2, 4, 4);
        const particleMaterial = new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 1
        });
        const particle = new THREE.Mesh(particleGeometry, particleMaterial);
        particle.position.copy(position);
        particle.position.y += Math.random() * 10;
        const angle = (i / particleCount) * Math.PI * 2;
        const distance = Math.random() * 5;
        particle.position.x += Math.cos(angle) * distance;
        particle.position.z += Math.sin(angle) * distance;

        particle.userData.velocityX = (Math.random() - 0.5) * 0.5;
        particle.userData.velocityY = -0.2 - Math.random() * 0.3;
        particle.userData.velocityZ = (Math.random() - 0.5) * 0.5;
        particle.userData.gravity = 0.05;
        particle.userData.age = 0;
        particle.userData.maxAge = 40;
        particle.userData.rotationX = Math.random() * 0.1;
        particle.userData.rotationY = Math.random() * 0.1;
        particle.userData.rotationZ = Math.random() * 0.1;

        scene.add(particle);
        state.particles.push(particle);
    }
}

export function createMuzzleFlash(position) {
    const flashGeometry = new THREE.SphereGeometry(0.1, 8, 8);
    const flashMaterial = new THREE.MeshBasicMaterial({
        color: 0xffff00,
        transparent: true,
        opacity: 0.9
    });

    const flashObject = new THREE.Object3D();
    flashObject.position.set(0.4, -0.3, -1.1);
    camera.add(flashObject);

    const flash = new THREE.Mesh(flashGeometry, flashMaterial);
    flash.position.set(0, 0, 0);
    flashObject.add(flash);

    setTimeout(() => {
        flashObject.remove(flash);
        camera.remove(flashObject);
        flashGeometry.dispose();
        flashMaterial.dispose();
    }, 70);
}

export function createEnemyMuzzleFlash(position, color = 0xff6600) {
    const flashGeometry = new THREE.SphereGeometry(0.6, 8, 8);
    const flashMaterial = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9
    });
    const flash = new THREE.Mesh(flashGeometry, flashMaterial);
    flash.position.copy(position);
    flash.position.y += 2.4;
    scene.add(flash);

    setTimeout(() => {
        scene.remove(flash);
        flashGeometry.dispose();
        flashMaterial.dispose();
    }, 100);
}

export function createImpactEffect(position) {
    const sparkCount = 6;
    for (let i = 0; i < sparkCount; i++) {
        const sparkGeometry = new THREE.SphereGeometry(0.05, 4, 4);
        const sparkMaterial = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
        const spark = new THREE.Mesh(sparkGeometry, sparkMaterial);
        spark.position.copy(position);

        const angle = Math.random() * Math.PI * 2;
        const elevation = Math.random() * Math.PI - Math.PI / 2;
        const directionX = Math.cos(angle) * Math.cos(elevation);
        const directionY = Math.sin(elevation);
        const directionZ = Math.sin(angle) * Math.cos(elevation);

        spark.userData = {
            velocityX: directionX * (0.05 + Math.random() * 0.1),
            velocityY: directionY * (0.05 + Math.random() * 0.1),
            velocityZ: directionZ * (0.05 + Math.random() * 0.1),
            gravity: 0.003,
            age: 0,
            maxAge: 20 + Math.floor(Math.random() * 10)
        };

        scene.add(spark);
        state.particles.push(spark);
    }
}

export function createExplosionEffect(position) {
    const sparkCount = 15;
    for (let i = 0; i < sparkCount; i++) {
        const sparkGeometry = new THREE.SphereGeometry(0.08, 4, 4);
        const sparkMaterial = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
        const spark = new THREE.Mesh(sparkGeometry, sparkMaterial);
        spark.position.copy(position);

        const angle = Math.random() * Math.PI * 2;
        const elevation = Math.random() * Math.PI - Math.PI / 2;
        const directionX = Math.cos(angle) * Math.cos(elevation);
        const directionY = Math.sin(elevation);
        const directionZ = Math.sin(angle) * Math.cos(elevation);

        spark.userData = {
            velocityX: directionX * (0.1 + Math.random() * 0.2),
            velocityY: directionY * (0.1 + Math.random() * 0.2),
            velocityZ: directionZ * (0.1 + Math.random() * 0.2),
            gravity: 0.003,
            age: 0,
            maxAge: 30 + Math.floor(Math.random() * 20)
        };

        scene.add(spark);
        state.particles.push(spark);
    }

    const flashGeometry = new THREE.SphereGeometry(2, 8, 8);
    const flashMaterial = new THREE.MeshBasicMaterial({
        color: 0xffff00,
        transparent: true,
        opacity: 0.8
    });
    const flash = new THREE.Mesh(flashGeometry, flashMaterial);
    flash.position.copy(position);
    scene.add(flash);

    setTimeout(() => {
        scene.remove(flash);
        flashGeometry.dispose();
        flashMaterial.dispose();
    }, 150);
}

export function createTankDestructionEffect(position) {
    createExplosionEffect(position);

    const debrisCount = 8;
    for (let i = 0; i < debrisCount; i++) {
        const debrisGeometry = new THREE.BoxGeometry(
            0.3 + Math.random() * 0.5,
            0.3 + Math.random() * 0.5,
            0.3 + Math.random() * 0.5
        );
        const debrisMaterial = new THREE.MeshBasicMaterial({ color: 0x444444 });
        const debris = new THREE.Mesh(debrisGeometry, debrisMaterial);
        debris.position.copy(position);
        debris.position.y += 1;
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.15 + Math.random() * 0.1;

        debris.userData = {
            velocityX: Math.cos(angle) * speed,
            velocityY: 0.1 + Math.random() * 0.15,
            velocityZ: Math.sin(angle) * speed,
            gravity: 0.005,
            age: 0,
            maxAge: 60 + Math.floor(Math.random() * 30),
            rotationX: (Math.random() - 0.5) * 0.2,
            rotationY: (Math.random() - 0.5) * 0.2,
            rotationZ: (Math.random() - 0.5) * 0.2
        };

        scene.add(debris);
        state.particles.push(debris);
    }

    const smokeGeometry = new THREE.SphereGeometry(4, 8, 8);
    const smokeMaterial = new THREE.MeshBasicMaterial({
        color: 0x333333,
        transparent: true,
        opacity: 0.6
    });
    const smoke = new THREE.Mesh(smokeGeometry, smokeMaterial);
    smoke.position.copy(position);
    smoke.position.y += 2;
    scene.add(smoke);

    let smokeScale = 1;
    let smokeOpacity = 0.6;
    const smokeInterval = setInterval(() => {
        smokeScale += 0.1;
        smokeOpacity -= 0.02;
        smoke.scale.set(smokeScale, smokeScale, smokeScale);
        smoke.material.opacity = smokeOpacity;

        if (smokeOpacity <= 0) {
            scene.remove(smoke);
            smokeGeometry.dispose();
            smokeMaterial.dispose();
            clearInterval(smokeInterval);
        }
    }, 50);
}
