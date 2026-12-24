const FORBIDDEN_IN_FILE_NAMES = /[\\/:*?"<>|]/g;

/**
 * Web build only: saves a file on the computer. Its address stays valid until the page is closed:
 * Safari only reads the file after the click, and these files are small.
 */
export function saveFile(content: Blob, name: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(content);
  link.download = name.replace(FORBIDDEN_IN_FILE_NAMES, '-');
  link.click();
}
