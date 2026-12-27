/** The icons a screen draws, by the name of what they mean: a test never names the library. */
import type { ReactTestInstance } from 'react-test-renderer';

import { ICON_DRAWINGS, type IconName } from '@klasso/ui-mobile/src/components/icon-drawings';

/** How the library is asked for an icon. */
interface AskedOfTheLibrary {
  size: number;
  color: string;
  strokeWidth: number;
  style?: unknown;
  [prop: string]: unknown;
}

/** An icon of a screen: what it means, found again from its drawing, and how it is drawn. */
export type DrawnIcon = AskedOfTheLibrary & { name: IconName };

/** No two meanings share a drawing (`icon.test.tsx`): a drawing gives its meaning back. */
const NAME_OF = new Map<unknown, IconName>(
  (Object.keys(ICON_DRAWINGS) as IconName[]).map((name) => [ICON_DRAWINGS[name], name]),
);

/** Every icon under a node, from top to bottom. */
export function iconsIn(root: ReactTestInstance): DrawnIcon[] {
  return root
    .findAll((node) => NAME_OF.has(node.type))
    .flatMap((node): DrawnIcon[] => {
      const name = NAME_OF.get(node.type);
      return name ? [{ ...(node.props as AskedOfTheLibrary), name }] : [];
    });
}

/** What the icons under a node mean, from top to bottom. */
export const iconNamesIn = (root: ReactTestInstance): IconName[] =>
  iconsIn(root).map(({ name }) => name);
