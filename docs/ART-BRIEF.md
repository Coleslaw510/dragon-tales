# Dragon Tales — Art Brief (v1)

Everything I need from you to build the first playable slice. Generate in Gemini, attach the PNGs
here in chat, and I'll drop them straight into the build.

---

## 1. The style (paste this into every Gemini prompt)

> **Base style prompt — keep this identical every time:**
>
> Stylized 2.5D cartoon game art for a premium mobile city-builder. Clean bold dark outlines, soft
> painterly shading, saturated but slightly muted colors, chunky toy-like proportions, gentle rim
> light from the upper left, warm friendly mood. No text, no logos, no watermark. Isolated object,
> centered, filling about 80% of the frame. Fully transparent background, no ground plane, no cast
> shadow, no scenery.

Then add **one subject line** per item, e.g. `Subject: a cozy grass-and-earth dragon den.`

**Consistency trick:** keep one Gemini chat thread for the whole set. Paste the same base style
prompt, only change the subject line. After the island is done, attach the island as a reference
image for the rest so the palette stays locked.

**If Gemini refuses transparent backgrounds:** ask for a flat pure-white background (`#FFFFFF`)
instead and I'll key it out. Never a colored/gradient background, never a baked-in drop shadow —
I add shadows in-engine so everything sits correctly on the island.

---

## 2. Camera rule (this is the one thing that will break the game if it's wrong)

The island is painted **straight overhead** (top-down, like a map). Every building and dragon is
painted from a **high three-quarter angle, camera looking down at about 55 degrees, front of the
object facing the BOTTOM of the frame, no left/right rotation.**

So: a door faces the bottom of the image. You look slightly down onto the roof. No side-view
buildings, no 45-degree diamond rotation. If a building comes out side-on it can't be placed on the
island without looking wrong.

---

## 3. Batch 1 — build-blocking set

These unblock the actual playable slice. Sizes are the source size; I'll compress to WebP for the phone.

### A. The island (most important)

| File | Size | Notes |
|---|---|---|
| `island_main.png` | **4096 × 4096** (2048 if Gemini caps you) | The whole map, PNG |

Prompt subject: `Subject: a large floating island seen from directly above, grassy meadows, soft dirt paths, a small pond, scattered trees and rocks around the edges, irregular rocky coastline, nothing built on it — a completely empty buildable island.`

Requirements:
- **Empty.** No buildings, no dragons, no UI. I place everything.
- The grassy area should fill most of the frame with a wide open middle — that's my build zone.
- Coastline should stay inside the canvas with a margin (don't let the island touch the edges).
- Sea/void around it: either transparent, or a flat cartoon ocean — tell me which and I'll handle it.
- Square. Top-down. No perspective horizon.

### B. Buildings — 1024 × 1024 each, transparent PNG

| File | What it is |
|---|---|
| `bld_habitat_grass.png` | Dragon habitat: a cozy den — grassy mound, earthen cave mouth, a couple of perches/nests. Where dragons live and generate gold. |
| `bld_hatchery.png` | Hatchery: a small round stone-and-wood building with a domed roof and a big egg-shaped window. Where eggs incubate. |
| `bld_breeding_mountain.png` | Breeding mountain: a chunky rocky peak with a glowing cave mouth at the base. Where two dragons breed. |
| `bld_farm.png` | Farm: a small terraced field with rows of crops and a tiny wooden scarecrow or fence. Produces food. |
| `bld_temple.png` | Temple: a small stone shrine with a glowing gem on top. Used to level up dragons. |

All five must share the same scale logic: draw each one filling ~80% of the canvas, so a farm and a
mountain are *different* sizes in-world but each canvas is fully used. I'll set final in-world scale.

### C. Dragons — 1024 × 1024 each, transparent PNG

Baby/hatchling stage, cute and chubby, big eyes, standing, facing the camera (front toward the
bottom of the frame), wings out slightly, neutral happy pose. Full body, tail and wings inside frame.

| File | What it is |
|---|---|
| `dragon_ember.png` | Fire hatchling: small, round, orange-red scales, tiny horns, little flame-tipped tail. |
| `dragon_sprout.png` | Nature hatchling: mossy green, leaf-shaped ears, a sprout on its head. |
| `dragon_droplet.png` | Water hatchling: teal-blue, smooth glossy scales, fin-like ears, tiny bubble accents. |

### D. Eggs — 512 × 512, transparent PNG

| File | What it is |
|---|---|
| `egg_fire.png` | Warm orange-red egg with flame-ish markings. |
| `egg_nature.png` | Green egg with leaf/vine markings. |
| `egg_water.png` | Teal egg with wave markings. |

### E. UI icons — 256 × 256, transparent PNG

| File | What it is |
|---|---|
| `ui_coin.png` | Gold coin, chunky, slightly 3/4 tilted so it reads as 3D. |
| `ui_gem.png` | Faceted gem, blue-violet, sparkle highlight. |
| `ui_food.png` | Food: a chunky apple or a bread/meat bundle — pick what reads best at 40px. |
| `ui_xp.png` | XP star, warm gold, slightly beveled. |
| `ui_level_badge.png` | Circular level badge, ornate but clean, **empty center** — I'll draw the number on top. |

### F. Optional but nice — 512 × 512, transparent PNG

`deco_tree_a.png`, `deco_tree_b.png`, `deco_rock_a.png`, `deco_bush.png`

---

## 4. What I am NOT asking you for (I'll build these in code)

- Buttons, panels, cards, top bar, menus, timers, progress rings, tooltips
- Text and fonts
- Grid overlay, selection highlights, placement ghosts
- Shadows, particles, glow, water shimmer
- Animations (I'll do idle bob/breathe with code on the flat sprites for now)

That keeps your generation count low and keeps the UI looking clean instead of assembled from
mismatched pieces.

---

## 5. Naming and delivery

- Export **PNG**, attach the files directly in chat (not screenshots, not JPEG).
- Use the filenames above if you can — it saves me a guessing pass.
- If you generate several variants of one item, just say which is which (`dragon_ember_2.png` is fine).

**Do these first, in this order** — it lets me prove the look early instead of waiting on the whole set:

1. `island_main.png`
2. `bld_hatchery.png`
3. `dragon_ember.png`
4. `ui_coin.png` + `ui_gem.png`
5. Everything else

---

## 6. Batch 2 (later — don't do this yet)

More dragons and their adult stages, element variants of habitats (fire/water/nature/ice), a
market/store building, the breeding UI egg-reveal art, the game logo, app icon, and a title screen
background. We'll spec those once the slice is playable and we know the scale actually feels right.
