# Heat Wave - Hover Tank Combat

A 3D first-person tank combat game built with Three.js featuring vaporwave aesthetics, procedural terrain, and enemy AI.

## 🎮 How to Play

### Controls
- **W/A/S/D**: Movement (W = Forward, S = Backward, A = Left, D = Right)
- **Space**: Jump
- **Shift**: Boost
- **Mouse**: Aim
- **Left Click**: Shoot
- **F3**: Toggle Debug Panel
- **F4**: Toggle FPS Counter

### Objective
Destroy enemy hover tanks to advance through levels. When 75% of enemies are destroyed, a portal spawns - enter it to advance to the next level with tougher enemies.

## 📁 File Structure

```
Heat Wave/
│
├── index.html          # New organized HTML file (use this!)
├── heat-wave.html      # Original single-file version (also works)
│
├── css/
│   └── styles.css      # All game styles
│
└── js/
    ├── config.js       # Game configuration (tune gameplay here!)
    └── game.js         # Main game logic
```

## 🚀 Getting Started

### Option 1: New Multi-File Structure (Recommended)
Open `index.html` in your web browser. This version uses separate CSS and JS files for better organization.

### Option 2: Original Single File
Open `heat-wave.html` in your web browser. Everything is in one file (includes all the latest fixes).

### Option 3: Quick Launch
On Windows, double-click `launch-heat-wave.bat` to automatically open the recommended `index.html` (falls back to `heat-wave.html` if `index` is missing).

**Note:** Both files have the bug fixes applied and work identically!

## 🐛 Bug Fixes & Features

### 1. Enemy Tank Shields Not Disappearing ✅ FIXED
**Problem:** Orange glow spheres around enemy tanks remained visible after tanks were destroyed.

**Solution:**
- Added `glow` property to enemy tank objects to track the shield mesh
- Properly dispose of glow geometry and material when tank is destroyed
- Clean up glows during respawn/level transitions

**Files Modified:**
- `heat-wave.html`: Lines 1028, 1948-1953, 1065-1069
- `js/game.js`: Same fixes applied

### 2. Sun Rendering from Angles ✅ FIXED
**Problem:** The vaporwave sun in the background looked distorted or disappeared when viewed from certain camera angles.

**Solution:**
- Created a `THREE.Group` to contain all sun elements (sun disc, scan lines, glow layers, rays)
- Implemented billboard behavior: sun group rotates to always face the camera each frame
- Adjusted relative positions of sun elements within the group

**Files Modified:**
- `heat-wave.html`: Lines 324 (sunGroup variable), 1110-1206 (sun group creation), 2569-2572 (billboard update)
- `js/game.js`: Same fixes applied

### 3. Randomized Terrain & Enemy Placement ✨ NEW FEATURE
**What's New:** Each level now has completely different terrain and enemy positions!

**Features:**
- **Randomized Terrain**: Hills, ridges, and valleys generate differently each level
- **Randomized Enemy Positions**: Enemy tanks spawn at different locations every level
- **Randomized Buildings**: Building placement regenerates with each new terrain
- **Seeded Generation**: Uses level-based seeds for reproducible but varied terrain

**How It Works:**
- When you enter the portal to advance levels, the entire world regenerates
- Terrain uses procedural noise with randomized hill positions (8-13 hills per level)
- Random ridge lines connect hills for interesting terrain features (2-4 ridges)
- Enemy positions ensure minimum spacing (80 units apart, 100 units from spawn)
- Buildings regenerate on flat areas of the new terrain

**Files Modified:**
- `generateHeightmap()`: Now accepts seed parameter, uses seeded random for hills/ridges
- `createEnemyTanks()`: Generates random positions instead of using hardcoded array
- `startNextLevel()`: Clears and regenerates terrain, buildings, and enemies
- Added `clearTerrain()` and `clearBuildings()` functions for cleanup

## 🎨 Developer Features

### 4. Boss Arenas & Powerups
**What's New:** Every third level now culminates in a boss encounter complete with an on-screen health bar and collectible powerups sprinkled throughout the arena.

