import { ClassesList } from './classes-list';

/** V4 — `/classes` list. */
export const dynamic = 'force-dynamic';

export default function ClassesPage() {
  // The heading and its description come from `ClassesList`: a page has one <h1>.
  return (
    <div className="container mx-auto max-w-5xl px-4 py-8">
      <ClassesList />
    </div>
  );
}
