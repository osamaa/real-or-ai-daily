import {
  formatEditorialDate,
  getPreviousUtcDate,
  getTodayUtcDate,
  isStrictlyPastUtcDate,
  isValidUtcDate,
} from '../../shared/dates';
import { formatShareText, getPlayerTitle } from '../../shared/share';
import type {
  ArchiveEntry,
  ArchiveListResponse,
  Category,
  CommunitySplit,
  DailyStateResponse,
  DailySummary,
  GuessResponse,
  LeaderboardEntry,
  LeaderboardResponse,
  PlayerStats,
  RoundRecord,
  ShareCommentResponse,
  Verdict,
} from '../../shared/types';
import {
  getPuzzleForUtcDate,
  listPastHandcraftedPuzzles,
  toPublicItems,
} from '../puzzles';
import type { RedisStore } from '../store/redisStore';

export interface RequestContext {
  subredditName: string;
  username: string;
  postId: string;
  isStandalone: boolean;
}

export interface CommentSubmitResult {
  status: 'posted' | 'simulated';
  commentId?: string;
}

export interface GameServiceDeps {
  redis: RedisStore;
  now?: () => Date;
  submitComment?: (postId: string, text: string) => Promise<CommentSubmitResult>;
}

interface StoredRound {
  itemId: string;
  roundIndex: number;
  guess: Verdict;
  correct: boolean;
  answeredAt: number;
}

interface StoredRun {
  utcDate: string;
  mode: 'daily' | 'archive';
  rounds: StoredRound[];
  startedAt: number | null;
  completedAt: number | null;
  score: number;
  sharedComment: boolean;
  commentId?: string;
}

interface AllTimeMeta {
  streak: number;
  bestStreak: number;
  gamesPlayed: number;
  totalCorrect: number;
}

const SCORE_MULTIPLIER = 1_000_000_000;
const DURATION_CAP = 999_999;

export function encodeDailyLeaderboardScore(
  correctCount: number,
  durationSec: number,
  completedAtMs: number
): number {
  const clampedDuration = Math.max(1, Math.min(DURATION_CAP, Math.round(durationSec)));
  const speedBonus = (DURATION_CAP - clampedDuration) * 1000;
  const dayFraction = Math.floor((completedAtMs % 86_400_000) / 86_400);
  const earlyBonus = Math.max(0, 999 - dayFraction);
  return correctCount * SCORE_MULTIPLIER + speedBonus + earlyBonus;
}

export function decodeDailyLeaderboardScore(encoded: number): {
  score: number;
  durationSec: number;
} {
  const score = Math.floor(encoded / SCORE_MULTIPLIER);
  const remainder = encoded - score * SCORE_MULTIPLIER;
  const speedPart = Math.floor(remainder / 1000);
  const durationSec = Math.max(1, DURATION_CAP - speedPart);
  return { score, durationSec };
}

function emptyPlayerStats(): PlayerStats {
  return {
    currentStreak: 0,
    bestStreak: 0,
    gamesPlayed: 0,
    totalCorrect: 0,
    totalRounds: 0,
    lastCompletedUtcDate: null,
    categoryStats: {
      ad_copy: { correct: 0, total: 0 },
      headline: { correct: 0, total: 0 },
      product_claim: { correct: 0, total: 0 },
      ai_trap: { correct: 0, total: 0 },
    },
  };
}

function sanitizeKeySegment(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 64) || 'default';
}

export class GameService {
  private readonly redis: RedisStore;
  private readonly now: () => Date;
  private readonly submitCommentFn?: (
    postId: string,
    text: string
  ) => Promise<CommentSubmitResult>;

  constructor(deps: GameServiceDeps) {
    this.redis = deps.redis;
    this.now = deps.now ?? (() => new Date());
    this.submitCommentFn = deps.submitComment;
  }

  private subKey(subredditName: string): string {
    return sanitizeKeySegment(subredditName);
  }

  private userKey(username: string): string {
    return sanitizeKeySegment(username);
  }

  private runKey(
    subredditName: string,
    mode: 'daily' | 'archive',
    utcDate: string,
    username: string
  ): string {
    return `play:${this.subKey(subredditName)}:${mode}:${utcDate}:${this.userKey(username)}`;
  }

