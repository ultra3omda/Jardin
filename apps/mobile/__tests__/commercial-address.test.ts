import { getReactNavigationConfig } from 'expo-router/build/getReactNavigationConfig';
import { getRoutes } from 'expo-router/build/getRoutes';
import { getStateFromPath } from 'expo-router/build/fork/getStateFromPath';
import { inMemoryContext } from 'expo-router/build/testing-library/context-stubs';

import * as layout from '@/app/(app)/commercial/_layout';

/** The pages that the app piles up when it is opened at an address of the sales agents. */
function pagesAt(address: string): string[] {
  const Page = () => null;
  const pages = { _layout: layout, index: Page, new: Page, '[id]': Page };
  const routes = getRoutes(inMemoryContext(pages), { skipGenerated: true });
  if (!routes) throw new Error('The router found no page');
  const state = getStateFromPath(address, getReactNavigationConfig(routes, true));
  return state?.routes.map(({ name }) => name) ?? [];
}

describe('A page of the sales agents opened by its address, as after a reload', () => {
  it.each([
    ['/les-jasmins', '[id]'],
    ['/new', 'new'],
  ])('has the list behind it: %s', (address, page) => {
    expect(pagesAt(address)).toEqual(['index', page]);
  });

  it('is the list alone when the list is asked for', () => {
    expect(pagesAt('/')).toEqual(['index']);
  });
});
