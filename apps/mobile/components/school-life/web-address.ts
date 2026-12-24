const WEB_ADDRESS = /^https?:\/\//;

/**
 * Whether a stored file can be opened. Until the storage has a public address,
 * files are stored under a name nothing can open; and an address is never run.
 */
export function isWebAddress(address: string): boolean {
  return WEB_ADDRESS.test(address);
}
