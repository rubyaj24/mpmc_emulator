"use client";

import { createContext, useContext } from 'react';
import type { Level } from '@/lib/sim/types';

export interface PlaygroundContextValue {
  levels: Record<string, Level>;
  inputLevel: (partId: string, pin: string) => Level;
  toggleSwitch: (partId: string) => void;
  renamePart: (partId: string) => void;
}

export const PlaygroundContext = createContext<PlaygroundContextValue>({
  levels: {},
  inputLevel: () => 0,
  toggleSwitch: () => {},
  renamePart: () => {},
});

export const usePlayground = () => useContext(PlaygroundContext);
