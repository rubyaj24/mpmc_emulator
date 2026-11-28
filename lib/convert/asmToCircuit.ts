import type { PartType, Wire } from '@/lib/sim/types';
import { PORT_PIN, type ConvertIssue, type ConvertResult, type PlacedCircuit, type PlacedPart } from './types';

/**
 * Convert straight-line 8051 bit-logic code into a gate circuit.
 *
 * The code is executed symbolically: every bit holds either a constant or the
 * output of a part. Port pins read before they are written become switches,
 * port pins written become LEDs. Supported instructions:
 *   MOV C,bit  MOV bit,C  ANL/ORL C,bit  ANL/ORL C,/bit
 *   CPL/CLR/SETB C|bit   CPL/CLR A
 *   MOV A,Pn|#imm  MOV Pn,A|#imm  ANL/ORL/XRL A,Pn|#imm
 *   NOP, ORG, END, labels, and one jump back as the last instruction (a loop).
 */

type Signal = { kind: 'const'; v: 0 | 1 } | { kind: 'net'; part: string; pin: string };

const ZERO: Signal = { kind: 'const', v: 0 };
const ONE: Signal = { kind: 'const', v: 1 };
const key = (s: Signal) => (s.kind === 'const' ? `#${s.v}` : `${s.part}.${s.pin}`);
const same = (a: Signal, b: Signal) => key(a) === key(b);

class Builder {
  types = new Map<string, PartType>();
  labels = new Map<string, string>();
  values = new Map<string, 0 | 1>();
  wires: Wire[] = [];
  private seq = new Map<string, number>();
  private notCache = new Map<string, Signal>();

  add(type: PartType, id?: string): string {
    if (!id) {
      const n = (this.seq.get(type) ?? 0) + 1;
      this.seq.set(type, n);
      id = `${type.toLowerCase()}${n}`;
    }
    this.types.set(id, type);
    return id;
  }

  wire(from: Signal, part: string, pin: string) {
    if (from.kind !== 'net') throw new Error('constant wired directly');
    this.wires.push({ from: { part: from.part, pin: from.pin }, to: { part, pin } });
  }

  gate(type: PartType, a: Signal, b: Signal): Signal {
    const id = this.add(type);
    this.wire(a, id, 'A');
    this.wire(b, id, 'B');
    return { kind: 'net', part: id, pin: 'Y' };
  }

  not(a: Signal): Signal {
    if (a.kind === 'const') return a.v ? ZERO : ONE;
    // NOT(NOT x) = x
    if (this.types.get(a.part) === 'NOT') {
      const src = this.wires.find((w) => w.to.part === a.part);
      if (src) return { kind: 'net', ...src.from };
    }
    const cached = this.notCache.get(key(a));
    if (cached) return cached;
    const id = this.add('NOT');
    this.wire(a, id, 'A');
    const out: Signal = { kind: 'net', part: id, pin: 'Y' };
    this.notCache.set(key(a), out);
    return out;
  }

  and(a: Signal, b: Signal): Signal {
    if (a.kind === 'const') return a.v ? b : ZERO;
    if (b.kind === 'const') return b.v ? a : ZERO;
    if (same(a, b)) return a;
    return this.gate('AND', a, b);
  }

  or(a: Signal, b: Signal): Signal {
    if (a.kind === 'const') return a.v ? ONE : b;
    if (b.kind === 'const') return b.v ? ONE : a;
    if (same(a, b)) return a;
    return this.gate('OR', a, b);
  }

  xor(a: Signal, b: Signal): Signal {
    if (a.kind === 'const') return a.v ? this.not(b) : b;
    if (b.kind === 'const') return b.v ? this.not(a) : a;
    if (same(a, b)) return ZERO;
    return this.gate('XOR', a, b);
  }
}

interface Operand {
  kind: 'C' | 'A' | 'port' | 'bit' | 'nbit' | 'imm';
  /** port: 0-3. imm: the value. */
  n?: number;
  /** bit / nbit: normalized bit name. */
  bit?: string;
}

