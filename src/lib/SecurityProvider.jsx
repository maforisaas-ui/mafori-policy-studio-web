import React, { useState, useEffect, useCallback, useRef } from "react";
import { base44 } from "@/api/base44Client";
import PinLockScreen from "@/components/security/PinLockScreen";
import PinSetupScreen from "@/components/security/PinSetupScreen";

const INACTIVITY_TIMEOUT = 30 * 60 * 1000; // 30 minutes

// Per-user PIN keys so different users on same device have separate PINs
const pinKey = (userId) => `mafori_pin_${userId}`;
const lastActiveKey = (userId) => `mafori_last_active_${userId}`;

export default function SecurityProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState("loading"); // "loading" | "setup" | "locked" | "unlocked"
  const timerRef = useRef(null);

  useEffect(() => {
    base44.auth.me().then(u => {
      setUser(u);
      initSecurity(u);
    }).catch(() => setStatus("unlocked")); // If auth fails, let AuthContext handle it
  }, []);

  const initSecurity = (u) => {
    if (!u) { setStatus("unlocked"); return; }
    const pin = localStorage.getItem(pinKey(u.id));
    if (!pin) {
      setStatus("setup");
      return;
    }
    const lastActive = parseInt(localStorage.getItem(lastActiveKey(u.id)) || "0");
    const elapsed = Date.now() - lastActive;
    if (elapsed > INACTIVITY_TIMEOUT || !lastActive) {
      setStatus("locked");
    } else {
      setStatus("unlocked");
    }
  };

  const resetTimer = useCallback(() => {
    if (!user) return;
    localStorage.setItem(lastActiveKey(user.id), String(Date.now()));
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setStatus("locked");
      localStorage.removeItem(lastActiveKey(user.id));
    }, INACTIVITY_TIMEOUT);
  }, [user]);

  useEffect(() => {
    if (status !== "unlocked" || !user) return;
    const events = ["mousemove", "mousedown", "keydown", "touchstart", "scroll"];
    events.forEach(e => window.addEventListener(e, resetTimer, { passive: true }));
    resetTimer();
    return () => {
      events.forEach(e => window.removeEventListener(e, resetTimer));
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [status, user, resetTimer]);

  const handleUnlock = () => {
    setStatus("unlocked");
    if (user) localStorage.setItem(lastActiveKey(user.id), String(Date.now()));
  };

  const handlePinSetup = () => {
    setStatus("unlocked");
    if (user) localStorage.setItem(lastActiveKey(user.id), String(Date.now()));
  };

  if (status === "loading") return null;

  if (status === "setup") {
    return <PinSetupScreen onComplete={handlePinSetup} userName={user?.full_name || user?.email} userId={user?.id} />;
  }

  if (status === "locked") {
    return <PinLockScreen onUnlock={handleUnlock} userName={user?.full_name || user?.email} userId={user?.id} />;
  }

  return <>{children}</>;
}