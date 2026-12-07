import { Clock, Flame, Trophy } from 'lucide-react';
import { useState } from 'react';
import { formatDuration } from '../../shared/share';
import type { LeaderboardEntry, LeaderboardResponse } from '../../shared/types';

interface LeaderboardPanelProps {
  board: LeaderboardResponse | null;
  loading: boolean;
}

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <span className="font-mono-label text-[11px] font-extrabold px-1.5 py-0.5 rounded bg-[#fcf1db] border border-[#c87a14] text-[#8f5206]">
        #1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="font-mono-label text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#ecebe6] border border-[#9e9a90] text-[#3f3c36]">
        #2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="font-mono-label text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#f5e6dc] border border-[#b8734b] text-[#7a4424]">
        #3
      </span>
    );
  }
  return (
    <span className="font-mono-label text-[11px] font-semibold text-[#5c574e] w-7 text-center">
      #{rank}
    </span>
  );
}

function EntryRow({
  entry,
  tab,
}: {
  entry: LeaderboardEntry;
  tab: 'daily' | 'allTime';
}) {
  return (
    <div
      className={`flex items-center justify-between gap-2 px-3 py-2 text-xs ${
        entry.isCurrentUser
          ? 'bg-[#fcf1db] font-bold text-[#171614]'
          : 'bg-[#fffdf8] text-[#171614]'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <RankBadge rank={entry.rank} />
        <span className="truncate">
          u/{entry.username}
          {entry.isCurrentUser ? ' (you)' : ''}
        </span>
      </div>

      <div className="flex items-center gap-3 shrink-0 font-mono-label">
        {tab === 'daily' ? (
          <>
            <span className="text-[11px] text-[#5c574e] inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {formatDuration(entry.durationSec)}
            </span>
            <span className="font-extrabold text-[13px] text-[#171614] tabular-nums w-9 text-right">
              {entry.score}/5
            </span>
          </>
        ) : (
          <>
            <span className="text-[11px] text-[#9c5a08] inline-flex items-center gap-0.5 font-bold">
              <Flame className="w-3 h-3" />
              {entry.streak ?? 0}d
            </span>
            <span className="font-extrabold text-[13px] text-[#171614] tabular-nums">
              {entry.score} pts
            </span>
          </>
        )}
      </div>
    </div>
  );
}

export function LeaderboardPanel({ board, loading }: LeaderboardPanelProps) {
  const [tab, setTab] = useState<'daily' | 'allTime'>('daily');

  if (loading && !board) {
    return (
      <div className="proof-card rounded-xl p-6 text-center text-xs font-mono-label text-[#5c574e]">
        Loading subreddit rankings…
      </div>
    );
  }

  if (!board) {
    return (
      <div className="proof-card rounded-xl p-6 text-center text-xs text-[#5c574e]">
        Leaderboard unavailable right now.
      </div>
    );
  }

  const rows = tab === 'daily' ? board.daily : board.allTime;
  const currentUserEntry =
    tab === 'daily' ? board.currentUserDaily : board.currentUserAllTime;
  const userInTopRows = rows.some((r) => r.isCurrentUser);

  return (
    <section className="proof-card rounded-xl overflow-hidden animate-card">
      <div className="p-3.5 bg-[#f6f2e9] border-b-2 border-[#171614] flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[#b96e0e]" />
          <div>
            <h2 className="font-editorial text-base font-bold text-[#171614] leading-none">
              r/{board.subredditName} Standings
            </h2>
            <p className="font-mono-label text-[10px] text-[#5c574e] mt-0.5">
              {board.totalDailyPlayers} played Issue #{board.issueNumber}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-lg border-2 border-[#171614] overflow-hidden bg-[#fffdf8]">
          <button
            type="button"
            onClick={() => setTab('daily')}
            className={`cursor-pointer px-2.5 py-1 text-[11px] font-mono-label font-bold uppercase ${
              tab === 'daily'
                ? 'bg-[#171614] text-[#fffdf8]'
                : 'text-[#5c574e] hover:text-[#171614]'
            }`}
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setTab('allTime')}
            className={`cursor-pointer px-2.5 py-1 text-[11px] font-mono-label font-bold uppercase ${
              tab === 'allTime'
                ? 'bg-[#171614] text-[#fffdf8]'
                : 'text-[#5c574e] hover:text-[#171614]'
            }`}
          >
            All-Time
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="p-6 text-center text-xs text-[#5c574e]">
          No scores recorded yet. Finish today’s 5 rounds to claim #1!
        </div>
      ) : (
        <div className="divide-y divide-[#e5decb] max-h-[340px] overflow-y-auto">
          {rows.map((entry) => (
            <EntryRow
              key={`${tab}-${entry.username}`}
              entry={entry}
              tab={tab}
            />
          ))}
        </div>
      )}

      {currentUserEntry && !userInTopRows && (
        <div className="border-t-2 border-[#171614]">
          <EntryRow entry={currentUserEntry} tab={tab} />
        </div>
      )}
    </section>
  );
}
