import type { RoundRecord } from './types';

export function getPlayerTitle(score: number): string {
  switch (score) {
    case 5:
      return 'Certified Turing Detective';
    case 4:
      return 'Copy Desk Veteran';
    case 3:
      return 'Sharp Eyed Skeptic';
    case 2:
      return 'Mostly Human';
    case 1:
      return 'Easy Mark for the Bots';
    default:
      return 'Officially Fooled by Slop';
  }
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) {
    return '--';
  }
  const safe = Math.max(1, Math.round(seconds));
  if (safe < 60) return `${safe}s`;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export interface ShareCardInput {
  issueNumber: number;
  utcDate: string;
  rounds: readonly Pick<RoundRecord, 'roundIndex' | 'correct'>[];
  streak: number;
  durationSec?: number | null;
  mode?: 'daily' | 'archive';
}

export function formatShareText(input: ShareCardInput): string {
  const ordered = [...input.rounds].sort((a, b) => a.roundIndex - b.roundIndex);
  const score = ordered.filter((r) => r.correct).length;
  const total = ordered.length || 5;
  const grid = ordered.map((r) => (r.correct ? '🟩' : '🟥')).join('');
  const title = getPlayerTitle(score);
  const timePart =
    input.durationSec && input.durationSec > 0
      ? ` · ⏱ ${formatDuration(input.durationSec)}`
      : '';

  if (input.mode === 'archive') {
    return [
      `Real or AI? Archive #${input.issueNumber} (${input.utcDate}) — ${score}/${total}${timePart}`,
      grid,
      `${title} · Play today's edition in the post above!`,
    ].join('\n');
  }

  const streakPart = input.streak > 0 ? ` · 🔥 Streak: ${input.streak}` : '';
  return [
    `Real or AI? Daily #${input.issueNumber} (${input.utcDate}) — ${score}/${total}${streakPart}${timePart}`,
    grid,
    `${title} · Beat my score in the post above!`,
  ].join('\n');
}