  private statsKey(subredditName: string, username: string): string {
    return `stats:${this.subKey(subredditName)}:${this.userKey(username)}`;
  }

  private votesKey(subredditName: string, utcDate: string, itemId: string): string {
    return `votes:${this.subKey(subredditName)}:${utcDate}:${itemId}`;
  }

  private dailyMetaKey(subredditName: string, utcDate: string): string {
    return `daily:meta:${this.subKey(subredditName)}:${utcDate}`;
  }

  private dailyLbKey(subredditName: string, utcDate: string): string {
    return `lb:daily:${this.subKey(subredditName)}:${utcDate}`;
  }

  private allTimeLbKey(subredditName: string): string {
    return `lb:alltime:${this.subKey(subredditName)}`;
  }

  private lbMetaKey(subredditName: string, username: string): string {
    return `lb:meta:${this.subKey(subredditName)}:${this.userKey(username)}`;
  }

  private shareGuardKey(
    subredditName: string,
    utcDate: string,
    username: string
  ): string {
    return `shared:${this.subKey(subredditName)}:${utcDate}:${this.userKey(username)}`;
  }

  private async loadRun(
    subredditName: string,
    mode: 'daily' | 'archive',
    utcDate: string,
    username: string
  ): Promise<StoredRun> {
    const raw = await this.redis.get(
      this.runKey(subredditName, mode, utcDate, username)
    );
    if (!raw) {
      return {
        utcDate,
        mode,
        rounds: [],
        startedAt: null,
        completedAt: null,
        score: 0,
        sharedComment: false,
      };
    }
    try {
      const parsed = JSON.parse(raw) as StoredRun;
      return {
        utcDate,
        mode,
        rounds: Array.isArray(parsed.rounds) ? parsed.rounds : [],
        startedAt: parsed.startedAt ?? null,
        completedAt: parsed.completedAt ?? null,
        score: typeof parsed.score === 'number' ? parsed.score : 0,
        sharedComment: Boolean(parsed.sharedComment),
        commentId: parsed.commentId,
      };
    } catch {
      return {
        utcDate,
        mode,
        rounds: [],
        startedAt: null,
        completedAt: null,
        score: 0,
        sharedComment: false,
      };
    }
  }

  private async saveRun(
    subredditName: string,
    mode: 'daily' | 'archive',
    utcDate: string,
    username: string,
    run: StoredRun
  ): Promise<void> {
    await this.redis.set(
      this.runKey(subredditName, mode, utcDate, username),
      JSON.stringify(run)
    );
  }

  async loadPlayerStats(
    subredditName: string,
    username: string
  ): Promise<PlayerStats> {
    const raw = await this.redis.get(this.statsKey(subredditName, username));
    if (!raw) return emptyPlayerStats();
    try {
      const parsed = JSON.parse(raw) as Partial<PlayerStats>;
      const base = emptyPlayerStats();
      return {
        currentStreak: parsed.currentStreak ?? 0,
        bestStreak: parsed.bestStreak ?? 0,
        gamesPlayed: parsed.gamesPlayed ?? 0,
        totalCorrect: parsed.totalCorrect ?? 0,
        totalRounds: parsed.totalRounds ?? 0,
        lastCompletedUtcDate: parsed.lastCompletedUtcDate ?? null,
        categoryStats: {
          ad_copy: parsed.categoryStats?.ad_copy ?? base.categoryStats.ad_copy,
          headline: parsed.categoryStats?.headline ?? base.categoryStats.headline,
          product_claim:
            parsed.categoryStats?.product_claim ?? base.categoryStats.product_claim,
          ai_trap: parsed.categoryStats?.ai_trap ?? base.categoryStats.ai_trap,
        },
      };
    } catch {
      return emptyPlayerStats();
    }
  }

  private async savePlayerStats(
    subredditName: string,
    username: string,
    stats: PlayerStats
  ): Promise<void> {
    await this.redis.set(
      this.statsKey(subredditName, username),
      JSON.stringify(stats)
    );
  }

