import { AlertCircle, CheckCircle2, Sparkles } from "lucide-react";
import { GrammarCorrection } from "../lib/types";
import { SpeakButton } from "./SpeakButton";

interface CorrectionCardProps {
  correction: GrammarCorrection;
  voice: "Kore" | "Puck";
  slow: boolean;
}

export function CorrectionCard({ correction, voice, slow }: CorrectionCardProps) {
  if (!correction || (!correction.hasError && !correction.isStyleImprovement)) {
    return null;
  }

  const isGrammarError = correction.hasError;

  return (
    <div
      className={`rounded-lg border p-3.5 text-sm ${
        isGrammarError
          ? "bg-[#FDF8F6] border-[#F1D4CE] text-[#111827]"
          : "bg-[#F8FAFD] border-[#D6E2F5] text-[#111827]"
      }`}
    >
      <div className="flex items-center justify-between gap-3 mb-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold">
          {isGrammarError ? (
            <>
              <AlertCircle className="w-3.5 h-3.5 text-[#BE123C] shrink-0" />
              <span className="text-[#BE123C]">Grammar correction</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
              <span className="text-[#1D4ED8]">More natural phrasing</span>
            </>
          )}
          {correction.ruleTag && (
            <>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="font-normal text-slate-600">{correction.ruleTag}</span>
            </>
          )}
        </div>
        {correction.corrected && (
          <SpeakButton
            text={correction.corrected}
            voice={voice}
            slow={slow}
            label="Hear corrected"
          />
        )}
      </div>

      <div className="space-y-1.5 leading-relaxed">
        {correction.original && (
          <p className="text-xs text-slate-600">
            <span className="font-medium text-slate-500 mr-1.5">You wrote:</span>
            <span className={isGrammarError ? "line-through decoration-[#BE123C]/50 text-slate-700" : "text-slate-700"}>
              {correction.original}
            </span>
          </p>
        )}

        {correction.corrected && (
          <p className="text-sm text-[#111827]">
            <span className="font-medium text-[#047857] inline-flex items-center gap-1 mr-1.5 text-xs">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Correct sentence:
            </span>
            <span className="font-semibold">{correction.corrected}</span>
          </p>
        )}

        {correction.explanation && (
          <p className="text-xs text-slate-600 pt-1 leading-relaxed">
            {correction.explanation}
          </p>
        )}

        {correction.naturalAlternative &&
          correction.naturalAlternative.trim().toLowerCase() !== correction.corrected.trim().toLowerCase() && (
            <p className="text-xs text-slate-600 pt-1 border-t border-slate-200/70">
              <span className="font-medium text-slate-700 mr-1">Natural alternative:</span>
              &ldquo;{correction.naturalAlternative}&rdquo;
            </p>
          )}
      </div>
    </div>
  );
}
