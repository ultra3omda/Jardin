import { Button, type ButtonProps } from '@/components/ui/button';
import { useIsReady } from '@/lib/ui/use-is-ready';

interface SubmitButtonProps extends ButtonProps {
  /** The answer of the server is on its way: pressing again would send the form twice. */
  isSending: boolean;
}

/** The one filled button of a step. It keeps its name and its width while the form is sent. */
export function SubmitButton({ isSending, children, ...button }: SubmitButtonProps) {
  const isReady = useIsReady();

  return (
    <Button type="submit" className="w-full" disabled={!isReady} loading={isSending} {...button}>
      {children}
    </Button>
  );
}
