import { createContext, useContext } from 'react';

/** The few words that the components say by themselves, whatever the screen. */
export interface UiTexts {
  cancel: string;
  close: string;
  confirm: string;
  retry: string;
  choose: string;
  search: string;
  searchInList: string;
  noResult: string;
  somethingWentWrong: string;
  /** Title of the column of hours in a timetable. */
  hour: string;
  /** From Monday to Sunday, as short as the head of a column. */
  shortDays: readonly string[];
}

const IN_FRENCH: UiTexts = {
  cancel: 'Annuler',
  close: 'Fermer',
  confirm: 'Confirmer',
  retry: 'Réessayer',
  choose: 'Sélectionner…',
  search: 'Rechercher…',
  searchInList: 'Rechercher dans la liste',
  noResult: 'Aucun résultat.',
  somethingWentWrong: 'Une erreur est survenue.',
  hour: 'Heure',
  shortDays: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'],
};

const UiTextsContext = createContext<UiTexts>(IN_FRENCH);

/** The app gives these words in the language of the person; without it they are in French. */
export const UiTextsProvider = UiTextsContext.Provider;

export function useUiTexts(): UiTexts {
  return useContext(UiTextsContext);
}
