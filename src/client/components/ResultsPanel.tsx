import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Flame,
  MessageSquarePlus,
  Trophy,
} from 'lucide-react';
import { useState } from 'react';
import { formatDuration } from '../../shared/share';
import {
  CATEGORY_META,
  type Category,
  type DailyStateResponse,
} from '../../shared/types';
import { copyTextWithFallback, notifyToast } from '../lib/devvitBridge';

interface ResultsPanelProps {
  state: DailyStateResponse;
  sharing: boolean;
  shareMessage: string | null;
  onShareComment: () => void;
  onOpenLeaderboard: () => void;
  onOpenArchive: () => void;
}

const CATEGORIES: Category[] = [
  'ad_copy',
  'headline',
  'product_claim',
  'ai_trap',
];

export function ResultsPanel({
  state,
  sharing,
  shareMessage,
  onShareComment,
  onOpenLeaderboard,
  onOpenArchive,
}: ResultsPanelProps) {
  const [copied, setCopied] = useState(false);
  const [showRecap, setShowRecap] = useState(false);

  const orderedRounds = [...state.rounds].sort(
    (a, b) => a.roundIndex - b.roundIndex
  );

  const handleCopy = async () => {
    if (!state.shareText) return;
    const ok = await copyTextWithFallback(state.shareText);
    if (ok) {
      setCopied(true);
      notifyToast('Spoiler-free result copied!');
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div className="flex flex-col gap-3 animate-card">
      {/* Main Verdict Card */}
      <section className="proof-card rounded-xl p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-2 border-b-2 border-[#171614] pb-3">
          <div>
            <div className="font-mono-label text-[10px] font-bold uppercase tracking-widest text-[#5c574e]">
              {state.mode === 'archive'
                ? `ARCHIVE PRACTICE · ISSUE #${state.issueNumber}`
                : `FINAL VERDICT · ISSUE #${state.issueNumber}`}
            </div>
            <h2 className="font-editorial text-2xl sm:text-[26px] font-bold text-[#171614] leading-tight mt-0.5">
              {state.playerTitle ?? 'Edition Complete'}
            </h2>
            <p className="text-xs text-[#5c574e] mt-0.5">
              “{state.theme}” · {state.editorialDate}
            </p>
          </div>
          <div className="proof-card-sm rounded-lg px-3 py-1.5 text-center shrink-0 bg-[#f6f2e9]">
            <div className="font-editorial text-2xl font-bold leading-none text-[#171614] tabular-nums">
              {state.score}/5
            </div>
            <div className="font-mono-label text-[9px] uppercase tracking-wider text-[#5c574e] mt-0.5">
              SCORE
            </div>
          </div>
        </div>

        {/* Visual Wordle Grid */}
        <div className="flex flex-col items-center gap-2 py-1">
          <div className="flex items-center gap-2">
            {orderedRounds.map((r) => (
              <div
                key={r.itemId}
                title={`Round ${r.roundIndex + 1}: ${r.correct ? 'Correct' : 'Missed'}`}
                className={`w-10 h-10 rounded-lg border-2 border-[#171614] flex items-center justify-center font-mono-label font-extrabold text-sm shadow-[2px_2px_0_#171614] ${
                  r.correct
                    ? 'bg-[#166b4b] text-[#fffdf8]'
                    : 'bg-[#c93827] text-[#fffdf8]'
                }`}
              >
                {r.correct ? '✓' : '✗'}
              </div>
            ))}
          </div>
          <div className="flex items-center justify-center gap-4 text-xs font-mono-label text-[#5c574e] pt-1 flex-wrap">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {formatDuration(state.durationSec)}
            </span>
            {state.mode === 'daily' && (
              <>
                <span className="inline-flex items-center gap-1 text-[#9c5a08] font-bold">
                  <Flame className="w-3.5 h-3.5" />
                  {state.stats.currentStreak}d streak
                </span>
                {state.dailyRank !== null && (
                  <span className="inline-flex items-center gap-1 text-[#171614] font-bold">
                    <Trophy className="w-3.5 h-3.5" />#{state.dailyRank} today
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        {/* Share Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {state.mode === 'daily' && (
            <button
              type="button"
              disabled={sharing || state.hasSharedComment}
              onClick={onShareComment}
              className="ink-button cursor-pointer rounded-lg bg-[#171614] hover:bg-[#2a2824] text-[#fffdf8] py-2.5 px-3 font-bold text-xs sm:text-[13px] flex items-center justify-center gap-1.5"
            >
              {state.hasSharedComment ? (
                <>
                  <Check className="w-4 h-4 text-[#6ee7b7]" />
                  <span>Posted to Comments</span>
                </>
              ) : (
                <>
                  <MessageSquarePlus className="w-4 h-4" />
                  <span>{sharing ? 'Posting…' : 'Post Score to Comments'}</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className={`ink-button cursor-pointer rounded-lg bg-[#f6f2e9] hover:bg-[#ebe4d5] text-[#171614] py-2.5 px-3 font-bold text-xs sm:text-[13px] flex items-center justify-center gap-1.5 ${
              state.mode === 'archive' ? 'sm:col-span-2' : ''
            }`}
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#166b4b]" />
                <span>Copied Spoiler-Free Grid!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy Spoiler-Free Grid</span>
              </>
            )}
          </button>
        </div>

        {shareMessage && (
          <p className="text-xs text-center font-medium text-[#166b4b] bg-[#e5f4ec] border border-[#9fd4b9] rounded-md px-2.5 py-1.5 m-0">
            {shareMessage}
          </p>
        )}

        {/* Quick Next Actions */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#e5decb] text-xs">
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="cursor-pointer font-bold text-[#171614] underline underline-offset-2 hover:text-[#166b4b]"
          >
            See Subreddit Rankings →
          </button>
          <button
            type="button"
            onClick={onOpenArchive}
            className="cursor-pointer font-bold text-[#5c574e] underline underline-offset-2 hover:text-[#171614]"
          >
            Play Archive Practice →
          </button>
        </div>
      </section>

      {/* Lifetime Career Stats & Category Accuracy */}
      {state.mode === 'daily' && (
        <section className="proof-card-sm rounded-xl p-3.5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono-label text-[10px] font-bold uppercase tracking-wider text-[#5c574e]">
              Your Career Record ({state.stats.gamesPlayed}{' '}
              {state.stats.gamesPlayed === 1 ? 'day' : 'days'})
            </span>
            <span className="font-mono-label text-[11px] font-bold text-[#171614]">
              Best Streak: {state.stats.bestStreak}d
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CATEGORIES.map((cat) => {
              const stat = state.stats.categoryStats[cat];
              const pct =
                stat.total > 0
                  ? Math.round((stat.correct / stat.total) * 100)
                  : null;
              return (
                <div
                  key={cat}
                  className="bg-[#f6f2e9] border border-[#d8cfc0] rounded-lg px-2.5 py-1.5"
                >
                  <div className="font-mono-label text-[9px] font-bold uppercase text-[#5c574e] truncate">
                    {CATEGORY_META[cat].shortLabel}
                  </div>
                  <div className="text-sm font-bold text-[#171614] tabular-nums mt-0.5">
                    {pct !== null ? `${pct}%` : '—'}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Expandable Forensic Recap */}
      <section className="proof-card-sm rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowRecap((v) => !v)}
          className="w-full cursor-pointer px-4 py-2.5 flex items-center justify-between text-xs font-bold uppercase font-mono-label tracking-wider text-[#171614] bg-[#f6f2e9] hover:bg-[#ebe4d5]"
        >
          <span>Review All 5 Specimens & Tells</span>
          {showRecap ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </button>

        {showRecap && (
          <div className="divide-y divide-[#e5decb] bg-[#fffdf8]">
            {orderedRounds.map((r) => {
              const item = state.items[r.roundIndex];
              if (!item) return null;
              return (
                <div key={r.itemId} className="p-3.5 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-[#171614]">
                      #{r.roundIndex + 1} · {item.brandOrSource}
                    </span>
                    <span
                      className={`font-mono-label text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                        r.correct
                          ? 'bg-[#e5f4ec] text-[#145c40]'
                          : 'bg-[#fcebe8] text-[#9c2417]'
                      }`}
                    >
                      {r.answer === 'real' ? 'HUMAN' : 'AI'} ·{' '}
                      {r.correct ? '✓' : '✗'}
                    </span>
                  </div>
                  <p className="font-editorial text-[13px] text-[#2a2824] leading-snug m-0">
                    “{item.text}”
                  </p>
                  <p className="text-xs text-[#5c574e] leading-snug m-0">
                    <strong className="text-[#171614]">Tell:</strong>{' '}
                    {r.explanation} ({r.community.correctPercent}% spotted)
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
