'use client';

import { useEffect } from 'react';

import { leaveOnceAgreed } from './unsaved-work';

/** While it is on, a link to another page and the back button wait for the answer of the person. */
export function useWatchedExits(isOn: boolean): void {
  useWatchedLinks(isOn);
  useWatchedBackButton(isOn);
}

function useWatchedLinks(isOn: boolean): void {
  useEffect(() => {
    if (!isOn) return undefined;
    let isAgreed = false;
    const onClick = (event: MouseEvent) => {
      const link = isAgreed ? null : linkToAnotherPage(event);
      if (!link) return;
      event.preventDefault();
      event.stopPropagation();
      leaveOnceAgreed(() => {
        isAgreed = true;
        link.click();
        isAgreed = false;
      });
    };
    // On the way down, before the link itself hears of it.
    document.addEventListener('click', onClick, { capture: true });
    return () => document.removeEventListener('click', onClick, { capture: true });
  }, [isOn]);
}

/** The link just followed, unless it leaves this page as it is. */
function linkToAnotherPage(event: MouseEvent): HTMLAnchorElement | null {
  const opensAside = event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
  if (opensAside || !(event.target instanceof Element)) return null;
  const link = event.target.closest<HTMLAnchorElement>('a[href]');
  if (!link || link.target === '_blank' || link.hasAttribute('download')) return null;
  const { origin, pathname, search } = window.location;
  const isElsewhere = link.pathname !== pathname || link.search !== search;
  return link.origin === origin && isElsewhere ? link : null;
}

/** What Chrome and Edge tell of a move in the history; TypeScript does not know it yet. */
interface HistoryMove extends Event {
  navigationType: string;
  /** False for the moves that the page makes by itself. */
  userInitiated: boolean;
  destination: { key: string };
}

type BrowserHistory = EventTarget & { traverseTo: (key: string) => unknown };

/** For the browsers that let a page hold it back: with the others, one leaves at once. */
function useWatchedBackButton(isOn: boolean): void {
  useEffect(() => {
    const { navigation } = window as Window & { navigation?: BrowserHistory };
    if (!isOn || !navigation) return undefined;
    const onMove = (event: Event) => {
      const { navigationType, userInitiated, destination } = event as HistoryMove;
      if (navigationType !== 'traverse' || !userInitiated || !event.cancelable) return;
      event.preventDefault();
      leaveOnceAgreed(() => void navigation.traverseTo(destination.key));
    };
    navigation.addEventListener('navigate', onMove);
    return () => navigation.removeEventListener('navigate', onMove);
  }, [isOn]);
}
