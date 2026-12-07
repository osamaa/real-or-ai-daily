import { serve } from '@hono/node-server';
import {
  context,
  createServer,
  getServerPort,
  reddit,
  redis,
} from '@devvit/web/server';
import { createApp } from './app';
import { createDevvitRedisStore } from './store/redisStore';

const redisStore = createDevvitRedisStore(redis);

const app = createApp({
  redis: redisStore,
  getContext: async () => {
    let username = context.username;
    if (!username) {
      try {
        username = (await reddit.getCurrentUsername()) ?? undefined;
      } catch {
        username = undefined;
      }
    }
    return {
      subredditName: context.subredditName ?? 'realoraidaily',
      username: username ?? 'redditor',
      postId: context.postId ?? 't3_unknown',
      isStandalone: false,
    };
  },
  submitComment: async (postId, text) => {
    if (!postId || !postId.startsWith('t3_')) {
      throw new Error('Missing valid Reddit post ID for comment submission.');
    }
    const postThingId = postId as `t3_${string}`;
    try {
      const comment = await reddit.submitComment({
        id: postThingId,
        text,
        runAs: 'USER',
      });
      return { status: 'posted', commentId: comment.id };
    } catch {
      // Fallback to app account if user-scoped comment permission isn't granted
      const comment = await reddit.submitComment({
        id: postThingId,
        text,
        runAs: 'APP',
      });
      return { status: 'posted', commentId: comment.id };
    }
  },
  createCustomPost: async (title) => {
    const subredditName = context.subredditName;
    if (!subredditName) {
      throw new Error('Missing subredditName in Devvit context.');
    }
    const post = await reddit.submitCustomPost({
      subredditName,
      title,
      entry: 'default',
    });
    return { id: post.id };
  },
});

serve({
  fetch: app.fetch,
  createServer,
  port: getServerPort(),
});
