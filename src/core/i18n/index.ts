import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';

import translationEn from '../../../public/locales/en-US/translation.json';
import translationRu from '../../../public/locales/ru-RU/translation.json';
import { OBJECT_LANGUAGE } from '../consts';
import { ILanguageKeys } from '../types';

export const defaultNS: INameSpace = 'translation';
export const fallbackLng = OBJECT_LANGUAGE['ru-RU'].value as ILanguageKeys;
export const supportedLngs = Object.values(OBJECT_LANGUAGE).map((lang) => lang.value) as ILanguageKeys[];
export const browserLng = navigator.language;

export type INameSpace = 'translation';

export type IResources = typeof translationRu;

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    defaultNS,
    resources: {
      'ru-RU': { translation: translationRu },
      'en-US': { translation: translationEn },
    },
    supportedLngs: supportedLngs,
    fallbackLng: fallbackLng,
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      convertDetectedLanguage: (lng: string) => {
        if (lng.toLowerCase().startsWith('ru')) return 'ru-RU';
        if (lng.toLowerCase().startsWith('en')) return 'en-US';
        return fallbackLng;
      },
    },
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  });

export { i18n };
