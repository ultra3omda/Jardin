import type { PupilCard } from '@/lib/api/bulletins';
import { pupilName } from '@/lib/grades/pupil-name';
import { averageText } from '@/lib/grades/score-input';

/** What is asked before a report card is issued: from then on, a family reads it. */
export interface IssueQuestion {
  title: string;
  description: string;
  confirmLabel: string;
  /** The pupils it is about; every missing card of the class without it. */
  studentIds?: string[];
}

export function issueMissing(count: number): IssueQuestion {
  if (count === 1) {
    return {
      title: 'Générer le bulletin qui manque ?',
      description: 'Il sera visible par sa famille. Les bulletins déjà générés ne changent pas.',
      confirmLabel: 'Générer',
    };
  }
  return {
    title: `Générer les ${count} bulletins qui manquent ?`,
    description: 'Chacun sera visible par sa famille. Les bulletins déjà générés ne changent pas.',
    confirmLabel: 'Générer',
  };
}

export function issueOne(card: PupilCard): IssueQuestion {
  const { studentId, generatedAt, issuedAverage, average } = card;
  if (!generatedAt) {
    return {
      title: `Générer le bulletin de ${pupilName(card)} ?`,
      description: 'Il sera visible par sa famille.',
      confirmLabel: 'Générer',
      studentIds: [studentId],
    };
  }
  return {
    title: `Remplacer le bulletin de ${pupilName(card)} ?`,
    description: `Moyenne actuelle du bulletin : ${averageText(issuedAverage)}. Avec les notes d'aujourd'hui : ${averageText(average)}. Sa famille verra le nouveau à la place.`,
    confirmLabel: 'Remplacer le bulletin',
    studentIds: [studentId],
  };
}

/** Said once it is done. */
export function issuedText(count: number): string {
  if (count === 0) return 'Rien à générer : les bulletins étaient à jour.';
  return count === 1 ? 'Bulletin généré.' : `${count} bulletins générés.`;
}
