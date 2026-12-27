import { useState } from "react";
import { Loader2, Square, Volume2 } from "lucide-react";
import { speakText, stopSpeaking } from "../lib/audio";

interface SpeakButtonProps {
  text: string;
  voice?: "Kore" | "Puck";
  slow?: boolean;
  label?: string;
  className?: string;
}

export function SpeakButton({
  text,
  voice = "Kore",
  slow = false,
  label = "Listen",
  className = "",
}: SpeakButtonProps) {
  const [status, setStatus] = useState<"idle" | "loading" | "playing" | "error">("idle");

  const handleToggle = async () => {
    if (status === "playing") {
      stopSpeaking();
      setStatus("idle");
      return;
    }
    if (status === "loading") return;

    setStatus("loading");
    try {
      setStatus("playing");
      await speakText(text, { voice, slow });
      setStatus("idle");
    } catch {
      setStatus("error");
      window.setTimeout(() => setStatus("idle"), 2600);
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      title={status === "error" ? "Audio unavailable right now" : label}
      className={`inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 rounded px-1.5 py-1 ${
        status === "playing" ? "text-[#1D4ED8]" : status === "error" ? "text-rose-700" : ""
      } ${className}`}
    >
      {status === "loading" ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : status === "playing" ? (
        <Square className="w-3 h-3 fill-current" />
      ) : (
        <Volume2 className="w-3.5 h-3.5" />
      )}
      <span>
        {status === "playing" ? "Stop" : status === "error" ? "Audio unavailable" : label}
      </span>
    </button>
  );
}
