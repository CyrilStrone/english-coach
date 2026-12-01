import type { TestTask } from '@local/features/packs/packs.schema';
import { cn } from '@local/lib/utils';

function taskSentence(task: TestTask) {
  return task.type === 'single-choice' || task.type === 'multiple-choice' || task.type === 'short-answer'
    ? task.sentence
    : undefined;
}

/** The separate sentence a task is about, shown as a quote apart from the instruction. */
export function TaskSentence({ large, task }: { large?: boolean; task: TestTask }) {
  const sentence = taskSentence(task);
  if (!sentence) return null;

  return (
    <p className={cn('border-s-2 border-primary/40 ps-4 font-serif leading-relaxed', large ? 'text-2xl' : 'text-lg')}>
      {sentence}
    </p>
  );
}
