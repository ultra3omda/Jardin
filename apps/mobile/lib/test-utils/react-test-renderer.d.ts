/**
 * The few parts of react-test-renderer used by our tests. The package comes
 * with jest-expo, without type declarations.
 */
declare module 'react-test-renderer' {
  import type { ElementType, ReactElement } from 'react';

  export interface ReactTestInstance {
    type: ElementType;
    props: Record<string, unknown>;
    /** The object a ref to this element receives. */
    instance: unknown;
    parent: ReactTestInstance | null;
    children: (ReactTestInstance | string)[];
    findAll(predicate: (node: ReactTestInstance) => boolean): ReactTestInstance[];
    findByType(type: ElementType): ReactTestInstance;
  }

  export interface ReactTestRenderer {
    root: ReactTestInstance;
    update(element: ReactElement): void;
    unmount(): void;
  }

  export function create(element: ReactElement): ReactTestRenderer;
}
