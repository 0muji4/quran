'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// Reads after mount only, so the first paint uses `initial` and hydration
// matches. Not useSyncExternalStore: the lib/storage getters start a BFF
// refresh and must not run during render.
export function useStoredValue<T>(reader: () => T, initial: T, readKey?: unknown): [T, () => void] {
  const [value, setValue] = useState<T>(initial);
  const readerRef = useRef(reader);
  useEffect(() => {
    readerRef.current = reader;
  });

  const refresh = useCallback(() => {
    try {
      setValue(readerRef.current());
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh, readKey]);

  return [value, refresh];
}

export function useLocalStorageState<T>(reader: () => T, initial: T): [T, () => void] {
  const [value, refresh] = useStoredValue(reader, initial);

  useEffect(() => {
    const onStorage = () => refresh();
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', onStorage);
      return () => window.removeEventListener('storage', onStorage);
    }
    return undefined;
  }, [refresh]);

  return [value, refresh];
}