  private async getCommunitySplit(
    subredditName: string,
    utcDate: string,
    itemId: string,
    answer: Verdict
  ): Promise<CommunitySplit> {
    const raw = await this.redis.hGetAll(
      this.votesKey(subredditName, utcDate, itemId)
    );
    const realVotes = Math.max(0, Number(raw.real ?? '0') || 0);
    const aiVotes = Math.max(0, Number(raw.ai ?? '0') || 0);
    const totalVotes = realVotes + aiVotes;
    const correctVotes = answer === 'real' ? realVotes : aiVotes;
    const correctPercent =
      totalVotes > 0 ? Math.round((correctVotes / totalVotes) * 100) : 0;
    return { realVotes, aiVotes, totalVotes, correctPercent };
  }

  private async getDailyMeta(
    subredditName: string,
    utcDate: string
  ): Promise<{ totalPlayersToday: number; averageScoreToday: number }> {
    const raw = await this.redis.hGetAll(this.dailyMetaKey(subredditName, utcDate));
    const players = Math.max(0, Number(raw.players ?? '0') || 0);
    const scoreSum = Math.max(0, Number(raw.scoreSum ?? '0') || 0);
    const avg = players > 0 ? Math.round((scoreSum / players) * 10) / 10 : 0;
    return { totalPlayersToday: players, averageScoreToday: avg };
  }

  private async hydrateRounds(
    subredditName: string,
    utcDate: string,
    storedRounds: StoredRound[]
  ): Promise<RoundRecord[]> {
    const puzzle = getPuzzleForUtcDate(utcDate);
    const sorted = [...storedRounds].sort((a, b) => a.roundIndex - b.roundIndex);
    return Promise.all(
      sorted.map(async (r) => {
        const item = puzzle.items[r.roundIndex]!;
        const community = await this.getCommunitySplit(
          subredditName,
          utcDate,
          item.id,
          item.answer
        );
        return {
          itemId: item.id,
          roundIndex: r.roundIndex,
          guess: r.guess,
          correct: r.correct,
          answer: item.answer,
          explanation: item.explanation,
          community,
          answeredAt: r.answeredAt,
        };
      })
    );
  }

  async getSummary(ctx: RequestContext): Promise<DailySummary> {
    const todayUtc = getTodayUtcDate(this.now());
    const puzzle = getPuzzleForUtcDate(todayUtc);
    const [run, stats, meta] = await Promise.all([
      this.loadRun(ctx.subredditName, 'daily', todayUtc, ctx.username),
      this.loadPlayerStats(ctx.subredditName, ctx.username),
      this.getDailyMeta(ctx.subredditName, todayUtc),
    ]);
    const completed = run.rounds.length === 5 && run.completedAt !== null;
    const activeStreak = this.getActiveStreakDisplay(stats, todayUtc);
    const categoriesToday = [...new Set(puzzle.items.map((i) => i.category))];

    return {
      utcDate: todayUtc,
      issueNumber: puzzle.issueNumber,
      theme: puzzle.theme,
      editorialDate: formatEditorialDate(todayUtc),
      totalPlayersToday: meta.totalPlayersToday,
      averageScoreToday: meta.averageScoreToday,
      completedByUser: completed,
      userScore: completed ? run.score : null,
      userStreak: activeStreak,
      username: ctx.username,
      subredditName: ctx.subredditName,
      categoriesToday,
    };
  }

  private getActiveStreakDisplay(stats: PlayerStats, todayUtc: string): number {
    if (!stats.lastCompletedUtcDate) return 0;
    const yesterdayUtc = getPreviousUtcDate(todayUtc);
    if (
      stats.lastCompletedUtcDate === todayUtc ||
      stats.lastCompletedUtcDate === yesterdayUtc
    ) {
      return stats.currentStreak;
    }
    return 0;
  }

