/**
 * The look of a field (design-system/klasso/MASTER.md § 7.2): 44 pixels high, the outline that
 * tells it from plain text, a ring under the keyboard, red when what it holds is refused, and
 * the colour of what is switched off rather than an opacity. 16 pixels on a phone: under that,
 * an iPhone zooms into the field.
 */
export const FIELD_CLASS =
  'w-full rounded-md border border-control bg-card px-3 text-base text-foreground ring-offset-background placeholder:text-muted-foreground hover:border-control-strong focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:border-hairline disabled:bg-sunken disabled:text-disabled aria-[invalid=true]:border-negative aria-[invalid=true]:focus-visible:ring-negative sm:text-sm';

/** One line: `Input`, and the lists of the browser. */
export const FIELD_HEIGHT = 'h-11';

/**
 * For a `<select>` and a `<textarea>` written by hand. New code uses `Select`, which draws its
 * own chevron on the right side in Arabic too; this one keeps the arrow of the browser.
 */
export const SELECT_CLASS = `flex ${FIELD_HEIGHT} ${FIELD_CLASS}`;
export const TEXTAREA_CLASS = `block py-2 ${FIELD_CLASS}`;
