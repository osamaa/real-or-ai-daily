import { describe, expect, it, vi } from 'vitest';
import type {
  ArchiveListResponse,
  DailyStateResponse,
  DailySummary,
  GuessResponse,
  LeaderboardResponse,
  ShareCommentResponse,
} from '../src/shared/types';
import { createApp } from '../src/server/app';
import { getPuzzleForUtcDate } from '../src/server/puzzles';
import { MemoryRedisStore } from '../src/server/store/redisStore';

function buildTestHarness(initialIso = '2026-12-07T10:00:00Z') {
  let currentNow = new Date(initialIso);
  const redis = new MemoryRedisStore();
  const submitComment = vi.fn(async (_postId: string, _text: string) => ({
    status: 'posted' as const,
    commentId: 't1_mock_comment',
  }));
  const createCustomPost = vi.fn(async (_title: string) => ({
    id: 't3_abc123',
  }));

  const app = createApp({
    redis,
    now: () => currentNow,
    submitComment,
    createCustomPost,
    getContext: (c) => ({
      subredditName: c.req.header('x-test-sub') ?? 'test_daily',
      username: c.req.header('x-test-user') ?? 'alice',
      postId: 't3_post_001',
      isStandalone: false,
    }),
  });

  const setNow = (iso: string) => {
    currentNow = new Date(iso);
  };

  const advanceSeconds = (sec: number) => {
    currentNow = new Date(currentNow.getTime() + sec * 1000);
  };

  const req = async <T>(
    path: string,
    opts?: {
      method?: string;
      user?: string;
      sub?: string;
      body?: unknown;
    }
  ): Promise<{ status: number; data: T }> => {
    const headers: Record<string, string> = {
      'x-test-user': opts?.user ?? 'alice',
      'x-test-sub': opts?.sub ?? 'test_daily',
    };
    if (opts?.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    const res = await app.request(path, {
      method: opts?.method ?? 'GET',
      headers,
      body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const data = (await res.json()) as T;
    return { status: res.status, data };
  };

  return { app, redis, submitComment, createCustomPost, setNow, advanceSeconds, req };
}

describe('Server API End-to-End Integration', () => {
  it('never leaks answers or explanations in GET /api/daily before guessing', async () => {
    const { req } = buildTestHarness('2026-12-07T10:00:00Z');
    const { status, data } = await req<DailyStateResponse>('/api/daily');

    expect(status).toBe(200);
    expect(data.utcDate).toBe('2026-12-07');
    expect(data.issueNumber).toBe(7);
    expect(data.items).toHaveLength(5);
    expect(data.rounds).toHaveLength(0);
    expect(data.completed).toBe(false);

    const serialized = JSON.stringify(data);
    const puzzle = getPuzzleForUtcDate('2026-12-07');
    for (const item of puzzle.items) {
      expect(serialized).not.toContain(item.explanation);
    }
    for (const pub of data.items) {
      expect('answer' in pub).toBe(false);
      expect('explanation' in pub).toBe(false);
    }
  });

  it('grades guesses server-side, enforces idempotency, tracks community splits, and updates leaderboards', async () => {
    const { req, advanceSeconds } = buildTestHarness('2026-12-07T10:00:00Z');
    const puzzle = getPuzzleForUtcDate('2026-12-07');

    // Alice plays all 5 rounds in 40s, getting 4/5 (misses round 2)
    for (let i = 0; i < 5; i++) {
      const correctAnswer = puzzle.items[i]!.answer;
      const guess =
        i === 2 ? (correctAnswer === 'real' ? 'ai' : 'real') : correctAnswer;
      const res = await req<GuessResponse>('/api/guess', {
        method: 'POST',
        user: 'alice',
        body: { utcDate: '2026-12-07', roundIndex: i, guess },
      });
      expect(res.status).toBe(200);
      expect(res.data.alreadyAnswered).toBe(false);
      expect(res.data.round.correct).toBe(i !== 2);
      expect(res.data.round.explanation).toBe(puzzle.items[i]!.explanation);
      expect(res.data.round.community.totalVotes).toBe(1);
      if (i < 4) {
        expect(res.data.completed).toBe(false);
        advanceSeconds(10);
      } else {
        expect(res.data.completed).toBe(true);
        expect(res.data.score).toBe(4);
        expect(res.data.durationSec).toBe(40);
        expect(res.data.stats.currentStreak).toBe(1);
        expect(res.data.shareText).toContain('🟩🟩🟥🟩🟩');
      }
    }

    // Duplicate guess on round 0 is idempotent (no double vote or score change)
    const dup = await req<GuessResponse>('/api/guess', {
      method: 'POST',
      user: 'alice',
      body: { utcDate: '2026-12-07', roundIndex: 0, guess: 'ai' },
    });
    expect(dup.status).toBe(200);
    expect(dup.data.alreadyAnswered).toBe(true);
    expect(dup.data.round.community.totalVotes).toBe(1);
    expect(dup.data.score).toBe(4);

    // Bob also gets 4/5, but faster (12s) -> should rank #1 ahead of Alice!
    for (let i = 0; i < 5; i++) {
      const correctAnswer = puzzle.items[i]!.answer;
      const guess =
        i === 2 ? (correctAnswer === 'real' ? 'ai' : 'real') : correctAnswer;
      await req<GuessResponse>('/api/guess', {
        method: 'POST',
        user: 'bob',
        body: { utcDate: '2026-12-07', roundIndex: i, guess },
      });
      if (i < 4) advanceSeconds(3);
    }

    // Carol gets 5/5 in 60s -> should rank #1 ahead of Bob & Alice!
    for (let i = 0; i < 5; i++) {
      const correctAnswer = puzzle.items[i]!.answer;
      await req<GuessResponse>('/api/guess', {
        method: 'POST',
        user: 'carol',
        body: { utcDate: '2026-12-07', roundIndex: i, guess: correctAnswer },
      });
      if (i < 4) advanceSeconds(15);
    }

    const lb = await req<LeaderboardResponse>('/api/leaderboard', {
      user: 'alice',
    });
    expect(lb.status).toBe(200);
    expect(lb.data.totalDailyPlayers).toBe(3);
    expect(lb.data.daily.map((e) => e.username)).toEqual([
      'carol',
      'bob',
      'alice',
    ]);
    expect(lb.data.daily[0]?.score).toBe(5);
    expect(lb.data.daily[1]?.score).toBe(4);
    expect(lb.data.daily[1]?.durationSec).toBe(12);
    expect(lb.data.daily[2]?.score).toBe(4);
    expect(lb.data.daily[2]?.durationSec).toBe(40);
    expect(lb.data.currentUserDaily?.rank).toBe(3);

    const summary = await req<DailySummary>('/api/summary', { user: 'alice' });
    expect(summary.data.totalPlayersToday).toBe(3);
    expect(summary.data.averageScoreToday).toBe(4.3);
    expect(summary.data.completedByUser).toBe(true);
    expect(summary.data.userScore).toBe(4);
  });

  it('increments streaks across consecutive UTC days and resets after a skipped day', async () => {
    const { req, setNow } = buildTestHarness('2026-12-07T08:00:00Z');

    const playPerfectDay = async (utcDate: string) => {
      const puzzle = getPuzzleForUtcDate(utcDate);
      let last!: GuessResponse;
      for (let i = 0; i < 5; i++) {
        const r = await req<GuessResponse>('/api/guess', {
          method: 'POST',
          user: 'streak_player',
          body: {
            utcDate,
            roundIndex: i,
            guess: puzzle.items[i]!.answer,
          },
        });
        last = r.data;
      }
      return last;
    };

    // Day 1: Dec 7 -> streak 1
    const day1 = await playPerfectDay('2026-12-07');
    expect(day1.stats.currentStreak).toBe(1);
    expect(day1.stats.bestStreak).toBe(1);

    // Day 2: Dec 8 (consecutive UTC day) -> streak 2
    setNow('2026-12-08T08:00:00Z');
    const day2 = await playPerfectDay('2026-12-08');
    expect(day2.stats.currentStreak).toBe(2);
    expect(day2.stats.bestStreak).toBe(2);

    // Skip Dec 9, play Dec 10 -> streak resets to 1, bestStreak remains 2
    setNow('2026-12-10T08:00:00Z');
    const day4 = await playPerfectDay('2026-12-10');
    expect(day4.stats.currentStreak).toBe(1);
    expect(day4.stats.bestStreak).toBe(2);
    expect(day4.stats.gamesPlayed).toBe(3);
    expect(day4.stats.totalCorrect).toBe(15);
  });

  it('enforces once-per-day Redis guard on comment sharing and blocks incomplete shares', async () => {
    const { req, submitComment } = buildTestHarness('2026-12-07T12:00:00Z');

    // Cannot share before finishing all 5 rounds
    const early = await req<{ status: string; message: string }>(
      '/api/share-comment',
      { method: 'POST', user: 'sharer', body: { utcDate: '2026-12-07' } }
    );
    expect(early.status).toBe(400);
    expect(submitComment).not.toHaveBeenCalled();

    // Complete all 5 rounds
    const puzzle = getPuzzleForUtcDate('2026-12-07');
    for (let i = 0; i < 5; i++) {
      await req<GuessResponse>('/api/guess', {
        method: 'POST',
        user: 'sharer',
        body: {
          utcDate: '2026-12-07',
          roundIndex: i,
          guess: puzzle.items[i]!.answer,
        },
      });
    }

    // First share succeeds
    const first = await req<ShareCommentResponse>('/api/share-comment', {
      method: 'POST',
      user: 'sharer',
      body: { utcDate: '2026-12-07' },
    });
    expect(first.status).toBe(200);
    expect(first.data.status).toBe('posted');
    expect(first.data.commentId).toBe('t1_mock_comment');
    expect(submitComment).toHaveBeenCalledTimes(1);

    // Second share is blocked by once-per-day guard
    const second = await req<ShareCommentResponse>('/api/share-comment', {
      method: 'POST',
      user: 'sharer',
      body: { utcDate: '2026-12-07' },
    });
    expect(second.status).toBe(200);
    expect(second.data.status).toBe('already_shared');
    expect(submitComment).toHaveBeenCalledTimes(1);
  });

  it('isolates Archive / Practice Mode from official daily streaks and leaderboards and blocks future dates', async () => {
    const { req } = buildTestHarness('2026-12-07T12:00:00Z');

    // Archive lists past editions (Dec 1..6)
    const archList = await req<ArchiveListResponse>('/api/archive', {
      user: 'archivist',
    });
    expect(archList.status).toBe(200);
    expect(archList.data.entries.map((e) => e.utcDate)).toEqual([
      '2026-12-06',
      '2026-12-05',
      '2026-12-04',
      '2026-12-03',
      '2026-12-02',
      '2026-12-01',
    ]);

    // Play Dec 3 in archive mode
    const pastPuzzle = getPuzzleForUtcDate('2026-12-03');
    for (let i = 0; i < 5; i++) {
      const r = await req<GuessResponse>('/api/guess', {
        method: 'POST',
        user: 'archivist',
        body: {
          utcDate: '2026-12-03',
          mode: 'archive',
          roundIndex: i,
          guess: pastPuzzle.items[i]!.answer,
        },
      });
      expect(r.status).toBe(200);
      expect(r.data.stats.currentStreak).toBe(0);
      expect(r.data.stats.gamesPlayed).toBe(0);
    }

    // Confirm archive completion is saved, while daily leaderboard stays empty
    const updatedArch = await req<ArchiveListResponse>('/api/archive', {
      user: 'archivist',
    });
    const dec3 = updatedArch.data.entries.find((e) => e.utcDate === '2026-12-03');
    expect(dec3?.completed).toBe(true);
    expect(dec3?.score).toBe(5);

    const lb = await req<LeaderboardResponse>('/api/leaderboard', {
      user: 'archivist',
    });
    expect(lb.data.totalDailyPlayers).toBe(0);
    expect(lb.data.allTime).toHaveLength(0);

    // Block future date guessing
    const futureRes = await req<{ status: string; message: string }>(
      '/api/guess',
      {
        method: 'POST',
        user: 'archivist',
        body: { utcDate: '2026-12-25', roundIndex: 0, guess: 'real' },
      }
    );
    expect(futureRes.status).toBe(400);
  });

  it('handles Devvit mod menu post-create and on-app-install triggers cleanly', async () => {
    const { req, createCustomPost } = buildTestHarness('2026-12-07T12:00:00Z');

    const menuRes = await req<{ navigateTo: string }>(
      '/internal/menu/post-create',
      { method: 'POST', user: 'mod_user' }
    );
    expect(menuRes.status).toBe(200);
    expect(menuRes.data.navigateTo).toBe(
      'https://reddit.com/r/test_daily/comments/abc123'
    );
    expect(menuRes.data.navigateTo).not.toContain('t3_');
    expect(createCustomPost).toHaveBeenCalledWith(
      'Real or AI? Daily #7 — Algorithms Among Us'
    );

    const installRes = await req<{ status: string; message: string }>(
      '/internal/triggers/on-app-install',
      { method: 'POST', user: 'mod_user', body: { type: 'AppInstall' } }
    );
    expect(installRes.status).toBe(200);
    expect(installRes.data.status).toBe('success');
    expect(createCustomPost).toHaveBeenCalledTimes(2);
  });
});
