import { foldName } from '../../classes/class-lookup';
import { CURRENT_STUDENT } from '../../students/student-roster';
import type { ImportContext } from '../import-types';

export type NamedPupil = { id: string } | { error: string };

/**
 * Finds a pupil of today by « Prénom Nom ». Where the first name ends is
 * unknown (« Mohamed Ali Ben Salah »), so the whole names are compared, whatever
 * the case, the accents and the spaces. Exactly one must match.
 */
export async function pupilsByName({
  db,
  tenantId,
}: ImportContext): Promise<(typed: string) => NamedPupil> {
  const pupils = await db.student.findMany({
    where: { tenantId, ...CURRENT_STUDENT },
    select: { id: true, firstName: true, lastName: true },
  });
  const idsOf = new Map<string, string[]>();
  for (const { id, firstName, lastName } of pupils) {
    const name = foldName(`${firstName} ${lastName}`);
    idsOf.set(name, [...(idsOf.get(name) ?? []), id]);
  }
  return (typed) => {
    const [id, ...namesakes] = idsOf.get(foldName(typed)) ?? [];
    if (!id) {
      return { error: `Élève : « ${typed} » n'est pas inscrit. Écrivez le prénom, puis le nom.` };
    }
    if (namesakes.length > 0) {
      return {
        error: `Élève : plusieurs élèves s'appellent « ${typed} ». Retirez ces lignes et saisissez-les à la main.`,
      };
    }
    return { id };
  };
}
