import { WrittenText } from '@/components/ui/written-text';

/** What somebody wrote about an entry, under it. */
export function Remark({ text }: { text: string | null }) {
  if (!text) return null;
  return <WrittenText className="mt-1 max-w-xs text-xs text-muted-foreground">{text}</WrittenText>;
}
