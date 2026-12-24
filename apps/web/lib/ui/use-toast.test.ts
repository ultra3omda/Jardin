import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { MAX_TOASTS, useToast, useToastStore } from './use-toast';

const push = useToastStore.getState().push;
const shown = () => useToastStore.getState().toasts;
const messages = () => shown().map((toast) => toast.message);

describe('useToastStore', () => {
  beforeEach(() => useToastStore.getState().clear());

  it('keeps the message and what kind it is', () => {
    push('Classe créée', 'success');
    expect(shown()).toEqual([
      { id: expect.any(String), message: 'Classe créée', variant: 'success', about: '' },
    ]);
  });

  it('dismisses one message and leaves the others', () => {
    push('Première', 'info');
    push('Deuxième', 'info');
    useToastStore.getState().dismiss(shown()[0].id);
    expect(messages()).toEqual(['Deuxième']);
  });

  it('shows a repeated message once, as a new one', () => {
    push('Enregistrement impossible', 'error');
    push('Autre chose', 'info');
    const first = shown()[0].id;
    push('Enregistrement impossible', 'error');
    expect(messages()).toEqual(['Autre chose', 'Enregistrement impossible']);
    expect(shown()[1].id).not.toBe(first);
  });

  it('takes the failure away once the action succeeded', () => {
    push('Enregistrement impossible', 'error');
    push('À savoir', 'info');
    push('Visite enregistrée', 'success');
    expect(messages()).toEqual(['À savoir', 'Visite enregistrée']);
  });

  it('leaves the failure of one thing when another succeeds on the same screen', () => {
    const { result } = renderHook(() => useToast());
    act(() => {
      result.current.error('Repas de Yasmine refusé', 'yasmine');
      result.current.success('Repas réservé', 'sami');
    });
    expect(messages()).toEqual(['Repas de Yasmine refusé', 'Repas réservé']);

    act(() => result.current.success('Repas de Yasmine réservé', 'yasmine'));
    expect(messages()).toEqual(['Repas réservé', 'Repas de Yasmine réservé']);
  });

  it('leaves the failure of another screen', () => {
    const form = renderHook(() => useToast());
    const list = renderHook(() => useToast());
    act(() => {
      form.result.current.error('Fiche non enregistrée');
      list.result.current.success('Message envoyé');
    });
    expect(messages()).toEqual(['Fiche non enregistrée', 'Message envoyé']);
  });

  it('keeps the most recent ones when they pile up', () => {
    const all = Array.from({ length: MAX_TOASTS + 2 }, (_, index) => `Erreur ${index}`);
    all.forEach((message) => push(message, 'error'));
    expect(messages()).toEqual(all.slice(-MAX_TOASTS));
  });
});
