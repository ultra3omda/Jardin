import { ClassesList } from './classes-list';

/** V4 — `/classes` list. */
export const dynamic = 'force-dynamic';

export default function ClassesPage() {
  // The heading and its description come from `ClassesList`: a page has one <h1>.
  return <ClassesList />;
}
