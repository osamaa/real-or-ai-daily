import { describe, expect, it } from 'vitest';
import { getNextUtcDate } from '../src/shared/dates';
import {
  ALL_HANDCRAFTED_PUZZLES,
  getPuzzleForUtcDate,
  toPublicItems,
} from '../src/server/puzzles';

const FORBIDDEN_PATTERNS = [
  /lorem\s+ipsum/i,
  /\bTODO\b/,
  /\bTBD\b/,
  /\[placeholder\]/i,
];

describe('Puzzle Bank Integrity', () => {
  it('contains at least 35 handcrafted UTC daily editions (40 built) covering Dec 1 2026 through Jan 9 2027 continuously', () => {
    expect(ALL_HANDCRAFTED_PUZZLES.length).toBeGreaterThanOrEqual(35);
    expect(ALL_HANDCRAFTED_PUZZLES.length).toBe(40);

    let cursor = '2026-12-01';
    for (let i = 0; i < 40; i++) {
      const puzzle = ALL_HANDCRAFTED_PUZZLES[i];
      expect(puzzle?.utcDate).toBe(cursor);
      expect(puzzle?.issueNumber).toBe(i + 1);
      cursor = getNextUtcDate(cursor);
    }
  });

  it('has 200 unique item IDs and 200 unique specimen texts with balanced real/ai answers and all 4 categories per day', () => {
    const ids = new Set<string>();
    const texts = new Set<string>();
    let totalReal = 0;
    let totalAi = 0;

    for (const puzzle of ALL_HANDCRAFTED_PUZZLES) {
      expect(puzzle.items).toHaveLength(5);
      expect(puzzle.theme.trim().length).toBeGreaterThan(3);

      const categories = new Set(puzzle.items.map((i) => i.category));
      expect(categories.has('ad_copy')).toBe(true);
      expect(categories.has('headline')).toBe(true);
      expect(categories.has('product_claim')).toBe(true);
      expect(categories.has('ai_trap')).toBe(true);

      const dayReal = puzzle.items.filter((i) => i.answer === 'real').length;
      const dayAi = puzzle.items.filter((i) => i.answer === 'ai').length;
      expect(dayReal).toBeGreaterThanOrEqual(2);
      expect(dayReal).toBeLessThanOrEqual(3);
      expect(dayReal + dayAi).toBe(5);
      totalReal += dayReal;
      totalAi += dayAi;

      for (const item of puzzle.items) {
        expect(ids.has(item.id)).toBe(false);
        ids.add(item.id);

        const normText = item.text.trim().toLowerCase();
        expect(texts.has(normText)).toBe(false);
        texts.add(normText);

        expect(item.brandOrSource.trim().length).toBeGreaterThan(2);
        expect(item.contextLabel.trim().length).toBeGreaterThan(2);
        expect(item.text.trim().length).toBeGreaterThan(25);
        expect(item.explanation.trim().length).toBeGreaterThan(20);

        const combined = `${item.brandOrSource} ${item.contextLabel} ${item.text} ${item.explanation}`;
        for (const pattern of FORBIDDEN_PATTERNS) {
          expect(pattern.test(combined)).toBe(false);
        }
      }
    }

    expect(ids.size).toBe(200);
    expect(texts.size).toBe(200);
    expect(Math.abs(totalReal - totalAi)).toBeLessThanOrEqual(20);
  });

  it('deterministically generates valid, balanced 5-round puzzles for any date outside the handcrafted window', () => {
    const a = getPuzzleForUtcDate('2027-06-15');
    const b = getPuzzleForUtcDate('2027-06-15');
    expect(a).toEqual(b);
    expect(a.items).toHaveLength(5);

    const cats = new Set(a.items.map((i) => i.category));
    expect(cats.has('ad_copy')).toBe(true);
    expect(cats.has('headline')).toBe(true);
    expect(cats.has('product_claim')).toBe(true);
    expect(cats.has('ai_trap')).toBe(true);

    const realCount = a.items.filter((i) => i.answer === 'real').length;
    expect(realCount).toBeGreaterThanOrEqual(2);
    expect(realCount).toBeLessThanOrEqual(3);
  });

  it('toPublicItems strips answer and explanation completely', () => {
    const puzzle = getPuzzleForUtcDate('2026-12-07');
    const publicItems = toPublicItems(puzzle);
    expect(publicItems).toHaveLength(5);
    for (const item of publicItems) {
      expect('answer' in item).toBe(false);
      expect('explanation' in item).toBe(false);
    }
  });
});
