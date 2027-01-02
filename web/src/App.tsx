import React, { useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  Cloud,
  CloudOff,
  Database,
  Download,
  Dumbbell,
  Film,
  History,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { SSRShieldCrest } from './components/SSRLogo';
import {
  NavHomeIcon,
  NavNutritionIcon,
  NavRebirthIcon,
  NavTrainIcon,
} from './components/SSRNavIcons';
import { LoginScreen } from './components/LoginScreen';
import { ShieldAssistant } from './components/ShieldAssistant';
import { AuthProvider, useAuth } from './lib/auth';
import { StoreProvider, useStore } from './lib/store';
import { DashboardPage } from './pages/DashboardPage';
import { ExercisesPage } from './pages/ExercisesPage';
import { TemplatesPage } from './pages/TemplatesPage';
import { MediaVaultPage } from './pages/MediaVaultPage';
import { RebirthPage } from './pages/RebirthPage';
import { HistoryPage } from './pages/HistoryPage';
import { CalendarPage } from './pages/CalendarPage';
import { NutritionPage } from './pages/NutritionPage';
import type { NavigationTarget } from './lib/navigation';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: NavHomeIcon },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'nutrition', label: 'Nutrition', icon: NavNutritionIcon },
  { id: 'exercises', label: 'Exercises', icon: Dumbbell },
  { id: 'templates', label: 'Workouts', icon: NavTrainIcon },
  { id: 'media', label: 'Media Vault', icon: Film },
  { id: 'rebirth', label: 'Body', icon: NavRebirthIcon },
  { id: 'history', label: 'History & PRs', icon: History },
] as const;

