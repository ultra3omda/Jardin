import { holdFrenchSpaces } from '@ecole-saas/shared';

import type { LegalDoc } from '@/lib/legal/content';

/**
 * Renders a {@link LegalDoc} as a readable article. Paragraphs starting with
 * "- " inside a section become list items. The text is French in every version
 * of the site, and marked as such for screen readers and for the layout.
 */
export function LegalDocument({ doc }: { doc: LegalDoc }) {
  const { title, intro, sections } = holdFrenchSpaces(doc);
  const formattedDate = new Date(doc.updatedAt).toLocaleDateString('fr-FR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <article lang="fr" dir="ltr" className="prose-legal mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        {title}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">Dernière mise à jour&nbsp;: {formattedDate}</p>

      <div className="mt-8 space-y-4">
        {intro.map((p, i) => (
          <p key={i} className="leading-relaxed text-foreground">
            {p}
          </p>
        ))}
      </div>

      <div className="mt-10 space-y-10">
        {sections.map((section, si) => (
          <section key={si}>
            <h2 className="text-lg font-semibold text-foreground">{section.heading}</h2>
            <SectionBody body={section.body} />
          </section>
        ))}
      </div>
    </article>
  );
}

function SectionBody({ body }: { body: string[] }) {
  const blocks: Array<{ type: 'p'; text: string } | { type: 'ul'; items: string[] }> = [];
  for (const line of body) {
    if (line.startsWith('- ')) {
      const last = blocks[blocks.length - 1];
      if (last && last.type === 'ul') last.items.push(line.slice(2));
      else blocks.push({ type: 'ul', items: [line.slice(2)] });
    } else {
      blocks.push({ type: 'p', text: line });
    }
  }

  return (
    <div className="mt-3 space-y-3">
      {blocks.map((block, i) =>
        block.type === 'p' ? (
          <p key={i} className="leading-relaxed text-foreground">
            {block.text}
          </p>
        ) : (
          <ul key={i} className="list-disc space-y-1 ps-6 leading-relaxed text-foreground">
            {block.items.map((item, j) => (
              <li key={j}>{item}</li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}