function parseNumber(text: string): number | null {
  const t = text.trim().toUpperCase();
  let m: RegExpMatchArray | null;
  if ((m = t.match(/^0X([0-9A-F]+)$/))) return parseInt(m[1], 16);
  if ((m = t.match(/^([0-9][0-9A-F]*)H$/))) return parseInt(m[1], 16);
  if ((m = t.match(/^([01]+)B$/))) return parseInt(m[1], 2);
  if ((m = t.match(/^([0-9]+)D?$/))) return parseInt(m[1], 10);
  return null;
}

const hex2 = (n: number) => n.toString(16).toUpperCase().padStart(2, '0') + 'H';

/** Normalize a bit operand to P1.0, ACC.3 or a bit address like 05H. */
function parseBit(text: string): string | null {
  const t = text.trim().toUpperCase();
  let m: RegExpMatchArray | null;
  if ((m = t.match(/^P([0-3])\.([0-7])$/))) return `P${m[1]}.${m[2]}`;
  if ((m = t.match(/^(?:ACC|A|E0H|0E0H)\.([0-7])$/))) return `ACC.${m[1]}`;
  if ((m = t.match(/^(.+)\.([0-7])$/))) {
    // Bit-addressable RAM byte 20H-2FH, e.g. 20H.3
    const byte = parseNumber(m[1]);
    if (byte !== null && byte >= 0x20 && byte <= 0x2f) return hex2((byte - 0x20) * 8 + Number(m[2]));
    return null;
  }
  const n = parseNumber(t);
  if (n !== null && n >= 0 && n <= 0x7f) return hex2(n);
  return null;
}

function parseOperand(text: string): Operand | null {
  const t = text.trim().toUpperCase();
  if (t === 'C') return { kind: 'C' };
  if (t === 'A' || t === 'ACC') return { kind: 'A' };
  let m: RegExpMatchArray | null;
  if ((m = t.match(/^P([0-3])$/))) return { kind: 'port', n: Number(m[1]) };
  if (t.startsWith('#')) {
    const n = parseNumber(t.slice(1));
    return n === null || n > 0xff ? null : { kind: 'imm', n };
  }
  if (t.startsWith('/')) {
    const bit = parseBit(t.slice(1));
    return bit ? { kind: 'nbit', bit } : null;
  }
  const bit = parseBit(t);
  return bit ? { kind: 'bit', bit } : null;
}

const JUMPS = new Set(['SJMP', 'LJMP', 'AJMP', 'JMP']);

