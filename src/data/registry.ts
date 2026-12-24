import distributionsData from './problems.json';
import type { UnitDataset } from '../types/trainer';

/**
 * Multi-unit registry.
 * To add another IIT JAM MS 2027 unit:
 *   1. Drop `<unit-slug>.json` into `src/data/units/` matching the `UnitDataset` schema.
 *   2. Import it below and append it to `UNITS`.
 * No UI component needs to change.
 */
export const UNITS: UnitDataset[] = [
  distributionsData as UnitDataset,
];

export const DEFAULT_UNIT_ID = UNITS[0].unitId;

export function getUnitById(unitId: string): UnitDataset {
  return UNITS.find((u) => u.unitId === unitId) ?? UNITS[0];
}
