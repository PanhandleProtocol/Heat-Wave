import {
    state,
    AUDIO_MASTER_VOLUME,
    AUDIO_WEAPON_VOLUME,
    AUDIO_IMPACT_VOLUME,
    AUDIO_BOOST_VOLUME,
    AUDIO_AMBIENT_VOLUME
} from './state.js';

const Tone = globalThis.Tone;

class SoundManager {
    constructor() {
        this.useTone = typeof Tone !== 'undefined';
        this.initialized = false;
        this.channels = {};
        this.masterGain = null;
        this.reverb = null;
        this.primarySynth = null;
        this.secondarySynth = null;
        this.secondaryPulseSynth = null;
        this.enemyShotSynth = null;
        this.playerShellNoise = null;
        this.enemyShellNoise = null;
        this.enemyArcSynth = null;
        this.explosionNoise = null;
        this.explosionBoom = null;
        this.enemyExplosionMetal = null;
        this.hitSynth = null;
        this.jumpSynth = null;
        this.boostSynth = null;
        this.portalSynth = null;
        this.movementSynth = null;
        this.movementGain = null;
        this.movementFilter = null;
        this.powerupSynth = null;
        this.playerWeaponPanner = null;
        this.enemyWeaponPanner = null;
        this.impactPanner = null;
        this.portalPanner = null;
        this.music = {};
        this.bossState = false;
        this.boostState = false;
        this.audioContext = null;
        this.limiter = null;
    }

