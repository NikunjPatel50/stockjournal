import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState, type AppStateStatus } from "react-native";
import {
  authenticateWithBiometrics,
  biometricLabel,
  canUseBiometrics,
  getBiometricKind,
  isBiometricLoginEnabled,
  type BiometricKind,
} from "@/lib/biometric";
import { useAuth } from "@/lib/auth-context";

type BiometricLockValue = {
  locked: boolean;
  ready: boolean;
  kind: BiometricKind;
  unlocking: boolean;
  error: string;
  unlock: () => Promise<void>;
};

const BiometricLockContext = createContext<BiometricLockValue | null>(null);

async function shouldLockSession() {
  return (await isBiometricLoginEnabled()) && (await canUseBiometrics());
}

export function BiometricLockProvider({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState("");
  const [kind, setKind] = useState<BiometricKind>("none");
  const [appState, setAppState] = useState<AppStateStatus>(AppState.currentState);
  const booted = useRef(false);
  const prompting = useRef(false);
  const autoPrompted = useRef(false);
  const sessionRef = useRef(session);
  const lockedRef = useRef(locked);
  const kindRef = useRef(kind);
  sessionRef.current = session;
  lockedRef.current = locked;
  kindRef.current = kind;

  const lockIfEnabled = useCallback(async () => {
    if (!sessionRef.current) return;
    if (await shouldLockSession()) {
      autoPrompted.current = false;
      setLocked(true);
    }
  }, []);

  useEffect(() => {
    void getBiometricKind().then(setKind);
  }, []);

  useEffect(() => {
    if (loading) return;

    if (!booted.current) {
      booted.current = true;
      void (async () => {
        if (session && (await shouldLockSession())) {
          autoPrompted.current = false;
          setLocked(true);
        }
        setReady(true);
      })();
      return;
    }

    if (!session) {
      setLocked(false);
      setError("");
    }
  }, [loading, session]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      setAppState(next);
      if (next === "background") void lockIfEnabled();
    });
    return () => sub.remove();
  }, [lockIfEnabled]);

  const unlock = useCallback(async () => {
    if (prompting.current) return;
    if (AppState.currentState !== "active") return;
    prompting.current = true;
    setUnlocking(true);
    setError("");
    try {
      const label = biometricLabel(kindRef.current);
      const result = await authenticateWithBiometrics(`Unlock with ${label}`);
      if ("ok" in result) {
        setLocked(false);
        setError("");
        return;
      }
      if ("cancelled" in result) {
        setError(`Unlock was cancelled. Tap below to try ${label} again.`);
        return;
      }
      setError(result.error || `Could not verify ${label}. Tap below to try again.`);
    } finally {
      prompting.current = false;
      setUnlocking(false);
    }
  }, []);

  useEffect(() => {
    if (!ready || !locked || appState !== "active" || autoPrompted.current) return;
    const timer = setTimeout(() => {
      if (!lockedRef.current || AppState.currentState !== "active" || autoPrompted.current) return;
      autoPrompted.current = true;
      void unlock();
    }, 600);
    return () => clearTimeout(timer);
  }, [appState, locked, ready, unlock]);

  const value = useMemo(
    () => ({ locked, ready, kind, unlocking, error, unlock }),
    [error, kind, locked, ready, unlock, unlocking]
  );

  return <BiometricLockContext.Provider value={value}>{children}</BiometricLockContext.Provider>;
}

export function useBiometricLock() {
  const ctx = useContext(BiometricLockContext);
  if (!ctx) throw new Error("useBiometricLock must be used within BiometricLockProvider");
  return ctx;
}
