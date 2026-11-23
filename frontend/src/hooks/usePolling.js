import { useEffect, useRef } from 'react';

/**
 * Calls `callback` every `intervalMs` while `enabled` is true — a simple way to
 * keep a page in sync with changes other users make on the server
 * (new votes, new comments, students checking in).
 *
 * React redraws the screen whenever state changes, but it can't know the
 * *server* changed. This hook periodically asks the server again; the callback
 * puts the fresh data into state and React does the rest.
 *
 * Polling pauses while the browser tab is hidden (saves battery on phones)
 * and refreshes immediately when the tab becomes visible again.
 */
export default function usePolling(callback, intervalMs = 3000, enabled = true) {
  // Always call the latest callback without restarting the timer on every render
  const savedCallback = useRef(callback);
  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled) return undefined;

    const tick = () => {
      if (document.visibilityState === 'visible') savedCallback.current();
    };
    const timer = setInterval(tick, intervalMs);
    document.addEventListener('visibilitychange', tick);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [intervalMs, enabled]);
}
