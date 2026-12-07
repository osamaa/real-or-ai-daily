import type {
  ArchiveListResponse,
  DailyStateResponse,
  DailySummary,
  GuessRequest,
  GuessResponse,
  LeaderboardResponse,
  ShareCommentResponse,
} from '../../shared/types';

function getStandaloneHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const params = new URLSearchParams(window.location.search);
  const demoUser = params.get('user');
  const headers: Record<string, string> = {};
  if (demoUser) {
    headers['x-demo-user'] = demoUser;
  }
  return headers;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...getStandaloneHeaders(),
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json()) as T & { status?: string; message?: string };
  if (!res.ok) {
    throw new Error(data.message ?? `Request failed (${res.status})`);
  }
  return data;
}

export function apiGetSummary(): Promise<DailySummary> {
  return fetchJson<DailySummary>('/api/summary');
}

export function apiGetDaily(opts?: {
  date?: string;
  mode?: 'daily' | 'archive';
}): Promise<DailyStateResponse> {
  const params = new URLSearchParams();
  if (opts?.date) params.set('date', opts.date);
  if (opts?.mode) params.set('mode', opts.mode);
  const qs = params.toString();
  return fetchJson<DailyStateResponse>(`/api/daily${qs ? `?${qs}` : ''}`);
}

export function apiSubmitGuess(payload: GuessRequest): Promise<GuessResponse> {
  return fetchJson<GuessResponse>('/api/guess', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiGetLeaderboard(date?: string): Promise<LeaderboardResponse> {
  const qs = date ? `?date=${encodeURIComponent(date)}` : '';
  return fetchJson<LeaderboardResponse>(`/api/leaderboard${qs}`);
}

export function apiGetArchive(): Promise<ArchiveListResponse> {
  return fetchJson<ArchiveListResponse>('/api/archive');
}

export function apiShareComment(
  utcDate?: string
): Promise<ShareCommentResponse> {
  return fetchJson<ShareCommentResponse>('/api/share-comment', {
    method: 'POST',
    body: JSON.stringify({ utcDate }),
  });
}
