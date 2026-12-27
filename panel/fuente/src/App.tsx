import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import type {
  AppSection,
  CandidateRecord,
  EquipmentRecord,
  MaintenanceRecord,
  OperationalAlert,
  PreoperationalRecord,
  TrainingRecord,
} from './types/operations';
import {
  exportFullWorkbookXlsx,
  exportSheetCsv,
} from './utils/exportUtils';
import {
  buildMaintenanceFromPreoperational,
  syncEquipmentFromPreoperational,
} from './utils/operationsLogic';
import { fetchAlerts, logout } from './utils/server';
import { getEmptyDataset } from './utils/storage';
import { useServerDataset } from './utils/useServerDataset';
import { AppShell } from './components/AppShell';
import { OldDataBanner } from './components/OldDataBanner';
import { SaveErrorBanner } from './components/SaveErrorBanner';
import { ResumenView } from './components/ResumenView';
import { FlotaView } from './components/sheets/FlotaView';
import { MantenimientoView } from './components/sheets/MantenimientoView';
import { CapacitacionesView } from './components/sheets/CapacitacionesView';
import { CandidatosView } from './components/sheets/CandidatosView';
import { PreoperacionalesView } from './components/sheets/PreoperacionalesView';
import { IntegracionView } from './components/IntegracionView';
import { AlertasView } from './components/gestion/AlertasView';
import { ModuloView } from './components/gestion/ModuloView';
import { ReportesView } from './components/gestion/ReportesView';
import { ClaveView, UsuariosView } from './components/gestion/UsuariosView';

