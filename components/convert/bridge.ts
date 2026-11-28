import type { Edge } from '@xyflow/react';
import type { PartNodeType } from '@/components/playground/PartNode';
import type { PlacedCircuit } from '@/lib/convert/types';

/** localStorage keys shared by the Console and the Playground. */
export const CIRCUIT_KEY = 'playground-circuit';
export const CODE_8051_KEY = 'code-8051';
/** Last result of a conversion, so either page can go back to it after edits. */
export const SNAPSHOT_CIRCUIT_KEY = 'convert-snapshot-circuit';
export const SNAPSHOT_CODE_KEY = 'convert-snapshot-code';

export interface SavedCircuit {
  nodes: PartNodeType[];
  edges: Edge[];
}

export function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function nodesToPlaced({ nodes, edges }: SavedCircuit): PlacedCircuit {
  return {
    parts: nodes.map((n) => ({
      id: n.id,
      type: n.data.partType,
      value: n.data.value,
      ...(n.data.label ? { label: n.data.label } : {}),
      x: n.position.x,
      y: n.position.y,
    })),
    wires: edges.map((e) => ({
      from: { part: e.source, pin: e.sourceHandle ?? '' },
      to: { part: e.target, pin: e.targetHandle ?? '' },
    })),
  };
}

export function placedToNodes(circuit: PlacedCircuit): SavedCircuit {
  return {
    nodes: circuit.parts.map((p) => ({
      id: p.id,
      type: 'part',
      position: { x: p.x, y: p.y },
      data: {
        partType: p.type,
        ...(p.value !== undefined ? { value: p.value } : {}),
        ...(p.label ? { label: p.label } : {}),
      },
    })),
    edges: circuit.wires.map((w) => ({
      id: `${w.from.part}.${w.from.pin}-${w.to.part}.${w.to.pin}`,
      source: w.from.part,
      sourceHandle: w.from.pin,
      target: w.to.part,
      targetHandle: w.to.pin,
    })),
  };
}

/** Write pin names chosen by the converter back onto the switches and LEDs. */
export function applyPins(saved: SavedCircuit, pins: Record<string, string>): SavedCircuit {
  return {
    ...saved,
    nodes: saved.nodes.map((n) =>
      pins[n.id] && n.data.label !== pins[n.id]
        ? { ...n, data: { ...n.data, label: pins[n.id] } }
        : n,
    ),
  };
}

/** Short description of a converted circuit for the confirmation dialog. */
export function summarize(circuit: PlacedCircuit): { inputs: string[]; outputs: string[]; gates: string } {
  const pinsOf = (type: string) =>
    circuit.parts.filter((p) => p.type === type).map((p) => p.label ?? p.id);
  const counts = new Map<string, number>();
  for (const p of circuit.parts) {
    if (p.type === 'SWITCH' || p.type === 'LED') continue;
    counts.set(p.type, (counts.get(p.type) ?? 0) + 1);
  }
  const gates = Array.from(counts)
    .map(([type, n]) => (n > 1 ? `${type} ×${n}` : type))
    .join(', ');
  return { inputs: pinsOf('SWITCH'), outputs: pinsOf('LED'), gates: gates || 'none' };
}
