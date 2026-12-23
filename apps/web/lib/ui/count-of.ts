/** `1 classe`, `3 classes`: in French zero is singular too. */
export function countOf(count: number, one: string, many: string): string {
  return `${count} ${count > 1 ? many : one}`;
}
