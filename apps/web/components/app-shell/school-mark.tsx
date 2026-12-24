'use client';

import { BookOpenText } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';

const SIDE_PX = 36;

/** The logo of the school at the top of the menu; without one that opens, the mark of Klasso. */
export function SchoolMark({ logoUrl }: { logoUrl: string | null }) {
  const [broken, setBroken] = useState<string | null>(null);

  if (logoUrl && logoUrl !== broken) {
    return (
      <Image
        src={logoUrl}
        alt=""
        width={SIDE_PX}
        height={SIDE_PX}
        unoptimized
        onError={() => setBroken(logoUrl)}
        className="h-9 w-9 shrink-0 rounded-lg bg-white object-contain"
      />
    );
  }
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-ambre-500 to-ambre-600 text-white shadow-md">
      <BookOpenText className="h-5 w-5" aria-hidden="true" />
    </span>
  );
}
