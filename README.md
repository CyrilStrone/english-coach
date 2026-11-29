# English Coach

A local-first English practice app. It generates tests with an OpenAI-compatible AI provider, grades them, and tracks one mastery score per topic.

## Stack

- React 19
- TypeScript 6
- Vite 8
- TanStack Router
- TanStack DB
- AI SDK + OpenAI-compatible provider
- shadcn/ui-style components on Radix + Tailwind CSS 4
- dnd-kit
- react-markdown + remark-gfm
- Zod
- i18next / react-i18next
- Vite PWA
- Vitest
- Biome

## Requirements

- Node.js `24.8.0` (see `.nvmrc`)
- npm

## Getting Started

```bash
npm install
npm start
```

Vite starts on port `3000` by default. Change it with `VITE_PORT`.

## Scripts

| Command | Description |
| --- | --- |
| `npm start` | Start the Vite dev server. |
| `npm run build` | Type-check, then build into `VITE_OUTPUT_DIR`. |
| `npm run check` | Run Biome and `tsc`. |
| `npm run typecheck` | Type-check only. |
| `npm test` | Run Vitest once. |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run biome:lint` | Run Biome lint. |
| `npm run biome:format` | Format source files with Biome. |

## App Structure

```text
src/
  components/ui/              shadcn-style primitives
  contexts/                   language, theme, PWA
  core/
    i18n/                     i18next setup
    router/                   TanStack Router setup
  features/
    ai/                       provider client, prompts, schemas, service
    progress/                 topic progress projection
    scoring/                  score formula and review scheduling
    settings/                 provider settings schema
    storage/                  TanStack DB collections, API-key storage
    sync/                     manual Git snapshot, GitHub contents API, conflict resolution
    tests/                    test schemas, cloze helpers, cloze UI, test-type registry
    theory/                   Markdown renderer, section splitter, native theory diagrams, theory registry
    theory-drills/            cached section drills, explain-back evaluation, grading
    topics/
      catalog/*.json          topic definitions
      catalog/*.theory.*.md   detailed theory content
      topics.registry.ts      JSON discovery and validation
  layouts/
  pages/
    ai/
    progress/
    tests/                    Tests page, test runner, cards setup/game/result, theory review
```

## Routes

- `/tests` — pick a format (test, cards, or theory review), a topic, settings, and generate
- `/tests/:testId` — take a test; completed tests can be retaken
- `/practice` and `/cards` — legacy links that redirect to `/tests`
- `/theory` — topic library
- `/theory/:topicId` — detailed theory with tables, diagrams, and a table of contents
- `/progress` — topic mastery, attempt history, and card session history
- `/progress/attempts/:attemptId` — detailed test result
- `/progress/cards/:sessionId` — card session result and deck replay
- `/settings` — AI provider, Git sync, and data management
- `/ai` — legacy link that redirects to `/settings`

Theory review splits a topic into its `##` sections. Each section gets a cached AI drill with a gap, a transformation, and an explain-back task. Explain-back is graded by AI against the section's key points, and every run is stored with a snapshot of the tasks so it can be replayed from history.

There is no authentication. The app is a static SPA with local browser storage.

## Page Transitions

Page content uses a small CSS enter animation (`.page-enter`) keyed by the current pathname. The sidebar and header never animate, and there is no shared-element morphing between routes.

The animation is disabled when `prefers-reduced-motion: reduce` is set.

## Adding a Topic

Add a JSON file to `src/features/topics/catalog/`. The registry discovers it automatically and validates it with `TopicConfigSchema`.

The config contains the topic rules, examples, allowed cloze answers, task counts, and scoring weights. It is a description of what to generate, not a ready-made test.

Start from `used-to-must.json`.

Detailed theory lives next to the JSON config:

```text
used-to-must.theory.ru-RU.md
used-to-must.theory.en-US.md
```

Markdown supports GFM tables, nested lists, blockquotes, and the `theory-timeline` / `theory-branches` fenced blocks. The theory page builds its table of contents from `##` and `###` headings automatically and groups topics by non-empty CEFR levels `A1`, `A2`, `B1`, `B2`.

## Data Storage

TanStack DB is the only data layer:

- `settings` — `localStorageCollectionOptions` (`english-coach:settings:v2`)
- `tests` — `indexedDBCollectionOptions` in the `english-coach` database
- `attempts` — `indexedDBCollectionOptions` in the `english-coach` database

The topic result is derived from the latest attempt, so each topic has exactly one current mastery result while all attempts remain in history.

The API key is stored outside TanStack DB:

- `sessionStorage` by default;
- `localStorage` only when “Remember on this device” is enabled.

The key is never included in the JSON backup.

## AI Provider

The app supports any OpenAI-compatible endpoint:

- OpenAI
- OpenRouter
- Groq
- Ollama / LM Studio
- custom base URL

Provider setup is a strict flow:

1. Enter the base URL and API key.
2. Click **Check API** to verify the endpoint and load models.
3. Choose a model from the searchable combobox (or enter a custom model ID if the provider does not expose `/models`).
4. Click **Test model** to verify that the selected model responds.
5. Only then **Save** becomes available.

Changing the base URL, API key, or model invalidates the relevant checks. A saved configuration stores `lastVerifiedAt`; the Tests page only generates tests with a verified configuration.

Generation and evaluation use AI SDK structured outputs with Zod validation and one repair attempt. If a provider does not support JSON schema, turn off **Structured outputs** in Settings → AI.

Because this is a client-side app, the key is visible to the browser. For a public multi-user deployment, put the provider behind a server-side proxy. The provider must also allow browser requests (CORS); local Ollama requires `OLLAMA_ORIGINS`.

## Git sync

Data sync is manual: **Settings → Sync**. There is no background sync.

1. Create a **private** GitHub repository and add a README (the repository needs its first commit): <https://github.com/new>.
2. Create a **fine-grained token** with `Contents: read and write` for that repository: <https://github.com/settings/personal-access-tokens/new>.
3. Paste `owner/repo`, the branch, and the token, then press **Sync**.

The app stores one JSON snapshot in the repository. If both local and remote data changed, it asks whether to replace local with remote or remote with local. The AI API key and the GitHub token are never included in the snapshot; public repositories are rejected.

## Localization

The UI uses `ru-RU` and `en-US`, with `ru-RU` as the fallback. Locale files live at:

```text
public/locales/ru-RU/translation.json
public/locales/en-US/translation.json
```

Topic definitions use the same `ru-RU` / `en-US` keys for localized labels.

## Scoring

```text
clozeScore   = correct blanks / total blanks * 100
writingScore = average AI score across writing tasks
attemptScore = 0.6 * writingScore + 0.4 * clozeScore
masteryAfter = first attempt
               ? attemptScore
               : 0.65 * previous mastery + 0.35 * attemptScore
```

The AI recommends a review interval, and the app clamps it to a score-based band. Three consecutive strong attempts at 90+ mastery schedule the next review in 30 days.

## PWA

PWA support is configured in `vite.config.ts`. The service worker is registered only in `prod` mode. The app can detect updates and reset its cache from the AI → Data section.

Generated icons and the service worker are build artifacts. Do not edit them manually.

## Environment

Copy `.env.template` to `.env.local` for local work.

| Variable | Purpose |
| --- | --- |
| `VITE_DEFAULT_NAME` | Full app name for HTML and the PWA manifest. |
| `VITE_DEFAULT_NAME_SHORT` | Short app name. |
| `VITE_DEFAULT_THEME_COLOR` | Theme color for the PWA manifest. |
| `VITE_DEFAULT_DESCRIPTION` | App description. |
| `VITE_BASE_PATH` | Public base path for assets, router, and PWA scope. |
| `VITE_NODE_ENV` | `prod`, `dev`, or `test`. Controls robots meta. |
| `VITE_PORT` | Dev server port. |
| `VITE_OUTPUT_DIR` | Build output directory. |

## Deployment

### GitHub Pages

The `Deploy to GitHub Pages` workflow builds and publishes the app from `main`.

- Enable **Settings → Pages → Build and deployment → Source: GitHub Actions** once for the repository.
- The workflow sets `VITE_BASE_PATH=/<repository>/`, because project Pages are served from a subpath.
- It copies `build/index.html` to `build/404.html` for SPA deep links and adds `.nojekyll`.
- For a custom domain served from `/`, override `VITE_BASE_PATH` in the workflow to `/`.
- The published URL is `https://<owner>.github.io/<repository>/`.

### Static hosting

- Build with `npm run build`.
- Serve the output as a static SPA with fallback to `index.html`.
- Keep `VITE_BASE_PATH` aligned with the actual hosting path.
- Provide a production `VITE_NODE_ENV` and branding values.

## Troubleshooting

- **AI request fails immediately** — usually CORS or an invalid base URL. Check the provider's browser-access settings.
- **No model list** — some providers do not expose `/models`; enter the model manually.
- **Data disappeared** — local data is tied to the browser profile and origin. Clearing site data removes it.
- **PWA update does not appear** — service worker registration is enabled only in `prod` mode.
