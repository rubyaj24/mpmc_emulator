"use client";

import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { PARTS } from '@/lib/sim/parts';
import type { Level, PartType } from '@/lib/sim/types';
import { usePlayground } from './PlaygroundContext';
import GateSymbol from './GateSymbol';

export type PartNodeData = { partType: PartType; value?: Level; label?: string };
export type PartNodeType = Node<PartNodeData, 'part'>;

const ROW = 22;

export default function PartNode({ id, data, selected }: NodeProps<PartNodeType>) {
  const def = PARTS[data.partType];
  const { levels, inputLevel, toggleSwitch, renamePart } = usePlayground();
  const rows = Math.max(def.inputs.length, def.outputs.length, 1);
  const height = Math.max(rows * ROW + 60, 96);
  const pinTop = (i: number, count: number) => `${((i + 1) / (count + 1)) * 100}%`;

  return (
    <div
      className="relative border bg-card text-card-foreground rounded-md text-xs select-none data-[selected=true]:ring-2 data-[selected=true]:ring-primary"
      data-selected={selected ? 'true' : 'false'}
      style={{ width: 150, height }}
    >
      {def.inputs.map((pin, i) => (
        <div key={pin}>
          <Handle
            type="target"
            position={Position.Left}
            id={pin}
            style={{ top: pinTop(i, def.inputs.length) }}
          />
          <span
            className="absolute left-3 -translate-y-1/2 text-muted-foreground"
            style={{ top: pinTop(i, def.inputs.length) }}
          >
            {pin} <span className="font-mono">{inputLevel(id, pin)}</span>
          </span>
        </div>
      ))}
      {def.outputs.map((pin, i) => (
        <div key={pin}>
          <Handle
            type="source"
            position={Position.Right}
            id={pin}
            style={{ top: pinTop(i, def.outputs.length) }}
          />
          <span
            className="absolute right-3 -translate-y-1/2 text-muted-foreground"
            style={{ top: pinTop(i, def.outputs.length) }}
          >
            <span className="font-mono">{levels[`${id}.${pin}`] ?? 0}</span> {pin}
          </span>
        </div>
      ))}

      <div className="absolute inset-x-0 top-1 truncate px-2 text-center font-medium">
        {def.label}
        {(data.partType === 'SWITCH' || data.partType === 'LED') && (
          <button
            type="button"
            onClick={() => renamePart(id)}
            className="nodrag ml-1 font-mono text-muted-foreground hover:text-foreground hover:underline"
            title="Set the 8051 pin name used when converting to code"
          >
            {data.label ?? '+pin'}
          </button>
        )}
      </div>
      <GateSymbol
        type={data.partType}
        className="absolute left-1/2 top-6 h-10 w-14 -translate-x-1/2 pointer-events-none"
      />

      {(data.partType === 'SWITCH' || data.partType === 'CONST') && (
        <button
          type="button"
          onClick={() => toggleSwitch(id)}
          className="nodrag absolute bottom-1 left-1/2 -translate-x-1/2 border px-2 py-0.5 rounded bg-secondary"
          aria-pressed={data.value === 1}
        >
          {data.partType === 'CONST' ? (data.value === 1 ? '1 (high)' : '0 (low)') : data.value === 1 ? 'ON' : 'OFF'}
        </button>
      )}
      {data.partType === 'LED' && (
        <div
          aria-label={inputLevel(id, 'A') ? 'LED on' : 'LED off'}
          className={`absolute bottom-1 left-1/2 -translate-x-1/2 h-4 w-4 rounded-full border ${
            inputLevel(id, 'A') ? 'bg-red-500 shadow-[0_0_8px_2px_rgba(239,68,68,0.8)]' : 'bg-muted'
          }`}
        />
      )}
    </div>
  );
}
