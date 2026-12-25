import { create } from 'zustand';

/** Still to be saved by the person, or already on its way to the server. */
export type Unsaved = 'typed' | 'saving';

interface UnsavedWork {
  /** What the forms and the sheets on screen hold that is not saved, each under its own id. */
  holders: ReadonlyMap<string, Unsaved>;
  /** Where the person asked to go, while something there is to lose. */
  asked: (() => void) | null;
}

export const NOTHING_UNSAVED: UnsavedWork = { holders: new Map(), asked: null };

export const useUnsavedWork = create<UnsavedWork>(() => NOTHING_UNSAVED);

/** Tells what a form holds; `null` once it is saved, or gone. */
export function holdUnsaved(id: string, unsaved: Unsaved | null): void {
  useUnsavedWork.setState(({ holders }) => {
    const others = [...holders].filter(([holder]) => holder !== id);
    return { holders: new Map(unsaved ? [...others, [id, unsaved]] : others) };
  });
}

/**
 * Leads elsewhere, after a question when something on the page is not saved. For what moves
 * without a link: `LeaveQuestion` watches the links and the back button by itself.
 */
export function leaveOnceAgreed(go: () => void): void {
  if (useUnsavedWork.getState().holders.size === 0) go();
  else useUnsavedWork.setState({ asked: go });
}
