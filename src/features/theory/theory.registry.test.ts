import { describe, expect, it } from 'vitest';

import { extractTheoryHeadings } from './theory.registry';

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
});
