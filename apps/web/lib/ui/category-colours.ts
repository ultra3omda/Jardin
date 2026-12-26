/**
 * The eight pale tints of what is a category and not a status (`CATEGORY_TINTS` of
 * @ecole-saas/shared, which a guard test compares): `bg-category-3 text-category-3-ink`.
 */
export const CATEGORY_COLOURS = {
  1: { DEFAULT: '#e3f1f0', edge: '#bfe0dd', ink: '#074b4d' },
  2: { DEFAULT: '#e4eef9', edge: '#bfd6ed', ink: '#1a4d85' },
  3: { DEFAULT: '#ece9f8', edge: '#d3cdee', ink: '#4c3e89' },
  4: { DEFAULT: '#fbe9ef', edge: '#f3c9d6', ink: '#8a2c4d' },
  5: { DEFAULT: '#fcefd2', edge: '#eed5a6', ink: '#704500' },
  6: { DEFAULT: '#e4f3e9', edge: '#bce0ca', ink: '#175a35' },
  7: { DEFAULT: '#fdede6', edge: '#fbd9cc', ink: '#8f3516' },
  8: { DEFAULT: '#ecefef', edge: '#d4dadb', ink: '#2f424a' },
} as const;
