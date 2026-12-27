import React, { useState } from 'react';
import {
  Banknote,
  Bell,
  BookOpen,
  CalendarClock,
  ChartColumn,
  CircleDollarSign,
  ClipboardCheck,
  Database,
  Download,
  FileText,
  GraduationCap,
  Handshake,
  HardHat,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShoppingBag,
  Truck,
  UserCheck,
  UserCog,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type { AppSection } from '../types/operations';
import type { ServerState } from '../utils/server';
import type { SaveStatus } from '../utils/useServerDataset';
import { HalconLogo } from './shared/UiPrimitives';

const ICONOS: Record<string, typeof LayoutDashboard> = {
  ficha: FileText,
  calendario: CalendarClock,
  empleado: HardHat,
  control: UserCheck,
  nomina: Banknote,
  ventas: CircleDollarSign,
  compras: ShoppingBag,
  productos: Package,
  contabilidad: BookOpen,
  alianzas: Handshake,
};

interface NavItem {
  id: AppSection;
  label: string;
  icon: typeof LayoutDashboard;
  count?: number;
}

interface AppShellProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  session: ServerState;
  saveStatus: SaveStatus;
  onLogout: () => void;
  onExportXlsx?: () => void;
  alertCount: number;
  children: React.ReactNode;
}

/** Menú de cada rol: solo lo que el servidor le permite ver. */
function buildNav(session: ServerState, alertCount: number): Array<{ name: string; items: NavItem[] }> {
  const fixed = (id: AppSection, label: string, icon: typeof LayoutDashboard, count?: number): NavItem[] =>
    session.secciones.includes(id) ? [{ id, label, icon, count }] : [];
  const modules = (group: string): NavItem[] =>
    session.modulos
      .filter((m) => m.grupo === group)
      .map((m) => ({ id: `m:${m.clave}` as const, label: m.nombre, icon: ICONOS[m.icono] ?? FileText }));

  return [
    {
      name: '',
      items: [
        ...fixed('resumen', 'Inicio', LayoutDashboard),
        ...fixed('alertas', 'Alertas', Bell, alertCount),
      ],
    },
    {
      name: 'Equipos',
      items: [
        ...fixed('flota', 'Flota y maquinaria', Truck),
        ...fixed('mantenimiento', 'Mantenimiento y GPS', Wrench),
        ...fixed('preoperacionales', 'Checklist preoperacional', ClipboardCheck),
        ...modules('Equipos'),
      ],
    },
    {
      name: 'Personas',
      items: [
        ...modules('Personas'),
        ...fixed('capacitaciones', 'Capacitaciones', GraduationCap),
        ...fixed('candidatos', 'Candidatos', Users),
      ],
    },
    {
      name: 'Administración',
      items: [...modules('Administración'), ...fixed('reportes', 'Reportes', ChartColumn)],
    },
    {
      name: 'Ajustes',
      items: [
        ...fixed('usuarios', 'Usuarios', UserCog),
        ...fixed('integracion', 'Respaldo de datos', Database),
        { id: 'clave' as const, label: 'Mi contraseña', icon: KeyRound },
      ],
    },
  ].filter((g) => g.items.length > 0);
}

export function AppShell({
  activeSection,
  onSelectSection,
  session,
  saveStatus,
  onLogout,
  onExportXlsx,
  alertCount,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [emblemFailed, setEmblemFailed] = useState(false);

  const groups = buildNav(session, alertCount);

  const handleNav = (id: AppSection) => {
    onSelectSection(id);
    setMobileMenuOpen(false);
  };

  const currentLabel = groups.flatMap((g) => g.items).find((i) => i.id === activeSection)?.label;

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

      <nav className="flex-1 overflow-y-auto px-3 py-3" aria-label="Módulos del panel">
        {groups.map((group) => (
          <div key={group.name} className="mb-3">
            {group.name && <p className="px-3 pb-1 pt-2 text-xs font-semibold text-slate-400">{group.name}</p>}
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-semibold transition-colors ${
                    active ? 'bg-[#c1963c] text-[#0f203d]' : 'text-slate-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {!!item.count && (
                    <span className="rounded-full bg-red-700 px-2 py-0.5 text-[11px] tabular-nums text-white">{item.count}</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="mb-3">
          <p className="text-[11px] font-medium text-slate-300">Sesión activa</p>
          <p className="truncate font-mono text-xs text-white" title={session.correo}>
            {session.correo}
          </p>
          <p className="text-[11px] text-slate-300">{session.roles[session.rol]}</p>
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
                Panel / {currentLabel}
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
            {onExportXlsx && (
            <button
              type="button"
              onClick={onExportXlsx}
              className="inline-flex items-center gap-2 rounded-md bg-[#0f203d] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1b2f52] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Exportar Excel (.xlsx)</span>
              <span className="sm:hidden">Excel</span>
            </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
