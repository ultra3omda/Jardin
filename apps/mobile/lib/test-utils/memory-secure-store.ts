/** In-memory expo-secure-store for unit tests: `jest.mock('expo-secure-store', () => require(...))`. */
const items = new Map<string, string>();

export const getItem = jest.fn((key: string) => items.get(key) ?? null);
export const getItemAsync = jest.fn(async (key: string) => items.get(key) ?? null);
export const setItemAsync = jest.fn(async (key: string, value: string) => {
  items.set(key, value);
});
export const deleteItemAsync = jest.fn(async (key: string) => {
  items.delete(key);
});

/** Empty the store between tests. */
export function resetSecureStore(): void {
  items.clear();
}
