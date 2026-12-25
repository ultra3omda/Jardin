import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import {
  OBSERVATIONS_KEY,
  createObservation,
  type NewObservation,
  type ObservationCategory,
} from '@/lib/api/observations';
import { useSendOnce } from '@/lib/api/use-send-once';
import i18n from '@/lib/i18n';

type ObservationWords = Omit<NewObservation, 'observedAt'>;

export type ObservationErrors = Partial<Record<'studentId' | 'title' | 'content', string>>;

const NOTHING_SAID: ObservationWords = {
  studentId: '',
  category: 'LANGAGE',
  title: '',
  content: '',
  visibleToParent: true,
};

function findErrors({ studentId, title, content }: ObservationWords): ObservationErrors {
  return {
    studentId: studentId ? undefined : i18n.t('fields.needed.student'),
    title: title.trim() ? undefined : i18n.t('fields.needed.title'),
    content: content.trim() ? undefined : i18n.t('fields.needed.text'),
  };
}

/** What is being written about a pupil, at the moment it is sent. */
export function useObservationForm() {
  const queryClient = useQueryClient();
  const [words, setWords] = useState(NOTHING_SAID);
  const [errors, setErrors] = useState<ObservationErrors>({});
  /**
   * When these very words were first sent. A request that failed may have been
   * stored all the same: sent again with its moment, it is recognised.
   */
  const [sentAt, setSentAt] = useState<string | null>(null);

  const saving = useMutation({
    mutationFn: createObservation,
    onSuccess: () => {
      setWords(NOTHING_SAID);
      setSentAt(null);
      return queryClient.invalidateQueries({ queryKey: OBSERVATIONS_KEY });
    },
  });
  const send = useSendOnce(saving.mutateAsync);

  function change(said: Partial<ObservationWords>) {
    setWords((known) => ({ ...known, ...said }));
    setSentAt(null);
    if (saving.isSuccess) saving.reset();
  }

  return {
    words,
    errors,
    changeText: (field: 'studentId' | 'title' | 'content') => (text: string) =>
      change({ [field]: text }),
    changeCategory: (category: string) => change({ category: category as ObservationCategory }),
    changeVisibility: (visibleToParent: boolean) => change({ visibleToParent }),
    save: () => {
      const found = findErrors(words);
      setErrors(found);
      if (Object.values(found).some(Boolean)) return;
      const observedAt = sentAt ?? new Date().toISOString();
      setSentAt((known) => known ?? observedAt);
      send({
        ...words,
        title: words.title.trim(),
        content: words.content.trim(),
        observedAt,
      });
    },
    isUnsaved: [words.studentId, words.title, words.content].some((said) => said.trim() !== ''),
    isSaving: saving.isPending,
    isSaved: saving.isSuccess,
    saveError: saving.error,
  };
}
