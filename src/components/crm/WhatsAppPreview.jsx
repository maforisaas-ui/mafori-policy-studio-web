import React from "react";
import { ExternalLink, Phone, Info, BookOpen, RotateCcw } from "lucide-react";

const MAFORI_LOGO = "https://media.base44.com/images/public/69de3071529660af65972503/8f8e24a43_Maforiinsureance.png";

// Parse "- Button Label" lines from message body as WhatsApp action buttons
function parseButtons(body) {
  const lines = body.split("\n");
  const buttons = [];
  const textLines = [];
  for (const line of lines) {
    const match = line.match(/^-\s+(.+)$/);
    if (match) {
      buttons.push(match[1].trim());
    } else {
      textLines.push(line);
    }
  }
  return { text: textLines.join("\n").trim(), buttons };
}

function buttonIcon(label) {
  const l = label.toLowerCase();
  if (l.includes("visit") || l.includes("website")) return <ExternalLink className="w-3.5 h-3.5" />;
  if (l.includes("call") || l.includes("phone") || l.includes("callback")) return <Phone className="w-3.5 h-3.5" />;
  if (l.includes("read")) return <BookOpen className="w-3.5 h-3.5" />;
  if (l.includes("more") || l.includes("information")) return <RotateCcw className="w-3.5 h-3.5" />;
  return <Info className="w-3.5 h-3.5" />;
}

export default function WhatsAppPreview({ msgBody }) {
  const { text, buttons } = parseButtons(msgBody || "");

  // Strip the "MAFORI GROUP" header line if present — we show the logo instead
  const displayText = text.replace(/^MAFORI GROUP\n+/, "").trim();

  return (
    <div className="bg-[#e5ddd5] rounded-xl p-3 font-sans">
      {/* Fake WA top bar */}
      <div className="flex items-center gap-2 mb-2 px-1">
        <div className="w-7 h-7 rounded-full bg-emerald-500 flex items-center justify-center">
          <span className="text-white text-xs font-bold">M</span>
        </div>
        <div>
          <div className="text-xs font-semibold text-slate-800">MAFORI GROUP</div>
          <div className="text-[10px] text-slate-500">Today at {new Date().toLocaleTimeString("en-ZA", { hour: "2-digit", minute: "2-digit" })}</div>
        </div>
      </div>

      {/* Message bubble */}
      <div className="bg-white rounded-xl rounded-tl-sm shadow-sm overflow-hidden max-w-[340px]">
        {/* Logo header */}
        <div className="bg-white flex items-center justify-center py-4 px-6 border-b border-gray-100">
          <img
            src={MAFORI_LOGO}
            alt="Mafori Insurance Brokers"
            className="h-16 object-contain"
          />
        </div>

        {/* Message text */}
        <div className="px-3 pt-3 pb-2 text-[13px] text-gray-800 whitespace-pre-wrap leading-relaxed">
          {displayText}
        </div>

        {/* Timestamp */}
        <div className="px-3 pb-2 text-right text-[10px] text-gray-400">
          {new Date().toLocaleTimeString("en-ZA", { hour: "2-digit", minute: "2-digit" })} ✓✓
        </div>

        {/* Action buttons — separated by dividers like real WA */}
        {buttons.length > 0 && (
          <div className="border-t border-gray-200">
            {buttons.map((btn, i) => (
              <div
                key={i}
                className="flex items-center justify-center gap-1.5 py-2.5 text-[13px] font-medium text-emerald-600 border-b border-gray-100 last:border-0 cursor-default"
              >
                {buttonIcon(btn)}
                {btn}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}