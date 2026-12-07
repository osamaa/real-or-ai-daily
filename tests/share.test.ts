import { describe, expect, it } from 'vitest';
import { formatShareText, getPlayerTitle } from '../src/shared/share';

describe('Spoiler-Free Share Formatter', () => {
  it('formats a daily Wordle-style share card without spoiling answers or specimen text', () => {
    const text = formatShareText({
      issueNumber: 7,
      utcDate: '2026-12-07',
      rounds: [
        { roundIndex: 0, correct: true },
        { roundIndex: 1, correct: true },
        { roundIndex: 2, correct: false },
        { roundIndex: 3, correct: true },
        { roundIndex: 4, correct: true },
      ],
      streak: 3,
      durationSec: 42,
      mode: 'daily',
    });

    expect(text).toContain('Real or AI? Daily #7 (2026-12-07) — 4/5');
    expect(text).toContain('🔥 Streak: 3');
    expect(text).toContain('⏱ 42s');
    expect(text).toContain('🟩🟩🟥🟩🟩');
    expect(text).toContain('Copy Desk Veteran');
    expect(text).toContain('Beat my score in the post above!');
    // Spoiler check: never mentions real/ai answers
    expect(text).not.toMatch(/human|synthetic|duskline|gritstone/i);
  });

  it('formats archive practice share cards distinctly without daily streak', () => {
    const text = formatShareText({
      issueNumber: 2,
      utcDate: '2026-12-02',
      rounds: [
        { roundIndex: 0, correct: true },
        { roundIndex: 1, correct: true },
        { roundIndex: 2, correct: true },
        { roundIndex: 3, correct: true },
        { roundIndex: 4, correct: true },
      ],
      streak: 5,
      durationSec: 65,
      mode: 'archive',
    });

    expect(text).toContain('Real or AI? Archive #2 (2026-12-02) — 5/5');
    expect(text).toContain('⏱ 1m 05s');
    expect(text).toContain('🟩🟩🟩🟩🟩');
    expect(text).not.toContain('Streak');
    expect(getPlayerTitle(5)).toBe('Certified Turing Detective');
  });
});
