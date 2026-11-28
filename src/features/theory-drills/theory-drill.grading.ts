import type {
  TheoryClozeTask,
  TheoryRuleTask,
  TheoryTask,
  TheoryTaskResult,
  TheoryTransformTask,
} from './theory-drill.schema';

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
    blanks: [],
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
    blanks: [],
  };
}

export function gradeTheoryRule(task: TheoryRuleTask, answers: Record<string, string>): TheoryTaskResult {
  const blanks = task.blanks.map((blank) => {
    const given = answers[blank.id] ?? '';

    return {
      blankId: blank.id,
      given,
      expected: blank.answer,
      correct: normalizeTheoryAnswer(given) === normalizeTheoryAnswer(blank.answer),
    };
  });
  const correctCount = blanks.filter((blank) => blank.correct).length;
  const score = Math.round((correctCount / Math.max(1, blanks.length)) * 100);

  return {
    taskId: task.id,
    type: 'rule',
    given: blanks.map((blank) => `${blank.blankId}: ${blank.given}`).join('; '),
    correct: correctCount === blanks.length,
    score,
    expected: blanks.map((blank) => blank.expected).join(' · '),
    explanation: task.explanation,
    missingPoints: [],
    coveredPoints: [],
    comment: null,
    blanks,
  };
}

/** Objective tasks carry a fixed result; explain tasks are graded by AI. */
export function isObjectiveTask(task: TheoryTask): task is TheoryClozeTask | TheoryTransformTask | TheoryRuleTask {
  return task.type === 'cloze' || task.type === 'transform' || task.type === 'rule';
}
