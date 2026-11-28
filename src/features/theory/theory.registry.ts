import GithubSlugger from 'github-slugger';

const modules = import.meta.glob('../topics/catalog/*.theory.*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

const theories = new Map<string, string>();

for (const [path, content] of Object.entries(modules)) {
  const match = path.match(/([^/]+)\.theory\.(ru-RU|en-US)\.md$/);
  if (!match) continue;
  theories.set(`${match[1]}:${match[2]}`, content);
}

function localeKey(language: string) {
  return language.toLowerCase().startsWith('ru') ? 'ru-RU' : 'en-US';
}

export function getTopicTheory(topicId: string, language: string) {
  return theories.get(`${topicId}:${localeKey(language)}`) ?? theories.get(`${topicId}:ru-RU`) ?? '';
}

export interface TheoryHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

export function extractTheoryHeadings(markdown: string): TheoryHeading[] {
  const slugger = new GithubSlugger();
  const headings: TheoryHeading[] = [];
  let inFence = false;

  for (const line of markdown.split(/\r?\n/)) {
    if (line.trimStart().startsWith('```')) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = line.match(/^(#{2,3})\s+(.+)$/);
    if (!match) continue;

    const text = match[2]
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[*_`~]/g, '')
      .trim();

    headings.push({
      id: slugger.slug(text),
      text,
      level: match[1].length as 2 | 3,
    });
  }

  return headings;
}
