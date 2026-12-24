import { matchesSearch } from '@ecole-saas/shared';

import type { NavSection } from '@/lib/nav/use-menu';

export type Command =
  | { id: string; kind: 'goto'; label: string; href: string; group: string }
  | { id: string; kind: 'action'; label: string; group?: string; run: () => void };

/** Aplatit les sections de nav en commandes "Aller à" (groupées par domaine). */
export function navToCommands(sections: NavSection[]): Command[] {
  return sections.flatMap((section) =>
    section.items.map((item) => ({
      id: `goto:${item.id}`,
      kind: 'goto' as const,
      label: item.label,
      href: item.href,
      group: section.label,
    })),
  );
}

/** Les commandes dont le nom contient chaque mot tapé. Requête vide = tout. */
export function filterCommands(commands: Command[], query: string): Command[] {
  return commands.filter(({ label }) => matchesSearch(label, query));
}
