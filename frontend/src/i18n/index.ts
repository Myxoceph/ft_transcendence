import { en } from './en';
import { tr } from './tr';
import { de } from './de';

export type Language = 'en' | 'tr' | 'de';

export const translations = { en, tr, de } as const;

export type { Translations } from './en';
