import type { OperationsDataset } from '../types/operations';
import { exportJsonBackup } from '../utils/exportUtils';
import type { ServerError } from '../utils/server';

interface SaveErrorBannerProps {
  error: ServerError;
  dataset: OperationsDataset;
  onRetry: () => void;
  onReload: () => void;
}

const button = 'rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100';

export function SaveErrorBanner({ error, dataset, onRetry, onReload }: SaveErrorBannerProps) {
  // El servidor rechazó el cambio: reintentar lo mismo no sirve.
  const conflict = [403, 409, 422].includes(error.status);
  return (
    <div role="alert" className="mb-6 rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900">
      <p className="font-semibold">Los últimos cambios no se han guardado.</p>
      <p className="mt-1">
        {error.status === 401
          ? 'La sesión terminó. Abra el panel en otra pestaña, inicie sesión y vuelva aquí para reintentar.'
          : error.message}
        {conflict && ' Si recarga, perderá lo que cambió aquí; descargue antes una copia.'}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {conflict ? (
          <button type="button" className={button} onClick={onReload}>
            Recargar los datos del servidor
          </button>
        ) : (
          <button type="button" className={button} onClick={onRetry}>
            Reintentar
          </button>
        )}
        <button type="button" className={button} onClick={() => exportJsonBackup(dataset)}>
          Descargar copia de lo que veo
        </button>
      </div>
    </div>
  );
}
