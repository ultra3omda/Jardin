import { semantic, statusColors } from '../tokens/colors';
import type { Theme } from '../theme';

/** What a text or an icon says by its colour. `action` and `onAction` follow the school. */
export type Tone =
  | 'default'
  | 'muted'
  | 'disabled'
  | 'action'
  | 'onAction'
  | 'positive'
  | 'caution'
  | 'negative'
  | 'info'
  | 'rest';

/** The colour of a tone, on a card or on the page (`onAction`: on a filled button). */
export function toneColor(tone: Tone, theme: Theme): string {
  switch (tone) {
    case 'default':
      return semantic.text;
    case 'muted':
      return semantic.textMuted;
    case 'disabled':
      return semantic.textDisabled;
    case 'action':
      return theme.primaryText;
    case 'onAction':
      return theme.onPrimary;
    default:
      return statusColors[tone].fg;
  }
}
