# UI design map

How the app organises packs, sections, theory and tests. Keep this file in sync when a screen stops following the shared contract.

## Screens and flows

```mermaid
flowchart TD
  NAV["Sidebar / bottom nav"] --> LIB["/library — installed and available packs"]
  NAV --> PROGRESS["/progress — global pack results"]
  NAV --> SETTINGS["/settings — AI · Sync · Data"]

  LIB --> PACK["/library/$packId — sections, theory and test sets"]
  PACK --> THEORY["/library/$packId/theory/$sectionId — Markdown theory"]
  PACK --> TEST["/library/$packId/tests/$testSetId — generic test runner"]

  TEST -->|submit locally| RESULT["inline result and saved attempt"]
  RESULT -->|again| TEST
  RESULT -->|back| PACK
  PROGRESS --> PACK
```

The library is the entry point. A pack is a course or subject; sections inside it carry levels, theory and test sets.

## Pack lifecycle

| Moment | Stored | Shown as |
| --- | --- | --- |
| Install pack | `packs` row, theory map, bundled `packTestSets` | “Installed” card and pack page |
| Update pack | replaced config, theory and `source: 'pack'` tests | update button when manifest version is newer |
| Add test by URL | `packTestSets` row with `source: 'user'` | extra test under the chosen section |
| Finish test | `packAttempts` row | inline score, pack history, Progress |

Updating or removing a pack never changes user-added tests or attempts. Sync is global across every installed pack.

## Shared contract

- History rows use `HistoryRow`; unfinished work gets a status badge, finished work shows its value and an arrow.
- KPI rows use `StatGrid`.
- Empty states use icon + text + one action.
- Settings and AI provider are global; packs do not carry provider settings.
- The app is local-first: installed packs, theory and tests stay in IndexedDB and work offline.
