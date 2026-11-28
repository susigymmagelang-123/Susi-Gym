import React, { createContext, useCallback, useContext, useEffect, useRef } from 'react';

interface BackHandlerEntry {
  id: string;
  close: () => void;
}

interface BackNavigationContextValue {
  pushLayer: (id: string, close: () => void) => void;
  removeLayer: (id: string) => void;
  pushPageHistory: (page: string) => void;
  triggerBack: () => void;
  registerPageBackHandler: (fn: () => boolean) => void;
}

const BackNavigationContext = createContext<BackNavigationContextValue | null>(null);

export function BackNavigationProvider({ children }: { children: React.ReactNode }) {
  const layersRef = useRef<BackHandlerEntry[]>([]);
  const closedByPopRef = useRef<Set<string>>(new Set());
  const skipNextPopRef = useRef(false);
  const pageBackHandlerRef = useRef<(() => boolean) | null>(null);

  useEffect(() => {
    if (!window.history.state?.sunsRoot) {
      window.history.replaceState({ ...(window.history.state || {}), sunsRoot: true }, '');
    }

    const onPopState = () => {
      if (skipNextPopRef.current) {
        skipNextPopRef.current = false;
        return;
      }

      if (layersRef.current.length > 0) {
        const top = layersRef.current.pop();
        if (top) {
          closedByPopRef.current.add(top.id);
          top.close();
          return;
        }
      }

      if (pageBackHandlerRef.current) {
        pageBackHandlerRef.current();
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const pushLayer = useCallback((id: string, close: () => void) => {
    layersRef.current = layersRef.current.filter((item) => item.id !== id);
    layersRef.current.push({ id, close });
    window.history.pushState({ sunsLayer: id }, '');
  }, []);

  const removeLayer = useCallback((id: string) => {
    if (closedByPopRef.current.has(id)) {
      closedByPopRef.current.delete(id);
      return;
    }

    const exists = layersRef.current.some((item) => item.id === id);
    if (!exists) return;

    layersRef.current = layersRef.current.filter((item) => item.id !== id);
    if (window.history.state?.sunsLayer === id) {
      skipNextPopRef.current = true;
      window.history.back();
    }
  }, []);

  const pushPageHistory = useCallback((page: string) => {
    window.history.pushState({ sunsPage: page }, '');
  }, []);

  const registerPageBackHandler = useCallback((fn: () => boolean) => {
    pageBackHandlerRef.current = fn;
  }, []);

  const triggerBack = useCallback(() => {
    if (layersRef.current.length > 0 || window.history.state?.sunsPage || window.history.state?.sunsLayer) {
      window.history.back();
      return;
    }
    if (pageBackHandlerRef.current) {
      pageBackHandlerRef.current();
    }
  }, []);

  return (
    <BackNavigationContext.Provider
      value={{ pushLayer, removeLayer, pushPageHistory, triggerBack, registerPageBackHandler }}
    >
      {children}
    </BackNavigationContext.Provider>
  );
}

export function useBackNavigation() {
  const ctx = useContext(BackNavigationContext);
  if (!ctx) throw new Error('useBackNavigation must be used within BackNavigationProvider');
  return ctx;
}

export function useAndroidBackModal(isOpen: boolean, id: string, onClose: () => void) {
  const { pushLayer, removeLayer } = useBackNavigation();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    pushLayer(id, () => onCloseRef.current());
    return () => {
      removeLayer(id);
    };
  }, [isOpen, id, pushLayer, removeLayer]);
}