export function asmToCircuit(code: string): ConvertResult<PlacedCircuit> {
  const errors: ConvertIssue[] = [];
  const notes: string[] = [];
  const b = new Builder();

  let C: Signal = ZERO;
  const A: Signal[] = Array(8).fill(ZERO);
  const bits = new Map<string, Signal>();
  const inputs: string[] = [];
  const outputs: string[] = [];
  const uninitialized = new Set<string>();

  const read = (bit: string): Signal => {
    const acc = bit.match(/^ACC\.(\d)$/);
    if (acc) return A[Number(acc[1])];
    const known = bits.get(bit);
    if (known) return known;
    if (PORT_PIN.test(bit)) {
      const id = b.add('SWITCH', `in_${bit.replace('.', '_')}`);
      b.labels.set(id, bit);
      inputs.push(bit);
      const s: Signal = { kind: 'net', part: id, pin: 'Q' };
      bits.set(bit, s);
      return s;
    }
    uninitialized.add(bit);
    return ZERO;
  };

  const write = (bit: string, s: Signal) => {
    const acc = bit.match(/^ACC\.(\d)$/);
    if (acc) {
      A[Number(acc[1])] = s;
      return;
    }
    bits.set(bit, s);
    if (PORT_PIN.test(bit) && !outputs.includes(bit)) outputs.push(bit);
  };

  const readByte = (op: Operand): Signal[] | null => {
    if (op.kind === 'A') return [...A];
    if (op.kind === 'port') return Array.from({ length: 8 }, (_, i) => read(`P${op.n}.${i}`));
    if (op.kind === 'imm') return Array.from({ length: 8 }, (_, i) => ((op.n! >> i) & 1 ? ONE : ZERO));
    return null;
  };

  // Collect instructions first so a final loop jump can be recognized.
  const lines = code.split(/\r?\n/);
  const instrs: { line: number; mnemonic: string; ops: string[] }[] = [];
  const labels = new Set<string>();
  for (let i = 0; i < lines.length; i++) {
    let text = lines[i].replace(/;.*$/, '').trim();
    const label = text.match(/^([A-Za-z_]\w*)\s*:/);
    if (label) {
      labels.add(label[1].toUpperCase());
      text = text.slice(label[0].length).trim();
    }
    if (!text) continue;
    const [mnemonic, ...rest] = text.split(/\s+/);
    const opText = rest.join(' ');
    instrs.push({
      line: i + 1,
      mnemonic: mnemonic.toUpperCase(),
      ops: opText ? opText.split(',').map((o) => o.trim()) : [],
    });
  }

  for (let idx = 0; idx < instrs.length; idx++) {
    const { line, mnemonic, ops } = instrs[idx];
    const fail = (message: string) => errors.push({ line, message });
    const unsupported = () =>
      fail(`"${mnemonic} ${ops.join(', ')}" has no gate equivalent here`);

    if (mnemonic === 'NOP') continue;
    if (mnemonic === 'ORG') continue;
    if (mnemonic === 'END') break;

    if (JUMPS.has(mnemonic)) {
      const target = (ops[0] ?? '').toUpperCase();
      const isLast = instrs.slice(idx + 1).every((x) => x.mnemonic === 'END' || x.mnemonic === 'NOP');
      if (isLast && (target === '$' || labels.has(target))) {
        notes.push(`Line ${line}: the closing jump is treated as "repeat forever"; a circuit does that by itself.`);
        continue;
      }
      fail('Jumps and loops cannot be turned into gates (only one jump back at the very end is allowed)');
      continue;
    }

    const parsed = ops.map(parseOperand);
    if (parsed.some((p) => p === null)) {
      const bad = ops.find((o) => parseOperand(o) === null)!.trim().toUpperCase();
      if (/^(R[0-7]|@R[01]|B|DPTR|SP)$/.test(bad)) {
        fail(`Register ${bad} has no gate equivalent. Use bits (C, P1.0, 00H) or ports (A, P1) instead`);
      } else {
        fail(`"${bad}" is not a bit, port or value the converter understands`);
      }
      continue;
    }
    const [x, y] = parsed as Operand[];

    switch (mnemonic) {
      case 'MOV': {
        if (ops.length !== 2) {
          fail('MOV needs 2 operands');
          break;
        }
        if (x.kind === 'C' && y.kind === 'bit') C = read(y.bit!);
        else if (x.kind === 'bit' && y.kind === 'C') write(x.bit!, C);
        else if (x.kind === 'A' && (y.kind === 'port' || y.kind === 'imm')) {
          readByte(y)!.forEach((s, i) => (A[i] = s));
        } else if (x.kind === 'port' && (y.kind === 'A' || y.kind === 'imm')) {
          readByte(y)!.forEach((s, i) => write(`P${x.n}.${i}`, s));
        } else unsupported();
        break;
      }
      case 'ANL':
      case 'ORL':
      case 'XRL': {
        if (ops.length !== 2) {
          fail(`${mnemonic} needs 2 operands`);
          break;
        }
        const op =
          mnemonic === 'ANL'
            ? b.and.bind(b)
            : mnemonic === 'ORL'
              ? b.or.bind(b)
              : b.xor.bind(b);
        if (x.kind === 'C' && mnemonic !== 'XRL' && (y.kind === 'bit' || y.kind === 'nbit')) {
          const v = read(y.bit!);
          C = op(C, y.kind === 'nbit' ? b.not(v) : v);
        } else if (x.kind === 'A' && (y.kind === 'port' || y.kind === 'imm')) {
          const other = readByte(y)!;
          for (let i = 0; i < 8; i++) A[i] = op(A[i], other[i]);
        } else unsupported();
        break;
      }
      case 'CPL':
      case 'CLR':
      case 'SETB': {
        if (ops.length !== 1) {
          fail(`${mnemonic} needs 1 operand`);
          break;
        }
        const apply = (s: Signal) => (mnemonic === 'CPL' ? b.not(s) : mnemonic === 'CLR' ? ZERO : ONE);
        if (x.kind === 'C') C = apply(C);
        else if (x.kind === 'bit') write(x.bit!, apply(mnemonic === 'CPL' ? read(x.bit!) : ZERO));
        else if (x.kind === 'A' && mnemonic !== 'SETB') {
          for (let i = 0; i < 8; i++) A[i] = apply(A[i]);
        } else unsupported();
        break;
      }
      default:
        unsupported();
    }
  }

  for (const bit of Array.from(uninitialized)) {
    notes.push(`Bit ${bit} is read before it is written, so it is taken as 0.`);
  }
  if (errors.length) return { errors, notes };
  if (outputs.length === 0) {
    return {
      errors: [{ message: 'The code never writes a port pin (for example MOV P2.0, C), so there is nothing to show.' }],
      notes,
    };
  }

  // Outputs: one LED per written port pin, fed by its final value.
  let constIds: Record<0 | 1, string | undefined> = { 0: undefined, 1: undefined };
  for (const bit of outputs) {
    const id = b.add('LED', `out_${bit.replace('.', '_')}`);
    b.labels.set(id, bit);
    let s = bits.get(bit)!;
    if (s.kind === 'const') {
      const v = s.v;
      if (!constIds[v]) {
        constIds = { ...constIds, [v]: b.add('CONST', `const_${v}`) };
        b.values.set(constIds[v]!, v);
      }
      s = { kind: 'net', part: constIds[v]!, pin: 'Q' };
    }
    b.wire(s, id, 'A');
  }

  simplify(b);
  return { result: layout(b, inputs), errors, notes };
}

