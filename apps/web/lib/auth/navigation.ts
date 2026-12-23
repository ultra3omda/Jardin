/**
 * Leaves for another page with a full load, so that nothing of the session that
 * ends stays in the memory of the tab. Replaces the current entry: "back" must
 * not lead to a page that would only send the person away again.
 */
export function hardNavigate(path: string): void {
  window.location.replace(path);
}
