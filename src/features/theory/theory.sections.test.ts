import { describe, expect, it } from 'vitest';

import { extractTheoryHeadings } from './theory.registry';
import { splitTheorySections } from './theory.sections';

const SAMPLE = `## The main idea

Intro text with **bold**.

### Details

- one
- two

\`\`\`theory-timeline
## This heading is inside a fence
\`\`\`

## Form

| A | B |
| --- | --- |
| have done | has done |

## Form

Another section with the same title.`;

describe('splitTheorySections', () => {
  it('splits level-2 sections and keeps the body', () => {
    const sections = splitTheorySections(SAMPLE);

    expect(sections.map((section) => section.title)).toEqual(['The main idea', 'Form', 'Form']);
    expect(sections[0].text).toContain('### Details');
    expect(sections[0].text).toContain('## This heading is inside a fence');
    expect(sections[1].text).toContain('| have done | has done |');
  });

  it('reuses the same heading ids as the table of contents', () => {
    const sections = splitTheorySections(SAMPLE);
    const tocIds = extractTheoryHeadings(SAMPLE)
      .filter((heading) => heading.level === 2)
      .map((heading) => heading.id);

    expect(sections.map((section) => section.id)).toEqual(tocIds);
    expect(sections[2].id).toBe('form-1');
  });

  it('changes the hash only when the body changes', () => {
    const first = splitTheorySections(SAMPLE)[1];
    const second = splitTheorySections(SAMPLE)[1];
    const changed = splitTheorySections(SAMPLE.replace('have done', 'has done'))[1];

    expect(first.hash).toBe(second.hash);
    expect(first.hash).not.toBe(changed.hash);
  });
});
