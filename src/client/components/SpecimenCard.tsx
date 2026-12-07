import { ArrowRight, Bot, CheckCircle2, User, XCircle } from 'lucide-react';
import {
  CATEGORY_META,
  type PublicPuzzleItem,
  type RoundRecord,
  type Verdict,
} from '../../shared/types';

interface SpecimenCardProps {
  item: PublicPuzzleItem;
  roundRecord: RoundRecord | null;
  submitting: boolean;
  isLastRound: boolean;
  onGuess: (guess: Verdict) => void;
  onNext: () => void;
}

const CATEGORY_BADGE_CLASSES: Record<string, string> = {
  amber: 'bg-[#fcf1db] text-[#8f5206] border-[#dfb567]',
  slate: 'bg-[#eaeef2] text-[#2c3b4c] border-[#bfc9d4]',
  emerald: 'bg-[#e5f4ec] text-[#145c40] border-[#9fd4b9]',
  crimson: 'bg-[#fcebe8] text-[#a92a1b] border-[#ebb1a9]',
};

const DIFFICULTY_LABEL: Record<PublicPuzzleItem['difficulty'], string> = {
  easy: 'WARM-UP',
  medium: 'SHARP',
  tricky: 'TRICKY',
};

export function SpecimenCard({
  item,
  roundRecord,
  submitting,
  isLastRound,
  onGuess,
  onNext,
}: SpecimenCardProps) {
  const meta = CATEGORY_META[item.category];
  const badgeClass =
    CATEGORY_BADGE_CLASSES[meta.accent] ?? CATEGORY_BADGE_CLASSES.slate;

  const communityRealPct =
    roundRecord && roundRecord.community.totalVotes > 0
      ? Math.round(
          (roundRecord.community.realVotes / roundRecord.community.totalVotes) *
            100
        )
      : 50;
  const communityAiPct = 100 - communityRealPct;

  return (
    <section
      key={item.id}
      className="proof-card rounded-xl p-4 sm:p-5 flex flex-col gap-3.5 animate-card"
    >
      {/* Top Specimen Metadata */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <span
            className={`font-mono-label text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${badgeClass}`}
          >
            {meta.shortLabel}
          </span>
          <span className="font-mono-label text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#f6f2e9] text-[#5c574e] border border-[#d8cfc0]">
            {DIFFICULTY_LABEL[item.difficulty]}
          </span>
        </div>
        <span className="font-mono-label text-[11px] font-semibold text-[#5c574e]">
          SPECIMEN {item.roundIndex + 1}/5
        </span>
      </div>

      {/* Attribution Line */}
      <div className="border-t border-b border-[#e5decb] py-2 flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-[#171614] truncate">
          {item.brandOrSource}
        </span>
        <span className="text-[#5c574e] shrink-0 text-[11px]">
          {item.contextLabel}
        </span>
      </div>

      {/* Main Specimen Copy */}
      <div className="relative bg-[#f9f6ee] border border-[#dfd7c5] rounded-lg px-4 py-4">
        <span
          aria-hidden="true"
          className="font-editorial text-4xl leading-none text-[#cfc5b2] select-none absolute top-2 left-2.5"
        >
          “
        </span>
        <blockquote className="font-editorial text-[17px] sm:text-[18px] leading-[1.52] text-[#171614] pl-4 pr-1 m-0">
          {item.text}
        </blockquote>
      </div>

      {/* Verdict Action Buttons OR Instant Reveal */}
      {!roundRecord ? (
        <div className="flex flex-col gap-2 pt-0.5">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={() => onGuess('real')}
              className="ink-button cursor-pointer rounded-lg bg-[#e5f4ec] hover:bg-[#d5ecdf] text-[#114e36] py-3 px-3 flex flex-col items-center justify-center gap-0.5"
            >
              <div className="flex items-center gap-1.5 font-extrabold text-[15px] tracking-wide">
                <User className="w-4 h-4 stroke-[2.5]" />
                <span>HUMAN</span>
              </div>
              <span className="font-mono-label text-[10px] text-[#166b4b] opacity-85">
                REAL COPY [1]
              </span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => onGuess('ai')}
              className="ink-button cursor-pointer rounded-lg bg-[#fcebe8] hover:bg-[#f8dcd6] text-[#9c2417] py-3 px-3 flex flex-col items-center justify-center gap-0.5"
            >
              <div className="flex items-center gap-1.5 font-extrabold text-[15px] tracking-wide">
                <Bot className="w-4 h-4 stroke-[2.5]" />
                <span>AI</span>
              </div>
              <span className="font-mono-label text-[10px] text-[#c93827] opacity-85">
                SYNTHETIC [2]
              </span>
            </button>
          </div>
          <p className="hidden sm:block text-center text-[11px] font-mono-label text-[#787166]">
            Shortcuts: 1 / R for Human · 2 / A for AI
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3 pt-0.5">
          {/* Stamped Verdict Header */}
          <div
            className={`animate-stamp rounded-lg border-2 px-3.5 py-2.5 flex items-center justify-between gap-2 ${
              roundRecord.correct
                ? 'bg-[#e5f4ec] border-[#166b4b] text-[#114e36]'
                : 'bg-[#fcebe8] border-[#c93827] text-[#9c2417]'
            }`}
          >
            <div className="flex items-center gap-2 font-extrabold text-sm tracking-wide uppercase">
              {roundRecord.correct ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              <span>
                {roundRecord.correct ? 'Nailed It' : 'Fooled'} —{' '}
                {roundRecord.answer === 'real' ? 'Human Written' : 'AI Generated'}
              </span>
            </div>
            <span className="font-mono-label text-[11px] font-bold uppercase shrink-0">
              {roundRecord.correct ? '+1 PT' : '0 PT'}
            </span>
          </div>

          {/* Forensic Tell Explanation */}
          <div className="bg-[#f6f2e9] border border-[#d8cfc0] rounded-lg px-3.5 py-2.5">
            <div className="font-mono-label text-[10px] font-bold uppercase tracking-wider text-[#5c574e] mb-1">
              Forensic Tell
            </div>
            <p className="text-[13px] leading-snug text-[#171614] m-0">
              {roundRecord.explanation}
            </p>
          </div>

          {/* Live Community Split Bar */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono-label text-[#5c574e]">
              <span>
                <strong className="text-[#171614]">
                  {roundRecord.community.correctPercent}%
                </strong>{' '}
                spotted this
              </span>
              <span>
                {roundRecord.community.totalVotes}{' '}
                {roundRecord.community.totalVotes === 1 ? 'vote' : 'votes'}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full overflow-hidden border border-[#171614] flex bg-[#ebe4d5]">
              <div
                className="bg-[#166b4b] h-full transition-all duration-300"
                style={{ width: `${communityRealPct}%` }}
                title={`Human: ${communityRealPct}%`}
              />
              <div
                className="bg-[#c93827] h-full transition-all duration-300"
                style={{ width: `${communityAiPct}%` }}
                title={`AI: ${communityAiPct}%`}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono-label uppercase">
              <span className="text-[#166b4b] font-bold">
                Human {communityRealPct}%
              </span>
              <span className="text-[#c93827] font-bold">
                AI {communityAiPct}%
              </span>
            </div>
          </div>

          {/* Next Button */}
          <button
            type="button"
            onClick={onNext}
            className="ink-button w-full cursor-pointer rounded-lg bg-[#171614] hover:bg-[#2a2824] text-[#fffdf8] py-3 px-4 font-bold text-sm tracking-wide flex items-center justify-center gap-2"
          >
            <span>{isLastRound ? 'See Final Verdict' : 'Next Specimen'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </section>
  );
}
