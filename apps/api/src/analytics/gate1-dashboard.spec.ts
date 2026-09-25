import { TRACKING_PLAN } from '@dreamer/shared';
import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { GATE1_DASHBOARD } from './gate1-dashboard';

describe('Gate 1 dashboard', () => {
  it('reads only properties the tracking plan gives those events', () => {
    for (const insight of GATE1_DASHBOARD.insights)
      for (const use of insight.uses) {
        expect(TRACKING_PLAN[use.event], `${insight.name}: ${use.event}`).toBeDefined();
        if (use.property) {
          const schema = TRACKING_PLAN[use.event].properties as z.ZodObject;
          expect(
            Object.keys(schema.shape),
            `${insight.name}: ${use.event}.${use.property}`,
          ).toContain(use.property);
        }
      }
  });

  it('answers the Gate 1 questions', () => {
    expect(GATE1_DASHBOARD.insights.map((i) => i.name)).toEqual(
      expect.arrayContaining([
        'Funnel by campaign',
        'Trial to paid',
        'D1 / D7: telling dreams again',
        'CAC per payer',
        'AI cost per paying user',
      ]),
    );
  });
});
