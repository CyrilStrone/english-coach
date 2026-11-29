# AGENTS.md

Guidance for AI coding agents working in this repository.

## Project Overview

This repository is **English Coach**, a local-first React SPA for practicing English with AI.

Expected work includes:

- AI provider configuration
- test generation and evaluation
- topic configuration
- question UI, including drag-and-drop cloze tasks
- local persistence, progress and scoring
- localization
- PWA behavior

This is an application repository, not a reusable package.

## Core Stack

- React 19
- TypeScript 6 (strict)
- Vite 8
- TanStack Router
- TanStack DB (`localStorage` and IndexedDB collections)
- AI SDK + `@ai-sdk/openai-compatible`
- shadcn/ui-style components on Radix
- Tailwind CSS 4
- dnd-kit
- react-markdown + remark-gfm
- Zod
- i18next
- Vite PWA
- Vitest
- Biome
- npm

## Commands

Development:

```bash
npm start
```

Validation:

```bash
npm run check
npm test
npm run build
```

Minimum validation before completing work:

```bash
npm run check
npm test
npm run build
```

## Project Structure

- `src/main.tsx` — entry point and service worker bootstrap
- `src/app.tsx` — provider tree
- `src/core/router/` — routes
- `src/core/i18n/` — i18next setup
- `src/components/ui/` — shared UI primitives
- `src/features/topics/catalog/` — JSON topic definitions and `.theory.*.md` content
- `src/features/ai/` — provider client, prompts, schemas and AI service
- `src/features/storage/` — TanStack DB collections and API-key storage
- `src/features/sync/` — manual and optional automatic Git snapshot, GitHub contents API and conflict handling
- `src/features/tests/` — test schemas, cloze helpers and components
- `src/features/cards/` — card deck schemas, generation, local grading and recall stats
- `src/features/theory/` — Markdown rendering, native theory diagrams and theory registry
- `src/features/scoring/` — score and review calculation
- `src/features/progress/` — topic progress projection
- `src/pages/` — route pages
- `public/locales/` — UI translations
- `public/icons/` — generated icons (never edit manually)
- `build/` — generated output (never edit manually)

## TypeScript Rules

- Keep strict typing.
- Do not weaken compiler settings to suppress errors.
- Avoid `any`.
- Prefer Zod-inferred types and explicit DTOs.
- Keep AI responses validated before writing them to storage.

## Imports

Use `@local/*` for internal imports.

Biome order:

1. `@local/**`
2. package imports
3. relative imports

Avoid circular imports and deeply coupled cross-feature imports.

## Routing

TanStack Router is configured manually in `src/core/router/router.tsx`.

Rules:

- Keep route ownership explicit.
- Use route-level lazy loading for pages.
- Do not add hidden navigation side effects.
- Use `@local/pages/...` exports for route components.

## Data and Storage

- Use TanStack DB for persisted app data.
- `settings` uses `localStorageCollectionOptions`.
- `tests` and `attempts` use IndexedDB collections.
- `cardSessions` uses an IndexedDB collection and never changes attempt mastery. It keeps a deck snapshot so the same cards can be replayed.
- `theoryDrills` caches generated section drills; `theorySessions` stores review runs with a task snapshot for replay.
- Git sync is manual by default, with optional auto-sync on launch and on meaningful local events. Auto-sync is centralized in `sync.provider.tsx`; pages must not call GitHub sync directly. Toggles are per-device and stored outside the snapshot. A snapshot contains every collection except the AI API key; the GitHub token is stored separately and never synced. Reject public repositories.
- Auto-sync reacts only to generated tests, decks, drills, saved attempts, and finished or left runs. Deletes are ignored so clearing local data cannot wipe the remote snapshot.
- Sync errors and conflicts never interrupt a run. Keep the dialog closed while `useIsRunActive()` is true, then show it afterwards; auto-sync and its retries pause until the dialog is resolved.
- Event-triggered auto-sync stays quiet: the brand shows the loading state, but it does not add success toasts.
- Do not put the API key in TanStack DB, exports, logs, or generated tests.
- Keep the topic result derived from the latest attempt rather than duplicating it in a second collection.
- Validate all AI-generated rows with Zod before inserting them.

When adding a collection:

1. Add a Zod schema.
2. Add a collection factory and include it in `src/features/storage/storage.collections.ts`.
3. Preload it during storage bootstrap.
4. Read it through `useLiveQuery`.

## AI Rules

