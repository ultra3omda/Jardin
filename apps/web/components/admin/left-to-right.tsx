import type { ReactNode } from 'react';

/** For the `<ltr>` of a text: an address or a code keeps its order inside an Arabic sentence. */
export const ltr = (text: ReactNode) => <bdi dir="ltr">{text}</bdi>;
