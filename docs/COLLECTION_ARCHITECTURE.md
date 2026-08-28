# Collection architecture

## Current v1

```text
Game / Forge result
        ↓
CollectionRepository (domain boundary)
        ↓
SaveCollectionRepository
        ↓
SaveManager
        ↓
localStorage + Yandex Player Data
```

Every forge creates exactly one `WeaponInstance`. Identity is a UUID; quality is integer basis points; procedural appearance is derived only from `weaponType`, `material`, `seed`, and `appearanceVersion`. Creator provenance is immutable. `OwnershipRecord` separately describes the current owner, acquisition type, and local lock.

The normalized `CollectionState` stores weapons and ownership by weapon ID. Catalog is a rebuildable projection: 36 stable slots in `materialIndex * 6 + weaponTypeIndex` order. Collection rating is monotonic: every opened slot contributes `10000 + bestQualityBps`; poor duplicates cannot reduce it.

Public flow:

```text
CollectionRepository
        ↓
PublicCollectionSnapshotV1
        ↓
PublicProfileCodec (compact, validated JSON)
        ↓
Yandex leaderboard extraData
        ↓
PublicProfileProvider
        ↓
Leaderboard / Public Collection UI
```

Only level and collection showcase data are public. Coins, skills, settings, ads, device data, ownership records, and private history are excluded. All incoming `extraData` is untrusted and version/type/range validated. Local mode supplies mock public profiles.

Trading is intentionally not implemented in v1. Locked items cannot be salvaged; best-in-slot and PERFECT items are protected. Inventory is capped at 140 without silent deletion.

## Future server-authoritative trading

```text
Game UI → CollectionService → ServerCollectionRepository → Backend → Database
TradingService → Backend → atomic ownership transfer
```

Creating tradable items, assigning serial numbers, changing owners, gifts, and trades must be backend-validated and atomic. The client must never be able to assert a new owner. Renderer, `WeaponInstance`, Catalog/Treasury UI, item details, quality, materials, and public screens remain reusable; repository, ownership source, synchronization, and provider implementations change.
