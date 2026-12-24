import { Loader2 } from 'lucide-react';

import { Button, type ButtonProps } from '@/components/ui/button';

interface SubmitButtonProps extends ButtonProps {
  /** The answer of the server is on its way: pressing again would send the form twice. */
  isSending: boolean;
}

export function SubmitButton({ isSending, children, ...button }: SubmitButtonProps) {
  return (
    <Button type="submit" className="w-full" disabled={isSending} {...button}>
      {isSending && <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </Button>
  );
}
