import { PARTS } from './parts';
import type { Level, PartType } from './types';

export interface TruthRow {
  /** Input values, in the same order as `inputs`. Strings so rows can hold ↑ or x. */
  in: string[];
  out: string[];
}

export interface TruthTable {
  inputs: string[];
  outputs: string[];
  rows: TruthRow[];
  /** True when rows list every input combination, so the live row can be highlighted. */
  combinational: boolean;
  note?: string;
}

/** Truth (or function) table for a part type, derived from the simulator where possible. */
export function truthTable(type: PartType): TruthTable {
  const def = PARTS[type];

  switch (type) {
    case 'SWITCH':
      return {
        inputs: [],
        outputs: ['Q'],
        rows: [],
        combinational: false,
        note: 'Q is 1 when the switch is ON and 0 when it is OFF.',
      };
    case 'CONST':
      return {
        inputs: [],
        outputs: ['Q'],
        rows: [],
        combinational: false,
        note: 'Q is always the chosen level (1 or 0). Click the value to change it.',
      };
    case 'CLOCK':
      return {
        inputs: [],
        outputs: ['Q'],
        rows: [],
        combinational: false,
        note: 'Q alternates 0, 1, 0, 1 as the clock runs.',
      };
    case 'LED':
      return {
        inputs: ['A'],
        outputs: ['Light'],
        rows: [
          { in: ['0'], out: ['off'] },
          { in: ['1'], out: ['on'] },
        ],
        combinational: true,
      };
    case 'DFF':
      return {
        inputs: ['D', 'CLK'],
        outputs: ['Q next'],
        rows: [
          { in: ['0', '↑'], out: ['0'] },
          { in: ['1', '↑'], out: ['1'] },
          { in: ['x', '0'], out: ['Q'] },
          { in: ['x', '1'], out: ['Q'] },
          { in: ['x', '↓'], out: ['Q'] },
        ],
        combinational: false,
        note: '↑ is a rising clock edge. Q holds its value at any other time. QN is always the opposite of Q.',
      };
    case 'COUNTER4':
      return {
        inputs: ['RST', 'CLK'],
        outputs: ['Q3..Q0 next'],
        rows: [
          { in: ['1', '↑'], out: ['0000'] },
          { in: ['0', '↑'], out: ['count + 1'] },
          { in: ['x', '0/1/↓'], out: ['hold'] },
        ],
        combinational: false,
        note: 'Counts 0000 to 1111 on each rising edge, then wraps to 0000.',
      };
    default: {
      const n = def.inputs.length;
      const rows: TruthRow[] = [];
      for (let i = 0; i < 1 << n; i++) {
        const inputs: Record<string, Level> = {};
        def.inputs.forEach((pin, idx) => {
          inputs[pin] = ((i >> (n - 1 - idx)) & 1) as Level;
        });
        const out = def.evaluate(inputs, 0);
        rows.push({
          in: def.inputs.map((pin) => String(inputs[pin])),
          out: def.outputs.map((pin) => String(out[pin])),
        });
      }
      return { inputs: def.inputs, outputs: def.outputs, rows, combinational: true };
    }
  }
}

/** Index of the row matching the current input levels, or -1. */
export function activeRow(table: TruthTable, current: string[]): number {
  if (!table.combinational) return -1;
  return table.rows.findIndex((r) => r.in.every((v, i) => v === current[i]));
}
