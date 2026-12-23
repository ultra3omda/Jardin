import type { ReactNode } from 'react';

import type { StudentFile } from '@/lib/api/students';
import { useSchoolTerms } from '@/lib/school/use-school-terms';
import { countryName, languageName } from '@/lib/ui/code-names';
import { formatDay } from '@/lib/ui/format-day';

/** One line of the file. Nothing at all when the reader may not know that there is one. */
function Field({ label, value }: { label: string; value: ReactNode }) {
  if (value === undefined) return null;
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap text-sm">
        {value === null || value === '' ? <span className="text-muted-foreground">—</span> : value}
      </dd>
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-6">
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</dl>
    </section>
  );
}

/** The file of a pupil, as much of it as the reader is given. */
export function StudentFilePanels({ student }: { student: StudentFile }) {
  const terms = useSchoolTerms();
  return (
    <div className="space-y-6">
      <Card title="Identité">
        <Field label="Date de naissance" value={formatDay(student.dateOfBirth)} />
        <Field label="Sexe" value={student.sex === 'M' ? 'Masculin' : 'Féminin'} />
        <Field
          label="Nationalité"
          value={student.nationality && countryName(student.nationality)}
        />
        <Field
          label="Langue maternelle"
          value={student.motherTongue && languageName(student.motherTongue)}
        />
      </Card>
      <Card title="Scolarité">
        <Field label={terms.class} value={student.classroom} />
        <Field label="Date d’inscription" value={formatDay(student.enrollmentDate)} />
        <Field label="Scolarité antérieure" value={student.previousSchooling} />
      </Card>
      <Card title="Famille et contact">
        <Field label="E-mail de contact" value={student.parentEmail} />
        <Field label="Frères et sœurs" value={student.siblingsCount} />
        <Field label="Adresse" value={student.addressLine} />
        <Field label="Ville" value={student.city} />
        <Field label="Code postal" value={student.postalCode} />
        <Field label="Pays" value={student.country && countryName(student.country)} />
      </Card>
      {student.medicalNotes && (
        <section className="rounded-lg border-2 border-ambre-300 bg-accent p-6 text-accent-foreground">
          <h2 className="mb-2 text-lg font-semibold">Notes médicales</h2>
          <p className="whitespace-pre-wrap text-sm">{student.medicalNotes}</p>
        </section>
      )}
    </div>
  );
}
