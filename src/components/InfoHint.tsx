import React from "react";
import { AlertCircle } from "lucide-react";

interface InfoHintProps {
  text: string;
  align?: "start" | "end" | "center";
  side?: "top" | "bottom";
}

export const InfoHint: React.FC<InfoHintProps> = ({
  text,
  align = "center",
  side = "top",
}) => {
  const alignClass =
    align === "start"
      ? "start-0"
      : align === "end"
      ? "end-0"
      : "start-1/2 -translate-x-1/2 rtl:translate-x-1/2";

  const sideClass =
    side === "bottom" ? "top-full mt-2" : "bottom-full mb-2";

  return (
    <span
      className="relative inline-flex items-center group align-middle"
      onClick={(e) => e.stopPropagation()}
    >
      <span
        role="note"
        tabIndex={0}
        aria-label={text}
        className="inline-flex items-center justify-center w-4 h-4 rounded-full text-[var(--fl-sub)] hover:text-[var(--fl-accent)] focus:text-[var(--fl-accent)] transition-colors cursor-help outline-none"
      >
        <AlertCircle className="w-3.5 h-3.5" />
      </span>

      <span
        role="tooltip"
        className={`pointer-events-none opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 group-focus-within:opacity-100 group-focus-within:scale-100 transition-all duration-150 absolute ${sideClass} ${alignClass} z-50 w-60 max-w-[75vw] px-3 py-2 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-bg)] text-[var(--fl-text)] text-[11px] font-normal leading-relaxed shadow-xl text-start whitespace-normal`}
      >
        {text}
      </span>
    </span>
  );
};
