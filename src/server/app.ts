import { Hono, type Context } from 'hono';
import { getTodayUtcDate } from '../shared/dates';
import type { GuessRequest } from '../shared/types';
import { getPuzzleForUtcDate } from './puzzles';
import {
  GameService,
  type CommentSubmitResult,
  type RequestContext,
} from './core/gameService';
import type { RedisStore } from './store/redisStore';

export interface AppDeps {
  redis: RedisStore;
  getContext: (c: Context) => Promise<RequestContext> | RequestContext;
  submitComment?: (postId: string, text: string) => Promise<CommentSubmitResult>;
  createCustomPost?: (title: string) => Promise<{ id: string }>;
  now?: () => Date;
}

export function createApp(deps: AppDeps): Hono {
  const app = new Hono();
  const service = new GameService({
    redis: deps.redis,
    now: deps.now,
    submitComment: deps.submitComment,
  });

  app.get('/health', (c) => {
    return c.json({ ok: true, service: 'real-or-ai-daily' });
  });

  app.get('/api/summary', async (c) => {
    try {
      const ctx = await deps.getContext(c);
      const summary = await service.getSummary(ctx);
      return c.json(summary);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load summary';
      return c.json({ status: 'error', message }, 500);
    }
  });

  app.get('/api/daily', async (c) => {
    try {
      const ctx = await deps.getContext(c);
      const utcDate = c.req.query('date') ?? undefined;
      const modeParam = c.req.query('mode');
      const mode = modeParam === 'archive' ? 'archive' : 'daily';
      const state = await service.getDailyState(ctx, { utcDate, mode });
      return c.json(state);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load daily puzzle';
      return c.json({ status: 'error', message }, 400);
    }
  });

  app.post('/api/guess', async (c) => {
    try {
      const ctx = await deps.getContext(c);
      const body = (await c.req.json()) as Partial<GuessRequest>;
      if (
        typeof body.roundIndex !== 'number' ||
        (body.guess !== 'real' && body.guess !== 'ai')
      ) {
        return c.json(
          { status: 'error', message: 'Request requires roundIndex (0-4) and guess ("real" | "ai").' },
          400
        );
      }

      const result = await service.submitGuess(ctx, {
        utcDate: typeof body.utcDate === 'string' ? body.utcDate : undefined,
        roundIndex: body.roundIndex,
        guess: body.guess,
        mode: body.mode === 'archive' ? 'archive' : 'daily',
      });
      return c.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to submit guess';
      return c.json({ status: 'error', message }, 400);
    }
  });

  app.get('/api/leaderboard', async (c) => {
    try {
      const ctx = await deps.getContext(c);
      const utcDate = c.req.query('date') ?? undefined;
      const board = await service.getLeaderboard(ctx, utcDate);
      return c.json(board);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load leaderboard';
      return c.json({ status: 'error', message }, 500);
    }
  });

  app.get('/api/archive', async (c) => {
    try {
      const ctx = await deps.getContext(c);
      const list = await service.getArchiveList(ctx);
      return c.json(list);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load archive';
      return c.json({ status: 'error', message }, 500);
    }
  });

  app.post('/api/share-comment', async (c) => {
    try {
      const ctx = await deps.getContext(c);
      let utcDate: string | undefined;
      try {
        const body = (await c.req.json()) as { utcDate?: string };
        utcDate = typeof body?.utcDate === 'string' ? body.utcDate : undefined;
      } catch {
        utcDate = undefined;
      }
      const res = await service.shareScoreComment(ctx, utcDate);
      return c.json(res);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to post score comment';
      return c.json({ status: 'error', message }, 400);
    }
  });

  // Devvit moderator menu action: create interactive post
  app.post('/internal/menu/post-create', async (c) => {
    try {
      const ctx = await deps.getContext(c);
      const todayUtc = getTodayUtcDate(deps.now ? deps.now() : new Date());
      const puzzle = getPuzzleForUtcDate(todayUtc);
      const title = `Real or AI? Daily #${puzzle.issueNumber} — ${puzzle.theme}`;

      if (!deps.createCustomPost) {
        return c.json({ showToast: 'Post creation is available inside Reddit.' }, 200);
      }
      const post = await deps.createCustomPost(title);
      const cleanId = post.id.replace(/^t3_/, '');
      return c.json(
        {
          navigateTo: `https://reddit.com/r/${ctx.subredditName}/comments/${cleanId}`,
        },
        200
      );
    } catch (err) {
      console.error('Error creating post from menu:', err);
      return c.json({ showToast: 'Failed to create Real or AI? Daily post' }, 400);
    }
  });

  // Devvit app install trigger: automatically create initial interactive post
  app.post('/internal/triggers/on-app-install', async (c) => {
    try {
      const ctx = await deps.getContext(c);
      const todayUtc = getTodayUtcDate(deps.now ? deps.now() : new Date());
      const puzzle = getPuzzleForUtcDate(todayUtc);
      const title = `Real or AI? Daily #${puzzle.issueNumber} — ${puzzle.theme}`;

      if (!deps.createCustomPost) {
        return c.json({ status: 'success', message: 'Standalone mode: skipped post creation' }, 200);
      }
      const post = await deps.createCustomPost(title);
      return c.json(
        {
          status: 'success',
          message: `Created post ${post.id} in r/${ctx.subredditName}`,
        },
        200
      );
    } catch (err) {
      console.error('Error in on-app-install trigger:', err);
      return c.json({ status: 'error', message: 'Failed to create initial post' }, 400);
    }
  });

  return app;
}
