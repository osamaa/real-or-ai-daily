import './index.css';

import {
  Archive,
  ArrowLeft,
  Flame,
  Newspaper,
  Trophy,
} from 'lucide-react';
import { StrictMode, useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type {
  ArchiveEntry,
  DailyStateResponse,
  LeaderboardResponse,
  RoundRecord,
  Verdict,
} from '../shared/types';
import { ArchivePanel } from './components/ArchivePanel';
import { LeaderboardPanel } from './components/LeaderboardPanel';
import { ResultsPanel } from './components/ResultsPanel';
import { SpecimenCard } from './components/SpecimenCard';
import {
  apiGetArchive,
  apiGetDaily,
  apiGetLeaderboard,
  apiShareComment,
  apiSubmitGuess,
} from './lib/api';
import { notifyToast } from './lib/devvitBridge';

type ActiveTab = 'play' | 'leaderboard' | 'archive';

function findNextUnansweredRound(rounds: RoundRecord[]): number {
  const answered = new Set(rounds.map((r) => r.roundIndex));
  for (let i = 0; i < 5; i++) {
    if (!answered.has(i)) return i;
  }
  return 4;
}

export function GameApp() {
  const [state, setState] = useState<DailyStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [currentRoundIndex, setCurrentRoundIndex] = useState(0);
  const [pendingRevealIndex, setPendingRevealIndex] = useState<number | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);

  const [tab, setTab] = useState<ActiveTab>('play');
  const [leaderboard, setLeaderboard] = useState<LeaderboardResponse | null>(
    null
  );
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [archiveEntries, setArchiveEntries] = useState<ArchiveEntry[]>([]);
  const [loadingArchive, setLoadingArchive] = useState(false);

  const [sharing, setSharing] = useState(false);
  const [shareMessage, setShareMessage] = useState<string | null>(null);

  const loadEdition = useCallback(
    async (opts?: { date?: string; mode?: 'daily' | 'archive' }) => {
      setLoading(true);
      setError(null);
      setShareMessage(null);
      setPendingRevealIndex(null);
      try {
        const data = await apiGetDaily(opts);
        setState(data);
        setCurrentRoundIndex(findNextUnansweredRound(data.rounds));
        setTab('play');
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to load puzzle');
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const loadLeaderboard = useCallback(async (date?: string) => {
    setLoadingBoard(true);
    try {
      const board = await apiGetLeaderboard(date);
      setLeaderboard(board);
    } catch {
      // Keep previous leaderboard state
    } finally {
      setLoadingBoard(false);
    }
  }, []);

  const loadArchive = useCallback(async () => {
    setLoadingArchive(true);
    try {
      const res = await apiGetArchive();
      setArchiveEntries(res.entries);
    } catch {
      // Keep previous archive state
    } finally {
      setLoadingArchive(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const dateParam = params.get('date') ?? undefined;
    const modeParam = params.get('mode') === 'archive' ? 'archive' : undefined;
    void loadEdition({ date: dateParam, mode: modeParam });
  }, [loadEdition]);

  const roundMap = useMemo(() => {
    const map = new Map<number, RoundRecord>();
    if (state) {
      for (const r of state.rounds) {
        map.set(r.roundIndex, r);
      }
    }
    return map;
  }, [state]);

  const isViewingResults =
    Boolean(state?.completed) && pendingRevealIndex === null;

  const activeItem = state?.items[currentRoundIndex] ?? null;
  const activeRoundRecord = roundMap.get(currentRoundIndex) ?? null;

  const handleGuess = useCallback(
    async (guess: Verdict) => {
      if (!state || submitting || activeRoundRecord) return;
      setSubmitting(true);
      setError(null);
      try {
        const res = await apiSubmitGuess({
          utcDate: state.utcDate,
          roundIndex: currentRoundIndex,
          guess,
          mode: state.mode,
        });

        setPendingRevealIndex(currentRoundIndex);
        setState((prev) => {
          if (!prev) return prev;
          const nextRounds = [
            ...prev.rounds.filter((r) => r.roundIndex !== res.round.roundIndex),
            res.round,
          ].sort((a, b) => a.roundIndex - b.roundIndex);
          return {
            ...prev,
            rounds: nextRounds,
            completed: res.completed,
            score: res.score,
            durationSec: res.durationSec,
            shareText: res.shareText,
            playerTitle: res.playerTitle,
            stats: res.stats,
            dailyRank: res.dailyRank,
            totalPlayersToday: res.totalPlayersToday,
            averageScoreToday: res.averageScoreToday,
          };
        });
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to submit guess');
      } finally {
        setSubmitting(false);
      }
    },
    [state, submitting, activeRoundRecord, currentRoundIndex]
  );

  const handleNext = useCallback(() => {
    if (!state) return;
    if (state.completed) {
      setPendingRevealIndex(null);
      return;
    }
    setPendingRevealIndex(null);
    setCurrentRoundIndex(findNextUnansweredRound(state.rounds));
  }, [state]);

  // Keyboard shortcuts during active play: 1/R = Real, 2/A = AI, Enter/Space = Next
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (tab !== 'play' || !state || isViewingResults) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (!activeRoundRecord && !submitting) {
        if (key === '1' || key === 'r' || key === 'h') {
          e.preventDefault();
          void handleGuess('real');
        } else if (key === '2' || key === 'a') {
          e.preventDefault();
          void handleGuess('ai');
        }
      } else if (activeRoundRecord) {
        if (key === 'enter' || key === ' ') {
          e.preventDefault();
          handleNext();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    tab,
    state,
    isViewingResults,
    activeRoundRecord,
    submitting,
    handleGuess,
    handleNext,
  ]);

  const handleOpenTab = (nextTab: ActiveTab) => {
    setTab(nextTab);
    if (nextTab === 'leaderboard') {
      void loadLeaderboard(state?.todayUtcDate);
    } else if (nextTab === 'archive') {
      void loadArchive();
    }
  };

  const handleShareComment = async () => {
    if (!state || sharing) return;
    setSharing(true);
    setShareMessage(null);
    try {
      const res = await apiShareComment(state.utcDate);
      setShareMessage(res.message);
      notifyToast(res.message);
      setState((prev) =>
        prev ? { ...prev, hasSharedComment: true } : prev
      );
    } catch (err: unknown) {
      setShareMessage(
        err instanceof Error ? err.message : 'Unable to post comment right now'
      );
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="paper-bg min-h-full w-full flex flex-col items-center px-3 py-3 sm:py-4">
      <div className="w-full max-w-[460px] flex flex-col gap-3">
        {/* Compact Editorial Top HUD */}
        <header className="proof-card-sm rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-editorial font-bold text-[17px] leading-none text-[#171614] truncate">
                Real or AI?
              </span>
              <span className="font-mono-label text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#171614] text-[#fffdf8] shrink-0">
                #{state?.issueNumber ?? '—'}
              </span>
            </div>
            <div className="font-mono-label text-[10px] text-[#5c574e] mt-0.5 truncate">
              {state?.mode === 'archive'
                ? `PRACTICE · ${state.editorialDate}`
                : state?.editorialDate ?? 'DAILY EDITION'}
            </div>
          </div>

          {/* 5 Round Status Pips */}
          <div
            className="flex items-center gap-1"
            aria-label="Round progress"
          >
            {[0, 1, 2, 3, 4].map((idx) => {
              const rec = roundMap.get(idx);
              const isCurrent =
                tab === 'play' && !isViewingResults && idx === currentRoundIndex;
              let pipClass = 'bg-[#ebe4d5] border-[#bdb3a0]';
              if (rec?.correct) {
                pipClass = 'bg-[#166b4b] border-[#171614]';
              } else if (rec && !rec.correct) {
                pipClass = 'bg-[#c93827] border-[#171614]';
              } else if (isCurrent) {
                pipClass = 'bg-[#fcf1db] border-[#171614] ring-2 ring-[#b96e0e]/40';
              }
              return (
                <span
                  key={idx}
                  className={`w-3.5 h-3.5 rounded-sm border-[1.5px] transition-all ${pipClass}`}
                />
              );
            })}
          </div>

          {/* Streak & Score */}
          <div className="flex items-center gap-2 shrink-0 font-mono-label text-xs font-bold">
            <span
              title="Daily streak"
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#fcf1db] border border-[#dfb567] text-[#9c5a08]"
            >
              <Flame className="w-3.5 h-3.5" />
              {state?.stats.currentStreak ?? 0}
            </span>
            <span className="text-[#171614] tabular-nums">
              {state?.score ?? 0}/5
            </span>
          </div>
        </header>

        {/* Archive Banner if playing a past practice edition */}
        {state?.mode === 'archive' && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#fcf1db] border border-[#dfb567] text-[11px] font-medium text-[#7c4505]">
            <span>Practice Edition — streak &amp; leaderboard unaffected</span>
            <button
              type="button"
              onClick={() => void loadEdition()}
              className="cursor-pointer inline-flex items-center gap-1 font-mono-label font-bold underline shrink-0"
            >
              <ArrowLeft className="w-3 h-3" />
              Today
            </button>
          </div>
        )}

        {/* Error Toast */}
        {error && (
          <div className="rounded-lg bg-[#fcebe8] border-2 border-[#c93827] text-[#9c2417] px-3 py-2 text-xs font-medium">
            {error}
          </div>
        )}

        {/* Loading State */}
        {loading || !state ? (
          <div className="proof-card rounded-xl p-8 text-center">
            <div className="font-editorial text-lg font-bold text-[#171614]">
              Pulling today’s proof sheet…
            </div>
            <p className="font-mono-label text-[11px] text-[#5c574e] mt-1">
              5 specimens · zero hints
            </p>
          </div>
        ) : (
          <>
            {/* Navigation Tabs (shown once edition completes or when browsing tabs) */}
            {(state.completed || tab !== 'play') && (
              <nav
                aria-label="Game views"
                className="grid grid-cols-3 gap-1.5 bg-[#ebe4d5] p-1 rounded-xl border-2 border-[#171614]"
              >
                <button
                  type="button"
                  onClick={() => handleOpenTab('play')}
                  className={`cursor-pointer rounded-lg py-1.5 px-2 font-mono-label text-[11px] font-bold uppercase flex items-center justify-center gap-1.5 transition-colors ${
                    tab === 'play'
                      ? 'bg-[#171614] text-[#fffdf8]'
                      : 'text-[#5c574e] hover:text-[#171614]'
                  }`}
                >
                  <Newspaper className="w-3.5 h-3.5" />
                  <span>{state.completed ? 'Verdict' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenTab('leaderboard')}
                  className={`cursor-pointer rounded-lg py-1.5 px-2 font-mono-label text-[11px] font-bold uppercase flex items-center justify-center gap-1.5 transition-colors ${
                    tab === 'leaderboard'
                      ? 'bg-[#171614] text-[#fffdf8]'
                      : 'text-[#5c574e] hover:text-[#171614]'
                  }`}
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Ranks</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenTab('archive')}
                  className={`cursor-pointer rounded-lg py-1.5 px-2 font-mono-label text-[11px] font-bold uppercase flex items-center justify-center gap-1.5 transition-colors ${
                    tab === 'archive'
                      ? 'bg-[#171614] text-[#fffdf8]'
                      : 'text-[#5c574e] hover:text-[#171614]'
                  }`}
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>Archive</span>
                </button>
              </nav>
            )}

            {/* Main Content */}
            {tab === 'play' && (
              <>
                {isViewingResults ? (
                  <ResultsPanel
                    state={state}
                    sharing={sharing}
                    shareMessage={shareMessage}
                    onShareComment={() => void handleShareComment()}
                    onOpenLeaderboard={() => handleOpenTab('leaderboard')}
                    onOpenArchive={() => handleOpenTab('archive')}
                  />
                ) : (
                  activeItem && (
                    <SpecimenCard
                      item={activeItem}
                      roundRecord={activeRoundRecord}
                      submitting={submitting}
                      isLastRound={state.rounds.length >= 5}
                      onGuess={(g) => void handleGuess(g)}
                      onNext={handleNext}
                    />
                  )
                )}
              </>
            )}

            {tab === 'leaderboard' && (
              <LeaderboardPanel board={leaderboard} loading={loadingBoard} />
            )}

            {tab === 'archive' && (
              <ArchivePanel
                entries={archiveEntries}
                loading={loadingArchive}
                activeDate={state.utcDate}
                onSelectDate={(utcDate) =>
                  void loadEdition({ date: utcDate, mode: 'archive' })
                }
              />
            )}

            {/* Minimal Footer Attribution */}
            <footer className="flex items-center justify-between px-1 pt-0.5 text-[11px] font-mono-label text-[#787166]">
              <span>u/{state.username}</span>
              <div className="flex items-center gap-3">
                {!state.completed && tab === 'play' && (
                  <button
                    type="button"
                    onClick={() => handleOpenTab('leaderboard')}
                    className="cursor-pointer underline hover:text-[#171614]"
                  >
                    Ranks
                  </button>
                )}
                <span>r/{state.subredditName}</span>
              </div>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GameApp />
  </StrictMode>
);
