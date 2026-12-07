import fs from 'node:fs';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { createApp } from './app';
import { MemoryRedisStore } from './store/redisStore';

const PORT = Number(process.env.PORT ?? '3000');
const CLIENT_DIR = path.resolve(process.cwd(), 'dist/client');
const DATA_FILE = process.env.DATA_FILE
  ? path.resolve(process.cwd(), process.env.DATA_FILE)
  : undefined;

const store = new MemoryRedisStore(DATA_FILE);

const apiApp = createApp({
  redis: store,
  getContext: (c) => {
    const headerUser = c.req.header('x-demo-user')?.trim();
    const queryUser = c.req.query('user')?.trim();
    const username = (headerUser || queryUser || 'demo_detective').replace(
      /[^a-zA-Z0-9_-]/g,
      ''
    );
    const subreddit = (
      c.req.header('x-demo-subreddit')?.trim() || 'realoraidaily_demo'
    ).replace(/[^a-zA-Z0-9_-]/g, '');

    return {
      subredditName: subreddit || 'realoraidaily_demo',
      username: username || 'demo_detective',
      postId: 't3_demo_preview',
      isStandalone: true,
    };
  },
  submitComment: async (_postId, _text) => {
    return {
      status: 'simulated',
      commentId: `t1_demo_${Date.now()}`,
    };
  },
  createCustomPost: async (_title) => {
    return { id: `demo_${Date.now()}` };
  },
});

const rootApp = new Hono();
rootApp.route('/', apiApp);

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

rootApp.get('*', (c) => {
  const reqPath = c.req.path === '/' ? '/splash.html' : c.req.path;
  const safePath = path.normalize(reqPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.join(CLIENT_DIR, safePath);

  if (!fullPath.startsWith(CLIENT_DIR) || !fs.existsSync(fullPath)) {
    const fallback = path.join(CLIENT_DIR, 'game.html');
    if (fs.existsSync(fallback)) {
      return c.html(fs.readFileSync(fallback, 'utf-8'));
    }
    return c.text('Client build not found. Run `npm run build` first.', 404);
  }

  const stat = fs.statSync(fullPath);
  if (stat.isDirectory()) {
    const idx = path.join(fullPath, 'splash.html');
    if (fs.existsSync(idx)) {
      return c.html(fs.readFileSync(idx, 'utf-8'));
    }
    return c.text('Not found', 404);
  }

  const ext = path.extname(fullPath).toLowerCase();
  const mime = MIME_TYPES[ext] ?? 'application/octet-stream';
  const buf = fs.readFileSync(fullPath);
  return new Response(buf, {
    status: 200,
    headers: { 'Content-Type': mime },
  });
});

serve(
  {
    fetch: rootApp.fetch,
    port: PORT,
    hostname: '0.0.0.0',
  },
  (info) => {
    console.log(
      `[Real or AI? Daily] Standalone preview listening on http://0.0.0.0:${info.port}`
    );
  }
);