  async getDailyState(
    ctx: RequestContext,
    opts?: { utcDate?: string; mode?: 'daily' | 'archive' }
  ): Promise<DailyStateResponse> {
    const todayUtc = getTodayUtcDate(this.now());
    let mode: 'daily' | 'archive' = opts?.mode === 'archive' ? 'archive' : 'daily';
    let targetDate = todayUtc;

    if (opts?.utcDate && isValidUtcDate(opts.utcDate)) {
      if (opts.utcDate === todayUtc) {
        targetDate = todayUtc;
        mode = 'daily';
      } else if (isStrictlyPastUtcDate(opts.utcDate, todayUtc)) {
        targetDate = opts.utcDate;
        mode = 'archive';
      } else {
        // Never allow peeking at future UTC puzzles
        targetDate = todayUtc;
        mode = 'daily';
      }
    }

    const puzzle = getPuzzleForUtcDate(targetDate);
    const [run, stats, meta, dailyRank] = await Promise.all([
      this.loadRun(ctx.subredditName, mode, targetDate, ctx.username),
      this.loadPlayerStats(ctx.subredditName, ctx.username),
      this.getDailyMeta(ctx.subredditName, targetDate),
      mode === 'daily'
        ? this.redis.zRankDesc(
            this.dailyLbKey(ctx.subredditName, targetDate),
            ctx.username
          )
        : Promise.resolve(null),
    ]);

    const rounds = await this.hydrateRounds(
      ctx.subredditName,
      targetDate,
      run.rounds
    );
    const completed = rounds.length === 5 && run.completedAt !== null;
    const durationSec =
      completed && run.startedAt !== null && run.completedAt !== null
        ? Math.max(1, Math.round((run.completedAt - run.startedAt) / 1000))
        : null;
    const displayStats: PlayerStats = {
      ...stats,
      currentStreak: this.getActiveStreakDisplay(stats, todayUtc),
    };

    const shareText = completed
      ? formatShareText({
          issueNumber: puzzle.issueNumber,
          utcDate: targetDate,
          rounds,
          streak: displayStats.currentStreak,
          durationSec,
          mode,
        })
      : null;

    return {
      utcDate: targetDate,
      todayUtcDate: todayUtc,
      issueNumber: puzzle.issueNumber,
      editorialDate: formatEditorialDate(targetDate),
      theme: puzzle.theme,
      mode,
      username: ctx.username,
      subredditName: ctx.subredditName,
      postId: ctx.postId,
      isStandalone: ctx.isStandalone,
      items: toPublicItems(puzzle),
      rounds,
      completed,
      score: run.score,
      startedAt: run.startedAt,
      completedAt: run.completedAt,
      durationSec,
      hasSharedComment: run.sharedComment,
      shareText,
      playerTitle: completed ? getPlayerTitle(run.score) : null,
      stats: displayStats,
      totalPlayersToday: meta.totalPlayersToday,
      averageScoreToday: meta.averageScoreToday,
      dailyRank,
    };
  }

