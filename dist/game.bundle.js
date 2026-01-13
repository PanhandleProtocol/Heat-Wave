var HeatWaveGame = (() => {
  // js/config.js
  var CONFIG = {
    // Arena settings
    GRID_SIZE: 600,
    // Player movement
    TANK_SPEED: 0.055,
    JUMP_FORCE: 0.35,
    BOOST_MULTIPLIER: 2.5,
    GRAVITY: 95e-4,
    HOVER_HEIGHT: 1.6,
    HOVER_DAMPING: 0.975,
    HOVER_STRENGTH: 0.18,
    TERRAIN_FORCE_MULTIPLIER: 3,
    // Combat settings
    PLAYER_HEALTH: 150,
    DIFFICULTY_PRESET: "normal",
    // easy | normal | hard
    FIRE_RATE: 333,
    // milliseconds
    PRIMARY_FIRE_RATE: 666,
    // milliseconds - half the base firing rate
    SECONDARY_FIRE_RATE: 83,
    // milliseconds - twice as fast as before
    PRIMARY_HITS_TO_KILL: 2,
    SECONDARY_HITS_TO_KILL: 12,
    // Half the damage per shot
    PLAYER_DAMAGE: 1,
    ENEMY_DAMAGE: 5,
    PROJECTILE_SPEED: 6.3,
    ENEMY_PROJECTILE_SPEED: 2.5,
    // Audio settings
    AUDIO_MASTER_VOLUME: 0.65,
    AUDIO_WEAPON_VOLUME: 0.85,
    AUDIO_IMPACT_VOLUME: 0.9,
    AUDIO_BOOST_VOLUME: 0.6,
    AUDIO_AMBIENT_VOLUME: 0.35,
    // Boss settings
    BOSS_HEALTH: 12800,
    BOSS_FIRE_RATE: 1500,
    BOSS_PROJECTILE_SPEED: 3.4,
    BOSS_DAMAGE: 15,
    // Powerup settings
    POWERUP_COUNT: 4,
    POWERUP_HEAL_AMOUNT: 35,
    // Enemy settings
    ENEMY_COUNT: 25,
    ENEMY_HEALTH: 2,
    ENEMY_FIRE_RATE_MIN: 3e3,
    ENEMY_FIRE_RATE_MAX: 5e3,
    ENEMY_DETECTION_RANGE: 300,
    ENEMY_FOV: Math.PI / 2,
    // 90 degrees each side
    // Level settings
    PORTAL_SPAWN_THRESHOLD: 0.25,
    // 25% enemies remaining
    LEVEL_HEALTH_BONUS: 50,
    // Terrain generation
    HEIGHTMAP_RESOLUTION: 200,
    HEIGHT_SCALE: 10,
    BUILDING_COUNT: 150,
    RIDGE_LENGTH_MIN: 120,
    RIDGE_LENGTH_MAX: 260,
    RIDGE_WIDTH_MIN: 20,
    RIDGE_WIDTH_MAX: 45,
    RIDGE_SEGMENTS: 30,
    // Rendering
    FOG_DENSITY: 2e-3,
    CAMERA_FOV: 75,
    CAMERA_NEAR: 0.1,
    CAMERA_FAR: 4e3,
    MOUSE_SENSITIVITY: 2e-3,
    // Developer options (toggle with F3/F4)
    DEBUG_MODE: false,
    SHOW_FPS: false
  };
  var config_default = CONFIG;

  // js/data/bossPatterns.js
  var BOSS_ATTACK_POOLS = {
    phase1: ["burst", "spiral"],
    phase2: ["burst", "spiral", "cone"],
    phase3: ["spiral", "cone", "summon"]
  };
  var bossPatterns_default = BOSS_ATTACK_POOLS;

  // js/core/noise.js
  function createSeededRandom(seed = Date.now()) {
    let value = seed % 2147483647;
    if (value <= 0) value += 2147483646;
    return () => {
      value = value * 16807 % 2147483647;
      return (value - 1) / 2147483646;
    };
  }
  var SimplexNoise = class {
    constructor(seed = Date.now()) {
      this.random = createSeededRandom(seed);
      this.p = new Uint8Array(512);
      for (let i = 0; i < 256; i++) {
        this.p[i] = i;
      }
      for (let i = 255; i > 0; i--) {
        const n = Math.floor(this.random() * (i + 1));
        [this.p[i], this.p[n]] = [this.p[n], this.p[i]];
      }
      for (let i = 0; i < 256; i++) {
        this.p[256 + i] = this.p[i];
      }
      this.grad3 = [
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
        [1, 0],
        [-1, 0],
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [0, 1],
        [0, -1]
      ];
    }
    noise2D(xin, yin) {
      const F2 = 0.5 * (Math.sqrt(3) - 1);
      const s = (xin + yin) * F2;
      const i = Math.floor(xin + s);
      const j = Math.floor(yin + s);
      const G2 = (3 - Math.sqrt(3)) / 6;
      const t = (i + j) * G2;
      const X0 = i - t;
      const Y0 = j - t;
      const x0 = xin - X0;
      const y0 = yin - Y0;
      let i1, j1;
      if (x0 > y0) {
        i1 = 1;
        j1 = 0;
      } else {
        i1 = 0;
        j1 = 1;
      }
      const x1 = x0 - i1 + G2;
      const y1 = y0 - j1 + G2;
      const x2 = x0 - 1 + 2 * G2;
      const y2 = y0 - 1 + 2 * G2;
      const ii = i & 255;
      const jj = j & 255;
      const gi0 = this.p[ii + this.p[jj]] % 12;
      const gi1 = this.p[ii + i1 + this.p[jj + j1]] % 12;
      const gi2 = this.p[ii + 1 + this.p[jj + 1]] % 12;
      let n0 = 0;
      let n1 = 0;
      let n2 = 0;
      let t0 = 0.5 - x0 * x0 - y0 * y0;
      if (t0 >= 0) {
        t0 *= t0;
        n0 = t0 * t0 * (this.grad3[gi0][0] * x0 + this.grad3[gi0][1] * y0);
      }
      let t1 = 0.5 - x1 * x1 - y1 * y1;
      if (t1 >= 0) {
        t1 *= t1;
        n1 = t1 * t1 * (this.grad3[gi1][0] * x1 + this.grad3[gi1][1] * y1);
      }
      let t2 = 0.5 - x2 * x2 - y2 * y2;
      if (t2 >= 0) {
        t2 *= t2;
        n2 = t2 * t2 * (this.grad3[gi2][0] * x2 + this.grad3[gi2][1] * y2);
      }
      return 70 * (n0 + n1 + n2);
    }
  };

  // js/core/terrainGenerator.js
  function generateBiomeHeightmap(seed, resolution, gridSize, heightScale2, options = {}) {
    const {
      hillCoverage = 0.4,
      // 0-1, percentage of map with hills
      hillThreshold = 0.6,
      // Biome mask threshold for hills to appear
      flatZones = [{ x: 0, z: 0, radius: 80 }],
      // Flat safe zones
      reducedHeightScale = 0.5
      // Multiplier for gentler terrain (0.5 = half height)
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
    for (let i = 0; i < resolution; i++) {
      for (let j = 0; j < resolution; j++) {
        data[i][j] = 0;
      }
    }
    return { data, laneInfo };
  }

  // js/game/ground/beatReactiveGrid.js
  var THREE2 = globalThis.THREE;
  function createBeatReactiveGrid(scene2, gridSize, lineCount = 60, options = {}) {
    const {
      baseColor = 3368703,
      baseOpacity = 0.35,
      maxOpacity = 0.95,
      pulseSpeed = 4,
      wavePattern = "radial",
      // 'radial', 'linear', 'random'
      height = 0.1
    } = options;
    const lines = [];
    const spacing = gridSize * 2 / lineCount;
    const baseColorObj = new THREE2.Color(baseColor);
    const accentColor = new THREE2.Color(65520);
    for (let i = 0; i <= lineCount; i++) {
      const zPos = -gridSize + i * spacing;
      const geometry = new THREE2.BufferGeometry().setFromPoints([
        new THREE2.Vector3(-gridSize, height, zPos),
        new THREE2.Vector3(gridSize, height, zPos)
      ]);
      const material = new THREE2.LineBasicMaterial({
        color: baseColor,
        transparent: true,
        opacity: baseOpacity
      });
      const line = new THREE2.Line(geometry, material);
      line.userData.isGridLine = true;
      line.userData.direction = "x";
      line.userData.index = i;
      line.userData.baseOpacity = baseOpacity;
      line.userData.beatPhase = i / lineCount * Math.PI * 2;
      line.userData.position = zPos;
      scene2.add(line);
      lines.push(line);
    }
    for (let i = 0; i <= lineCount; i++) {
      const xPos = -gridSize + i * spacing;
      const geometry = new THREE2.BufferGeometry().setFromPoints([
        new THREE2.Vector3(xPos, height, -gridSize),
        new THREE2.Vector3(xPos, height, gridSize)
      ]);
      const material = new THREE2.LineBasicMaterial({
        color: baseColor,
        transparent: true,
        opacity: baseOpacity
      });
      const line = new THREE2.Line(geometry, material);
      line.userData.isGridLine = true;
      line.userData.direction = "z";
      line.userData.index = i;
      line.userData.baseOpacity = baseOpacity;
      line.userData.beatPhase = i / lineCount * Math.PI * 2;
      line.userData.position = xPos;
      scene2.add(line);
      lines.push(line);
    }
    function update(isKick, bassEnergy = 0, playerPosition = null) {
      const energy = THREE2.MathUtils.clamp(bassEnergy ?? 0, 0, 1);
      const hasSignal = energy > 0.02;
      const time = performance.now() * 1e-3;
      lines.forEach((line) => {
        const baseOp = line.userData.baseOpacity;
        let targetOpacity = baseOp;
        if (wavePattern === "radial" && playerPosition && hasSignal) {
          const linePos = line.userData.position;
          const distance = line.userData.direction === "x" ? Math.abs(linePos - playerPosition.z) : Math.abs(linePos - playerPosition.x);
          const normalizedDistance = distance / gridSize;
          const wavePhase = time * pulseSpeed - normalizedDistance * Math.PI * 4;
          const wave = Math.sin(wavePhase) * 0.5 + 0.5;
          const bassBoost = energy;
          targetOpacity = baseOp + wave * (maxOpacity - baseOp) * bassBoost;
          if (isKick) {
            targetOpacity = Math.min(1, targetOpacity + 0.25 + bassBoost * 0.4);
          }
        } else if (wavePattern === "linear" && hasSignal) {
          const phase = line.userData.beatPhase;
          const wave = Math.sin(time * pulseSpeed + phase) * 0.5 + 0.5;
          const bassBoost = energy;
          targetOpacity = baseOp + wave * (maxOpacity - baseOp) * bassBoost;
          if (isKick) {
            targetOpacity = Math.min(1, targetOpacity + 0.25 + bassBoost * 0.4);
          }
        } else if (hasSignal) {
          const pulse = Math.sin(time * pulseSpeed) * 0.5 + 0.5;
          const bassBoost = energy;
          targetOpacity = baseOp + pulse * 0.3 * bassBoost;
          if (isKick) {
            targetOpacity = Math.min(maxOpacity, targetOpacity + 0.25 + bassBoost * 0.35);
          }
        } else {
          targetOpacity = baseOp;
        }
        const lerpSpeed = hasSignal ? 0.4 : 0.15;
        line.material.opacity += (targetOpacity - line.material.opacity) * lerpSpeed;
        if (hasSignal) {
          const mixAmount = Math.pow(energy, 0.55);
          line.material.color.lerpColors(baseColorObj, accentColor, mixAmount);
        } else {
          line.material.color.lerp(baseColorObj, 0.2);
        }
      });
    }
    function dispose() {
      lines.forEach((line) => {
        scene2.remove(line);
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

  // js/modules/spatialGrid.js
  var SpatialGrid = class {
    constructor(cellSize = 40) {
      this.cellSize = cellSize;
      this.cells = /* @__PURE__ */ new Map();
    }
    clear() {
      this.cells.clear();
    }
    _key(ix, iz) {
      return `${ix},${iz}`;
    }
    _coords(value) {
      return Math.floor(value / this.cellSize);
    }
    insert(item, bounds) {
      if (!bounds) return;
      const minX = this._coords(bounds.minX);
      const maxX = this._coords(bounds.maxX);
      const minZ = this._coords(bounds.minZ);
      const maxZ = this._coords(bounds.maxZ);
      for (let ix = minX; ix <= maxX; ix++) {
        for (let iz = minZ; iz <= maxZ; iz++) {
          const key = this._key(ix, iz);
          if (!this.cells.has(key)) {
            this.cells.set(key, /* @__PURE__ */ new Set());
          }
          this.cells.get(key).add(item);
        }
      }
    }
    queryCircle(x, z, radius) {
      const results = /* @__PURE__ */ new Set();
      const minX = this._coords(x - radius);
      const maxX = this._coords(x + radius);
      const minZ = this._coords(z - radius);
      const maxZ = this._coords(z + radius);
      for (let ix = minX; ix <= maxX; ix++) {
        for (let iz = minZ; iz <= maxZ; iz++) {
          const key = this._key(ix, iz);
          if (this.cells.has(key)) {
            this.cells.get(key).forEach((item) => results.add(item));
          }
        }
      }
      return Array.from(results);
    }
  };
  var spatialGrid_default = SpatialGrid;

  // js/game/state.js
  var THREE3 = globalThis.THREE;
  var GRID_SIZE = config_default.GRID_SIZE;
  var TANK_SPEED = config_default.TANK_SPEED;
  var JUMP_FORCE = config_default.JUMP_FORCE;
  var BOOST_MULTIPLIER = config_default.BOOST_MULTIPLIER;
  var GRAVITY = config_default.GRAVITY;
  var HOVER_HEIGHT = config_default.HOVER_HEIGHT;
  var HOVER_DAMPING = config_default.HOVER_DAMPING;
  var HOVER_STRENGTH = config_default.HOVER_STRENGTH;
  var TERRAIN_FORCE_MULTIPLIER = config_default.TERRAIN_FORCE_MULTIPLIER;
  var BASE_FIRE_RATE = config_default.FIRE_RATE;
  var PRIMARY_FIRE_RATE = config_default.PRIMARY_FIRE_RATE ?? BASE_FIRE_RATE * 2;
  var SECONDARY_FIRE_RATE = config_default.SECONDARY_FIRE_RATE ?? BASE_FIRE_RATE / 2;
  var PRIMARY_HITS_TO_KILL = config_default.PRIMARY_HITS_TO_KILL ?? 2;
  var SECONDARY_HITS_TO_KILL = config_default.SECONDARY_HITS_TO_KILL ?? 6;
  var ENEMY_BASE_HEALTH = config_default.ENEMY_HEALTH;
  var AUDIO_MASTER_VOLUME = config_default.AUDIO_MASTER_VOLUME ?? 0.65;
  var AUDIO_WEAPON_VOLUME = config_default.AUDIO_WEAPON_VOLUME ?? 0.85;
  var AUDIO_IMPACT_VOLUME = config_default.AUDIO_IMPACT_VOLUME ?? 0.9;
  var AUDIO_BOOST_VOLUME = config_default.AUDIO_BOOST_VOLUME ?? 0.6;
  var AUDIO_AMBIENT_VOLUME = config_default.AUDIO_AMBIENT_VOLUME ?? 0.35;
  var BOSS_HEALTH = config_default.BOSS_HEALTH ?? 800;
  var BOSS_FIRE_RATE = config_default.BOSS_FIRE_RATE ?? 1500;
  var BOSS_PROJECTILE_SPEED = config_default.BOSS_PROJECTILE_SPEED ?? 3.4;
  var BOSS_DAMAGE = config_default.BOSS_DAMAGE ?? 15;
  var POWERUP_COUNT = config_default.POWERUP_COUNT ?? 4;
  var POWERUP_HEAL_AMOUNT = config_default.POWERUP_HEAL_AMOUNT ?? 35;
  var BASE_PLAYER_HEALTH = config_default.PLAYER_HEALTH ?? 150;
  var BASE_ENEMY_PROJECTILE_DAMAGE = config_default.ENEMY_DAMAGE ?? 5;
  var heightmapResolution = config_default.HEIGHTMAP_RESOLUTION;
  var heightScale = config_default.HEIGHT_SCALE;
  var FIXED_DT = 1 / 60;
  var MAX_ACCUMULATED_TIME = 0.25;
  var CAMERA_SHAKE_DECAY = 0.88;
  var DIFFICULTY_PRESETS = {
    easy: {
      label: "Easy",
      playerHealthMultiplier: 1.25,
      enemyDamageMultiplier: 0.7
    },
    normal: {
      label: "Normal",
      playerHealthMultiplier: 1,
      enemyDamageMultiplier: 1
    },
    hard: {
      label: "Hard",
      playerHealthMultiplier: 0.85,
      enemyDamageMultiplier: 1.3
    }
  };
  var ENEMY_ARCHETYPE_TEMPLATES = {
    trooper: {
      label: "Line Trooper",
      weight: 1,
      bodyColor: 16735021,
      projectileColor: 16761419,
      fireRateRange: [2200, 3600],
      detectionRange: 280,
      projectileSpeed: 2.7,
      damageMultiplier: 1,
      healthMultiplier: 1
    },
    sniper: {
      label: "Skyline Sniper",
      weight: 0.25,
      bodyColor: 5219071,
      projectileColor: 10480127,
      fireRateRange: [4e3, 5600],
      detectionRange: 440,
      projectileSpeed: 4.4,
      damageMultiplier: 1.6,
      healthMultiplier: 0.85,
      preferredDistance: 210
    },
    dasher: {
      label: "Mirage Dasher",
      weight: 0.4,
      bodyColor: 16727937,
      projectileColor: 16750038,
      fireRateRange: [1800, 2600],
      detectionRange: 240,
      projectileSpeed: 2.4,
      damageMultiplier: 0.85,
      healthMultiplier: 1.1,
      dashInterval: 2600,
      dashStrength: 24
    },
    support: {
      label: "Aegis Support",
      weight: 0.3,
      bodyColor: 5504978,
      projectileColor: 8847342,
      fireRateRange: [2600, 3800],
      detectionRange: 300,
      projectileSpeed: 2.3,
      damageMultiplier: 0.75,
      healthMultiplier: 1.3,
      supportCooldown: 6e3,
      supportRadius: 140,
      shieldDuration: 4500,
      wanderSpeed: 0.25,
      wanderRadius: 28,
      wanderPause: 3200
    }
  };
  var state = {
    currentDifficulty: DIFFICULTY_PRESETS[config_default.DIFFICULTY_PRESET] ? config_default.DIFFICULTY_PRESET : "normal",
    moveForward: false,
    moveBackward: false,
    moveLeft: false,
    moveRight: false,
    jumping: false,
    boosting: false,
    primaryFiring: false,
    secondaryFiring: false,
    gameOver: false,
    velocity: new THREE3.Vector3(0, 0, 0),
    tankMesh: null,
    weaponRig: null,
    weaponRecoil: { offset: 0, target: 0 },
    cameraShakeOffset: new THREE3.Vector3(),
    cameraShakePower: 0,
    hudCanvas: null,
    hudCtx: null,
    hudScale: 1,
    damageFlash: 0,
    maxHealth: 0,
    playerHealth: 0,
    enemyProjectileDamage: 0,
    enemyArchetypes: {},
    godModeEnabled: false,
    shieldActive: false,
    shieldExpiresAt: 0,
    overdriveActive: false,
    overdriveExpiresAt: 0,
    cannonOverdriveActive: false,
    cannonOverdriveExpiresAt: 0,
    spreadShotActive: false,
    spreadShotExpiresAt: 0,
    lastPrimaryFireTime: 0,
    lastSecondaryFireTime: 0,
    buildings: [],
    projectiles: [],
    particles: [],
    enemyTanks: [],
    terrainMeshes: [],
    terrainGridTexture: null,
    buildingGrid: new spatialGrid_default(60),
    tempImpactPoint: new THREE3.Vector3(),
    volumetricColumns: [],
    emissiveMeshes: /* @__PURE__ */ new Set(),
    bassReactiveMeshes: /* @__PURE__ */ new Set(),
    powerups: [],
    powerupObjectives: [],
    powerupMessages: [],
    guidanceStrips: [],
    currentLaneInfo: null,
    boss: null,
    bossActive: false,
    bossArena: null,
    currentLevel: 1,
    levelPortal: null,
    portalActive: false,
    sunGroup: null,
    isTransitioning: false,
    transitionProgress: 0,
    transitionDuration: 3e3,
    transitionStartTime: 0,
    oldHeightmapData: [],
    newHeightmapData: [],
    terrainMeshToMorph: null,
    accumulator: 0,
    lastFrameTime: performance.now(),
    fpsFrames: [],
    lastFpsUpdate: Date.now(),
    debugMode: config_default.DEBUG_MODE,
    showFps: config_default.SHOW_FPS,
    soundManager: null,
    musicPlayer: null,
    targetRotationY: 0,
    targetRotationX: 0,
    heightmapData: Array.from({ length: heightmapResolution }, () => [])
  };
  function getDifficultySettings(preset = state.currentDifficulty) {
    return DIFFICULTY_PRESETS[preset] || DIFFICULTY_PRESETS.normal;
  }
  function calculateMaxHealth(preset = state.currentDifficulty) {
    return Math.max(
      1,
      Math.round(BASE_PLAYER_HEALTH * getDifficultySettings(preset).playerHealthMultiplier)
    );
  }
  function calculateEnemyProjectileDamage(preset = state.currentDifficulty) {
    return Math.max(
      1,
      Math.round(BASE_ENEMY_PROJECTILE_DAMAGE * getDifficultySettings(preset).enemyDamageMultiplier)
    );
  }
  function refreshEnemyArchetypes() {
    Object.entries(ENEMY_ARCHETYPE_TEMPLATES).forEach(([key, template]) => {
      state.enemyArchetypes[key] = {
        key,
        ...template,
        fireRateRange: template.fireRateRange.slice(),
        damage: Math.max(
          1,
          Math.round(state.enemyProjectileDamage * (template.damageMultiplier ?? 1))
        ),
        healthMultiplier: template.healthMultiplier ?? 1
      };
    });
  }
  function initializeDerivedState() {
    state.maxHealth = calculateMaxHealth();
    state.playerHealth = state.maxHealth;
    state.enemyProjectileDamage = calculateEnemyProjectileDamage();
    refreshEnemyArchetypes();
  }
  initializeDerivedState();

  // js/game/scene.js
  var THREE4 = globalThis.THREE;
  var renderer = new THREE4.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(1710638);
  renderer.shadowMap.enabled = true;
  document.body.appendChild(renderer.domElement);
  var camera = new THREE4.PerspectiveCamera(
    config_default.CAMERA_FOV,
    window.innerWidth / window.innerHeight,
    config_default.CAMERA_NEAR,
    config_default.CAMERA_FAR
  );
  var scene = new THREE4.Scene();
  scene.add(camera);
  scene.fog = new THREE4.FogExp2(1710638, config_default.FOG_DENSITY);
  var ambientLight = new THREE4.AmbientLight(2498624, 0.6);
  scene.add(ambientLight);
  var sunLight = new THREE4.DirectionalLight(16750950, 0.85);
  sunLight.position.set(50, 80, 20);
  sunLight.castShadow = true;
  scene.add(sunLight);
  var rimLightA = new THREE4.DirectionalLight(4501759, 0.35);
  rimLightA.position.set(-60, 40, -40);
  scene.add(rimLightA);
  var rimLightB = new THREE4.DirectionalLight(16724906, 0.3);
  rimLightB.position.set(60, 20, 40);
  scene.add(rimLightB);
  function spawnAtmosphereColumns() {
    const columnGeometry = new THREE4.CylinderGeometry(6, 12, 200, 16, 1, true);
    for (let i = 0; i < 6; i++) {
      const columnMaterial = new THREE4.MeshBasicMaterial({
        color: i % 2 ? 5623039 : 16737962,
        transparent: true,
        opacity: 0.12,
        depthWrite: false
      });
      const column = new THREE4.Mesh(columnGeometry, columnMaterial);
      column.position.set(
        (Math.random() - 0.5) * GRID_SIZE * 1.2,
        100,
        (Math.random() - 0.5) * GRID_SIZE * 1.2
      );
      column.material.opacity = 0.08 + Math.random() * 0.04;
      column.material.side = THREE4.DoubleSide;
      scene.add(column);
      state.volumetricColumns.push(column);
    }
  }
  function triggerCameraShake(intensity = 0.02) {
    state.cameraShakePower = Math.min(state.cameraShakePower + Math.max(0, intensity), 0.18);
  }
  function applyCameraShake() {
    if (state.cameraShakePower <= 0) return;
    state.cameraShakeOffset.set(
      (Math.random() - 0.5) * state.cameraShakePower,
      (Math.random() - 0.5) * state.cameraShakePower * 0.6,
      (Math.random() - 0.5) * state.cameraShakePower
    );
    camera.position.add(state.cameraShakeOffset);
    state.cameraShakePower *= CAMERA_SHAKE_DECAY;
    if (state.cameraShakePower < 5e-4) {
      state.cameraShakePower = 0;
    }
  }

  // js/game/terrain.js
  function getTerrainHeight(x, z) {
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

  // js/game/audio.js
  var Tone = globalThis.Tone;
  var SoundManager = class {
    constructor() {
      this.useTone = typeof Tone !== "undefined";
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
          console.warn("Web Audio API is unavailable.");
          return;
        }
        this.audioContext = new AudioCtx();
        this.masterGain = this.audioContext.createGain();
        this.masterGain.gain.value = AUDIO_MASTER_VOLUME;
        this.masterGain.connect(this.audioContext.destination);
        this.initialized = true;
        console.log("Initialized fallback Web Audio sounds.");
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
        pitchDecay: 2e-3,
        octaves: 5,
        oscillator: { type: "square" },
        envelope: { attack: 1e-3, decay: 0.25, sustain: 0, release: 0.05 }
      }).connect(this.playerWeaponPanner);
      this.secondarySynth = new Tone.Synth({
        oscillator: { type: "triangle" },
        envelope: { attack: 1e-3, decay: 0.12, sustain: 0, release: 0.08 }
      }).connect(this.playerWeaponPanner);
      this.secondaryPulseSynth = new Tone.MonoSynth({
        oscillator: { type: "square" },
        envelope: { attack: 1e-3, decay: 0.08, sustain: 0, release: 0.04 }
      }).connect(this.playerWeaponPanner);
      this.enemyShotSynth = new Tone.Synth({
        oscillator: { type: "fatsquare" },
        envelope: { attack: 1e-3, decay: 0.18, sustain: 0, release: 0.05 }
      }).connect(this.enemyWeaponPanner);
      this.playerShellNoise = new Tone.NoiseSynth({
        noise: { type: "pink" },
        envelope: { attack: 1e-3, decay: 0.12, sustain: 0, release: 0.04 }
      }).connect(this.playerWeaponPanner);
      this.enemyShellNoise = new Tone.NoiseSynth({
        noise: { type: "white" },
        envelope: { attack: 1e-3, decay: 0.18, sustain: 0, release: 0.04 }
      }).connect(this.enemyWeaponPanner);
      this.enemyArcSynth = new Tone.MonoSynth({
        oscillator: { type: "triangle" },
        envelope: { attack: 1e-3, decay: 0.18, sustain: 0, release: 0.04 }
      }).connect(this.enemyWeaponPanner);
      this.explosionNoise = new Tone.NoiseSynth({
        noise: { type: "brown" },
        envelope: { attack: 1e-3, decay: 0.5, sustain: 0, release: 0.3 }
      }).connect(this.impactPanner);
      this.explosionBoom = new Tone.MembraneSynth({
        pitchDecay: 0.04,
        octaves: 4,
        oscillator: { type: "triangle" },
        envelope: { attack: 1e-3, decay: 0.8, sustain: 0, release: 0.4 }
      }).connect(this.impactPanner);
      this.enemyExplosionMetal = new Tone.MetalSynth({
        resonance: 4e3,
        harmonicity: 3.2,
        modulationIndex: 25,
        envelope: { attack: 1e-3, decay: 0.5, release: 0.2 }
      }).connect(this.impactPanner);
      this.hitSynth = new Tone.MetalSynth({
        resonance: 3300,
        envelope: { attack: 1e-3, decay: 0.2, release: 0.1 }
      }).connect(this.impactPanner);
      this.jumpSynth = new Tone.Synth({
        oscillator: { type: "triangle" },
        envelope: { attack: 1e-3, decay: 0.1, sustain: 0, release: 0.05 }
      }).connect(this.channels.motion);
      this.boostSynth = new Tone.FMSynth({
        modulationIndex: 15,
        harmonicity: 0.5,
        oscillator: { type: "triangle" },
        envelope: { attack: 1e-3, decay: 0.4, sustain: 0, release: 0.2 },
        modulation: { type: "square" },
        modulationEnvelope: { attack: 1e-3, decay: 0.2, sustain: 0, release: 0.05 }
      }).connect(this.channels.motion);
      this.portalSynth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: "sawtooth" },
        envelope: { attack: 0.2, decay: 0.5, sustain: 0.1, release: 0.8 }
      }).connect(this.portalPanner);
      this.powerupSynth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: "triangle" },
        envelope: { attack: 0.01, decay: 0.25, sustain: 0.2, release: 0.4 }
      }).connect(this.channels.motion);
      this.movementFilter = new Tone.Filter({
        type: "lowpass",
        frequency: 400,
        Q: 2
      });
      this.movementGain = new Tone.Gain(0);
      this.movementSynth = new Tone.FMSynth({
        modulationIndex: 8,
        harmonicity: 1.5,
        oscillator: { type: "sawtooth" },
        envelope: { attack: 0.1, decay: 0.2, sustain: 1, release: 0.3 },
        modulation: { type: "square" },
        modulationEnvelope: { attack: 0.05, decay: 0.1, sustain: 0.8, release: 0.2 }
      }).chain(this.movementFilter, this.movementGain, this.channels.motion);
      this.movementSynth.triggerAttack("C2");
      this.initialized = true;
    }
    updateListener(camera2) {
      if (!this.initialized || !camera2 || !this.useTone) return;
      const position = camera2.position;
      const forward = new THREE.Vector3();
      camera2.getWorldDirection(forward);
      const up = camera2.up;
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
    playShot(type = "primary", position = null) {
      if (!this.initialized) return;
      const panner = type === "enemy" ? this.enemyWeaponPanner : this.playerWeaponPanner;
      if (position && panner.positionX) {
        panner.positionX.value = position.x;
        panner.positionY.value = position.y;
        panner.positionZ.value = position.z;
      }
      if (!this.useTone) return;
      const now = Tone.now();
      if (type === "primary") {
        this.primarySynth.triggerAttackRelease("G2", "16n", now);
        this.playerShellNoise.triggerAttackRelease("8n", now);
      } else if (type === "secondary") {
        this.secondarySynth.triggerAttackRelease("C4", "16n", now);
        this.secondaryPulseSynth.triggerAttackRelease("C3", "32n", now);
      } else {
        this.enemyShotSynth.triggerAttackRelease("A3", "16n", now);
        this.enemyShellNoise.triggerAttackRelease("16n", now);
      }
    }
    playExplosion(position = null, variant = "generic") {
      if (!this.initialized) return;
      if (position && this.impactPanner.positionX) {
        this.impactPanner.positionX.value = position.x;
        this.impactPanner.positionY.value = position.y;
        this.impactPanner.positionZ.value = position.z;
      }
      if (!this.useTone) return;
      const time = Tone.now();
      this.explosionNoise.triggerAttackRelease("8n", time);
      this.explosionBoom.triggerAttackRelease("G1", "8n", time + 0.02);
      if (variant === "enemy") {
        this.enemyExplosionMetal.triggerAttackRelease("16n", time + 0.05);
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
      this.hitSynth.triggerAttackRelease("32n", Tone.now());
    }
    playJump() {
      if (!this.initialized || !this.useTone) return;
      this.jumpSynth.triggerAttackRelease("A4", "16n", Tone.now());
    }
    playBoost() {
      if (!this.initialized || !this.useTone) return;
      this.boostSynth.triggerAttackRelease("F3", "8n", Tone.now());
    }
    playPortalChord(mode = "spawn", position = null) {
      if (!this.initialized) return;
      if (position && this.portalPanner.positionX) {
        this.portalPanner.positionX.value = position.x;
        this.portalPanner.positionY.value = position.y;
        this.portalPanner.positionZ.value = position.z;
      }
      if (!this.useTone) return;
      const chords = {
        spawn: ["C4", "G4", "D5"],
        activate: ["C5", "G4", "E4"],
        enter: ["C4", "Ab4", "Bb4"]
      };
      const notes = chords[mode] || chords.spawn;
      notes.forEach((note, index) => {
        const time = Tone.now() + index * 0.18;
        this.portalSynth.triggerAttackRelease(note, "8n", time);
      });
    }
    playPowerupCue(type = "generic") {
      if (!this.initialized || !this.useTone || !this.powerupSynth) return;
      const cues = {
        shield: ["E4", "B4"],
        overdrive: ["G4", "D5"],
        cannon_overdrive: ["A3", "E4"],
        spread: ["A4", "E5"],
        heal: ["C5"],
        generic: ["F4", "C5"]
      };
      const notes = cues[type] || cues.generic;
      const time = Tone.now();
      if (Array.isArray(notes)) {
        this.powerupSynth.triggerAttackRelease(notes, "8n", time);
      } else {
        this.powerupSynth.triggerAttackRelease([notes], "8n", time);
      }
    }
    playLevelShift() {
      if (!this.initialized || !this.useTone) return;
      const now = Tone.now();
      this.portalSynth.triggerAttackRelease(["C3", "E4", "G4", "B4"], "1n", now);
    }
    updateMovementSound(velocityMagnitude, maxVelocity = 2, inputActive = true) {
      if (!this.initialized || !this.useTone || !this.movementSynth) return;
      const normalizedVelocity = Math.min(Math.max(velocityMagnitude / maxVelocity, 0), 1);
      if (!inputActive) {
        this.movementGain.gain.rampTo(0, 0.08);
        this.movementSynth.frequency.rampTo(65.41, 0.08);
        this.movementFilter.frequency.rampTo(400, 0.08);
        this.movementSynth.modulationIndex.rampTo(8, 0.08);
        return;
      }
      if (normalizedVelocity > 0.01) {
        const targetVolume = 0.1 + normalizedVelocity * 0.25;
        this.movementGain.gain.rampTo(targetVolume, 0.05);
        const basePitch = 65.41;
        const maxPitch = 261.63;
        const targetPitch = basePitch + normalizedVelocity * (maxPitch - basePitch);
        this.movementSynth.frequency.rampTo(targetPitch, 0.08);
        const filterFreq = 400 + normalizedVelocity * 1600;
        this.movementFilter.frequency.rampTo(filterFreq, 0.05);
        const modIndex = 8 + normalizedVelocity * 12;
        this.movementSynth.modulationIndex.rampTo(modIndex, 0.05);
      } else {
        this.movementGain.gain.rampTo(0.08, 0.1);
        this.movementSynth.frequency.rampTo(90, 0.1);
        this.movementFilter.frequency.rampTo(600, 0.1);
        this.movementSynth.modulationIndex.rampTo(10, 0.1);
      }
    }
  };
  var MusicPlayer = class {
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
        console.warn("AudioContext unavailable; music player disabled.");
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
      return fallback.filter((track) => track && typeof track.file === "string");
    }
    stopActiveSources() {
      if (this.source) {
        try {
          this.source.stop();
        } catch (error) {
          console.warn("MusicPlayer: Buffer source stop failed.", error);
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
        this.mediaElement.src = "";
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
      this.mediaElement.preload = "auto";
      this.mediaElementSource = this.audioContext.createMediaElementSource(this.mediaElement);
      this.mediaElementSource.connect(this.analyser);
      await this.mediaElement.play();
    }
    async loadRandomTrack() {
      try {
        if (!this.initialized) await this.init();
        if (!this.audioContext) {
          console.error("MusicPlayer: AudioContext not available");
          return;
        }
        if (this.audioContext.state === "suspended") {
          console.log("MusicPlayer: Resuming suspended AudioContext...");
          await this.audioContext.resume();
        }
        const fallbackPlaylist = this.getFallbackPlaylist();
        const isFileProtocol = window.location.protocol === "file:";
        let playlist = null;
        if (isFileProtocol && fallbackPlaylist.length) {
          console.log("MusicPlayer: Using embedded playlist (file mode).");
          playlist = fallbackPlaylist;
        } else {
          try {
            console.log("MusicPlayer: Loading playlist...");
            const response = await fetch("./tracks/playlist.json");
            playlist = await response.json();
          } catch (error) {
            console.warn("MusicPlayer: Playlist fetch failed, using embedded list if available.", error);
            playlist = fallbackPlaylist;
          }
        }
        this.tracks = Array.isArray(playlist) ? playlist : [];
        console.log("MusicPlayer: Found", this.tracks.length, "tracks");
        if (!this.tracks.length) {
          console.warn("MusicPlayer: No tracks in playlist");
          return;
        }
        const pick = this.tracks[Math.floor(Math.random() * this.tracks.length)];
        console.log("MusicPlayer: Loading", pick.file);
        const trackPath = `./tracks/${pick.file}`;
        if (isFileProtocol) {
          await this.loadMediaElementTrack(trackPath, pick);
          console.log("MusicPlayer: Track loaded via media element.");
          return;
        }
        try {
          this.stopActiveSources();
          const audioResponse = await fetch(trackPath);
          const arrayBuffer = await audioResponse.arrayBuffer();
          this.buffer = await this.audioContext.decodeAudioData(arrayBuffer);
          this.useMediaElement = false;
          this.currentTrack = pick;
          console.log("MusicPlayer: Track loaded, playing...");
          this.play();
        } catch (error) {
          console.warn("MusicPlayer: Track fetch failed, falling back to media element.", error);
          await this.loadMediaElementTrack(trackPath, pick);
        }
      } catch (error) {
        console.error("MusicPlayer: Failed to load track:", error);
      }
    }
    play() {
      if (!this.initialized) return;
      if (this.useMediaElement) {
        if (this.mediaElement) {
          const promise = this.mediaElement.play();
          if (promise && typeof promise.catch === "function") {
            promise.catch(() => {
            });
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
  };
  function ensureSoundManager() {
    if (!state.soundManager) {
      state.soundManager = new SoundManager();
    }
    return state.soundManager;
  }
  async function initAudio() {
    const manager = ensureSoundManager();
    await manager.init();
    return manager;
  }
  function setupAudioUnlockHandlers() {
    const requestAudioInit = async () => {
      if (!state.soundManager || !state.soundManager.initialized) {
        await initAudio();
      }
      if (!state.musicPlayer || !state.musicPlayer.initialized) {
        console.log("User interaction detected - initializing music...");
        try {
          await ensureMusicPlayerInitialized(true);
        } catch (error) {
          console.error("Failed to initialize music on user interaction:", error);
        }
      }
      window.removeEventListener("pointerdown", requestAudioInit);
      window.removeEventListener("touchstart", requestAudioInit);
      window.removeEventListener("keydown", requestAudioInit);
    };
    window.addEventListener("pointerdown", requestAudioInit, { once: true });
    window.addEventListener("touchstart", requestAudioInit, { once: true });
    window.addEventListener("keydown", requestAudioInit, { once: true });
  }
  function getMusicPlayer() {
    if (!state.musicPlayer) {
      state.musicPlayer = new MusicPlayer();
    }
    return state.musicPlayer;
  }
  function playShootSound(type = "primary", position = null) {
    if (!state.soundManager) return;
    state.soundManager.playShot(type, position);
  }
  function playEnemyShootSound(position = null) {
    playShootSound("enemy", position);
  }
  function playExplosionSound(position = null, variant = "generic") {
    if (!state.soundManager) return;
    state.soundManager.playExplosion(position, variant);
  }
  function playHitSound(position = null) {
    if (!state.soundManager) return;
    state.soundManager.playHit(position);
  }
  function playJumpSound() {
    if (!state.soundManager) return;
    state.soundManager.playJump();
  }
  function playBoostSound() {
    if (!state.soundManager) return;
    state.soundManager.playBoost();
  }
  function playPortalSound(mode = "spawn", position = null) {
    if (!state.soundManager) return;
    state.soundManager.playPortalChord(mode, position);
  }
  function playPowerupPickup(type = "generic") {
    if (!state.soundManager) return;
    state.soundManager.playPowerupCue(type);
  }
  function playLevelShiftSound() {
    if (!state.soundManager) return;
    state.soundManager.playLevelShift();
  }
  function updateAudioListener(camera2) {
    if (state.soundManager) {
      state.soundManager.updateListener(camera2);
    }
  }
  function analyzeMusicBass() {
    if (state.musicPlayer && state.musicPlayer.initialized) {
      state.musicPlayer.analyzeBass();
    }
  }
  async function ensureMusicPlayerInitialized(autoLoad = false) {
    const player = getMusicPlayer();
    await player.init();
    if (autoLoad) {
      await player.loadRandomTrack();
    }
    return player;
  }
  function stopMusic() {
    if (state.musicPlayer) {
      state.musicPlayer.stop();
    }
  }
  function setMusicVolume(volume) {
    if (state.musicPlayer) {
      state.musicPlayer.setVolume(volume);
    }
  }
  function getMusicDebugInfo() {
    if (!state.musicPlayer) {
      return null;
    }
    return {
      initialized: state.musicPlayer.initialized,
      currentTrack: state.musicPlayer.currentTrack,
      bassEnergy: state.musicPlayer.bassEnergy,
      isKick: state.musicPlayer.kickDetected,
      volume: state.musicPlayer.gainNode ? state.musicPlayer.gainNode.gain.value : 0,
      audioContextState: state.musicPlayer.audioContext ? state.musicPlayer.audioContext.state : "unknown"
    };
  }

  // js/game/hud.js
  function updateHealthUI() {
    const healthValueEl = document.getElementById("healthValue");
    const healthMaxEl = document.getElementById("healthMaxValue");
    if (healthValueEl) {
      healthValueEl.textContent = Math.max(0, Math.round(state.playerHealth));
    }
    if (healthMaxEl) {
      healthMaxEl.textContent = state.maxHealth;
    }
  }
  function initHUDCanvas() {
    state.hudCanvas = document.getElementById("hudCanvas");
    if (!state.hudCanvas) return;
    state.hudCtx = state.hudCanvas.getContext("2d");
    resizeHudCanvas();
  }
  function resizeHudCanvas() {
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
  function updateDebugInfo() {
    if (!state.debugMode) return;
    if (state.tankMesh) {
      document.getElementById("debugPos").textContent = `${state.tankMesh.position.x.toFixed(1)}, ${state.tankMesh.position.y.toFixed(1)}, ${state.tankMesh.position.z.toFixed(1)}`;
      document.getElementById("debugVel").textContent = `${state.velocity.x.toFixed(3)}, ${state.velocity.y.toFixed(3)}, ${state.velocity.z.toFixed(3)}`;
      const terrainHeight = getTerrainHeight(state.tankMesh.position.x, state.tankMesh.position.z);
      document.getElementById("debugTerrain").textContent = terrainHeight.toFixed(2);
    }
    const aliveEnemies = state.enemyTanks.filter((t) => !t.destroyed).length;
    document.getElementById("debugEnemies").textContent = `${aliveEnemies}/${state.enemyTanks.length}`;
    document.getElementById("debugProjectiles").textContent = state.projectiles.length;
    document.getElementById("debugParticles").textContent = state.particles.length;
    document.getElementById("debugLevel").textContent = state.currentLevel;
    document.getElementById("debugPortal").textContent = state.portalActive ? "Yes" : "No";
  }
  function updateFPS() {
    if (!state.showFps) return;
    const now = Date.now();
    const delta = now - state.lastFpsUpdate;
    if (delta > 0) {
      const fps = 1e3 / delta;
      state.fpsFrames.push(fps);
      if (state.fpsFrames.length > 60) {
        state.fpsFrames.shift();
      }
      const avgFps = state.fpsFrames.reduce((a, b) => a + b, 0) / state.fpsFrames.length;
      document.getElementById("fpsValue").textContent = Math.round(avgFps);
    }
    state.lastFpsUpdate = now;
  }
  function toggleDebugMode() {
    state.debugMode = !state.debugMode;
    const panel = document.getElementById("debugPanel");
    if (state.debugMode) {
      panel.classList.add("active");
    } else {
      panel.classList.remove("active");
    }
    console.log(`Debug mode: ${state.debugMode ? "ON" : "OFF"}`);
  }
  function toggleFPS() {
    state.showFps = !state.showFps;
    const fpsCounter = document.getElementById("fpsCounter");
    if (state.showFps) {
      fpsCounter.classList.add("active");
    } else {
      fpsCounter.classList.remove("active");
    }
    console.log(`FPS counter: ${state.showFps ? "ON" : "OFF"}`);
  }
  function drawHUD() {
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
    state.hudCtx.strokeStyle = "#ff66cc";
    state.hudCtx.lineWidth = 2;
    state.hudCtx.globalAlpha = 0.9;
    state.hudCtx.strokeRect(barX, barY, barWidth, barHeight);
    state.hudCtx.fillStyle = "#221133";
    state.hudCtx.fillRect(barX, barY, barWidth, barHeight);
    state.hudCtx.fillStyle = "#ff2e88";
    state.hudCtx.fillRect(barX + barInset, barY + barInset, (barWidth - barInset * 2) * healthPct, barHeight - barInset * 2);
    state.hudCtx.fillStyle = "#ffffff";
    state.hudCtx.font = '12px "Orbitron", sans-serif';
    state.hudCtx.fillText(`HP ${Math.round(state.playerHealth)}/${state.maxHealth}`, barX + 8, barY + barHeight / 2 + 4);
    const crossX = width / 2;
    const crossY = height / 2;
    state.hudCtx.strokeStyle = "#ff66cc";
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
    const slideDelay = 1e3;
    const slideDuration = 600;
    const targetBaseX = width - 160;
    const targetBaseY = height - 100;
    const slotHeight = 32;
    state.powerupMessages = state.powerupMessages.filter((msg) => !msg.expiresAt || now < msg.expiresAt);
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
        anchorY += Math.sin(elapsed / slideDelay * Math.PI) * 6;
      }
      const boxWidth = 220;
      const boxHeight = 28;
      const boxX = anchorX - boxWidth / 2;
      const boxY = anchorY - boxHeight / 2;
      state.hudCtx.save();
      state.hudCtx.globalAlpha = 0.9;
      state.hudCtx.fillStyle = "rgba(8, 6, 18, 0.85)";
      state.hudCtx.strokeStyle = msg.color || "#ffffff";
      state.hudCtx.lineWidth = 2;
      state.hudCtx.fillRect(boxX, boxY, boxWidth, boxHeight);
      state.hudCtx.strokeRect(boxX, boxY, boxWidth, boxHeight);
      state.hudCtx.fillStyle = msg.color || "#ffffff";
      state.hudCtx.font = '12px "Orbitron", sans-serif';
      state.hudCtx.textAlign = "center";
      state.hudCtx.textBaseline = "middle";
      state.hudCtx.fillText(msg.label, anchorX, anchorY);
      state.hudCtx.restore();
    });
    if (state.damageFlash > 0) {
      state.hudCtx.fillStyle = `rgba(255,0,100,${state.damageFlash * 0.4})`;
      state.hudCtx.fillRect(0, 0, width, height);
    }
    state.hudCtx.restore();
  }

  // js/game/effects.js
  var THREE5 = globalThis.THREE;
  function createDespawnEffect(position, color = 16711935) {
    const particleCount = 30;
    for (let i = 0; i < particleCount; i++) {
      const particleGeometry = new THREE5.SphereGeometry(0.3, 4, 4);
      const particleMaterial = new THREE5.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1
      });
      const particle = new THREE5.Mesh(particleGeometry, particleMaterial);
      particle.position.copy(position);
      const angle = i / particleCount * Math.PI * 2;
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
  function createSpawnEffect(position, color = 65535) {
    const particleCount = 20;
    for (let i = 0; i < particleCount; i++) {
      const particleGeometry = new THREE5.SphereGeometry(0.2, 4, 4);
      const particleMaterial = new THREE5.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1
      });
      const particle = new THREE5.Mesh(particleGeometry, particleMaterial);
      particle.position.copy(position);
      particle.position.y += Math.random() * 10;
      const angle = i / particleCount * Math.PI * 2;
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
  function createMuzzleFlash(position) {
    const flashGeometry = new THREE5.SphereGeometry(0.1, 8, 8);
    const flashMaterial = new THREE5.MeshBasicMaterial({
      color: 16776960,
      transparent: true,
      opacity: 0.9
    });
    const flashObject = new THREE5.Object3D();
    flashObject.position.set(0.4, -0.3, -1.1);
    camera.add(flashObject);
    const flash = new THREE5.Mesh(flashGeometry, flashMaterial);
    flash.position.set(0, 0, 0);
    flashObject.add(flash);
    setTimeout(() => {
      flashObject.remove(flash);
      camera.remove(flashObject);
      flashGeometry.dispose();
      flashMaterial.dispose();
    }, 70);
  }
  function createEnemyMuzzleFlash(position, color = 16737792) {
    const flashGeometry = new THREE5.SphereGeometry(0.6, 8, 8);
    const flashMaterial = new THREE5.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9
    });
    const flash = new THREE5.Mesh(flashGeometry, flashMaterial);
    flash.position.copy(position);
    flash.position.y += 2.4;
    scene.add(flash);
    setTimeout(() => {
      scene.remove(flash);
      flashGeometry.dispose();
      flashMaterial.dispose();
    }, 100);
  }
  function createImpactEffect(position) {
    const sparkCount = 6;
    for (let i = 0; i < sparkCount; i++) {
      const sparkGeometry = new THREE5.SphereGeometry(0.05, 4, 4);
      const sparkMaterial = new THREE5.MeshBasicMaterial({ color: 16755200 });
      const spark = new THREE5.Mesh(sparkGeometry, sparkMaterial);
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
        gravity: 3e-3,
        age: 0,
        maxAge: 20 + Math.floor(Math.random() * 10)
      };
      scene.add(spark);
      state.particles.push(spark);
    }
  }
  function createExplosionEffect(position) {
    const sparkCount = 15;
    for (let i = 0; i < sparkCount; i++) {
      const sparkGeometry = new THREE5.SphereGeometry(0.08, 4, 4);
      const sparkMaterial = new THREE5.MeshBasicMaterial({ color: 16755200 });
      const spark = new THREE5.Mesh(sparkGeometry, sparkMaterial);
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
        gravity: 3e-3,
        age: 0,
        maxAge: 30 + Math.floor(Math.random() * 20)
      };
      scene.add(spark);
      state.particles.push(spark);
    }
    const flashGeometry = new THREE5.SphereGeometry(2, 8, 8);
    const flashMaterial = new THREE5.MeshBasicMaterial({
      color: 16776960,
      transparent: true,
      opacity: 0.8
    });
    const flash = new THREE5.Mesh(flashGeometry, flashMaterial);
    flash.position.copy(position);
    scene.add(flash);
    setTimeout(() => {
      scene.remove(flash);
      flashGeometry.dispose();
      flashMaterial.dispose();
    }, 150);
  }
  function createTankDestructionEffect(position) {
    createExplosionEffect(position);
    const debrisCount = 8;
    for (let i = 0; i < debrisCount; i++) {
      const debrisGeometry = new THREE5.BoxGeometry(
        0.3 + Math.random() * 0.5,
        0.3 + Math.random() * 0.5,
        0.3 + Math.random() * 0.5
      );
      const debrisMaterial = new THREE5.MeshBasicMaterial({ color: 4473924 });
      const debris = new THREE5.Mesh(debrisGeometry, debrisMaterial);
      debris.position.copy(position);
      debris.position.y += 1;
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.15 + Math.random() * 0.1;
      debris.userData = {
        velocityX: Math.cos(angle) * speed,
        velocityY: 0.1 + Math.random() * 0.15,
        velocityZ: Math.sin(angle) * speed,
        gravity: 5e-3,
        age: 0,
        maxAge: 60 + Math.floor(Math.random() * 30),
        rotationX: (Math.random() - 0.5) * 0.2,
        rotationY: (Math.random() - 0.5) * 0.2,
        rotationZ: (Math.random() - 0.5) * 0.2
      };
      scene.add(debris);
      state.particles.push(debris);
    }
    const smokeGeometry = new THREE5.SphereGeometry(4, 8, 8);
    const smokeMaterial = new THREE5.MeshBasicMaterial({
      color: 3355443,
      transparent: true,
      opacity: 0.6
    });
    const smoke = new THREE5.Mesh(smokeGeometry, smokeMaterial);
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

  // js/game/powerups.js
  var THREE6 = globalThis.THREE;
  var POWERUP_TYPES = ["heal", "shield", "overdrive", "cannon_overdrive", "spread"];
  var POWERUP_COLORS = {
    heal: 5635993,
    shield: 6737151,
    overdrive: 16755251,
    cannon_overdrive: 16729156,
    spread: 16737996
  };
  var POWERUP_LABELS = {
    heal: "NANITE INFUSION +35",
    shield: "PHASE SHIELD",
    overdrive: "OVERDRIVE ONLINE",
    cannon_overdrive: "CANNON OVERDRIVE",
    spread: "SPREAD SHOT ONLINE"
  };
  function upsertPowerupMessage(type, expiresAt, options = {}) {
    const now = Date.now();
    const label = options.label || POWERUP_LABELS[type] || type.toUpperCase();
    const color = options.color || `#${(POWERUP_COLORS[type] || 16777215).toString(16).padStart(6, "0")}`;
    const existing = state.powerupMessages.find((msg) => msg.type === type);
    if (existing) {
      existing.acquiredAt = now;
      existing.expiresAt = expiresAt;
      existing.label = label;
      existing.color = color;
    } else {
      state.powerupMessages.push({
        id: `${type}-${now}`,
        type,
        label,
        color,
        acquiredAt: now,
        expiresAt
      });
    }
  }
  function removePowerupMessage(type) {
    state.powerupMessages = state.powerupMessages.filter((msg) => msg.type !== type);
  }
  function clearPowerups() {
    state.powerups.forEach((powerup) => {
      if (powerup.mesh) {
        scene.remove(powerup.mesh);
        if (powerup.mesh.geometry) powerup.mesh.geometry.dispose();
        if (powerup.mesh.material) powerup.mesh.material.dispose();
      }
    });
    state.powerups.length = 0;
    state.powerupObjectives.forEach((objective) => {
      if (objective.mesh) {
        scene.remove(objective.mesh);
        if (objective.mesh.geometry) objective.mesh.geometry.dispose();
        if (objective.mesh.material) objective.mesh.material.dispose();
      }
    });
    state.powerupObjectives.length = 0;
  }
  function spawnPowerups() {
    clearPowerups();
    for (let i = 0; i < POWERUP_COUNT; i++) {
      const type = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
      const position = getRandomPowerupPosition();
      const powerup = createPowerupMesh(type, position);
      state.powerups.push(powerup);
      scene.add(powerup.mesh);
    }
  }
  function getRandomPowerupPosition() {
    if (state.currentLaneInfo) {
      const laneDir = state.currentLaneInfo.direction.clone().normalize();
      const lanePerp = new THREE6.Vector3(-laneDir.z, 0, laneDir.x);
      const offset = (Math.random() - 0.5) * state.currentLaneInfo.width * 0.6;
      const forward = (Math.random() - 0.5) * GRID_SIZE * 0.4;
      const position2 = state.currentLaneInfo.origin.clone().add(laneDir.clone().multiplyScalar(forward)).add(lanePerp.multiplyScalar(offset));
      const terrainY = getTerrainHeight(position2.x, position2.z);
      position2.y = terrainY + 5;
      return position2;
    }
    const position = new THREE6.Vector3(
      (Math.random() - 0.5) * GRID_SIZE * 1.2,
      0,
      (Math.random() - 0.5) * GRID_SIZE * 1.2
    );
    position.y = getTerrainHeight(position.x, position.z) + 5;
    return position;
  }
  function createPowerupMesh(type, position) {
    const geometry = new THREE6.CylinderGeometry(1.5, 1.5, 5, 12, 1, true);
    const tint = POWERUP_COLORS[type] || 16777215;
    const material = new THREE6.MeshStandardMaterial({
      color: tint,
      emissive: tint,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.85,
      side: THREE6.DoubleSide
    });
    const mesh = new THREE6.Mesh(geometry, material);
    mesh.position.copy(position);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    const haloGeometry = new THREE6.RingGeometry(0.5, 2.2, 32);
    const haloMaterial = new THREE6.MeshBasicMaterial({
      color: tint,
      transparent: true,
      opacity: 0.35,
      side: THREE6.DoubleSide
    });
    const halo = new THREE6.Mesh(haloGeometry, haloMaterial);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = -2.5;
    mesh.add(halo);
    return {
      type,
      value: POWERUP_HEAL_AMOUNT,
      mesh,
      halo
    };
  }
  function updatePowerups() {
    state.powerups.forEach((powerup) => {
      if (!powerup.mesh) return;
      powerup.mesh.rotation.y += 0.01;
      powerup.mesh.position.y += Math.sin(Date.now() * 2e-3 + powerup.mesh.position.x) * 5e-3;
      if (powerup.halo) {
        powerup.halo.material.opacity = 0.2 + (Math.sin(Date.now() * 3e-3 + powerup.mesh.position.x) + 1) * 0.2;
      }
    });
  }
  function checkPowerupCollisions() {
    if (!state.tankMesh) return;
    const playerPos = state.tankMesh.position;
    for (let i = state.powerups.length - 1; i >= 0; i--) {
      const powerup = state.powerups[i];
      if (!powerup.mesh) continue;
      const distance = powerup.mesh.position.distanceTo(playerPos);
      if (distance < 6) {
        collectPowerup(powerup);
        scene.remove(powerup.mesh);
        if (powerup.mesh.geometry) powerup.mesh.geometry.dispose();
        if (powerup.mesh.material) powerup.mesh.material.dispose();
        state.powerups.splice(i, 1);
      }
    }
  }
  function collectPowerup(powerup) {
    const now = Date.now();
    switch (powerup.type) {
      case "shield":
        state.shieldActive = true;
        state.shieldExpiresAt = now + 8e3;
        createSpawnEffect(state.tankMesh.position.clone(), 6737151);
        upsertPowerupMessage("shield", state.shieldExpiresAt);
        break;
      case "overdrive":
        state.overdriveActive = true;
        state.overdriveExpiresAt = now + 7e3;
        createSpawnEffect(state.tankMesh.position.clone(), 16755251);
        upsertPowerupMessage("overdrive", state.overdriveExpiresAt);
        break;
      case "cannon_overdrive":
        state.cannonOverdriveActive = true;
        state.cannonOverdriveExpiresAt = now + 1e4;
        createSpawnEffect(state.tankMesh.position.clone(), 16729156);
        upsertPowerupMessage("cannon_overdrive", state.cannonOverdriveExpiresAt);
        break;
      case "spread":
        state.spreadShotActive = true;
        state.spreadShotExpiresAt = now + 9e3;
        createSpawnEffect(state.tankMesh.position.clone(), 16737996);
        upsertPowerupMessage("spread", state.spreadShotExpiresAt);
        break;
      case "heal":
      default:
        state.playerHealth = Math.min(state.maxHealth, state.playerHealth + powerup.value);
        updateHealthUI();
        createSpawnEffect(state.tankMesh.position.clone(), 5635993);
        upsertPowerupMessage("heal", now + 1500);
        break;
    }
    playPowerupPickup(powerup.type);
  }
  function updatePowerupObjectives() {
    state.powerupObjectives.forEach((objective) => {
      if (!objective.mesh) return;
      objective.mesh.rotation.y += 0.01;
    });
  }
  function updateTimedPowerups() {
    const now = Date.now();
    if (state.shieldActive && now >= state.shieldExpiresAt) {
      state.shieldActive = false;
      console.log("Shield expired.");
      removePowerupMessage("shield");
    }
    if (state.overdriveActive && now >= state.overdriveExpiresAt) {
      state.overdriveActive = false;
      console.log("Overdrive faded.");
      removePowerupMessage("overdrive");
    }
    if (state.cannonOverdriveActive && now >= state.cannonOverdriveExpiresAt) {
      state.cannonOverdriveActive = false;
      console.log("Cannon overdrive offline.");
      removePowerupMessage("cannon_overdrive");
    }
    if (state.spreadShotActive && now >= state.spreadShotExpiresAt) {
      state.spreadShotActive = false;
      console.log("Spread shot offline.");
      removePowerupMessage("spread");
    }
    state.damageFlash = Math.max(0, state.damageFlash - 0.04);
  }

  // js/game/ground/terrainCollision.js
  var THREE7 = globalThis.THREE;
  var raycaster = new THREE7.Raycaster();
  var downVector = new THREE7.Vector3(0, -1, 0);
  var upVector = new THREE7.Vector3(0, 1, 0);

  // js/game/enemies.js
  var THREE8 = globalThis.THREE;
  function createEnemyTanks() {
    console.log("Creating enemy tanks...");
    const enemyCount = config_default.ENEMY_COUNT;
    const enemyPositions = [];
    for (let i = 0; i < enemyCount; i++) {
      let validPosition = false;
      let attempts = 0;
      let x, z;
      while (!validPosition && attempts < 60) {
        x = (Math.random() - 0.5) * GRID_SIZE * 1.6;
        z = (Math.random() - 0.5) * GRID_SIZE * 1.6;
        const distFromPlayer = Math.sqrt(x * x + z * z);
        if (distFromPlayer < 100) {
          attempts++;
          continue;
        }
        validPosition = enemyPositions.every((pos) => {
          const dx = x - pos[0];
          const dz = z - pos[1];
          return Math.sqrt(dx * dx + dz * dz) >= 80;
        });
        attempts++;
      }
      if (validPosition) {
        enemyPositions.push([x, z]);
      }
    }
    state.enemyTanks.length = 0;
    enemyPositions.forEach(([x, z]) => spawnEnemyAtPosition(x, z));
    console.log(`Created ${state.enemyTanks.length} enemy tanks`);
  }
  function chooseEnemyArchetype(x, z) {
    const edgeDistance = Math.max(0, Math.abs(x) - GRID_SIZE * 0.6, Math.abs(z) - GRID_SIZE * 0.6);
    const edgeBias = Math.min(0.4, edgeDistance / (GRID_SIZE * 0.4));
    const coverage = state.enemyTanks.length / (config_default.ENEMY_COUNT || 1);
    const weights = {
      trooper: state.enemyArchetypes.trooper.weight,
      sniper: state.enemyArchetypes.sniper.weight + edgeBias,
      dasher: state.enemyArchetypes.dasher.weight + coverage * 0.15,
      support: state.enemyArchetypes.support.weight + coverage * 0.2
    };
    const totalWeight = Object.values(weights).reduce((sum, w) => sum + w, 0);
    let roll = Math.random() * totalWeight;
    for (const [key, weight] of Object.entries(weights)) {
      if (roll < weight) {
        return state.enemyArchetypes[key];
      }
      roll -= weight;
    }
    return state.enemyArchetypes.trooper;
  }
  function spawnEnemyAtPosition(x, z, archetypeKey = null, options = {}) {
    const archetype = archetypeKey ? state.enemyArchetypes[archetypeKey] || state.enemyArchetypes.trooper : chooseEnemyArchetype(x, z);
    const terrainHeight = getTerrainHeight(x, z);
    const enemyTankGroup = new THREE8.Group();
    const bodyGeometry = new THREE8.BoxGeometry(8, 2.8, 12);
    const bodyMaterial = new THREE8.MeshStandardMaterial({
      color: archetype.bodyColor || 16737792,
      emissive: new THREE8.Color(archetype.bodyColor || 16724736).multiplyScalar(0.6),
      emissiveIntensity: 0.45,
      metalness: 0.75,
      roughness: 0.25
    });
    const bodyMesh = new THREE8.Mesh(bodyGeometry, bodyMaterial);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    enemyTankGroup.add(bodyMesh);
    const turretGeometry = new THREE8.CylinderGeometry(2.8, 3.2, 2, 8);
    const turretMaterial = new THREE8.MeshStandardMaterial({
      color: bodyMaterial.color,
      emissive: bodyMaterial.emissive,
      emissiveIntensity: 0.5
    });
    const turretMesh = new THREE8.Mesh(turretGeometry, turretMaterial);
    turretMesh.position.y = 2.4;
    turretMesh.castShadow = true;
    enemyTankGroup.add(turretMesh);
    const cannonGeometry = new THREE8.CylinderGeometry(0.35, 0.35, 6.2, 8);
    const cannonMaterial = new THREE8.MeshStandardMaterial({
      color: 16119285,
      emissive: new THREE8.Color(archetype.projectileColor),
      emissiveIntensity: 0.4
    });
    const cannonMesh = new THREE8.Mesh(cannonGeometry, cannonMaterial);
    cannonMesh.position.set(0, 2.4, 4.8);
    cannonMesh.rotation.x = Math.PI / 2;
    cannonMesh.castShadow = true;
    enemyTankGroup.add(cannonMesh);
    enemyTankGroup.position.set(x, terrainHeight + HOVER_HEIGHT * 4, z);
    enemyTankGroup.rotation.y = Math.random() * Math.PI * 2;
    scene.add(enemyTankGroup);
    const glowGeometry = new THREE8.SphereGeometry(12, 10, 10);
    const glowMaterial = new THREE8.MeshBasicMaterial({
      color: archetype.projectileColor,
      transparent: true,
      opacity: 0.08,
      depthWrite: false
    });
    const glow = new THREE8.Mesh(glowGeometry, glowMaterial);
    glow.position.set(0, 2, 0);
    enemyTankGroup.add(glow);
    const baseHealth = Math.max(
      1,
      Math.round((options.healthOverride ?? ENEMY_BASE_HEALTH) * (archetype.healthMultiplier ?? 1))
    );
    const enemy = {
      mesh: enemyTankGroup,
      turret: turretMesh,
      cannon: cannonMesh,
      glow,
      x,
      y: terrainHeight + HOVER_HEIGHT * 4,
      z,
      health: baseHealth,
      maxHealth: baseHealth,
      destroyed: false,
      id: state.enemyTanks.length,
      lastFireTime: Date.now() + Math.random() * 3e3,
      fireRate: THREE8.MathUtils.randInt(archetype.fireRateRange[0], archetype.fireRateRange[1]),
      initialRotation: enemyTankGroup.rotation.y,
      archetype: archetype.key,
      detectionRange: archetype.detectionRange,
      projectileSpeed: archetype.projectileSpeed,
      projectileColor: archetype.projectileColor,
      damage: archetype.damage,
      nextDashTime: Date.now() + (archetype.dashInterval || 0),
      supportReadyAt: Date.now() + (archetype.supportCooldown || 0),
      tempShieldUntil: 0,
      shieldFX: null,
      isSummoned: options.summoned || false,
      sniperStrafeDir: archetype.key === "sniper" ? Math.random() < 0.5 ? 1 : -1 : null,
      sniperOrbitPhase: archetype.key === "sniper" ? Math.random() * Math.PI * 2 : 0,
      nextStrafeFlip: archetype.key === "sniper" ? Date.now() + 2e3 + Math.random() * 3e3 : 0,
      supportWanderTarget: archetype.key === "support" ? null : void 0,
      nextSupportWander: archetype.key === "support" ? Date.now() + 1500 + Math.random() * 2500 : 0
    };
    state.enemyTanks.push(enemy);
    return enemy;
  }
  function applyEnemyShield(enemy, duration = 3e3) {
    enemy.tempShieldUntil = Date.now() + duration;
    if (!enemy.shieldFX) {
      const geometry = new THREE8.SphereGeometry(9, 12, 12);
      const material = new THREE8.MeshBasicMaterial({
        color: 8969727,
        transparent: true,
        opacity: 0.25,
        depthWrite: false
      });
      enemy.shieldFX = new THREE8.Mesh(geometry, material);
      enemy.mesh.add(enemy.shieldFX);
    }
    enemy.shieldFX.visible = true;
  }
  function clearEnemyShield(enemy) {
    if (enemy.shieldFX) {
      enemy.mesh.remove(enemy.shieldFX);
      if (enemy.shieldFX.geometry) enemy.shieldFX.geometry.dispose();
      if (enemy.shieldFX.material) enemy.shieldFX.material.dispose();
      enemy.shieldFX = null;
    }
  }
  function updateEnemyTanks() {
    if (state.gameOver || state.isTransitioning) return;
    const currentTime = Date.now();
    state.enemyTanks.forEach((enemy) => {
      if (enemy.destroyed || !enemy.mesh) return;
      const dx = state.tankMesh.position.x - enemy.mesh.position.x;
      const dz = state.tankMesh.position.z - enemy.mesh.position.z;
      const distanceToPlayer = Math.sqrt(dx * dx + dz * dz);
      const detectionRange = enemy.detectionRange || 300;
      if (enemy.archetype === "support") {
        handleSupportBehavior(enemy, currentTime);
        handleSupportWander(enemy, currentTime);
      }
      if (enemy.archetype === "dasher") {
        handleDasherBehavior(enemy, currentTime, dx, dz);
      }
      if (enemy.archetype === "sniper") {
        handleSniperBehavior(enemy, currentTime, distanceToPlayer, dx, dz);
      }
      if (distanceToPlayer < detectionRange) {
        const angleToPlayer = Math.atan2(dx, dz);
        const enemyFacing = enemy.mesh.rotation.y;
        let angleDiff = angleToPlayer - enemyFacing;
        while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
        while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;
        const inFieldOfView = Math.abs(angleDiff) < Math.PI / 2;
        if (inFieldOfView) {
          const rotationSpeed = enemy.archetype === "sniper" ? 0.02 : 0.03;
          enemy.mesh.rotation.y += angleDiff * rotationSpeed;
          enemy.turret.rotation.y = 0;
          const facingAccuracy = Math.abs(angleDiff) < Math.PI / 12;
          if (facingAccuracy && currentTime - enemy.lastFireTime > enemy.fireRate) {
            const direction = new THREE8.Vector3(
              state.tankMesh.position.x - enemy.mesh.position.x,
              state.tankMesh.position.y - enemy.mesh.position.y + 1,
              state.tankMesh.position.z - enemy.mesh.position.z
            ).normalize();
            fireEnemyProjectile(enemy, direction, currentTime);
          }
        } else {
          enemy.mesh.rotation.y += 0.01;
        }
      } else {
        enemy.mesh.rotation.y += 5e-3;
      }
      keepEnemyWithinArena(enemy, currentTime);
      positionEnemyOnTerrain(enemy);
      if (enemy.tempShieldUntil && enemy.tempShieldUntil < currentTime) {
        clearEnemyShield(enemy);
        enemy.tempShieldUntil = 0;
      }
    });
  }
  function positionEnemyOnTerrain(enemy) {
    if (!enemy.mesh) return;
    const terrainHeight = getTerrainHeight(enemy.mesh.position.x, enemy.mesh.position.z);
    enemy.mesh.position.y = terrainHeight + HOVER_HEIGHT * 4;
    enemy.x = enemy.mesh.position.x;
    enemy.y = enemy.mesh.position.y;
    enemy.z = enemy.mesh.position.z;
  }
  function handleSupportBehavior(enemy, currentTime) {
    const archetype = state.enemyArchetypes[enemy.archetype] || state.enemyArchetypes.support;
    if (!archetype) return;
    if (currentTime < enemy.supportReadyAt) return;
    enemy.supportReadyAt = currentTime + (archetype.supportCooldown || 6e3);
    const allies = state.enemyTanks.filter((target) => !target.destroyed && target !== enemy).filter((target) => target.mesh.position.distanceTo(enemy.mesh.position) < (archetype.supportRadius || 120)).slice(0, 3);
    allies.forEach((ally) => applyEnemyShield(ally, archetype.shieldDuration || 4e3));
    const pulseGeometry = new THREE8.RingGeometry(5, archetype.supportRadius || 120, 32);
    const pulseMaterial = new THREE8.MeshBasicMaterial({
      color: 5636078,
      transparent: true,
      opacity: 0.25,
      side: THREE8.DoubleSide
    });
    const pulse = new THREE8.Mesh(pulseGeometry, pulseMaterial);
    pulse.rotation.x = -Math.PI / 2;
    pulse.position.copy(enemy.mesh.position);
    scene.add(pulse);
    setTimeout(() => {
      scene.remove(pulse);
      pulseGeometry.dispose();
      pulseMaterial.dispose();
    }, 500);
  }
  function handleSupportWander(enemy, currentTime) {
    if (enemy.archetype !== "support" || !enemy.mesh) return;
    const archetype = state.enemyArchetypes.support;
    if (!archetype) return;
    if (!enemy.supportWanderTarget || currentTime >= enemy.nextSupportWander) {
      const radius = archetype.wanderRadius || 25;
      const angle = Math.random() * Math.PI * 2;
      const targetX = enemy.mesh.position.x + Math.cos(angle) * radius;
      const targetZ = enemy.mesh.position.z + Math.sin(angle) * radius;
      enemy.supportWanderTarget = new THREE8.Vector3(targetX, enemy.mesh.position.y, targetZ);
      enemy.nextSupportWander = currentTime + (archetype.wanderPause || 3e3);
    }
    const target = enemy.supportWanderTarget;
    if (!target) return;
    const direction = new THREE8.Vector3(
      target.x - enemy.mesh.position.x,
      0,
      target.z - enemy.mesh.position.z
    );
    const distance = direction.length();
    if (distance < 1.25) {
      enemy.supportWanderTarget = null;
      enemy.nextSupportWander = currentTime + 1e3 + Math.random() * 2e3;
      return;
    }
    direction.normalize().multiplyScalar(archetype.wanderSpeed || 0.25);
    enemy.mesh.position.add(direction);
  }
  function handleDasherBehavior(enemy, currentTime, dx, dz) {
    const archetype = state.enemyArchetypes[enemy.archetype] || state.enemyArchetypes.dasher;
    if (!archetype) return;
    if (currentTime < enemy.nextDashTime) return;
    enemy.nextDashTime = currentTime + (archetype.dashInterval || 4e3);
    const direction = new THREE8.Vector3(dx, 0, dz).normalize();
    direction.multiplyScalar(archetype.dashStrength || 25);
    enemy.mesh.position.x += direction.x;
    enemy.mesh.position.z += direction.z;
  }
  function handleSniperBehavior(enemy, currentTime, distanceToPlayer, dx, dz) {
    const archetype = state.enemyArchetypes[enemy.archetype] || state.enemyArchetypes.sniper;
    if (!archetype || !enemy.mesh) return;
    if (typeof enemy.sniperStrafeDir !== "number" || enemy.sniperStrafeDir === 0) {
      enemy.sniperStrafeDir = Math.random() < 0.5 ? 1 : -1;
    }
    if (!enemy.nextStrafeFlip) {
      enemy.nextStrafeFlip = currentTime + 2500 + Math.random() * 3e3;
    } else if (currentTime >= enemy.nextStrafeFlip) {
      const keepDirection = Math.random() > 0.85;
      enemy.sniperStrafeDir = keepDirection ? enemy.sniperStrafeDir : enemy.sniperStrafeDir * -1;
      enemy.nextStrafeFlip = currentTime + 2200 + Math.random() * 3500;
    }
    if (typeof enemy.sniperOrbitPhase !== "number") {
      enemy.sniperOrbitPhase = Math.random() * Math.PI * 2;
    }
    enemy.sniperOrbitPhase += 0.01;
    const toPlayer = new THREE8.Vector3(dx, 0, dz);
    const distance = Math.max(1, distanceToPlayer);
    const radialDir = toPlayer.clone().normalize();
    const tangentDir = new THREE8.Vector3(-radialDir.z, 0, radialDir.x).normalize().multiplyScalar(enemy.sniperStrafeDir);
    const desired = archetype.preferredDistance || 260;
    const slack = Math.max(28, desired * 0.15);
    const delta = distance - desired;
    const radialMove = radialDir.clone();
    if (Math.abs(delta) > slack) {
      radialMove.multiplyScalar(delta > 0 ? 1.6 : -2.1);
    } else {
      radialMove.multiplyScalar(delta / slack * 0.6);
    }
    const retreatCap = 0.9;
    const advanceCap = 2.3;
    const radialMagnitude = radialMove.length();
    if (delta > 0 && radialMagnitude > retreatCap) {
      radialMove.setLength(retreatCap);
    } else if (delta <= 0 && radialMagnitude > advanceCap) {
      radialMove.setLength(advanceCap);
    }
    const orbitSpeed = 0.95 + Math.sin(enemy.sniperOrbitPhase) * 0.25;
    const pacing = 0.9 + Math.cos(currentTime * 1e-3 + enemy.id) * 0.12;
    tangentDir.multiplyScalar(orbitSpeed * pacing);
    const jitter = (Math.random() - 0.5) * 0.18;
    tangentDir.multiplyScalar(1 + jitter);
    enemy.mesh.position.x += tangentDir.x + radialMove.x;
    enemy.mesh.position.z += tangentDir.z + radialMove.z;
  }
  function keepEnemyWithinArena(enemy, currentTime = Date.now()) {
    if (!enemy.mesh) return;
    const limit = GRID_SIZE - 25;
    const pos = enemy.mesh.position;
    let bounced = false;
    if (pos.x > limit) {
      pos.x = limit;
      bounced = true;
    }
    if (pos.x < -limit) {
      pos.x = -limit;
      bounced = true;
    }
    if (pos.z > limit) {
      pos.z = limit;
      bounced = true;
    }
    if (pos.z < -limit) {
      pos.z = -limit;
      bounced = true;
    }
    if (bounced && enemy.archetype === "sniper" && typeof enemy.sniperStrafeDir === "number") {
      enemy.sniperStrafeDir *= -1;
      enemy.nextStrafeFlip = currentTime + 1200 + Math.random() * 1800;
    }
  }
  function destroyEnemyTank(enemy, options = {}) {
    if (!enemy || enemy.destroyed) return false;
    const { playSound = true } = options;
    enemy.destroyed = true;
    const impactPosition = enemy.mesh && enemy.mesh.position ? enemy.mesh.position.clone() : new THREE8.Vector3();
    createTankDestructionEffect(impactPosition.clone());
    if (playSound) {
      playExplosionSound(impactPosition, "enemy");
    }
    if (enemy.mesh) {
      scene.remove(enemy.mesh);
    }
    clearEnemyShield(enemy);
    if (enemy.glow) {
      if (enemy.glow.parent) enemy.glow.parent.remove(enemy.glow);
      if (enemy.glow.geometry) enemy.glow.geometry.dispose();
      if (enemy.glow.material) enemy.glow.material.dispose();
      enemy.glow = null;
    }
    console.log(`Enemy tank ${enemy.id ?? "?"} destroyed!`);
    return true;
  }
  function bossSummonMinions(count = 2) {
    if (!state.bossArena) return;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = state.bossArena.radius * 0.6;
      const x = state.bossArena.center.x + Math.cos(angle) * radius;
      const z = state.bossArena.center.z + Math.sin(angle) * radius;
      spawnEnemyAtPosition(x, z, null, { summoned: true });
    }
  }

  // js/game/projectiles.js
  var THREE9 = globalThis.THREE;
  var bossDamageHandler = null;
  var playerDeathHandler = null;
  var enemyDestroyedHandler = null;
  function registerProjectileHandlers({ onBossDamage, onPlayerDeath, onEnemyDestroyed } = {}) {
    if (typeof onBossDamage === "function") {
      bossDamageHandler = onBossDamage;
    }
    if (typeof onPlayerDeath === "function") {
      playerDeathHandler = onPlayerDeath;
    }
    if (typeof onEnemyDestroyed === "function") {
      enemyDestroyedHandler = onEnemyDestroyed;
    }
  }
  function attemptWeaponFire(weaponType = "primary") {
    const currentTime = Date.now();
    const baseInterval = weaponType === "primary" ? PRIMARY_FIRE_RATE : SECONDARY_FIRE_RATE;
    const fireInterval = weaponType === "primary" && state.cannonOverdriveActive ? baseInterval * 0.5 : baseInterval;
    const lastFire = weaponType === "primary" ? state.lastPrimaryFireTime : state.lastSecondaryFireTime;
    if (currentTime - lastFire < fireInterval) return;
    firePlayerProjectile(weaponType);
    if (weaponType === "primary") {
      state.lastPrimaryFireTime = currentTime;
    } else {
      state.lastSecondaryFireTime = currentTime;
    }
  }
  function firePlayerProjectile(weaponType) {
    const baseDirection = new THREE9.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const spawnDirections = [baseDirection.clone()];
    if (weaponType === "secondary" && state.spreadShotActive) {
      const yawAxis = new THREE9.Vector3(0, 1, 0);
      const offset = 0.12;
      spawnDirections.push(baseDirection.clone().applyAxisAngle(yawAxis, offset));
      spawnDirections.push(baseDirection.clone().applyAxisAngle(yawAxis, -offset));
    }
    const isPrimary = weaponType === "primary";
    const projectileRadius = isPrimary ? 0.06 : 0.045;
    const projectileLength = isPrimary ? 1.2 : 0.9;
    const projectileColor = isPrimary ? 13421772 : 6737151;
    const projectileGeometry = new THREE9.CylinderGeometry(
      projectileRadius,
      projectileRadius,
      projectileLength,
      6
    );
    const projectileMaterial = new THREE9.MeshBasicMaterial({
      color: projectileColor
    });
    const muzzleAnchor = new THREE9.Vector3(0.4, -0.3, -1.1);
    const muzzleWorld = muzzleAnchor.clone().applyMatrix4(camera.matrixWorld);
    createMuzzleFlash(muzzleWorld.clone());
    playShootSound(weaponType, muzzleWorld);
    spawnDirections.forEach((direction, index) => {
      const projectile = new THREE9.Mesh(
        projectileGeometry.clone(),
        projectileMaterial.clone()
      );
      projectile.quaternion.setFromUnitVectors(new THREE9.Vector3(0, 1, 0), direction);
      const spawnPosition = camera.position.clone();
      spawnPosition.x += 0.4;
      spawnPosition.y -= 0.3;
      const lateral = new THREE9.Vector3().crossVectors(direction, new THREE9.Vector3(0, 1, 0)).normalize();
      const lateralOffset = (index - (spawnDirections.length - 1) / 2) * 0.15;
      if (isFinite(lateralOffset)) {
        spawnPosition.add(lateral.multiplyScalar(lateralOffset));
      }
      spawnPosition.add(direction.clone().multiplyScalar(1));
      projectile.position.copy(spawnPosition);
      projectile.direction = direction.clone().normalize();
      projectile.speed = config_default.PROJECTILE_SPEED * (state.overdriveActive ? 1.1 : 1);
      projectile.created = Date.now();
      projectile.lifetime = 8e3;
      projectile.weaponType = weaponType;
      projectile.hitsToKill = isPrimary ? PRIMARY_HITS_TO_KILL : SECONDARY_HITS_TO_KILL;
      const glowGeometry = new THREE9.SphereGeometry(projectileRadius * 1.6, 8, 8);
      const glowMaterial = new THREE9.MeshBasicMaterial({
        color: projectileColor,
        transparent: true,
        opacity: 0.6,
        depthWrite: false
      });
      const glow = new THREE9.Mesh(glowGeometry, glowMaterial);
      glow.position.y = projectileLength * 0.25;
      projectile.add(glow);
      projectile.userData.glow = glow;
      const trailGeometry = new THREE9.ConeGeometry(projectileRadius * 0.9, 2, 8, 1, true);
      const trailMaterial = new THREE9.MeshBasicMaterial({
        color: projectileColor,
        transparent: true,
        opacity: 0.35,
        depthWrite: false
      });
      const trail = new THREE9.Mesh(trailGeometry, trailMaterial);
      trail.rotation.x = Math.PI;
      trail.position.y = -projectileLength * 0.4;
      projectile.add(trail);
      projectile.userData.trail = trail;
      scene.add(projectile);
      state.projectiles.push(projectile);
    });
    projectileGeometry.dispose();
    projectileMaterial.dispose();
    const recoilBoost = weaponType === "secondary" ? 0.08 : 0.06;
    const spreadBonus = state.spreadShotActive && weaponType === "secondary" ? 1.4 : 1;
    state.weaponRecoil.target = Math.min(state.weaponRecoil.target + recoilBoost * spreadBonus, 0.4);
    const shakeAmount = weaponType === "primary" ? 0.035 : 0.02;
    const shakeBonus = state.spreadShotActive && weaponType === "secondary" ? 1.25 : 1;
    triggerCameraShake(shakeAmount * shakeBonus);
  }
  function fireEnemyProjectile(enemy, direction, currentTime) {
    if (!enemy || !enemy.mesh) return;
    const projectileGeometry = new THREE9.CylinderGeometry(0.2, 0.2, 4, 6);
    const projectileMaterial = new THREE9.MeshBasicMaterial({
      color: enemy.projectileColor || 16737792,
      transparent: true,
      opacity: 0.9
    });
    const projectile = new THREE9.Mesh(projectileGeometry, projectileMaterial);
    projectile.quaternion.setFromUnitVectors(new THREE9.Vector3(0, 1, 0), direction);
    projectile.position.copy(enemy.mesh.position);
    projectile.position.y += 2.4;
    const cannonOffset = new THREE9.Vector3(0, 0, 8);
    cannonOffset.applyQuaternion(enemy.mesh.quaternion);
    projectile.position.add(cannonOffset);
    projectile.direction = direction.clone();
    projectile.speed = enemy.projectileSpeed || 2.5;
    projectile.created = currentTime;
    projectile.lifetime = 6e3;
    projectile.isEnemyProjectile = true;
    projectile.damageAmount = enemy.damage || state.enemyProjectileDamage;
    const glowGeometry = new THREE9.SphereGeometry(0.45, 8, 8);
    const glowMaterial = new THREE9.MeshBasicMaterial({
      color: enemy.projectileColor || 16737792,
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    });
    const glow = new THREE9.Mesh(glowGeometry, glowMaterial);
    glow.position.y = 2;
    projectile.add(glow);
    projectile.userData.glow = glow;
    const trailGeometry = new THREE9.ConeGeometry(0.35, 1.8, 6, 1, true);
    const trailMaterial = new THREE9.MeshBasicMaterial({
      color: enemy.projectileColor || 16737792,
      transparent: true,
      opacity: 0.3,
      depthWrite: false
    });
    const trail = new THREE9.Mesh(trailGeometry, trailMaterial);
    trail.rotation.x = Math.PI;
    trail.position.y = -2;
    projectile.add(trail);
    projectile.userData.trail = trail;
    scene.add(projectile);
    state.projectiles.push(projectile);
    enemy.lastFireTime = currentTime;
    createEnemyMuzzleFlash(enemy.mesh.position, enemy.projectileColor || 16737792);
    playEnemyShootSound(enemy.mesh.position.clone());
  }
  function fireBossProjectile(direction) {
    if (!state.boss || !state.boss.mesh) return;
    const projectileGeometry = new THREE9.SphereGeometry(0.9, 16, 16);
    const projectileMaterial = new THREE9.MeshStandardMaterial({
      color: 16755200,
      emissive: 16737792
    });
    const projectile = new THREE9.Mesh(projectileGeometry, projectileMaterial);
    projectile.position.copy(state.boss.mesh.position);
    projectile.position.y += 2;
    projectile.direction = direction.clone();
    projectile.speed = BOSS_PROJECTILE_SPEED;
    projectile.created = Date.now();
    projectile.lifetime = 8e3;
    projectile.isEnemyProjectile = true;
    projectile.damageAmount = BOSS_DAMAGE;
    scene.add(projectile);
    state.projectiles.push(projectile);
  }
  function clearProjectiles() {
    state.projectiles.forEach((projectile) => {
      scene.remove(projectile);
      if (projectile.geometry) projectile.geometry.dispose();
      if (projectile.material) projectile.material.dispose();
      disposeProjectileVisuals(projectile);
    });
    state.projectiles.length = 0;
  }
  function updateProjectiles() {
    const now = Date.now();
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const projectile = state.projectiles[i];
      const previousPosition = projectile.position.clone();
      const moveAmount = projectile.direction.clone().multiplyScalar(projectile.speed);
      projectile.position.add(moveAmount);
      const travelDistance = moveAmount.length();
      if (now - projectile.created > projectile.lifetime) {
        removeProjectileAtIndex(i);
        continue;
      }
      if (projectile.isEnemyProjectile) {
        if (handlePlayerCollision(projectile, i)) {
          continue;
        }
      } else {
        if (handleEnemyCollision(projectile, i, now)) {
          continue;
        }
        if (handleBossCollision(projectile, i)) {
          continue;
        }
      }
      if (i >= state.projectiles.length) continue;
      const buildingHit = checkBuildingIntersection(projectile, previousPosition, travelDistance);
      if (buildingHit) {
        removeProjectileAtIndex(i);
        continue;
      }
      if (i >= state.projectiles.length) continue;
      const terrainHeight = getTerrainHeight(projectile.position.x, projectile.position.z);
      if (projectile.position.y <= terrainHeight) {
        createImpactEffect(projectile.position.clone());
        removeProjectileAtIndex(i);
        continue;
      }
    }
  }
  function handlePlayerCollision(projectile, index) {
    const distanceToPlayer = projectile.position.distanceTo(state.tankMesh.position);
    if (distanceToPlayer >= 8) return false;
    const incomingDamage = typeof projectile.damageAmount === "number" ? projectile.damageAmount : state.enemyProjectileDamage;
    const now = Date.now();
    const shieldBlocking = state.shieldActive && now < state.shieldExpiresAt;
    if (shieldBlocking) {
      console.log("Shield absorbed incoming damage.");
      createSpawnEffect(state.tankMesh.position.clone(), 6750156);
    } else if (!state.godModeEnabled) {
      state.playerHealth -= incomingDamage;
      console.log(`Player hit! Health: ${state.playerHealth}`);
      playHitSound(projectile.position.clone());
      updateHealthUI();
      state.damageFlash = 1;
      const healthElement = document.getElementById("healthValue");
      if (healthElement) {
        healthElement.style.color = "#ff0000";
        setTimeout(() => {
          healthElement.style.color = "#ff0066";
        }, 200);
      }
      if (state.playerHealth <= 0) {
        state.playerHealth = 0;
        updateHealthUI();
        if (typeof playerDeathHandler === "function") {
          playerDeathHandler();
        }
      }
    } else {
      console.log("God mode active -- damage ignored.");
    }
    createExplosionEffect(projectile.position.clone());
    removeProjectileAtIndex(index);
    return true;
  }
  function handleEnemyCollision(projectile, index, now) {
    for (let j = state.enemyTanks.length - 1; j >= 0; j--) {
      const enemy = state.enemyTanks[j];
      if (enemy.destroyed) continue;
      const distance = projectile.position.distanceTo(enemy.mesh.position);
      if (distance >= 10) continue;
      createExplosionEffect(projectile.position.clone());
      playHitSound(enemy.mesh.position.clone());
      const hitsToKill = projectile.hitsToKill || PRIMARY_HITS_TO_KILL;
      const enemyMaxHealth = enemy.maxHealth || ENEMY_BASE_HEALTH;
      const shielded = enemy.tempShieldUntil && enemy.tempShieldUntil > now;
      const damage = enemyMaxHealth / hitsToKill * (shielded ? 0.45 : 1);
      enemy.health = Math.max(enemy.health - damage, 0);
      console.log(`Enemy tank ${enemy.id ?? "?"} hit! Health: ${enemy.health.toFixed(2)}`);
      if (shielded && enemy.shieldFX) {
        enemy.shieldFX.material.opacity = 0.35;
      }
      if (enemy.health <= 0) {
        const destroyed = destroyEnemyTank(enemy);
        if (destroyed && typeof enemyDestroyedHandler === "function") {
          enemyDestroyedHandler();
        }
      } else {
        const tankBody = enemy.mesh.children[0];
        const originalColor = tankBody.material.color.clone();
        tankBody.material.color.setHex(16711680);
        setTimeout(() => {
          tankBody.material.color.copy(originalColor);
        }, 200);
      }
      removeProjectileAtIndex(index);
      return true;
    }
    return false;
  }
  function handleBossCollision(projectile, index) {
    if (!state.bossActive || !state.boss || state.boss.destroyed || !state.boss.mesh) {
      return false;
    }
    const distanceToBoss = projectile.position.distanceTo(state.boss.mesh.position);
    if (distanceToBoss >= 12) return false;
    const hitsToKill = projectile.hitsToKill || PRIMARY_HITS_TO_KILL;
    const bossDamage = state.boss.maxHealth / (hitsToKill * 3);
    if (typeof bossDamageHandler === "function") {
      bossDamageHandler(bossDamage);
    }
    createExplosionEffect(projectile.position.clone());
    playHitSound(state.boss.mesh.position.clone());
    removeProjectileAtIndex(index);
    return true;
  }
  function checkBuildingIntersection(projectile, previousPosition, travelDistance) {
    const buildingCandidates = state.buildingGrid.queryCircle(
      projectile.position.x,
      projectile.position.z,
      12 + travelDistance
    );
    for (const building of buildingCandidates) {
      if (!building || !building.bounds) continue;
      const hitRatio = segmentIntersectionRatio(previousPosition, projectile.position, building.bounds);
      if (hitRatio === null) continue;
      const impactPoint = state.tempImpactPoint.copy(previousPosition).lerp(
        projectile.position,
        Math.min(1, Math.max(0, hitRatio))
      );
      createImpactEffect(impactPoint);
      return true;
    }
    return false;
  }
  function removeProjectileAtIndex(index) {
    const projectile = state.projectiles[index];
    if (!projectile) return;
    scene.remove(projectile);
    if (projectile.geometry) projectile.geometry.dispose();
    if (projectile.material) projectile.material.dispose();
    disposeProjectileVisuals(projectile);
    state.projectiles.splice(index, 1);
  }
  function segmentIntersectionRatio(start, end, bounds) {
    const dir = end.clone().sub(start);
    const invDir = new THREE9.Vector3(
      dir.x !== 0 ? 1 / dir.x : Infinity,
      dir.y !== 0 ? 1 / dir.y : Infinity,
      dir.z !== 0 ? 1 / dir.z : Infinity
    );
    let tMin = 0;
    let tMax = 1;
    const axisCheck = (startVal, inv, min, max) => {
      if (inv === Infinity || inv === -Infinity) {
        return startVal >= min && startVal <= max;
      }
      const t1 = (min - startVal) * inv;
      const t2 = (max - startVal) * inv;
      const tNear = Math.min(t1, t2);
      const tFar = Math.max(t1, t2);
      tMin = Math.max(tMin, tNear);
      tMax = Math.min(tMax, tFar);
      return tMin <= tMax;
    };
    if (!axisCheck(start.x, invDir.x, bounds.minX, bounds.maxX)) return null;
    if (!axisCheck(start.y, invDir.y, bounds.minY, bounds.maxY)) return null;
    if (!axisCheck(start.z, invDir.z, bounds.minZ, bounds.maxZ)) return null;
    if (tMax < 0 || tMin > 1) return null;
    return Math.max(tMin, 0);
  }
  function disposeProjectileVisuals(projectile) {
    if (!projectile.userData) return;
    if (projectile.userData.glow) {
      if (projectile.userData.glow.parent) {
        projectile.userData.glow.parent.remove(projectile.userData.glow);
      }
      if (projectile.userData.glow.geometry) projectile.userData.glow.geometry.dispose();
      if (projectile.userData.glow.material) projectile.userData.glow.material.dispose();
      projectile.userData.glow = null;
    }
    if (projectile.userData.trail) {
      if (projectile.userData.trail.parent) {
        projectile.userData.trail.parent.remove(projectile.userData.trail);
      }
      if (projectile.userData.trail.geometry) projectile.userData.trail.geometry.dispose();
      if (projectile.userData.trail.material) projectile.userData.trail.material.dispose();
      projectile.userData.trail = null;
    }
  }

  // js/game/player.js
  var THREE10 = globalThis.THREE;
  var mouseSensitivity = config_default.MOUSE_SENSITIVITY;
  var controlsAttached = false;
  var restartGameHandler = null;
  function lockPointer() {
    const element = renderer?.domElement;
    if (!element) return;
    const requestPointerLock = element.requestPointerLock || element.mozRequestPointerLock || element.webkitRequestPointerLock;
    if (requestPointerLock) {
      requestPointerLock.call(element);
    }
  }
  function onMouseMove(event) {
    const element = renderer?.domElement;
    if (!element || !(document.pointerLockElement === element || document.mozPointerLockElement === element || document.webkitPointerLockElement === element)) {
      return;
    }
    const mouseX = event.movementX || event.mozMovementX || event.webkitMovementX || 0;
    const mouseY = event.movementY || event.mozMovementY || event.webkitMovementY || 0;
    state.targetRotationY -= mouseX * mouseSensitivity;
    state.targetRotationX -= mouseY * mouseSensitivity;
    state.targetRotationX = Math.max(-Math.PI / 2.5, Math.min(Math.PI / 2.5, state.targetRotationX));
  }
  function onKeyDown(event) {
    if (state.gameOver) {
      if (typeof restartGameHandler === "function") {
        restartGameHandler();
      }
      return;
    }
    switch (event.code) {
      case "F3":
        event.preventDefault();
        toggleDebugMode();
        return;
      case "F4":
        event.preventDefault();
        toggleFPS();
        return;
    }
    if (state.isTransitioning) return;
    switch (event.code) {
      case "KeyW":
        state.moveForward = true;
        break;
      case "KeyS":
        state.moveBackward = true;
        break;
      case "KeyA":
        state.moveLeft = true;
        break;
      case "KeyD":
        state.moveRight = true;
        break;
      case "Space":
        if (!state.jumping) {
          state.jumping = true;
          state.velocity.y = JUMP_FORCE;
          playJumpSound();
        }
        break;
      case "ShiftLeft":
      case "ShiftRight":
        if (!state.boosting) {
          state.boosting = true;
          playBoostSound();
          if (state.soundManager) state.soundManager.setBoostState(true);
        }
        break;
    }
  }
  function onKeyUp(event) {
    if (state.gameOver) return;
    switch (event.code) {
      case "KeyW":
        state.moveForward = false;
        break;
      case "KeyS":
        state.moveBackward = false;
        break;
      case "KeyA":
        state.moveLeft = false;
        break;
      case "KeyD":
        state.moveRight = false;
        break;
      case "ShiftLeft":
      case "ShiftRight":
        state.boosting = false;
        if (state.soundManager) state.soundManager.setBoostState(false);
        break;
    }
  }
  function onMouseDown(event) {
    if (state.gameOver) return;
    if (event.button === 0) {
      state.primaryFiring = true;
      attemptWeaponFire("primary");
    } else if (event.button === 2) {
      state.secondaryFiring = true;
      attemptWeaponFire("secondary");
    }
  }
  function onMouseUp(event) {
    if (state.gameOver) return;
    if (event.button === 0) {
      state.primaryFiring = false;
    } else if (event.button === 2) {
      state.secondaryFiring = false;
    }
  }
  function preventContextMenu(event) {
    event.preventDefault();
  }
  function initPlayerControls(options = {}) {
    if (options.restartGame) {
      restartGameHandler = options.restartGame;
    }
    if (controlsAttached) return;
    document.addEventListener("click", lockPointer);
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp);
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("mouseup", onMouseUp);
    document.addEventListener("contextmenu", preventContextMenu);
    controlsAttached = true;
  }
  function checkBuildingCollisions() {
    const tankRadius = 6;
    const nearby = state.buildingGrid.queryCircle(
      state.tankMesh.position.x,
      state.tankMesh.position.z,
      tankRadius + 12
    );
    for (const building of nearby) {
      if (!building || state.tankMesh.position.y > building.topY) continue;
      const halfWidth = building.width / 2;
      const halfDepth = building.depth / 2;
      const closestX = Math.max(
        building.x - halfWidth,
        Math.min(state.tankMesh.position.x, building.x + halfWidth)
      );
      const closestZ = Math.max(
        building.z - halfDepth,
        Math.min(state.tankMesh.position.z, building.z + halfDepth)
      );
      const distanceX = state.tankMesh.position.x - closestX;
      const distanceZ = state.tankMesh.position.z - closestZ;
      const distance = Math.sqrt(distanceX * distanceX + distanceZ * distanceZ);
      if (distance < tankRadius && distance > 0) {
        const overlap = tankRadius - distance;
        const pushX = distanceX / distance;
        const pushZ = distanceZ / distance;
        state.tankMesh.position.x += pushX * overlap;
        state.tankMesh.position.z += pushZ * overlap;
        state.velocity.x *= -0.5;
        state.velocity.z *= -0.5;
      }
    }
  }
  function updatePlayerPhysics(dt = FIXED_DT) {
    if (state.gameOver || state.isTransitioning) return;
    const nominalStep = FIXED_DT;
    const timeScale = dt / nominalStep;
    state.tankMesh.rotation.y = state.targetRotationY;
    let currentSpeed = TANK_SPEED;
    let effectiveBoost = BOOST_MULTIPLIER;
    if (state.overdriveActive) {
      currentSpeed *= 1.25;
      effectiveBoost *= 1.15;
    }
    if (state.boosting) {
      currentSpeed *= effectiveBoost;
    }
    const tankDirection = new THREE10.Vector3(0, 0, -1).applyQuaternion(state.tankMesh.quaternion);
    const tankRight = new THREE10.Vector3(1, 0, 0).applyQuaternion(state.tankMesh.quaternion);
    if (state.moveForward) {
      state.velocity.x += tankDirection.x * currentSpeed * timeScale;
      state.velocity.z += tankDirection.z * currentSpeed * timeScale;
    }
    if (state.moveBackward) {
      state.velocity.x -= tankDirection.x * currentSpeed * timeScale;
      state.velocity.z -= tankDirection.z * currentSpeed * timeScale;
    }
    if (state.moveLeft) {
      state.velocity.x -= tankRight.x * currentSpeed * timeScale;
      state.velocity.z -= tankRight.z * currentSpeed * timeScale;
    }
    if (state.moveRight) {
      state.velocity.x += tankRight.x * currentSpeed * timeScale;
      state.velocity.z += tankRight.z * currentSpeed * timeScale;
    }
    state.velocity.x *= Math.pow(HOVER_DAMPING, timeScale);
    state.velocity.z *= Math.pow(HOVER_DAMPING, timeScale);
    const currentTerrainHeight = getTerrainHeight(state.tankMesh.position.x, state.tankMesh.position.z);
    const lookAheadDistance = 8;
    const movementDir = new THREE10.Vector3(state.velocity.x, 0, state.velocity.z).normalize();
    const lookAheadX = state.tankMesh.position.x + movementDir.x * lookAheadDistance;
    const lookAheadZ = state.tankMesh.position.z + movementDir.z * lookAheadDistance;
    const lookAheadHeight = getTerrainHeight(lookAheadX, lookAheadZ);
    const sampleRadius = 4;
    const frontHeight = getTerrainHeight(
      state.tankMesh.position.x + tankDirection.x * sampleRadius,
      state.tankMesh.position.z + tankDirection.z * sampleRadius
    );
    const backHeight = getTerrainHeight(
      state.tankMesh.position.x - tankDirection.x * sampleRadius,
      state.tankMesh.position.z - tankDirection.z * sampleRadius
    );
    const leftHeight = getTerrainHeight(
      state.tankMesh.position.x - tankRight.x * sampleRadius,
      state.tankMesh.position.z - tankRight.z * sampleRadius
    );
    const rightHeight = getTerrainHeight(
      state.tankMesh.position.x + tankRight.x * sampleRadius,
      state.tankMesh.position.z + tankRight.z * sampleRadius
    );
    const avgSurroundingHeight = (frontHeight + backHeight + leftHeight + rightHeight) / 4;
    const highestSampledHeight = Math.max(
      currentTerrainHeight,
      lookAheadHeight,
      frontHeight,
      backHeight,
      leftHeight,
      rightHeight
    );
    const blendedTerrainHeight = currentTerrainHeight * 0.4 + avgSurroundingHeight * 0.3 + highestSampledHeight * 0.3;
    const targetHoverHeight = highestSampledHeight + HOVER_HEIGHT * 4;
    const terrainSlope = Math.abs(lookAheadHeight - currentTerrainHeight);
    const isClimbingHill = lookAheadHeight > currentTerrainHeight + 0.2;
    const isJumping = state.tankMesh.position.y > targetHoverHeight + 4;
    const heightDifference = targetHoverHeight - state.tankMesh.position.y;
    let hoverForce = 0;
    if (!isJumping && heightDifference > 0) {
      hoverForce = heightDifference * HOVER_STRENGTH;
      if (heightDifference > 5) {
        hoverForce *= 3;
      } else if (heightDifference > 2) {
        hoverForce *= 2;
      }
      if (isClimbingHill) {
        hoverForce *= 1.5;
        if (terrainSlope > 2) {
          hoverForce += terrainSlope * 0.05;
        }
      }
      if (state.boosting && heightDifference > 1) {
        hoverForce *= 1.5;
      }
    } else if (!isJumping && heightDifference < -1) {
      hoverForce = heightDifference * HOVER_STRENGTH * 0.3;
    }
    if (!isJumping) {
      state.velocity.y += hoverForce * timeScale;
    }
    state.velocity.y -= GRAVITY * timeScale;
    const maxVerticalSpeed = 0.8;
    state.velocity.y = Math.max(-maxVerticalSpeed, Math.min(maxVerticalSpeed, state.velocity.y));
    if (isJumping) {
      state.velocity.y *= Math.pow(0.98, timeScale);
    } else {
      state.velocity.y *= Math.pow(0.92, timeScale);
    }
    state.tankMesh.position.x += state.velocity.x;
    state.tankMesh.position.y += state.velocity.y;
    state.tankMesh.position.z += state.velocity.z;
    const finalTerrainHeight = highestSampledHeight;
    const minAllowedHeight = finalTerrainHeight + HOVER_HEIGHT * 3.2;
    if (state.tankMesh.position.y < minAllowedHeight) {
      state.tankMesh.position.y = minAllowedHeight;
      if (state.velocity.y < 0) {
        state.velocity.y = 0;
      }
      state.velocity.y += 0.02 * timeScale;
      state.jumping = false;
    }
    if (!isJumping) {
      const veryCloseRadius = 1;
      let maxCloseHeight = currentTerrainHeight;
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
        const sampleX = state.tankMesh.position.x + Math.cos(angle) * veryCloseRadius;
        const sampleZ = state.tankMesh.position.z + Math.sin(angle) * veryCloseRadius;
        const sampleHeight = getTerrainHeight(sampleX, sampleZ);
        maxCloseHeight = Math.max(maxCloseHeight, sampleHeight);
      }
      const minSafeHeight = maxCloseHeight + HOVER_HEIGHT * 3;
      if (state.tankMesh.position.y < minSafeHeight) {
        const pushUp = minSafeHeight - state.tankMesh.position.y;
        state.tankMesh.position.y += pushUp * 0.3;
        if (state.velocity.y < 0.1) {
          state.velocity.y = 0.1;
        }
      }
    }
    checkBuildingCollisions();
    const boundaryLimit = GRID_SIZE - 30;
    if (state.tankMesh.position.x > boundaryLimit) {
      state.tankMesh.position.x = boundaryLimit;
      state.velocity.x *= -0.5;
    }
    if (state.tankMesh.position.x < -boundaryLimit) {
      state.tankMesh.position.x = -boundaryLimit;
      state.velocity.x *= -0.5;
    }
    if (state.tankMesh.position.z > boundaryLimit) {
      state.tankMesh.position.z = boundaryLimit;
      state.velocity.z *= -0.5;
    }
    if (state.tankMesh.position.z < -boundaryLimit) {
      state.tankMesh.position.z = -boundaryLimit;
      state.velocity.z *= -0.5;
    }
    const horizontalVelocity = Math.sqrt(state.velocity.x ** 2 + state.velocity.z ** 2);
    const movementInputActive = state.moveForward || state.moveBackward || state.moveLeft || state.moveRight;
    if (state.soundManager) {
      state.soundManager.updateMovementSound(horizontalVelocity, 0.3, movementInputActive);
    }
    const cameraOffset = new THREE10.Vector3(0, 4.8, 0);
    camera.position.copy(state.tankMesh.position).add(cameraOffset);
    applyCameraShake();
    camera.quaternion.setFromEuler(
      new THREE10.Euler(state.targetRotationX, state.tankMesh.rotation.y, 0, "YXZ")
    );
  }

  // js/game.js
  (function attachGlobalErrorHandlers() {
    const ensureBanner = () => {
      let banner = document.getElementById("hw-error-banner");
      if (!banner) {
        banner = document.createElement("div");
        banner.id = "hw-error-banner";
        banner.style.position = "fixed";
        banner.style.bottom = "10px";
        banner.style.left = "10px";
        banner.style.right = "10px";
        banner.style.zIndex = "9999";
        banner.style.background = "rgba(0,0,0,0.85)";
        banner.style.color = "#ff6666";
        banner.style.fontFamily = "monospace";
        banner.style.fontSize = "12px";
        banner.style.padding = "10px";
        banner.style.border = "1px solid #ff3366";
        banner.style.whiteSpace = "pre-wrap";
        document.addEventListener("DOMContentLoaded", () => {
          document.body.appendChild(banner);
        }, { once: true });
      }
      return banner;
    };
    window.addEventListener("error", (event) => {
      const banner = ensureBanner();
      banner.textContent = `Runtime error: ${event.message}
(see browser console for details)`;
      banner.style.display = "block";
    });
    window.addEventListener("unhandledrejection", (event) => {
      const banner = ensureBanner();
      banner.textContent = `Unhandled promise rejection: ${event.reason}`;
      banner.style.display = "block";
    });
  })();
  function setDifficulty(preset = "normal", options = {}) {
    const normalizedPreset = typeof preset === "string" ? preset.toLowerCase() : "normal";
    if (!DIFFICULTY_PRESETS[normalizedPreset]) {
      console.warn(`Unknown difficulty preset "${preset}". Available options: ${Object.keys(DIFFICULTY_PRESETS).join(", ")}`);
      return state.currentDifficulty;
    }
    state.currentDifficulty = normalizedPreset;
    state.maxHealth = calculateMaxHealth(normalizedPreset);
    const shouldResetHealth = options.resetHealth !== false;
    state.playerHealth = shouldResetHealth ? state.maxHealth : Math.min(state.playerHealth, state.maxHealth);
    state.enemyProjectileDamage = calculateEnemyProjectileDamage(normalizedPreset);
    refreshEnemyArchetypes();
    updateHealthUI();
    console.log(`Difficulty set to ${DIFFICULTY_PRESETS[state.currentDifficulty].label}`);
    return state.currentDifficulty;
  }
  function isBossLevel(level) {
    return level > 0 && level % 3 === 0;
  }
  function setBossHealthVisible(visible) {
    const bossBar = document.getElementById("bossHealth");
    if (!bossBar) return;
    bossBar.style.display = visible ? "flex" : "none";
  }
  function updateBossHealthUI() {
    const fill = document.getElementById("bossHealthFill");
    const label = document.getElementById("bossHealthLabel");
    if (!fill) return;
    if (!state.bossActive || !state.boss || state.boss.destroyed) {
      fill.style.width = "0%";
      if (label) label.textContent = "BOSS";
      return;
    }
    const percent = state.boss.health / state.boss.maxHealth * 100;
    fill.style.width = `${Math.max(0, Math.min(100, percent))}%`;
    if (label) label.textContent = `BOSS - ${Math.round(state.boss.health)}`;
  }
  function spawnBossIfNeeded() {
    if (isBossLevel(state.currentLevel)) {
      createBossArena();
      spawnBoss();
    } else {
      removeBoss();
      clearBossArena();
    }
  }
  function createBossArena() {
    clearBossArena();
    const center = new THREE.Vector3(
      state.currentLaneInfo ? state.currentLaneInfo.origin.x : 0,
      0,
      state.currentLaneInfo ? state.currentLaneInfo.origin.z : 0
    );
    const radius = 120;
    const floorY = getTerrainHeight(center.x, center.z) - 5;
    for (let i = state.buildings.length - 1; i >= 0; i--) {
      const building = state.buildings[i];
      const dx = building.x - center.x;
      const dz = building.z - center.z;
      if (Math.sqrt(dx * dx + dz * dz) < radius + 15) {
        scene.remove(building.mesh);
        if (building.mesh.geometry) building.mesh.geometry.dispose();
        if (building.mesh.material) building.mesh.material.dispose();
        state.buildings.splice(i, 1);
      }
    }
    const baseGeometry = new THREE.CylinderGeometry(radius, radius, 2, 64);
    const baseMaterial = new THREE.MeshStandardMaterial({
      color: 1118515,
      emissive: new THREE.Color().setHSL(state.currentLaneInfo ? state.currentLaneInfo.hue : 0.75, 0.7, 0.35),
      emissiveIntensity: 0.35,
      metalness: 0.4,
      roughness: 0.6
    });
    const base = new THREE.Mesh(baseGeometry, baseMaterial);
    base.position.set(center.x, floorY, center.z);
    base.receiveShadow = true;
    scene.add(base);
    const ringGeometry = new THREE.TorusGeometry(radius * 0.75, 1.2, 16, 64);
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 16711850,
      transparent: true,
      opacity: 0.35
    });
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(center.x, floorY + 3, center.z);
    scene.add(ring);
    state.bossArena = {
      center,
      radius,
      floorY,
      base,
      ring,
      entryPoint: new THREE.Vector3(center.x, floorY + HOVER_HEIGHT * 4, center.z + radius * 0.7)
    };
  }
  function clearBossArena() {
    if (!state.bossArena) return;
    ["base", "ring"].forEach((key) => {
      const mesh = state.bossArena[key];
      if (mesh) {
        scene.remove(mesh);
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) mesh.material.dispose();
      }
    });
    state.bossArena = null;
  }
  function spawnBoss() {
    removeBoss();
    if (!state.bossArena) {
      createBossArena();
    }
    const bossGroup = new THREE.Group();
    const coreGeometry = new THREE.SphereGeometry(6, 32, 32);
    const coreMaterial = new THREE.MeshStandardMaterial({
      color: 16733440,
      emissive: 16720384,
      emissiveIntensity: 0.8,
      metalness: 0.6,
      roughness: 0.2
    });
    const coreMesh = new THREE.Mesh(coreGeometry, coreMaterial);
    coreMesh.castShadow = true;
    bossGroup.add(coreMesh);
    const ringGeometry = new THREE.TorusGeometry(10, 0.6, 16, 60);
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 16711850,
      transparent: true,
      opacity: 0.7
    });
    const ringMesh = new THREE.Mesh(ringGeometry, ringMaterial);
    ringMesh.rotation.x = Math.PI / 2;
    bossGroup.add(ringMesh);
    const arenaCenter = state.bossArena ? state.bossArena.center : new THREE.Vector3(0, 0, 0);
    const spawnY = state.bossArena ? state.bossArena.floorY + 60 : getTerrainHeight(arenaCenter.x, arenaCenter.z) + 20;
    bossGroup.position.set(arenaCenter.x, spawnY, arenaCenter.z);
    scene.add(bossGroup);
    state.boss = {
      mesh: bossGroup,
      health: BOSS_HEALTH,
      maxHealth: BOSS_HEALTH,
      destroyed: false,
      introLandingY: state.bossArena ? state.bossArena.floorY + 12 : spawnY - 10,
      introActive: true,
      phase: "phase1",
      nextAttackTime: Date.now() + 2e3
    };
    state.bossActive = true;
    setBossHealthVisible(true);
    updateBossHealthUI();
    createSpawnEffect(bossGroup.position.clone(), 16755200);
    if (state.soundManager) {
      state.soundManager.setBossState(true);
    }
    if (state.bossArena && state.tankMesh) {
      state.tankMesh.position.copy(state.bossArena.entryPoint);
      state.tankMesh.position.y = state.bossArena.floorY + HOVER_HEIGHT * 4;
      state.velocity.set(0, 0, 0);
    }
    console.log(`Boss spawned for level ${state.currentLevel}!`);
  }
  function removeBoss() {
    if (state.boss && state.boss.mesh) {
      scene.remove(state.boss.mesh);
      state.boss.mesh.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) child.material.dispose();
      });
    }
    state.boss = null;
    state.bossActive = false;
    setBossHealthVisible(false);
    if (state.soundManager) {
      state.soundManager.setBossState(false);
    }
  }
  function damageBoss(amount) {
    if (!state.bossActive || !state.boss || state.boss.destroyed) return;
    state.boss.health = Math.max(0, state.boss.health - amount);
    updateBossHealthUI();
    if (state.boss.health <= 0) {
      handleBossDefeat();
    }
  }
  function handleBossDefeat() {
    if (!state.boss || state.boss.destroyed) return;
    state.boss.destroyed = true;
    createTankDestructionEffect(state.boss.mesh.position.clone());
    playExplosionSound(state.boss.mesh.position.clone(), "enemy");
    setTimeout(() => removeBoss(), 500);
  }
  function getBossPhase() {
    if (!state.boss) return "phase1";
    const ratio = state.boss.health / state.boss.maxHealth;
    if (ratio > 0.66) return "phase1";
    if (ratio > 0.33) return "phase2";
    return "phase3";
  }
  function handleBossAttacks(currentTime) {
    if (!state.boss || state.boss.destroyed || state.boss.introActive) return;
    const phase = getBossPhase();
    const pool = bossPatterns_default[phase] || bossPatterns_default.phase1;
    const attack = pool[Math.floor(Math.random() * pool.length)];
    switch (attack) {
      case "spiral":
        bossSpiralBarrage();
        break;
      case "cone":
        bossConeBlast();
        break;
      case "summon":
        bossSummonMinions(3);
        break;
      case "burst":
      default:
        bossFireBurst();
        break;
    }
    const delay = phase === "phase3" ? 1200 : phase === "phase2" ? 1600 : 2e3;
    state.boss.nextAttackTime = currentTime + delay;
  }
  function updateBoss() {
    if (!state.bossActive || !state.boss || state.boss.destroyed || !state.tankMesh) return;
    const currentTime = Date.now();
    if (state.boss.introActive) {
      state.boss.mesh.position.y = THREE.MathUtils.lerp(state.boss.mesh.position.y, state.boss.introLandingY, 0.08);
      if (Math.abs(state.boss.mesh.position.y - state.boss.introLandingY) < 0.5) {
        state.boss.introActive = false;
      } else {
        return;
      }
    }
    const direction = new THREE.Vector3(
      state.tankMesh.position.x - state.boss.mesh.position.x,
      state.tankMesh.position.y + 2 - state.boss.mesh.position.y,
      state.tankMesh.position.z - state.boss.mesh.position.z
    ).normalize();
    const bossTargetRotation = Math.atan2(direction.x, direction.z);
    state.boss.mesh.rotation.y = THREE.MathUtils.lerp(state.boss.mesh.rotation.y, bossTargetRotation, 0.05);
    state.boss.mesh.position.y = THREE.MathUtils.lerp(
      state.boss.mesh.position.y,
      state.bossArena ? state.bossArena.floorY + 15 + Math.sin(currentTime * 2e-3) * 1.5 : state.boss.mesh.position.y,
      0.05
    );
    if (currentTime >= state.boss.nextAttackTime) {
      handleBossAttacks(currentTime);
    }
  }
  function bossFireBurst() {
    if (!state.tankMesh) return;
    const origin = state.boss.mesh.position.clone();
    const baseDir = new THREE.Vector3(
      state.tankMesh.position.x - origin.x,
      state.tankMesh.position.y + 2 - origin.y,
      state.tankMesh.position.z - origin.z
    ).normalize();
    for (let i = 0; i < 6; i++) {
      const dir = baseDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (Math.random() - 0.5) * 0.4);
      dir.y += (Math.random() - 0.5) * 0.2;
      dir.normalize();
      fireBossProjectile(dir);
    }
  }
  function bossSpiralBarrage() {
    const steps = 12;
    for (let i = 0; i < steps; i++) {
      const angle = i / steps * Math.PI * 2 + Date.now() * 2e-3;
      const dir = new THREE.Vector3(Math.cos(angle), 0.05, Math.sin(angle)).normalize();
      fireBossProjectile(dir);
    }
  }
  function bossConeBlast() {
    if (!state.tankMesh) return;
    const origin = state.boss.mesh.position.clone();
    const baseDir = new THREE.Vector3(
      state.tankMesh.position.x - origin.x,
      state.tankMesh.position.y + 1 - origin.y,
      state.tankMesh.position.z - origin.z
    ).normalize();
    const spread = 0.5;
    for (let i = -3; i <= 3; i++) {
      const dir = baseDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), i * spread * 0.2);
      fireBossProjectile(dir);
    }
  }
  function updateEmissiveSurfaces() {
    const pulse = (Math.sin(Date.now() * 25e-4) + 1) * 0.5;
    state.emissiveMeshes.forEach((mesh) => {
      if (mesh && mesh.material && mesh.material.emissive) {
        mesh.material.emissiveIntensity = 0.4 + pulse * 0.4;
      }
    });
    state.volumetricColumns.forEach((column, index) => {
      if (column && column.material) {
        column.material.opacity = 0.06 + Math.sin(Date.now() * 15e-4 + index) * 0.02;
      }
    });
  }
  function generateHeightmap(seed = Date.now()) {
    console.log("Generating biome-weighted heightmap with seed:", seed);
    const terrainOptions = {
      hillCoverage: 0.5,
      // Hills appear in 50% of map
      hillThreshold: 0.45,
      // Lower threshold = more hills
      flatZones: [
        { x: 0, z: 0, radius: 60 }
        // Flat spawn area (reduced from 80)
      ],
      reducedHeightScale: 0.7
      // More pronounced hills (increased from 0.5)
    };
    const { data, laneInfo } = generateBiomeHeightmap(seed, heightmapResolution, GRID_SIZE, heightScale, terrainOptions);
    for (let i = 0; i < heightmapResolution; i++) {
      state.heightmapData[i] = [];
      for (let j = 0; j < heightmapResolution; j++) {
        state.heightmapData[i][j] = data[i][j];
      }
    }
    let hillSeed = seed;
    const seededRandom = () => {
      const x = Math.sin(hillSeed++) * 1e4;
      return x - Math.floor(x);
    };
    const hillCount = Math.floor(3 + seededRandom() * 3);
    console.log(`Generating ${hillCount} random hills...`);
    for (let i = 0; i < hillCount; i++) {
      let hillX, hillZ;
      do {
        hillX = (seededRandom() - 0.5) * GRID_SIZE * 1.5;
        hillZ = (seededRandom() - 0.5) * GRID_SIZE * 1.5;
      } while (Math.sqrt(hillX * hillX + hillZ * hillZ) < 50);
      const hillRadius = 25 + seededRandom() * 20;
      const hillHeight = 10 + seededRandom() * 8;
      addHill(hillX, hillZ, hillRadius, hillHeight);
      console.log(`Hill ${i + 1}: pos(${hillX.toFixed(1)}, ${hillZ.toFixed(1)}) radius:${hillRadius.toFixed(1)} height:${hillHeight.toFixed(1)}`);
    }
    state.currentLaneInfo = {
      direction: new THREE.Vector3(laneInfo.direction.x, 0, laneInfo.direction.z),
      origin: new THREE.Vector3(laneInfo.origin.x, 0, laneInfo.origin.z),
      width: laneInfo.width,
      hue: laneInfo.hue
    };
    console.log("Heightmap generated with sparse hills, max height:", Math.max(...state.heightmapData.flat()));
  }
  function addHill(centerX, centerZ, radius, height) {
    const centerI = Math.floor((centerX + GRID_SIZE) / (GRID_SIZE * 2) * heightmapResolution);
    const centerJ = Math.floor((centerZ + GRID_SIZE) / (GRID_SIZE * 2) * heightmapResolution);
    const radiusInIndices = Math.floor(radius / (GRID_SIZE * 2) * heightmapResolution);
    for (let i = Math.max(0, centerI - radiusInIndices); i < Math.min(heightmapResolution, centerI + radiusInIndices); i++) {
      for (let j = Math.max(0, centerJ - radiusInIndices); j < Math.min(heightmapResolution, centerJ + radiusInIndices); j++) {
        const dx = (i - centerI) / radiusInIndices;
        const dz = (j - centerJ) / radiusInIndices;
        const distance = Math.sqrt(dx * dx + dz * dz);
        if (distance < 1) {
          const falloff = (Math.cos(distance * Math.PI) + 1) * 0.5;
          state.heightmapData[i][j] += falloff * height;
        }
      }
    }
  }
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }
  function morphTerrain(progress) {
    if (!state.terrainMeshToMorph || !state.terrainMeshToMorph.geometry) return;
    const geometry = state.terrainMeshToMorph.geometry;
    const positions = geometry.attributes.position;
    const t = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
    for (let i = 0; i < heightmapResolution; i++) {
      for (let j = 0; j < heightmapResolution; j++) {
        const index = i * heightmapResolution + j;
        const oldHeight = state.oldHeightmapData[i] && state.oldHeightmapData[i][j] ? state.oldHeightmapData[i][j] : 0;
        const newHeight = state.heightmapData[i] && state.heightmapData[i][j] ? state.heightmapData[i][j] : 0;
        const morphedHeight = lerp(oldHeight, newHeight, t);
        positions.setZ(index, morphedHeight);
      }
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  function updateCountdown(seconds) {
    const countdownText = document.getElementById("countdownText");
    if (countdownText) {
      countdownText.textContent = Math.ceil(seconds);
      countdownText.style.animation = "none";
      setTimeout(() => {
        countdownText.style.animation = "countdownPulse 1s ease-in-out";
      }, 10);
    }
  }
  function updateTransition() {
    if (!state.isTransitioning) return;
    const elapsed = Date.now() - state.transitionStartTime;
    state.transitionProgress = Math.min(elapsed / state.transitionDuration, 1);
    const secondsLeft = 3 - state.transitionProgress * 3;
    updateCountdown(secondsLeft);
    morphTerrain(state.transitionProgress);
    if (state.transitionProgress >= 1) {
      endTransition();
    }
  }
  function startTransition() {
    console.log("Starting level transition...");
    state.isTransitioning = true;
    state.transitionProgress = 0;
    state.transitionStartTime = Date.now();
    const overlay = document.getElementById("transitionOverlay");
    if (overlay) {
      overlay.classList.add("active");
    }
    state.moveForward = false;
    state.moveBackward = false;
    state.moveLeft = false;
    state.moveRight = false;
    state.jumping = false;
    state.boosting = false;
    state.primaryFiring = false;
    state.secondaryFiring = false;
  }
  function endTransition() {
    console.log("Transition complete!");
    state.isTransitioning = false;
    state.transitionProgress = 0;
    const overlay = document.getElementById("transitionOverlay");
    if (overlay) {
      overlay.classList.remove("active");
    }
    state.oldHeightmapData = [];
  }
  function createGridFloor(seed, skipHeightmapGen = false) {
    console.log("Starting ground creation...");
    if (!skipHeightmapGen) {
      generateHeightmap(seed);
    }
    const basicGeometry = new THREE.PlaneGeometry(GRID_SIZE * 2, GRID_SIZE * 2);
    const basicMaterial = new THREE.MeshBasicMaterial({
      color: 102,
      side: THREE.DoubleSide
    });
    const basicGround = new THREE.Mesh(basicGeometry, basicMaterial);
    basicGround.rotation.x = -Math.PI / 2;
    basicGround.position.y = -2;
    scene.add(basicGround);
    state.terrainMeshes.push(basicGround);
    const beatGrid = createBeatReactiveGrid(scene, GRID_SIZE, 20, {
      // Reduced from 60 to 20 for better performance
      baseColor: 65416,
      // Bright cyan/green
      baseOpacity: 0.7,
      // Much more visible
      maxOpacity: 1,
      pulseSpeed: 4,
      wavePattern: "radial",
      height: 0.2
      // Slightly higher to be above terrain
    });
    window.bassReactiveGrid = beatGrid;
    state.beatReactiveGrid = beatGrid;
    const terrainGeometry = new THREE.PlaneGeometry(
      GRID_SIZE * 2,
      GRID_SIZE * 2,
      heightmapResolution - 1,
      heightmapResolution - 1
    );
    const positionAttr = terrainGeometry.attributes.position;
    for (let i = 0; i < heightmapResolution; i++) {
      for (let j = 0; j < heightmapResolution; j++) {
        const vertexIndex = i * heightmapResolution + j;
        if (vertexIndex < positionAttr.count) {
          positionAttr.setZ(vertexIndex, state.heightmapData[i][j]);
        }
      }
    }
    positionAttr.needsUpdate = true;
    terrainGeometry.computeVertexNormals();
    const terrainMaterial = new THREE.MeshBasicMaterial({
      color: 667004,
      map: getTerrainGridTexture(),
      transparent: true,
      opacity: 0.15,
      // Very transparent - only visible on hills
      side: THREE.DoubleSide,
      depthWrite: false
      // Don't block the grid lines
    });
    const terrainMesh = new THREE.Mesh(terrainGeometry, terrainMaterial);
    terrainMesh.rotation.x = -Math.PI / 2;
    terrainMesh.position.y = 0;
    scene.add(terrainMesh);
    state.terrainMeshes.push(terrainMesh);
    state.terrainMeshToMorph = terrainMesh;
    console.log("Ground creation complete!");
    applyLaneGuidance();
    spawnAtmosphereColumns();
  }
  function getTerrainGridTexture() {
    if (state.terrainGridTexture) {
      return state.terrainGridTexture;
    }
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#0a2d7c";
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "rgba(64, 140, 255, 0.4)";
    ctx.lineWidth = 1.6;
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const offset = i / steps * size;
      ctx.beginPath();
      ctx.moveTo(offset, 0);
      ctx.lineTo(offset, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, offset);
      ctx.lineTo(size, offset);
      ctx.stroke();
    }
    state.terrainGridTexture = new THREE.CanvasTexture(canvas);
    state.terrainGridTexture.wrapS = state.terrainGridTexture.wrapT = THREE.RepeatWrapping;
    state.terrainGridTexture.repeat.set(GRID_SIZE / 30, GRID_SIZE / 30);
    if (renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy) {
      state.terrainGridTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    }
    state.terrainGridTexture.needsUpdate = true;
    return state.terrainGridTexture;
  }
  function createSingleBuilding(x, z, isTall = false) {
    const terrainHeight = getTerrainHeight(x, z);
    let height;
    if (isTall) {
      height = 35 + Math.random() * 45;
    } else {
      height = 5 + Math.random() * 25;
    }
    const width = 2 + Math.random() * 6;
    const depth = 2 + Math.random() * 6;
    const buildingGeometry = new THREE.BoxGeometry(width, height, depth);
    const buildingMaterial = new THREE.MeshStandardMaterial({
      color: isTall ? 4473975 : 3355494,
      // Taller state.buildings slightly lighter
      emissive: isTall ? 2763338 : 1710650,
      emissiveIntensity: isTall ? 0.6 : 0.5
    });
    const buildingMesh = new THREE.Mesh(buildingGeometry, buildingMaterial);
    buildingMesh.position.set(x, terrainHeight + height / 2, z);
    buildingMesh.castShadow = true;
    buildingMesh.receiveShadow = true;
    scene.add(buildingMesh);
    const edges = new THREE.EdgesGeometry(buildingGeometry);
    const lineMaterial = new THREE.LineBasicMaterial({
      color: new THREE.Color(
        0.3 + Math.random() * 0.7,
        0.2 + Math.random() * 0.6,
        0.8 + Math.random() * 0.2
      ),
      transparent: true,
      opacity: 1
    });
    const outlineMesh = new THREE.LineSegments(edges, lineMaterial);
    outlineMesh.position.copy(buildingMesh.position);
    outlineMesh.userData.isBassReactive = true;
    outlineMesh.userData.baseOpacity = 1;
    scene.add(outlineMesh);
    state.bassReactiveMeshes.add(outlineMesh);
    const bounds = {
      minX: x - width / 2,
      maxX: x + width / 2,
      minZ: z - depth / 2,
      maxZ: z + depth / 2,
      minY: terrainHeight,
      maxY: terrainHeight + height
    };
    const building = {
      mesh: buildingMesh,
      outline: outlineMesh,
      width,
      height,
      depth,
      x,
      y: terrainHeight + height / 2,
      z,
      topY: terrainHeight + height,
      bounds
    };
    state.buildings.push(building);
    state.buildingGrid.insert(building, bounds);
    state.emissiveMeshes.add(buildingMesh);
  }
  function createBuildingCluster(centerX, centerZ) {
    const spacing = 8 + Math.random() * 4;
    const isTallCluster = Math.random() > 0.7;
    const offsets = [
      [-spacing / 2, -spacing / 2],
      [spacing / 2, -spacing / 2],
      [-spacing / 2, spacing / 2],
      [spacing / 2, spacing / 2]
    ];
    offsets.forEach(([offsetX, offsetZ]) => {
      const x = centerX + offsetX;
      const z = centerZ + offsetZ;
      createSingleBuilding(x, z, isTallCluster);
    });
  }
  function createBuildings() {
    console.log("Creating buildings on enhanced terrain...");
    const totalBuildingSlots = config_default.BUILDING_COUNT;
    const clusterCount = Math.floor(totalBuildingSlots * 0.25);
    const individualCount = totalBuildingSlots - clusterCount * 4;
    for (let i = 0; i < clusterCount; i++) {
      let x, z, terrainHeight;
      let attempts = 0;
      do {
        x = (Math.random() - 0.5) * GRID_SIZE * 1.8;
        z = (Math.random() - 0.5) * GRID_SIZE * 1.8;
        terrainHeight = getTerrainHeight(x, z);
        attempts++;
      } while (terrainHeight > 2 && attempts < 20);
      createBuildingCluster(x, z);
    }
    for (let i = 0; i < individualCount; i++) {
      let x, z, terrainHeight;
      let attempts = 0;
      do {
        x = (Math.random() - 0.5) * GRID_SIZE * 1.8;
        z = (Math.random() - 0.5) * GRID_SIZE * 1.8;
        terrainHeight = getTerrainHeight(x, z);
        attempts++;
      } while (terrainHeight > 2 && attempts < 20);
      const isTall = Math.random() > 0.8;
      createSingleBuilding(x, z, isTall);
    }
    console.log(`Created ${state.buildings.length} buildings (${clusterCount} clusters + ${individualCount} individual)`);
  }
  function clearTerrain() {
    console.log("Clearing terrain...");
    state.terrainMeshes.forEach((mesh) => {
      scene.remove(mesh);
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((mat) => mat.dispose());
        } else {
          mesh.material.dispose();
        }
      }
    });
    state.terrainMeshes.length = 0;
    clearGuidanceStrips();
    clearBossArena();
    while (state.volumetricColumns.length) {
      const column = state.volumetricColumns.pop();
      scene.remove(column);
      if (column.geometry) column.geometry.dispose();
      if (column.material) column.material.dispose();
    }
    console.log("Terrain cleared");
  }
  function clearGuidanceStrips() {
    while (state.guidanceStrips.length) {
      const strip = state.guidanceStrips.pop();
      scene.remove(strip);
      if (strip.geometry) strip.geometry.dispose();
      if (strip.material) strip.material.dispose();
    }
  }
  function applyLaneGuidance() {
    clearGuidanceStrips();
    if (!state.currentLaneInfo) return;
    const guidanceMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setHSL(state.currentLaneInfo.hue, 0.75, 0.55),
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const stripGeometry = new THREE.PlaneGeometry(18, GRID_SIZE * 1.8);
    const perpendicular = new THREE.Vector3(-state.currentLaneInfo.direction.z, 0, state.currentLaneInfo.direction.x).normalize();
    for (let offsetIndex = -2; offsetIndex <= 2; offsetIndex++) {
      const strip = new THREE.Mesh(stripGeometry, guidanceMaterial.clone());
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(
        state.currentLaneInfo.origin.x + perpendicular.x * offsetIndex * state.currentLaneInfo.width * 0.55,
        0.05,
        state.currentLaneInfo.origin.z + perpendicular.z * offsetIndex * state.currentLaneInfo.width * 0.55
      );
      strip.material.opacity = 0.35 - Math.abs(offsetIndex) * 0.05;
      scene.add(strip);
      state.guidanceStrips.push(strip);
    }
    updateAtmosphereForLane(state.currentLaneInfo);
  }
  function updateAtmosphereForLane(laneInfo) {
    if (!scene.fog) return;
    const fogColor = new THREE.Color().setHSL(0.62 - laneInfo.hue * 0.32, 0.45, 0.2);
    scene.fog.color.set(fogColor);
    renderer.setClearColor(fogColor.clone().multiplyScalar(0.35));
  }
  function clearBuildings() {
    console.log("Clearing buildings...");
    state.buildings.forEach((building) => {
      scene.remove(building.mesh);
      if (building.mesh.geometry) building.mesh.geometry.dispose();
      if (building.mesh.material) building.mesh.material.dispose();
      state.emissiveMeshes.delete(building.mesh);
      if (building.outline) {
        state.bassReactiveMeshes.delete(building.outline);
        scene.remove(building.outline);
        if (building.outline.geometry) building.outline.geometry.dispose();
        if (building.outline.material) building.outline.material.dispose();
      }
    });
    state.buildings.length = 0;
    state.buildingGrid.clear();
    console.log("Buildings cleared");
  }
  function respawnAllEnemyTanks() {
    console.log("Respawning all enemy tanks...");
    document.getElementById("portalMessage").style.display = "none";
    if (state.levelPortal) {
      scene.remove(state.levelPortal);
      if (state.levelPortal.userData.glow) scene.remove(state.levelPortal.userData.glow);
      if (state.levelPortal.userData.beacon) scene.remove(state.levelPortal.userData.beacon);
      state.levelPortal = null;
    }
    state.portalActive = false;
    removeBoss();
    clearBossArena();
    clearPowerups();
    state.enemyTanks.forEach((tank) => {
      if (tank.destroyed) {
        scene.remove(tank.mesh);
        if (tank.glow) {
          scene.remove(tank.glow);
          tank.glow.geometry.dispose();
          tank.glow.material.dispose();
        }
      }
    });
    createEnemyTanks();
    spawnBossIfNeeded();
  }
  function createSkybox() {
    const skyGeometry = new THREE.BoxGeometry(2e3, 2e3, 2e3);
    const materialArray = [];
    for (let i = 0; i < 6; i++) {
      let color;
      if (i === 2) {
        color = new THREE.Color(331827);
      } else if (i === 3) {
        color = new THREE.Color(0);
      } else {
        color = new THREE.Color(1704004);
      }
      materialArray.push(new THREE.MeshBasicMaterial({
        color,
        side: THREE.BackSide
      }));
    }
    const skybox = new THREE.Mesh(skyGeometry, materialArray);
    scene.add(skybox);
    const sunDistance = -800;
    state.sunGroup = new THREE.Group();
    state.sunGroup.position.set(0, 180, sunDistance);
    const bgDiscGeometry = new THREE.CircleGeometry(350, 64);
    const bgDiscMaterial = new THREE.MeshBasicMaterial({
      color: 2228292,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide
    });
    const bgDisc = new THREE.Mesh(bgDiscGeometry, bgDiscMaterial);
    bgDisc.position.set(0, 0, -50);
    bgDisc.renderOrder = 5;
    state.sunGroup.add(bgDisc);
    const sunGeometry = new THREE.CircleGeometry(250, 64);
    const sunMaterial = new THREE.ShaderMaterial({
      uniforms: {
        topColor: { value: new THREE.Color(16711782) },
        bottomColor: { value: new THREE.Color(16755200) }
      },
      vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
      fragmentShader: `
            uniform vec3 topColor;
            uniform vec3 bottomColor;
            varying vec2 vUv;
            void main() {
                gl_FragColor = vec4(mix(bottomColor, topColor, vUv.y), 1.0);
            }
        `,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide
    });
    const sun = new THREE.Mesh(sunGeometry, sunMaterial);
    sun.position.set(0, 0, 0);
    sun.renderOrder = 6;
    state.sunGroup.add(sun);
    const lineCount = 12;
    const lineHeight = 500 / lineCount;
    for (let i = 0; i < lineCount; i++) {
      const lineGeometry = new THREE.PlaneGeometry(800, 3);
      const lineMaterial = new THREE.MeshBasicMaterial({
        color: 0,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide
      });
      const line = new THREE.Mesh(lineGeometry, lineMaterial);
      const yPos = -250 + i * lineHeight + lineHeight / 2;
      line.position.set(0, yPos, 10);
      line.renderOrder = 7;
      state.sunGroup.add(line);
    }
    const glowLayers = [
      { radius: 400, color: 16711782, opacity: 0.05, offset: -100 },
      { radius: 320, color: 16724838, opacity: 0.08, offset: -70 },
      { radius: 280, color: 16737792, opacity: 0.1, offset: -40 }
    ];
    glowLayers.forEach((layer) => {
      const glowGeometry = new THREE.CircleGeometry(layer.radius, 32);
      const glowMaterial = new THREE.MeshBasicMaterial({
        color: layer.color,
        transparent: true,
        opacity: layer.opacity,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide
      });
      const glow = new THREE.Mesh(glowGeometry, glowMaterial);
      glow.position.set(0, 0, layer.offset);
      glow.renderOrder = 4;
      state.sunGroup.add(glow);
    });
    for (let i = 0; i < 8; i++) {
      const rayGeometry = new THREE.PlaneGeometry(1200, 2 + i * 0.5);
      const rayMaterial = new THREE.MeshBasicMaterial({
        color: 16711782,
        transparent: true,
        opacity: 0.05 - i * 5e-3,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide
      });
      const ray = new THREE.Mesh(rayGeometry, rayMaterial);
      ray.position.set(0, -230 - i * 60, -20);
      ray.renderOrder = 3;
      state.sunGroup.add(ray);
    }
    scene.add(state.sunGroup);
  }
  function createFirstPersonWeapon() {
    const weaponGroup = new THREE.Group();
    const handleGeometry = new THREE.BoxGeometry(0.15, 0.15, 0.3);
    const handleMaterial = new THREE.MeshStandardMaterial({
      color: 2236962,
      metalness: 0.8,
      roughness: 0.2
    });
    const handleMesh = new THREE.Mesh(handleGeometry, handleMaterial);
    handleMesh.position.set(0.4, -0.3, -0.3);
    weaponGroup.add(handleMesh);
    const barrelGeometry = new THREE.CylinderGeometry(0.08, 0.08, 0.7, 8);
    const barrelMaterial = new THREE.MeshStandardMaterial({
      color: 6710886,
      metalness: 0.9,
      roughness: 0.1
    });
    const barrelMesh = new THREE.Mesh(barrelGeometry, barrelMaterial);
    barrelMesh.rotation.x = Math.PI / 2;
    barrelMesh.position.set(0.4, -0.3, -0.7);
    weaponGroup.add(barrelMesh);
    const accentGeometry = new THREE.BoxGeometry(0.17, 0.04, 0.15);
    const accentMaterial = new THREE.MeshBasicMaterial({
      color: 16711782
    });
    const accentMesh = new THREE.Mesh(accentGeometry, accentMaterial);
    accentMesh.position.set(0.4, -0.22, -0.3);
    weaponGroup.add(accentMesh);
    camera.add(weaponGroup);
    state.weaponRig = weaponGroup;
    const crosshairGroup = new THREE.Group();
    const hLineGeometry = new THREE.BoxGeometry(0.02, 1e-3, 1e-3);
    const crosshairMaterial = new THREE.MeshBasicMaterial({ color: 16711782 });
    const hLine = new THREE.Mesh(hLineGeometry, crosshairMaterial);
    crosshairGroup.add(hLine);
    const vLineGeometry = new THREE.BoxGeometry(1e-3, 0.02, 1e-3);
    const vLine = new THREE.Mesh(vLineGeometry, crosshairMaterial);
    crosshairGroup.add(vLine);
    crosshairGroup.position.set(0, 0, -0.5);
    camera.add(crosshairGroup);
    state.weaponRig.position.z = -0.2;
  }
  function createTank() {
    const tankGroup = new THREE.Group();
    const bodyGeometry = new THREE.BoxGeometry(8, 2.8, 12);
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: 16711782,
      emissive: 16711731,
      emissiveIntensity: 0.5,
      metalness: 0.8,
      roughness: 0.2
    });
    const bodyMesh = new THREE.Mesh(bodyGeometry, bodyMaterial);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    tankGroup.add(bodyMesh);
    const turretGeometry = new THREE.CylinderGeometry(2.8, 3.2, 2, 8);
    const turretMaterial = new THREE.MeshStandardMaterial({
      color: 16711782,
      emissive: 16711731,
      emissiveIntensity: 0.5
    });
    const turretMesh = new THREE.Mesh(turretGeometry, turretMaterial);
    turretMesh.position.y = 2.4;
    turretMesh.castShadow = true;
    tankGroup.add(turretMesh);
    const cannonGeometry = new THREE.CylinderGeometry(0.4, 0.4, 6, 8);
    const cannonMaterial = new THREE.MeshStandardMaterial({
      color: 8947848,
      emissive: 3355443
    });
    const cannonMesh = new THREE.Mesh(cannonGeometry, cannonMaterial);
    cannonMesh.position.set(0, 2.4, 4.8);
    cannonMesh.rotation.x = Math.PI / 2;
    cannonMesh.castShadow = true;
    tankGroup.add(cannonMesh);
    const terrainHeight = getTerrainHeight(0, 0);
    tankGroup.position.y = terrainHeight + HOVER_HEIGHT * 4;
    scene.add(tankGroup);
    return tankGroup;
  }
  function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    resizeHudCanvas();
  }
  function updateWeaponRig() {
    if (!state.weaponRig) return;
    state.weaponRecoil.offset = THREE.MathUtils.lerp(state.weaponRecoil.offset, state.weaponRecoil.target, 0.35);
    state.weaponRecoil.target = THREE.MathUtils.lerp(state.weaponRecoil.target, 0, 0.18);
    state.weaponRig.position.z = -0.2 - state.weaponRecoil.offset;
  }
  function checkLevelProgress() {
    if (state.portalActive) return;
    if (state.isTransitioning) return;
    if (state.bossActive && state.boss && !state.boss.destroyed) {
      return;
    }
    const aliveEnemies = state.enemyTanks.filter((tank) => !tank.destroyed);
    const totalEnemies = state.enemyTanks.length;
    if (totalEnemies === 0) {
      if (!state.levelPortal) {
        spawnLevelPortal();
      }
      return;
    }
    const remainingPercentage = aliveEnemies.length / totalEnemies * 100;
    if (remainingPercentage <= 25 && !state.levelPortal) {
      spawnLevelPortal();
    }
  }
  function handleEnemyDestroyed() {
    const remainingTanks = state.enemyTanks.filter((tank) => !tank.destroyed);
    if (remainingTanks.length === 0) {
      console.log("All enemy tanks destroyed!");
      if (!state.portalActive) {
        setTimeout(() => {
          if (!state.portalActive) {
            startNextLevel();
          }
        }, 2e3);
      }
    } else {
      checkLevelProgress();
    }
  }
  function spawnLevelPortal() {
    console.log("Level portal spawning! Enemies remaining: " + state.enemyTanks.filter((t) => !t.destroyed).length);
    document.getElementById("portalMessage").style.display = "block";
    const portalGeometry = new THREE.CylinderGeometry(10, 10, 50, 16);
    const portalMaterial = new THREE.MeshBasicMaterial({
      color: 16711935,
      transparent: true,
      opacity: 0.8
    });
    state.levelPortal = new THREE.Mesh(portalGeometry, portalMaterial);
    const portalX = (Math.random() - 0.5) * 100;
    const portalZ = (Math.random() - 0.5) * 100;
    const terrainHeight = getTerrainHeight(portalX, portalZ);
    state.levelPortal.position.set(portalX, terrainHeight + 25, portalZ);
    scene.add(state.levelPortal);
    const glowGeometry = new THREE.CylinderGeometry(15, 15, 55, 16);
    const glowMaterial = new THREE.MeshBasicMaterial({
      color: 16738047,
      transparent: true,
      opacity: 0.3
    });
    const glowMesh = new THREE.Mesh(glowGeometry, glowMaterial);
    glowMesh.position.copy(state.levelPortal.position);
    scene.add(glowMesh);
    const animatePortal = () => {
      if (state.levelPortal) {
        state.levelPortal.rotation.y += 0.02;
        glowMesh.rotation.y -= 0.01;
        const pulse = Math.sin(Date.now() * 3e-3) * 0.1 + 1;
        state.levelPortal.scale.x = pulse;
        state.levelPortal.scale.z = pulse;
        glowMesh.scale.x = pulse * 1.2;
        glowMesh.scale.z = pulse * 1.2;
      }
    };
    state.levelPortal.userData.animate = animatePortal;
    state.levelPortal.userData.glow = glowMesh;
    const beaconGeometry = new THREE.CylinderGeometry(2, 8, 500, 8);
    const beaconMaterial = new THREE.MeshBasicMaterial({
      color: 16711935,
      transparent: true,
      opacity: 0.1
    });
    const beacon = new THREE.Mesh(beaconGeometry, beaconMaterial);
    beacon.position.copy(state.levelPortal.position);
    beacon.position.y += 250;
    scene.add(beacon);
    state.levelPortal.userData.beacon = beacon;
    state.portalActive = true;
    playPortalSound("spawn", state.levelPortal.position.clone());
  }
  function checkPortalEntry() {
    if (!state.levelPortal || !state.portalActive) return;
    const distanceToPortal = Math.sqrt(
      Math.pow(state.tankMesh.position.x - state.levelPortal.position.x, 2) + Math.pow(state.tankMesh.position.z - state.levelPortal.position.z, 2)
    );
    if (distanceToPortal < 12) {
      const heightDiff = Math.abs(state.tankMesh.position.y - state.levelPortal.position.y);
      if (heightDiff < 30) {
        startNextLevel();
      }
    }
  }
  function startNextLevel() {
    console.log("Starting next level with morphing transition!");
    state.currentLevel++;
    document.getElementById("portalMessage").style.display = "none";
    playLevelShiftSound();
    if (state.levelPortal) {
      scene.remove(state.levelPortal);
      if (state.levelPortal.userData.glow) scene.remove(state.levelPortal.userData.glow);
      if (state.levelPortal.userData.beacon) scene.remove(state.levelPortal.userData.beacon);
      state.levelPortal = null;
    }
    state.portalActive = false;
    state.oldHeightmapData = [];
    for (let i = 0; i < heightmapResolution; i++) {
      state.oldHeightmapData[i] = [];
      for (let j = 0; j < heightmapResolution; j++) {
        state.oldHeightmapData[i][j] = state.heightmapData[i] && state.heightmapData[i][j] ? state.heightmapData[i][j] : 0;
      }
    }
    state.enemyTanks.forEach((tank, index) => {
      if (!tank.destroyed) {
        setTimeout(() => {
          createDespawnEffect(tank.mesh.position.clone(), 16737792);
          scene.remove(tank.mesh);
          if (tank.glow) {
            scene.remove(tank.glow);
            tank.glow.geometry.dispose();
            tank.glow.material.dispose();
          }
        }, index * 30);
      }
    });
    state.buildings.forEach((building, index) => {
      setTimeout(() => {
        createDespawnEffect(building.mesh.position.clone(), 3368703);
      }, 500 + index * 10);
    });
    clearProjectiles();
    const levelSeed = Date.now() + state.currentLevel * 1e3;
    generateHeightmap(levelSeed);
    startTransition();
    setTimeout(() => {
      clearBuildings();
    }, 1500);
    setTimeout(() => {
      console.log("Clearing old terrain meshes after morph...");
      clearTerrain();
      createGridFloor(levelSeed, true);
      createBuildings();
      state.buildings.forEach((building, index) => {
        setTimeout(() => {
          createSpawnEffect(building.mesh.position.clone(), 65535);
        }, index * 15);
      });
      const spawnTerrainHeight = getTerrainHeight(0, 0);
      state.tankMesh.position.set(0, spawnTerrainHeight + HOVER_HEIGHT * 4, 0);
      state.velocity.set(0, 0, 0);
      state.enemyTanks.length = 0;
      createEnemyTanks();
      const levelEnemyHealth = ENEMY_BASE_HEALTH + Math.floor(state.currentLevel / 2);
      state.enemyTanks.forEach((tank, index) => {
        tank.maxHealth = levelEnemyHealth;
        tank.health = levelEnemyHealth;
        tank.fireRate = Math.max(1500, 3e3 - state.currentLevel * 200);
        setTimeout(() => {
          createSpawnEffect(tank.mesh.position.clone(), 65280);
        }, index * 40);
      });
      spawnBossIfNeeded();
      spawnPowerups();
      updateBossHealthUI();
      state.playerHealth = Math.min(state.playerHealth + 50, state.maxHealth);
      updateHealthUI();
      console.log(`Level ${state.currentLevel} started! Enemy health: ${levelEnemyHealth}`);
    }, 3e3);
  }
  function showGameOver() {
    state.gameOver = true;
    document.getElementById("gameOverScreen").style.display = "flex";
    console.log("Game Over!");
  }
  registerProjectileHandlers({
    onBossDamage: damageBoss,
    onPlayerDeath: showGameOver,
    onEnemyDestroyed: handleEnemyDestroyed
  });
  function restartGame() {
    console.log("Restarting game...");
    state.gameOver = false;
    state.playerHealth = state.maxHealth;
    updateHealthUI();
    state.currentLevel = 1;
    state.shieldActive = false;
    state.overdriveActive = false;
    state.spreadShotActive = false;
    state.weaponRecoil.offset = 0;
    state.weaponRecoil.target = 0;
    document.getElementById("portalMessage").style.display = "none";
    if (state.levelPortal) {
      scene.remove(state.levelPortal);
      if (state.levelPortal.userData.glow) scene.remove(state.levelPortal.userData.glow);
      if (state.levelPortal.userData.beacon) scene.remove(state.levelPortal.userData.beacon);
      state.levelPortal = null;
    }
    state.portalActive = false;
    document.getElementById("gameOverScreen").style.display = "none";
    clearProjectiles();
    state.particles.forEach((particle) => {
      scene.remove(particle);
      particle.geometry.dispose();
      particle.material.dispose();
    });
    state.particles.length = 0;
    const terrainHeight = getTerrainHeight(0, 0);
    state.tankMesh.position.set(0, terrainHeight + HOVER_HEIGHT * 4, 0);
    state.velocity.set(0, 0, 0);
    respawnAllEnemyTanks();
    spawnPowerups();
    updateBossHealthUI();
    if (state.soundManager) {
      state.soundManager.setBossState(false);
      state.soundManager.setBoostState(false);
    }
    console.log("Game restarted!");
  }
  function updateParticles() {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const particle = state.particles[i];
      const data = particle.userData;
      particle.position.x += data.velocityX;
      particle.position.y += data.velocityY;
      particle.position.z += data.velocityZ;
      data.velocityY -= data.gravity;
      if (data.rotationX !== void 0) {
        particle.rotation.x += data.rotationX;
        particle.rotation.y += data.rotationY;
        particle.rotation.z += data.rotationZ;
      }
      data.age++;
      if (data.age >= data.maxAge) {
        scene.remove(particle);
        particle.geometry.dispose();
        particle.material.dispose();
        state.particles.splice(i, 1);
      }
    }
  }
  function eliminateAllEnemies() {
    let destroyedCount = 0;
    state.enemyTanks.forEach((enemy) => {
      if (!enemy.destroyed) {
        destroyEnemyTank(enemy);
        destroyedCount++;
      }
    });
    if (state.bossActive && state.boss && !state.boss.destroyed) {
      damageBoss(state.boss.health);
      destroyedCount++;
    }
    if (destroyedCount > 0) {
      handleEnemyDestroyed();
    }
    if (destroyedCount === 0) {
      console.log("No active enemies to eliminate.");
    } else {
      console.log(`Eliminated ${destroyedCount} enemy tank${destroyedCount === 1 ? "" : "s"}.`);
    }
    return destroyedCount;
  }
  function setGodMode(enabled = true) {
    state.godModeEnabled = !!enabled;
    if (state.godModeEnabled) {
      state.playerHealth = state.maxHealth;
      updateHealthUI();
    }
    console.log(`God mode ${state.godModeEnabled ? "ENABLED" : "DISABLED"}`);
    return state.godModeEnabled;
  }
  function showConsoleHelp() {
    const entries = [
      ["HeatWave.restartGame()", "Restart the current run"],
      ["HeatWave.toggleDebug()", "Toggle the debug panel"],
      ["HeatWave.toggleFPS()", "Toggle FPS counter"],
      ["HeatWave.getPlayerHealth()", "View current player health"],
      ["HeatWave.setPlayerHealth(value)", "Set player health (clamped to max)"],
      ["HeatWave.getEnemyCount()", "Alive enemies"],
      ["HeatWave.getCurrentLevel()", "Current level"],
      ["HeatWave.teleportPlayer(x, y, z)", "Teleport the hover tank"],
      ["HeatWave.getConfig()", "Snapshot of configurable values"],
      ["HeatWave.getDifficulty()", "Read current difficulty preset"],
      ["HeatWave.setDifficulty(name)", "Apply easy | normal | hard"],
      ["HeatWave.godMode(true/false)", "Toggle damage immunity"],
      ["HeatWave.killAllEnemies()", "Destroy every active enemy tank"],
      ["HeatWave.help()", "Display this list"]
    ];
    const lines = ["HeatWave Console Commands:"];
    entries.forEach(([command, description]) => {
      lines.push(` - ${command} - ${description}`);
    });
    const output = lines.join("\n");
    console.info(output);
    return output;
  }
  function init() {
    console.log("Initializing Heat Wave...");
    createGridFloor();
    createBuildings();
    createEnemyTanks();
    spawnBossIfNeeded();
    spawnPowerups();
    updateBossHealthUI();
    createSkybox();
    createFirstPersonWeapon();
    state.tankMesh = createTank();
    initPlayerControls({ restartGame });
    console.log("Tank initial position:", state.tankMesh.position);
    console.log("Terrain height at tank position:", getTerrainHeight(state.tankMesh.position.x, state.tankMesh.position.z));
    console.log("Enemy tanks created:", state.enemyTanks.length);
    setupAudioUnlockHandlers();
    window.addEventListener("resize", onWindowResize);
    initHUDCanvas();
    updateHealthUI();
    animate();
    console.log("Initialization complete!");
  }
  function animate(timestamp = performance.now()) {
    requestAnimationFrame(animate);
    analyzeMusicBass();
    const deltaSeconds = (timestamp - state.lastFrameTime) / 1e3;
    state.lastFrameTime = timestamp;
    state.accumulator = Math.min(state.accumulator + deltaSeconds, MAX_ACCUMULATED_TIME);
    while (state.accumulator >= FIXED_DT) {
      stepSimulation(FIXED_DT);
      state.accumulator -= FIXED_DT;
    }
    renderFrame();
  }
  function stepSimulation(dt) {
    if (!state.gameOver) {
      if (state.primaryFiring) {
        attemptWeaponFire("primary");
      }
      if (state.secondaryFiring) {
        attemptWeaponFire("secondary");
      }
      updatePlayerPhysics(dt);
      updatePowerupObjectives();
      checkPowerupCollisions();
      updateEnemyTanks();
      checkLevelProgress();
      updateBoss();
      checkPortalEntry();
      if (state.levelPortal && state.levelPortal.userData.animate) {
        state.levelPortal.userData.animate();
      }
    }
    updateProjectiles();
    updateParticles();
    updatePowerups();
    updateTimedPowerups();
    updateWeaponRig();
    updateEmissiveSurfaces();
  }
  function renderFrame() {
    updateFPS();
    updateAudioListener(camera);
    updateHealthUI();
    document.getElementById("info").textContent = `HEAT WAVE - Level ${state.currentLevel}`;
    updateDebugInfo();
    updateTransition();
    drawHUD();
    if (state.sunGroup && camera) {
      state.sunGroup.lookAt(camera.position);
    }
    let normalizedBassEnergy = 0;
    let isKick = false;
    if (state.musicPlayer && state.musicPlayer.initialized) {
      const rawBass = state.musicPlayer.getBassEnergy() || 0;
      normalizedBassEnergy = Math.min(1, Math.max(0, rawBass / 180));
      isKick = state.musicPlayer.isKick();
    }
    if (window.bassReactiveGrid && window.bassReactiveGrid.update) {
      const grid = window.bassReactiveGrid;
      const playerPos = state.tankMesh ? { x: state.tankMesh.position.x, z: state.tankMesh.position.z } : { x: 0, z: 0 };
      grid.update(isKick, normalizedBassEnergy, playerPos);
    }
    if (state.bassReactiveMeshes.size) {
      const resetScale = new THREE.Vector3(1, 1, 1);
      state.bassReactiveMeshes.forEach((mesh) => {
        if (!mesh || !mesh.material) return;
        const baseOpacity = mesh.userData?.baseOpacity ?? 1;
        const targetOpacity = Math.min(baseOpacity + normalizedBassEnergy * 0.4, 1);
        mesh.material.opacity += (targetOpacity - mesh.material.opacity) * 0.45;
        if (isKick && normalizedBassEnergy > 0.01) {
          const scalePulse = 1 + normalizedBassEnergy * 0.4;
          mesh.scale.set(scalePulse, scalePulse, scalePulse);
        } else {
          mesh.scale.lerp(resetScale, 0.2);
        }
      });
    }
    renderer.render(scene, camera);
  }
  window.HeatWave = {
    // Game control
    restartGame,
    help: showConsoleHelp,
    // Debug tools
    toggleDebug: toggleDebugMode,
    toggleFPS,
    // Game state access
    getPlayerHealth: () => state.playerHealth,
    setPlayerHealth: (health) => {
      state.playerHealth = clamp(health, 0, state.maxHealth);
      updateHealthUI();
    },
    getEnemyCount: () => state.enemyTanks.filter((t) => !t.destroyed).length,
    getCurrentLevel: () => state.currentLevel,
    getConfig: () => ({ ...config_default }),
    getDifficulty: () => state.currentDifficulty,
    setDifficulty: (preset, options) => setDifficulty(preset, options),
    godMode: (enabled = true) => setGodMode(enabled),
    killAllEnemies: () => eliminateAllEnemies(),
    // Utility functions
    teleportPlayer: (x, y, z) => {
      if (!state.tankMesh) {
        console.warn("HeatWave.teleportPlayer: Tank not initialized yet.");
        return;
      }
      const targetX = typeof x === "number" ? x : state.tankMesh.position.x;
      const targetZ = typeof z === "number" ? z : state.tankMesh.position.z;
      let targetY;
      if (typeof y === "number") {
        targetY = y;
      } else {
        const terrainY = getTerrainHeight(targetX, targetZ);
        targetY = terrainY + HOVER_HEIGHT * 2;
      }
      state.tankMesh.position.set(targetX, targetY, targetZ);
      state.velocity.set(0, 0, 0);
      console.log(`Teleported to (${targetX.toFixed(1)}, ${targetY.toFixed(1)}, ${targetZ.toFixed(1)})`);
    },
    // Music control
    playMusic: () => ensureMusicPlayerInitialized(true),
    stopMusic: () => {
      stopMusic();
      console.log("Music stopped");
    },
    setMusicVolume: (vol) => {
      setMusicVolume(vol);
      console.log("Music volume set to:", vol);
    },
    getMusicInfo: () => {
      const info = getMusicDebugInfo();
      if (!info) {
        console.log("Music player not initialized");
        return null;
      }
      return info;
    }
  };
  window.addEventListener("DOMContentLoaded", () => {
    init();
  });
})();
//# sourceMappingURL=game.bundle.js.map
