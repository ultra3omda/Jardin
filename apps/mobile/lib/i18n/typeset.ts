import { holdFrenchSpaces } from '@ecole-saas/shared';

import i18n from '.';
import fr from './locales/fr';

/**
 * The French texts as people read them, with the spaces of the punctuation held
 * to their word: `locales` gives them as they are written. Loaded once, by
 * `app/_layout.tsx`, before the first screen.
 */
const REPLACES = [true, true] as const;

i18n.addResourceBundle('fr', 'translation', holdFrenchSpaces(fr), ...REPLACES);
i18n.addResourceBundle('fr', 'nursery', holdFrenchSpaces(fr.nursery), ...REPLACES);
