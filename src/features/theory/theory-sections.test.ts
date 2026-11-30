import { describe, expect, it } from 'vitest';

import {
  extractTheoryHeadings,
  parseTheorySections,
  stripPracticeSections,
  stripReviewMarkers,
} from './theory-sections';

describe('stripPracticeSections', () => {
  it('removes a trailing self-check section', () => {
    const markdown = '## Form\n\nBody.\n\n## Проверь себя\n\n1. She works.';

    expect(stripPracticeSections(markdown)).toBe('## Form\n\nBody.');
  });

  it('keeps real sections that follow a practice block', () => {
    const markdown = '## Form\n\nBody.\n\n## Check yourself\n\nTask.\n\n## Summary\n\nDone.';

    expect(stripPracticeSections(markdown)).toBe('## Form\n\nBody.\n\n## Summary\n\nDone.');
  });
});

describe('extractTheoryHeadings', () => {
  it('turns level 2 and 3 headings into anchors', () => {
    expect(extractTheoryHeadings('## Form\n\n### Third person\n\n## Questions')).toEqual([
      { id: 'form', level: 2, text: 'Form' },
      { id: 'third-person', level: 3, text: 'Third person' },
      { id: 'questions', level: 2, text: 'Questions' },
    ]);
  });

  it('ignores headings inside code fences', () => {
    expect(extractTheoryHeadings('## Real\n\n```\n## Not a heading\n```')).toEqual([
      { id: 'real', level: 2, text: 'Real' },
    ]);
  });
});

describe('parseTheorySections', () => {
  it('splits a document by top-level headings and keeps subsections inside', () => {
    const sections = parseTheorySections(
      ['## Form', '', 'Base form.', '### Third person', '', 'Add -s.', '## Questions', '', 'Use do/does.'].join('\n'),
      'Topic',
    );

    expect(sections).toHaveLength(2);
    expect(sections[0]).toMatchObject({ id: 'section-1', title: 'Form' });
    expect(sections[0].markdown).toContain('### Third person');
    expect(sections[1]).toMatchObject({ id: 'section-2', title: 'Questions' });
  });

  it('falls back to one section when there are no headings', () => {
    const markdown = 'Just a short note.';

    expect(parseTheorySections(markdown, 'Topic')).toEqual([{ id: 'all', markdown, title: 'Topic' }]);
  });

  it('keeps a preamble with the first section', () => {
    const sections = parseTheorySections('Intro text.\n\n## Form\n\nBody.', 'Topic');

    expect(sections[0].markdown).toContain('Intro text.');
    expect(sections[0].markdown).toContain('## Form');
  });

  it('ignores headings inside code fences', () => {
    const sections = parseTheorySections('## Form\n\n```\n## Not a heading\n```\n\nBody.', 'Topic');

    expect(sections).toHaveLength(1);
    expect(sections[0].title).toBe('Form');
    expect(sections[0].markdown).toContain('## Not a heading');
  });
});

describe('parseTheorySections review skip marker', () => {
  const markdown = [
    '## Form',
    '',
    'Base form.',
    '',
    '## Cheat sheet <!-- review: skip -->',
    '',
    '| a | b |',
    '',
    '## Questions',
    '',
    'Use do/does.',
  ].join('\n');

  it('leaves marked sections out of theory review', () => {
    expect(parseTheorySections(markdown, 'Topic').map((section) => section.title)).toEqual(['Form', 'Questions']);
  });

  it('keeps ids tied to the original heading order', () => {
    expect(parseTheorySections(markdown, 'Topic').map((section) => section.id)).toEqual(['section-1', 'section-3']);
  });

  it('never leaks the marker into section markdown', () => {
    const sections = parseTheorySections(markdown, 'Topic');

    expect(sections.every((section) => !section.markdown.includes('review: skip'))).toBe(true);
  });

  it('still lists the marked section in the theory table of contents', () => {
    expect(extractTheoryHeadings(markdown)).toEqual([
      { id: 'form', level: 2, text: 'Form' },
      { id: 'cheat-sheet', level: 2, text: 'Cheat sheet' },
      { id: 'questions', level: 2, text: 'Questions' },
    ]);
  });

  it('returns no sections when every section is marked', () => {
    expect(parseTheorySections('## Cheat sheet <!-- review: skip -->\n\nTable.', 'Topic')).toEqual([]);
  });

  it('strips markers from prompt text', () => {
    expect(stripReviewMarkers('## Cheat sheet <!-- review: skip -->')).toBe('## Cheat sheet');
  });
});
