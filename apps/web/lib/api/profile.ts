'use client';

import { useMutation } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';

import { usePathname, useRouter } from '@/i18n/routing';
import { requireToken } from '@/lib/auth/require-token';
import type { Locale } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { saveFile } from '@/lib/ui/save-file';

import { ApiError } from './api-error';
import { exportOwnData, updateProfile } from './client';
import { apiFailure } from './error-message';
import { useSchoolClock } from './school-clock';

const TOO_MANY_REQUESTS = 429;

export interface ProfileChanges {
  firstName?: string;
  lastName?: string;
  locale?: Locale;
}

/**
 * Saves what somebody changes in their own profile. Another language applies at once: the page
 * they are on opens again in it, and the browser remembers it.
 */
export function useSaveProfile() {
  const token = useAuthStore((s) => s.accessToken);
  const router = useRouter();
  const pathname = usePathname();
  const pageLanguage = useLocale();

  return useMutation({
    mutationFn: (changes: ProfileChanges) => updateProfile(requireToken(token), changes),
    onSuccess: ({ user }) => {
      // They may have signed out while it was being saved.
      if (useAuthStore.getState().user?.id !== user.id) return;
      useAuthStore.setState({ user });
      if (user.locale === pageLanguage) return;
      router.replace(`${pathname}${window.location.search}`, { locale: user.locale });
    },
  });
}

/** Three times an hour at most, when the other limits of the API ask to wait a minute. */
function askToWaitAnHour(error: unknown): never {
  if (!(error instanceof ApiError) || error.status !== TOO_MANY_REQUESTS) throw error;
  throw apiFailure(TOO_MANY_REQUESTS, 'OWN_DATA_TAKEN_TOO_OFTEN', error.body);
}

/**
 * Everything Klasso keeps about the person, saved as a file. Answers the name of the file. The
 * server keeps no copy of it.
 */
export function useExportOwnData() {
  const t = useTranslations('profile.data');
  const token = useAuthStore((s) => s.accessToken);
  const { today } = useSchoolClock();

  return useMutation({
    mutationFn: async () => {
      const data = await exportOwnData(requireToken(token)).catch(askToWaitAnHour);
      const name = `${t('file', { day: today() })}.json`;
      saveFile(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), name);
      return name;
    },
  });
}
