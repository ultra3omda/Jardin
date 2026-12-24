import { useQuery } from '@tanstack/react-query';

import type { StudentDirectoryEntry } from './student-directory';
import { listStudents, type StudentSummary } from './students';

/** The largest page the API gives. */
const PAGE_SIZE = 100;

/**
 * The pupils the direction has archived. They are few: all of them are loaded, page after
 * page, then searched on the phone like the current ones. The API refuses other roles.
 */
export function useArchivedStudents({ enabled }: { enabled: boolean }) {
  return useQuery({
    queryKey: ['students', 'archived'],
    queryFn: loadArchive,
    enabled,
  });
}

async function loadArchive(): Promise<StudentDirectoryEntry[]> {
  let found: StudentSummary[] = [];
  for (let page = 1; ; page += 1) {
    const { items, total } = await listStudents({ status: 'ARCHIVED', page, pageSize: PAGE_SIZE });
    found = [...found, ...items];
    if (items.length === 0 || found.length >= total) return found.map(toEntry);
  }
}

function toEntry({
  id,
  firstName,
  lastName,
  classId,
  photoUrl,
  ...student
}: StudentSummary): StudentDirectoryEntry {
  return { id, firstName, lastName, classId, className: student.class?.name ?? null, photoUrl };
}
