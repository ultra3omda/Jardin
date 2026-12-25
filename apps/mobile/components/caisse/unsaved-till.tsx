import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useState,
  type ReactNode,
} from 'react';

import { LeaveQuestion } from '@/components/ui/leave-question';
import { mayBeRecorded } from '@/lib/api/money-write';

type Unsaved = 'typed' | 'saving';
type Hold = (form: string, what: Unsaved | null) => void;

const Holding = createContext<Hold>(() => undefined);

/** The page of the cash desk has several forms: whichever holds something, it asks only once. */
export function UnsavedTill({ children }: { children: ReactNode }) {
  const [held, setHeld] = useState<Readonly<Record<string, Unsaved>>>({});
  const hold = useCallback<Hold>((form, what) => {
    setHeld(({ [form]: _before, ...others }) => (what ? { ...others, [form]: what } : others));
  }, []);
  const forms = Object.values(held);

  return (
    <Holding.Provider value={hold}>
      {children}
      <LeaveQuestion
        isUnsaved={forms.length > 0}
        isSaving={forms.includes('saving') && !forms.includes('typed')}
      />
    </Holding.Provider>
  );
}

interface Write {
  isPending: boolean;
  error: Error | null;
}

/**
 * To call in a form of the cash desk. When nobody knows whether something was recorded, the page
 * does not say that it would be lost.
 */
export function useUnsavedInTill(isTyped: boolean, { isPending, error }: Write): void {
  const form = useId();
  const hold = useContext(Holding);
  const isUnsaved = isTyped && !(error && mayBeRecorded(error));
  useEffect(() => {
    if (!isUnsaved) return undefined;
    hold(form, isPending ? 'saving' : 'typed');
    return () => hold(form, null);
  }, [form, hold, isUnsaved, isPending]);
}
