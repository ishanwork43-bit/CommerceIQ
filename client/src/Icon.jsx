import React from 'react';
import logo from './logo.svg';

const paths = {
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M21 14A9.2 9.2 0 1 1 10 3a8 8 0 0 0 11 11Z',
  users: 'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M16 4a3.5 3.5 0 0 1 0 7 M18 14q4 1 4 6',
  box: 'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M7.5 4.5l9 5',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  chart: 'M3 3v18h18 M7 15l5-6 4 3 5-7 M16 5h5v5',
  bell: 'M5 10a7 7 0 0 1 14 0c0 6 2 6 2 8H3c0-2 2-2 2-8 M10 21h4',
  sale: 'M5 7h14l2 14H3z M9 10V6a3 3 0 0 1 6 0v4',
  stock: 'M2 8l10-5 10 5-10 5z M2 12l10 5 10-5 M2 16l10 5 10-5',
  exit: 'M10 3H4v18h6 M9 12h12 M16 7l5 5-5 5',
  plus: 'M5 12h14M12 5v14',
  close: 'M6 6l12 12M18 6L6 18',
  right: 'M4 12h16 M14 6l6 6-6 6',
  left: 'M15 6l-6 6 6 6',
  next: 'M9 6l6 6-6 6',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0z M16 16l5 5',
  edit: 'M4 16L16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1z M14 6l4 4',
  archive: 'M3 4h18v5H3z M5 9v11h14V9 M10 13h4',
  eye: 'M2 12Q12-3 22 12 12 27 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  hidden: 'M3 3l18 18 M3 10l-1 2q6 9 14 6 M8 6q8-3 14 6l-2 3',
  check: 'M4 12l5 5L20 6',
  refresh: 'M20 10a8 8 0 1 0-1 7 M20 4v6h-6',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3 M12 14v3',
  mail: 'M3 5h18v14H3z M3 6l9 7 9-7'
};

export function Icon({ name, size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]} />
  </svg>;
}

export function Brand() {
  return <div className="brand">
    <img src={logo} alt="" width="34" height="36" />
    <span>Commerce<b>IQ</b></span>
  </div>;
}
