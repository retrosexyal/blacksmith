# Blacksmith progression architecture

```text
ForgeCompleted
      ↓
ProgressionService
      ↓
XP → level → skill points → skills
      ↓
ForgeModifiers snapshot
      ↓
next ForgeSession / TimingSystem
```

`BlacksmithProgression` is one versioned aggregate inside the main save. XP formula is deterministic and primarily follows order difficulty/material, then quality, PERFECT hits, and requirement completion. Early levels are quick; `xpForNextLevel(level)` grows smoothly without a hard maximum.

Six data-driven skills have stable machine IDs and capped ranks. `ProgressionService.createForgeModifiers()` is the only route from saved skills to gameplay. A forge session freezes those modifiers at order start. Regular orders use them; Daily Challenge uses the `disabled` policy for standardized competition.

Modifiers slightly widen GREAT/PERFECT timing, stabilize speed, soften miss penalty, or improve coins/XP. They never add passive quality after play and never grant automatic PERFECT. A `WeaponInstance` stores the finished performance and never depends on its current owner's level or skills.

Skills can be freely reset outside forging in v1. The public snapshot exposes only blacksmith level, not the skill tree. The model leaves room for future appearance and prestige without defining either as a current feature.
