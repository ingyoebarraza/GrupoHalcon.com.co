import { useState } from 'react';
import type { OperationsDataset } from '../types/operations';
import { exportJsonBackup } from '../utils/exportUtils';
import { countRecords, deleteOldBrowserData, loadOldBrowserData } from '../utils/storage';

interface OldDataBannerProps {
  serverDataset: OperationsDataset;
  onUse: (old: OperationsDataset) => void;
}

const button = 'rounded-md border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-amber-100';

/** Aparece si el panel anterior dejó datos en este navegador, donde no están protegidos. */
export function OldDataBanner({ serverDataset, onUse }: OldDataBannerProps) {
  const [old, setOld] = useState(loadOldBrowserData);
  const [confirming, setConfirming] = useState(false);
  if (!old) return null;

  return (
    <div className="mb-6 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-slate-900">
      <p className="font-semibold">
        Este navegador conserva {countRecords(old)} registros del panel anterior.
      </p>
      <p className="mt-1">
        Pueden ser los de ejemplo. Descárguelos si los necesita y bórrelos de este equipo, porque
        aquí no los protege la contraseña.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {countRecords(serverDataset) === 0 && (
          <button type="button" className={button} onClick={() => onUse(old)}>
            Pasarlos al servidor
          </button>
        )}
        <button type="button" className={button} onClick={() => exportJsonBackup(old)}>
          Descargar copia
        </button>
        <button
          type="button"
          className={button}
          onClick={() => {
            if (!confirming) {
              setConfirming(true);
              return;
            }
            deleteOldBrowserData();
            setOld(null);
          }}
        >
          {confirming ? 'Sí, borrar definitivamente' : 'Borrar de este navegador'}
        </button>
      </div>
    </div>
  );
}
