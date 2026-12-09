# AI_CONTEXT.md — Quick Handoff for `godot-aetherloom/`

> Read `../STATE.md` (concise status) and `../README.md` (full game design & tables) first before scanning source files.

## Essential Local Setup & Verification Commands (Windows PowerShell 5.1)
- **Godot Binary:** `E:\New folder (2)\Godot_v4.7.2-stable_win64.exe` (`4.7.2.stable`, `GL Compatibility` on `Intel HD Graphics 4000 / ANGLE`).
- **Register new `class_name` scripts or PNG assets:**
  ```powershell
  powershell -ExecutionPolicy Bypass -File "e:\New folder\godot-aetherloom\tools\godot.ps1" -Action import
  ```
- **Headless compile & scene boot check (must print `AETHERLOOM_FULL_2D_OK=true`):**
  ```powershell
  powershell -ExecutionPolicy Bypass -File "e:\New folder\godot-aetherloom\tools\godot.ps1" -Action check
  ```
- **Capture real GPU verification screenshots (exits cleanly after 5 frames):**
  ```powershell
  Start-Process -FilePath "E:\New folder (2)\Godot_v4.7.2-stable_win64.exe" -ArgumentList "--path `"e:\New folder\godot-aetherloom`" -- `"--snapshot-final=<out_dir>`"" -Wait -PassThru
  ```

## Sprite Atlas Cell Maps (All Transparent PNGs in `assets/sprites/`)
- `creatures_5x5.png` (5×5): Row 0 Hero, Row 1 Deer, Row 2 Wolf, Row 3 Fox, Row 4 Sheep.
- `creatures_extra_5x5.png` (5×5): Row 0 Rabbit, Row 1 Boar, Row 2 Shadow Goblin, Row 3 Moss Golem, Row 4 Ancient Aether Wraith Boss.
- `props_env_4x3.png` (4×3):
  - Row 0: `oak`, `pine`, `apple_tree`, `stump`
  - Row 1: `cottage`, `iron_rock`, `crystal_rock`, `ruin_pillar`
  - Row 2: `campfire`, `workbench`, `chest`, `berry_bush`
- `items_icons_5x5.png` (5×5): Mapped 1-to-1 to `GameData.ITEMS` (`scripts/game_data.gd`).

## Hard Constraints (Do Not Break)
1. **Perspective Lock:** Keep Top-Down 2.5D Orthographic (`Camera2D`, `y_sort_enabled = true`, `Nearest` filter).
2. **GPU Budget:** Keep `GL Compatibility` friendly (lightweight shaders, `CanvasModulate` + `PointLight2D`, no heavy Forward+ features).
3. **Arabic UI:** Keep `ui_manager.gd` using `SystemFont` fallback for crisp Arabic HarfBuzz shaping without committing proprietary `.ttf` files.
4. **Zero Unverified Claims:** Run `godot.ps1 -Action check` after every GDScript change; never assume GUI windows launched from background shells are visible to the user.
