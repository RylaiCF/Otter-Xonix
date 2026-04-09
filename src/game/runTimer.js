export function getCurrentRunTimeMs(baseElapsedMs, startedAtMs, nowMs) {
  const safeBaseElapsedMs = Number.isFinite(baseElapsedMs)
    ? Math.max(0, baseElapsedMs)
    : 0;
  const safeStartedAtMs = Number.isFinite(startedAtMs) ? startedAtMs : nowMs;
  const safeNowMs = Number.isFinite(nowMs) ? nowMs : safeStartedAtMs;

  return safeBaseElapsedMs + Math.max(0, safeNowMs - safeStartedAtMs);
}

export function formatRunTime(totalMs) {
  const totalSeconds = Math.max(0, Math.floor((totalMs ?? 0) / 1000));
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);

  if (totalMinutes < 60) {
    return `${String(totalMinutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return [
    hours,
    String(minutes).padStart(2, '0'),
    String(seconds).padStart(2, '0'),
  ].join(':');
}
