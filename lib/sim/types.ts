export type Level = 0 | 1;

export type PartType =
  | 'SWITCH'
  | 'CONST'
  | 'CLOCK'
  | 'LED'
  | 'NOT'
  | 'AND'
  | 'OR'
  | 'NAND'
  | 'NOR'
  | 'XOR'
  | 'XNOR'
  | 'DFF'
  | 'COUNTER4';

export interface PartDef {
  label: string;
  inputs: string[];
  outputs: string[];
  /** Pin whose 0 -> 1 transition triggers `onEdge`. */
  clock?: string;
  /** Combinational and state-derived outputs. */
  evaluate(inputs: Record<string, Level>, state: number): Record<string, Level>;
  /** Next state when a rising edge is seen on `clock`. */
  onEdge?(inputs: Record<string, Level>, state: number): number;
}

export interface CircuitPart {
  id: string;
  type: PartType;
  /** SWITCH: 1 when on. CONST: the fixed level. */
  value?: Level;
  /** Optional pin name such as "P1.0", used when converting to and from 8051 code. */
  label?: string;
}

export interface Wire {
  from: { part: string; pin: string };
  to: { part: string; pin: string };
}

export interface Netlist {
  parts: CircuitPart[];
  wires: Wire[];
}