**Highlights:**
- **Boss Rotation**: Levels 3, 6, 9, ... spawn a hovering mega-tank that must be defeated before the exit portal unlocks.
- **Health Bar UI**: A neon boss bar appears under the HUD so you always know how close you are to victory.
- **Bespoke Arenas**: Boss fights now occur on purpose-built discs with radial cover and atmospheric neon lane strips, so difficulty spikes feel curated instead of random.
- **Guided Lanes**: Every biome now spawns color-coded “hard/soft cover” lanes and fog hues to subtly steer you toward objectives.
- **Powerup Objectives**: Capture pads mid-level to spawn different powerups (heal, shield, overdrive, spread-shot) rather than finding passive pickups.

### 5. Enemy Archetypes & Boss Phases
**What's New:** Battlefield encounters now mix multiple AI archetypes and multi-phase bosses for richer combat beats.

**Highlights:**
- **Snipers, Dashers, Supports**: Long-range snipers, rush-down dashers, and shielding supports spawn based on biome lanes so encounters feel bespoke.
- **Support Shields**: Support units pulse barriers onto nearby allies, reducing your bullet damage until you purge the caster.
- **Boss Phases**: Bosses rotate through burst volleys, spiral barrages, cone lasers, and minion summons with clear neon telegraphs so you can read each pattern.
- **Combat Readability**: Player and enemy weapons now sport unique trails, glows, Doppler-style audio, and weapon recoil so you can instantly read incoming threats.

### Debug Panel (F3)
Press F3 to toggle the debug panel showing:
- Player position and velocity
- Terrain height under player
- Enemy count (alive/total)
- Projectile and particle counts
- Current level
- Portal status

### FPS Counter (F4)
Press F4 to toggle the FPS counter (calculates average over 60 frames)

### Browser Console API
Open your browser's developer console and type `HeatWave.help()` to see all available commands.

#### Useful Commands:
```javascript
// Game Control
HeatWave.help()                 // List available commands
HeatWave.restartGame()          // Restart the game
HeatWave.toggleDebug()          // Toggle debug panel
HeatWave.toggleFPS()            // Toggle FPS counter

// Game State
HeatWave.getPlayerHealth()      // Get player health
HeatWave.setPlayerHealth(150)   // Set player health
HeatWave.getEnemyCount()        // Get alive enemy count
HeatWave.getCurrentLevel()      // Get current level

// Utilities
HeatWave.teleportPlayer(x,y,z)  // Teleport to coordinates
HeatWave.getConfig()            // View current config snapshot

// Difficulty & Cheats
HeatWave.getDifficulty()        // View current preset
HeatWave.setDifficulty('hard')  // Apply easy | normal | hard
HeatWave.godMode(true)          // Toggle invincibility
HeatWave.killAllEnemies()       // Destroy all enemies
```

#### Examples:
```javascript
// Instant help menu
HeatWave.help()

// Make yourself invincible
HeatWave.godMode(true)

// Teleport to high altitude
HeatWave.teleportPlayer(0, 100, 0)

// Drop the difficulty mid-run
HeatWave.setDifficulty('easy')

// Clear the arena
HeatWave.killAllEnemies()
```

### Tooling & CLI
- `npm run lint` runs ESLint across the `js/` sources.
- `npm run test` executes the deterministic terrain unit tests via Node's built-in runner.
- `npm run inspect-seed [seed]` prints quick biome stats so designers can review specific seeds without launching the game.

## ⚙️ Configuration

All game parameters are centralized in `js/config.js` for easy tuning:

### Movement Settings
```javascript
TANK_SPEED: 0.055           // Base movement speed
JUMP_FORCE: 0.35            // Jump strength
BOOST_MULTIPLIER: 2.5       // Speed multiplier when boosting
GRAVITY: 0.008              // Gravity strength
HOVER_HEIGHT: 1.5           // Height above terrain
```

### Combat Settings
```javascript
PLAYER_HEALTH: 150          // Starting player health
FIRE_RATE: 333              // Milliseconds between shots
ENEMY_DAMAGE: 5             // Damage from enemy projectiles
```

### Difficulty Settings
```javascript
DIFFICULTY_PRESET: 'normal' // easy | normal | hard (scales player/enemy survivability)
```

### Enemy Settings
```javascript
ENEMY_HEALTH: 2                     // Starting enemy health
ENEMY_DETECTION_RANGE: 300          // How far enemies can detect player
ENEMY_FIRE_RATE_MIN: 3000           // Minimum time between enemy shots
ENEMY_FIRE_RATE_MAX: 5000           // Maximum time between enemy shots
```

