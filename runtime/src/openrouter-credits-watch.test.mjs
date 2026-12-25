import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAlerts,
  crossedWholeDollars,
  emptyState,
  remainingBalance,
} from './openrouter-credits-logic.mjs';

describe('openrouter credits logic', () => {
  it('calcula el restante', () => {
    assert.equal(remainingBalance(100.5, 25.75), 74.75);
  });

  it('detecta dólares enteros cruzados', () => {
    assert.deepEqual(crossedWholeDollars(1.2, 2.05), [2]);
    assert.deepEqual(crossedWholeDollars(1.2, 4.1), [2, 3, 4]);
    assert.deepEqual(crossedWholeDollars(3.9, 3.95), []);
  });

  it('en el primer sondeo no reproduce dólares históricos', () => {
    const { messages, firstRun, state } = buildAlerts({
      state: emptyState(),
      totalCredits: 50,
      totalUsage: 12.4,
    });
    assert.equal(firstRun, true);
    assert.deepEqual(messages, []);
    assert.equal(state.last_total_usage, 12.4);
  });

  it('avisa cada dólar y los umbrales 10 y 5', () => {
    const first = buildAlerts({
      state: emptyState(),
      totalCredits: 20,
      totalUsage: 9.2,
    });
    const second = buildAlerts({
      state: first.state,
      totalCredits: 20,
      totalUsage: 16.1,
    });
    assert.deepEqual(second.messages, [
      'OpenRouter: el gasto acumulado cruzó $10. Usado $16.10. Restante $3.90.',
      'OpenRouter: el gasto acumulado cruzó $11. Usado $16.10. Restante $3.90.',
      'OpenRouter: el gasto acumulado cruzó $12. Usado $16.10. Restante $3.90.',
      'OpenRouter: el gasto acumulado cruzó $13. Usado $16.10. Restante $3.90.',
      'OpenRouter: el gasto acumulado cruzó $14. Usado $16.10. Restante $3.90.',
      'OpenRouter: el gasto acumulado cruzó $15. Usado $16.10. Restante $3.90.',
      'OpenRouter: el gasto acumulado cruzó $16. Usado $16.10. Restante $3.90.',
      'OpenRouter: quedan menos de $10. Restante $3.90.',
      'OpenRouter: quedan menos de $5. Restante $3.90.',
    ]);
    assert.equal(second.state.notified_below_10, true);
    assert.equal(second.state.notified_below_5, true);
  });

  it('no repite umbrales y los rearma al recargar', () => {
    const low = buildAlerts({
      state: {
        ...emptyState(),
        last_total_usage: 16,
        last_total_credits: 20,
        notified_below_10: true,
        notified_below_5: true,
      },
      totalCredits: 20,
      totalUsage: 16.2,
    });
    assert.deepEqual(low.messages, []);

    const refilled = buildAlerts({
      state: low.state,
      totalCredits: 40,
      totalUsage: 16.2,
    });
    assert.equal(refilled.state.notified_below_10, false);
    assert.equal(refilled.state.notified_below_5, false);

    const lowAgain = buildAlerts({
      state: refilled.state,
      totalCredits: 40,
      totalUsage: 31.5,
    });
    assert.ok(lowAgain.messages.includes('OpenRouter: quedan menos de $10. Restante $8.50.'));
    assert.equal(lowAgain.state.notified_below_10, true);
    assert.equal(lowAgain.state.notified_below_5, false);
  });
});
