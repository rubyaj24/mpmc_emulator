import type { Level, PartDef, PartType } from './types';

const gate = (label: string, fn: (a: Level, b: Level) => boolean): PartDef => ({
  label,
  inputs: ['A', 'B'],
  outputs: ['Y'],
  evaluate: (i) => ({ Y: fn(i.A, i.B) ? 1 : 0 }),
});

export const PARTS: Record<PartType, PartDef> = {
  SWITCH: {
    label: 'Switch',
    inputs: [],
    outputs: ['Q'],
    // state holds the switch position
    evaluate: (_i, state) => ({ Q: state ? 1 : 0 }),
  },
  CONST: {
    label: 'Constant',
    inputs: [],
    outputs: ['Q'],
    // state holds the fixed level
    evaluate: (_i, state) => ({ Q: state ? 1 : 0 }),
  },
  CLOCK: {
    label: 'Clock',
    inputs: [],
    outputs: ['Q'],
    // state holds the current clock level
    evaluate: (_i, state) => ({ Q: state ? 1 : 0 }),
  },
  LED: {
    label: 'LED',
    inputs: ['A'],
    outputs: [],
    evaluate: () => ({}),
  },
  NOT: {
    label: 'NOT',
    inputs: ['A'],
    outputs: ['Y'],
    evaluate: (i) => ({ Y: i.A ? 0 : 1 }),
  },
  AND: gate('AND', (a, b) => !!(a && b)),
  OR: gate('OR', (a, b) => !!(a || b)),
  NAND: gate('NAND', (a, b) => !(a && b)),
  NOR: gate('NOR', (a, b) => !(a || b)),
  XOR: gate('XOR', (a, b) => a !== b),
  XNOR: gate('XNOR', (a, b) => a === b),
  DFF: {
    label: 'D flip-flop',
    inputs: ['D', 'CLK'],
    outputs: ['Q', 'QN'],
    clock: 'CLK',
    evaluate: (_i, state) => ({ Q: state ? 1 : 0, QN: state ? 0 : 1 }),
    onEdge: (i) => i.D,
  },
  COUNTER4: {
    label: '4-bit counter',
    inputs: ['CLK', 'RST'],
    outputs: ['Q0', 'Q1', 'Q2', 'Q3'],
    clock: 'CLK',
    evaluate: (_i, state) => ({
      Q0: (state & 1) as Level,
      Q1: ((state >> 1) & 1) as Level,
      Q2: ((state >> 2) & 1) as Level,
      Q3: ((state >> 3) & 1) as Level,
    }),
    onEdge: (i, state) => (i.RST ? 0 : (state + 1) & 0xf),
  },
};

export const PART_TYPES = Object.keys(PARTS) as PartType[];
