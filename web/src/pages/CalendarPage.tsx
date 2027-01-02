import React from 'react';
import { WorkoutCalendar } from '../components/WorkoutCalendar';
import type { NavigateFn } from '../lib/navigation';

interface CalendarPageProps {
  onNavigate?: NavigateFn;
}

export function CalendarPage({ onNavigate }: CalendarPageProps) {
  return (
    <div className="space-y-6">
      <div>
        <span className="font-mono text-[11px] uppercase tracking-widest text-[#38BDF8]">
          PROJECT: REBIRTH // SCHEDULE
        </span>
        <h1 className="font-[Oswald] text-3xl font-bold uppercase tracking-wider text-[#EDE4CE]">
          Training Calendar
        </h1>
        <p className="mt-1 text-sm text-[#B3AA95]">
          Review completed workouts and schedule upcoming sessions across the month.
        </p>
      </div>

      <WorkoutCalendar onNavigate={onNavigate} />
    </div>
  );
}
