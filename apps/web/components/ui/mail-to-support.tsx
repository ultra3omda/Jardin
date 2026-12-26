import type { ReactNode } from 'react';

import { SUPPORT_EMAIL } from '@/lib/config/contact';

/** For the `<mail>` of a text: the address keeps its order inside an Arabic sentence. */
export const mailToSupport = (address: ReactNode) => (
  <a href={`mailto:${SUPPORT_EMAIL}`} dir="ltr" className="underline hover:text-foreground">
    {address}
  </a>
);
