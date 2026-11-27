import { describe, expect, it } from 'vitest';
import { Circuit } from '@/lib/sim/circuit';
import { PRESETS, toNetlist } from './presets';

const build = (name: string) => {
  const preset = PRESETS.find((p) => p.name === name);
  if (!preset) throw new Error(`No preset ${name}`);
  return new Circuit(toNetlist(preset.nodes, preset.edges));
};

const led = (c: Circuit, id: string) => c.getInput(id, 'A');

/** Set each named switch, then return the circuit for reading. */
const setAll = (c: Circuit, values: Record<string, number>) => {
  for (const [id, v] of Object.entries(values)) c.setSwitch(id, v === 1);
  return c;
};

describe('presets', () => {
  it('every preset builds, settles and has unique ids', () => {
    for (const p of PRESETS) {
      const c = new Circuit(toNetlist(p.nodes, p.edges));
      expect(c.unstable, p.name).toBe(false);
      expect(new Set(p.edges.map((e) => e.id)).size, p.name).toBe(p.edges.length);
    }
  });

  it('half adder adds two bits', () => {
    const c = build('Half adder');
    for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
      setAll(c, { a, b });
      expect(led(c, 'sum') + 2 * led(c, 'carry')).toBe(a + b);
    }
  });

  it('full adder adds three bits', () => {
    const c = build('Full adder');
    for (let i = 0; i < 8; i++) {
      const a = (i >> 2) & 1, b = (i >> 1) & 1, cin = i & 1;
      setAll(c, { a, b, cin });
      expect(led(c, 'sum') + 2 * led(c, 'cout')).toBe(a + b + cin);
    }
  });

  it('NAND-built XOR matches XOR', () => {
    const c = build('XOR from NAND gates');
    for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
      setAll(c, { a, b });
      expect(led(c, 'l')).toBe(a ^ b);
    }
  });

  it('multiplexer follows A or B depending on S', () => {
    const c = build('2-to-1 multiplexer');
    for (let i = 0; i < 8; i++) {
      const a = (i >> 2) & 1, b = (i >> 1) & 1, s = i & 1;
      setAll(c, { a, b, s });
      expect(led(c, 'l')).toBe(s ? b : a);
    }
  });

  it('majority voter needs two of three', () => {
    const c = build('Majority voter');
    for (let i = 0; i < 8; i++) {
      const a = (i >> 2) & 1, b = (i >> 1) & 1, cc = i & 1;
      setAll(c, { a, b, c: cc });
      expect(led(c, 'l')).toBe(a + b + cc >= 2 ? 1 : 0);
    }
  });

  it('parity generator lights for an odd number of ones', () => {
    const c = build('Even parity generator');
    for (let i = 0; i < 8; i++) {
      const a = (i >> 2) & 1, b = (i >> 1) & 1, cc = i & 1;
      setAll(c, { a, b, c: cc });
      expect(led(c, 'p')).toBe(a ^ b ^ cc);
    }
  });

  it('SR latch sets, holds and resets', () => {
    const c = build('SR latch (NOR)');
    expect(led(c, 'q')).toBe(0);
    expect(led(c, 'qn')).toBe(1);
    c.setSwitch('s', true);
    expect(led(c, 'q')).toBe(1);
    c.setSwitch('s', false);
    expect(led(c, 'q')).toBe(1); // holds
    c.setSwitch('r', true);
    expect(led(c, 'q')).toBe(0);
    c.setSwitch('r', false);
    expect(led(c, 'q')).toBe(0); // holds
    expect(led(c, 'qn')).toBe(1);
  });

  it('frequency divider halves and quarters the clock', () => {
    const c = build('Frequency divider');
    const div2: number[] = [];
    const div4: number[] = [];
    for (let i = 0; i < 4; i++) {
      c.pulse();
      div2.push(led(c, 'l2'));
      div4.push(led(c, 'l4'));
    }
    expect(div2).toEqual([1, 0, 1, 0]);
    expect(div4).toEqual([1, 1, 0, 0]);
  });

  it('decade counter counts 0 to 9 and wraps', () => {
    const c = build('Decade counter (0–9)');
    const value = () =>
      led(c, 'l0') | (led(c, 'l1') << 1) | (led(c, 'l2') << 2) | (led(c, 'l3') << 3);
    const seen: number[] = [];
    for (let i = 0; i < 12; i++) {
      c.pulse();
      seen.push(value());
    }
    expect(seen).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2]);
    expect(led(c, 'l9')).toBe(0);
  });
});
