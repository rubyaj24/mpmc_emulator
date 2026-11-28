import { PARTS } from '@/lib/sim/parts';
import type { PartType } from '@/lib/sim/types';
import { PORT_PIN, type ConvertIssue, type ConvertResult, type PlacedCircuit } from './types';

export interface CodeResult {
  code: string;
  /** Pin chosen for each switch and LED, by part id (includes ones assigned automatically). */
  pins: Record<string, string>;
}

const GATES = new Set<PartType>(['NOT', 'AND', 'OR', 'NAND', 'NOR', 'XOR', 'XNOR']);
const SUPPORTED = new Set<PartType>(['SWITCH', 'LED', 'CONST', ...Array.from(GATES)]);
const INPUT_POOL = [1, 3].flatMap((p) => Array.from({ length: 8 }, (_, i) => `P${p}.${i}`));
const OUTPUT_POOL = [2, 0].flatMap((p) => Array.from({ length: 8 }, (_, i) => `P${p}.${i}`));

/** A value an instruction can use: a pin or temp bit name, or a constant. */
type Operand = string | 0 | 1;

const hex2 = (n: number) => n.toString(16).toUpperCase().padStart(2, '0') + 'H';
const pad = (s: string) => `    ${s}`;

/**
 * Convert a circuit of switches, constants, gates and LEDs into 8051 bit code.
 * Each gate is computed in signal order through the carry flag C and kept in a
 * bit-addressable RAM bit (00H-7FH). The code loops so outputs follow inputs.
 */