### Boss Settings
```javascript
BOSS_HEALTH: 800            // Base boss health
BOSS_FIRE_RATE: 1500        // Milliseconds between boss shots
BOSS_PROJECTILE_SPEED: 3.4  // Boss projectile speed
BOSS_DAMAGE: 15             // Damage per boss projectile
```

### Powerup Settings
```javascript
POWERUP_COUNT: 4            // Powerups spawned per level
POWERUP_HEAL_AMOUNT: 35     // Health restored per pickup
```

### World Settings
```javascript
GRID_SIZE: 600              // Arena size
BUILDING_COUNT: 150         // Number of buildings
HEIGHT_SCALE: 10.0          // Terrain height multiplier
RIDGE_LENGTH_MIN: 120       // Shortest ridge length (world units)
RIDGE_LENGTH_MAX: 260       // Longest ridge length
RIDGE_WIDTH_MIN: 20         // Minimum ridge width
RIDGE_WIDTH_MAX: 45         // Maximum ridge width
RIDGE_SEGMENTS: 30          // Segments per ridge (controls smoothness)
```

### Rendering Settings
```javascript
CAMERA_FOV: 75              // Field of view
CAMERA_NEAR: 0.1            // Near clipping plane
CAMERA_FAR: 4000            // Far clipping plane (prevents sun clipping at long distances)
MOUSE_SENSITIVITY: 0.002    // Pointer-lock camera sensitivity
```

## 🎨 Code Organization

The codebase is organized into clear sections:

### JavaScript Structure
1. **Configuration & Constants** - All tunable parameters
2. **Game State Management** - Variables tracking game state
3. **Developer Tools & Debugging** - Debug panel, FPS counter
4. **Audio System** - Web Audio API sound effects
5. **THREE.JS Scene Setup** - Renderer, camera, lighting
6. **Terrain Generation System** - Procedural heightmap generation
7. **Utility Functions** - Reusable helper functions
8. **World Generation** - Buildings, terrain mesh
9. **Enemy AI & Spawning** - Enemy tank creation and behavior
10. **Visual Effects & Skybox** - Vaporwave sun, skybox
11. **Player Tank & Weapon** - First-person weapon model
12. **Mouse & Camera Controls** - Pointer lock, aiming
13. **Input Handling** - Keyboard and mouse events
14. **Combat System** - Projectiles, collisions, effects
15. **Enemy AI Behavior** - Targeting, shooting logic
16. **Level System** - Portal spawning, level progression
17. **Physics & Movement** - Hover mechanics, terrain following
18. **Game Initialization** - Scene setup
19. **Main Animation Loop** - Game loop
20. **Global API** - Console debugging commands

## 🛠️ Future Development Tips

### Adding New Features
1. **New Weapons**: Modify `fireProjectile()` function
2. **New Enemy Types**: Extend `createEnemyTanks()`
3. **Power-ups**: Add collision detection in `updatePhysics()`
4. **New Levels**: Modify terrain generation in `generateHeightmap()`

### Performance Optimization
- Use the FPS counter (F4) to monitor performance
- Reduce `BUILDING_COUNT` in config if framerate drops
- Lower `HEIGHTMAP_RESOLUTION` for simpler terrain

### Debugging
- Use F3 to see real-time game state
- Check browser console for logs
- Use `HeatWave.` commands for testing specific scenarios

## 📝 Technical Details

### Technologies Used
- **Three.js r128**: 3D rendering engine
- **Web Audio API**: Procedural sound effects
- **Vanilla JavaScript**: No frameworks
- **HTML5 Canvas**: Rendering target

### Key Features Implemented
- ✅ Procedural terrain with multi-octave noise
- ✅ Hover tank physics with terrain following
- ✅ Enemy AI with detection, tracking, and firing
- ✅ Level progression system
- ✅ Particle effects for impacts and explosions
- ✅ Billboard sun with vaporwave aesthetic
- ✅ First-person weapon with crosshair
- ✅ Building collision detection
- ✅ Health system and game over state
- ✅ Developer debug tools

## 📄 License

This is a personal project. Feel free to modify and experiment!

## 🎮 Have Fun!

Enjoy blasting enemy hover tanks in this retro-futuristic vaporwave arena!

Press F3 for debug info, F4 for FPS, and check the console for `HeatWave.help()`
