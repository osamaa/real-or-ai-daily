import { Archive, CheckCircle2, Play } from 'lucide-react';
import type { ArchiveEntry } from '../../shared/types';

interface ArchivePanelProps {
  entries: ArchiveEntry[];
  loading: boolean;
  activeDate: string;
  onSelectDate: (utcDate: string) => void;
}

export function ArchivePanel({
  entries,
  loading,
  activeDate,
  onSelectDate,
}: ArchivePanelProps) {
  return (
    <section className="proof-card rounded-xl overflow-hidden animate-card">
      <div className="p-3.5 bg-[#f6f2e9] border-b-2 border-[#171614]">
        <div className="flex items-center gap-2">
          <Archive className="w-4 h-4 text-[#171614]" />
          <h2 className="font-editorial text-base font-bold text-[#171614] leading-none">
            Back Issues · Practice Mode
          </h2>
        </div>
        <p className="text-[11px] text-[#5c574e] mt-1 mb-0">
          Replay past UTC editions for fun. Practice runs never alter your
          official daily streak or leaderboard.
        </p>
      </div>

      {loading && entries.length === 0 ? (
        <div className="p-6 text-center text-xs font-mono-label text-[#5c574e]">
          Loading back issues…
        </div>
      ) : entries.length === 0 ? (
        <div className="p-6 text-center text-xs text-[#5c574e]">
          No previous issues yet — check back tomorrow!
        </div>
      ) : (
        <div className="divide-y divide-[#e5decb] max-h-[340px] overflow-y-auto bg-[#fffdf8]">
          {entries.map((entry) => {
            const isCurrent = entry.utcDate === activeDate;
            return (
              <button
                key={entry.utcDate}
                type="button"
                onClick={() => onSelectDate(entry.utcDate)}
                className={`w-full cursor-pointer text-left px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                  isCurrent ? 'bg-[#fcf1db]' : 'hover:bg-[#f6f2e9]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-label text-[10px] font-bold uppercase text-[#5c574e]">
                      ISSUE #{entry.issueNumber}
                    </span>
                    <span className="font-mono-label text-[10px] text-[#787166]">
                      {entry.editorialDate}
                    </span>
                  </div>
                  <div className="font-editorial text-sm font-bold text-[#171614] truncate mt-0.5">
                    {entry.theme}
                  </div>
                </div>

                {entry.completed ? (
                  <span className="shrink-0 inline-flex items-center gap-1 font-mono-label text-[11px] font-bold px-2 py-0.5 rounded bg-[#e5f4ec] text-[#145c40] border border-[#9fd4b9]">
                    <CheckCircle2 className="w-3 h-3" />
                    {entry.score}/5
                  </span>
                ) : (
                  <span className="shrink-0 inline-flex items-center gap-1 font-mono-label text-[11px] font-bold px-2 py-0.5 rounded bg-[#f6f2e9] text-[#171614] border border-[#171614]">
                    <Play className="w-3 h-3 fill-current" />
                    Play
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
