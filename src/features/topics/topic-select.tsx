import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@local/components/ui/select';
import { localizedText } from '@local/lib/utils';

import { useTranslation } from 'react-i18next';

import { TOPICS } from './topics.registry';
import { TOPIC_LEVELS } from './topics.schema';

interface TopicSelectProps {
  ariaLabel: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  value: string;
}

export function TopicSelect({ ariaLabel, onValueChange, placeholder, value }: TopicSelectProps) {
  const { i18n } = useTranslation();

  return (
    <Select onValueChange={onValueChange} value={value}>
      <SelectTrigger aria-label={ariaLabel} className='w-full shrink-0 sm:w-72' size='sm'>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {TOPIC_LEVELS.map((level) => {
          const topics = TOPICS.filter((topic) => topic.level === level);
          if (topics.length === 0) return null;

          return (
            <SelectGroup key={level}>
              <SelectLabel>{level}</SelectLabel>
              {topics.map((topic) => (
                <SelectItem key={topic.id} value={topic.id}>
                  {localizedText(topic.title, i18n.language)}
                </SelectItem>
              ))}
            </SelectGroup>
          );
        })}
      </SelectContent>
    </Select>
  );
}
