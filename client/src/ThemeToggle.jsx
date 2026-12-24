import React, { useState } from 'react';
import { Icon } from './Icon.jsx';

export default function ThemeToggle() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  const next = theme === 'dark' ? 'light' : 'dark';
  const label = 'Switch to ' + next + ' mode';

  function toggle() {
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try {
      localStorage.setItem('commerceiq.theme', next);
    } catch {
      // The current page still works when browser storage is blocked.
    }
  }

  return <button type="button" className="icon theme" onClick={toggle}
    title={label} aria-label={label}>
    <Icon name={next === 'light' ? 'sun' : 'moon'} size={20} />
  </button>;
}
