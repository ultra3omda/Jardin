import { create } from 'zustand';

interface OpenDialogsStore {
  /** The dialogs over the page, from the first opened to the one in front. */
  dialogs: HTMLDialogElement[];
}

export const useOpenDialogs = create<OpenDialogsStore>(() => ({ dialogs: [] }));

/** To call once a dialog is shown; returns what to call when it closes. */
export function registerDialog(dialog: HTMLDialogElement): () => void {
  useOpenDialogs.setState(({ dialogs }) => ({ dialogs: [...dialogs, dialog] }));
  return () =>
    useOpenDialogs.setState(({ dialogs }) => ({
      dialogs: dialogs.filter((open) => open !== dialog),
    }));
}
