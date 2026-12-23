import { Button } from '@/components/ui/button';
import type { NewAccount } from '@/lib/api/imports';
import { downloadCsv, toCsv } from '@/lib/ui/export-csv';

const TITLE = 'Mots de passe provisoires';
const HEAD = 'px-3 py-2 text-start text-xs font-semibold text-muted-foreground';

const save = (accounts: NewAccount[], listId: string) =>
  downloadCsv(
    `comptes-${listId}.csv`,
    toCsv(accounts, [
      { header: 'Prénom', value: ({ firstName }) => firstName },
      { header: 'Nom', value: ({ lastName }) => lastName },
      { header: 'Email', value: ({ email }) => email },
      { header: 'Mot de passe provisoire', value: ({ tempPassword }) => tempPassword },
    ]),
  );

/** The server gives these passwords once: leaving the page loses them. */
export function NewAccounts({ accounts, listId }: { accounts: NewAccount[]; listId: string }) {
  return (
    <section className="space-y-4 rounded-lg border bg-card p-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{TITLE}</h2>
        <p className="text-sm text-muted-foreground">
          Ils ne seront plus affichés. Chaque personne reçoit aussi un e-mail pour choisir le sien :
          gardez cette liste pour celles qui ne le trouvent pas.
        </p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={() => save(accounts, listId)}>
        Télécharger ces mots de passe
      </Button>
      <div className="max-h-96 overflow-auto rounded border" tabIndex={0} role="group">
        <table className="min-w-full text-sm" aria-label={TITLE}>
          <thead className="sticky top-0 bg-muted">
            <tr>
              {['Nom', 'Email', 'Mot de passe'].map((title) => (
                <th key={title} scope="col" className={HEAD}>
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {accounts.map(({ email, firstName, lastName, tempPassword }) => (
              <tr key={email}>
                <td className="px-3 py-2 font-medium">
                  {firstName} {lastName}
                </td>
                <td className="px-3 py-2">{email}</td>
                <td className="px-3 py-2">
                  <code className="select-all">{tempPassword}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
