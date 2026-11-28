import type { Edge } from '@xyflow/react';
import type { PartNodeType } from './PartNode';
import type { Netlist, PartType } from '@/lib/sim/types';

const node = (id: string, partType: PartType, x: number, y: number, value?: 0 | 1): PartNodeType => ({
  id,
  type: 'part',
  position: { x, y },
  data: value === undefined ? { partType } : { partType, value },
});

/** Wire written as "part.PIN" -> "part.PIN". */
const edge = (from: string, to: string): Edge => {
  const [source, sourceHandle] = from.split('.');
  const [target, targetHandle] = to.split('.');
  return { id: `${from}-${to}`, source, sourceHandle, target, targetHandle };
};

/** Convert canvas nodes and wires into the simulator's netlist. */
export function toNetlist(nodes: PartNodeType[], edges: Edge[]): Netlist {
  return {
    parts: nodes.map((n) => ({
      id: n.id,
      type: n.data.partType,
      value: n.data.value,
      ...(n.data.label ? { label: n.data.label } : {}),
    })),
    wires: edges.map((e) => ({
      from: { part: e.source, pin: e.sourceHandle ?? '' },
      to: { part: e.target, pin: e.targetHandle ?? '' },
    })),
  };
}

export interface Preset {
  name: string;
  description: string;
  nodes: PartNodeType[];
  edges: Edge[];
}

