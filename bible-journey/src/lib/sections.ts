import { BOOK_IDS } from '../i18n/books';
import type { Key } from './i18n';
const s = (key: Key, from: number, to: number, color: string) => ({ key, books: BOOK_IDS.slice(from, to), color });
/** Shelves of the library. Colours come from the app's own green, gold and navy. */
export const SECTIONS = [
  s('sec.law', 0, 5, '#1f4a38'), s('sec.history', 5, 17, '#2f6a52'), s('sec.wisdom', 17, 22, '#b88a2e'), s('sec.major', 22, 27, '#1b2c4a'), s('sec.minor', 27, 39, '#3d5580'),
  s('sec.gospels', 39, 44, '#1f4a38'), s('sec.paul', 44, 57, '#b88a2e'), s('sec.letters', 57, 66, '#1b2c4a'),
];
