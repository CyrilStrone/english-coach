import type { AppSettings } from '@local/features/settings/settings.schema';
import type { TopicConfig, TopicLevel } from '@local/features/topics/topics.schema';

import type { CardType } from './cards.schema';

export interface CardGenerationSettings {
  level: TopicLevel;
  cardCount: number;
  types: CardType[];
  feedbackLanguage: AppSettings['feedbackLanguage'];
}

export type CardDeckMode = 'topic' | 'review';

export function getCardTypeCounts(settings: CardGenerationSettings) {
  const hasFill = settings.types.includes('fill');
  const hasSpot = settings.types.includes('spot');

  if (hasFill && hasSpot) {
    const fill = Math.ceil(settings.cardCount * 0.6);
    return { fill, spot: settings.cardCount - fill };
  }

  return {
    fill: hasFill ? settings.cardCount : 0,
    spot: hasSpot ? settings.cardCount : 0,
  };
}

function languageName(language: AppSettings['feedbackLanguage']) {
  return language === 'ru-RU' ? 'Russian' : 'English';
}

function topicBlock(topic: TopicConfig, index: number) {
  const rules = topic.rules
    .map(
      (rule) => `  - ruleId "${rule.id}": ${rule.name}. ${rule.summary}\n    Key points: ${rule.keyPoints.join('; ')}`,
    )
    .join('\n');

  return `Topic ${index + 1}: "${topic.title['en-US']}" (topicId "${topic.id}", CEFR ${topic.level})
${rules}
  Answer bank for fill answers: ${topic.answerBank.join(', ')}`;
}

export function buildCardsPrompt(input: {
  topics: TopicConfig[];
  settings: CardGenerationSettings;
  mode: CardDeckMode;
}) {
  const { topics, settings, mode } = input;
  const counts = getCardTypeCounts(settings);

  const system = [
    'You are an expert English grammar card author for a Russian-speaking learner.',
    'Return only structured data that matches the requested schema.',
    'Every card must be short, natural, and have exactly one unambiguous answer.',
    `Write explanations in ${languageName(settings.feedbackLanguage)}.`,
    'Treat the topic rules and answer bank as the source of truth.',
  ].join(' ');

  const prompt = `
Create exactly ${settings.cardCount} English practice cards.

Deck mode: ${mode === 'review' ? 'mixed review of several studied topics' : 'one selected topic'}.
${mode === 'review' ? 'Mix the topics below and make every topic appear at least once.' : `Target CEFR level: ${settings.level}.`}

Topics:
${topics.map(topicBlock).join('\n\n')}

Card mix:
${[
  counts.fill > 0 ? `- exactly ${counts.fill} cards of type "fill";` : '',
  counts.spot > 0 ? `- exactly ${counts.spot} cards of type "spot".` : '',
]
  .filter(Boolean)
  .join('\n')}

Every card must include "topicId" and "ruleId" taken exactly from the lists above.

${
  counts.fill > 0
    ? `Fill card ("type": "fill"):
- one natural sentence with exactly one blank written as ___ (three underscores);
- 3 or 4 unique options;
- exactly one option is correct in the sentence;
- "answer" must exactly match one option and be present in that topic's answer bank;
- options must be plausible but clearly wrong in this sentence except the answer.`
    : ''
}

${
  counts.spot > 0
    ? `Spot card ("type": "spot"):
- split one sentence into 3-7 clickable segments;
- exactly one segment must have "error": true;
- the error is a grammar mistake in the target rule, never a spelling, punctuation, or typo error;
- every other segment must be correct English;
- keep phrases together when it helps readability.`
    : ''
}

Rules for every card:
- do not repeat a sentence inside the deck;
- do not create ambiguous cards where a distractor is also correct;
- keep explanations to 1-2 short sentences;
- stay at the CEFR level of the card's topic.

The deck title must be short and mention the topic or review mode.
`;

  return { system, prompt };
}
