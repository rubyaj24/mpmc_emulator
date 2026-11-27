import { describe, expect, it } from 'vitest';
import { Circuit } from './circuit';
import type { Netlist, PartType } from './types';

const wire = (from: string, to: string) => {
  const [fp, fpin] = from.split('.');
  const [tp, tpin] = to.split('.');
  return { from: { part: fp, pin: fpin }, to: { part: tp, pin: tpin } };
};

function gateOutput(type: PartType, a: 0 | 1, b: 0 | 1) {
  const c = new Circuit({
    parts: [
      { id: 'a', type: 'SWITCH', value: a },
      { id: 'b', type: 'SWITCH', value: b },
      { id: 'g', type: type },
    ],
    wires: [wire('a.Q', 'g.A'), wire('b.Q', 'g.B')],
  });
  return c.get('g', 'Y');
}

describe('gates', () => {
  const table: Record<string, number[]> = {
    // outputs for inputs 00, 01, 10, 11
    AND: [0, 0, 0, 1],
    OR: [0, 1, 1, 1],
    NAND: [1, 1, 1, 0],
    NOR: [1, 0, 0, 0],
    XOR: [0, 1, 1, 0],
    XNOR: [1, 0, 0, 1],
  };
  for (const [type, expected] of Object.entries(table)) {
    it(`${type} truth table`, () => {
      const got = [
        gateOutput(type as PartType, 0, 0),
        gateOutput(type as PartType, 0, 1),
        gateOutput(type as PartType, 1, 0),
        gateOutput(type as PartType, 1, 1),
      ];
      expect(got).toEqual(expected);
    });
  }

  it('NOT inverts and responds to switch changes', () => {
    const c = new Circuit({
      parts: [
        { id: 's', type: 'SWITCH', value: 0 },
        { id: 'n', type: 'NOT' },
        { id: 'l', type: 'LED' },
      ],
      wires: [wire('s.Q', 'n.A'), wire('n.Y', 'l.A')],
    });
    expect(c.getInput('l', 'A')).toBe(1);
    c.setSwitch('s', true);
    expect(c.getInput('l', 'A')).toBe(0);
  });
});

describe('sequential parts', () => {
  it('D flip-flop samples D on the rising edge only', () => {
    const c = new Circuit({
      parts: [
        { id: 'd', type: 'SWITCH', value: 1 },
        { id: 'clk', type: 'CLOCK' },
        { id: 'ff', type: 'DFF' },
      ],
      wires: [wire('d.Q', 'ff.D'), wire('clk.Q', 'ff.CLK')],
    });
    expect(c.get('ff', 'Q')).toBe(0);
    c.toggleClocks(); // rising edge
    expect(c.get('ff', 'Q')).toBe(1);
    c.setSwitch('d', false);
    expect(c.get('ff', 'Q')).toBe(1); // D change alone does nothing
    c.toggleClocks(); // falling edge
    expect(c.get('ff', 'Q')).toBe(1);
    c.toggleClocks(); // rising edge
    expect(c.get('ff', 'Q')).toBe(0);
    expect(c.get('ff', 'QN')).toBe(1);
  });

  it('4-bit counter counts clock pulses and wraps at 16', () => {
    const c = new Circuit({
      parts: [
        { id: 'clk', type: 'CLOCK' },
        { id: 'cnt', type: 'COUNTER4' },
      ],
      wires: [wire('clk.Q', 'cnt.CLK')],
    });
    const value = () =>
      c.get('cnt', 'Q0') | (c.get('cnt', 'Q1') << 1) | (c.get('cnt', 'Q2') << 2) | (c.get('cnt', 'Q3') << 3);
    for (let i = 1; i <= 5; i++) c.pulse();
    expect(value()).toBe(5);
    for (let i = 0; i < 11; i++) c.pulse();
    expect(value()).toBe(0);
  });

  it('counter reset input clears the count', () => {
    const c = new Circuit({
      parts: [
        { id: 'clk', type: 'CLOCK' },
        { id: 'rst', type: 'SWITCH', value: 0 },
        { id: 'cnt', type: 'COUNTER4' },
      ],
      wires: [wire('clk.Q', 'cnt.CLK'), wire('rst.Q', 'cnt.RST')],
    });
    c.pulse();
    c.pulse();
    expect(c.get('cnt', 'Q1')).toBe(1);
    c.setSwitch('rst', true);
    c.pulse();
    expect(c.get('cnt', 'Q0') + c.get('cnt', 'Q1')).toBe(0);
  });

  it('ripple counter built from toggle flip-flops divides the clock', () => {
    // Each DFF has QN fed back to D, and the next stage is clocked by QN.
    const c = new Circuit({
      parts: [
        { id: 'clk', type: 'CLOCK' },
        { id: 'f0', type: 'DFF' },
        { id: 'f1', type: 'DFF' },
      ],
      wires: [
        wire('clk.Q', 'f0.CLK'),
        wire('f0.QN', 'f0.D'),
        wire('f0.QN', 'f1.CLK'),
        wire('f1.QN', 'f1.D'),
      ],
    });
    const seen: number[] = [];
    for (let i = 0; i < 4; i++) {
      c.pulse();
      seen.push(c.get('f0', 'Q') | (c.get('f1', 'Q') << 1));
    }
    expect(seen).toEqual([1, 2, 3, 0]);
  });
});

describe('robustness', () => {
  it('reads 0 for parts the circuit does not know instead of throwing', () => {
    const c = new Circuit({ parts: [{ id: 'n', type: 'NOT' }], wires: [] });
    expect(c.getInput('missing', 'A')).toBe(0);
    expect(c.get('missing', 'Y')).toBe(0);
  });

  it('flags a ring oscillator as unstable instead of hanging', () => {
    const c = new Circuit({
      parts: [{ id: 'n', type: 'NOT' }],
      wires: [wire('n.Y', 'n.A')],
    });
    expect(c.unstable).toBe(true);
  });

  it('rejects two drivers on one input and unknown pins', () => {
    const base: Netlist = {
      parts: [
        { id: 'a', type: 'SWITCH' },
        { id: 'b', type: 'SWITCH' },
        { id: 'n', type: 'NOT' },
      ],
      wires: [wire('a.Q', 'n.A'), wire('b.Q', 'n.A')],
    };
    expect(() => new Circuit(base)).toThrow(/already has a driver/);
    expect(() => new Circuit({ ...base, wires: [wire('a.Q', 'n.Z')] })).toThrow(/no input/);
  });
});
