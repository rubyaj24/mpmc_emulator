import { describe, expect, it } from 'vitest';
import { Circuit } from '@/lib/sim/circuit';
import { PRESETS, toNetlist } from '@/components/playground/presets';
import { asmToCircuit } from './asmToCircuit';
import { circuitToAsm } from './circuitToAsm';
import type { PlacedCircuit } from './types';

/** Output pin -> level for every combination of the named input pins. */
function behaviour(circuit: PlacedCircuit, inputPins: string[], outputPins: string[]) {
  const sim = new Circuit(circuit);
  const switchFor = (pin: string) => circuit.parts.find((p) => p.type === 'SWITCH' && p.label === pin);
  const ledFor = (pin: string) => circuit.parts.find((p) => p.type === 'LED' && p.label === pin);
  const rows: string[] = [];
  for (let i = 0; i < 1 << inputPins.length; i++) {
    inputPins.forEach((pin, j) => {
      const sw = switchFor(pin);
      if (sw) sim.setSwitch(sw.id, ((i >> j) & 1) === 1);
    });
    rows.push(outputPins.map((pin) => sim.getInput(ledFor(pin)!.id, 'A')).join(''));
  }
  return rows;
}

const types = (c: PlacedCircuit) =>
  c.parts
    .map((p) => p.type)
    .filter((t) => t !== 'SWITCH' && t !== 'LED')
    .sort();

describe('asmToCircuit', () => {
  it('turns bit code into a switch -> AND -> LED circuit', () => {
    const r = asmToCircuit('MOV C, P1.0\nANL C, P1.1\nMOV P2.0, C');
    expect(r.errors).toEqual([]);
    const c = r.result!;
    expect(types(c)).toEqual(['AND']);
    expect(c.parts.filter((p) => p.type === 'SWITCH').map((p) => p.label)).toEqual(['P1.0', 'P1.1']);
    expect(behaviour(c, ['P1.0', 'P1.1'], ['P2.0'])).toEqual(['0', '0', '0', '1']);
  });

  it('handles inverted operands, CPL and RAM bits', () => {
    // P2.0 = NOT(P1.0 OR NOT P1.1)
    const r = asmToCircuit(`
      MOV C, P1.0
      ORL C, /P1.1
      CPL C
      MOV 20H.0, C   ; keep it in RAM
      MOV C, 00H
      MOV P2.0, C
    `);
    expect(r.errors).toEqual([]);
    expect(behaviour(r.result!, ['P1.0', 'P1.1'], ['P2.0'])).toEqual(['0', '0', '1', '0']);
  });

  it('expands byte operations into 8 parallel gates', () => {
    const r = asmToCircuit('MOV A, P1\nANL A, P3\nMOV P2, A');
    expect(r.errors).toEqual([]);
    expect(types(r.result!)).toEqual(Array(8).fill('AND'));
  });

  it('folds constants instead of drawing useless gates', () => {
    const r = asmToCircuit('MOV A, P1\nANL A, #0FH\nXRL A, #01H\nMOV P2, A');
    expect(r.errors).toEqual([]);
    const c = r.result!;
    // bit 0 inverted, bits 1-3 pass through, bits 4-7 are constant 0
    expect(types(c)).toEqual(['CONST', 'NOT']);
    const sim = new Circuit(c);
    const led = (pin: string) => sim.getInput(c.parts.find((p) => p.label === pin && p.type === 'LED')!.id, 'A');
    expect([0, 1, 2, 3, 4, 7].map((i) => led(`P2.${i}`))).toEqual([1, 0, 0, 0, 0, 0]);
  });

  it('recognizes the XOR and inverted-gate patterns', () => {
    const r = asmToCircuit(`
      MOV C, P1.0
      ANL C, /P1.1
      MOV 00H, C
      MOV C, P1.1
      ANL C, /P1.0
      ORL C, 00H
      CPL C
      MOV P2.0, C
    `);
    expect(r.errors).toEqual([]);
    expect(types(r.result!)).toEqual(['XNOR']);
  });

  it('accepts a closing loop jump but reports other jumps and instructions by line', () => {
    const ok = asmToCircuit('LOOP: MOV C, P1.0\nMOV P2.0, C\nSJMP LOOP');
    expect(ok.errors).toEqual([]);
    expect(ok.notes.join(' ')).toMatch(/repeat forever/);

    const bad = asmToCircuit('MOV C, P1.0\nJC SKIP\nADD A, #1\nMOV P2.0, C\nSKIP: SJMP SKIP');
    expect(bad.result).toBeUndefined();
    expect(bad.errors.map((e) => e.line)).toEqual([2, 3]);
  });

  it('explains that registers cannot become gates', () => {
    const r = asmToCircuit('MOV A, #10H\nMOV R0, #20H\nADD A, R0');
    expect(r.errors[0]).toEqual({ line: 2, message: expect.stringMatching(/Register R0 has no gate equivalent/) });
    expect(r.errors[1].line).toBe(3);
  });

  it('asks for an output when nothing is written', () => {
    expect(asmToCircuit('MOV C, P1.0').errors[0].message).toMatch(/never writes a port pin/);
  });
});

