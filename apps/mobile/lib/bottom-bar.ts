import { create } from 'zustand';

interface BottomBar {
  /** How high the bar of the tabs stands above the edge of the phone; 0 where there is none. */
  height: number;
  setHeight: (height: number) => void;
}

/** What stands at the bottom of the screen: a toast comes up above it. */
export const useBottomBar = create<BottomBar>((set) => ({
  height: 0,
  setHeight: (height) => set({ height }),
}));
