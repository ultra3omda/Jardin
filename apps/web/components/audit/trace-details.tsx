import { describeTrace, type Trace, type Words } from './describe-trace';

const HEAD = 'px-3 py-2 text-start font-medium text-muted-foreground';
const CELL = 'break-words px-3 py-2 align-top';

interface TraceDetailsProps {
  trace: Trace;
  words: Words;
  /** Where it was done from, when whoever reads may know. */
  ip: string | null;
}

/** Everything that an action left behind: what changed, then the rest. */
export function TraceDetails({ trace, words, ip }: TraceDetailsProps) {
  const { t } = words;
  const { changes, lines } = describeTrace(trace, words);
  const all = ip ? [...lines, { key: 'ip', label: t('ip'), texts: [ip] }] : lines;
  if (changes.length + all.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('noDetail')}</p>;
  }
  return (
    <div className="space-y-4 text-sm">
      {changes.length > 0 && (
        <table aria-label={t('whatChanged')} className="w-full max-w-2xl rounded-md border bg-card">
          <thead>
            <tr className="border-b">
              {[t('field'), t('before'), t('after')].map((column) => (
                <th key={column} scope="col" className={HEAD}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {changes.map(({ key, label, before, after, isKept }) => (
              <tr key={key} className="border-b last:border-0">
                <th scope="row" className={`${CELL} text-start font-medium`}>
                  {label}
                </th>
                {isKept ? (
                  <>
                    <td className={CELL}>{before}</td>
                    <td className={CELL}>{after}</td>
                  </>
                ) : (
                  <td colSpan={2} className={`${CELL} text-muted-foreground`}>
                    {t('notKept')}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {all.length > 0 && (
        <dl className="grid max-w-2xl gap-x-6 gap-y-2 sm:grid-cols-[max-content_1fr]">
          {all.map(({ key, label, texts }) => (
            <div key={key} className="sm:contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 break-words">
                {texts.length === 1 ? texts[0] : <TextList texts={texts} />}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function TextList({ texts }: { texts: string[] }) {
  return (
    <ul className="space-y-1">
      {texts.map((text, index) => (
        <li key={index}>{text}</li>
      ))}
    </ul>
  );
}
