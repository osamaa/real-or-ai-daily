import fs from 'node:fs';
import path from 'node:path';

export interface ZEntry {
  member: string;
  score: number;
}

export interface RedisStore {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<void>;
  incrBy(key: string, amount: number): Promise<number>;
  hGetAll(key: string): Promise<Record<string, string>>;
  hSet(key: string, fields: Record<string, string>): Promise<void>;
  hIncrBy(key: string, field: string, amount: number): Promise<number>;
  zAdd(key: string, member: string, score: number): Promise<void>;
  zRangeDesc(key: string, start: number, stop: number): Promise<ZEntry[]>;
  zRankDesc(key: string, member: string): Promise<number | null>;
  zScore(key: string, member: string): Promise<number | undefined>;
  zCard(key: string): Promise<number>;
}

/**
 * Minimal subset of Devvit's RedisClient so we don't hard-couple
 * MemoryRedisStore / tests to the Devvit server runtime.
 */
export interface DevvitRedisLike {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<string>;
  incrBy(key: string, value: number): Promise<number>;
  hGetAll(key: string): Promise<Record<string, string>>;
  hSet(key: string, fieldValues: Record<string, string>): Promise<number>;
  hIncrBy(key: string, field: string, value: number): Promise<number>;
  zAdd(key: string, ...members: Array<{ member: string; score: number }>): Promise<number>;
  zRange(
    key: string,
    start: number | string,
    stop: number | string,
    options?: { by: 'score' | 'lex' | 'rank'; reverse?: boolean }
  ): Promise<ZEntry[]>;
  zRank(key: string, member: string): Promise<number | undefined>;
  zScore(key: string, member: string): Promise<number | undefined>;
  zCard(key: string): Promise<number>;
}

export function createDevvitRedisStore(client: DevvitRedisLike): RedisStore {
  return {
    async get(key) {
      return await client.get(key);
    },
    async set(key, value) {
      await client.set(key, value);
    },
    async incrBy(key, amount) {
      return await client.incrBy(key, amount);
    },
    async hGetAll(key) {
      return (await client.hGetAll(key)) ?? {};
    },
    async hSet(key, fields) {
      await client.hSet(key, fields);
    },
    async hIncrBy(key, field, amount) {
      return await client.hIncrBy(key, field, amount);
    },
    async zAdd(key, member, score) {
      await client.zAdd(key, { member, score });
    },
    async zRangeDesc(key, start, stop) {
      return await client.zRange(key, start, stop, {
        by: 'rank',
        reverse: true,
      });
    },
    async zRankDesc(key, member) {
      const [ascRank, total] = await Promise.all([
        client.zRank(key, member),
        client.zCard(key),
      ]);
      if (ascRank === undefined || total <= 0) return null;
      return total - ascRank;
    },
    async zScore(key, member) {
      return await client.zScore(key, member);
    },
    async zCard(key) {
      return await client.zCard(key);
    },
  };
}

interface PersistedSnapshot {
  strings: Record<string, string>;
  hashes: Record<string, Record<string, string>>;
  zsets: Record<string, Record<string, number>>;
}

/**
 * In-memory RedisStore with optional JSON file persistence.
 * Powers automated tests and the standalone web preview / Coolify deployment.
 */
export class MemoryRedisStore implements RedisStore {
  private strings = new Map<string, string>();
  private hashes = new Map<string, Map<string, string>>();
  private zsets = new Map<string, Map<string, number>>();
  private persistPath?: string;

  constructor(persistPath?: string) {
    this.persistPath = persistPath;
    if (persistPath && fs.existsSync(persistPath)) {
      try {
        const raw = fs.readFileSync(persistPath, 'utf-8');
        const parsed = JSON.parse(raw) as PersistedSnapshot;
        for (const [k, v] of Object.entries(parsed.strings ?? {})) {
          this.strings.set(k, v);
        }
        for (const [k, obj] of Object.entries(parsed.hashes ?? {})) {
          this.hashes.set(k, new Map(Object.entries(obj)));
        }
        for (const [k, obj] of Object.entries(parsed.zsets ?? {})) {
          this.zsets.set(k, new Map(Object.entries(obj)));
        }
      } catch {
        // Start clean if snapshot file is unreadable
      }
    }
  }

  private flush(): void {
    if (!this.persistPath) return;
    const dir = path.dirname(this.persistPath);
    fs.mkdirSync(dir, { recursive: true });
    const snapshot: PersistedSnapshot = {
      strings: Object.fromEntries(this.strings.entries()),
      hashes: Object.fromEntries(
        [...this.hashes.entries()].map(([k, m]) => [k, Object.fromEntries(m)])
      ),
      zsets: Object.fromEntries(
        [...this.zsets.entries()].map(([k, m]) => [k, Object.fromEntries(m)])
      ),
    };
    const tmp = `${this.persistPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(snapshot), 'utf-8');
    fs.renameSync(tmp, this.persistPath);
  }

  async get(key: string): Promise<string | undefined> {
    return this.strings.get(key);
  }

  async set(key: string, value: string): Promise<void> {
    this.strings.set(key, value);
    this.flush();
  }

  async incrBy(key: string, amount: number): Promise<number> {
    const prev = Number(this.strings.get(key) ?? '0');
    const next = (Number.isFinite(prev) ? prev : 0) + amount;
    this.strings.set(key, String(next));
    this.flush();
    return next;
  }

  async hGetAll(key: string): Promise<Record<string, string>> {
    const map = this.hashes.get(key);
    if (!map) return {};
    return Object.fromEntries(map.entries());
  }

  async hSet(key: string, fields: Record<string, string>): Promise<void> {
    let map = this.hashes.get(key);
    if (!map) {
      map = new Map();
      this.hashes.set(key, map);
    }
    for (const [field, value] of Object.entries(fields)) {
      map.set(field, value);
    }
    this.flush();
  }

  async hIncrBy(key: string, field: string, amount: number): Promise<number> {
    let map = this.hashes.get(key);
    if (!map) {
      map = new Map();
      this.hashes.set(key, map);
    }
    const prev = Number(map.get(field) ?? '0');
    const next = (Number.isFinite(prev) ? prev : 0) + amount;
    map.set(field, String(next));
    this.flush();
    return next;
  }

  async zAdd(key: string, member: string, score: number): Promise<void> {
    let z = this.zsets.get(key);
    if (!z) {
      z = new Map();
      this.zsets.set(key, z);
    }
    z.set(member, score);
    this.flush();
  }

  private getSortedDesc(key: string): ZEntry[] {
    const z = this.zsets.get(key);
    if (!z) return [];
    return [...z.entries()]
      .map(([member, score]) => ({ member, score }))
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.member.localeCompare(b.member);
      });
  }

  async zRangeDesc(key: string, start: number, stop: number): Promise<ZEntry[]> {
    const sorted = this.getSortedDesc(key);
    const end = stop < 0 ? sorted.length + stop : stop;
    return sorted.slice(Math.max(0, start), end + 1);
  }

  async zRankDesc(key: string, member: string): Promise<number | null> {
    const sorted = this.getSortedDesc(key);
    const idx = sorted.findIndex((e) => e.member === member);
    return idx === -1 ? null : idx + 1;
  }

  async zScore(key: string, member: string): Promise<number | undefined> {
    return this.zsets.get(key)?.get(member);
  }

  async zCard(key: string): Promise<number> {
    return this.zsets.get(key)?.size ?? 0;
  }
}
