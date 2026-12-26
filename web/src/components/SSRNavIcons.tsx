import React from 'react';

interface IconProps {
  className?: string;
}

/** SSR Shield Crest — matches iOS TabHome.svg */
export function NavHomeIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 26 26" fill="none" className={className} aria-hidden="true">
      <circle cx="13" cy="13" r="10.5" stroke="currentColor" strokeWidth="2.1" />
      <circle cx="13" cy="13" r="6.7" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M13 8.2L14.25 11.45L17.7 11.6L15 13.75L15.9 17.1L13 15.15L10.1 17.1L11 13.75L8.3 11.6L11.75 11.45L13 8.2Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Olympic Barbell — matches iOS TabTrain.svg */
export function NavTrainIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 26 26" fill="none" className={className} aria-hidden="true">
      <rect x="1.5" y="11.8" width="23" height="2.4" rx="1.2" fill="currentColor" />
      <rect x="3.2" y="7.5" width="2.5" height="11" rx="1.1" fill="currentColor" />
      <rect x="6.5" y="5" width="3.1" height="16" rx="1.3" fill="currentColor" />
      <rect x="16.4" y="5" width="3.1" height="16" rx="1.3" fill="currentColor" />
      <rect x="20.3" y="7.5" width="2.5" height="11" rx="1.1" fill="currentColor" />
    </svg>
  );
}

/** Fuel Bowl — matches iOS TabNutrition.svg */
export function NavNutritionIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 26 26" fill="none" className={className} aria-hidden="true">
      <path d="M8.5 9.2V5.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M13 8.8V4.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M17.5 9.2V5.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M3.2 12.2C3.2 11.65 3.65 11.2 4.2 11.2H21.8C22.35 11.2 22.8 11.65 22.8 12.2V13C22.8 17.55 19.65 20.6 15.5 21.35V22.1C15.5 22.65 15.05 23.1 14.5 23.1H11.5C10.95 23.1 10.5 22.65 10.5 22.1V21.35C6.35 20.6 3.2 17.55 3.2 13V12.2Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Body / V-Taper Silhouette — matches iOS TabRebirth.svg */
export function NavRebirthIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 26 26" fill="none" className={className} aria-hidden="true">
      <circle cx="13" cy="4.6" r="2.5" fill="currentColor" />
      <path
        d="M7.6 8.6C6.4 8.6 5.5 9.4 5.2 10.6L4.3 14.3C4.1 15.1 4.6 15.9 5.4 16.1C6.2 16.3 7 15.8 7.2 15L7.9 12.1L8.9 12.1L9.5 16.2L8.9 22.1C8.8 22.9 9.4 23.6 10.2 23.7C11 23.8 11.7 23.2 11.8 22.4L12.4 17.6H13.6L14.2 22.4C14.3 23.2 15 23.8 15.8 23.7C16.6 23.6 17.2 22.9 17.1 22.1L16.5 16.2L17.1 12.1L18.1 12.1L18.8 15C19 15.8 19.8 16.3 20.6 16.1C21.4 15.9 21.9 15.1 21.7 14.3L20.8 10.6C20.5 9.4 19.6 8.6 18.4 8.6H7.6Z"
        fill="currentColor"
      />
    </svg>
  );
}
