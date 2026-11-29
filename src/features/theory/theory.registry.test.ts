import { describe, expect, it } from 'vitest';

import { extractTheoryHeadings } from './theory.registry';
import { THEORY_DIAGRAM_VARIANTS } from './theory-diagram';

const theoryModules = import.meta.glob('../topics/catalog/*.theory.*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

describe('theory headings', () => {
  it('extracts h2/h3 headings and ignores fenced code', () => {
    const headings = extractTheoryHeadings(`
## used to

### Форма

\`\`\`theory-timeline
## not a heading
\`\`\`

## must
`);

    expect(headings).toEqual([
      { id: 'used-to', text: 'used to', level: 2 },
      { id: 'форма', text: 'Форма', level: 3 },
      { id: 'must', text: 'must', level: 2 },
    ]);
  });

  it('keeps duplicate ids unique like rehype-slug', () => {
    const headings = extractTheoryHeadings(`
## Форма

## Форма
`);

    expect(headings.map((heading) => heading.id)).toEqual(['форма', 'форма-1']);
  });

  it('extracts headings from CRLF markdown', () => {
    const headings = extractTheoryHeadings('## First\r\n\r\n### Second\r\n');

    expect(headings).toEqual([
      { id: 'first', text: 'First', level: 2 },
      { id: 'second', text: 'Second', level: 3 },
    ]);
  });

  it('only uses known diagram fences in theory files', () => {
    const known = new Set<string>(THEORY_DIAGRAM_VARIANTS);

    for (const [path, markdown] of Object.entries(theoryModules)) {
      for (const match of markdown.matchAll(/```theory-([a-z-]+)/g)) {
        expect(known.has(match[1]), `${path} uses an unknown diagram: ${match[1]}`).toBe(true);
      }
    }
  });
});