export const PRESETS: Preset[] = [
  {
    name: 'Counter with LEDs',
    description: 'A 4-bit counter shows the clock count in binary. Turn on RST to clear it.',
    nodes: [
      node('clk', 'CLOCK', 0, 80),
      node('rst', 'SWITCH', 0, 220, 0),
      node('cnt', 'COUNTER4', 220, 80),
      node('l0', 'LED', 450, 0),
      node('l1', 'LED', 450, 110),
      node('l2', 'LED', 450, 220),
      node('l3', 'LED', 450, 330),
    ],
    edges: [
      edge('clk.Q', 'cnt.CLK'),
      edge('rst.Q', 'cnt.RST'),
      edge('cnt.Q0', 'l0.A'),
      edge('cnt.Q1', 'l1.A'),
      edge('cnt.Q2', 'l2.A'),
      edge('cnt.Q3', 'l3.A'),
    ],
  },
  {
    name: 'AND gate',
    description: 'The LED lights only when both switches are on.',
    nodes: [
      node('a', 'SWITCH', 0, 0, 0),
      node('b', 'SWITCH', 0, 130, 0),
      node('g', 'AND', 220, 60),
      node('l', 'LED', 430, 60),
    ],
    edges: [edge('a.Q', 'g.A'), edge('b.Q', 'g.B'), edge('g.Y', 'l.A')],
  },
  {
    name: 'Half adder',
    description: 'Adds two bits. XOR gives the sum and AND gives the carry.',
    nodes: [
      node('a', 'SWITCH', 0, 0, 0),
      node('b', 'SWITCH', 0, 160, 0),
      node('xor', 'XOR', 230, 0),
      node('and', 'AND', 230, 160),
      node('sum', 'LED', 460, 0),
      node('carry', 'LED', 460, 160),
    ],
    edges: [
      edge('a.Q', 'xor.A'),
      edge('b.Q', 'xor.B'),
      edge('a.Q', 'and.A'),
      edge('b.Q', 'and.B'),
      edge('xor.Y', 'sum.A'),
      edge('and.Y', 'carry.A'),
    ],
  },
  {
    name: 'Full adder',
    description: 'Adds A, B and a carry-in. Two half adders plus an OR gate for the carry-out.',
    nodes: [
      node('a', 'SWITCH', 0, 0, 0),
      node('b', 'SWITCH', 0, 130, 0),
      node('cin', 'SWITCH', 0, 260, 0),
      node('x1', 'XOR', 220, 0),
      node('x2', 'XOR', 440, 60),
      node('a1', 'AND', 220, 300),
      node('a2', 'AND', 440, 200),
      node('or', 'OR', 660, 260),
      node('sum', 'LED', 660, 60),
      node('cout', 'LED', 880, 260),
    ],
    edges: [
      edge('a.Q', 'x1.A'),
      edge('b.Q', 'x1.B'),
      edge('x1.Y', 'x2.A'),
      edge('cin.Q', 'x2.B'),
      edge('a.Q', 'a1.A'),
      edge('b.Q', 'a1.B'),
      edge('x1.Y', 'a2.A'),
      edge('cin.Q', 'a2.B'),
      edge('a2.Y', 'or.A'),
      edge('a1.Y', 'or.B'),
      edge('x2.Y', 'sum.A'),
      edge('or.Y', 'cout.A'),
    ],
  },
  {
    name: 'XOR from NAND gates',
    description: 'NAND is universal: four NAND gates behave exactly like one XOR.',
    nodes: [
      node('a', 'SWITCH', 0, 0, 0),
      node('b', 'SWITCH', 0, 260, 0),
      node('n1', 'NAND', 220, 130),
      node('n2', 'NAND', 440, 0),
      node('n3', 'NAND', 440, 260),
      node('n4', 'NAND', 660, 130),
      node('l', 'LED', 880, 130),
    ],
    edges: [
      edge('a.Q', 'n1.A'),
      edge('b.Q', 'n1.B'),
      edge('a.Q', 'n2.A'),
      edge('n1.Y', 'n2.B'),
      edge('n1.Y', 'n3.A'),
      edge('b.Q', 'n3.B'),
      edge('n2.Y', 'n4.A'),
      edge('n3.Y', 'n4.B'),
      edge('n4.Y', 'l.A'),
    ],
  },
  {
    name: '2-to-1 multiplexer',
    description: 'S picks the input: the LED follows A when S is off and B when S is on.',
    nodes: [
      node('a', 'SWITCH', 0, 0, 1),
      node('s', 'SWITCH', 0, 150, 0),
      node('b', 'SWITCH', 0, 300, 0),
      node('ns', 'NOT', 220, 110),
      node('g1', 'AND', 440, 0),
      node('g2', 'AND', 440, 260),
      node('or', 'OR', 660, 130),
      node('l', 'LED', 880, 130),
    ],
    edges: [
      edge('s.Q', 'ns.A'),
      edge('a.Q', 'g1.A'),
      edge('ns.Y', 'g1.B'),
      edge('b.Q', 'g2.A'),
      edge('s.Q', 'g2.B'),
      edge('g1.Y', 'or.A'),
      edge('g2.Y', 'or.B'),
      edge('or.Y', 'l.A'),
    ],
  },
  {
    name: 'Majority voter',
    description: 'The LED lights when at least two of the three switches are on.',
    nodes: [
      node('a', 'SWITCH', 0, 0, 0),
      node('b', 'SWITCH', 0, 150, 0),
      node('c', 'SWITCH', 0, 300, 0),
      node('ab', 'AND', 230, 0),
      node('bc', 'AND', 230, 150),
      node('ac', 'AND', 230, 300),
      node('o1', 'OR', 460, 70),
      node('o2', 'OR', 680, 180),
      node('l', 'LED', 900, 180),
    ],
    edges: [
      edge('a.Q', 'ab.A'),
      edge('b.Q', 'ab.B'),
      edge('b.Q', 'bc.A'),
      edge('c.Q', 'bc.B'),
      edge('a.Q', 'ac.A'),
      edge('c.Q', 'ac.B'),
      edge('ab.Y', 'o1.A'),
      edge('bc.Y', 'o1.B'),
      edge('o1.Y', 'o2.A'),
      edge('ac.Y', 'o2.B'),
      edge('o2.Y', 'l.A'),
    ],
  },
  {
    name: 'Even parity generator',
    description: 'The parity LED lights when an odd number of switches are on, making the total even.',
    nodes: [
      node('a', 'SWITCH', 0, 0, 0),
      node('b', 'SWITCH', 0, 140, 0),
      node('c', 'SWITCH', 0, 280, 0),
      node('x1', 'XOR', 230, 60),
      node('x2', 'XOR', 460, 160),
      node('p', 'LED', 680, 160),
    ],
    edges: [
      edge('a.Q', 'x1.A'),
      edge('b.Q', 'x1.B'),
      edge('x1.Y', 'x2.A'),
      edge('c.Q', 'x2.B'),
      edge('x2.Y', 'p.A'),
    ],
  },
  {
    name: 'SR latch (NOR)',
    description:
      'A 1-bit memory from two cross-coupled NOR gates. S sets Q, R resets it, and with both off Q holds. Avoid S and R on together.',
    nodes: [
      node('s', 'SWITCH', 0, 0, 0),
      node('r', 'SWITCH', 0, 240, 0),
      // Q̄ gate first so the latch starts in the reset state (Q = 0).
      node('nqn', 'NOR', 240, 0),
      node('nq', 'NOR', 240, 240),
      node('q', 'LED', 480, 240),
      node('qn', 'LED', 480, 0),
    ],
    edges: [
      edge('s.Q', 'nqn.A'),
      edge('nq.Y', 'nqn.B'),
      edge('r.Q', 'nq.A'),
      edge('nqn.Y', 'nq.B'),
      edge('nq.Y', 'q.A'),
      edge('nqn.Y', 'qn.A'),
    ],
  },
  {
    name: 'Ripple counter (2 flip-flops)',
    description: 'Each D flip-flop toggles and clocks the next one, giving a 2-bit count.',
    nodes: [
      node('clk', 'CLOCK', 0, 60),
      node('f0', 'DFF', 200, 20),
      node('f1', 'DFF', 400, 20),
      node('l0', 'LED', 600, 0),
      node('l1', 'LED', 600, 110),
    ],
    edges: [
      edge('clk.Q', 'f0.CLK'),
      edge('f0.QN', 'f0.D'),
      edge('f0.QN', 'f1.CLK'),
      edge('f1.QN', 'f1.D'),
      edge('f0.Q', 'l0.A'),
      edge('f1.Q', 'l1.A'),
    ],
  },
  {
    name: 'Frequency divider',
    description: 'Each toggle flip-flop halves the frequency: compare the clock, ÷2 and ÷4 LEDs.',
    nodes: [
      node('clk', 'CLOCK', 0, 120),
      node('f0', 'DFF', 220, 120),
      node('f1', 'DFF', 440, 120),
      node('lclk', 'LED', 220, 0),
      node('l2', 'LED', 440, 0),
      node('l4', 'LED', 660, 120),
    ],
    edges: [
      edge('clk.Q', 'f0.CLK'),
      edge('clk.Q', 'lclk.A'),
      edge('f0.QN', 'f0.D'),
      edge('f0.Q', 'f1.CLK'),
      edge('f1.QN', 'f1.D'),
      edge('f0.Q', 'l2.A'),
      edge('f1.Q', 'l4.A'),
    ],
  },
  {
    name: 'Decade counter (0–9)',
    description: 'An AND gate spots 9 (Q3 and Q0 both 1) and resets the counter on the next pulse.',
    nodes: [
      node('clk', 'CLOCK', 0, 100),
      node('cnt', 'COUNTER4', 220, 100),
      node('nine', 'AND', 220, 320),
      node('l0', 'LED', 460, 0),
      node('l1', 'LED', 460, 110),
      node('l2', 'LED', 460, 220),
      node('l3', 'LED', 460, 330),
      node('l9', 'LED', 460, 440),
    ],
    edges: [
      edge('clk.Q', 'cnt.CLK'),
      edge('cnt.Q0', 'nine.A'),
      edge('cnt.Q3', 'nine.B'),
      edge('nine.Y', 'cnt.RST'),
      edge('cnt.Q0', 'l0.A'),
      edge('cnt.Q1', 'l1.A'),
      edge('cnt.Q2', 'l2.A'),
      edge('cnt.Q3', 'l3.A'),
      edge('nine.Y', 'l9.A'),
    ],
  },
];
