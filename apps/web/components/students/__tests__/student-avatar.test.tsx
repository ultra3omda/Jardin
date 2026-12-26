import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StudentAvatar } from '../student-avatar';

const pupil = (firstName: string, lastName: string, photoUrl: string | null = null) => ({
  firstName,
  lastName,
  photoUrl,
});

describe('The picture of a pupil', () => {
  it('writes the initials on the pale tint of the action colour, the same for everybody', () => {
    const { container } = render(
      <>
        <StudentAvatar student={pupil('Lina', 'Ben Ali')} />
        <StudentAvatar student={pupil('élyes', 'zouari')} />
      </>,
    );

    const [lina, elyes] = Array.from(container.querySelectorAll('span'));
    expect(lina).toHaveTextContent('LB');
    expect(elyes).toHaveTextContent('ÉZ');
    for (const initials of [lina, elyes]) {
      expect(initials).toHaveClass('bg-primary/10', 'text-primary');
      // No colour drawn from the pupil: the tint is the one of the school.
      expect(initials?.style.backgroundColor).toBe('');
      expect(initials).toHaveAttribute('aria-hidden', 'true');
    }
  });

  it('writes one letter for a name in Arabic, and two for a name in Latin letters', () => {
    const { container } = render(
      <>
        <StudentAvatar student={pupil('سلمى', 'بن علي')} />
        <StudentAvatar student={pupil('Lina', 'Ben Ali')} />
      </>,
    );

    const [salma, lina] = Array.from(container.querySelectorAll('span'));
    expect(salma).toHaveTextContent(/^س$/);
    expect(lina).toHaveTextContent(/^LB$/);
  });

  it('shows the photo when there is one, at the size asked, without a name of its own', () => {
    const { container } = render(
      <StudentAvatar
        student={pupil('Lina', 'Ben Ali', 'https://photos.test/lina.jpg')}
        size={64}
      />,
    );

    const photo = container.querySelector('img');
    expect(photo).toHaveAttribute('src', 'https://photos.test/lina.jpg');
    expect(photo).toHaveAttribute('width', '64');
    expect(photo).toHaveAttribute('alt', '');
  });
});
