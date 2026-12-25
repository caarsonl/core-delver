# Core Delver

A handcrafted 2D action platformer taking you from the sunlit **Surface Camp** down through five distinct geological strata to the **Molten Core of the Earth** (`0m → 3,000m`).

## Features

- **5 Interconnected Underground Biomes**
  1. **Surface Camp** (`0m–349m`) — Sunlit cliffs, camp tent, mine headframe, entry shaft, and hidden Pneumatic Drill.
  2. **Upper Caverns** (`350m–949m`) — Brick arches, wooden galleries, burrowing moles, cave bats, and the Crystal Blaster.
  3. **Crystal Grotto** (`950m–1,649m`) — Glowing azure quartz vaults, Crystal Golems, and the Frost-Crystal Blade.
  4. **Volcanic Mantle** (`1,650m–2,449m`) — Basalt ledges over bubbling lava rivers, Magma Slimes, Lava Salamanders, and the Magma Cannon.
  5. **The Molten Core** (`2,450m–3,000m`) — Colossal core arena guarded by the **3-phase Core Golem** boss!
- **5 Distinct Weapons**: Iron Pickaxe, Pneumatic Drill, Crystal Blaster, Frost-Crystal Blade, and Magma Cannon.
- **6 Animated Enemy Types**: Cave Bat, Burrowing Mole, Crystal Golem, Magma Slime, Lava Salamander, and Core Golem Boss.
- **Collectibles & Upgrades**: Gold Nuggets, Gems, Heart Vessels, **8 Ancient Relics**, and Field Upgrade Anvils (Damage, Max HP, Core Battery, Thrust Boots Double-Jump, Halogen Lamp).
- **Main Menu & Full Save System**: 3 independent save slots, auto-save on checkpoints/chests/upgrades/relics, manual Save button, plus JSON Export/Import backup.
- **Phone, iPad & Desktop Compatible**: Responsive camera zoom, safe-area inset handling, PWA manifest (`Add to Home Screen`), and multi-touch virtual controls (auto-shown on touch devices and toggleable anytime).
- **Procedural Web Audio**: Synthesized SFX for every weapon, pickup, rock break, boss attack, plus biome-reactive subterranean ambience.

## Controls

| Action | Keyboard | Touch (Phone / iPad) |
| --- | --- | --- |
| Move | `A`/`D` or `←`/`→` | Bottom-left `◀` `▶` buttons |
| Jump / Double Jump* | `W` / `Space` / `↑` | `JUMP` button |
| Climb Ladder / Drop | `W`/`S` or `↑`/`↓` | `▲` / `▼` arrows (brighten near ladders) |
| Attack / Mine | `J` / `Z` / Left Click | `ATK` button |
| Dash (i-frames) | `K` / `X` / `Shift` | `DASH` button |
| Switch Weapon | `1–5` / `Q` `E` / Scroll | Tap Weapon Bar slot |
| Anvil / Interact | `F` / `Enter` | On-screen prompt button |
| Pause & Save | `P` / `Esc` | `⏸` button |

*\*Double Jump unlocks via the **Thrust Boots** upgrade at any Field Anvil.*

## Run Locally

No build step required — pure HTML5, CSS3, and ES6 Modules:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## GitHub Pages

Enable **Settings → Pages → Deploy from branch (`main` / root)** to play live on desktop, iPhone, or iPad!
