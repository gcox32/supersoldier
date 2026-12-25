import React from 'react';

export function SSRShieldCrest({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="50" cy="50" r="46" fill="#B91C1C" stroke="#C5A059" strokeWidth="3" />
      <circle cx="50" cy="50" r="35" fill="#EDE4CE" />
      <circle cx="50" cy="50" r="24" fill="#B91C1C" />
      <circle cx="50" cy="50" r="14" fill="#1E3A5F" />
      <path
        d="M50 38L53.2 46.8H62.5L55 52.3L57.9 61.2L50 55.8L42.1 61.2L45 52.3L37.5 46.8H46.8L50 38Z"
        fill="#EDE4CE"
      />
    </svg>
  );
}
