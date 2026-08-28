# Procedural Forging Architecture

The renderer is intentionally downstream of gameplay state:

```text
WeaponBlueprint
      ↓
MutableForgeGeometry  ← strike(zone, grade)
      ↓
WeaponDNA             ← finalized once per completed ForgeSession
      ↓
WeaponInstance
      ↓
Canvas Path2D WeaponRenderer
```

## Blueprint and recognizability

`WEAPON_BLUEPRINTS` is the source of truth for anatomy, strike-zone order, canonical archetypes, safe fixed-point parameter ranges, and recognizability constraints. Every weapon has at least three archetypes. DNA parameters may vary only inside their archetype ranges, so identity is protected before cosmetic variation is applied.

Required anatomy is explicit: swords and daggers have a continuous point/blade/guard/grip/pommel stack; axes have bit/edge/beard/cheek/eye/poll/handle; hammers have face/cheek/eye/peen/handle; spears have point/blade/shoulder/socket/shaft; shields have rim/body/boss/grip. Handles and shafts are rendered behind their head, then visibly enter the eye/socket.

## Mutable forging

A `ForgeSession` creates one `MutableForgeGeometry` and one seed before the first strike. Each strike is assigned to a blueprint zone. PERFECT, GREAT and GOOD converge that local state toward the ideal at different rates. MISS adds a bounded deterministic local error. Later successful strikes reduce that error. The active canvas is redrawn after each strike.

The session owns a snapshot of progression modifiers; DNA never reads current progression state. Daily Challenge can therefore keep its disabled skill policy while producing the same deterministic item pipeline.

## Compact WeaponDNA

DNA v2 contains:

- `a`: canonical archetype index;
- `p`: eight fixed-point silhouette-safe parameters;
- `e`: six bounded signed local deviations.

It is stored inside `WeaponInstance`, included in public showcase snapshots, and migrated deterministically for legacy items from `(weaponType, seed, quality)`. Rendering never calls `Math.random()`. Reload, Collection, Result Screen, public profiles, leaderboard showcases and future trading all use the same stored DNA.

## Rendering

`WeaponRenderer` uses Canvas `Path2D` with Bézier curves. Quality is represented by limited taper and symmetry deviations already encoded in DNA; it never changes the item's numeric quality. A silhouette mode removes all gradients and detail lines for recognizability review.

## Weapon Laboratory

In a development build, open `/?lab=1`. The laboratory exposes weapon type, archetype, material, seed, quality, grid size (20–50), silhouette mode, and all DNA parameters. It is excluded from normal navigation and is unavailable in production builds.
