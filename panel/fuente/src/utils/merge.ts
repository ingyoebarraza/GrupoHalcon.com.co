import type { OperationsDataset } from '../types/operations';

type Row = { id: string } & Record<string, unknown>;

const SHEETS = ['equipment', 'maintenance', 'trainings', 'candidates', 'preoperationals'] as const;

// Cada preoperacional actualiza estos datos del equipo: vale el último registrado.
const LAST_WINS = new Set([
  'ultimaInspeccion',
  'estadoOperativo',
  'cumplimientoPesv',
  'frenteUbicacion',
  'operadorAsignado',
]);

/**
 * Une lo que se cambió aquí (base -> mine) con lo que otra persona guardó entre tanto (theirs).
 * Devuelve null si ambos cambiaron el mismo dato, para que decida la persona.
 */
export function mergeDatasets(
  base: OperationsDataset,
  mine: OperationsDataset,
  theirs: OperationsDataset
): OperationsDataset | null {
  const result: Record<string, unknown> = { ...theirs };
  for (const sheet of SHEETS) {
    const rows = (d: OperationsDataset) => d[sheet] as unknown as Row[];
    const baseById = new Map(rows(base).map((r) => [r.id, r]));
    const mineById = new Map(rows(mine).map((r) => [r.id, r]));
    const theirIds = new Set(rows(theirs).map((r) => r.id));
    const merged: Row[] = rows(mine).filter((r) => !baseById.has(r.id) && !theirIds.has(r.id));

    for (const [id, before] of baseById) {
      const now = mineById.get(id);
      if (now && !theirIds.has(id) && changedKeys(before, now).length > 0) return null;
    }
    for (const their of rows(theirs)) {
      const before = baseById.get(their.id);
      const now = mineById.get(their.id);
      if (!before) {
        merged.push(their);
        continue;
      }
      const theirChanges = changedKeys(before, their);
      if (!now) {
        if (theirChanges.length > 0) return null;
        continue;
      }
      const row = { ...their };
      for (const key of changedKeys(before, now)) {
        const lastWins = sheet === 'equipment' && LAST_WINS.has(key);
        if (!lastWins && theirChanges.includes(key) && their[key] !== now[key]) return null;
        row[key] = now[key];
      }
      merged.push(row);
    }
    result[sheet] = merged;
  }
  return result as unknown as OperationsDataset;
}

const changedKeys = (a: Row, b: Row) => Object.keys(b).filter((k) => a[k] !== b[k]);