/** Merge gate patterns into the gate types a person would draw, then drop dead parts. */
function simplify(b: Builder) {
  const fanout = (part: string) => b.wires.filter((w) => w.from.part === part).length;
  const inputOf = (part: string, pin: string) => b.wires.find((w) => w.to.part === part && w.to.pin === pin)?.from;
  const sig = (f: { part: string; pin: string } | undefined) => (f ? `${f.part}.${f.pin}` : '');

  // OR(AND(p, NOT q), AND(q, NOT p))  ->  XOR(p, q)
  for (const [id, type] of Array.from(b.types)) {
    if (type !== 'OR') continue;
    const g1 = inputOf(id, 'A');
    const g2 = inputOf(id, 'B');
    if (!g1 || !g2 || b.types.get(g1.part) !== 'AND' || b.types.get(g2.part) !== 'AND') continue;
    if (fanout(g1.part) !== 1 || fanout(g2.part) !== 1) continue;
    const forms = (g: string) => {
      const a = inputOf(g, 'A');
      const c = inputOf(g, 'B');
      const out: { plain: string; neg: string; plainRef: { part: string; pin: string } }[] = [];
      for (const [p, n] of [
        [a, c],
        [c, a],
      ]) {
        if (p && n && b.types.get(n.part) === 'NOT') {
          const src = inputOf(n.part, 'A');
          if (src) out.push({ plain: sig(p), neg: sig(src), plainRef: p });
        }
      }
      return out;
    };
    let match: [{ part: string; pin: string }, { part: string; pin: string }] | null = null;
    for (const f1 of forms(g1.part)) {
      for (const f2 of forms(g2.part)) {
        // OR(C, t) puts the second AND first, so swap back to keep A and B in source order.
        if (f1.plain === f2.neg && f1.neg === f2.plain) match = [f2.plainRef, f1.plainRef];
      }
    }
    if (!match) continue;
    b.types.set(id, 'XOR');
    b.wires = b.wires.filter((w) => w.to.part !== id);
    b.wires.push({ from: match[0], to: { part: id, pin: 'A' } });
    b.wires.push({ from: match[1], to: { part: id, pin: 'B' } });
  }

  dropDead(b);

  // NOT(AND) -> NAND, NOT(OR) -> NOR, NOT(XOR) -> XNOR
  const inverted: Partial<Record<PartType, PartType>> = { AND: 'NAND', OR: 'NOR', XOR: 'XNOR' };
  for (const [id, type] of Array.from(b.types)) {
    if (type !== 'NOT') continue;
    const src = inputOf(id, 'A');
    if (!src) continue;
    const merged = inverted[b.types.get(src.part)!];
    if (!merged || fanout(src.part) !== 1) continue;
    b.types.set(src.part, merged);
    b.wires = b.wires
      .filter((w) => w.to.part !== id)
      .map((w) => (w.from.part === id ? { ...w, from: { part: src.part, pin: 'Y' } } : w));
    b.types.delete(id);
  }

  dropDead(b);
}

