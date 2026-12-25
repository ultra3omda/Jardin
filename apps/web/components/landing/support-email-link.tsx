import { SUPPORT_EMAIL } from '@/lib/config/contact';

export function SupportEmailLink() {
  return (
    <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-teal-deep underline">
      {SUPPORT_EMAIL}
    </a>
  );
}
