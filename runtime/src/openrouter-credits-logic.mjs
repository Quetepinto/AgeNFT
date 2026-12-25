/**
 * Lógica de avisos de crédito OpenRouter.
 * Sin red, sin secretos: solo números y estado.
 */

export const THRESHOLDS = [10, 5];

export function remainingBalance(totalCredits, totalUsage) {
  return Number(totalCredits) - Number(totalUsage);
}

export function crossedWholeDollars(previousUsage, currentUsage) {
  const prev = Math.floor(Number(previousUsage));
  const curr = Math.floor(Number(currentUsage));
  if (!Number.isFinite(prev) || !Number.isFinite(curr) || curr <= prev) return [];
  const crossed = [];
  for (let dollar = prev + 1; dollar <= curr; dollar += 1) crossed.push(dollar);
  return crossed;
}

export function emptyState() {
  return {
    last_total_usage: null,
    last_total_credits: null,
    notified_below_10: false,
    notified_below_5: false,
    pending_messages: [],
    updated_at: null,
  };
}

export function formatUsd(value) {
  return Number(value).toFixed(2);
}

export function buildAlerts({ state, totalCredits, totalUsage }) {
  const remaining = remainingBalance(totalCredits, totalUsage);
  const messages = [];
  const next = {
    ...emptyState(),
    ...state,
    pending_messages: [...(state.pending_messages ?? [])],
  };

  const firstRun = next.last_total_usage == null;
  if (!firstRun) {
    for (const dollar of crossedWholeDollars(next.last_total_usage, totalUsage)) {
      messages.push(
        `OpenRouter: el gasto acumulado cruzó $${dollar}. Usado $${formatUsd(totalUsage)}. Restante $${formatUsd(remaining)}.`,
      );
    }
  }

  if (remaining < 10 && !next.notified_below_10) {
    messages.push(
      `OpenRouter: quedan menos de $10. Restante $${formatUsd(remaining)}.`,
    );
    next.notified_below_10 = true;
  }
  if (remaining < 5 && !next.notified_below_5) {
    messages.push(
      `OpenRouter: quedan menos de $5. Restante $${formatUsd(remaining)}.`,
    );
    next.notified_below_5 = true;
  }

  if (remaining >= 10) next.notified_below_10 = false;
  if (remaining >= 5) next.notified_below_5 = false;

  next.last_total_usage = Number(totalUsage);
  next.last_total_credits = Number(totalCredits);
  next.pending_messages = [...next.pending_messages, ...messages];
  next.updated_at = new Date().toISOString();

  return { remaining, messages, state: next, firstRun };
}
