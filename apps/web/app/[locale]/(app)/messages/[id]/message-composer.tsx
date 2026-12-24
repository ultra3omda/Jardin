'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { TEXTAREA_CLASS } from '@/components/ui/field-styles';
import { sendMessage, type Message } from '@/lib/api/messaging';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { cn } from '@/lib/utils';

/** The API refuses longer ones. */
const LONGEST_MESSAGE = 2000;

interface Props {
  conversationId: string;
  onSent: (message: Message) => Promise<void>;
}

/** Writes in a conversation. The text is only erased once the school has it. */
export function MessageComposer({ conversationId, onSent }: Props): JSX.Element {
  const t = useTranslations('conversations');
  const tCommon = useTranslations('common');
  const accessToken = useAuthStore((s) => s.accessToken);
  const errorText = useErrorMessage();
  const [text, setText] = useState('');
  const body = text.trim();
  const send = useMutation({
    mutationFn: (message: string) =>
      sendMessage(requireToken(accessToken), conversationId, message),
    onSuccess: onSent,
  });

  function submit(): void {
    if (!body || send.isPending) return;
    send.mutate(body, {
      // What was typed while the message was leaving is kept.
      onSuccess: () => setText((current) => (current.trim() === body ? '' : current)),
    });
  }

  return (
    <>
      {send.error && (
        <p
          role="alert"
          className="border-t border-destructive/30 bg-destructive/10 px-4 py-2 text-sm text-destructive"
        >
          {t('notSent')} {errorText(send.error)}
        </p>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="flex items-end gap-2 border-t bg-background px-4 py-3"
      >
        <textarea
          aria-label={t('yourMessage')}
          dir="auto"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={2}
          maxLength={LONGEST_MESSAGE}
          placeholder={t('yourMessage')}
          className={cn(TEXTAREA_CLASS, 'flex-1 resize-none')}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.shiftKey) return;
            event.preventDefault();
            submit();
          }}
        />
        <Button type="submit" disabled={!body || send.isPending}>
          {send.isPending ? tCommon('sending') : t('send')}
        </Button>
      </form>
    </>
  );
}
