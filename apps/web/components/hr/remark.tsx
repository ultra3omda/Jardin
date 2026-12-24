/** What somebody wrote about an entry, under it. */
export function Remark({ text }: { text: string | null }) {
  if (!text) return null;
  return <p className="mt-1 max-w-xs break-words text-xs text-muted-foreground">{text}</p>;
}
