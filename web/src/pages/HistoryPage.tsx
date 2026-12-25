import React from 'react';
import { Award, Trash2 } from 'lucide-react';
import { calculateEstimated1RM, computePersonalRecords } from '@supersoldier/shared';
import { useStore } from '../lib/store';

export function HistoryPage() {
  const { data, deleteSession } = useStore();
  const exerciseNames = Object.fromEntries(data.exercises.map((e) => [e.id, e.name]));
  const prs = computePersonalRecords(data.sessions, exerciseNames);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[Oswald] text-3xl font-bold uppercase tracking-wider text-[#EDE4CE]">
          Mission Logs & PR Ledger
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
                Best set: {pr.bestWeightLbs} lb × {pr.bestReps} ·{' '}
                {new Date(pr.achievedAt).toLocaleDateString()}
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
        {data.sessions.map((session) => (
          <div key={session.id} className="ssr-card rounded-xl p-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#2E382E] pb-3">
              <div>
                <h3 className="font-[Oswald] text-xl uppercase tracking-wide text-[#EDE4CE]">
                  {session.name}
                </h3>
                <p className="font-mono text-xs text-[#7A7566]">
                  {new Date(session.startedAt).toLocaleString()} ·{' '}
                  {session.sets.filter((s) => s.completed).length} completed sets
                </p>
                {session.notes && <p className="mt-1 text-xs text-[#B3AA95]">{session.notes}</p>}
              </div>
              <button
                onClick={() => {
                  if (confirm(`Delete mission "${session.name}"?`)) {
                    void deleteSession(session.id);
                  }
                }}
                className="rounded p-1.5 text-[#7A7566] hover:text-[#EF4444] cursor-pointer"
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
                    <th className="py-1.5 pr-4">WEIGHT</th>
                    <th className="py-1.5 pr-4">REPS</th>
                    <th className="py-1.5 pr-4">e1RM</th>
                    <th className="py-1.5">STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#212720]">
                  {session.sets.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2 pr-4 text-[#EDE4CE]">
                        {exerciseNames[s.exerciseId] ?? s.exerciseId}
                      </td>
                      <td className="py-2 pr-4 text-[#B3AA95]">#{s.setNumber}</td>
                      <td className="py-2 pr-4 text-[#EDE4CE]">{s.weightLbs} lb</td>
                      <td className="py-2 pr-4 text-[#EDE4CE]">{s.reps}</td>
                      <td className="py-2 pr-4 text-[#67E8F9]">
                        {calculateEstimated1RM(s.weightLbs, s.reps)} lb
                      </td>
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
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
