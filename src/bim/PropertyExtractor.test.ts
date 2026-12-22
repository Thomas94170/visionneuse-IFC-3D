import { describe, it, expect } from 'vitest';
import { readIfcScalar, resolveModelUnits } from './PropertyExtractor';

describe('resolveModelUnits', () => {
  it('defaults to metres when no units are specified', () => {
    const units = resolveModelUnits([]);
    expect(units).toEqual({
      lengthFactorToMetres: 1,
      areaFactorToSqMetres: 1,
      volumeFactorToCubicMetres: 1,
      lengthSymbol: 'm',
      areaSymbol: 'm²',
      volumeSymbol: 'm³',
    });
  });

  it('converts MILLI length units (typical Revit IFC export) to SI metres', () => {
    const units = resolveModelUnits([
      { unitType: 'LENGTHUNIT', prefix: 'MILLI', name: 'METRE' },
      { unitType: 'AREAUNIT', prefix: '', name: 'SQUARE_METRE' },
      { unitType: 'VOLUMEUNIT', prefix: 'MILLI', name: 'CUBIC_METRE' },
    ]);

    expect(units.lengthFactorToMetres).toBe(0.001);
    expect(units.lengthSymbol).toBe('mm');
    expect(units.areaFactorToSqMetres).toBe(1);
    expect(units.areaSymbol).toBe('m²');
    expect(units.volumeFactorToCubicMetres).toBeCloseTo(1e-9);
    expect(units.volumeSymbol).toBe('mm³');
  });
});

describe('readIfcScalar', () => {
  it('unwraps nested web-ifc value objects and formats booleans/numbers', () => {
    expect(readIfcScalar({ value: 'Mur Sud' })).toBe('Mur Sud');
    expect(readIfcScalar({ value: true })).toBe('Oui');
    expect(readIfcScalar({ value: false })).toBe('Non');
    expect(readIfcScalar({ value: 2.5 })).toBe('2.5');
    expect(readIfcScalar(null)).toBe('');
  });
});
