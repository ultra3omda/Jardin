/**
 * Applies something to the head of the document, and again after each change.
 *
 * Next writes the general title and icon again each time it opens a page of the back-office,
 * sometimes after the effects of that page have run.
 *
 * @param apply must change nothing once what it wants is in place.
 * @returns stops.
 */
export function keepInHead(apply: () => void): () => void {
  apply();
  const observer = new MutationObserver(apply);
  observer.observe(document.head, { childList: true, subtree: true, characterData: true });
  return () => observer.disconnect();
}
