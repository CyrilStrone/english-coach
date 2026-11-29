# UI design map

How the app organises screens, runs and results. Keep this file in sync when a screen stops following the shared contract.

## Screens and flows

```mermaid
flowchart TD
  NAV["Sidebar / bottom nav"] --> TESTS["/tests — hub"]
  NAV --> LIB["/theory — theory library"]
  NAV --> PROGRESS["/progress — progress and history"]
  NAV --> SETTINGS["/settings — AI · Sync · Data"]

  TESTS --> TABS["Format tabs: Test · Cards · Theory review"]

  TABS -->|Test| RUN["/tests/$testId — runner"]
  RUN -->|submit| ATT["/progress/attempts/$id — result"]
  RUN -->|completed| DONE["/tests/$testId — completed summary"]

  TABS -->|Cards| CARDS["/tests?type=cards&session=$id — deck run"]
  CARDS -->|finish| CRES["/progress/cards/$id — result"]
  CRES -->|again| CARDS

  TABS -->|Theory review| DRILL["/tests?type=theory&session=$id — section drill"]
  DRILL -->|finish| TRES["/progress/theory/$id — result"]
  TRES -->|next section| TABS

  LIB --> LIBTOPIC["/theory/$topicId"]
  LIBTOPIC --> TESTS
  PROGRESS --> ATT
  PROGRESS --> CRES
  PROGRESS --> TRES
```

Every finished run has one result URL. Cards and theory runs are resumed from their session id in the query, so refresh and Back keep the work.

## Run lifecycle

| Moment | Test (stored) | Cards (stored) | Theory (stored) | Shown as |
|---|---|---|---|---|
| generated | `ready` | `created` | `created` | «Не начат» |
| has progress | `in_progress` | `incomplete` | `incomplete` | «В процессе» |
| finished | `completed` | `completed` | `completed` | no badge, score instead |

`src/features/activity/activity.status.ts` maps the three stored vocabularies to one lifecycle. History shows a status badge only for unfinished work.

## Shared components

| Component | Responsibility |
|---|---|
| `SetupLayout` | Two-column setup: content left, sticky summary and primary action right |
| `SummaryCard` | The right-hand card: topic or deck title, description, stats, CTA |
| `TopicOptionCard` | One topic card for every setup page |
| `HistoryCard` / `HistoryRow` / `HistoryEmpty` | One history list with a header, rows, empty state and show-more footer |
| `ResultShell` | Header, score ring and meta left, details right |
| `ActivityStatusBadge` | Shared status vocabulary |
| `AiErrorNotice` | One AI error presentation |

## Display rules

- **Model and provider are technical details.** They appear only in the result meta (under the score) and in Settings. Never in the runner header, never as the title of a summary card.
- **A summary card describes what will be generated**, not which model will generate it.
- **History rows** contain title, optional unfinished-status badge, date and one value (score only when completed). Progress in the date line, not twice.
- **Results** show topic, level, date, duration, score, breakdown and the next action. Dates use `medium/short`, durations are localised with `formatDuration(seconds, locale)`.
- **Format tabs stay visible.** During a run the inactive tabs are disabled and a hint explains why.
- **Theory is first-class in Progress**: KPI, filtered history and topic aggregate (completed sections, average score, next section).
- **Errors** use `AiErrorNotice`: inline next to the setup action, floating banner for submission, toast for background work.
- **No horizontal scrolling.** Wide content stays inside its own scroll container.
