const FORBIDDEN_IN_FILE_NAMES = /[\\/:*?"<>|]/g;
const READING_TIME_MS = 60_000;

/** Saves a content as a file on the computer of the person. */
export function saveFile(content: Blob, name: string): void {
  const url = URL.createObjectURL(content);
  const link = document.createElement('a');
  link.href = url;
  link.download = name.replace(FORBIDDEN_IN_FILE_NAMES, '-');
  link.click();
  // Safari starts reading the file after the click.
  setTimeout(() => URL.revokeObjectURL(url), READING_TIME_MS);
}
