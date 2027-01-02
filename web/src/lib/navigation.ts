export interface NavigationTarget {
  tab: string;
  /** Target local YYYY-MM-DD date (used when navigating to Nutrition). */
  dateKey?: string;
  /** Target completed workout session ID (used when navigating to History & PRs). */
  sessionId?: string;
  /** Target workout template ID (used when navigating to Workouts / Templates). */
  templateId?: string;
}

export type NavigateFn = (target: string | NavigationTarget) => void;