    async init() {
        if (this.initialized) return;
        if (!this.useTone) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) {
                console.warn('Web Audio API is unavailable.');
                return;
            }
            this.audioContext = new AudioCtx();
            this.masterGain = this.audioContext.createGain();
            this.masterGain.gain.value = AUDIO_MASTER_VOLUME;
            this.masterGain.connect(this.audioContext.destination);
            this.initialized = true;
            console.log('Initialized fallback Web Audio sounds.');
            return;
        }

        await Tone.start();
        this.limiter = new Tone.Limiter(-3).toDestination();
        this.masterGain = new Tone.Gain(AUDIO_MASTER_VOLUME);
        this.masterGain.connect(this.limiter);

        this.channels.weapons = new Tone.Gain(AUDIO_WEAPON_VOLUME).connect(this.masterGain);
        this.channels.impacts = new Tone.Gain(AUDIO_IMPACT_VOLUME).connect(this.masterGain);
        this.channels.motion = new Tone.Gain(AUDIO_BOOST_VOLUME).connect(this.masterGain);
        this.channels.ambience = new Tone.Gain(AUDIO_AMBIENT_VOLUME).connect(this.masterGain);

        this.playerWeaponPanner = new Tone.Panner3D().connect(this.channels.weapons);
        this.enemyWeaponPanner = new Tone.Panner3D().connect(this.channels.weapons);
        this.impactPanner = new Tone.Panner3D().connect(this.channels.impacts);
        this.portalPanner = new Tone.Panner3D().connect(this.channels.ambience);

        this.reverb = new Tone.Reverb({ decay: 2.4, wet: 0.35 }).connect(this.masterGain);
        this.channels.impacts.connect(this.reverb);

        this.primarySynth = new Tone.MembraneSynth({
            pitchDecay: 0.002,
            octaves: 5,
            oscillator: { type: 'square' },
            envelope: { attack: 0.001, decay: 0.25, sustain: 0, release: 0.05 }
        }).connect(this.playerWeaponPanner);

        this.secondarySynth = new Tone.Synth({
            oscillator: { type: 'triangle' },
            envelope: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.08 }
        }).connect(this.playerWeaponPanner);

        this.secondaryPulseSynth = new Tone.MonoSynth({
            oscillator: { type: 'square' },
            envelope: { attack: 0.001, decay: 0.08, sustain: 0, release: 0.04 }
        }).connect(this.playerWeaponPanner);

        this.enemyShotSynth = new Tone.Synth({
            oscillator: { type: 'fatsquare' },
            envelope: { attack: 0.001, decay: 0.18, sustain: 0, release: 0.05 }
        }).connect(this.enemyWeaponPanner);

        this.playerShellNoise = new Tone.NoiseSynth({
            noise: { type: 'pink' },
            envelope: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.04 }
        }).connect(this.playerWeaponPanner);

        this.enemyShellNoise = new Tone.NoiseSynth({
            noise: { type: 'white' },
            envelope: { attack: 0.001, decay: 0.18, sustain: 0, release: 0.04 }
        }).connect(this.enemyWeaponPanner);

        this.enemyArcSynth = new Tone.MonoSynth({
            oscillator: { type: 'triangle' },
            envelope: { attack: 0.001, decay: 0.18, sustain: 0, release: 0.04 }
        }).connect(this.enemyWeaponPanner);

        this.explosionNoise = new Tone.NoiseSynth({
            noise: { type: 'brown' },
            envelope: { attack: 0.001, decay: 0.5, sustain: 0, release: 0.3 }
        }).connect(this.impactPanner);

        this.explosionBoom = new Tone.MembraneSynth({
            pitchDecay: 0.04,
            octaves: 4,
            oscillator: { type: 'triangle' },
            envelope: { attack: 0.001, decay: 0.8, sustain: 0, release: 0.4 }
        }).connect(this.impactPanner);

        this.enemyExplosionMetal = new Tone.MetalSynth({
            resonance: 4000,
            harmonicity: 3.2,
            modulationIndex: 25,
            envelope: { attack: 0.001, decay: 0.5, release: 0.2 }
        }).connect(this.impactPanner);

        this.hitSynth = new Tone.MetalSynth({
            resonance: 3300,
            envelope: { attack: 0.001, decay: 0.2, release: 0.1 }
        }).connect(this.impactPanner);

        this.jumpSynth = new Tone.Synth({
            oscillator: { type: 'triangle' },
            envelope: { attack: 0.001, decay: 0.1, sustain: 0, release: 0.05 }
        }).connect(this.channels.motion);

        this.boostSynth = new Tone.FMSynth({
            modulationIndex: 15,
            harmonicity: 0.5,
            oscillator: { type: 'triangle' },
            envelope: { attack: 0.001, decay: 0.4, sustain: 0, release: 0.2 },
            modulation: { type: 'square' },
            modulationEnvelope: { attack: 0.001, decay: 0.2, sustain: 0, release: 0.05 }
        }).connect(this.channels.motion);

        this.portalSynth = new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: 'sawtooth' },
            envelope: { attack: 0.2, decay: 0.5, sustain: 0.1, release: 0.8 }
        }).connect(this.portalPanner);

        this.powerupSynth = new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: 'triangle' },
            envelope: { attack: 0.01, decay: 0.25, sustain: 0.2, release: 0.4 }
        }).connect(this.channels.motion);

        // Movement/Engine sound - continuous hover/movement sound
        this.movementFilter = new Tone.Filter({
            type: 'lowpass',
            frequency: 400,
            Q: 2
        });

        this.movementGain = new Tone.Gain(0);

        this.movementSynth = new Tone.FMSynth({
            modulationIndex: 8,
            harmonicity: 1.5,
            oscillator: { type: 'sawtooth' },
            envelope: { attack: 0.1, decay: 0.2, sustain: 1.0, release: 0.3 },
            modulation: { type: 'square' },
            modulationEnvelope: { attack: 0.05, decay: 0.1, sustain: 0.8, release: 0.2 }
        }).chain(this.movementFilter, this.movementGain, this.channels.motion);

        // Start the continuous movement sound
        this.movementSynth.triggerAttack('C2');

        this.initialized = true;
    }

    updateListener(camera) {
        if (!this.initialized || !camera || !this.useTone) return;
        const position = camera.position;
        const forward = new THREE.Vector3();
        camera.getWorldDirection(forward);
        const up = camera.up;

        Tone.Listener.positionX.value = position.x;
        Tone.Listener.positionY.value = position.y;
        Tone.Listener.positionZ.value = position.z;
        Tone.Listener.forwardX.value = forward.x;
        Tone.Listener.forwardY.value = forward.y;
        Tone.Listener.forwardZ.value = forward.z;
        Tone.Listener.upX.value = up.x;
        Tone.Listener.upY.value = up.y;
        Tone.Listener.upZ.value = up.z;
    }

    setBossState(active) {
        this.bossState = active;
        if (!this.music || !this.music.bus) return;
        const base = this.bossState ? 0.55 : 0.32;
        const duck = this.bossState ? 0.4 : 0.22;
        this.music.bus.gain.rampTo(base, 1.2);
        if (this.music.sidechain) {
            this.music.sidechain.wet.rampTo(duck, 1.2);
        }
    }

    setBoostState(active) {
        this.boostState = active;
        if (!this.channels.motion) return;
        this.channels.motion.gain.rampTo(active ? AUDIO_BOOST_VOLUME : AUDIO_BOOST_VOLUME * 0.4, 0.25);
    }

    playShot(type = 'primary', position = null) {
        if (!this.initialized) return;
        const panner = type === 'enemy' ? this.enemyWeaponPanner : this.playerWeaponPanner;
        if (position && panner.positionX) {
            panner.positionX.value = position.x;
            panner.positionY.value = position.y;
            panner.positionZ.value = position.z;
        }

        if (!this.useTone) return;
        const now = Tone.now();
        if (type === 'primary') {
            this.primarySynth.triggerAttackRelease('G2', '16n', now);
            this.playerShellNoise.triggerAttackRelease('8n', now);
        } else if (type === 'secondary') {
            this.secondarySynth.triggerAttackRelease('C4', '16n', now);
            this.secondaryPulseSynth.triggerAttackRelease('C3', '32n', now);
        } else {
            this.enemyShotSynth.triggerAttackRelease('A3', '16n', now);
            this.enemyShellNoise.triggerAttackRelease('16n', now);
        }
    }

    playExplosion(position = null, variant = 'generic') {
        if (!this.initialized) return;
        if (position && this.impactPanner.positionX) {
            this.impactPanner.positionX.value = position.x;
            this.impactPanner.positionY.value = position.y;
            this.impactPanner.positionZ.value = position.z;
        }
        if (!this.useTone) return;
        const time = Tone.now();
        this.explosionNoise.triggerAttackRelease('8n', time);
        this.explosionBoom.triggerAttackRelease('G1', '8n', time + 0.02);
        if (variant === 'enemy') {
            this.enemyExplosionMetal.triggerAttackRelease('16n', time + 0.05);
        }
    }

    playHit(position = null) {
        if (!this.initialized) return;
        if (position && this.impactPanner.positionX) {
            this.impactPanner.positionX.value = position.x;
            this.impactPanner.positionY.value = position.y;
            this.impactPanner.positionZ.value = position.z;
        }
        if (!this.useTone) return;
        this.hitSynth.triggerAttackRelease('32n', Tone.now());
    }

    playJump() {
        if (!this.initialized || !this.useTone) return;
        this.jumpSynth.triggerAttackRelease('A4', '16n', Tone.now());
    }

    playBoost() {
        if (!this.initialized || !this.useTone) return;
        this.boostSynth.triggerAttackRelease('F3', '8n', Tone.now());
    }

    playPortalChord(mode = 'spawn', position = null) {
        if (!this.initialized) return;
        if (position && this.portalPanner.positionX) {
            this.portalPanner.positionX.value = position.x;
            this.portalPanner.positionY.value = position.y;
            this.portalPanner.positionZ.value = position.z;
        }
        if (!this.useTone) return;
        const chords = {
            spawn: ['C4', 'G4', 'D5'],
            activate: ['C5', 'G4', 'E4'],
            enter: ['C4', 'Ab4', 'Bb4']
        };
        const notes = chords[mode] || chords.spawn;
        notes.forEach((note, index) => {
            const time = Tone.now() + index * 0.18;
            this.portalSynth.triggerAttackRelease(note, '8n', time);
        });
    }

    playPowerupCue(type = 'generic') {
        if (!this.initialized || !this.useTone || !this.powerupSynth) return;
        const cues = {
            shield: ['E4', 'B4'],
            overdrive: ['G4', 'D5'],
            cannon_overdrive: ['A3', 'E4'],
            spread: ['A4', 'E5'],
            heal: ['C5'],
            generic: ['F4', 'C5']
        };
        const notes = cues[type] || cues.generic;
        const time = Tone.now();
        if (Array.isArray(notes)) {
            this.powerupSynth.triggerAttackRelease(notes, '8n', time);
        } else {
            this.powerupSynth.triggerAttackRelease([notes], '8n', time);
        }
    }

    playLevelShift() {
        if (!this.initialized || !this.useTone) return;
        const now = Tone.now();
        this.portalSynth.triggerAttackRelease(['C3', 'E4', 'G4', 'B4'], '1n', now);
    }

    updateMovementSound(velocityMagnitude, maxVelocity = 2.0, inputActive = true) {
        if (!this.initialized || !this.useTone || !this.movementSynth) return;

        const normalizedVelocity = Math.min(Math.max(velocityMagnitude / maxVelocity, 0), 1.0);

        // When movement keys are released, wind down immediately regardless of inertia
        if (!inputActive) {
            this.movementGain.gain.rampTo(0, 0.08);
            this.movementSynth.frequency.rampTo(65.41, 0.08);
            this.movementFilter.frequency.rampTo(400, 0.08);
            this.movementSynth.modulationIndex.rampTo(8, 0.08);
            return;
        }

        // Much lower threshold and faster response
        if (normalizedVelocity > 0.01) {
            // Volume: 0.1 to 0.35 (slightly quieter base)
            const targetVolume = 0.1 + (normalizedVelocity * 0.25);
            this.movementGain.gain.rampTo(targetVolume, 0.05); // Faster ramp

            // Pitch: C2 (65.41Hz) to C4 (261.63Hz)
            const basePitch = 65.41;
            const maxPitch = 261.63;
            const targetPitch = basePitch + (normalizedVelocity * (maxPitch - basePitch));
            this.movementSynth.frequency.rampTo(targetPitch, 0.08); // Faster ramp

            // Filter: 400Hz to 2000Hz
            const filterFreq = 400 + (normalizedVelocity * 1600);
            this.movementFilter.frequency.rampTo(filterFreq, 0.05); // Faster ramp

            // Modulation: 8 to 20
            const modIndex = 8 + (normalizedVelocity * 12);
            this.movementSynth.modulationIndex.rampTo(modIndex, 0.05); // Faster ramp
        } else {
            // Input is still held but velocity is near zero (e.g., just started)
            // keep a subtle idle hum so the ramp feels responsive
            this.movementGain.gain.rampTo(0.08, 0.1);
            this.movementSynth.frequency.rampTo(90, 0.1);
            this.movementFilter.frequency.rampTo(600, 0.1);
            this.movementSynth.modulationIndex.rampTo(10, 0.1);
        }
    }
}

