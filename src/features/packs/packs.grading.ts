import type { TaskEvaluation, TestTask } from './packs.schema';

type AnswerValue = string | string[] | Record<string, string>;

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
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
