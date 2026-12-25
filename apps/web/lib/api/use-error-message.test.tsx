import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { inSchoolOf } from './__tests__/fake-school-routes';
import { ApiError } from './api-error';
import { useErrorMessage } from './use-error-message';

const NO_SUCH_CLASS = new ApiError(404, 'x', 'CLASS_NOT_FOUND', { code: 'CLASS_NOT_FOUND' });

const said = () => renderHook(() => useErrorMessage()).result.current(NO_SUCH_CLASS);

describe('a refusal of the API, on a screen', () => {
  it('speaks of a class in a school', () => {
    inSchoolOf('PRIMARY_SCHOOL');

    expect(said()).toBe("Cette classe n'existe pas ou a été supprimée.");
  });

  it('speaks of a group in a nursery', () => {
    inSchoolOf('KINDERGARTEN');

    expect(said()).toBe("Ce groupe n'existe pas ou a été supprimé.");
  });
});