class MusicPlayer {
    constructor() {
        this.audioContext = null;
        this.analyser = null;
        this.source = null;
        this.gainNode = null;
        this.initialized = false;
        this.buffer = null;
        this.tracks = [];
        this.currentTrack = null;
        this.mediaElement = null;
        this.mediaElementSource = null;
        this.useMediaElement = false;
        this.bassEnergy = 0;
        this.kickDetected = false;
        this.lastKickTime = 0;
    }

    async init() {
        if (this.initialized) return;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) {
            console.warn('AudioContext unavailable; music player disabled.');
            return;
        }
        this.audioContext = new AudioCtx();
        this.analyser = this.audioContext.createAnalyser();
        this.analyser.fftSize = 2048;
        this.analyser.smoothingTimeConstant = 0.85;
        this.gainNode = this.audioContext.createGain();
        this.gainNode.gain.value = 0.25;
        this.analyser.connect(this.gainNode);
        this.gainNode.connect(this.audioContext.destination);
        this.initialized = true;
    }

    getFallbackPlaylist() {
        const fallback = window.HEAT_WAVE_PLAYLIST;
        if (!Array.isArray(fallback)) return [];
        return fallback.filter(track => track && typeof track.file === 'string');
    }

    stopActiveSources() {
        if (this.source) {
            try {
                this.source.stop();
            } catch (error) {
                console.warn('MusicPlayer: Buffer source stop failed.', error);
            }
            this.source.disconnect();
            this.source = null;
        }
        if (this.mediaElementSource) {
            this.mediaElementSource.disconnect();
            this.mediaElementSource = null;
        }
        if (this.mediaElement) {
            this.mediaElement.pause();
            this.mediaElement.src = '';
            this.mediaElement = null;
        }
    }

    async loadMediaElementTrack(trackPath, pick) {
        if (!this.audioContext) return;
        this.stopActiveSources();
        this.buffer = null;
        this.useMediaElement = true;
        this.currentTrack = pick;
        this.mediaElement = new Audio(trackPath);
        this.mediaElement.loop = true;
        this.mediaElement.preload = 'auto';
        this.mediaElementSource = this.audioContext.createMediaElementSource(this.mediaElement);
        this.mediaElementSource.connect(this.analyser);
        await this.mediaElement.play();
    }

    async loadRandomTrack() {
        try {
            if (!this.initialized) await this.init();
            if (!this.audioContext) {
                console.error('MusicPlayer: AudioContext not available');
                return;
            }

            // Resume audio context if suspended (autoplay policy)
            if (this.audioContext.state === 'suspended') {
                console.log('MusicPlayer: Resuming suspended AudioContext...');
                await this.audioContext.resume();
            }

            const fallbackPlaylist = this.getFallbackPlaylist();
            const isFileProtocol = window.location.protocol === 'file:';
            let playlist = null;

            if (isFileProtocol && fallbackPlaylist.length) {
                console.log('MusicPlayer: Using embedded playlist (file mode).');
                playlist = fallbackPlaylist;
            } else {
                try {
                    console.log('MusicPlayer: Loading playlist...');
                    const response = await fetch('./tracks/playlist.json');
                    playlist = await response.json();
                } catch (error) {
                    console.warn('MusicPlayer: Playlist fetch failed, using embedded list if available.', error);
                    playlist = fallbackPlaylist;
                }
            }

            this.tracks = Array.isArray(playlist) ? playlist : [];
            console.log('MusicPlayer: Found', this.tracks.length, 'tracks');

            if (!this.tracks.length) {
                console.warn('MusicPlayer: No tracks in playlist');
                return;
            }

            const pick = this.tracks[Math.floor(Math.random() * this.tracks.length)];
            console.log('MusicPlayer: Loading', pick.file);
            const trackPath = `./tracks/${pick.file}`;

            if (isFileProtocol) {
                await this.loadMediaElementTrack(trackPath, pick);
                console.log('MusicPlayer: Track loaded via media element.');
                return;
            }

            try {
                this.stopActiveSources();
                const audioResponse = await fetch(trackPath);
                const arrayBuffer = await audioResponse.arrayBuffer();
                this.buffer = await this.audioContext.decodeAudioData(arrayBuffer);
                this.useMediaElement = false;
                this.currentTrack = pick;
                console.log('MusicPlayer: Track loaded, playing...');
                this.play();
            } catch (error) {
                console.warn('MusicPlayer: Track fetch failed, falling back to media element.', error);
                await this.loadMediaElementTrack(trackPath, pick);
            }
        } catch (error) {
            console.error('MusicPlayer: Failed to load track:', error);
        }
    }

    play() {
        if (!this.initialized) return;
        if (this.useMediaElement) {
            if (this.mediaElement) {
                const promise = this.mediaElement.play();
                if (promise && typeof promise.catch === 'function') {
                    promise.catch(() => {});
                }
            }
            return;
        }
        if (!this.buffer) return;
        if (this.source) {
            this.source.stop();
            this.source.disconnect();
        }
        this.source = this.audioContext.createBufferSource();
        this.source.buffer = this.buffer;
        this.source.loop = true;
        this.source.connect(this.analyser);
        this.source.start(0);
    }

    stop() {
        this.stopActiveSources();
    }

    analyzeBass() {
        if (!this.analyser || !this.initialized) return;
        const bufferLength = this.analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        this.analyser.getByteFrequencyData(dataArray);
        const bassBins = dataArray.slice(0, Math.floor(bufferLength * 0.08));
        const energy = bassBins.reduce((sum, value) => sum + value, 0) / bassBins.length;
        const smoothed = this.bassEnergy * 0.9 + energy * 0.1;
        this.kickDetected = smoothed > this.bassEnergy * 1.15 && smoothed > 130;
        if (this.kickDetected) {
            this.lastKickTime = performance.now();
        }
        this.bassEnergy = smoothed;
    }

    getBassEnergy() {
        return this.bassEnergy;
    }

    isKick() {
        return this.kickDetected && performance.now() - this.lastKickTime < 120;
    }

    setVolume(volume) {
        if (this.gainNode) {
            this.gainNode.gain.linearRampToValueAtTime(volume, this.audioContext.currentTime + 0.3);
        }
    }
}

