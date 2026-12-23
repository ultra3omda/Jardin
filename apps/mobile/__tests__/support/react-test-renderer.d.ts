/**
 * The part of react-test-renderer the tests use. The package is installed with
 * jest-expo and ships without typings.
 */
declare module 'react-test-renderer' {
  import type { ReactElement } from 'react';

  export interface ReactTestInstance {
    readonly type: unknown;
    readonly props: Readonly<Record<string, unknown>>;
    readonly children: ReadonlyArray<ReactTestInstance | string>;
    findAll(predicate: (node: ReactTestInstance) => boolean): ReactTestInstance[];
  }

  export interface ReactTestRenderer {
    readonly root: ReactTestInstance;
    unmount(): void;
  }

  export function create(element: ReactElement): ReactTestRenderer;
  export function act(work: () => Promise<void>): Promise<void>;
}
