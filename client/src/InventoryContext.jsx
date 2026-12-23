import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

import { watchInventory } from './realtime.js';

export const InventoryContext = createContext(null);

export function useInventory() {
  return useContext(InventoryContext);
}

export function useInventorySync(token, notify, logout) {
  const [connection, setConnection] = useState('Connecting');
  const [revision, setRevision] = useState(0);
  const pending = useRef(null);

  // A local save and its socket event often arrive together. Reload once.
  const refresh = useCallback(() => {
    if (pending.current) return;
    pending.current = setTimeout(() => {
      pending.current = null;
      setRevision(value => value + 1);
    }, 100);
  }, []);

  useEffect(() => {
    const stop = watchInventory(token, { status: setConnection, refresh, notify, logout });
    return () => {
      stop();
      clearTimeout(pending.current);
      pending.current = null;
    };
  }, [token, refresh, notify, logout]);

  return { connection, revision, refresh };
}

// Cancel an older request if a new search or an inventory change supersedes it.
export function useLoad(api, path, revision) {
  const [result, setResult] = useState({});
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) setResult({ path, revision, data });
      })
      .catch(error => {
        if (!controller.signal.aborted) setResult({ path, revision, error: error.message });
      });
    return () => controller.abort();
  }, [api, path, revision]);

  if (result.path !== path) return { loading: true };
  if (result.revision !== revision) return { loading: true, data: result.data };
  return result;
}
