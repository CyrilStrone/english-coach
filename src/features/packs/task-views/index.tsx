import type { TestTask } from '@local/features/packs/packs.schema';

import { ChoiceTaskView } from './choice-task';
import { ClozeTaskView } from './cloze-task';
import { CodeTaskView } from './code-task';
import { OpenResponseTaskView } from './open-response-task';
import { ShortAnswerTaskView } from './short-answer-task';
import { SpotErrorTaskView } from './spot-error-task';
import type { BaseTaskViewProps } from './types';
import { WordOrderTaskView } from './word-order-task';

export { TaskSentence } from './task-sentence';

export function TaskView({ task, ...props }: BaseTaskViewProps & { task: TestTask }) {
  switch (task.type) {
    case 'single-choice':
    case 'multiple-choice':
      return <ChoiceTaskView {...props} task={task} />;
    case 'cloze':
      return <ClozeTaskView {...props} task={task} />;
    case 'spot-error':
      return <SpotErrorTaskView {...props} task={task} />;
    case 'word-order':
      return <WordOrderTaskView {...props} task={task} />;
    case 'code-line':
    case 'code-block':
      return <CodeTaskView {...props} task={task} />;
    case 'short-answer':
      return <ShortAnswerTaskView {...props} task={task} />;
    case 'open-response':
      return <OpenResponseTaskView {...props} task={task} />;
  }
}
