import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PeriodFilter } from '../period-filter';

function show(from = '', to = '') {
  const onFrom = vi.fn();
  const onTo = vi.fn();
  render(
    <PeriodFilter
      label="Échéance"
      from={{ label: 'Échéance à partir du', value: from, onChange: onFrom }}
      to={{ label: "Échéance jusqu'au", value: to, onChange: onTo }}
    />,
  );
  return { onFrom, onTo };
}

describe('The period a list is narrowed to', () => {
  it('is one field that holds both days, each with its own name', () => {
    show('2026-10-01', '2026-10-31');

    const field = screen.getByRole('group', { name: 'Échéance' });
    expect(within(field).getByLabelText('Échéance à partir du')).toHaveValue('2026-10-01');
    expect(within(field).getByLabelText("Échéance jusqu'au")).toHaveValue('2026-10-31');
  });

  it('gives each day to its own side, and leaves the other as it is', () => {
    const { onFrom, onTo } = show();

    fireEvent.change(screen.getByLabelText('Échéance à partir du'), {
      target: { value: '2026-10-01' },
    });

    expect(onFrom).toHaveBeenCalledWith('2026-10-01');
    expect(onTo).not.toHaveBeenCalled();
  });

  it('says that a day no longer limits the list when it is emptied', () => {
    const { onTo } = show('', '2026-10-31');

    fireEvent.change(screen.getByLabelText("Échéance jusqu'au"), { target: { value: '' } });

    expect(onTo).toHaveBeenCalledWith('');
  });
});
