import type { TaskEvaluation, TestTask } from './packs.schema';

type AnswerValue = string | string[] | Record<string, string>;

const SMART_APOSTROPHES = /[\u2018\u2019\u201A\u201B\u02BB\u02BC\u2032\u0060\u00B4]/g;
const SMART_QUOTES = /[\u201C\u201D\u201E\u201F\u00AB\u00BB]/g;
const SMART_DASHES = /[\u2010-\u2015\u2212]/g;

/**
 * Learner input comes from mobile keyboards that replace `'` with `’` and add
 * sentence punctuation, so answers are compared without that noise.
 */
function normalize(value: string) {
  return value
    .normalize('NFC')
    .replace(SMART_APOSTROPHES, "'")
    .replace(SMART_QUOTES, '"')
    .replace(SMART_DASHES, '-')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/[.!?…]+$/, '');
}

/**
 * Short answers often show a sentence with a blank but accept only the missing
 * fragment. Learners may submit the whole sentence, so rebuild that variant
 * from the prompt when the prompt can be split around the blank.
 */
function completionTemplate(prompt: string) {
  const match = prompt.match(/_{2,}/);
  if (!match || match.index === undefined) return null;

  const before = prompt.slice(0, match.index);
  const after = prompt.slice(match.index + match[0].length);
  const boundary = Math.max(
    before.lastIndexOf('. '),
    before.lastIndexOf('? '),
    before.lastIndexOf('! '),
    before.lastIndexOf(': '),
  );
  const prefix = (boundary >= 0 ? before.slice(boundary + 2) : before).trim();
  const suffix = after.replace(/\([^)]*\)/g, '').trim();

  return prefix || suffix ? { prefix, suffix } : null;
}

/**
 * Code keeps its indentation, so only line endings and trailing whitespace are
 * normalized. Leading and trailing blank lines are ignored.
 */
export function normalizeCode(value: string) {
  const lines = value
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/, ''));

  while (lines.length > 0 && lines[0] === '') lines.shift();
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();

  return lines.join('\n');
}

export function taskScore(task: TestTask, answer: AnswerValue, evaluation?: Pick<TaskEvaluation, 'score'>) {
  if (task.type === 'open-response') return evaluation?.score ?? 0;

  if (task.type === 'single-choice') return answer === task.answer ? 100 : 0;

  if (task.type === 'code-line' || task.type === 'code-block') {
    const given = typeof answer === 'string' ? normalizeCode(answer) : '';
    if (!given) return 0;
    return task.accepted.some((item) => normalizeCode(item) === given) ? 100 : 0;
  }

  if (task.type === 'multiple-choice') {
    const given = Array.isArray(answer) ? [...answer].sort() : [];
    const expected = [...task.answers].sort();
    return given.length === expected.length && given.every((value, index) => value === expected[index]) ? 100 : 0;
  }

  if (task.type === 'short-answer') {
    const given = typeof answer === 'string' ? normalize(answer) : '';
    if (task.accepted.some((item) => normalize(item) === given)) return 100;

    const template = completionTemplate(task.sentence ?? task.prompt);
    if (template) {
      const fullSentence = (item: string) => normalize(`${template.prefix} ${item} ${template.suffix}`);
      return task.accepted.some((item) => fullSentence(item) === given) ? 100 : 0;
    }

    return 0;
  }

  if (task.type === 'word-order') {
    const given = Array.isArray(answer) ? normalize(answer.join(' ')) : '';
    if (!given) return 0;
    return task.accepted.some((item) => normalize(item) === given) ? 100 : 0;
  }

  if (task.type === 'cloze') {
    if (!answer || Array.isArray(answer) || typeof answer === 'string') return 0;
    return task.blanks.every((blank) => normalize(answer[blank.id] ?? '') === normalize(blank.answer)) ? 100 : 0;
  }

  if (task.type === 'spot-error') {
    const given = Array.isArray(answer) ? [...answer].sort() : [];
    const expected = task.segments
      .filter((segment) => segment.error)
      .map((segment) => segment.id)
      .sort();
    return given.length === expected.length && given.every((value, index) => value === expected[index]) ? 100 : 0;
  }

  return 0;
}
