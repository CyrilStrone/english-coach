export type ILanguageKeys = 'en-US' | 'ru-RU';
export type ILanguage = Record<
  ILanguageKeys,
  { value: ILanguageKeys; label: string; placeholder: string; search: string }
>;