  async submitGuess(
    ctx: RequestContext,
    input: {
      utcDate?: string;
      roundIndex: number;
      guess: Verdict;
      mode?: 'daily' | 'archive';
    }
  ): Promise<GuessResponse> {
    if (
      !Number.isInteger(input.roundIndex) ||
      input.roundIndex < 0 ||
      input.roundIndex > 4
    ) {
      throw new Error('Invalid roundIndex: must be an integer between 0 and 4');
    }
    if (input.guess !== 'real' && input.guess !== 'ai') {
      throw new Error('Invalid guess: must be "real" or "ai"');
    }

    const todayUtc = getTodayUtcDate(this.now());
    let mode: 'daily' | 'archive' = input.mode === 'archive' ? 'archive' : 'daily';
    let targetDate = todayUtc;

    if (input.utcDate && isValidUtcDate(input.utcDate)) {
      if (input.utcDate === todayUtc) {
        targetDate = todayUtc;
        mode = 'daily';
      } else if (isStrictlyPastUtcDate(input.utcDate, todayUtc)) {
        targetDate = input.utcDate;
        mode = 'archive';
      } else {
        throw new Error('Cannot submit guesses for future UTC dates');
      }
    }

    const puzzle = getPuzzleForUtcDate(targetDate);
    const item = puzzle.items[input.roundIndex]!;
    const run = await this.loadRun(
      ctx.subredditName,
      mode,
      targetDate,
      ctx.username
    );

    const existing = run.rounds.find((r) => r.roundIndex === input.roundIndex);
    const nowMs = this.now().getTime();
    let alreadyAnswered = false;

    if (existing) {
      alreadyAnswered = true;
    } else {
      const correct = input.guess === item.answer;
      if (run.startedAt === null) {
        run.startedAt = nowMs;
      }
      run.rounds.push({
        itemId: item.id,
        roundIndex: input.roundIndex,
        guess: input.guess,
        correct,
        answeredAt: nowMs,
      });
      run.rounds.sort((a, b) => a.roundIndex - b.roundIndex);
      run.score = run.rounds.filter((r) => r.correct).length;

      // Update live community vote split
      await this.redis.hIncrBy(
        this.votesKey(ctx.subredditName, targetDate, item.id),
        input.guess,
        1
      );

      // Finalize run if all 5 rounds are now answered
      const justCompleted = run.rounds.length === 5 && run.completedAt === null;
      if (justCompleted) {
        run.completedAt = nowMs;
        const durationSec = Math.max(
          1,
          Math.round((run.completedAt - (run.startedAt ?? nowMs)) / 1000)
        );

        if (mode === 'daily') {
          await this.recordOfficialCompletion(
            ctx.subredditName,
            ctx.username,
            targetDate,
            run,
            durationSec
          );
        }
      }

      await this.saveRun(ctx.subredditName, mode, targetDate, ctx.username, run);
    }

    const [stats, meta, community, dailyRank] = await Promise.all([
      this.loadPlayerStats(ctx.subredditName, ctx.username),
      this.getDailyMeta(ctx.subredditName, targetDate),
      this.getCommunitySplit(ctx.subredditName, targetDate, item.id, item.answer),
      mode === 'daily'
        ? this.redis.zRankDesc(
            this.dailyLbKey(ctx.subredditName, targetDate),
            ctx.username
          )
        : Promise.resolve(null),
    ]);

    const answered = run.rounds.find((r) => r.roundIndex === input.roundIndex)!;
    const roundRecord: RoundRecord = {
      itemId: item.id,
      roundIndex: input.roundIndex,
      guess: answered.guess,
      correct: answered.correct,
      answer: item.answer,
      explanation: item.explanation,
      community,
      answeredAt: answered.answeredAt,
    };

    const completed = run.rounds.length === 5 && run.completedAt !== null;
    const durationSec =
      completed && run.startedAt !== null && run.completedAt !== null
        ? Math.max(1, Math.round((run.completedAt - run.startedAt) / 1000))
        : null;

    const displayStats: PlayerStats = {
      ...stats,
      currentStreak: this.getActiveStreakDisplay(stats, todayUtc),
    };

    const shareText = completed
      ? formatShareText({
          issueNumber: puzzle.issueNumber,
          utcDate: targetDate,
          rounds: run.rounds,
          streak: displayStats.currentStreak,
          durationSec,
          mode,
        })
      : null;

    return {
      round: roundRecord,
      alreadyAnswered,
      completed,
      score: run.score,
      durationSec,
      shareText,
      playerTitle: completed ? getPlayerTitle(run.score) : null,
      stats: displayStats,
      dailyRank,
      totalPlayersToday: meta.totalPlayersToday,
      averageScoreToday: meta.averageScoreToday,
    };
  }

