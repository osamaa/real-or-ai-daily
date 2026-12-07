import {
  formatEditorialDate,
  getIssueNumber,
  isStrictlyPastUtcDate,
  parseUtcDateMs,
} from '../../shared/dates';
import type {
  Category,
  DailyPuzzle,
  PublicPuzzleItem,
  PuzzleItem,
} from '../../shared/types';
import { PUZZLES_BATCH_1 } from './batch1';
import { PUZZLES_BATCH_2 } from './batch2';
import { PUZZLES_BATCH_3 } from './batch3';
import { PUZZLES_BATCH_4 } from './batch4';

export const ALL_HANDCRAFTED_PUZZLES: readonly DailyPuzzle[] = [
  ...PUZZLES_BATCH_1,
  ...PUZZLES_BATCH_2,
  ...PUZZLES_BATCH_3,
  ...PUZZLES_BATCH_4,
];

const PUZZLE_BY_DATE = new Map<string, DailyPuzzle>(
  ALL_HANDCRAFTED_PUZZLES.map((p) => [p.utcDate, p])
);

const ALL_ITEMS: readonly PuzzleItem[] = ALL_HANDCRAFTED_PUZZLES.flatMap(
  (p) => p.items
);

const ITEMS_BY_CATEGORY: Record<Category, readonly PuzzleItem[]> = {
  ad_copy: ALL_ITEMS.filter((i) => i.category === 'ad_copy'),
  headline: ALL_ITEMS.filter((i) => i.category === 'headline'),
  product_claim: ALL_ITEMS.filter((i) => i.category === 'product_claim'),
  ai_trap: ALL_ITEMS.filter((i) => i.category === 'ai_trap'),
};

const FALLBACK_THEMES = [
  'Daily Forensic Desk',
  'Copy & Clichés Edition',
  'Humanity Check',
  'Signal vs Slop',
  'Editorial Audit',
  'The Fine Print',
  'Subtext & Tell-Tales',
  'Machine Cadence Desk',
] as const;

function fnv1aHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Deterministically builds a balanced 5-round daily puzzle for any UTC date
 * outside the 40 explicitly dated handcrafted editions so the game works forever.
 */
function buildDeterministicFallbackPuzzle(utcDate: string): DailyPuzzle {
  const seed = fnv1aHash(`real-or-ai-daily:${utcDate}`);
  const issueNumber = getIssueNumber(utcDate);
  const categories: Category[] = [
    'ad_copy',
    'headline',
    'product_claim',
    'ai_trap',
  ];
  const bonusCategory = categories[seed % categories.length]!;
  const roundCategories: [Category, Category, Category, Category, Category] = [
    'ad_copy',
    'headline',
    'product_claim',
    bonusCategory,
    'ai_trap',
  ];

  // Aim for a balanced mix (2 real / 3 ai OR 3 real / 2 ai)
  const targetReal = seed % 2 === 0 ? 3 : 2;
  const usedIds = new Set<string>();
  const picked: PuzzleItem[] = [];
  let realCount = 0;

  for (let idx = 0; idx < 5; idx++) {
    const cat = roundCategories[idx]!;
    const pool = ITEMS_BY_CATEGORY[cat];
    const remaining = 5 - idx;
    const needReal = targetReal - realCount;
    let preferredAnswer: 'real' | 'ai' | null = null;
    if (needReal <= 0) preferredAnswer = 'ai';
    else if (needReal >= remaining) preferredAnswer = 'real';

    const candidates = pool.filter(
      (item) =>
        !usedIds.has(item.id) &&
        (preferredAnswer === null || item.answer === preferredAnswer)
    );
    const activePool =
      candidates.length > 0
        ? candidates
        : pool.filter((item) => !usedIds.has(item.id));

    const itemHash = fnv1aHash(`${utcDate}:round:${idx}:${seed}`);
    const chosen = activePool[itemHash % activePool.length]!;
    usedIds.add(chosen.id);
    if (chosen.answer === 'real') realCount++;
    picked.push({
      ...chosen,
      id: `${utcDate}-${idx + 1}`,
    });
  }

  return {
    utcDate,
    issueNumber,
    theme: FALLBACK_THEMES[seed % FALLBACK_THEMES.length]!,
    items: [picked[0]!, picked[1]!, picked[2]!, picked[3]!, picked[4]!],
  };
}

export function getPuzzleForUtcDate(utcDate: string): DailyPuzzle {
  const exact = PUZZLE_BY_DATE.get(utcDate);
  if (exact) return exact;
  return buildDeterministicFallbackPuzzle(utcDate);
}

/**
 * Strips answers and explanations so the client NEVER receives solutions
 * before submitting a guess.
 */
export function toPublicItems(puzzle: DailyPuzzle): PublicPuzzleItem[] {
  return puzzle.items.map((item, idx) => ({
    id: item.id,
    roundIndex: idx,
    category: item.category,
    brandOrSource: item.brandOrSource,
    contextLabel: item.contextLabel,
    text: item.text,
    difficulty: item.difficulty,
  }));
}

export function listPastHandcraftedPuzzles(todayUtc: string): Array<{
  utcDate: string;
  issueNumber: number;
  editorialDate: string;
  theme: string;
}> {
  return ALL_HANDCRAFTED_PUZZLES.filter((p) =>
    isStrictlyPastUtcDate(p.utcDate, todayUtc)
  )
    .sort((a, b) => parseUtcDateMs(b.utcDate) - parseUtcDateMs(a.utcDate))
    .map((p) => ({
      utcDate: p.utcDate,
      issueNumber: p.issueNumber,
      editorialDate: formatEditorialDate(p.utcDate),
      theme: p.theme,
    }));
}
