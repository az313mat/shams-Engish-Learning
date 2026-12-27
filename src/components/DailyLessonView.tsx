import { useState } from "react";
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { DailyLesson, LearnerProgress, QuizHistoryEntry, VocabItem } from "../lib/types";
import { SpeakButton } from "./SpeakButton";

const STUDY_BANNER_URL = "/src/assets/images/study_desk_editorial_1798352306889.jpg";

interface DailyLessonViewProps {
  progress: LearnerProgress;
  onSaveDailyLesson: (lesson: DailyLesson) => void;
  onSaveVocab: (item: VocabItem) => void;
  onRecordQuizResult: (entry: QuizHistoryEntry) => void;
  onPracticeQuestionInTutor: (question: string) => void;
}

export function DailyLessonView({
  progress,
  onSaveDailyLesson,
  onSaveVocab,
  onRecordQuizResult,
  onPracticeQuestionInTutor,
}: DailyLessonViewProps) {
  const [theme, setTheme] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bannerFailed, setBannerFailed] = useState(false);
  const [revealedAnswers, setRevealedAnswers] = useState<Record<number, boolean>>({});
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const lesson = progress.lastDailyLesson;
  const savedSet = new Set(progress.savedVocabulary.map((w) => w.word.trim().toLowerCase()));

  const handleGenerate = async () => {
    setIsLoading(true);
    setError(null);
    setRevealedAnswers({});
    setQuizAnswers({});
    setQuizSubmitted(false);
    try {
      const weakAreas = Array.from(
        new Set(progress.mistakesLog.slice(0, 5).map((m) => m.category))
      );
      const res = await fetch("/api/daily-lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          level: progress.level,
          completedTopics: progress.completedLessons,
          weakAreas,
          theme: theme.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create today's lesson.");

      const newLesson: DailyLesson = {
        ...data,
        id: `lesson-${Date.now()}`,
        createdAt: Date.now(),
      };
      onSaveDailyLesson(newLesson);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate lesson.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmitQuiz = () => {
    if (!lesson || !lesson.quiz.length) return;
    let correct = 0;
    lesson.quiz.forEach((q, idx) => {
      if (quizAnswers[idx] === q.correctIndex) correct += 1;
    });
    const total = lesson.quiz.length;
    const incorrect = total - correct;
    const percentage = Math.round((correct / total) * 100);
    setQuizSubmitted(true);

    onRecordQuizResult({
      id: `daily-quiz-${Date.now()}`,
      date: Date.now(),
      topic: `Daily Lesson: ${lesson.grammar.topic}`,
      total,
      correct,
      incorrect,
      percentage,
      weakTopics: incorrect > 0 ? [lesson.grammar.topic] : [],
      recommendation:
        percentage >= 80
          ? "Strong mastery today. Ready for a harder topic tomorrow."
          : `Review "${lesson.grammar.topic}" in the Grammar Studio and practice speaking the examples.`,
    });
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Editorial Header Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 text-white">
        {!bannerFailed ? (
          <img
            src={STUDY_BANNER_URL}
            alt="Quiet study desk with open notebook"
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-800 to-slate-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/60 to-slate-900/35" />

        <div className="relative p-6 sm:p-9 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="text-xs text-slate-200 flex items-center gap-2">
              <span className="capitalize">{progress.level} plan</span>
              <span aria-hidden="true">·</span>
              <span>7-part structured lesson</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              {lesson ? lesson.title : "Daily English Lesson"}
            </h1>
            <p className="text-sm text-slate-200 leading-relaxed">
              Five vocabulary words, one grammar concept, examples, speaking prompts, dialogue, reading passage, and a revision quiz.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            <input
              type="text"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              placeholder="Optional theme (e.g. travel)"
              className="px-3.5 py-2.5 rounded-lg bg-white/95 text-[#111827] placeholder:text-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-white/60 sm:w-52"
            />
            <button
              type="button"
              disabled={isLoading}
              onClick={handleGenerate}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>{lesson ? "Generate new lesson" : "Create today's lesson"}</span>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {!lesson && !isLoading && (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center space-y-3">
          <h2 className="font-display text-xl font-semibold text-[#111827]">
            Ready for your next structured lesson?
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Each daily lesson adapts to your level and gently reinforces topics from your recent mistakes without repeating completed grammar concepts.
          </p>
        </div>
      )}

      {isLoading && (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center flex flex-col items-center gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-[#1D4ED8]" />
          <p className="text-sm text-slate-600">Preparing your personalized 7-part lesson...</p>
        </div>
      )}

      {lesson && !isLoading && (
        <div className="space-y-8">
          {/* 01. Vocabulary */}
          <section className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#111827]">
              01. Five Vocabulary Words
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {lesson.vocabulary.map((w) => {
                const isSaved = savedSet.has(w.word.trim().toLowerCase());
                return (
                  <div
                    key={w.word}
                    className="rounded-xl border border-slate-200/90 bg-white p-4 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-display text-lg font-semibold text-[#111827]">
                          {w.word}
                        </span>
                        {w.ipa && (
                          <span className="ml-2 font-mono text-xs text-slate-500">{w.ipa}</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSaveVocab(w)}
                        className={`inline-flex items-center gap-1 text-xs font-medium cursor-pointer ${
                          isSaved ? "text-[#047857]" : "text-slate-500 hover:text-[#1D4ED8]"
                        }`}
                      >
                        {isSaved ? (
                          <BookmarkCheck className="w-3.5 h-3.5" />
                        ) : (
                          <Bookmark className="w-3.5 h-3.5" />
                        )}
                        <span>{isSaved ? "Saved" : "Save"}</span>
                      </button>
                    </div>
                    <p className="text-sm text-slate-700">{w.meaning}</p>
                    <p className="text-xs text-slate-500 italic">&ldquo;{w.example}&rdquo;</p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-slate-400">
                        {w.synonyms?.slice(0, 3).join(", ")}
                      </span>
                      <SpeakButton
                        text={`${w.word}. ${w.example}`}
                        voice={progress.voiceName}
                        slow={progress.slowSpeech}
                        label="Pronounce"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 02. Grammar Concept */}
          <section className="rounded-xl border border-slate-200/90 bg-white p-6 space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#111827]">
              02. Grammar Concept: {lesson.grammar.topic}
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">{lesson.grammar.rule}</p>
            <div className="rounded-lg bg-[#F7F8FA] border border-slate-200 px-4 py-2.5 font-mono text-xs sm:text-sm text-[#111827]">
              {lesson.grammar.structure}
            </div>
            <p className="text-xs text-slate-600">
              <strong className="text-slate-800">Teacher tip: </strong>
              {lesson.grammar.tip}
            </p>
          </section>

          {/* 03. Five Examples */}
          <section className="rounded-xl border border-slate-200/90 bg-white p-6 space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#111827]">
              03. Five Example Sentences
            </h2>
            <ul className="divide-y divide-slate-100">
              {lesson.examples.map((ex, i) => (
                <li key={i} className="py-2.5 flex items-center justify-between gap-3 text-sm text-slate-800">
                  <span>{ex}</span>
                  <SpeakButton
                    text={ex}
                    voice={progress.voiceName}
                    slow={progress.slowSpeech}
                    label="Listen"
                  />
                </li>
              ))}
            </ul>
          </section>

          {/* 04. Speaking Questions */}
          <section className="rounded-xl border border-slate-200/90 bg-white p-6 space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#111827]">
              04. Five Speaking Questions
            </h2>
            <ul className="divide-y divide-slate-100">
              {lesson.speakingQuestions.map((q, i) => (
                <li key={i} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-slate-800">
                  <span>{q}</span>
                  <button
                    type="button"
                    onClick={() => onPracticeQuestionInTutor(q)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    <span>Answer in Tutor</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {/* 05. Real-Life Conversation */}
          <section className="rounded-xl border border-slate-200/90 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#111827]">
                  05. Real-Life Conversation
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{lesson.conversation.scenario}</p>
              </div>
              <SpeakButton
                text={lesson.conversation.lines.map((l) => l.text).join(". ")}
                voice={progress.voiceName}
                slow={progress.slowSpeech}
                label="Listen all"
              />
            </div>
            <div className="space-y-3 pt-1">
              {lesson.conversation.lines.map((line, i) => (
                <div key={i} className="flex items-start gap-3 text-sm">
                  <span className="font-semibold text-slate-900 min-w-[72px] shrink-0">
                    {line.speaker}:
                  </span>
                  <span className="text-slate-700 leading-relaxed">{line.text}</span>
                </div>
              ))}
            </div>
          </section>

          {/* 06. Reading Passage */}
          <section className="rounded-xl border border-slate-200/90 bg-white p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-slate-500 mb-1">06. Reading Comprehension</div>
                <h2 className="font-display text-xl font-semibold text-[#111827]">
                  {lesson.reading.title}
                </h2>
              </div>
              <SpeakButton
                text={lesson.reading.passage}
                voice={progress.voiceName}
                slow={progress.slowSpeech}
                label="Read aloud"
              />
            </div>
            <p className="text-[15px] leading-[1.75] text-slate-700 max-w-[70ch]">
              {lesson.reading.passage}
            </p>
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              {lesson.reading.questions.map((q, idx) => (
                <div key={idx} className="rounded-lg border border-slate-100 bg-[#FCFCFD] p-3.5">
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedAnswers((prev) => ({ ...prev, [idx]: !prev[idx] }))
                    }
                    className="w-full flex items-center justify-between gap-3 text-left text-sm font-medium text-[#111827] cursor-pointer"
                  >
                    <span>
                      {idx + 1}. {q.question}
                    </span>
                    {revealedAnswers[idx] ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>
                  {revealedAnswers[idx] && (
                    <p className="mt-2 pt-2 border-t border-slate-200/60 text-xs text-[#047857]">
                      <strong>Suggested answer: </strong>
                      {q.answer}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* 07. Revision Quiz */}
          <section className="rounded-xl border border-slate-200/90 bg-white p-6 space-y-5">
            <h2 className="font-display text-xl font-semibold text-[#111827]">
              07. Short Revision Quiz
            </h2>
            <div className="space-y-5">
              {lesson.quiz.map((q, qIdx) => {
                const picked = quizAnswers[qIdx];
                return (
                  <div key={qIdx} className="space-y-2.5">
                    <p className="text-sm font-medium text-[#111827]">
                      {qIdx + 1}. {q.question}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, optIdx) => {
                        const isSelected = picked === optIdx;
                        const isCorrectOpt = optIdx === q.correctIndex;
                        let style = "border-slate-200 bg-white text-slate-700 hover:border-slate-300";
                        if (quizSubmitted) {
                          if (isCorrectOpt) {
                            style = "border-[#047857] bg-[#ECFDF5] text-[#047857] font-medium";
                          } else if (isSelected && !isCorrectOpt) {
                            style = "border-[#BE123C] bg-[#FDF8F6] text-[#BE123C]";
                          }
                        } else if (isSelected) {
                          style = "border-[#1D4ED8] bg-[#EFF4FF] text-[#1D4ED8] font-medium";
                        }

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={quizSubmitted}
                            onClick={() =>
                              setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                            }
                            className={`text-left px-3.5 py-2.5 rounded-lg border text-xs transition-colors cursor-pointer disabled:cursor-default ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {quizSubmitted && (
                      <p className="text-xs text-slate-600 pt-0.5">{q.explanation}</p>
                    )}
                  </div>
                );
              })}
            </div>

            {!quizSubmitted ? (
              <button
                type="button"
                disabled={Object.keys(quizAnswers).length < lesson.quiz.length}
                onClick={handleSubmitQuiz}
                className="px-4 py-2.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold cursor-pointer"
              >
                Check quiz answers
              </button>
            ) : (
              <div className="inline-flex items-center gap-2 text-sm font-medium text-[#047857]">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  Score saved to Progress:{" "}
                  {lesson.quiz.filter((q, i) => quizAnswers[i] === q.correctIndex).length} /{" "}
                  {lesson.quiz.length}
                </span>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
