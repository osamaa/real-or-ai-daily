import {
  context as devvitContext,
  requestExpandedMode,
  showToast,
} from '@devvit/web/client';

/**
 * Detects whether we're running inside Reddit's Devvit WebView host
 * versus the standalone browser preview.
 */
export function isInsideRedditWebView(): boolean {
  try {
    return Boolean(devvitContext && (devvitContext.postId || devvitContext.subredditName));
  } catch {
    return false;
  }
}

/**
 * Opens the expanded game view synchronously on a user click event in Reddit,
 * or navigates cleanly to /game.html when running in standalone web preview.
 */
export function openExpandedGame(
  nativeEvent: MouseEvent,
  query?: string
): void {
  if (isInsideRedditWebView()) {
    try {
      requestExpandedMode(nativeEvent, 'game');
      return;
    } catch {
      // Fallback below if host rejects expanded mode
    }
  }
  const merged = new URLSearchParams(window.location.search);
  if (query) {
    const extra = new URLSearchParams(query);
    for (const [k, v] of extra.entries()) {
      merged.set(k, v);
    }
  }
  const qs = merged.toString();
  window.location.href = `/game.html${qs ? `?${qs}` : ''}`;
}

export function notifyToast(message: string): void {
  if (isInsideRedditWebView()) {
    try {
      showToast(message);
      return;
    } catch {
      // Ignore outside Reddit host
    }
  }
}

export async function copyTextWithFallback(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback for sandboxed iframes
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.top = '-9999px';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}