/** Remove gates whose output goes nowhere, repeatedly. Switches, constants and LEDs stay. */
function dropDead(b: Builder) {
  const keep = new Set<PartType>(['SWITCH', 'LED', 'CONST']);
  let changed = true;
  while (changed) {
    changed = false;
    for (const [id, type] of Array.from(b.types)) {
      if (keep.has(type)) continue;
      if (!b.wires.some((w) => w.from.part === id)) {
        b.types.delete(id);
        b.wires = b.wires.filter((w) => w.to.part !== id);
        changed = true;
      }
    }
  }
}

/** Columns by logic depth, rows in creation order. */
function layout(b: Builder, inputOrder: string[]): PlacedCircuit {
  const depth = new Map<string, number>();
  const depthOf = (id: string): number => {
    const known = depth.get(id);
    if (known !== undefined) return known;
    const sources = b.wires.filter((w) => w.to.part === id).map((w) => w.from.part);
    const d = sources.length ? 1 + Math.max(...sources.map(depthOf)) : 0;
    depth.set(id, d);
    return d;
  };
  const ids = Array.from(b.types.keys());
  const maxGate = Math.max(0, ...ids.filter((id) => b.types.get(id) !== 'LED').map(depthOf));

  const columns = new Map<number, string[]>();
  const sorted = [...ids].sort((x, y) => {
    const lx = b.labels.get(x);
    const ly = b.labels.get(y);
    if (b.types.get(x) === 'SWITCH' && b.types.get(y) === 'SWITCH') {
      return inputOrder.indexOf(lx!) - inputOrder.indexOf(ly!);
    }
    return 0;
  });
  for (const id of sorted) {
    const col = b.types.get(id) === 'LED' ? maxGate + 1 : depthOf(id);
    if (!columns.has(col)) columns.set(col, []);
    columns.get(col)!.push(id);
  }

  const parts: PlacedPart[] = [];
  for (const [col, list] of Array.from(columns)) {
    list.forEach((id, row) => {
      const part: PlacedPart = { id, type: b.types.get(id)!, x: col * 230, y: row * 140 };
      const label = b.labels.get(id);
      if (label) part.label = label;
      const value = b.values.get(id);
      if (value !== undefined) part.value = value;
      else if (part.type === 'SWITCH') part.value = 0;
      parts.push(part);
    });
  }
  return { parts, wires: b.wires };
}
