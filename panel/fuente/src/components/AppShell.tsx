import React, { useState } from 'react';
import {
  ClipboardCheck,
  Download,
  Database,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Truck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type { AppSection } from '../types/operations';
import type { SaveStatus } from '../utils/useServerDataset';
import { HalconLogo } from './shared/UiPrimitives';

interface NavItem {
  id: AppSection;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  count?: number;
}

interface AppShellProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  userEmail: string;
  saveStatus: SaveStatus;
  onLogout: () => void;
  onExportXlsx: () => void;
  counts: Record<
    'flota' | 'mantenimiento' | 'capacitaciones' | 'candidatos' | 'preoperacionales',
    number
  >;
  alertCount: number;
  children: React.ReactNode;
}

const SECTION_TITLES: Record<AppSection, { breadcrumb: string; title: string }> = {
  resumen: {
    breadcrumb: 'Panel / Resumen Ejecutivo',
    title: 'Resumen Operativo',
  },
  flota: {
    breadcrumb: 'Panel / Hoja 1',
    title: 'Flota y Maquinaria',
  },
  mantenimiento: {
    breadcrumb: 'Panel / Hoja 2',
    title: 'Mantenimiento y Calibración GPS',
  },
  capacitaciones: {
    breadcrumb: 'Panel / Hoja 3',
    title: 'Control de Capacitaciones',
  },
  candidatos: {
    breadcrumb: 'Panel / Hoja 4',
    title: 'Candidatos y Contrataciones',
  },
  preoperacionales: {
    breadcrumb: 'Panel / Hoja 5',
    title: 'Inspecciones Preoperacionales',
  },
  integracion: {
    breadcrumb: 'Panel / Respaldo',
    title: 'Respaldo de Datos',
  },
};

export function AppShell({
  activeSection,
  onSelectSection,
  userEmail,
  saveStatus,
  onLogout,
  onExportXlsx,
  counts,
  alertCount,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [emblemFailed, setEmblemFailed] = useState(false);

  const navItems: NavItem[] = [
    {
      id: 'resumen',
      label: 'Resumen',
      shortLabel: 'Resumen',
      icon: LayoutDashboard,
      count: alertCount > 0 ? alertCount : undefined,
    },
    {
      id: 'flota',
      label: '1. Flota y Maquinaria',
      shortLabel: 'Flota',
      icon: Truck,
      count: counts.flota,
    },
    {
      id: 'mantenimiento',
      label: '2. Mantenimiento y GPS',
      shortLabel: 'Mantenimiento',
      icon: Wrench,
      count: counts.mantenimiento,
    },
    {
      id: 'capacitaciones',
      label: '3. Capacitaciones',
      shortLabel: 'Capacitaciones',
      icon: GraduationCap,
      count: counts.capacitaciones,
    },
    {
      id: 'candidatos',
      label: '4. Candidatos y RRHH',
      shortLabel: 'Candidatos',
      icon: Users,
      count: counts.candidatos,
    },
    {
      id: 'preoperacionales',
      label: '5. Preoperacionales',
      shortLabel: 'Preoperacionales',
      icon: ClipboardCheck,
      count: counts.preoperacionales,
    },
  ];

  const handleNav = (id: AppSection) => {
    onSelectSection(id);
    setMobileMenuOpen(false);
  };

  const currentMeta = SECTION_TITLES[activeSection];

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0f203d] text-slate-100">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3.5">
        <div className="flex flex-1 items-center justify-center rounded-md bg-white px-3 py-2 min-w-0">
          {!emblemFailed ? (
            <HalconLogo
              className="w-full"
              onError={() => setEmblemFailed(true)}
            />
          ) : (
            <span className="inline-flex items-center gap-2 font-display text-xl font-bold text-[#0f203d]">
              <Truck className="h-5 w-5 text-[#c1963c]" />
              Grupo Halcón
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Cerrar menú lateral"
          className="rounded p-1 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Hojas operativas">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2.5 text-left text-sm font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#c1963c] text-[#0f203d]'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === 'number' && (
                <span
                  className={`font-mono text-[11px] font-semibold tabular-nums ${
                    active ? 'text-[#0f203d]/80' : 'text-slate-400'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}

        <div className="my-4 border-t border-white/10" />

        <button
          type="button"
          onClick={() => handleNav('integracion')}
          aria-current={activeSection === 'integracion' ? 'page' : undefined}
          className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 text-left text-sm font-semibold transition-colors whitespace-nowrap ${
            activeSection === 'integracion'
              ? 'bg-[#c1963c] text-[#0f203d]'
              : 'text-slate-200 hover:bg-white/10 hover:text-white'
          }`}
        >
          <Database className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Respaldo de Datos</span>
        </button>
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="mb-3">
          <p className="text-[11px] font-medium text-slate-300">Sesión activa</p>
          <p className="truncate font-mono text-xs text-white" title={userEmail}>
            {userEmail}
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15 transition-colors whitespace-nowrap"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Cerrar sesión</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 max-w-[82vw] shrink-0 shadow-2xl">
            {sidebarContent}
          </div>
          <div
            className="flex-1 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú de navegación"
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 truncate">
              <span className="hidden sm:inline text-xs font-medium text-slate-500">
                {currentMeta.breadcrumb}
              </span>
              <span className="sm:hidden font-display text-xl font-bold text-[#0f203d]">
                Grupo Halcón
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span role="status" className="text-xs text-slate-600">
              {{ guardado: 'Guardado', guardando: 'Guardando...', error: 'Sin guardar' }[saveStatus]}
            </span>
            <button
              type="button"
              onClick={onExportXlsx}
              className="inline-flex items-center gap-2 rounded-md bg-[#0f203d] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1b2f52] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Exportar Excel (.xlsx)</span>
              <span className="sm:hidden">Excel</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