export default function App() {
  const server = useServerDataset();
  const { dataset, update: updateDataset } = server;
  const [chosenSection, setActiveSection] = useState<AppSection | null>(null);
  const [alerts, setAlerts] = useState<OperationalAlert[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const [quickPreopSignal, setQuickPreopSignal] = useState(0);
  const [quickMntSignal, setQuickMntSignal] = useState(0);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = (message: string) => setToast(message);

  const refreshAlerts = useCallback(() => {
    // Si falla, se conservan las alertas anteriores hasta el próximo cambio.
    fetchAlerts().then(setAlerts, () => undefined);
  }, []);

  const { loaded, status } = server;
  useEffect(() => {
    if (loaded && status === 'guardado') refreshAlerts();
  }, [loaded, status, refreshAlerts]);

  const session = server.session;
  if (!loaded || !session) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center text-sm text-slate-700">
        <p role="status">{server.error ? server.error.message : 'Cargando el panel...'}</p>
        {server.error && (
          <button
            type="button"
            onClick={() => void server.reload()}
            className="rounded-md bg-[#0f203d] px-4 py-2 font-semibold text-white"
          >
            Reintentar
          </button>
        )}
      </div>
    );
  }

  const isOperator = session.rol === 'operador';
  const canSee = (section: AppSection) => session.secciones.includes(section);
  const home = (['resumen', 'alertas', 'preoperacionales'] as const).find(canSee) ?? 'clave';
  const activeSection = chosenSection ?? home;
  const activeModule = session.modulos.find((m) => `m:${m.clave}` === activeSection);

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      notify('No se pudo cerrar la sesión. Intente de nuevo.');
      return;
    }
    window.location.reload();
  };

  // Hoja 1 handlers
  const handleSaveEquipment = (record: EquipmentRecord, isNew: boolean) => {
    updateDataset((prev) => ({
      ...prev,
      equipment: isNew
        ? [record, ...prev.equipment]
        : prev.equipment.map((e) => (e.id === record.id ? record : e)),
    }));
    notify(isNew ? `Equipo ${record.idEquipo} agregado a Hoja 1.` : `Equipo ${record.idEquipo} actualizado.`);
  };

  const handleDeleteEquipment = (id: string) => {
    updateDataset((prev) => ({
      ...prev,
      equipment: prev.equipment.filter((e) => e.id !== id),
    }));
    notify('Equipo eliminado de Hoja 1.');
  };

  // Hoja 2 handlers
  const handleSaveMaintenance = (record: MaintenanceRecord, isNew: boolean) => {
    updateDataset((prev) => ({
      ...prev,
      maintenance: isNew
        ? [record, ...prev.maintenance]
        : prev.maintenance.map((m) => (m.id === record.id ? record : m)),
    }));
    notify(isNew ? `Registro ${record.idRegistro} guardado en Hoja 2.` : `Registro ${record.idRegistro} actualizado.`);
  };

  const handleDeleteMaintenance = (id: string) => {
    updateDataset((prev) => ({
      ...prev,
      maintenance: prev.maintenance.filter((m) => m.id !== id),
    }));
    notify('Registro de mantenimiento eliminado.');
  };

  // Hoja 3 handlers
  const handleSaveTraining = (record: TrainingRecord, isNew: boolean) => {
    updateDataset((prev) => ({
      ...prev,
      trainings: isNew
        ? [record, ...prev.trainings]
        : prev.trainings.map((t) => (t.id === record.id ? record : t)),
    }));
    notify(isNew ? `Capacitación ${record.idCapacitacion} registrada.` : `Capacitación ${record.idCapacitacion} actualizada.`);
  };

  const handleDeleteTraining = (id: string) => {
    updateDataset((prev) => ({
      ...prev,
      trainings: prev.trainings.filter((t) => t.id !== id),
    }));
    notify('Registro de capacitación eliminado.');
  };

  // Hoja 4 handlers
  const handleSaveCandidate = (record: CandidateRecord, isNew: boolean) => {
    updateDataset((prev) => ({
      ...prev,
      candidates: isNew
        ? [record, ...prev.candidates]
        : prev.candidates.map((c) => (c.id === record.id ? record : c)),
    }));
    notify(isNew ? `Candidato ${record.nombreCompleto} registrado.` : `Candidato ${record.nombreCompleto} actualizado.`);
  };

  const handleDeleteCandidate = (id: string) => {
    updateDataset((prev) => ({
      ...prev,
      candidates: prev.candidates.filter((c) => c.id !== id),
    }));
    notify('Candidato eliminado.');
  };

  // Hoja 5 handlers (auto-syncs Hoja 1 + optional order to Hoja 2)
  const handleSavePreoperational = (record: PreoperationalRecord, isNew: boolean) => {
    updateDataset((prev) => ({
      ...prev,
      preoperationals: isNew
        ? [record, ...prev.preoperationals]
        : prev.preoperationals.map((p) => (p.id === record.id ? record : p)),
      equipment: syncEquipmentFromPreoperational(prev.equipment, record),
    }));
    notify(
      record.estadoFinalEquipo === 'No Apto - Bloqueado'
        ? `Inspección guardada: ${record.idEquipoCodigo} marcado Inoperativo en Hoja 1.`
        : `Inspección registrada y sincronizada con Hoja 1.`
    );
  };

  const handleDeletePreoperational = (id: string) => {
    updateDataset((prev) => ({
      ...prev,
      preoperationals: prev.preoperationals.filter((p) => p.id !== id),
    }));
    notify('Inspección preoperacional eliminada.');
  };

  const handleApproveVoBo = (id: string) => {
    const today = new Date().toISOString().slice(0, 10);
    updateDataset((prev) => ({
      ...prev,
      preoperationals: prev.preoperationals.map((p) =>
        p.id === id ? { ...p, voBoSupervisor: `Admin SST · Aprobado (${today})` } : p
      ),
    }));
    notify('Vo.Bo. Supervisor / SST registrado.');
  };

  const handleCreateMaintenanceFromPreop = (inspection: PreoperationalRecord) => {
    const newOrder = buildMaintenanceFromPreoperational(
      inspection,
      dataset.maintenance
    );
    updateDataset((prev) => ({
      ...prev,
      maintenance: [newOrder, ...prev.maintenance],
    }));
    if (!isOperator) setActiveSection('mantenimiento');
    notify(`Orden ${newOrder.idRegistro} creada en Hoja 2 desde ${inspection.idEquipoCodigo}.`);
  };

  return (
    <AppShell
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      session={session}
      saveStatus={server.status}
      onLogout={() => void handleLogout()}
      onExportXlsx={
        canSee('integracion')
          ? () => {
              exportFullWorkbookXlsx(dataset);
              notify('Archivo Excel (.xlsx) con las 5 hojas descargado.');
            }
          : undefined
      }
      alertCount={alerts.length}
    >
      {server.status === 'error' && server.error && (
        <SaveErrorBanner
          error={server.error}
          dataset={dataset}
          onRetry={() => void server.retry()}
          onReload={() => void server.reload()}
        />
      )}
      {canSee('integracion') && (
        <OldDataBanner
          serverDataset={dataset}
          onUse={(old) => {
            updateDataset(() => old);
            notify('Datos enviados al servidor.');
          }}
        />
      )}

      {activeSection === 'resumen' && (
        <ResumenView
          dataset={dataset}
          alerts={alerts}
          canSee={canSee}
          onNavigate={setActiveSection}
          onQuickNewPreop={() => {
            setActiveSection('preoperacionales');
            setQuickPreopSignal((n) => n + 1);
          }}
          onQuickNewMaintenance={() => {
            setActiveSection('mantenimiento');
            setQuickMntSignal((n) => n + 1);
          }}
        />
      )}

      {activeSection === 'flota' && (
        <FlotaView
          records={dataset.equipment}
          onSave={handleSaveEquipment}
          onDelete={handleDeleteEquipment}
          onExportCsv={() => exportSheetCsv('flota', dataset)}
        />
      )}

      {activeSection === 'mantenimiento' && (
        <MantenimientoView
          records={dataset.maintenance}
          equipment={dataset.equipment}
          onSave={handleSaveMaintenance}
          onDelete={handleDeleteMaintenance}
          onExportCsv={() => exportSheetCsv('mantenimiento', dataset)}
          openCreateSignal={quickMntSignal}
        />
      )}

      {activeSection === 'capacitaciones' && (
        <CapacitacionesView
          records={dataset.trainings}
          onSave={handleSaveTraining}
          onDelete={handleDeleteTraining}
          onExportCsv={() => exportSheetCsv('capacitaciones', dataset)}
        />
      )}

      {activeSection === 'candidatos' && (
        <CandidatosView
          records={dataset.candidates}
          onSave={handleSaveCandidate}
          onDelete={handleDeleteCandidate}
          onExportCsv={() => exportSheetCsv('candidatos', dataset)}
        />
      )}

      {activeSection === 'preoperacionales' && (
        <PreoperacionalesView
          records={dataset.preoperationals}
          equipment={dataset.equipment}
          onSave={handleSavePreoperational}
          onDelete={handleDeletePreoperational}
          onApproveVoBo={handleApproveVoBo}
          onCreateMaintenanceOrder={handleCreateMaintenanceFromPreop}
          onExportCsv={() => exportSheetCsv('preoperacionales', dataset)}
          openCreateSignal={quickPreopSignal}
          onlyCreate={isOperator}
        />
      )}

      {activeSection === 'integracion' && (
        <IntegracionView
          dataset={dataset}
          onImportDataset={(next) => updateDataset(() => next)}
          onClearAll={() => updateDataset(getEmptyDataset)}
          onNotify={notify}
        />
      )}

      {activeSection === 'alertas' && (
        <AlertasView alerts={alerts} diasAviso={session.diasAviso} onNavigate={setActiveSection} />
      )}

      {activeModule && (
        <ModuloView
          key={activeModule.clave}
          modulo={activeModule}
          diasAviso={session.diasAviso}
          onChanged={refreshAlerts}
          onNotify={notify}
        />
      )}

      {activeSection === 'reportes' && <ReportesView />}
      {activeSection === 'usuarios' && <UsuariosView roles={session.roles} onNotify={notify} />}
      {activeSection === 'clave' && <ClaveView onNotify={notify} />}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-md border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-400" />
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Cerrar notificación"
            className="ml-1 rounded p-0.5 text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </AppShell>
  );
}
