import { createContext, useContext, useEffect, useState } from 'react';

export const InventoryContext = createContext(null);

export function useInventory() {
  return useContext(InventoryContext);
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

  if (result.path !== path || result.revision !== revision) return { loading: true };
  return result;
}
