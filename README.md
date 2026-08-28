# Forge: Perfect Strike / Кузница: Идеальный Удар

A polished one-button HTML5 game for Yandex Games: timing-based forging, unique procedural weapons, a 36-slot catalog and treasury, blacksmith levels and skills, Daily Challenge, upgrades, two leaderboards, and public collection showcases.

## Development

```bash
npm install
npm run dev
```

Local development uses `localStorage`, browser language, mock public profiles, and safe no-op advertising/cloud fallbacks when the Yandex SDK is absent.

## Tests

```bash
npm run test
```

Tests cover timing, grades, basis-point quality, score, daily determinism, progression, skill modifiers, weapon identity, deterministic cosmetics, catalog aggregation, collection rating, public snapshot encoding/validation, and migrations.

## Production

```bash
npm run build
```

Output is written to `dist/`. ZIP the **contents of `dist/`**, not the directory itself, so `index.html` is at the archive root.

## Preview

```bash
npm run preview
```

## Yandex Games

Select Desktop, Mobile, Tablet, and TV. The production wrapper uses current Game Ready and gameplay markup, device information, platform pause/resume, Player cloud data, ads, leaderboards, and TV `HISTORY_BACK` / `EXIT` events. Local runs remain fully playable without SDK initialization.

Create two numeric, descending, zero-decimal leaderboards:

- `best_forge_score` — skill/high score.
- `forge_collection_rating` — monotonic catalog strength.

Both boards can carry the compact, versioned public collection snapshot in `extraData`. The parser treats it as untrusted input. No authorization is forced at startup; SDK availability and authorization errors never block play.

Enable fullscreen and rewarded ads in the console. Interstitials occur only between every four regular orders. Rewarded video is optional on the result screen and awards coins only from `onRewarded`.

### Localization

Open Settings to switch RU / EN. A manual choice is saved; otherwise `ysdk.environment.i18n.lang` is used, with browser-language fallback locally.

### TV controls

Menus: arrows move focus, Enter/OK activates, Back returns or opens exit confirmation. Forging: Enter/OK or any arrow performs the single STRIKE action. All Collection, Mastery, leaderboard, and public showcase flows are keyboard/remote accessible.

See [YANDEX_SUBMISSION.md](./YANDEX_SUBMISSION.md) for the release checklist and [docs/COLLECTION_ARCHITECTURE.md](./docs/COLLECTION_ARCHITECTURE.md) / [docs/PROGRESSION_ARCHITECTURE.md](./docs/PROGRESSION_ARCHITECTURE.md) for domain boundaries.
