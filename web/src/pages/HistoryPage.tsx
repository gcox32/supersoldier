import React, { useEffect, useRef, useState } from 'react';
import { Award, Check, Scale, Trash2, X } from 'lucide-react';
import {
  calculateEstimated1RM,
  computePersonalRecords,
  formatSetWeightLabel,
  getEffectiveSetWeightLbs,
  isBodyweightExercise,
  resolveSessionBodyweightLbs,
  resolveTrackingMode,
} from '@supersoldier/shared';
import { useStore } from '../lib/store';
import { ModalDialog } from '../components/ModalDialog';

export function HistoryPage({ highlightSessionId }: { highlightSessionId?: string | null } = {}) {
  const { data, deleteSession, updateSessionBodyweight } = useStore();
  const [pendingDeleteSession, setPendingDeleteSession] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [editingBwSessionId, setEditingBwSessionId] = useState<string | null>(null);
  const [bwDraft, setBwDraft] = useState('');
  const sessionRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (!highlightSessionId) return;
    const raf = window.requestAnimationFrame(() => {
      sessionRefs.current[highlightSessionId]?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [highlightSessionId]);

  const exerciseById = new Map(data.exercises.map((e) => [e.id, e]));
  const exerciseNames = Object.fromEntries(data.exercises.map((e) => [e.id, e.name]));
  const prs = computePersonalRecords(data.sessions, exerciseNames, {
    exercises: data.exercises,
    biometricReadings: data.biometricReadings,
    bodyMetrics: data.bodyMetrics,
  });

  function startEditBw(sessionId: string, currentBw: number | null) {
    setEditingBwSessionId(sessionId);
    setBwDraft(currentBw != null ? String(currentBw) : '');
  }

  function saveEditBw(sessionId: string) {
    const trimmed = bwDraft.trim();
    const parsed = trimmed === '' ? null : parseFloat(trimmed);
    if (trimmed !== '' && (!Number.isFinite(parsed) || (parsed ?? 0) <= 0)) {
      return;
    }
    setEditingBwSessionId(null);
    void updateSessionBodyweight(sessionId, parsed);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[Oswald] text-3xl font-bold uppercase tracking-wider text-[#EDE4CE]">
          Workout History & PRs
        </h1>
        <p className="font-mono text-xs text-[#7A7566]">
          SYNCED WORKOUT HISTORY FROM MOBILE FIELD APP
        </p>
      </div>

      {/* All-Time PRs */}
      <div className="ssr-card rounded-xl p-5">
        <h2 className="mb-3 flex items-center gap-2 font-[Oswald] text-lg uppercase tracking-wider text-[#E2C07A]">
          <Award className="h-5 w-5" /> All-Time Personal Records
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {prs.map((pr) => (
            <div
              key={pr.exerciseId}
              className="rounded-lg border border-[#2E382E] bg-[#111511] p-3.5"
            >
              <p className="font-medium text-[#EDE4CE]">{pr.exerciseName}</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#67E8F9]">
                {pr.estimated1RM} lb <span className="text-xs font-normal text-[#7A7566]">e1RM</span>
              </p>
              <p className="font-mono text-xs text-[#B3AA95]">
                Best set:{' '}
                {formatSetWeightLabel(pr.bestWeightLbs, Boolean(pr.isBodyweight), pr.bodyweightLbs)}{' '}
                × {pr.bestReps} · {new Date(pr.achievedAt).toLocaleDateString()}
              </p>
            </div>
          ))}
          {prs.length === 0 && (
            <p className="font-mono text-xs text-[#7A7566]">No PRs recorded yet.</p>
          )}
        </div>
      </div>

      {/* Session List */}
      <div className="space-y-4">
        {data.sessions.map((session) => {
          const resolvedBw = resolveSessionBodyweightLbs(
            session,
            data.biometricReadings,
            data.bodyMetrics
          );
          const isExplicitBw = session.bodyweightLbs != null && session.bodyweightLbs > 0;
          const isEditingBw = editingBwSessionId === session.id;

          const isHighlighted = highlightSessionId === session.id;

          return (
            <div
              key={session.id}
              ref={(el) => {
                sessionRefs.current[session.id] = el;
              }}
              className={`ssr-card scroll-mt-6 rounded-xl p-5 transition ${
                isHighlighted ? 'border-[#38BDF8]/70 ring-1 ring-[#38BDF8]/30' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#2E382E] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="font-[Oswald] text-xl uppercase tracking-wide text-[#EDE4CE]">
                      {session.name}
                    </h3>
                    {isEditingBw ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          saveEditBw(session.id);
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="number"
                          step="0.1"
                          min="1"
                          value={bwDraft}
                          onChange={(e) => setBwDraft(e.target.value)}
                          placeholder="180.0"
                          autoFocus
                          className="w-20 rounded border border-[#38BDF8]/60 bg-[#111511] px-2 py-0.5 font-mono text-xs text-[#EDE4CE] outline-none"
                        />
                        <span className="font-mono text-[11px] text-[#7A7566]">lb</span>
                        <button
                          type="submit"
                          className="rounded bg-[#0E3A4D] p-1 text-[#67E8F9] hover:bg-[#15526B] cursor-pointer"
                          title="Save session bodyweight"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingBwSessionId(null)}
                          className="rounded p-1 text-[#7A7566] hover:text-[#EDE4CE] cursor-pointer"
                          title="Cancel"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEditBw(session.id, resolvedBw)}
                        className="inline-flex items-center gap-1.5 rounded border border-[#2E382E] bg-[#161C16] px-2 py-0.5 font-mono text-[11px] text-[#B3AA95] hover:border-[#38BDF8]/50 hover:text-[#EDE4CE] transition cursor-pointer"
                        title={
                          isExplicitBw
                            ? 'Snapshotted bodyweight for this session (click to edit)'
                            : resolvedBw != null
                              ? 'Inferred from biometric history (click to lock or edit)'
                              : 'Set bodyweight snapshot for this session'
                        }
                      >
                        <Scale className="h-3 w-3 text-[#C5A059]" />
                        {resolvedBw != null
                          ? `BW ${resolvedBw} lb${isExplicitBw ? '' : ' (est)'}`
                          : 'Set BW'}
                      </button>
                    )}
                  </div>
                  <p className="font-mono text-xs text-[#7A7566]">
                    {new Date(session.startedAt).toLocaleString()} ·{' '}
                    {session.sets.filter((s) => s.completed).length} completed sets
                  </p>
                  {session.notes && <p className="mt-1 text-xs text-[#B3AA95]">{session.notes}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => setPendingDeleteSession({ id: session.id, name: session.name })}
                  className="rounded p-1.5 text-[#7A7566] hover:text-[#EF4444] cursor-pointer"
                  title="Delete workout session"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead className="text-[#7A7566]">
                    <tr>
                      <th className="py-1.5 pr-4">EXERCISE</th>
                      <th className="py-1.5 pr-4">SET</th>
                      <th className="py-1.5 pr-4">LOAD</th>
                      <th className="py-1.5 pr-4">REPS / DIST</th>
                      <th className="py-1.5 pr-4">METRIC</th>
                      <th className="py-1.5">STATUS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#212720]">
                    {session.sets.map((s) => {
                      const ex = exerciseById.get(s.exerciseId);
                      const mode = resolveTrackingMode(ex);
                      const isBw = isBodyweightExercise(ex);
                      const effectiveWeight = getEffectiveSetWeightLbs(s, ex, resolvedBw);
                      const e1rm = calculateEstimated1RM(effectiveWeight, s.reps);

                      let loadDisplay = formatSetWeightLabel(s.weightLbs, isBw, resolvedBw);
                      let outputDisplay = String(s.reps);
                      let metricDisplay = e1rm > 0 ? `${e1rm} lb` : '—';

                      if (mode === 'load_carry') {
                        loadDisplay = formatSetWeightLabel(s.weightLbs, false, null);
                        if (s.distanceMeters != null && s.distanceMeters > 0) {
                          outputDisplay = `${s.distanceMeters}m`;
                          metricDisplay =
                            s.weightLbs > 0
                              ? `${Math.round(s.weightLbs * s.distanceMeters).toLocaleString()} lb·m`
                              : '—';
                        } else if (s.durationSeconds != null && s.durationSeconds > 0) {
                          outputDisplay = `${s.durationSeconds}s`;
                          metricDisplay = '—';
                        } else {
                          outputDisplay = s.reps > 0 ? String(s.reps) : '—';
                          metricDisplay = '—';
                        }
                      } else if (mode === 'time_only') {
                        loadDisplay = '—';
                        outputDisplay =
                          s.durationSeconds != null && s.durationSeconds > 0
                            ? `${s.durationSeconds}s`
                            : s.reps > 0
                              ? String(s.reps)
                              : '—';
                        metricDisplay = '—';
                      } else if (mode === 'time_distance') {
                        loadDisplay =
                          s.durationSeconds != null && s.durationSeconds > 0
                            ? `${s.durationSeconds}s`
                            : '—';
                        outputDisplay =
                          s.distanceMeters != null && s.distanceMeters > 0
                            ? `${s.distanceMeters}m`
                            : s.reps > 0
                              ? String(s.reps)
                              : '—';
                        metricDisplay = '—';
                      }

                      return (
                        <tr key={s.id}>
                          <td className="py-2 pr-4 text-[#EDE4CE]">
                            {exerciseNames[s.exerciseId] ?? s.exerciseId}
                          </td>
                          <td className="py-2 pr-4 text-[#B3AA95]">#{s.setNumber}</td>
                          <td className="py-2 pr-4 text-[#EDE4CE]">{loadDisplay}</td>
                          <td className="py-2 pr-4 text-[#EDE4CE]">{outputDisplay}</td>
                          <td className="py-2 pr-4 text-[#67E8F9]">{metricDisplay}</td>
                          <td className="py-2">
                            {s.isPr ? (
                              <span className="rounded bg-[#471515] px-2 py-0.5 text-[10px] font-bold text-[#EF4444]">
                                NEW PR
                              </span>
                            ) : (
                              <span className="text-[#7A7566]">LOGGED</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>

      <ModalDialog
        open={pendingDeleteSession !== null}
        onClose={() => setPendingDeleteSession(null)}
        onConfirm={() => {
          if (!pendingDeleteSession) return;
          const id = pendingDeleteSession.id;
          setPendingDeleteSession(null);
          void deleteSession(id);
        }}
        title="Delete Workout Session"
        tone="danger"
        confirmLabel="Delete Workout"
        description={
          pendingDeleteSession ? (
            <>
              Permanently delete{' '}
              <span className="font-semibold text-[#EDE4CE]">"{pendingDeleteSession.name}"</span>{' '}
              and all logged sets from your workout history?
            </>
          ) : null
        }
      />
    </div>
  );
}
