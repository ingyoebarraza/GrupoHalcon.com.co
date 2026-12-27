import type { OperationsDataset } from '../types/operations';
import { parseJsonBackup } from './exportUtils';

// Clave donde la versión anterior del panel guardaba los datos en el navegador.
const OLD_BROWSER_KEY = 'gh_halcon_operations_data_v1';

export function getEmptyDataset(): OperationsDataset {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    equipment: [],
    maintenance: [],
    trainings: [],
    candidates: [],
    preoperationals: [],
  };
}

export function countRecords(d: OperationsDataset): number {
  return (
    d.equipment.length +
    d.maintenance.length +
    d.trainings.length +
    d.candidates.length +
    d.preoperationals.length
  );
}

/** Datos que dejó el panel anterior en este navegador, si los hay. */
export function loadOldBrowserData(): OperationsDataset | null {
  try {
    const parsed = parseJsonBackup(localStorage.getItem(OLD_BROWSER_KEY) ?? '');
    return parsed && countRecords(parsed) > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function deleteOldBrowserData(): void {
  try {
    localStorage.removeItem(OLD_BROWSER_KEY);
  } catch {
    // El navegador no permite almacenamiento: no hay nada que borrar.
  }
}