export function circuitToAsm(circuit: PlacedCircuit): ConvertResult<CodeResult> {
  const errors: ConvertIssue[] = [];
  const notes: string[] = [];
  const byId = new Map(circuit.parts.map((p) => [p.id, p]));
  const name = (id: string) => {
    const p = byId.get(id)!;
    return p.label ? `${PARTS[p.type].label} ${p.label}` : PARTS[p.type].label;
  };

  for (const p of circuit.parts) {
    if (!SUPPORTED.has(p.type)) {
      errors.push({ message: `${PARTS[p.type].label} cannot be turned into 8051 bit code yet. Remove it to convert.` });
    }
  }
  if (errors.length) return { errors, notes };

  // Read top to bottom, then left to right, so automatic pin numbers follow the drawing.
  const ordered = [...circuit.parts].sort((a, b) => a.y - b.y || a.x - b.x);
  const switches = ordered.filter((p) => p.type === 'SWITCH');
  const leds = ordered.filter((p) => p.type === 'LED');
  if (leds.length === 0) {
    return { errors: [{ message: 'Add at least one LED: LEDs become the output pins.' }], notes };
  }

  // Assign pins: keep valid labels, fill the rest from the pools.
  const pins: Record<string, string> = {};
  const used = new Set<string>();
  const claim = (list: typeof switches, kind: string) => {
    for (const p of list) {
      const label = p.label?.toUpperCase();
      if (!label) continue;
      if (!PORT_PIN.test(label)) {
        errors.push({ message: `${kind} "${p.label}" is not a port pin name like P1.0.` });
      } else if (used.has(label)) {
        errors.push({ message: `Pin ${label} is used by more than one switch or LED.` });
      } else {
        used.add(label);
        pins[p.id] = label;
      }
    }
  };
  claim(switches, 'Switch');
  claim(leds, 'LED');
  const fill = (list: typeof switches, pool: string[], kind: string) => {
    for (const p of list) {
      if (pins[p.id]) continue;
      const free = pool.find((pin) => !used.has(pin));
      if (!free) {
        errors.push({ message: `Too many ${kind}s: there are no free port pins left.` });
        return;
      }
      used.add(free);
      pins[p.id] = free;
      auto.push(free);
    }
  };
  const auto: string[] = [];
  fill(switches, INPUT_POOL, 'switch');
  fill(leds, OUTPUT_POOL, 'LED');
  if (auto.length) {
    notes.push(`Switches and LEDs without a pin name were given ${auto.join(', ')}. The names are now shown on the parts.`);
  }
  if (errors.length) return { errors, notes };

  const driver = new Map<string, { part: string; pin: string }>();
  for (const w of circuit.wires) driver.set(`${w.to.part}.${w.to.pin}`, w.from);

  // Topological order of gates; a loop back means feedback (a latch), which has no fixed order.
  const gates = ordered.filter((p) => GATES.has(p.type));
  const state = new Map<string, 'visiting' | 'done'>();
  const order: string[] = [];
  let cycle = false;
  const visit = (id: string) => {
    const s = state.get(id);
    if (s === 'done') return;
    if (s === 'visiting') {
      cycle = true;
      return;
    }
    state.set(id, 'visiting');
    for (const pin of PARTS[byId.get(id)!.type].inputs) {
      const src = driver.get(`${id}.${pin}`);
      if (src && GATES.has(byId.get(src.part)!.type)) visit(src.part);
    }
    state.set(id, 'done');
    order.push(id);
  };
  // Only gates that reach an LED matter.
  const needed = new Set<string>();
  const mark = (id: string) => {
    if (needed.has(id)) return;
    needed.add(id);
    for (const pin of PARTS[byId.get(id)!.type].inputs) {
      const src = driver.get(`${id}.${pin}`);
      if (src) mark(src.part);
    }
  };
  leds.forEach((l) => mark(l.id));
  for (const g of gates) {
    if (needed.has(g.id)) visit(g.id);
    else notes.push(`${name(g.id)} does not reach any LED, so it was left out.`);
  }
  if (cycle) {
    return {
      errors: [{ message: 'The circuit has a feedback loop (like a latch). Only circuits without feedback can be converted.' }],
      notes,
    };
  }
  if (order.length > 128) {
    return { errors: [{ message: 'Too many gates: the 8051 has 128 bit-addressable RAM bits for results.' }], notes };
  }

  const temp = new Map<string, string>();
  order.forEach((id, i) => temp.set(id, hex2(i)));

  const operand = (part: string, pin: string): Operand => {
    const src = driver.get(`${part}.${pin}`);
    if (!src) return 0; // unconnected input reads 0
    const p = byId.get(src.part)!;
    if (p.type === 'SWITCH') return pins[p.id];
    if (p.type === 'CONST') return p.value ? 1 : 0;
    return temp.get(p.id)!;
  };
  const opName = (o: Operand) => (typeof o === 'string' ? o : String(o));

  const out: string[] = [];
  const load = (o: Operand) => out.push(pad(typeof o === 'string' ? `MOV C, ${o}` : o ? 'SETB C' : 'CLR C'));
  const andC = (o: Operand, invert = false) => {
    if (typeof o === 'string') out.push(pad(`ANL C, ${invert ? '/' : ''}${o}`));
    else if ((o === 1) === invert) out.push(pad('CLR C')); // AND with 0
  };
  const orC = (o: Operand, invert = false) => {
    if (typeof o === 'string') out.push(pad(`ORL C, ${invert ? '/' : ''}${o}`));
    else if ((o === 1) !== invert) out.push(pad('SETB C')); // OR with 1
  };
  const store = (t: string) => out.push(pad(`MOV ${t}, C`));

  out.push('; Generated from the Logic Playground');
  out.push('; Inputs:  ' + (switches.map((s) => pins[s.id]).join(', ') || 'none'));
  out.push('; Outputs: ' + leds.map((l) => pins[l.id]).join(', '));
  out.push('; Each gate result is kept in a RAM bit (00H, 01H, ...).');
  out.push('LOOP:');

  for (const id of order) {
    const p = byId.get(id)!;
    const t = temp.get(id)!;
    const a = operand(id, 'A');
    const b = PARTS[p.type].inputs.includes('B') ? operand(id, 'B') : 0;
    out.push(pad(`; ${t} = ${p.type === 'NOT' ? `NOT ${opName(a)}` : `${opName(a)} ${p.type} ${opName(b)}`}`));
    switch (p.type) {
      case 'NOT':
        load(a);
        out.push(pad('CPL C'));
        break;
      case 'AND':
      case 'NAND':
        load(a);
        andC(b);
        if (p.type === 'NAND') out.push(pad('CPL C'));
        break;
      case 'OR':
      case 'NOR':
        load(a);
        orC(b);
        if (p.type === 'NOR') out.push(pad('CPL C'));
        break;
      case 'XOR':
      case 'XNOR':
        // a XOR b = (a AND NOT b) OR (b AND NOT a)
        load(a);
        andC(b, true);
        store(t);
        load(b);
        andC(a, true);
        orC(t);
        if (p.type === 'XNOR') out.push(pad('CPL C'));
        break;
    }
    store(t);
  }

  for (const led of leds) {
    const src = operand(led.id, 'A');
    out.push(pad(`; ${pins[led.id]} = ${opName(src)}`));
    if (typeof src === 'string') {
      load(src);
      out.push(pad(`MOV ${pins[led.id]}, C`));
    } else {
      out.push(pad(`${src ? 'SETB' : 'CLR'} ${pins[led.id]}`));
    }
  }
  out.push(pad('SJMP LOOP'));

  return { result: { code: out.join('\n') + '\n', pins }, errors, notes };
}