describe('circuitToAsm', () => {
  it('writes readable bit code for an AND gate', () => {
    const preset = PRESETS.find((p) => p.name === 'AND gate')!;
    const placed: PlacedCircuit = {
      parts: toNetlist(preset.nodes, preset.edges).parts.map((p, i) => ({
        ...p,
        x: preset.nodes[i].position.x,
        y: preset.nodes[i].position.y,
      })),
      wires: toNetlist(preset.nodes, preset.edges).wires,
    };
    const r = circuitToAsm(placed);
    expect(r.errors).toEqual([]);
    expect(r.result!.code).toContain('MOV C, P1.0\n    ANL C, P1.1\n    MOV 00H, C');
    expect(r.result!.code).toContain('MOV P2.0, C');
    expect(r.result!.pins).toEqual({ a: 'P1.0', b: 'P1.1', l: 'P2.0' });
  });

  it('refuses parts and loops it cannot express', () => {
    const counter = PRESETS.find((p) => p.name === 'Counter with LEDs')!;
    const placed = (preset: typeof counter): PlacedCircuit => ({
      parts: preset.nodes.map((n) => ({ id: n.id, type: n.data.partType, value: n.data.value, x: n.position.x, y: n.position.y })),
      wires: toNetlist(preset.nodes, preset.edges).wires,
    });
    expect(circuitToAsm(placed(counter)).errors[0].message).toMatch(/cannot be turned into 8051/);
    const latch = PRESETS.find((p) => p.name === 'SR latch (NOR)')!;
    expect(circuitToAsm(placed(latch)).errors[0].message).toMatch(/feedback loop/);
  });
});

describe('round trips keep behaviour', () => {
  const combinational = [
    'AND gate',
    'Half adder',
    'Full adder',
    'XOR from NAND gates',
    '2-to-1 multiplexer',
    'Majority voter',
    'Even parity generator',
  ];

  for (const name of combinational) {
    it(`${name}: circuit -> code -> circuit`, () => {
      const preset = PRESETS.find((p) => p.name === name)!;
      const original: PlacedCircuit = {
        parts: preset.nodes.map((n) => ({
          id: n.id,
          type: n.data.partType,
          value: n.data.value,
          x: n.position.x,
          y: n.position.y,
        })),
        wires: toNetlist(preset.nodes, preset.edges).wires,
      };
      const toCode = circuitToAsm(original);
      expect(toCode.errors).toEqual([]);
      const { code, pins } = toCode.result!;
      // Give the original the pins the converter chose so both sides can be compared.
      original.parts.forEach((p) => {
        if (pins[p.id]) p.label = pins[p.id];
      });
      const inputs = original.parts.filter((p) => p.type === 'SWITCH').map((p) => p.label!);
      const outputs = original.parts.filter((p) => p.type === 'LED').map((p) => p.label!);

      const back = asmToCircuit(code);
      expect(back.errors).toEqual([]);
      expect(behaviour(back.result!, inputs, outputs)).toEqual(behaviour(original, inputs, outputs));
    });
  }

  it('keeps gate types for a single gate of each kind', () => {
    for (const type of ['AND', 'OR', 'NAND', 'NOR', 'XOR', 'XNOR'] as const) {
      const c: PlacedCircuit = {
        parts: [
          { id: 'a', type: 'SWITCH', label: 'P1.0', x: 0, y: 0 },
          { id: 'b', type: 'SWITCH', label: 'P1.1', x: 0, y: 100 },
          { id: 'g', type, x: 200, y: 0 },
          { id: 'l', type: 'LED', label: 'P2.0', x: 400, y: 0 },
        ],
        wires: [
          { from: { part: 'a', pin: 'Q' }, to: { part: 'g', pin: 'A' } },
          { from: { part: 'b', pin: 'Q' }, to: { part: 'g', pin: 'B' } },
          { from: { part: 'g', pin: 'Y' }, to: { part: 'l', pin: 'A' } },
        ],
      };
      const back = asmToCircuit(circuitToAsm(c).result!.code);
      expect(types(back.result!), type).toEqual([type]);
    }
  });

  it('code -> circuit -> code -> circuit is stable', () => {
    const src = 'MOV C, P1.0\nANL C, P1.1\nCPL C\nMOV P2.0, C\nMOV C, P1.0\nORL C, P1.2\nMOV P2.1, C';
    const first = asmToCircuit(src).result!;
    const second = asmToCircuit(circuitToAsm(first).result!.code).result!;
    expect(types(second)).toEqual(types(first));
    const pins = ['P1.0', 'P1.1', 'P1.2'];
    expect(behaviour(second, pins, ['P2.0', 'P2.1'])).toEqual(behaviour(first, pins, ['P2.0', 'P2.1']));
  });
});
