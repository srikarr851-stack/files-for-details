# Fieldwork — The Foundry City

A browser-based mini city built with Vite, Three.js 0.188, and `three-stdlib`. It includes a connected street grid, 15 buildings, a plaza, instanced foliage, HDRI image-based lighting, cached/updated shadows, SSAO, bloom, SMAA, a third-person character, and a drivable vehicle.

## Run

```bash
npm install
npm run dev
```

`npm run build` creates the production build. `npm test` runs a headless browser smoke test (Chromium is bundled through npm).

## Controls

- **WASD / arrows:** move or drive
- **Mouse drag:** look around
- **Shift:** sprint on foot; boost in the car
- **Space:** jump on foot; handbrake/drift in the car
- **V:** spawn a vehicle 5 m in front of the player and enter it
- **E:** enter a nearby vehicle or exit the current one
- **C:** toggle first-person view on foot
- **1–9:** play character actions
- **R:** reset; **H:** help; **F:** fullscreen

## Assets

The checkout contains `urban_street_03_2k.hdr` and 13 texture sets: `asphalt_01`, `asphalt_02`, `asphalt_pit_lane`, `brown_mud_dry`, `concrete_debris`, `concrete_wall_004`, `metal_grate_rusty`, `pebble_embedded_pavement`, `red_brick_03`, `roof_07`, `rusty_metal_grid`, `sparse_grass`, and `weathered_brown_planks`. The original checkout had glTF references but no JPG maps; the exact CC0 Poly Haven maps were restored from the `zuujis-cc0` GitHub mirrors and optimized at 2K. The optional restoration script is `scripts/restore-textures.py`. The [exact HDRI and texture filename inventory](ASSETS.md) lists all 65 restored maps.

The repository includes **Character James model-compressed.glb**, **16 action files**, and **free_1975_porsche_911_930_turbo.glb**. They load automatically from the repository root; the app also supports Meshopt-compressed GLB files and retargets the Mixamo action filenames to James’s skeleton. Procedural fallbacks remain available if an asset cannot load. The exact model and action filenames and Porsche attribution are listed in [ASSETS.md](ASSETS.md).

Use the top-bar Assets button to replace assets, or place additional files in:

- `public/models/james/` — James base model
- `public/animations/` — separate action files
- `public/models/car/` — vehicle model

GLB, GLTF, FBX, OBJ, and BVH action files are supported. Select the model together with external `.bin`, `.mtl`, and texture files when using the importer. The app automatically discovers model/action files in `public/models/`, `public/animations/`, and at the repository root. The Assets panel also includes rotation controls for imported model orientation.

## Rendering

The renderer uses ACES tone mapping at exposure 1.0, HDRI environment/background, a 2048×2048 PCF shadow map, 16-sample SSAO, subtle Unreal Bloom (threshold 0.85, strength 0.3), SMAA, and exponential fog. Static geometry is batched by material; foliage, markings, skid marks, and smoke are instanced. Physics runs independently at a fixed 60 Hz, and render resolution adapts on slower GPUs.
