# Yandex Games submission checklist

## Names

RU: **Кузница: Идеальный Удар**  
EN: **Forge: Perfect Strike**

## Short descriptions

RU: Лови идеальный момент, выковывай уникальное оружие и развивай свою фэнтезийную кузницу.  
EN: Master perfect timing, forge unique weapons, and grow your fantasy workshop.

## Full description RU

Станьте мастером кузни в динамичной игре на чувство ритма. Нажимайте, когда маркер входит в центр шкалы, собирайте серии идеальных ударов и создавайте уникальные мечи, топоры, щиты и другие изделия. Каждый предмет получает собственный облик и ID. Заполняйте каталог, храните лучшие экземпляры, развивайте навыки кузнеца, ставьте рекорды и выполняйте новый заказ каждый день. Полностью поддерживаются телефон, компьютер и телевизионный пульт.

## Full description EN

Become a master smith in a fast timing game. Strike as the marker reaches the center, chain perfect hits, and forge unique swords, axes, shields, and more. Every item has its own identity and procedural appearance. Complete the catalog, treasure your finest pieces, develop smithing skills, beat records, and take on a new daily order. Fully supports touch, keyboard, mouse, and TV remotes.

## Controls

- Desktop: Space, Enter, arrows, or mouse click to strike. Arrows + Enter in menus; Escape/Backspace goes back.
- Mobile: tap the large forge area or STRIKE button.
- TV: arrows navigate menus; OK activates. During forging, OK or any arrow strikes. Back opens pause or exit confirmation.

## Leaderboards

Create numeric, descending, zero-decimal leaderboards:

1. `best_forge_score`
2. `forge_collection_rating`

The latter adds `10000 + bestQualityBps` per opened catalog slot. Worse duplicates never reduce it. Compact public collection data is stored in `extraData`.

## Monetization

Fullscreen ads between orders and optional rewarded ads for result coins. No IAP. Enable both formats in the Advertising section.

## Archive

Run `npm run build`, then ZIP the **contents** of `dist/`; `index.html` must be at ZIP root.

## Final moderation checklist

- [ ] Mobile portrait around 390 × 844 and mobile landscape
- [ ] Desktop and TV/4K safe margins
- [ ] Arrow focus, OK, Back/HISTORY_BACK, and EXIT confirmation
- [ ] Collection Catalog/Treasury and Mastery usable without mouse
- [ ] Public mock profiles locally and real `extraData` profiles in draft
- [ ] Audio pauses on hidden tab, platform pause, and ads
- [ ] Startup ad pause/resume
- [ ] Loading overlay removed before `LoadingAPI.ready()`
- [ ] Gameplay start/stop exactly matches active forging
- [ ] Player cloud save/load and local fallback
- [ ] Both leaderboards, authorization fallback, and rate limits
- [ ] Reward only from rewarded `onRewarded`
- [ ] RU/EN, resize, orientation change, restart, Daily, and pause/resume
- [ ] SDK failures never produce a blank screen
- [ ] Uploaded draft console and SDK debug panel are clean

Real advertising, cloud synchronization, account selection, leaderboard permissions, startup ads, and TV platform events require final verification inside the Yandex Games draft.
