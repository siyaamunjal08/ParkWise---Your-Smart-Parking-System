import { useEffect, useRef, useState } from 'react';

const DEFAULT_TICK_MS = 1000;
const DEFAULT_COOLDOWN_MS = 8000;

export function formatRemainingTime(diffMs) {
  if (!Number.isFinite(diffMs) || diffMs <= 0) {
    return 'Checking booking status…';
  }
  const totalSecs = Math.floor(diffMs / 1000);
  const hrs = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;

  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s remaining`;
  if (mins > 0) return `${mins}m ${secs}s remaining`;
  return `${secs}s remaining`;
}

/**
 * 1-second countdown timer synced to serverClockOffsetMs with zero-crossing refresh cooldown.
 */
export function useCountdown(
  bookings = [],
  {
    serverClockOffsetMs = 0,
    enabled = true,
    onZeroCrossing,
    cooldownMs = DEFAULT_COOLDOWN_MS,
  } = {}
) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const onZeroCrossingRef = useRef(onZeroCrossing);
  const lastZeroRefreshRef = useRef(0);

  useEffect(() => {
    onZeroCrossingRef.current = onZeroCrossing;
  }, [onZeroCrossing]);

  useEffect(() => {
    if (!enabled) return undefined;

    const tick = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        return;
      }

      const currentNow = Date.now();
      setNowMs(currentNow);

      const currentServerMs = currentNow + serverClockOffsetMs;
      const hasExpired = Array.isArray(bookings)
        ? bookings.some((booking) => {
            if (booking?.status !== 'active' || !booking.endTime) return false;
            const endMs = new Date(booking.endTime).getTime();
            return Number.isFinite(endMs) && endMs - currentServerMs <= 0;
          })
        : false;

      if (
        hasExpired &&
        onZeroCrossingRef.current &&
        currentNow - lastZeroRefreshRef.current > cooldownMs
      ) {
        lastZeroRefreshRef.current = currentNow;
        onZeroCrossingRef.current();
      }
    };

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        tick();
      }
    };

    const intervalId = setInterval(tick, DEFAULT_TICK_MS);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      clearInterval(intervalId);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [enabled, bookings, serverClockOffsetMs, cooldownMs]);

  const getRemainingMs = (endTime) => {
    if (!endTime) return 0;
    const endMs = new Date(endTime).getTime();
    if (!Number.isFinite(endMs)) return 0;
    return Math.max(0, endMs - (nowMs + serverClockOffsetMs));
  };

  const getRemainingText = (endTime) =>
    formatRemainingTime(getRemainingMs(endTime));

  return {
    nowMs,
    getRemainingMs,
    getRemainingText,
  };
}
