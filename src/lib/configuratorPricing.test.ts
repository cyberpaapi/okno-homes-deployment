import { describe, expect, it } from 'vitest';
import { catalogueBase, estimate, finishPrice, materialIds, materialsError, materialsKey, withIllustrativePrices } from './configuratorPricing';

describe('house material schedules', () => {
  it('preserves legacy approved finishes and supports explicit empty or limited assignments', () => {
    expect(materialIds({}, 'external-wall')).toContain('golden-oak');
    expect(materialIds({ [materialsKey('external-wall')]: '[]' }, 'external-wall')).toEqual([]);
    expect(materialIds({ [materialsKey('external-wall')]: '["golden-oak"]' }, 'external-wall')).toEqual(['golden-oak']);
    expect(materialIds({ [materialsKey('external-wall')]: 'invalid' }, 'external-wall')).toEqual([]);
    for (const value of ['["unknown"]', '["golden-oak","golden-oak"]', '{}', '[3]', 'invalid']) {
      expect(materialsError({ [materialsKey('external-wall')]: value })).not.toBeNull();
    }
    expect(materialsError({ [materialsKey('external-wall')]: '["golden-oak"]' })).toBeNull();
  });
  it('replaces the current component price, keeps surfaces independent and respects unavailable surfaces', () => {
    const schedule = { base: 1850000, rates: { 'external-wall.golden-oak': '12000', 'external-wall.titanium-veil': '3000', 'flooring.tuscan-elegance': '1000' } };
    const counts = { 'external-wall': 1, flooring: 1 };
    expect(estimate(schedule, { 'external-wall': 'golden-oak', flooring: 'tuscan-elegance' }, counts).total).toBe(1863000);
    expect(estimate(schedule, { 'external-wall': 'titanium-veil', flooring: 'tuscan-elegance' }, counts).total).toBe(1854000);
    expect(estimate(schedule, { 'external-wall': 'golden-oak' }, {}).total).toBe(1850000);
    expect(estimate({ ...schedule, rates: {} }, { 'external-wall': 'golden-oak' }, counts).total).toBeNull();
    expect(finishPrice({ ...schedule.rates, [materialsKey('external-wall')]: '[]' }, 'external-wall', 'golden-oak')).toBeNull();
    expect(estimate({ base: null, rates: {} }, {}, counts).total).toBeNull();
  });
  it('uses the selected plan starting amount when no house base override exists', () => {
    const plans = [{ id: 'a', fields: { modelId: 'retreat', price: '₹18.5 lakh' } }];
    expect(catalogueBase('retreat', plans)).toBe(1850000);
    expect(catalogueBase('retreat', [{ ...plans[0], fields: { ...plans[0].fields, price: 'Price on request' } }])).toBeNull();
  });
});


describe('owner-requested illustrative prices', () => {
  it('prices every available finish and preserves explicit amounts and assignments', () => {
    const rates = { 'external-wall.golden-oak': '0', 'external-wall.titanium-veil': '12345', 'flooring.tuscan-elegance': '', 'materials.internal-wall': '[]' };
    const schedule = withIllustrativePrices({ base: 1850000, rates });
    expect(schedule.illustrative).toBe(true);
    expect(schedule.base).toBe(1850000);
    expect(finishPrice(schedule.rates, 'external-wall', 'golden-oak')).toBe(0);
    expect(finishPrice(schedule.rates, 'external-wall', 'titanium-veil')).toBe(12345);
    expect(finishPrice(schedule.rates, 'flooring', 'tuscan-elegance')).toBeNull();
    expect(materialIds(schedule.rates, 'internal-wall')).toEqual([]);
    expect(rates).not.toHaveProperty('external-roof.obsidian-shield');
    for (const surface of ['external-roof', 'external-wall', 'flooring', 'internal-ceiling'] as const) {
      for (const id of materialIds({}, surface)) {
        if (Object.hasOwn(rates, surface + '.' + id)) continue;
        expect(finishPrice(schedule.rates, surface, id)).toBeGreaterThan(0);
      }
    }
  });
  it('adds independent components, replaces without double counting and exports matching sample totals', () => {
    const schedule = withIllustrativePrices({ base: 1850000, rates: {} });
    const counts = { 'external-wall': 1, 'external-roof': 1, flooring: 1, 'internal-ceiling': 1, 'internal-wall': 1 };
    const chosen = { 'external-wall': 'golden-oak', 'external-roof': 'castile-crest', flooring: 'tuscan-elegance', 'internal-ceiling': 'obsidian-shield', 'internal-wall': 'alpine-white' };
    const quote = estimate(schedule, chosen, counts);
    expect(quote.total).toBe(quote.base! + quote.lines.reduce((total, line) => total + line.amount!, 0));
    expect(estimate(schedule, chosen, counts).total).toBe(quote.total);
    const replacement = estimate(schedule, { ...chosen, 'external-wall': 'titanium-veil' }, counts);
    expect(replacement.total).toBe(quote.total! - finishPrice(schedule.rates, 'external-wall', 'golden-oak')! + finishPrice(schedule.rates, 'external-wall', 'titanium-veil')!);
    expect(quote.illustrative).toBe(true);
    expect(estimate(schedule, chosen, {}).total).toBe(1850000);
    expect(withIllustrativePrices({ base: null, rates: {} }).base).toBe(2500000);
  });
});
