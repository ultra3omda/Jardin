/**
 * The few parts of react-test-renderer used by our tests. The package comes
 * with jest-expo, without type declarations.
 */
declare module 'react-test-renderer' {
  import type { ElementType, ReactElement } from 'react';

  export interface ReactTestInstance {
    type: ElementType;
    props: Record<string, unknown>;
    parent: ReactTestInstance | null;
    children: (ReactTestInstance | string)[];
    findAll(predicate: (node: ReactTestInstance) => boolean): ReactTestInstance[];
  }

  export interface ReactTestRenderer {
    root: ReactTestInstance;
    update(element: ReactElement): void;
    unmount(): void;
  }

  export function create(element: ReactElement): ReactTestRenderer;
}
