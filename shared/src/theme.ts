export const SSR_COLORS = {
  // Deep SSR Bunker & Field Olive-Charcoal
  bgPrimary: '#0E110E',
  bgSecondary: '#161B16',
  bgCard: '#1C221C',
  bgElevated: '#242C24',
  border: '#2E382E',
  borderBright: '#3F4D3F',

  // Aged Dossier Cream / Military Stencil Text
  textPrimary: '#EDE4CE',
  textSecondary: '#B3AA95',
  textMuted: '#7A7566',

  // Vita-Ray Chamber Cyan-Blue
  vitaRay: '#38BDF8',
  vitaRayBright: '#67E8F9',
  vitaRayDim: '#0E3A4D',

  // Captain's Shield / Classified Stamp Crimson
  crimson: '#C83232',
  crimsonBright: '#EF4444',
  crimsonDim: '#471515',

  // Tarnished Brass / Army Gold
  brass: '#C5A059',
  brassBright: '#E2C07A',
  brassDim: '#3D3118',

  // Olive / Tactical Status
  olive: '#4A5D3F',
  success: '#4ADE80',
  warning: '#FBBF24',
} as const;

export const MUSCLE_GROUP_LABELS: Record<string, string> = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  neck: 'Neck',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
  core: 'Core',
  full_body: 'Full Body',
};

export const EQUIPMENT_LABELS: Record<string, string> = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  cable: 'Cable',
  machine: 'Machine',
  bodyweight: 'Bodyweight',
  kettlebell: 'Kettlebell',
  bands: 'Bands',
  other: 'Other',
};

export const LEVERAGE_TIER_LABELS: Record<'apex' | 'high' | 'standard', string> = {
  apex: 'Apex Leverage',
  high: 'High Leverage',
  standard: 'Standard',
};
