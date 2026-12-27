import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { InvoiceStatusBadge } from '../invoice-status-badge';

describe('InvoiceStatusBadge', () => {
  it('says where an invoice stands', () => {
    render(<InvoiceStatusBadge status="PAID" isOverdue={false} />);
    // The meaning of the shared table of statuses, in place of a green written here.
    expect(screen.getByText('Payée')).toHaveAttribute('data-status', 'positive');
  });

  it('says that nothing came for a late one', () => {
    const { container } = render(<InvoiceStatusBadge status="PENDING" isOverdue />);
    expect(container).toHaveTextContent(/^En retard$/);
  });

  it('does not hide that a part of a late one is paid', () => {
    render(<InvoiceStatusBadge status="PARTIAL" isOverdue />);
    expect(screen.getByText('Payée en partie')).toBeInTheDocument();
    expect(screen.getByText('En retard')).toBeInTheDocument();
  });
});
