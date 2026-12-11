import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ecoUnsavedConfirm } from '../components/shared/EcoDialog';

export interface UnsavedGuardConfig {
  isDirty: boolean;
  message: string;
  saveLabel: string;
  onSave: () => Promise<boolean>;
  onDiscard?: () => void;
}

interface UnsavedChangesContextValue {
  isDirty: boolean;
  setGuard: (config: UnsavedGuardConfig | null) => void;
  confirmIfDirty: () => Promise<boolean>;
}

const UnsavedChangesContext = createContext<UnsavedChangesContextValue>({
  isDirty: false,
  setGuard: () => undefined,
  confirmIfDirty: async () => true,
});

export const UnsavedChangesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const guardRef = useRef<UnsavedGuardConfig | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  const setGuard = useCallback((config: UnsavedGuardConfig | null) => {
    guardRef.current = config;
    setIsDirty(Boolean(config?.isDirty));
  }, []);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const confirmIfDirty = useCallback(async (): Promise<boolean> => {
    const current = guardRef.current;
    if (!current || !current.isDirty) return true;

    const action = await ecoUnsavedConfirm({
      title: 'Perubahan Belum Disimpan',
      message: current.message,
      saveLabel: current.saveLabel,
    });

    if (action === 'save') {
      const saved = await current.onSave();
      if (saved) {
        setIsDirty(false);
        return true;
      }
      return false;
    }

    if (action === 'discard') {
      current.onDiscard?.();
      setIsDirty(false);
      return true;
    }

    return false;
  }, []);

  return (
    <UnsavedChangesContext.Provider value={{ isDirty, setGuard, confirmIfDirty }}>
      {children}
    </UnsavedChangesContext.Provider>
  );
};

export function useUnsavedChanges(): UnsavedChangesContextValue {
  return useContext(UnsavedChangesContext);
}
