import { useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Loader2, RefreshCw, XCircle } from "lucide-react";
import { GRAMMAR_CURRICULUM, GrammarTopic } from "../lib/curriculum";
import { LearnerProgress, SentenceExercise } from "../lib/types";
import { SpeakButton } from "./SpeakButton";

interface GrammarViewProps {
  progress: LearnerProgress;
  onToggleGrammarCompleted: (topicId: string) => void;
  onPracticeGrammarInTutor: (topic: GrammarTopic) => void;
}

const SECTIONS = ["All 12 Tenses", "Parts of Speech", "Core Grammar"] as const;
const SENTENCE_TYPES = [
  "mixed",
  "simple",
  "compound",
  "complex",
  "positive",
  "negative",
  "interrogative",
  "past tense",
  "future tense",
];

export function GrammarView({
  progress,
  onToggleGrammarCompleted,
  onPracticeGrammarInTutor,
}: GrammarViewProps) {
  const [activeTab, setActiveTab] = useState<"curriculum" | "sentence-lab">("curriculum");
  const [section, setSection] = useState<(typeof SECTIONS)[number]>("All 12 Tenses");
  const [selectedId, setSelectedId] = useState<string>("tense-present-simple");

  // Sentence Formation Lab state
  const [sentenceType, setSentenceType] = useState<string>("simple");
  const [exercises, setExercises] = useState<SentenceExercise[]>([]);
  const [exIdx, setExIdx] = useState(0);
  const [chosenTokens, setChosenTokens] = useState<number[]>([]);
  const [checked, setChecked] = useState<"idle" | "correct" | "wrong">("idle");
  const [isLoadingEx, setIsLoadingEx] = useState(false);
  const [exError, setExError] = useState<string | null>(null);

  const visibleTopics = useMemo(
    () => GRAMMAR_CURRICULUM.filter((t) => t.section === section),
    [section]
  );

  const selectedTopic = useMemo(
    () => GRAMMAR_CURRICULUM.find((t) => t.id === selectedId) || visibleTopics[0],
    [selectedId, visibleTopics]
  );

  const completedCount = progress.completedGrammarIds.length;
  const totalCount = GRAMMAR_CURRICULUM.length;

  const handleLoadExercises = async () => {
    setIsLoadingEx(true);
    setExError(null);
    setChosenTokens([]);
    setChecked("idle");
    try {
      const res = await fetch("/api/sentence-exercise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ level: progress.level, sentenceType }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load exercises.");
      if (Array.isArray(data.exercises) && data.exercises.length > 0) {
        setExercises(data.exercises);
        setExIdx(0);
      }
    } catch (err) {
      setExError(err instanceof Error ? err.message : "Failed to load exercises.");
    } finally {
      setIsLoadingEx(false);
    }
  };

  const currentExercise = exercises[exIdx];
  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s']/g, "").replace(/\s+/g, " ").trim();

  const handleCheckSentence = () => {
    if (!currentExercise) return;
    const built = chosenTokens.map((i) => currentExercise.words[i]).join(" ");
    if (normalize(built) === normalize(currentExercise.correctSentence)) {
      setChecked("correct");
    } else {
      setChecked("wrong");
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#111827]">
            Grammar Studio
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-xl">
            Master all 12 English tenses, every part of speech, core grammar structures, and interactive sentence formation.
          </p>
          <div className="mt-2 text-xs text-slate-500 flex items-center gap-2 font-mono tabular-nums">
            <span>
              {completedCount} / {totalCount} completed
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-sans capitalize">{progress.level} level</span>
          </div>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setActiveTab("curriculum")}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === "curriculum"
                ? "bg-white text-[#111827] shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Grammar lessons
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("sentence-lab")}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === "sentence-lab"
                ? "bg-white text-[#111827] shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Sentence builder
          </button>
        </div>
      </div>

      {activeTab === "curriculum" ? (
        <div className="space-y-6">
          {/* Section switcher */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {SECTIONS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  setSection(sec);
                  const first = GRAMMAR_CURRICULUM.find((g) => g.section === sec);
                  if (first) setSelectedId(first.id);
                }}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  section === sec
                    ? "bg-white text-[#111827] shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {sec}
              </button>
            ))}
          </div>

          {/* Two-pane Curriculum Explorer */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-xl divide-y divide-slate-100 overflow-hidden">
              {visibleTopics.map((topic) => {
                const isSelected = selectedTopic?.id === topic.id;
                const isDone = progress.completedGrammarIds.includes(topic.id);
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => setSelectedId(topic.id)}
                    className={`w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isSelected ? "bg-[#EFF4FF]" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-semibold truncate ${
                          isSelected ? "text-[#1D4ED8]" : "text-[#111827]"
                        }`}
                      >
                        {topic.title}
                      </div>
                      <div className="text-xs text-slate-500 capitalize mt-0.5">
                        {topic.level}
                      </div>
                    </div>
                    {isDone && (
                      <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedTopic && (
              <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-xl p-6 sm:p-8 space-y-6">
                <div className="space-y-2 border-b border-slate-100 pb-5">
                  <div className="text-xs text-slate-500 flex items-center gap-2">
                    <span>{selectedTopic.section}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{selectedTopic.level}</span>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#111827]">
                    {selectedTopic.title}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed pt-1">
                    {selectedTopic.summary}
                  </p>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-900">Structure & Rule</h3>
                  <div className="rounded-lg bg-[#F7F8FA] border border-slate-200 px-4 py-3 font-mono text-xs sm:text-sm text-[#111827]">
                    {selectedTopic.formula}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-slate-900">Examples</h3>
                  <ul className="space-y-2">
                    {selectedTopic.examples.map((ex, i) => (
                      <li
                        key={i}
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-[#FCFCFD] px-4 py-2.5 text-sm text-slate-800"
                      >
                        <span>{ex}</span>
                        <SpeakButton
                          text={ex}
                          voice={progress.voiceName}
                          slow={progress.slowSpeech}
                          label="Hear"
                        />
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onPracticeGrammarInTutor(selectedTopic)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Practice with Tutor</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleGrammarCompleted(selectedTopic.id)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      progress.completedGrammarIds.includes(selectedTopic.id)
                        ? "border-[#047857]/30 bg-[#ECFDF5] text-[#047857]"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {progress.completedGrammarIds.includes(selectedTopic.id)
                        ? "Completed"
                        : "Mark complete"}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Sentence Formation Lab */
        <div className="bg-white border border-slate-200/90 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#111827]">
                Sentence Formation Lab
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Arrange the words in the right order to build natural, grammatically accurate English sentences.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Sentence type"
                value={sentenceType}
                onChange={(e) => setSentenceType(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 capitalize focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25"
              >
                {SENTENCE_TYPES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={isLoadingEx}
                onClick={handleLoadExercises}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {isLoadingEx ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>{exercises.length ? "New set" : "Generate exercises"}</span>
              </button>
            </div>
          </div>

          {exError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              {exError}
            </div>
          )}

          {!currentExercise ? (
            <div className="py-12 text-center space-y-3">
              <p className="text-sm text-slate-600">
                Choose a sentence type above and click <strong>Generate exercises</strong> to start building sentences.
              </p>
              <p className="text-xs text-slate-400">
                Example: I / English / learn → &ldquo;I learn English.&rdquo;
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="capitalize font-medium text-slate-700">{currentExercise.type}</span>
                <span className="font-mono tabular-nums">
                  Exercise {exIdx + 1} / {exercises.length}
                </span>
              </div>

              <p className="text-sm text-slate-600">
                <span className="font-semibold text-slate-800">Hint: </span>
                {currentExercise.hint}
              </p>

              {/* Built sentence tray */}
              <div className="min-h-[68px] rounded-xl border border-slate-200 bg-[#F7F8FA] p-3.5 flex flex-wrap items-center gap-2">
                {chosenTokens.length === 0 ? (
                  <span className="text-xs text-slate-400 px-1">
                    Tap words below in the correct order...
                  </span>
                ) : (
                  chosenTokens.map((wordIndex, pos) => (
                    <button
                      key={`${wordIndex}-${pos}`}
                      type="button"
                      onClick={() => {
                        setChosenTokens((prev) => prev.filter((_, i) => i !== pos));
                        setChecked("idle");
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#111827] text-white text-sm font-medium cursor-pointer hover:bg-slate-800 transition-colors"
                    >
                      {currentExercise.words[wordIndex]}
                    </button>
                  ))
                )}
              </div>

              {/* Word bank */}
              <div className="flex flex-wrap gap-2">
                {currentExercise.words.map((word, idx) => {
                  const used = chosenTokens.includes(idx);
                  return (
                    <button
                      key={`${word}-${idx}`}
                      type="button"
                      disabled={used}
                      onClick={() => {
                        setChosenTokens((prev) => [...prev, idx]);
                        setChecked("idle");
                      }}
                      className={`px-3.5 py-2 rounded-lg border text-sm font-medium transition-colors ${
                        used
                          ? "border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed"
                          : "border-slate-200 bg-white text-[#111827] hover:border-[#1D4ED8] hover:text-[#1D4ED8] cursor-pointer"
                      }`}
                    >
                      {word}
                    </button>
                  );
                })}
              </div>

              {checked === "correct" && (
                <div className="rounded-lg border border-[#047857]/25 bg-[#ECFDF5] p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#047857]">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Correct sentence!</span>
                    </span>
                    <SpeakButton
                      text={currentExercise.correctSentence}
                      voice={progress.voiceName}
                      slow={progress.slowSpeech}
                      label="Listen"
                    />
                  </div>
                  <p className="text-sm font-medium text-[#111827]">
                    {currentExercise.correctSentence}
                  </p>
                  <p className="text-xs text-slate-600">{currentExercise.explanation}</p>
                </div>
              )}

              {checked === "wrong" && (
                <div className="rounded-lg border border-[#BE123C]/25 bg-[#FDF8F6] p-4 space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#BE123C]">
                    <XCircle className="w-4 h-4" />
                    <span>Not quite — check the word order and try again.</span>
                  </span>
                  <p className="text-xs text-slate-600">
                    Correct order: <strong className="text-[#111827]">{currentExercise.correctSentence}</strong>
                  </p>
                  <p className="text-xs text-slate-600">{currentExercise.explanation}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={chosenTokens.length !== currentExercise.words.length}
                  onClick={handleCheckSentence}
                  className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold cursor-pointer"
                >
                  Check sentence
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChosenTokens([]);
                    setChecked("idle");
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Clear
                </button>
                {exIdx < exercises.length - 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setExIdx((i) => i + 1);
                      setChosenTokens([]);
                      setChecked("idle");
                    }}
                    className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer"
                  >
                    <span>Next exercise</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