  private async recordOfficialCompletion(
    subredditName: string,
    username: string,
    utcDate: string,
    run: StoredRun,
    durationSec: number
  ): Promise<void> {
    const puzzle = getPuzzleForUtcDate(utcDate);
    const stats = await this.loadPlayerStats(subredditName, username);

    // Idempotency guard: never double-count stats if already completed for utcDate
    if (stats.lastCompletedUtcDate !== utcDate) {
      const yesterday = getPreviousUtcDate(utcDate);
      if (stats.lastCompletedUtcDate === yesterday) {
        stats.currentStreak += 1;
      } else {
        stats.currentStreak = 1;
      }
      stats.bestStreak = Math.max(stats.bestStreak, stats.currentStreak);
      stats.gamesPlayed += 1;
      stats.totalCorrect += run.score;
      stats.totalRounds += 5;
      stats.lastCompletedUtcDate = utcDate;

      for (const r of run.rounds) {
        const item = puzzle.items[r.roundIndex];
        if (!item) continue;
        const cat: Category = item.category;
        stats.categoryStats[cat].total += 1;
        if (r.correct) {
          stats.categoryStats[cat].correct += 1;
        }
      }

      await this.savePlayerStats(subredditName, username, stats);

      // Update subreddit daily summary aggregates
      const metaKey = this.dailyMetaKey(subredditName, utcDate);
      await this.redis.hIncrBy(metaKey, 'players', 1);
      await this.redis.hIncrBy(metaKey, 'scoreSum', run.score);
    }

    // Daily leaderboard: higher score first, faster completion breaks ties
    const encodedDaily = encodeDailyLeaderboardScore(
      run.score,
      durationSec,
      run.completedAt ?? Date.now()
    );
    await this.redis.zAdd(
      this.dailyLbKey(subredditName, utcDate),
      username,
      encodedDaily
    );

    // All-time leaderboard: total correct primary, best streak tie-breaker
    const encodedAllTime = stats.totalCorrect * 10_000 + stats.bestStreak;
    await this.redis.zAdd(
      this.allTimeLbKey(subredditName),
      username,
      encodedAllTime
    );

    const lbMeta: AllTimeMeta = {
      streak: stats.currentStreak,
      bestStreak: stats.bestStreak,
      gamesPlayed: stats.gamesPlayed,
      totalCorrect: stats.totalCorrect,
    };
    await this.redis.set(
      this.lbMetaKey(subredditName, username),
      JSON.stringify(lbMeta)
    );
  }

  async getLeaderboard(
    ctx: RequestContext,
    utcDate?: string
  ): Promise<LeaderboardResponse> {
    const todayUtc = getTodayUtcDate(this.now());
    const targetDate =
      utcDate && isValidUtcDate(utcDate) ? utcDate : todayUtc;
    const puzzle = getPuzzleForUtcDate(targetDate);

    const dailyKey = this.dailyLbKey(ctx.subredditName, targetDate);
    const allTimeKey = this.allTimeLbKey(ctx.subredditName);

    const [dailyRaw, allTimeRaw, totalDailyPlayers, userDailyRank, userDailyScore, userAllTimeRank, userAllTimeScore] =
      await Promise.all([
        this.redis.zRangeDesc(dailyKey, 0, 19),
        this.redis.zRangeDesc(allTimeKey, 0, 19),
        this.redis.zCard(dailyKey),
        this.redis.zRankDesc(dailyKey, ctx.username),
        this.redis.zScore(dailyKey, ctx.username),
        this.redis.zRankDesc(allTimeKey, ctx.username),
        this.redis.zScore(allTimeKey, ctx.username),
      ]);

    const daily: LeaderboardEntry[] = dailyRaw.map((entry, idx) => {
      const decoded = decodeDailyLeaderboardScore(entry.score);
      return {
        rank: idx + 1,
        username: entry.member,
        score: decoded.score,
        durationSec: decoded.durationSec,
        isCurrentUser: entry.member === ctx.username,
      };
    });

    const loadAllTimeMeta = async (username: string): Promise<AllTimeMeta> => {
      const raw = await this.redis.get(this.lbMetaKey(ctx.subredditName, username));
      if (!raw) {
        return { streak: 0, bestStreak: 0, gamesPlayed: 0, totalCorrect: 0 };
      }
      try {
        return JSON.parse(raw) as AllTimeMeta;
      } catch {
        return { streak: 0, bestStreak: 0, gamesPlayed: 0, totalCorrect: 0 };
      }
    };

    const allTime: LeaderboardEntry[] = await Promise.all(
      allTimeRaw.map(async (entry, idx) => {
        const meta = await loadAllTimeMeta(entry.member);
        const totalCorrect =
          meta.totalCorrect || Math.floor(entry.score / 10_000);
        return {
          rank: idx + 1,
          username: entry.member,
          score: totalCorrect,
          streak: meta.streak,
          gamesPlayed: meta.gamesPlayed,
          isCurrentUser: entry.member === ctx.username,
        };
      })
    );

    const currentUserDaily: LeaderboardEntry | null =
      userDailyRank !== null && userDailyScore !== undefined
        ? {
            rank: userDailyRank,
            username: ctx.username,
            ...decodeDailyLeaderboardScore(userDailyScore),
            isCurrentUser: true,
          }
        : null;

    let currentUserAllTime: LeaderboardEntry | null = null;
    if (userAllTimeRank !== null && userAllTimeScore !== undefined) {
      const meta = await loadAllTimeMeta(ctx.username);
      currentUserAllTime = {
        rank: userAllTimeRank,
        username: ctx.username,
        score: meta.totalCorrect || Math.floor(userAllTimeScore / 10_000),
        streak: meta.streak,
        gamesPlayed: meta.gamesPlayed,
        isCurrentUser: true,
      };
    }

    return {
      utcDate: targetDate,
      issueNumber: puzzle.issueNumber,
      subredditName: ctx.subredditName,
      daily,
      allTime,
      currentUserDaily,
      currentUserAllTime,
      totalDailyPlayers,
    };
  }

