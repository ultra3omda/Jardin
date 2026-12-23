/** The items that share a key, in their order. */
export function groupBy<T, K>(items: readonly T[], keyOf: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

/** The items that `keys` does not account for, each key accounting for one item only. */
export function beyond<T, K>(items: readonly T[], keyOf: (item: T) => K, keys: readonly K[]): T[] {
  const accounts = groupBy(keys, (key) => key);
  return [...groupBy(items, keyOf)].flatMap(([key, same]) =>
    same.slice(accounts.get(key)?.length ?? 0),
  );
}
