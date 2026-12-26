/** The window of a browser, for a test: what listens to it, and what happens to it. */
export interface BrowserWindow {
  listeners: () => number;
  happen: (event: string) => void;
}

/** Node has no window to listen to. Take it away with `closeBrowserWindow` after the test. */
export function openBrowserWindow(): BrowserWindow {
  const listening: [event: string, listener: () => void][] = [];
  Object.assign(globalThis, {
    addEventListener: (event: string, listener: () => void) => {
      listening.push([event, listener]);
    },
    removeEventListener: (event: string, listener: () => void) => {
      const index = listening.findIndex(([name, known]) => name === event && known === listener);
      if (index >= 0) listening.splice(index, 1);
    },
  });
  return {
    listeners: () => listening.length,
    happen: (event) =>
      listening.filter(([name]) => name === event).forEach(([, listener]) => listener()),
  };
}

export function closeBrowserWindow(): void {
  Reflect.deleteProperty(globalThis, 'addEventListener');
  Reflect.deleteProperty(globalThis, 'removeEventListener');
}
