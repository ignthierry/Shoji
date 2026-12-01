"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { MotionConfig } from "framer-motion";

interface ElderlyModeContextValue {
  elderlyMode: boolean;
  toggleElderlyMode: () => Promise<void>;
  setElderlyModeLocal: (value: boolean) => void;
}

const ElderlyModeContext = createContext<ElderlyModeContextValue>({
  elderlyMode: false,
  toggleElderlyMode: async () => {},
  setElderlyModeLocal: () => {},
});

const STORAGE_KEY = "shoji_elderly_mode";

export function ElderlyModeProvider({
  children,
  initialValue = false,
}: {
  children: React.ReactNode;
  initialValue?: boolean;
}) {
  const [elderlyMode, setElderlyMode] = useState<boolean>(initialValue);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "true") {
      setElderlyMode(true);
    } else if (saved === "false") {
      setElderlyMode(false);
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.elderly = elderlyMode ? "true" : "false";
    window.localStorage.setItem(STORAGE_KEY, String(elderlyMode));
  }, [elderlyMode]);

  // Registrasi Service Worker PWA untuk dukungan offline kontak darurat
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  const setElderlyModeLocal = (value: boolean) => {
    setElderlyMode(value);
  };

  const toggleElderlyMode = async () => {
    const next = !elderlyMode;
    setElderlyMode(next);
    // Sinkronkan ke profil pengguna di database jika sedang login
    try {
      await fetch("/api/auth/elderly-mode", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ elderlyMode: next }),
      });
    } catch {
      // Tetap tersimpan di perangkat secara lokal meski offline
    }
  };

  return (
    <ElderlyModeContext.Provider
      value={{ elderlyMode, toggleElderlyMode, setElderlyModeLocal }}
    >
      <MotionConfig reducedMotion={elderlyMode ? "always" : "user"}>
        {children}
      </MotionConfig>
    </ElderlyModeContext.Provider>
  );
}

export function useElderlyMode() {
  return useContext(ElderlyModeContext);
}
