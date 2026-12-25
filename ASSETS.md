# Exact asset filenames

There were 13 texture manifests in the checkout, not 12; all 13 are included. There was one HDRI. The original checkout did not contain the referenced texture images; the exact Poly Haven CC0 2K maps were restored into `public/textures/`. The original manifests and HDRI at the repository root were not modified.

## HDRI

- `public/env/urban_street_03_2k.hdr` — 2048 × 1024, urban street at an overcast junction; used for both scene background and environment.

## Texture maps

All paths below are relative to the repository root. The `diff` maps are sRGB albedo, `nor_gl` are OpenGL normal maps, `ao` are ambient occlusion, `disp` are displacement, and `rough` are roughness. When supplied, `arm` packs ambient occlusion (R), roughness (G), and metallic (B). Each material also has a generated `preview.webp` in its folder; it is not a PBR map.

| Material | Exact map filenames (inside `public/textures/<material>/`) |
| --- | --- |
| `asphalt_01` | `asphalt_01_ao_2k.jpg`, `asphalt_01_diff_2k.jpg`, `asphalt_01_disp_2k.jpg`, `asphalt_01_nor_gl_2k.jpg`, `asphalt_01_rough_2k.jpg` |
| `asphalt_02` | `asphalt_02_ao_2k.jpg`, `asphalt_02_diff_2k.jpg`, `asphalt_02_disp_2k.jpg`, `asphalt_02_nor_gl_2k.jpg`, `asphalt_02_rough_2k.jpg` |
| `asphalt_pit_lane` | `asphalt_pit_lane_ao_2k.jpg`, `asphalt_pit_lane_arm_2k.jpg`, `asphalt_pit_lane_diff_2k.jpg`, `asphalt_pit_lane_disp_2k.jpg`, `asphalt_pit_lane_nor_gl_2k.jpg` |
| `brown_mud_dry` | `brown_mud_dry_ao_2k.jpg`, `brown_mud_dry_diff_2k.jpg`, `brown_mud_dry_disp_2k.jpg`, `brown_mud_dry_nor_gl_2k.jpg`, `brown_mud_dry_rough_2k.jpg` |
| `concrete_debris` | `concrete_debris_ao_2k.jpg`, `concrete_debris_arm_2k.jpg`, `concrete_debris_diff_2k.jpg`, `concrete_debris_disp_2k.jpg`, `concrete_debris_nor_gl_2k.jpg` |
| `concrete_wall_004` | `concrete_wall_004_ao_2k.jpg`, `concrete_wall_004_diff_2k.jpg`, `concrete_wall_004_disp_2k.jpg`, `concrete_wall_004_nor_gl_2k.jpg`, `concrete_wall_004_rough_2k.jpg` |
| `metal_grate_rusty` | `metal_grate_rusty_ao_2k.jpg`, `metal_grate_rusty_arm_2k.jpg`, `metal_grate_rusty_diff_2k.jpg`, `metal_grate_rusty_disp_2k.jpg`, `metal_grate_rusty_nor_gl_2k.jpg` |
| `pebble_embedded_pavement` | `pebble_embedded_pavement_ao_2k.jpg`, `pebble_embedded_pavement_arm_2k.jpg`, `pebble_embedded_pavement_diff_2k.jpg`, `pebble_embedded_pavement_disp_2k.jpg`, `pebble_embedded_pavement_nor_gl_2k.jpg` |
| `red_brick_03` | `red_brick_03_ao_2k.jpg`, `red_brick_03_diff_2k.jpg`, `red_brick_03_disp_2k.jpg`, `red_brick_03_nor_gl_2k.jpg`, `red_brick_03_rough_2k.jpg` |
| `roof_07` | `roof_07_ao_2k.jpg`, `roof_07_diff_2k.jpg`, `roof_07_disp_2k.jpg`, `roof_07_nor_gl_2k.jpg`, `roof_07_rough_2k.jpg` |
| `rusty_metal_grid` | `rusty_metal_grid_ao_2k.jpg`, `rusty_metal_grid_arm_2k.jpg`, `rusty_metal_grid_diff_2k.jpg`, `rusty_metal_grid_disp_2k.jpg`, `rusty_metal_grid_nor_gl_2k.jpg` |
| `sparse_grass` | `sparse_grass_ao_2k.jpg`, `sparse_grass_arm_2k.jpg`, `sparse_grass_diff_2k.jpg`, `sparse_grass_disp_2k.jpg`, `sparse_grass_nor_gl_2k.jpg` |
| `weathered_brown_planks` | `weathered_brown_planks_ao_2k.jpg`, `weathered_brown_planks_diff_2k.jpg`, `weathered_brown_planks_disp_2k.jpg`, `weathered_brown_planks_nor_gl_2k.jpg`, `weathered_brown_planks_rough_2k.jpg` |

## Character, actions, and vehicle

These files are tracked at the repository root and loaded automatically. The 16 actions are retargeted to James’s skeleton; the base GLB’s 0.033-second bind-pose clip is not displayed as an action.

- `Character James model-compressed.glb` — James base model (Meshopt + quantization).
- `Idle_compressed.glb` — Idle.
- `Start-Walking_compressed.glb` — Start Walking.
- `Fast Run.fbx` — Fast Run.
- `Jump.fbx` — Jump.
- `Fighting Idle.fbx` — Fighting Idle.
- `Punching.fbx` — Punching.
- `Roundhouse Kick.fbx` — Roundhouse Kick.
- `Dodging Back.fbx` — Dodging Back.
- `Hit Reaction.fbx` — Hit Reaction.
- `Left Turn.fbx` — Left Turn.
- `Right Turn.fbx` — Right Turn.
- `Falling.fbx` — Falling.
- `Falling To Landing.fbx` — Falling To Landing.
- `Climbing Up Wall.fbx` — Climbing Up Wall.
- `Climbing Down.fbx` — Climbing Down.
- `Knocked Out.fbx` — Knocked Out.
- `free_1975_porsche_911_930_turbo.glb` — 1975 Porsche 911 (930) Turbo, by [Lionsharp Studios](https://sketchfab.com/lionsharp), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); [original model](https://sketchfab.com/3d-models/free-1975-porsche-911-930-turbo-8568d9d14a994b9cae59499f0dbed21e). The runtime removes its authored ground-shadow plane to use the city’s dynamic shadows.

The Assets panel can import replacements. Procedural fallbacks remain available if an asset cannot load; see [README.md](README.md) for folder paths and supported formats.