export function ensureSoundManager() {
    if (!state.soundManager) {
        state.soundManager = new SoundManager();
    }
    return state.soundManager;
}

export async function initAudio() {
    const manager = ensureSoundManager();
    await manager.init();
    return manager;
}

export function setupAudioUnlockHandlers() {
    const requestAudioInit = async () => {
        // Initialize sound manager
        if (!state.soundManager || !state.soundManager.initialized) {
            await initAudio();
        }

        // Initialize music player
        if (!state.musicPlayer || !state.musicPlayer.initialized) {
            console.log('User interaction detected - initializing music...');
            try {
                await ensureMusicPlayerInitialized(true);
            } catch (error) {
                console.error('Failed to initialize music on user interaction:', error);
            }
        }

        window.removeEventListener('pointerdown', requestAudioInit);
        window.removeEventListener('touchstart', requestAudioInit);
        window.removeEventListener('keydown', requestAudioInit);
    };
    window.addEventListener('pointerdown', requestAudioInit, { once: true });
    window.addEventListener('touchstart', requestAudioInit, { once: true });
    window.addEventListener('keydown', requestAudioInit, { once: true });
}

export function getMusicPlayer() {
    if (!state.musicPlayer) {
        state.musicPlayer = new MusicPlayer();
    }
    return state.musicPlayer;
}

