import { Download, RotateCcw } from "lucide-react";
import { GRAMMAR_CURRICULUM } from "../lib/curriculum";
import { LearnerProgress } from "../lib/types";

interface ProgressViewProps {
  progress: LearnerProgress;
  onResetAllProgress: () => void;
}

export function ProgressView({ progress, onResetAllProgress }: ProgressViewProps) {
  const masteredVocab = progress.savedVocabulary.filter((w) => w.mastered).length;
  const totalVocab = progress.savedVocabulary.length;
  const grammarDone = progress.completedGrammarIds.length;
  const grammarTotal = GRAMMAR_CURRICULUM.length;

  const avgQuiz =
    progress.quizHistory.length > 0
      ? Math.round(
          progress.quizHistory.reduce((sum, q) => sum + q.percentage, 0) /
            progress.quizHistory.length
        )
      : null;

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(progress, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shams-english-learning-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#111827]">
            Learning Progress
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Saved locally in this browser. Track your vocabulary, grammar milestones, quiz results, and recurring mistakes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={onResetAllProgress}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset progress</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5">
          <div className="text-xs text-slate-500">Current level</div>
          <div className="font-display text-2xl font-semibold text-[#111827] capitalize mt-1">
            {progress.level}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {progress.streakDays} day streak
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5">
          <div className="text-xs text-slate-500">Vocabulary learned</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-[#111827] mt-1">
            {masteredVocab} / {totalVocab}
          </div>
          <div className="text-xs text-slate-500 mt-1">Words mastered</div>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5">
          <div className="text-xs text-slate-500">Grammar completed</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-[#111827] mt-1">
            {grammarDone} / {grammarTotal}
          </div>
          <div className="text-xs text-slate-500 mt-1">Lessons finished</div>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5">
          <div className="text-xs text-slate-500">Average quiz score</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-[#111827] mt-1">
            {avgQuiz !== null ? `${avgQuiz}%` : "—"}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {progress.quizHistory.length} quizzes taken
          </div>
        </div>
      </div>

      {/* Practice Activity Row */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-6">
        <h2 className="font-display text-lg font-semibold text-[#111827] mb-4">
          Practice Activity
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 text-sm">
          <div>
            <div className="text-xs text-slate-500">Total messages</div>
            <div className="font-mono tabular-nums text-xl font-semibold text-[#111827] mt-0.5">
              {progress.totalMessages}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Speaking turns</div>
            <div className="font-mono tabular-nums text-xl font-semibold text-[#111827] mt-0.5">
              {progress.speakingTurns}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Reading sessions</div>
            <div className="font-mono tabular-nums text-xl font-semibold text-[#111827] mt-0.5">
              {progress.readingSessions}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Writing sessions</div>
            <div className="font-mono tabular-nums text-xl font-semibold text-[#111827] mt-0.5">
              {progress.writingSessions}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Common Mistakes Log */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#111827]">
              Common Mistakes to Review
            </h2>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {progress.mistakesLog.length} logged
            </span>
          </div>

          {progress.mistakesLog.length === 0 ? (
            <p className="text-sm text-slate-500 py-6">
              Grammar corrections from your Tutor conversations will automatically appear here for easy revision.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {progress.mistakesLog.slice(0, 12).map((m) => (
                <div key={m.id} className="py-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-medium text-slate-700 capitalize">
                      {m.ruleTag || m.category.replace(/-/g, " ")}
                    </span>
                    <span className="font-mono tabular-nums">×{m.count}</span>
                  </div>
                  <p className="text-xs text-slate-500 line-through">{m.original}</p>
                  <p className="text-sm font-medium text-[#047857]">{m.corrected}</p>
                  <p className="text-xs text-slate-600">{m.explanation}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Quiz History */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#111827]">
              Quiz History
            </h2>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {progress.quizHistory.length} total
            </span>
          </div>

          {progress.quizHistory.length === 0 ? (
            <p className="text-sm text-slate-500 py-6">
              Complete a quiz in the Tutor or at the end of a Daily Lesson to see your scores and recommendations here.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {progress.quizHistory.slice(0, 10).map((q) => (
                <div key={q.id} className="py-3.5 space-y-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm font-semibold text-[#111827] truncate">
                      {q.topic}
                    </span>
                    <span className="font-mono tabular-nums text-sm font-semibold text-[#1D4ED8] shrink-0">
                      {q.percentage}%
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums">
                    {q.correct}/{q.total} correct · {new Date(q.date).toLocaleDateString()}
                  </div>
                  {q.recommendation && (
                    <p className="text-xs text-slate-600 pt-0.5">{q.recommendation}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
