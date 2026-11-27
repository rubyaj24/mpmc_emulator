import { describe, expect, it } from 'vitest';
import { activeRow, truthTable } from './truth';

const outputs = (type: Parameters<typeof truthTable>[0]) =>
  truthTable(type).rows.map((r) => r.out.join(''));

describe('truthTable', () => {
  it('lists gate outputs for inputs 00, 01, 10, 11', () => {
    expect(outputs('AND')).toEqual(['0', '0', '0', '1']);
    expect(outputs('OR')).toEqual(['0', '1', '1', '1']);
    expect(outputs('NAND')).toEqual(['1', '1', '1', '0']);
    expect(outputs('NOR')).toEqual(['1', '0', '0', '0']);
    expect(outputs('XOR')).toEqual(['0', '1', '1', '0']);
    expect(outputs('XNOR')).toEqual(['1', '0', '0', '1']);
    expect(outputs('NOT')).toEqual(['1', '0']);
  });

  it('finds the row for the current inputs', () => {
    const table = truthTable('XOR');
    expect(activeRow(table, ['1', '0'])).toBe(2);
    expect(activeRow(table, ['1', '1'])).toBe(3);
  });

  it('does not highlight rows for sequential parts', () => {
    expect(activeRow(truthTable('DFF'), ['1', '1'])).toBe(-1);
  });
});
