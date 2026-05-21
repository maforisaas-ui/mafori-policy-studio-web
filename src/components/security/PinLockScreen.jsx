import React, { useState, useEffect, useCallback, useRef } from "react";
import { Delete, Lock } from "lucide-react";

const pinKey = (userId) => `mafori_pin_${userId}`;

export default function PinLockScreen({ onUnlock, userName, userId }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [shake, setShake] = useState(false);
  const inputRef = useRef(null);

  const storedPin = localStorage.getItem(pinKey(userId));

  const verify = useCallback((value) => {
    if (value === storedPin) {
      onUnlock();
    } else {
      setShake(true);
      setError("Incorrect PIN. Try again.");
      setTimeout(() => { setShake(false); setPin(""); }, 600);
    }
  }, [storedPin, onUnlock]);

  const handleDigit = useCallback((d) => {
    setPin(prev => {
      if (prev.length >= 4) return prev;
      const next = prev + d;
      setError("");
      if (next.length === 4) {
        setTimeout(() => verify(next), 100);
      }
      return next;
    });
  }, [verify]);

  const handleDelete = useCallback(() => {
    setPin(p => p.slice(0, -1));
  }, []);

  useEffect(() => {
    // Auto-focus the hidden input so keyboard works immediately
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key >= "0" && e.key <= "9") handleDigit(e.key);
      else if (e.key === "Backspace") handleDelete();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleDigit, handleDelete]);

  const digits = [1,2,3,4,5,6,7,8,9,null,0,"⌫"];

  return (
    <div className="fixed inset-0 z-50 bg-foreground flex flex-col items-center justify-center p-6" onClick={() => inputRef.current?.focus()}>
      {/* Hidden input to capture keyboard focus */}
      <input ref={inputRef} className="sr-only" readOnly onBlur={() => inputRef.current?.focus()} />
      <div className="flex flex-col items-center gap-6 w-full max-w-xs">
        <div className="flex flex-col items-center gap-2">
          <div className="w-14 h-14 rounded-2xl bg-primary/20 flex items-center justify-center">
            <Lock className="w-7 h-7 text-primary" />
          </div>
          <p className="text-background/90 text-lg font-heading font-bold tracking-wide">Mafori Studio</p>
          {userName && <p className="text-background/60 text-sm">{userName}</p>}
        </div>

        <div className={`flex gap-4 ${shake ? "animate-bounce" : ""}`}>
          {[0,1,2,3].map(i => (
            <div key={i} className={`w-4 h-4 rounded-full border-2 transition-all ${
              i < pin.length ? "bg-primary border-primary scale-110" : "bg-transparent border-background/40"
            }`} />
          ))}
        </div>

        {error && <p className="text-red-400 text-sm text-center">{error}</p>}

        <div className="grid grid-cols-3 gap-3 w-full">
          {digits.map((d, i) => {
            if (d === null) return <div key={i} />;
            return (
              <button
                key={i}
                onClick={() => d === "⌫" ? handleDelete() : handleDigit(String(d))}
                className="h-16 rounded-2xl bg-white/10 hover:bg-white/20 active:bg-white/30 active:scale-95 transition-all text-background font-semibold text-xl flex items-center justify-center"
              >
                {d === "⌫" ? <Delete className="w-5 h-5" /> : d}
              </button>
            );
          })}
        </div>

        <p className="text-background/30 text-xs text-center">Enter your 4-digit PIN to continue</p>
      </div>
    </div>
  );
}