import { CategoryMeta, WordEntry } from '../types/crossword';
import { CATEGORY_BOOST_PART1 } from './categoriesBoost1';
import { CATEGORY_BOOST_PART2 } from './categoriesBoost2';
import { CATEGORY_BOOST_PART3 } from './categoriesBoost3';
import { CATEGORY_EXTRA_PART1 } from './categoriesExtra1';
import { CATEGORY_EXTRA_PART2 } from './categoriesExtra2';
import { CATEGORY_EXTRA_PART3 } from './categoriesExtra3';
import { CATEGORY_WORDS_NEW } from './categoriesNew';
import { CATEGORY_WORDS_NEW_PART1 } from './categoriesNewPart1';
import { CATEGORY_WORDS_NEW_PART2 } from './categoriesNewPart2';
import { CATEGORY_WORDS_PART1 } from './categoriesPart1';
import { CATEGORY_WORDS_PART2 } from './categoriesPart2';
import { CATEGORY_WORDS_PART3 } from './categoriesPart3';
import { GENERAL_BOOST_WORDS } from './generalBoost';
import { CATEGORIES, GENERAL_WORDS } from './generalBanks';
import { GENERAL_EXTRA_WORDS } from './generalExtra';

const SOURCE_BANKS: Record<string, WordEntry[]>[] = [
  GENERAL_WORDS,
  GENERAL_EXTRA_WORDS,
  GENERAL_BOOST_WORDS,
  CATEGORY_WORDS_PART1,
  CATEGORY_EXTRA_PART1,
  CATEGORY_BOOST_PART1,
  CATEGORY_WORDS_PART2,
  CATEGORY_EXTRA_PART2,
  CATEGORY_BOOST_PART2,
  CATEGORY_WORDS_PART3,
  CATEGORY_EXTRA_PART3,
  CATEGORY_BOOST_PART3,
  CATEGORY_WORDS_NEW,
  CATEGORY_WORDS_NEW_PART1,
  CATEGORY_WORDS_NEW_PART2,
];

const RAW_BANKS: Record<string, WordEntry[]> = {};
for (const bank of SOURCE_BANKS) {
  for (const [catId, list] of Object.entries(bank)) {
    RAW_BANKS[catId] = [...(RAW_BANKS[catId] ?? []), ...list];
  }
}

const CLEAN_BANKS: Record<string, WordEntry[]> = {};

for (const [catId, entries] of Object.entries(RAW_BANKS)) {
  const seen = new Set<string>();
  const cleaned: WordEntry[] = [];
  for (const item of entries) {
    const word = item.word.toUpperCase().replace(/[^A-Z]/g, '');
    if (word.length >= 3 && word.length <= 14 && !seen.has(word)) {
      seen.add(word);
      cleaned.push({ word, clue: item.clue.trim() });
    }
  }
  CLEAN_BANKS[catId] = cleaned;
}

export { CATEGORIES };

export function getCategoryMeta(categoryId: string): CategoryMeta | undefined {
  return CATEGORIES.find((c) => c.id === categoryId);
}

export function getCategoryWords(categoryId: string): WordEntry[] {
  return CLEAN_BANKS[categoryId] ?? CLEAN_BANKS['general-normal'] ?? [];
}
