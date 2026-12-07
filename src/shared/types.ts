export type Category = 'ad_copy' | 'headline' | 'product_claim' | 'ai_trap';
export type Difficulty = 'easy' | 'medium' | 'tricky';
export type Verdict = 'real' | 'ai';

export const CATEGORY_META: Record<
  Category,
  { label: string; shortLabel: string; accent: string }
> = {
  ad_copy: {
    label: 'Ad Copy',
    shortLabel: 'AD COPY',
    accent: 'amber',
  },
  headline: {
    label: 'Headline',
    shortLabel: 'HEADLINE',
    accent: 'slate',
  },
  product_claim: {
    label: 'Product Claim',
    shortLabel: 'PRODUCT CLAIM',
    accent: 'emerald',
  },
  ai_trap: {
    label: 'Human-vs-AI Trap',
    shortLabel: 'TRAP',
    accent: 'crimson',
  },
};

export interface PuzzleItem {
  id: string;
  category: Category;
  brandOrSource: string;
  contextLabel: string;
  text: string;
  answer: Verdict;
  difficulty: Difficulty;
  explanation: string;
}

export interface PublicPuzzleItem {
  id: string;
  roundIndex: number;
  category: Category;
  brandOrSource: string;
  contextLabel: string;
  text: string;
  difficulty: Difficulty;
}

export interface DailyPuzzle {
  utcDate: string;
  issueNumber: number;
  theme: string;
  items: [PuzzleItem, PuzzleItem, PuzzleItem, PuzzleItem, PuzzleItem];
}

export interface CommunitySplit {
  realVotes: number;
  aiVotes: number;
  totalVotes: number;
  correctPercent: number;
}

export interface RoundRecord {
  itemId: string;
  roundIndex: number;
  guess: Verdict;
  correct: boolean;
  answer: Verdict;
  explanation: string;
  community: CommunitySplit;
  answeredAt: number;
}

export interface CategoryStat {
  correct: number;
  total: number;
}

export interface PlayerStats {
  currentStreak: number;
  bestStreak: number;
  gamesPlayed: number;
  totalCorrect: number;
  totalRounds: number;
  lastCompletedUtcDate: string | null;
  categoryStats: Record<Category, CategoryStat>;
}

export interface LeaderboardEntry {
  rank: number;
  username: string;
  score: number;
  durationSec?: number;
  streak?: number;
  gamesPlayed?: number;
  isCurrentUser: boolean;
}

export interface DailySummary {
  utcDate: string;
  issueNumber: number;
  theme: string;
  editorialDate: string;
  totalPlayersToday: number;
  averageScoreToday: number;
  completedByUser: boolean;
  userScore: number | null;
  userStreak: number;
  username: string;
  subredditName: string;
  categoriesToday: Category[];
}

export interface DailyStateResponse {
  utcDate: string;
  todayUtcDate: string;
  issueNumber: number;
  editorialDate: string;
  theme: string;
  mode: 'daily' | 'archive';
  username: string;
  subredditName: string;
  postId: string;
  isStandalone: boolean;
  items: PublicPuzzleItem[];
  rounds: RoundRecord[];
  completed: boolean;
  score: number;
  startedAt: number | null;
  completedAt: number | null;
  durationSec: number | null;
  hasSharedComment: boolean;
  shareText: string | null;
  playerTitle: string | null;
  stats: PlayerStats;
  totalPlayersToday: number;
  averageScoreToday: number;
  dailyRank: number | null;
}

export interface GuessRequest {
  utcDate?: string;
  roundIndex: number;
  guess: Verdict;
  mode?: 'daily' | 'archive';
}

export interface GuessResponse {
  round: RoundRecord;
  alreadyAnswered: boolean;
  completed: boolean;
  score: number;
  durationSec: number | null;
  shareText: string | null;
  playerTitle: string | null;
  stats: PlayerStats;
  dailyRank: number | null;
  totalPlayersToday: number;
  averageScoreToday: number;
}

export interface LeaderboardResponse {
  utcDate: string;
  issueNumber: number;
  subredditName: string;
  daily: LeaderboardEntry[];
  allTime: LeaderboardEntry[];
  currentUserDaily: LeaderboardEntry | null;
  currentUserAllTime: LeaderboardEntry | null;
  totalDailyPlayers: number;
}

export interface ShareCommentResponse {
  status: 'posted' | 'already_shared' | 'simulated';
  commentId?: string;
  shareText: string;
  message: string;
}

export interface ArchiveEntry {
  utcDate: string;
  issueNumber: number;
  editorialDate: string;
  theme: string;
  completed: boolean;
  score: number | null;
}

export interface ArchiveListResponse {
  todayUtcDate: string;
  entries: ArchiveEntry[];
}
