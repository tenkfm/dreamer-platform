import { numberCitations } from './citations';

describe('numberCitations', () => {
  it('numbers card ids in order of first use and drops ids that were not found', () => {
    const result = numberCitations(
      [
        'Grief shows in dreams [W1-1]. Recurring dreams too [W2-1, W1-1].',
        'Also [W9-9] here [W2-1].',
      ],
      new Set(['W1-1', 'W2-1']),
    );
    expect(result.texts).toEqual([
      'Grief shows in dreams [1]. Recurring dreams too [2, 1].',
      'Also here [2].',
    ]);
    expect(result.cited).toEqual(['W1-1', 'W2-1']);
    expect(result.unknown).toEqual(['W9-9']);
  });
});
