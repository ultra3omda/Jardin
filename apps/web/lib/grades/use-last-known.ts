'use client';

import { useState } from 'react';

/** The value, or the last one there was: what stays on screen while the next one is read. */
export function useLastKnown<T>(value: T | undefined): T | undefined {
  const [known, setKnown] = useState(value);
  if (value !== undefined && value !== known) setKnown(value);
  return value ?? known;
}
