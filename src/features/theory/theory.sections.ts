import GithubSlugger from 'github-slugger';

export interface TheorySection {
  id: string;
  title: string;
  /** Markdown of the section, including its `##` heading. */
  text: string;
  order: number;
  /** Stable hash of the section body, used to invalidate cached drills when theory changes. */
  hash: string;
}

function stripHeading(text: string) {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .trim();
}

function hashText(value: string) {
  let hash = 5381;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 33) ^ value.charCodeAt(index);
  }
  return (hash >>> 0).toString(36);
}

/**
 * Splits theory Markdown into level-2 sections. Heading slugs are generated for
 * every heading (including `###`) so section ids match the table-of-contents anchors.
 */
export function splitTheorySections(markdown: string): TheorySection[] {
  const slugger = new GithubSlugger();
  const sections: { id: string; title: string; lines: string[] }[] = [];
  let current: { id: string; title: string; lines: string[] } | null = null;
  let inFence = false;

  for (const line of markdown.split(/\r?\n/)) {
    if (line.trimStart().startsWith('```')) {
      inFence = !inFence;
      current?.lines.push(line);
      continue;
    }

    if (!inFence) {
      const match = line.match(/^(#{2,3})\s+(.+)$/);
      if (match) {
        const title = stripHeading(match[2]);
        const id = slugger.slug(title);

        if (match[1].length === 2) {
          current = { id, lines: [line], title };
          sections.push(current);
        } else {
          current?.lines.push(line);
        }
        continue;
      }
    }

    current?.lines.push(line);
  }

  return sections
    .map((section, order) => {
      const text = section.lines.join('\n').trim();
      const body = section.lines.slice(1).join('\n').trim();

      return {
        hash: hashText(body),
        id: section.id,
        order,
        text,
        title: section.title,
      };
    })
    .filter((section) => section.text.length > 0);
}
