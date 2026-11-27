"use client";

import { PARTS } from '@/lib/sim/parts';
import { activeRow, truthTable } from '@/lib/sim/truth';
import type { PartType } from '@/lib/sim/types';
import GateSymbol from './GateSymbol';

interface TruthTablePanelProps {
  partType: PartType | null;
  /** Current level at each input pin of the selected part, in pin order. */
  currentInputs: string[];
}

export default function TruthTablePanel({ partType, currentInputs }: TruthTablePanelProps) {
  if (!partType) {
    return (
      <p className="text-xs text-muted-foreground">
        Select a part to see its symbol and truth table.
      </p>
    );
  }

  const def = PARTS[partType];
  const table = truthTable(partType);
  const active = activeRow(table, currentInputs);

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <GateSymbol type={partType} className="h-12 w-16 shrink-0" />
        <div className="font-semibold text-sm">{def.label}</div>
      </div>

      {table.rows.length > 0 && (
        <table className="w-full border-collapse text-xs font-mono">
          <thead>
            <tr className="border-b">
              {table.inputs.map((h) => (
                <th key={`i-${h}`} className="px-2 py-1 text-left">
                  {h}
                </th>
              ))}
              <th className="w-px border-l" aria-hidden="true" />
              {table.outputs.map((h) => (
                <th key={`o-${h}`} className="px-2 py-1 text-left">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, i) => (
              <tr
                key={i}
                className={i === active ? 'bg-primary text-primary-foreground' : 'border-b'}
                aria-current={i === active ? 'true' : undefined}
              >
                {row.in.map((v, j) => (
                  <td key={`i-${j}`} className="px-2 py-1">
                    {v}
                  </td>
                ))}
                <td className="w-px border-l" aria-hidden="true" />
                {row.out.map((v, j) => (
                  <td key={`o-${j}`} className="px-2 py-1">
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {table.note && <p className="text-xs text-muted-foreground">{table.note}</p>}
      {table.combinational && active >= 0 && (
        <p className="text-xs text-muted-foreground">Highlighted row matches the live inputs.</p>
      )}
    </div>
  );
}
