/** Arabic letters, with the forms they take once joined. */
const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

/**
 * The letters that stand for somebody where there is no photo. Two Arabic letters side by side
 * join into a word that nobody wrote (« لا » for لينا الطرابلسي): a name written in Arabic gives
 * the first letter of the first name alone, as in the mobile app.
 */
export function initialsOf(firstName: string, lastName: string): string {
  const first = firstName.trim()[0] ?? '';
  const last = lastName.trim()[0] ?? '';
  return ARABIC.test(first + last) ? first || last : `${first}${last}`.toLocaleUpperCase();
}
