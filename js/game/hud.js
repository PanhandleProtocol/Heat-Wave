import { state } from './state.js';
import { getTerrainHeight } from './terrain.js';

export function updateHealthUI() {
    const healthValueEl = document.getElementById('healthValue');
    const healthMaxEl = document.getElementById('healthMaxValue');
    if (healthValueEl) {
        healthValueEl.textContent = Math.max(0, Math.round(state.playerHealth));
    }
    if (healthMaxEl) {
        healthMaxEl.textContent = state.maxHealth;
    }
}

export function initHUDCanvas() {
    state.hudCanvas = document.getElementById('hudCanvas');
    if (!state.hudCanvas) return;
    state.hudCtx = state.hudCanvas.getContext('2d');
    resizeHudCanvas();
}

export function resizeHudCanvas() {
    if (!state.hudCanvas) return;
    const dpr = window.devicePixelRatio || 1;
    state.hudCanvas.width = window.innerWidth * dpr;
    state.hudCanvas.height = window.innerHeight * dpr;
    state.hudCanvas.style.width = `${window.innerWidth}px`;
    state.hudCanvas.style.height = `${window.innerHeight}px`;
    state.hudScale = dpr;
    if (state.hudCtx) {
        state.hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
}

export function updateDebugInfo() {
    if (!state.debugMode) return;
    if (state.tankMesh) {
        document.getElementById('debugPos').textContent =
            `${state.tankMesh.position.x.toFixed(1)}, ${state.tankMesh.position.y.toFixed(1)}, ${state.tankMesh.position.z.toFixed(1)}`;
        document.getElementById('debugVel').textContent =
            `${state.velocity.x.toFixed(3)}, ${state.velocity.y.toFixed(3)}, ${state.velocity.z.toFixed(3)}`;
        const terrainHeight = getTerrainHeight(state.tankMesh.position.x, state.tankMesh.position.z);
        document.getElementById('debugTerrain').textContent = terrainHeight.toFixed(2);
    }

    const aliveEnemies = state.enemyTanks.filter(t => !t.destroyed).length;
    document.getElementById('debugEnemies').textContent = `${aliveEnemies}/${state.enemyTanks.length}`;
    document.getElementById('debugProjectiles').textContent = state.projectiles.length;
    document.getElementById('debugParticles').textContent = state.particles.length;
    document.getElementById('debugLevel').textContent = state.currentLevel;
    document.getElementById('debugPortal').textContent = state.portalActive ? 'Yes' : 'No';
}

export function updateFPS() {
    if (!state.showFps) return;
    const now = Date.now();
    const delta = now - state.lastFpsUpdate;
    if (delta > 0) {
        const fps = 1000 / delta;
        state.fpsFrames.push(fps);
        if (state.fpsFrames.length > 60) {
            state.fpsFrames.shift();
        }
        const avgFps = state.fpsFrames.reduce((a, b) => a + b, 0) / state.fpsFrames.length;
        document.getElementById('fpsValue').textContent = Math.round(avgFps);
    }
    state.lastFpsUpdate = now;
}

export function toggleDebugMode() {
    state.debugMode = !state.debugMode;
    const panel = document.getElementById('debugPanel');
    if (state.debugMode) {
        panel.classList.add('active');
    } else {
        panel.classList.remove('active');
    }
    console.log(`Debug mode: ${state.debugMode ? 'ON' : 'OFF'}`);
}

export function toggleFPS() {
    state.showFps = !state.showFps;
    const fpsCounter = document.getElementById('fpsCounter');
    if (state.showFps) {
        fpsCounter.classList.add('active');
    } else {
        fpsCounter.classList.remove('active');
    }
    console.log(`FPS counter: ${state.showFps ? 'ON' : 'OFF'}`);
}

export function drawHUD() {
    if (!state.hudCtx || !state.hudCanvas) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    state.hudCtx.clearRect(0, 0, width, height);
    const now = Date.now();

    state.hudCtx.save();
    const barX = 20;
    const barY = 20;
    const barWidth = 220;
    const barHeight = 40;
    const barInset = 4;
    const healthPct = Math.max(0, Math.min(1, state.playerHealth / Math.max(1, state.maxHealth)));

    state.hudCtx.strokeStyle = '#ff66cc';
    state.hudCtx.lineWidth = 2;
    state.hudCtx.globalAlpha = 0.9;
    state.hudCtx.strokeRect(barX, barY, barWidth, barHeight);
    state.hudCtx.fillStyle = '#221133';
    state.hudCtx.fillRect(barX, barY, barWidth, barHeight);

    state.hudCtx.fillStyle = '#ff2e88';
    state.hudCtx.fillRect(barX + barInset, barY + barInset, (barWidth - barInset * 2) * healthPct, barHeight - barInset * 2);

    state.hudCtx.fillStyle = '#ffffff';
    state.hudCtx.font = '12px "Orbitron", sans-serif';
    state.hudCtx.fillText(`HP ${Math.round(state.playerHealth)}/${state.maxHealth}`, barX + 8, barY + barHeight / 2 + 4);

    const crossX = width / 2;
    const crossY = height / 2;
    state.hudCtx.strokeStyle = '#ff66cc';
    state.hudCtx.lineWidth = 1.5;
    state.hudCtx.beginPath();
    state.hudCtx.moveTo(crossX - 10, crossY);
    state.hudCtx.lineTo(crossX - 2, crossY);
    state.hudCtx.moveTo(crossX + 2, crossY);
    state.hudCtx.lineTo(crossX + 10, crossY);
    state.hudCtx.moveTo(crossX, crossY - 10);
    state.hudCtx.lineTo(crossX, crossY - 2);
    state.hudCtx.moveTo(crossX, crossY + 2);
    state.hudCtx.lineTo(crossX, crossY + 10);
    state.hudCtx.stroke();

    // POWERUP NOTIFICATIONS
    const slideDelay = 1000;
    const slideDuration = 600;
    const targetBaseX = width - 160;
    const targetBaseY = height - 100;
    const slotHeight = 32;

    state.powerupMessages = state.powerupMessages.filter(msg => !msg.expiresAt || now < msg.expiresAt);

    state.powerupMessages.forEach((msg, index) => {
        const startX = width / 2;
        const startY = height / 2 + 60;
        const targetX = targetBaseX;
        const targetY = targetBaseY - index * (slotHeight + 6);

        const elapsed = now - msg.acquiredAt;
        let anchorX = startX;
        let anchorY = startY;

        if (elapsed > slideDelay) {
            const slideProgress = Math.min(1, (elapsed - slideDelay) / slideDuration);
            const eased = 1 - Math.pow(1 - slideProgress, 3);
            anchorX = startX + (targetX - startX) * eased;
            anchorY = startY + (targetY - startY) * eased;
        } else {
            anchorY += Math.sin((elapsed / slideDelay) * Math.PI) * 6;
        }

        const boxWidth = 220;
        const boxHeight = 28;
        const boxX = anchorX - boxWidth / 2;
        const boxY = anchorY - boxHeight / 2;

        state.hudCtx.save();
        state.hudCtx.globalAlpha = 0.9;
        state.hudCtx.fillStyle = 'rgba(8, 6, 18, 0.85)';
        state.hudCtx.strokeStyle = msg.color || '#ffffff';
        state.hudCtx.lineWidth = 2;
        state.hudCtx.fillRect(boxX, boxY, boxWidth, boxHeight);
        state.hudCtx.strokeRect(boxX, boxY, boxWidth, boxHeight);

        state.hudCtx.fillStyle = msg.color || '#ffffff';
        state.hudCtx.font = '12px "Orbitron", sans-serif';
        state.hudCtx.textAlign = 'center';
        state.hudCtx.textBaseline = 'middle';
        state.hudCtx.fillText(msg.label, anchorX, anchorY);

        state.hudCtx.restore();
    });

    if (state.damageFlash > 0) {
        state.hudCtx.fillStyle = `rgba(255,0,100,${state.damageFlash * 0.4})`;
        state.hudCtx.fillRect(0, 0, width, height);
    }

    state.hudCtx.restore();
}
