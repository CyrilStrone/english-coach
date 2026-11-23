import { transformObjectToArray } from '@local/core/functions';
import type { ILanguage } from '@local/core/types';

export const OBJECT_LANGUAGE: ILanguage = {
  'en-US': {
    value: 'en-US',
    label: 'English (US)',
    placeholder: 'English (US)',
    search: 'English, en-US',
  },
  'ru-RU': {
    value: 'ru-RU',
    label: '\u0420\u0443\u0441\u0441\u043a\u0438\u0439',
    placeholder: '\u0420\u0443\u0441\u0441\u043a\u0438\u0439',
    search: '\u0420\u0443\u0441\u0441\u043a\u0438\u0439, ru-RU',
  },
};

export const LIST_LANGUAGE = transformObjectToArray(OBJECT_LANGUAGE);
