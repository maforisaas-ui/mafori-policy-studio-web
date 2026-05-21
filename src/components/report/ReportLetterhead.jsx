import React from "react";

export default function ReportLetterhead() {
  return (
    <div className="mb-0">
      {/* Header */}
      <div className="flex justify-between items-start p-6 pb-4">
        <div className="flex items-center gap-3">
          <img
            src="https://media.base44.com/images/public/69de3071529660af65972503/9942a138d_Maforiinsureance.png"
            alt="Mafori"
            className="w-16 h-16 object-contain"
          />
          <div>
            <h1 className="font-heading text-base tracking-[0.35em] font-bold text-foreground">M A F O R I</h1>
            <p className="text-xs tracking-widest text-muted-foreground font-medium">INSURANCE BROKERS</p>
          </div>
        </div>
        <div className="text-right text-xs text-muted-foreground space-y-0.5">
          <p>🌐 www.maforigroup.co.za</p>
          <p>📞 +27 86 1 (MAFORI) 62 3674</p>
          <p>📍 Agri-Hub Office Park, 477 Witherite Street, Die Wilgers, Pretoria, 0184</p>
        </div>
      </div>
      {/* Divider */}
      <div className="h-px bg-foreground mx-6" />
    </div>
  );
}