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
    .replace(/[.!?…]+$/, '');
}

export function taskScore(task: TestTask, answer: AnswerValue, evaluation?: Pick<TaskEvaluation, 'score'>) {
  if (task.type === 'open-response') return evaluation?.score ?? 0;

  if (task.type === 'single-choice') return answer === task.answer ? 100 : 0;

  if (task.type === 'multiple-choice') {
    const given = Array.isArray(answer) ? [...answer].sort() : [];
    const expected = [...task.answers].sort();
    return given.length === expected.length && given.every((value, index) => value === expected[index]) ? 100 : 0;
  }

  if (task.type === 'short-answer') {
    const given = typeof answer === 'string' ? normalize(answer) : '';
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
