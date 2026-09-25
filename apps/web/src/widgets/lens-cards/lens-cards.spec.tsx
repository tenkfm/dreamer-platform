import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HOUSE_INTERPRETATION } from '@/data/mock/seed';
import { OtherPerspectives } from './index';

describe('OtherPerspectives', () => {
  it('expands a lens card and promotes it to the main lens', async () => {
    const user = userEvent.setup();
    const onPromote = vi.fn();
    render(
      <OtherPerspectives
        lenses={['SPIRITUAL', 'DREAM_BOOK']}
        interpretation={HOUSE_INTERPRETATION}
        onPromote={onPromote}
      />,
    );

    const spiritual = screen.getByRole('button', { name: 'Spiritual' });
    expect(spiritual).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByRole('button', { name: 'Make this my main lens' }),
    ).not.toBeInTheDocument();

    await user.click(spiritual);
    expect(spiritual).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByRole('button', { name: 'Make this my main lens' }));

    expect(onPromote).toHaveBeenCalledWith('SPIRITUAL');
    // Promoting collapses the cards again.
    expect(spiritual).toHaveAttribute('aria-expanded', 'false');
  });

  it('says how many lenses there are', () => {
    render(
      <OtherPerspectives
        lenses={['PSYCHOLOGY', 'DREAM_BOOK']}
        interpretation={HOUSE_INTERPRETATION}
        onPromote={vi.fn()}
      />,
    );
    expect(screen.getByText('2 more lenses')).toBeInTheDocument();
  });
});
