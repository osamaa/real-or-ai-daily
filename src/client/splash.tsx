import './index.css';

import { Flame, Play, Trophy, Users } from 'lucide-react';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CATEGORY_META, type DailySummary } from '../shared/types';
import { apiGetSummary } from './lib/api';
import { openExpandedGame } from './lib/devvitBridge';

function SplashApp() {
  const [summary, setSummary] = useState<DailySummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiGetSummary()
      .then((data) => {
        if (!cancelled) setSummary(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load edition');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const issueLabel = summary ? `ISSUE #${summary.issueNumber}` : 'DAILY EDITION';
  const dateLabel = summary ? summary.editorialDate : 'TODAY · UTC';

  return (
    <main className="paper-bg min-h-full w-full flex items-center justify-center p-3 sm:p-4">
      <div className="proof-card w-full max-w-[420px] rounded-xl p-4 sm:p-5 flex flex-col gap-3.5 animate-card">
        {/* Top Masthead Rule */}
        <div className="border-b-2 border-[#171614] pb-2.5">
          <div className="flex items-center justify-between text-[11px] font-mono-label font-semibold tracking-wider text-[#5c574e] uppercase">
            <span>{issueLabel}</span>
            <span>{dateLabel}</span>
          </div>

          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <h1 className="font-editorial text-[28px] sm:text-[32px] leading-[1.05] font-bold tracking-tight text-[#171614]">
              Real or AI?
            </h1>
            <span className="font-mono-label text-[11px] font-bold uppercase tracking-widest px-2 py-0.5 border-2 border-[#c93827] text-[#c93827] bg-[#fcebe8] -rotate-2 shrink-0">
              DAILY
            </span>
          </div>

          <p className="mt-1.5 text-[13px] leading-snug text-[#5c574e]">
            {summary
              ? `Edition: "${summary.theme}" — 5 real-world ads, headlines & replies. Spot the machine.`
              : 'Five real-world ads, headlines & replies. Spot the machine before the feed fools you.'}
          </p>
        </div>

        {/* Live Community Pulse */}
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-[#f6f2e9] border border-[#d8cfc0] rounded-lg px-2.5 py-2 text-center">
            <div className="flex items-center justify-center gap-1 text-[10px] font-mono-label uppercase text-[#5c574e]">
              <Users className="w-3 h-3" />
              <span>Played</span>
            </div>
            <div className="mt-0.5 text-base font-bold text-[#171614] tabular-nums">
              {summary ? summary.totalPlayersToday : '—'}
            </div>
          </div>

          <div className="bg-[#f6f2e9] border border-[#d8cfc0] rounded-lg px-2.5 py-2 text-center">
            <div className="flex items-center justify-center gap-1 text-[10px] font-mono-label uppercase text-[#5c574e]">
              <Trophy className="w-3 h-3" />
              <span>Avg</span>
            </div>
            <div className="mt-0.5 text-base font-bold text-[#171614] tabular-nums">
              {summary && summary.totalPlayersToday > 0
                ? `${summary.averageScoreToday}/5`
                : '—/5'}
            </div>
          </div>

          <div className="bg-[#fcf1db] border border-[#e6c486] rounded-lg px-2.5 py-2 text-center">
            <div className="flex items-center justify-center gap-1 text-[10px] font-mono-label uppercase text-[#9c5a08]">
              <Flame className="w-3 h-3" />
              <span>Streak</span>
            </div>
            <div className="mt-0.5 text-base font-bold text-[#9c5a08] tabular-nums">
              {summary ? `${summary.userStreak}d` : '0d'}
            </div>
          </div>
        </div>

        {/* Today's Specimen Categories */}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {(summary?.categoriesToday ?? [
            'ad_copy',
            'headline',
            'product_claim',
            'ai_trap',
          ]).map((cat) => (
            <span
              key={cat}
              className="font-mono-label text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#ebe4d5] text-[#3a362f] border border-[#cfc5b2]"
            >
              {CATEGORY_META[cat].shortLabel}
            </span>
          ))}
        </div>

        {error && (
          <p className="text-xs text-center text-[#c93827] font-medium">
            {error}
          </p>
        )}

        {/* Primary Play CTA */}
        <div className="flex flex-col gap-2 pt-0.5">
          <button
            type="button"
            onClick={(e) => openExpandedGame(e.nativeEvent)}
            className="ink-button w-full cursor-pointer rounded-lg bg-[#171614] text-[#fffdf8] py-3 px-4 font-bold text-[15px] tracking-wide flex items-center justify-center gap-2 hover:bg-[#2a2824]"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>
              {summary?.completedByUser
                ? `View Today’s Result (${summary.userScore}/5)`
                : summary
                  ? `Play Issue #${summary.issueNumber}`
                  : 'Play Today’s 5 Rounds'}
            </span>
          </button>

          <div className="flex items-center justify-between text-[11px] text-[#5c574e] px-0.5">
            <span>5 quick rounds · ~60 sec</span>
            <span className="font-mono-label">r/{summary?.subredditName ?? 'daily'}</span>
          </div>
        </div>
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SplashApp />
  </StrictMode>
);