function Shell() {
  const [tab, setTab] = useState<string>('dashboard');
  const [navTarget, setNavTarget] = useState<NavigationTarget | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const { data, syncMode, statusMessage, refresh, seedSupabase, resetLocalDemo } = useStore();
  const { user, signOut } = useAuth();

  function handleNavigate(target: string | NavigationTarget) {
    if (typeof target === 'string') {
      setTab(target);
      setNavTarget(null);
    } else {
      setTab(target.tab);
      setNavTarget(target);
    }
  }

  useEffect(() => {
    if (navTarget?.sessionId && tab === 'history') return;
    mainRef.current?.scrollTo({ top: 0 });
  }, [tab, navTarget?.sessionId]);

  function exportJson() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `supersoldier-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex min-h-screen flex-col md:h-screen md:flex-row md:overflow-hidden">
      {/* Sidebar */}
      <aside className="flex w-full shrink-0 flex-col justify-between border-b border-[#2E382E] bg-[#121612] p-4 md:h-full md:w-64 md:overflow-y-auto md:border-b-0 md:border-r">
        <div>
          <div className="flex items-center gap-3 px-2 py-2">
            <SSRShieldCrest className="h-10 w-10 shrink-0" />
            <div>
              <p className="font-[Oswald] text-lg font-bold uppercase tracking-wider text-[#EDE4CE] leading-tight">
                Project: Rebirth
              </p>
              <p className="font-mono text-[10px] uppercase tracking-widest text-[#C5A059]">
                TRAINING & PROGRESSION
              </p>
            </div>
          </div>

          <nav className="mt-6 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavigate(item.id)}
                  className={`relative flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-sm font-medium transition cursor-pointer not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-1.25 ${
                    active
                      ? 'bg-[#0E3A4D]/70 text-[#67E8F9] border-[#38BDF8]/40'
                      : 'border-transparent text-[#B3AA95] hover:bg-[#1C221C] hover:text-[#EDE4CE]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sync Status & Utilities */}
        <div className="mt-6 space-y-2.5 border-t border-[#2E382E] pt-4">
          <div className="rounded-lg border border-[#2E382E] bg-[#0E110E] p-3">
            <div className="flex items-center gap-2">
              {syncMode === 'supabase' ? (
                <Cloud className="h-4 w-4 text-[#4ADE80]" />
              ) : (
                <CloudOff className="h-4 w-4 text-[#C5A059]" />
              )}
              <span className="font-mono text-[11px] uppercase text-[#EDE4CE]">
                {syncMode === 'supabase' ? 'Supabase Live' : 'Local Sandbox'}
              </span>
            </div>
            <p className="mt-1 font-mono text-[10px] text-[#7A7566]">
              {syncMode === 'supabase'
                ? 'Synced with mobile field app.'
                : 'Add web/.env.local to sync with Supabase.'}
            </p>
            {syncMode === 'supabase' ? (
              <div className="mt-2 flex gap-2">
                <button
                  onClick={() => void refresh()}
                  className="flex flex-1 items-center justify-center gap-1 rounded border border-[#2E382E] py-1 font-mono text-[10px] text-[#B3AA95] hover:text-[#EDE4CE] cursor-pointer"
                >
                  <RefreshCw className="-ml-0.5 h-3 w-3" /> Sync
                </button>
                <button
                  onClick={() => void seedSupabase()}
                  className="flex flex-1 items-center justify-center gap-1 rounded border border-[#38BDF8]/40 py-1 font-mono text-[10px] text-[#67E8F9] hover:bg-[#0E3A4D]/50 cursor-pointer"
                >
                  <Database className="-ml-0.5 h-3 w-3" /> Seed DB
                </button>
              </div>
            ) : (
              <button
                onClick={resetLocalDemo}
                className="mt-2 w-full rounded border border-[#2E382E] py-1 font-mono text-[10px] text-[#7A7566] hover:text-[#EDE4CE] cursor-pointer"
              >
                Reset Starter Data
              </button>
            )}
          </div>

          <button
            onClick={exportJson}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#2E382E] py-2 font-mono text-xs text-[#B3AA95] hover:border-[#C5A059]/50 hover:text-[#E2C07A] cursor-pointer"
          >
            <Download className="-ml-0.5 h-3.5 w-3.5" /> Export Backup JSON
          </button>

          {user && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2">
              <span className="truncate font-mono text-[10px] text-[#B3AA95]" title={user.email ?? ''}>
                {user.email}
              </span>
              <button
                onClick={() => void signOut()}
                title="Sign out"
                className="flex shrink-0 items-center gap-1 rounded border border-[#2E382E] px-2 py-1 font-mono text-[10px] text-[#B3AA95] transition hover:border-[#C83232]/60 hover:text-[#FCA5A5] cursor-pointer"
              >
                <LogOut className="h-3 w-3" /> Sign Out
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main ref={mainRef} className="min-w-0 flex-1 overflow-y-auto [scrollbar-gutter:stable] p-5 md:p-8">
        <div className="mx-auto max-w-6xl">
          {tab === 'dashboard' && <DashboardPage onNavigate={handleNavigate} />}
          {tab === 'calendar' && <CalendarPage onNavigate={handleNavigate} />}
          {tab === 'nutrition' && (
            <NutritionPage
              initialDate={navTarget?.tab === 'nutrition' ? navTarget.dateKey : undefined}
            />
          )}
          {tab === 'exercises' && <ExercisesPage />}
          {tab === 'templates' && (
            <TemplatesPage
              initialTemplateId={navTarget?.tab === 'templates' ? navTarget.templateId : undefined}
            />
          )}
          {tab === 'media' && <MediaVaultPage />}
          {tab === 'rebirth' && <RebirthPage />}
          {tab === 'history' && (
            <HistoryPage
              highlightSessionId={navTarget?.tab === 'history' ? navTarget.sessionId : undefined}
            />
          )}
        </div>
      </main>

      {/* Persistent Bottom-Right Shield Assistant */}
      <ShieldAssistant onNavigate={handleNavigate} />

      {/* Toast */}
      {statusMessage && (
        <div className="fixed bottom-6 right-24 z-50 rounded-lg border border-[#38BDF8]/50 bg-[#0E3A4D] px-4 py-2.5 font-mono text-xs text-[#67E8F9] shadow-xl">
          {statusMessage}
        </div>
      )}
    </div>
  );
}

function AuthGate() {
  const { authRequired, loading, user } = useAuth();

  if (authRequired && loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4">
        <SSRShieldCrest className="h-12 w-12 animate-pulse" />
        <p className="font-mono text-xs uppercase tracking-widest text-[#B3AA95]">
          Verifying clearance...
        </p>
      </div>
    );
  }

  if (authRequired && !user) {
    return <LoginScreen />;
  }

  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  );
}