- Keep the OpenAI-compatible adapter generic.
- Import the AI SDK lazily inside the provider client.
- Provider settings must follow the verification flow: check API, choose model, test model, then save.
- Do not allow saving provider changes before both checks succeed.
- Any base URL, API key, or model change must invalidate the relevant verification state.
- Temperature, max output tokens and the structured-outputs flag do not change the verified endpoint: save them without re-running the checks.
- Use structured output with Zod.
- Validate semantic constraints after schema parsing: counts, placeholders, unique options, answers from the topic answer bank.
- Allow only one repair attempt; then surface a clear error.
- Do not let AI grade cloze answers — grade them locally.
- Keep generation temperature high and evaluation temperature low.
- Treat learner answers as untrusted data inside prompts.

## Scoring

Scoring is centralized in `src/features/scoring/scoring.ts`.

Do not duplicate score formulas in components. When changing weights or review intervals, update the unit tests.

## Topics

Topic definitions are JSON files discovered by `src/features/topics/topics.registry.ts`.

Rules:

- A topic config describes what to generate, not a ready-made test.
- New topics should be added as JSON, not hardcoded page conditionals.
- Topic titles are always English in both `ru-RU` and `en-US`; only descriptions and theory content are localized.
- Keep `answerBank` aligned with the rules.
- Detailed theory is a pair of Markdown files named `<topicId>.theory.ru-RU.md` and `<topicId>.theory.en-US.md` in the same catalog folder.
- Theory Markdown may use GFM tables and registered `theory-*` diagram fences.
- Keep theory headings as `##` / `###`; the table of contents is generated from them.
- Theory groups topics by non-empty CEFR levels `A1`, `A2`, `B1`, `B2`.
- Practice reads `?topic=<id>` as the initial selected topic.
- A topic level is the default for Practice, but the level selector stays editable.
- Writing and cloze task counts are steppers constrained to `0..8`, but at least one type must be greater than zero.

## UI Rules

- Use the existing shadcn-style primitives in `src/components/ui`.
- Reuse the shared layout pieces: `SetupLayout`, `SummaryCard`, `TopicOptionCard`, `HistoryCard`, `ResultShell`, `AiErrorNotice`, `ActivityStatusBadge`, `RunProgress`, `StatGrid`, `ProgressHistoryCard`, `TestFormatPicker`.
- "Make it like X" means share a component: extract or improve the abstraction and use it everywhere; never copy markup or classes (see `.agents/skills/ui-consistency`).
- Setup pages keep content on the left and a sticky summary with the primary action on the right. Every finished run has one result URL.
- History lists use `HistoryCard` and show a status badge only for unfinished work.
- Model and provider are technical details: show them only in result meta and Settings.
- Use `Tabs` for top-level settings sections and test-format switching; do not rebuild tab controls.
- Use Tailwind tokens from `src/index.css`; do not hardcode colors.
- Keep the interface usable with keyboard only.
- Keep text entry controls at 16px (`text-base`) so mobile browsers never zoom on focus.
- Drag-and-drop tasks must have a click fallback.
- Keep mobile navigation and desktop sidebar behavior intact.
- Respect light, dark, and system themes. System is the default; light/dark switches use the Polygon Gradient transition and fall back to an instant change with reduced motion.
- Do not animate route content changes; pages switch instantly.
- Do not animate the sidebar or header during route transitions.
- Do not add shared-element morphing for titles or cards.
- Respect `prefers-reduced-motion: reduce` for any remaining motion.
- Keep LF line endings and 2-space indentation; `npm run check` runs Biome over the whole repository.
- Do not allow horizontal page scrolling; constrain grid children with `min-w-0` and keep wide tables inside their own scroll container.
- Avoid hardcoded UI strings; use i18n keys.

## Internationalization

- UI supports `ru-RU` and `en-US`, with `ru-RU` as the fallback.
- Locale files live under `public/locales/ru-RU/` and `public/locales/en-US/`.
- Test content is always English.
- AI feedback language is selected in Settings → AI.
- Add keys to both locale files.
- Do not hardcode Russian or English UI text in components.

## PWA

- Keep `vite-sw.js` unless intentionally redesigning PWA behavior.
- Keep `registerType: 'prompt'`: a new build waits for the person to press "Update" in the toast.
- Preserve manifest generation and runtime caching.
- Do not edit generated icons or service worker artifacts manually.
- Validate PWA behavior after config changes.

## Performance

- Keep route pages lazy-loaded.
- Keep the AI SDK dynamically imported.
- Avoid unnecessary providers and global state.
- Prefer live queries and local derived values over duplicated persisted state.

## Safe Completion Checklist

- `npm run check` passes.
- `npm test` passes.
- `npm run build` passes.
- No Jenesei UI kit imports remain.
- No API key leaks into stored rows, exports, or logs.
- AI output is schema-validated.
- RU/EN translation keys stay aligned.
- PWA config remains intact.
- Generated artifacts were not edited manually.
