import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../api/client";

/** Ask the server every `every` ms while the page is open, a little slower
 *  after failures, at once when the page comes back into view. Requests
 *  never overlap. */
export function usePoll<T>(load: (signal: AbortSignal) => Promise<T>, every = 2000, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [failures, setFailures] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;
  const kick = useRef<() => void>(() => {});

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let timer = 0;
    let running: AbortController | null = null;
    let misses = 0;
    const tick = async () => {
      window.clearTimeout(timer);
      if (stopped || running) return;
      running = new AbortController();
      try {
        const next = await loadRef.current(running.signal);
        if (stopped) return;
        misses = 0;
        setData(next);
        setError(null);
        setFailures(0);
      } catch (problem) {
        if (stopped || (problem instanceof DOMException && problem.name === "AbortError")) return;
        misses += 1;
        setFailures(misses);
        setError(problem instanceof ApiError ? problem : new ApiError(0, "Something went wrong."));
      } finally {
        running = null;
      }
      if (!stopped) {
        const wait = document.hidden ? every * 5 : Math.min(every * (misses ? 2 ** Math.min(misses, 3) : 1), 15000);
        // A little jitter so forty laptops do not ask in the same instant.
        timer = window.setTimeout(tick, wait * (0.9 + Math.random() * 0.2));
      }
    };
    kick.current = () => { void tick(); };
    const onVisible = () => { if (!document.hidden) void tick(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    void tick();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      running?.abort();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
    };
  }, [every, enabled]);

  const refresh = useCallback(() => kick.current(), []);
  return { data, error, failures, refresh, setData };
}

/** Seconds since a server time, ticking. */
export function useNow(every = 1000): number {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now() / 1000), every);
    return () => window.clearInterval(timer);
  }, [every]);
  return now;
}

export function minutesSince(then: number | null | undefined, now: number): string {
  if (!then) return "";
  const minutes = Math.max(0, Math.floor((now - then) / 60));
  return minutes < 1 ? "just now" : `${minutes} min`;
}

/** The browser tab's title for a page. */
export function useTitle(title: string | null | undefined): void {
  useEffect(() => {
    if (title) document.title = `${title} · Hakase Workshop`;
  }, [title]);
}
