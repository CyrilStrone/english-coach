# AGENTS.md

Guidance for AI coding agents working in this repository.

## Project Overview

This repository is **OpenStudia**, a local-first React SPA for learning from installable content packs. A pack is a course or subject with sections, Markdown theory, and authored or AI-generated test sets; packs are fetched from a public content manifest and stored in IndexedDB.

Expected work includes:

- pack manifest, install/update flow and local pack storage
- AI provider configuration and test generation
- generic task rendering and grading
- local persistence, progress and pack attempts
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
- `src/features/ai/` — provider client and error mapping
- `src/features/storage/` — TanStack DB collections and API-key storage
- `src/features/packs/` — pack schemas, install/update service, manifest provider, AI generation, grading and generic test runner data
- `src/features/sync/` — global manual/automatic Git snapshot, GitHub contents API and conflict handling
- `src/features/theory/` — Markdown rendering
- `src/pages/library/` — subject selection, catalog, entry modes, theory, generic test runner
- `src/pages/progress/` — results for the active subject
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
- `packs` stores installed pack configs and downloaded theory; `packTestSets` stores downloaded, user-added, and AI-generated test sets; `packAttempts` stores generic test results.
- Git sync is global: one snapshot covers every installed pack, test set, and attempt. It is manual by default, with optional auto-sync on launch and on meaningful local events. Auto-sync is centralized in `sync.provider.tsx`; pages must not call GitHub sync directly. Toggles are per-device and stored outside the snapshot. A snapshot contains every collection except the AI API key, plus the appearance preference (primary color and theme); the GitHub token is stored separately and never synced. Reject public repositories.
- Auto-sync reacts to installed/updated packs, test sets, and attempts. Deletes are ignored so clearing local data cannot wipe the remote snapshot.
- Version history lists the commits that touched the snapshot file. Restoring a version applies it locally and writes it back as a new commit; version 2 snapshots migrate on read, version 1 is rejected as incompatible.
- Sync errors and conflicts never interrupt a run. Keep the dialog closed while `useIsRunActive()` is true, then show it afterwards; auto-sync and its retries pause until the dialog is resolved.
- Event-triggered auto-sync stays quiet: the brand shows the loading state, but it does not add success toasts.
- Do not put the API key in TanStack DB, exports, logs, or generated tests.
- Validate every downloaded pack, theory reference, and test set with Zod before writing it to storage.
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
- Validate semantic constraints after schema parsing: task counts, unique options, unique answers, placeholders, and exactly one correct answer.
- Allow only one repair attempt; then surface a clear error.
- Do not let AI grade objective tasks — grade them locally. AI grades only open responses against the rubric.
- Keep generation temperature high and evaluation temperature low.
- Treat learner answers as untrusted data inside prompts.

## Grading

Objective task grading lives in `src/features/packs/packs.grading.ts`.

Do not duplicate score formulas in components. When changing grading rules, update the unit tests.

## Content packs

Packs live under `public/content/`. The root `manifest.json` lists available packs; each pack has a `pack.json` with sections, theory paths, and authored test sets.

Rules:

- A pack is a course or subject (English, JavaScript, …), not a single topic.
- The app has two global states: no active subject (only `/subjects` and `/settings`) and an active subject (`/progress`, `/catalog`, `/theory`, `/settings`). The active subject lives in `localStorage`.
- A subject contains `groups` (catalog types) and `catalog` entries (type + name).
- Every catalog entry exposes three modes: `test`, `cards`, `theory-review`. Test sets and attempts carry the mode.
- `manifest.json` is the only file the library reads first; pack files are fetched only after the user chooses a pack.
- Pack configs, test sets, and downloaded theory are validated with Zod.
- A pack version lives in both the manifest and `pack.json`; updates compare versions and replace bundled theory/tests without touching user-added tests or attempts.
- Optional `appearance` (`accent` hex colour and `pattern`: `grid`, `dots`, `stripes`, `waves`) decorates the subject card; packs without it get a colour derived from their id.
- A pack is single-language: `language` sets the task/test language, `theoryLanguage` sets theory, metadata, and AI explanations. Pack titles, descriptions, and group titles are plain strings in `theoryLanguage`.
- Theory Markdown lives under `public/content/packs/<packId>/theory/` as one file per entry and may use GFM tables and registered `theory-*` fences.
- A `##` theory heading ending with `<!-- review: skip -->` stays in theory and its table of contents but is left out of theory review and AI prompts.
- Authored test sets live under `public/content/packs/<packId>/tests/` and use generic task types: `single-choice`, `multiple-choice`, `short-answer`, `cloze`, `spot-error`, `open-response`, `code-line`, `code-block`. Code tasks are opt-in: a pack lists them in `generation.taskTypes`.
- AI generation builds extra test sets from a section's theory, rules, prompts, and pack `generation` instructions; open responses are graded by AI against the task rubric.
- Prompts are layered: pack prompts → entry `prompts.generation` → entry mode prompt → `promptNotes`. Add entry-level prompts when a topic needs stricter ambiguity rules.
- User can add test sets by URL; downloaded pack content must remain replaceable.
- Catalog entries carry their own group, order, rules, prompts, and validation. Sorting is group order, then entry order, then title.
- AI/provider and sync settings are global. Pack language is content, not a user setting: tasks use `language`, explanations and theory use `theoryLanguage`.
- Do not add a pack-specific condition to a page; extend the pack schema or generic task renderer.

## UI Rules

- Use the existing shadcn-style primitives in `src/components/ui`.
- Reuse the shared layout pieces: `PageHeader`, `StatGrid`, `AiErrorNotice`, `Badge`, `Button`, `Card`.
- "Make it like X" means share a component: extract or improve the abstraction and use it everywhere; never copy markup or classes (see `.agents/skills/ui-consistency`).
- Library cards and pack sections use the same card anatomy and spacing.
- History lists show a status badge only for unfinished work and one arrow as the affordance.
- Model and provider are technical details: show them only in Settings.
- Use `Tabs` for top-level settings sections; do not rebuild tab controls.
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
- Pack content does not follow the UI language: theory and metadata use the pack `theoryLanguage`, tasks use the pack `language`.
- AI explanations and grading feedback use the pack `theoryLanguage`.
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
