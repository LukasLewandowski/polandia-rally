export const DEFAULT_TUNING = Object.freeze({
  gripAssist: 45,
  acceleration: 100,
  abs: true,
  esp: true,
});

export function normalizeTuning(value = {}) {
  const finite = (input, fallback, min, max) =>
    Number.isFinite(Number(input))
      ? Math.min(max, Math.max(min, Math.round(Number(input))))
      : fallback;
  return {
    gripAssist: finite(value.gripAssist, DEFAULT_TUNING.gripAssist, 0, 100),
    acceleration: finite(value.acceleration, DEFAULT_TUNING.acceleration, 80, 140),
    abs: typeof value.abs === "boolean" ? value.abs : DEFAULT_TUNING.abs,
    esp: typeof value.esp === "boolean" ? value.esp : DEFAULT_TUNING.esp,
  };
}
