import GithubSlugger from 'github-slugger';

export interface TheoryHeading {
  id: string;
  level: 2 | 3;
  text: string;
}

export interface TheorySection {
  id: string;
  markdown: string;
  title: string;
}

const PRACTICE_HEADING = /^##\s+(Проверь себя|Check yourself|Проверьте себя|Test yourself)\s*$/i;
const REVIEW_SKIP_MARKER = /<!--\s*review:\s*skip\s*-->/i;
const REVIEW_SKIP_MARKERS = /<!--\s*review:\s*skip\s*-->/gi;

/**
 * Practice belongs to the test modes, not to theory. Older packs may still
 * contain a trailing "Check yourself" section, so strip it before rendering,
 * building the table of contents, or splitting theory into review sections.
 */
export function stripPracticeSections(markdown: string): string {
  const lines = markdown.split(/\r?\n/);
  const result: string[] = [];
  let inFence = false;
  let skipping = false;

  for (const line of lines) {
    const fence = line.trimStart().startsWith('```');
    if (fence) inFence = !inFence;

    if (!fence && !inFence && /^##\s+/.test(line)) {
      skipping = PRACTICE_HEADING.test(line.trim());
    }

    if (!skipping) result.push(line);
  }

  return result
    .join('\n')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd();
}

/**
 * The `<!-- review: skip -->` marker is authoring metadata. It never reaches
 * the rendered theory or the AI prompt, but it still stays in the source so a
 * section can be excluded from theory review without hiding it from theory.
 */
export function stripReviewMarkers(markdown: string): string {
  return markdown
    .replace(REVIEW_SKIP_MARKERS, '')
    .replace(/[ \t]+$/gm, '')
    .trimEnd();
}

/** Heading list that matches the ids produced by rehype-slug on the rendered theory. */
export function extractTheoryHeadings(markdown: string): TheoryHeading[] {
  const slugger = new GithubSlugger();
  const headings: TheoryHeading[] = [];
  let inFence = false;

  for (const line of stripPracticeSections(markdown).split(/\r?\n/)) {
    if (line.trimStart().startsWith('```')) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = line.match(/^(#{2,3})\s+(.+)$/);
    if (!match) continue;

    const text = match[2]
      .replace(REVIEW_SKIP_MARKERS, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[*_`~]/g, '')
      .trim();
    if (!text) continue;

    headings.push({
      id: slugger.slug(text),
      level: match[1].length as 2 | 3,
      text,
    });
  }

  return headings;
}

interface SectionDraft {
  body: string[];
  index: number;
  skip: boolean;
  title: string;
}

/**
 * Splits a theory document into its top-level `##` sections. `###` headings
 * stay inside their parent section. Documents without `##` headings become a
 * single section so theory review still has something to work with.
 *
 * A `## Heading <!-- review: skip -->` line keeps its place in theory and the
 * table of contents but is left out of theory review. Section ids follow the
 * original heading order, so excluding a section never renumbers the others.
 */
export function parseTheorySections(markdown: string, fallbackTitle: string): TheorySection[] {
  const clean = stripPracticeSections(markdown);
  const lines = clean.split(/\r?\n/);
  const drafts: SectionDraft[] = [];
  const preamble: string[] = [];
  let current: SectionDraft | null = null;
  let inFence = false;
  let index = 0;

  for (const line of lines) {
    const fence = line.trimStart().startsWith('```');
    if (fence) {
      inFence = !inFence;
      if (current) current.body.push(line);
      else preamble.push(line);
      continue;
    }

    const match = inFence ? null : line.match(/^##\s+(.+?)\s*#*\s*$/);
    if (match) {
      if (current) drafts.push(current);
      index += 1;
      const rawTitle = match[1];
      const title = rawTitle.replace(REVIEW_SKIP_MARKERS, '').trim();
      current = {
        body: [],
        index,
        skip: !title || REVIEW_SKIP_MARKER.test(rawTitle),
        title,
      };
      continue;
    }

    if (current) current.body.push(line);
    else preamble.push(line);
  }

  if (current) drafts.push(current);

  if (drafts.length === 0) {
    return [{ id: 'all', markdown: stripReviewMarkers(clean), title: fallbackTitle }];
  }

  const kept = drafts.filter((section) => !section.skip);
  if (kept.length === 0) return [];

  if (preamble.join('').trim()) kept[0].body.unshift(...preamble);

  return kept.map((section) => ({
    id: `section-${section.index}`,
    markdown: `## ${section.title}\n\n${section.body.join('\n').trim()}`.trim(),
    title: section.title,
  }));
}