  async getArchiveList(ctx: RequestContext): Promise<ArchiveListResponse> {
    const todayUtc = getTodayUtcDate(this.now());
    const past = listPastHandcraftedPuzzles(todayUtc);

    const entries: ArchiveEntry[] = await Promise.all(
      past.map(async (item) => {
        const [dailyRun, archiveRun] = await Promise.all([
          this.loadRun(ctx.subredditName, 'daily', item.utcDate, ctx.username),
          this.loadRun(ctx.subredditName, 'archive', item.utcDate, ctx.username),
        ]);
        const doneDaily =
          dailyRun.rounds.length === 5 && dailyRun.completedAt !== null;
        const doneArchive =
          archiveRun.rounds.length === 5 && archiveRun.completedAt !== null;

        return {
          ...item,
          completed: doneDaily || doneArchive,
          score: doneDaily
            ? dailyRun.score
            : doneArchive
              ? archiveRun.score
              : null,
        };
      })
    );

    return {
      todayUtcDate: todayUtc,
      entries,
    };
  }

  async shareScoreComment(
    ctx: RequestContext,
    utcDate?: string
  ): Promise<ShareCommentResponse> {
    const todayUtc = getTodayUtcDate(this.now());
    const targetDate =
      utcDate && isValidUtcDate(utcDate) && utcDate === todayUtc
        ? utcDate
        : todayUtc;

    const run = await this.loadRun(
      ctx.subredditName,
      'daily',
      targetDate,
      ctx.username
    );

    if (run.rounds.length < 5 || run.completedAt === null) {
      throw new Error('Complete all 5 rounds of today’s daily puzzle before sharing.');
    }

    const puzzle = getPuzzleForUtcDate(targetDate);
    const stats = await this.loadPlayerStats(ctx.subredditName, ctx.username);
    const durationSec =
      run.startedAt !== null
        ? Math.max(1, Math.round((run.completedAt - run.startedAt) / 1000))
        : null;

    const shareText = formatShareText({
      issueNumber: puzzle.issueNumber,
      utcDate: targetDate,
      rounds: run.rounds,
      streak: this.getActiveStreakDisplay(stats, todayUtc),
      durationSec,
      mode: 'daily',
    });

    const guardKey = this.shareGuardKey(
      ctx.subredditName,
      targetDate,
      ctx.username
    );
    const alreadyShared = (await this.redis.get(guardKey)) === '1' || run.sharedComment;

    if (alreadyShared) {
      return {
        status: 'already_shared',
        commentId: run.commentId,
        shareText,
        message: 'You already posted your score to the comments for today’s edition.',
      };
    }

    if (!this.submitCommentFn) {
      await this.redis.set(guardKey, '1');
      run.sharedComment = true;
      await this.saveRun(ctx.subredditName, 'daily', targetDate, ctx.username, run);
      return {
        status: 'simulated',
        shareText,
        message: 'Preview mode: comment payload verified (live posting runs inside Reddit).',
      };
    }

    const result = await this.submitCommentFn(ctx.postId, shareText);
    await this.redis.set(guardKey, '1');
    run.sharedComment = true;
    run.commentId = result.commentId;
    await this.saveRun(ctx.subredditName, 'daily', targetDate, ctx.username, run);

    return {
      status: result.status,
      commentId: result.commentId,
      shareText,
      message:
        result.status === 'posted'
          ? 'Score card posted to the comments!'
          : 'Preview mode: comment payload verified (live posting runs inside Reddit).',
    };
  }
}
