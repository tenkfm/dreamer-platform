import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BottomSheet } from './Sheet';
import { Chip } from './Chip';
import { RadioCards } from './RadioCards';
import { Segmented } from './Segmented';
import { Toggle } from './Toggle';

const LENSES = [
  { value: 'p', title: 'Psychology' },
  { value: 's', title: 'Spiritual' },
  { value: 'd', title: 'Dream book' },
] as const;

function Lenses() {
  const [value, setValue] = useState<'p' | 's' | 'd'>('p');
  return <RadioCards label="Lens" options={LENSES} value={value} onChange={setValue} />;
}

describe('RadioCards', () => {
  it('is a radio group with only the checked card in the tab order', () => {
    render(<Lenses />);
    expect(screen.getByRole('radiogroup', { name: 'Lens' })).toBeInTheDocument();
    const radios = screen.getAllByRole('radio');
    expect(radios.map((r) => r.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
    expect(radios[0]).toHaveAttribute('aria-checked', 'true');
  });

  it('moves selection and focus with the arrow keys, wrapping around', async () => {
    const user = userEvent.setup();
    render(<Lenses />);
    await user.tab();
    expect(screen.getByRole('radio', { name: 'Psychology' })).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: 'Spiritual' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'Spiritual' })).toHaveAttribute(
      'aria-checked',
      'true',
    );

    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(screen.getByRole('radio', { name: 'Dream book' })).toHaveAttribute(
      'aria-checked',
      'true',
    );

    await user.keyboard('{Home}');
    expect(screen.getByRole('radio', { name: 'Psychology' })).toHaveFocus();
  });

  it('selects on click', async () => {
    const user = userEvent.setup();
    render(<Lenses />);
    await user.click(screen.getByRole('radio', { name: 'Dream book' }));
    expect(screen.getByRole('radio', { name: 'Dream book' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });
});

describe('Segmented', () => {
  it('works as a radio group with arrow keys', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Segmented
        label="Recurrence"
        options={[
          { value: 'NEVER', label: 'Never' },
          { value: 'SOMETIMES', label: 'Sometimes' },
          { value: 'OFTEN', label: 'Often' },
        ]}
        value="SOMETIMES"
        onChange={onChange}
      />,
    );
    expect(screen.getByRole('radio', { name: 'Sometimes' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith('OFTEN');
  });
});

describe('Toggle', () => {
  it('is a switch that flips on click and Space', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [on, setOn] = useState(false);
      return <Toggle label="Morning reminder" checked={on} onChange={setOn} />;
    }
    render(<Harness />);
    const toggle = screen.getByRole('switch', { name: 'Morning reminder' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    await user.keyboard(' ');
    expect(toggle).toHaveAttribute('aria-checked', 'false');
  });
});

describe('Chip', () => {
  it('reports its pressed state', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const { rerender } = render(
      <Chip label="Calm" on={false} color="var(--emotion-calm)" onToggle={onToggle} />,
    );
    const chip = screen.getByRole('button', { name: 'Calm' });
    expect(chip).toHaveAttribute('aria-pressed', 'false');
    await user.click(chip);
    expect(onToggle).toHaveBeenCalledOnce();
    rerender(<Chip label="Calm" on color="var(--emotion-calm)" onToggle={onToggle} />);
    expect(chip).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('BottomSheet', () => {
  function Harness({ onClose = () => undefined }: { onClose?: () => void }) {
    return (
      <>
        <button type="button">Outside</button>
        <BottomSheet open onClose={onClose} title="Default lens">
          <button type="button">First</button>
          <button type="button">Last</button>
        </BottomSheet>
      </>
    );
  }

  it('is a labelled modal dialog that takes focus', () => {
    render(<Harness />);
    const dialog = screen.getByRole('dialog', { name: 'Default lens' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('button', { name: 'First' })).toHaveFocus();
  });

  it('traps Tab inside the sheet', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Last' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'First' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Last' })).toHaveFocus();
  });

  it('closes on Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledOnce();
  });
});
