# UI design map

How OpenStudia organises subjects, catalogs, theory and tests.

## Two global states

```mermaid
flowchart TD
  EMPTY["No active subject"] --> SUBJECTS["/subjects — choose or install a subject"]
  EMPTY --> SETTINGS["/settings — global AI, sync, data"]

  SUBJECTS --> ACTIVE["Active subject"]
  ACTIVE --> PROGRESS["/progress — results for this subject"]
  ACTIVE --> CATALOG["/catalog — groups and entries"]
  ACTIVE --> THEORY["/theory — theory list"]
  ACTIVE --> SETTINGS
  ACTIVE -->|switch| SUBJECTS

  CATALOG --> ENTRY["/catalog/:entryId — Test · Cards · Theory review"]
  ENTRY --> THEORY_ENTRY["/theory/:entryId"]
  ENTRY --> RUN["/catalog/:entryId/tests/:testSetId"]
  RUN -->|submit| RESULT["inline result and saved attempt"]
```

Desktop keeps the four subject pages in the sidebar and adds a “switch subject” button. Mobile uses five bottom items: Progress, Catalog, Theory, Settings, Switch subject.

Without a subject only `/subjects` and `/settings` are reachable; protected routes redirect to `/subjects`.

## Subject contract

```text
Subject (pack)
  groups   A1, A2, B1, …
  catalog
    entry  type/group + name
           theory
           prompts
           validation
           test sets by mode
```

Every catalog entry has three modes:

- **Test** — all tasks on one page, one result.
- **Cards** — one task at a time, immediate feedback.
- **Theory review** — one task at a time, deeper rule checking, theory link.

Task types remain generic: single choice, multiple choice, short answer, cloze, spot the error, open response. Open responses are graded by AI against the rubric.

## Prompts

Prompts can be defined on the subject, the catalog entry, and the mode. Generation merges them in that order, then appends entry notes and validation. This lets a single entry, such as Adverbs of Frequency, forbid ambiguous interchangeable-answer tasks.

## Shared contract

- History rows show a status badge only for unfinished work and one arrow as the affordance.
- KPI rows use `StatGrid`.
- Empty states use icon + text + one action.
- Settings and AI provider are global; they are not per subject.
- Installed subjects, theory and tests stay in IndexedDB and work offline.
