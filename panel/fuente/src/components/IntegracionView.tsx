import React, { useRef, useState } from 'react';
import {
  Database,
  Download,
  FileSpreadsheet,
  Trash2,
  Upload,
} from 'lucide-react';
import type { OperationsDataset } from '../types/operations';
import {
  exportFullWorkbookXlsx,
  exportJsonBackup,
  parseJsonBackup,
} from '../utils/exportUtils';

interface IntegracionViewProps {
  dataset: OperationsDataset;
  onImportDataset: (next: OperationsDataset) => void;
  onClearAll: () => void;
  onNotify: (msg: string) => void;
}

export function IntegracionView({
  dataset,
  onImportDataset,
  onClearAll,
  onNotify,
}: IntegracionViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseJsonBackup(String(reader.result || ''));
      if (!parsed) {
        onNotify('El archivo JSON no tiene el formato válido del respaldo.');
        return;
      }
      onImportDataset(parsed);
      onNotify('Respaldo importado correctamente en las 5 hojas.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
          Respaldo de Datos
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-2xl">
          Los datos se guardan en el servidor y solo se ven con la sesión iniciada.
          Descargue aquí una copia en Excel o en un archivo de respaldo.
        </p>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-slate-700" />
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Exportación y respaldo de las 5 hojas operativas
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Incluye flota, mantenimiento, capacitaciones, candidatos y preoperacionales. Empleados, nómina, ventas y
            los demás módulos se respaldan con toda la base de datos desde phpMyAdmin, en Exportar.
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            Datos almacenados actualmente: {dataset.equipment.length} equipos ·{' '}
            {dataset.maintenance.length} mantenimientos/GPS ·{' '}
            {dataset.trainings.length} capacitaciones ·{' '}
            {dataset.candidates.length} candidatos ·{' '}
            {dataset.preoperationals.length} preoperacionales.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 p-6">
          <button
            type="button"
            onClick={() => {
              exportFullWorkbookXlsx(dataset);
              onNotify('Libro Excel (.xlsx) con las 5 hojas generado.');
            }}
            className="inline-flex items-center gap-2 rounded-md bg-[#c1963c] px-4 py-2.5 text-xs font-bold text-[#0f203d] hover:bg-[#b08630] transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Descargar Excel completo (5 hojas)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              exportJsonBackup(dataset);
              onNotify('Respaldo JSON descargado.');
            }}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            <span>Exportar respaldo (.json)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Upload className="h-4 w-4" />
            <span>Importar respaldo (.json)</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-4 w-4" />
              <span>Vaciar todas las hojas</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-md border border-red-300 bg-red-50 px-3 py-1.5">
              <span className="text-xs font-semibold text-red-800">
                ¿Eliminar todos los registros?
              </span>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                  onNotify('Todas las hojas han sido vaciadas.');
                }}
                className="rounded bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
              >
                Sí, vaciar
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-white"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