export function playShootSound(type = 'primary', position = null) {
    if (!state.soundManager) return;
    state.soundManager.playShot(type, position);
}

export function playEnemyShootSound(position = null) {
    playShootSound('enemy', position);
}

export function playExplosionSound(position = null, variant = 'generic') {
    if (!state.soundManager) return;
    state.soundManager.playExplosion(position, variant);
}

export function playHitSound(position = null) {
    if (!state.soundManager) return;
    state.soundManager.playHit(position);
}

export function playJumpSound() {
    if (!state.soundManager) return;
    state.soundManager.playJump();
}

export function playBoostSound() {
    if (!state.soundManager) return;
    state.soundManager.playBoost();
}

export function playPortalSound(mode = 'spawn', position = null) {
    if (!state.soundManager) return;
    state.soundManager.playPortalChord(mode, position);
}

export function playPowerupPickup(type = 'generic') {
    if (!state.soundManager) return;
    state.soundManager.playPowerupCue(type);
}

export function playLevelShiftSound() {
    if (!state.soundManager) return;
    state.soundManager.playLevelShift();
}

export function updateAudioListener(camera) {
    if (state.soundManager) {
        state.soundManager.updateListener(camera);
    }
}

export function analyzeMusicBass() {
    if (state.musicPlayer && state.musicPlayer.initialized) {
        state.musicPlayer.analyzeBass();
    }
}

export async function ensureMusicPlayerInitialized(autoLoad = false) {
    const player = getMusicPlayer();
    await player.init();
    if (autoLoad) {
        await player.loadRandomTrack();
    }
    return player;
}

export async function loadRandomMusicTrack() {
    const player = await ensureMusicPlayerInitialized(true);
    return player.currentTrack;
}

export function stopMusic() {
    if (state.musicPlayer) {
        state.musicPlayer.stop();
    }
}

export function setMusicVolume(volume) {
    if (state.musicPlayer) {
        state.musicPlayer.setVolume(volume);
    }
}

export function getMusicDebugInfo() {
    if (!state.musicPlayer) {
        return null;
    }
    return {
        initialized: state.musicPlayer.initialized,
        currentTrack: state.musicPlayer.currentTrack,
        bassEnergy: state.musicPlayer.bassEnergy,
        isKick: state.musicPlayer.kickDetected,
        volume: state.musicPlayer.gainNode ? state.musicPlayer.gainNode.gain.value : 0,
        audioContextState: state.musicPlayer.audioContext ? state.musicPlayer.audioContext.state : 'unknown'
    };
}
