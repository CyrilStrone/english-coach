import { normalizeAnswer } from '@local/lib/utils';

import type { ClozeExercise, GeneratedTest } from './test.schema';

export type SentenceSegment = { type: 'text'; value: string } | { type: 'blank'; id: string };

export function parseSentence(text: string): SentenceSegment[] {
  const segments: SentenceSegment[] = [];
  const regex = /\{\{([a-zA-Z0-9_-]+)\}\}/g;
  let lastIndex = 0;
  let match = regex.exec(text);

  while (match) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    segments.push({ type: 'blank', id: match[1] });
    lastIndex = match.index + match[0].length;
    match = regex.exec(text);
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return segments;
}

export function getExerciseBlanks(exercise: ClozeExercise) {
  return exercise.blanks;
}

export function getTestBlankCount(test: GeneratedTest) {
  return test.clozeExercises.reduce((sum, exercise) => sum + exercise.blanks.length, 0);
}

export function getFilledBlankCount(test: GeneratedTest, answers: Record<string, string>) {
  return test.clozeExercises.reduce(
    (sum, exercise) => sum + exercise.blanks.filter((blank) => Boolean(answers[blank.id]?.trim())).length,
    0,
  );
}

export function gradeCloze(test: GeneratedTest, answers: Record<string, string>) {
  const items = test.clozeExercises.flatMap((exercise) =>
    exercise.blanks.map((blank) => {
      const given = answers[blank.id] ?? '';
      return {
        exerciseId: exercise.id,
        blankId: blank.id,
        given,
        expected: blank.answer,
        correct: normalizeAnswer(given) === normalizeAnswer(blank.answer),
        explanation: blank.explanation,
      };
    }),
  );

  const correct = items.filter((item) => item.correct).length;
  const total = items.length;

  return {
    correct,
    total,
    score: total === 0 ? 0 : Math.round((correct / total) * 100),
    items,
  };
}
