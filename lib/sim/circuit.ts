import { PARTS } from './parts';
import type { Level, Netlist, PartType } from './types';

const MAX_SETTLE = 100;

/**
 * Event-driven digital simulator. Combinational parts settle after every
 * change. Sequential parts (flip-flops, counters) update together on the
 * rising edge of their clock pin, sampling inputs from before the edge.
 * Unconnected inputs read 0.
 */
export class Circuit {
  private types = new Map<string, PartType>();
  private state = new Map<string, number>();
  /** part id -> input pin -> driving "part.pin" key */
  private drivers = new Map<string, Map<string, string>>();
  private outputs = new Map<string, Level>();
  private prevClock = new Map<string, Level>();
  /** True when the last settle did not converge (e.g. a ring oscillator). */
  unstable = false;

  constructor(netlist: Netlist) {
    for (const part of netlist.parts) {
      if (this.types.has(part.id)) throw new Error(`Duplicate part id: ${part.id}`);
      this.types.set(part.id, part.type);
      const settable = part.type === 'SWITCH' || part.type === 'CONST';
      this.state.set(part.id, settable && part.value ? 1 : 0);
      this.drivers.set(part.id, new Map());
    }
    for (const wire of netlist.wires) {
      const fromType = this.types.get(wire.from.part);
      const toType = this.types.get(wire.to.part);
      if (!fromType || !toType) throw new Error('Wire references an unknown part');
      if (!PARTS[fromType].outputs.includes(wire.from.pin)) {
        throw new Error(`${wire.from.part} has no output ${wire.from.pin}`);
      }
      if (!PARTS[toType].inputs.includes(wire.to.pin)) {
        throw new Error(`${wire.to.part} has no input ${wire.to.pin}`);
      }
      const pins = this.drivers.get(wire.to.part)!;
      if (pins.has(wire.to.pin)) {
        throw new Error(`Input ${wire.to.part}.${wire.to.pin} already has a driver`);
      }
      pins.set(wire.to.pin, `${wire.from.part}.${wire.from.pin}`);
    }
    this.settle();
    this.recordClocks();
  }

  private inputsOf(id: string): Record<string, Level> {
    const result: Record<string, Level> = {};
    const pins = this.drivers.get(id)!;
    for (const pin of PARTS[this.types.get(id)!].inputs) {
      const source = pins.get(pin);
      result[pin] = source ? this.outputs.get(source) ?? 0 : 0;
    }
    return result;
  }

  private settle() {
    this.unstable = false;
    for (let i = 0; i < MAX_SETTLE; i++) {
      let changed = false;
      for (const [id, type] of Array.from(this.types)) {
        const out = PARTS[type].evaluate(this.inputsOf(id), this.state.get(id)!);
        for (const pin of Object.keys(out)) {
          const key = `${id}.${pin}`;
          if (this.outputs.get(key) !== out[pin]) {
            this.outputs.set(key, out[pin]);
            changed = true;
          }
        }
      }
      if (!changed) return;
    }
    this.unstable = true;
  }

  private recordClocks() {
    for (const [id, type] of Array.from(this.types)) {
      const clock = PARTS[type].clock;
      if (clock) this.prevClock.set(id, this.inputsOf(id)[clock]);
    }
  }

  /** Apply rising-edge updates until no sequential part sees a new edge. */
  private propagateEdges() {
    for (let i = 0; i < MAX_SETTLE; i++) {
      const updates: Array<[string, number]> = [];
      for (const [id, type] of Array.from(this.types)) {
        const def = PARTS[type];
        if (!def.clock || !def.onEdge) continue;
        const inputs = this.inputsOf(id);
        if (this.prevClock.get(id) === 0 && inputs[def.clock] === 1) {
          updates.push([id, def.onEdge(inputs, this.state.get(id)!)]);
        }
      }
      this.recordClocks();
      if (updates.length === 0) return;
      for (const [id, next] of updates) this.state.set(id, next);
      this.settle();
    }
    this.unstable = true;
  }

  /** Re-evaluate after an input change (switch, clock level). */
  private update() {
    this.settle();
    this.propagateEdges();
  }

  setSwitch(id: string, value: boolean) {
    const type = this.types.get(id);
    if (type !== 'SWITCH' && type !== 'CONST') throw new Error(`${id} is not a switch`);
    this.state.set(id, value ? 1 : 0);
    this.update();
  }

  /** Flip every clock part: one half period. */
  toggleClocks() {
    for (const [id, type] of Array.from(this.types)) {
      if (type === 'CLOCK') this.state.set(id, this.state.get(id) ? 0 : 1);
    }
    this.update();
  }

  /** One full clock period (rising then falling edge). */
  pulse() {
    this.toggleClocks();
    this.toggleClocks();
  }

  get(id: string, pin: string): Level {
    return this.outputs.get(`${id}.${pin}`) ?? 0;
  }

  /** Level seen at an input pin. */
  getInput(id: string, pin: string): Level {
    // The UI can ask about a part added since this circuit was built; treat it as unconnected.
    if (!this.types.has(id)) return 0;
    return this.inputsOf(id)[pin] ?? 0;
  }

  /** Snapshot of every output as "part.pin" -> level. */
  levels(): Record<string, Level> {
    return Object.fromEntries(Array.from(this.outputs));
  }
}
