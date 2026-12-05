import { describe, it, expect, beforeEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { App } from '../App';
import { SESSION_STORAGE_KEY } from '../constants';

describe('Admin routing render smoke test', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('renders /admin without throwing after login session is set', async () => {
    sessionStorage.setItem(SESSION_STORAGE_KEY, 'user-super-admin');
    window.history.pushState({}, '', '/admin');
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    const errors: unknown[] = [];
    const onError = (e: ErrorEvent) => errors.push(e.error ?? e.message);
    window.addEventListener('error', onError);

    root.render(<App />);
    await new Promise((r) => setTimeout(r, 800));

    window.removeEventListener('error', onError);
    expect(errors).toEqual([]);
    expect(container.textContent?.trim().length).toBeGreaterThan(0);
    root.unmount();
    container.remove();
  });
});
