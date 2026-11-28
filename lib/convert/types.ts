import type { CircuitPart, Wire } from '@/lib/sim/types';

/** A part with a canvas position, as produced by the converters. */
export interface PlacedPart extends CircuitPart {
  x: number;
  y: number;
}

export interface PlacedCircuit {
  parts: PlacedPart[];
  wires: Wire[];
}

export interface ConvertIssue {
  /** 1-based source line for code, or undefined for circuit-level problems. */
  line?: number;
  message: string;
}

export interface ConvertResult<T> {
  /** Present only when there are no errors. */
  result?: T;
  errors: ConvertIssue[];
  /** Things the user should know that did not stop the conversion. */
  notes: string[];
}

/** 8051 port pin name, e.g. P1.0. */
export const PORT_PIN = /^P([0-3])\.([0-7])$/;
