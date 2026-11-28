import type { TheoryClozeTask, TheoryTask, TheoryTaskResult, TheoryTransformTask } from './theory-drill.schema';

export function normalizeTheoryAnswer(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[.,!?;:]/g, '')
    .replace(/\s+/g, ' ');
}

export function gradeTheoryCloze(task: TheoryClozeTask, given: string): TheoryTaskResult {
  const correct = normalizeTheoryAnswer(given) === normalizeTheoryAnswer(task.answer);

  return {
    taskId: task.id,
    type: 'cloze',
    given,
    correct,
    score: correct ? 100 : 0,
    expected: task.answer,
    explanation: task.explanation,
    missingPoints: [],
    coveredPoints: [],
    comment: null,
  };
}

export function gradeTheoryTransform(task: TheoryTransformTask, given: string): TheoryTaskResult {
  const normalized = normalizeTheoryAnswer(given);
  const correct = task.answers.some((answer) => normalizeTheoryAnswer(answer) === normalized);

  return {
    taskId: task.id,
    type: 'transform',
    given,
    correct,
    score: correct ? 100 : 0,
    expected: task.answers[0] ?? '',
    explanation: task.explanation,
    missingPoints: [],
    coveredPoints: [],
    comment: null,
  };
}

/** Objective tasks carry a fixed result; explain tasks are graded by AI. */
export function isObjectiveTask(task: TheoryTask): task is TheoryClozeTask | TheoryTransformTask {
  return task.type === 'cloze' || task.type === 'transform';
}
