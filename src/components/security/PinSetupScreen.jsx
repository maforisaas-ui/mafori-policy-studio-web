import React, { useState } from "react";
import { Delete, ShieldCheck } from "lucide-react";

const pinKey = (userId) => `mafori_pin_${userId}`;

export default function PinSetupScreen({ onComplete, userName, userId }) {
  const [step, setStep] = useState("set"); // "set" | "confirm"
  const [pin, setPin] = useState("");
  const [firstPin, setFirstPin] = useState("");
  const [error, setError] = useState("");

  const handleDigit = (d) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setError("");
    if (next.length === 4) {
      setTimeout(() => advance(next), 100);
    }
  };

  const advance = (value) => {
    if (step === "set") {
      setFirstPin(value);
      setPin("");
      setStep("confirm");
    } else {
      if (value === firstPin) {
        localStorage.setItem(pinKey(userId), value);
        onComplete();
      } else {
        setError("PINs don't match. Start again.");
        setFirstPin("");
        setPin("");
        setStep("set");
      }
    }
  };

  const handleDelete = () => setPin(p => p.slice(0, -1));

  const digits = [1,2,3,4,5,6,7,8,9,null,0,"⌫"];

  return (
    <div className="fixed inset-0 z-50 bg-foreground flex flex-col items-center justify-center p-6">
      <div className="flex flex-col items-center gap-6 w-full max-w-xs">
        <div className="flex flex-col items-center gap-2">
          <div className="w-14 h-14 rounded-2xl bg-primary/20 flex items-center justify-center">
            <ShieldCheck className="w-7 h-7 text-primary" />
          </div>
          <p className="text-background/90 text-lg font-heading font-bold tracking-wide">Set Up PIN</p>
          {userName && <p className="text-background/60 text-sm">{userName}</p>}
          <p className="text-background/60 text-sm text-center">
            {step === "set" ? "Choose a 4-digit PIN to secure your account" : "Confirm your PIN"}
          </p>
        </div>

        <div className="flex gap-4">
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
      </div>
    </div>
  );
}