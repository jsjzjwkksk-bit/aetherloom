# Aetherloom — نسج العوالم (Living World Sandbox)

A top-down 2.5D HD-2D living world survival, crafting, building, and boss-battle sandbox built in **Godot Engine 4.7.2** (`godot-aetherloom/`), alongside the original **React + TypeScript + Canvas** web version (`src/`).

---

## Godot 4.7.2 Edition (`godot-aetherloom/`)

### Highlights
- **HD-2D Top-Down 2.5D Visuals:** Crisp pixel-art atlases (`creatures_5x5.png`, `creatures_extra_5x5.png`, `props_env_4x3.png`, `items_icons_5x5.png`), `y_sort_enabled` depth ordering, wind-sway foliage shader, animated water shimmer shader, and dynamic Day/Sunset/Night lighting (`CanvasModulate` + `PointLight2D` + night fireflies + weather rain).
- **Multi-Biome Living World (2400×1600):** Sunlit Meadow & Enterable Cottage (with smooth roof cutaway & bed sleep), Deep Pine Forest, Sparkling River & Timber Bridges, Crystal & Iron Highlands, Ancient Aether Ruins, and 3 Dimensional Portals.
- **Realistic Harvesting & Game Feel:** Micro-hitstop, directional tree wobble, flying leaf/wood-chip particles, gravity-accelerated falling trees leaving cut stumps, ore shattering, and bouncing magnetic item drops.
- **Expanded Ecosystem & Boss AI:** 9 animated species (Deer, Fox, Sheep, Wild Rabbit, Wild Boar, Timber Wolf, Shadow Goblin, Ancient Moss Golem, and the multi-phase **Ancient Aether Wraith Boss** with telegraphed shockwaves & Boss Health Bar) plus ambient songbirds.
- **Survival, Crafting, Building & 3 Difficulties:**
  - **Difficulties:** Peaceful (`هادئ`), Normal (`عادي`), Hard (`قاسٍ`).
  - **25 Items & 16 Recipes:** Tools, weapons, armor, campfire cooking, potions, torches, timber walls, stone floors, and storage chests.
  - **Built-in Procedural SFX** (`audio_sfx.gd`) & **JSON Save/Load** (`save_manager.gd`).
  - **Arabic-First UI** (`العربية` + English toggle) with 9-slot Hotbar, 27-slot Backpack, Crafting Modal, and Live Minimap.

### Running the Godot Project
1. Install **Godot Engine 4.7+** (Standard Edition, `GL Compatibility` supported).
2. Open Godot Project Manager → click **Import** → select `godot-aetherloom/project.godot`.
3. Press **`F5`** to play (`scenes/main.tscn`).

### Controls
- `WASD`: Move | `Shift`: Sprint | `Space`: Dodge Roll
- `Left-Click` / `F`: Attack / Chop Trees / Mine Ore
- `Right-Click` / `B` / `Q`: Eat Food / Equip Armor / Place Structure
- `1–9`: Select Hotbar Slot | `I` / `Tab`: Backpack | `C`: Crafting & Campfire Cooking
- `E`: Sleep in Cottage Bed / Interact | `N`: Toggle Day/Night | `R`: Toggle Rain | `F5`: Quick Save | `Esc`: Pause Menu

---

## Web Edition (`src/`)

```bash
npm install
npm run dev
```

Build & test:
```bash
npm run lint
npm run build
```
