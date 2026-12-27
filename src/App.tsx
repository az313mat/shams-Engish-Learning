import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import {
  AppView,
  ChatMessage,
  DailyLesson,
  EnglishLevel,
  LearnerProgress,
  MistakeLogEntry,
  QuizHistoryEntry,
  TutorApiResponse,
  TutorMode,
  VocabItem,
} from "./lib/types";
import {
  clearAllLocalData,
  createWelcomeMessage,
  defaultProgress,
  loadMessages,
  loadProgress,
  mergeVocabWord,
  saveMessages,
  saveProgress,
} from "./lib/storage";
import {
  GRAMMAR_CURRICULUM,
  GrammarTopic,
  ROLEPLAY_SCENARIOS,
} from "./lib/curriculum";
import { stopSpeaking } from "./lib/audio";
import { TutorView } from "./components/TutorView";
import { VocabularyView } from "./components/VocabularyView";
import { GrammarView } from "./components/GrammarView";
import { DailyLessonView } from "./components/DailyLessonView";
import { ProgressView } from "./components/ProgressView";

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: "tutor", label: "Tutor" },
  { id: "vocabulary", label: "Vocabulary" },
  { id: "grammar", label: "Grammar" },
  { id: "progress", label: "Progress" },
];

export default function App() {
  const [view, setView] = useState<AppView>("tutor");
  const [progress, setProgress] = useState<LearnerProgress>(() => loadProgress());
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadMessages());

  const [activeMode, setActiveMode] = useState<TutorMode>("conversation");
  const [activeTopic, setActiveTopic] = useState<string>("Self-introduction");
  const [activeRoleplayId, setActiveRoleplayId] = useState<string>(ROLEPLAY_SCENARIOS[0].id);
  const [activeGrammarTopicId, setActiveGrammarTopicId] = useState<string>(GRAMMAR_CURRICULUM[0].id);

  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    saveMessages(messages);
  }, [messages]);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const recordMistake = (
    prev: MistakeLogEntry[],
    correction: TutorApiResponse["correction"]
  ): MistakeLogEntry[] => {
    if (!correction || !correction.hasError || !correction.original || !correction.corrected) {
      return prev;
    }
    const key = `${correction.category}:${correction.corrected.trim().toLowerCase()}`;
    const existingIdx = prev.findIndex(
      (m) => `${m.category}:${m.corrected.trim().toLowerCase()}` === key
    );
    if (existingIdx !== -1) {
      const updated = [...prev];
      updated[existingIdx] = {
        ...updated[existingIdx],
        count: updated[existingIdx].count + 1,
        lastSeenAt: Date.now(),
      };
      return updated.sort((a, b) => b.lastSeenAt - a.lastSeenAt);
    }
    return [
      {
        id: `mistake-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        original: correction.original,
        corrected: correction.corrected,
        explanation: correction.explanation,
        category: correction.category,
        ruleTag: correction.ruleTag,
        count: 1,
        lastSeenAt: Date.now(),
      },
      ...prev,
    ].slice(0, 60);
  };

  const sendChatRequest = async (
    historyToSend: ChatMessage[],
    overrideMode?: TutorMode,
    overrideTopic?: string,
    fromVoice = false,
    overrideGrammarId?: string
  ) => {
    const modeToUse = overrideMode || activeMode;
    const topicToUse = overrideTopic || activeTopic;
    const gId = overrideGrammarId ?? activeGrammarTopicId;
    const gTopic = modeToUse === "grammar" ? GRAMMAR_CURRICULUM.find((g) => g.id === gId) : undefined;
    const scenario =
      modeToUse === "roleplay"
        ? ROLEPLAY_SCENARIOS.find((s) => s.id === activeRoleplayId)
        : undefined;

    // Pass ongoing quiz tally if previous message had active quiz
    const lastAssistant = [...historyToSend].reverse().find((m) => m.role === "assistant");
    const quizScore =
      modeToUse === "quiz" && lastAssistant?.quiz?.active && !lastAssistant.quiz.finished
        ? {
            correct: lastAssistant.quiz.scoreCorrect,
            incorrect: lastAssistant.quiz.scoreIncorrect,
            current: lastAssistant.quiz.questionNumber,
            total: lastAssistant.quiz.totalQuestions,
          }
        : null;

    setIsSending(true);
    setChatError(null);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: historyToSend.map((m) => ({ role: m.role, content: m.content })),
          level: progress.level,
          adaptive: progress.adaptiveLevel,
          mode: modeToUse,
          topic: topicToUse,
          roleplayScenario: scenario ? `${scenario.title} — ${scenario.setting}` : "",
          grammarTopicId: gTopic?.id || "",
          grammarTopicTitle: gTopic?.title || "",
          weakAreas: progress.mistakesLog.slice(0, 5).map((m) => m.ruleTag || m.category),
          knownMistakes: progress.mistakesLog
            .slice(0, 4)
            .map((m) => `"${m.original}" -> "${m.corrected}"`),
          fromVoice,
          quizScore,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to reach your tutor right now.");
      }

      const payload = data as TutorApiResponse;
      const assistantMessage: ChatMessage = {
        id: `asst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: "assistant",
        content: payload.reply || "Let's keep practicing! Could you tell me a little more?",
        timestamp: Date.now(),
        correction: payload.correction,
        vocabulary: payload.vocabulary || [],
        evaluation: payload.evaluation,
        quiz: payload.quiz,
        suggestedReplies: payload.suggestedReplies || [],
        detectedLevel: payload.detectedLevel,
      };

      setMessages((prev) => [...prev, assistantMessage]);

      setProgress((prev) => {
        const nextMistakes = recordMistake(prev.mistakesLog, payload.correction);
        const nextCompletedGrammar =
          payload.completedGrammarTopicId &&
          !prev.completedGrammarIds.includes(payload.completedGrammarTopicId)
            ? [...prev.completedGrammarIds, payload.completedGrammarTopicId]
            : prev.completedGrammarIds;

        let nextQuizHistory = prev.quizHistory;
        if (payload.quiz?.finished) {
          const total = payload.quiz.scoreCorrect + payload.quiz.scoreIncorrect;
          if (total > 0) {
            nextQuizHistory = [
              {
                id: `quiz-${Date.now()}`,
                date: Date.now(),
                topic: payload.quiz.topic || topicToUse,
                total,
                correct: payload.quiz.scoreCorrect,
                incorrect: payload.quiz.scoreIncorrect,
                percentage: Math.round((payload.quiz.scoreCorrect / total) * 100),
                weakTopics: payload.quiz.weakTopics || [],
                recommendation: payload.quiz.recommendation || "",
              },
              ...prev.quizHistory,
            ].slice(0, 40);
          }
        }

        return {
          ...prev,
          totalMessages: prev.totalMessages + 1,
          speakingTurns: fromVoice ? prev.speakingTurns + 1 : prev.speakingTurns,
          readingSessions:
            modeToUse === "reading" && historyToSend.length <= 2
              ? prev.readingSessions + 1
              : prev.readingSessions,
          writingSessions:
            modeToUse === "writing" && payload.evaluation?.present
              ? prev.writingSessions + 1
              : prev.writingSessions,
          mistakesLog: nextMistakes,
          completedGrammarIds: nextCompletedGrammar,
          quizHistory: nextQuizHistory,
        };
      });
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setIsSending(false);
    }
  };

  const handleSendMessage = (text: string, options?: { fromVoice?: boolean }) => {
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: text,
      timestamp: Date.now(),
      fromVoice: Boolean(options?.fromVoice),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    void sendChatRequest(nextHistory, activeMode, activeTopic, Boolean(options?.fromVoice));
  };

  const handleStartFocusedSession = (
    prompt: string,
    mode: TutorMode,
    label: string,
    grammarId?: string
  ) => {
    stopSpeaking();
    setActiveMode(mode);
    setActiveTopic(label);
    if (grammarId) setActiveGrammarTopicId(grammarId);
    setView("tutor");

    const starterMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: prompt,
      timestamp: Date.now(),
    };
    setMessages([starterMsg]);
    if (mode === "reading") {
      setProgress((prev) => ({ ...prev, readingSessions: prev.readingSessions + 1 }));
    }
    void sendChatRequest([starterMsg], mode, label, false, grammarId);
  };

  const handlePracticeGrammarInTutor = (topic: GrammarTopic) => {
    handleStartFocusedSession(
      `Please teach me the grammar lesson "${topic.title}" (${topic.section}), show clear examples, and ask me ONE practice question to check my understanding.`,
      "grammar",
      topic.title,
      topic.id
    );
  };

  const handlePracticeQuestionInTutor = (question: string) => {
    stopSpeaking();
    setActiveMode("qa");
    setActiveTopic("Daily Lesson Speaking");
    setView("tutor");
    const msg: ChatMessage = {
      id: `asst-daily-${Date.now()}`,
      role: "assistant",
      content: `Let's practice this speaking question from your Daily Lesson:\n\n${question}`,
      timestamp: Date.now(),
      suggestedReplies: [],
    };
    setMessages([msg]);
  };

  const handleSaveVocab = (item: VocabItem) => {
    setProgress((prev) => ({
      ...prev,
      savedVocabulary: mergeVocabWord(prev.savedVocabulary, item),
    }));
  };

  const handleAddVocabWords = (words: VocabItem[]) => {
    setProgress((prev) => {
      let updated = [...prev.savedVocabulary];
      for (const w of words) {
        updated = mergeVocabWord(updated, w);
      }
      return { ...prev, savedVocabulary: updated };
    });
  };

  const handleToggleVocabMastered = (word: string) => {
    setProgress((prev) => ({
      ...prev,
      savedVocabulary: prev.savedVocabulary.map((w) =>
        w.word.toLowerCase() === word.toLowerCase() ? { ...w, mastered: !w.mastered } : w
      ),
    }));
  };

  const handleRemoveVocab = (word: string) => {
    setProgress((prev) => ({
      ...prev,
      savedVocabulary: prev.savedVocabulary.filter(
        (w) => w.word.toLowerCase() !== word.toLowerCase()
      ),
    }));
  };

  const handleToggleGrammarCompleted = (topicId: string) => {
    setProgress((prev) => {
      const exists = prev.completedGrammarIds.includes(topicId);
      return {
        ...prev,
        completedGrammarIds: exists
          ? prev.completedGrammarIds.filter((id) => id !== topicId)
          : [...prev.completedGrammarIds, topicId],
      };
    });
  };

  const handleSaveDailyLesson = (lesson: DailyLesson) => {
    setProgress((prev) => ({
      ...prev,
      lastDailyLesson: lesson,
      completedLessons: prev.completedLessons.includes(lesson.grammar.topic)
        ? prev.completedLessons
        : [...prev.completedLessons, lesson.grammar.topic].slice(-30),
    }));
  };

  const handleRecordQuizResult = (entry: QuizHistoryEntry) => {
    setProgress((prev) => ({
      ...prev,
      quizHistory: [entry, ...prev.quizHistory].slice(0, 40),
    }));
  };

  const handleResetChat = () => {
    stopSpeaking();
    setMessages([createWelcomeMessage()]);
    setActiveMode("conversation");
    setActiveTopic("Self-introduction");
    setChatError(null);
  };

  const handleConfirmResetAll = () => {
    stopSpeaking();
    clearAllLocalData();
    setProgress(defaultProgress());
    setMessages([createWelcomeMessage()]);
    setActiveMode("conversation");
    setActiveTopic("Self-introduction");
    setConfirmResetOpen(false);
    setView("tutor");
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#111827] flex flex-col">
      {/* Three-Zone Top Bar */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur border-b border-slate-200/90 px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-8">
        {/* Zone 1: Single-line wordmark */}
        <button
          type="button"
          onClick={() => setView("tutor")}
          className="font-display text-base sm:text-xl font-semibold tracking-tight text-[#111827] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/30 rounded"
        >
          Shams English Learning
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          {NAV_ITEMS.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active ? "text-[#111827]" : "hover:text-[#111827]"
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-[19px] h-[2px] bg-[#1D4ED8]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setView("daily-lesson");
              setMobileMenuOpen(false);
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              view === "daily-lesson"
                ? "bg-[#1D4ED8] text-white"
                : "bg-[#111827] hover:bg-slate-800 text-white"
            }`}
          >
            Daily Lesson
          </button>

          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Nav Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-slate-200 px-4 py-3 flex flex-col gap-1 z-30">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setView(item.id);
                setMobileMenuOpen(false);
              }}
              className={`text-left px-3 py-2 rounded-lg text-sm font-medium cursor-pointer ${
                view === item.id
                  ? "bg-[#EFF4FF] text-[#1D4ED8]"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {view === "tutor" && (
          <TutorView
            messages={messages}
            progress={progress}
            activeMode={activeMode}
            activeTopic={activeTopic}
            activeRoleplayId={activeRoleplayId}
            activeGrammarTopicId={activeGrammarTopicId}
            isSending={isSending}
            error={chatError}
            onClearError={() => setChatError(null)}
            onSendMessage={handleSendMessage}
            onChangeMode={setActiveMode}
            onChangeTopic={setActiveTopic}
            onChangeRoleplay={setActiveRoleplayId}
            onChangeGrammarTopic={setActiveGrammarTopicId}
            onStartFocusedSession={handleStartFocusedSession}
            onUpdateLevel={(lvl: EnglishLevel) =>
              setProgress((prev) => ({ ...prev, level: lvl }))
            }
            onToggleAdaptive={() =>
              setProgress((prev) => ({ ...prev, adaptiveLevel: !prev.adaptiveLevel }))
            }
            onChangeVoice={(voiceName) =>
              setProgress((prev) => ({ ...prev, voiceName }))
            }
            onToggleSlowSpeech={() =>
              setProgress((prev) => ({ ...prev, slowSpeech: !prev.slowSpeech }))
            }
            onSaveVocab={handleSaveVocab}
            onResetChat={handleResetChat}
          />
        )}

        {view === "vocabulary" && (
          <VocabularyView
            progress={progress}
            onAddWords={handleAddVocabWords}
            onToggleMastered={handleToggleVocabMastered}
            onRemoveWord={handleRemoveVocab}
          />
        )}

        {view === "grammar" && (
          <GrammarView
            progress={progress}
            onToggleGrammarCompleted={handleToggleGrammarCompleted}
            onPracticeGrammarInTutor={handlePracticeGrammarInTutor}
          />
        )}

        {view === "daily-lesson" && (
          <DailyLessonView
            progress={progress}
            onSaveDailyLesson={handleSaveDailyLesson}
            onSaveVocab={handleSaveVocab}
            onRecordQuizResult={handleRecordQuizResult}
            onPracticeQuestionInTutor={handlePracticeQuestionInTutor}
          />
        )}

        {view === "progress" && (
          <ProgressView
            progress={progress}
            onResetAllProgress={() => setConfirmResetOpen(true)}
          />
        )}
      </main>

      {/* Inline Reset Confirmation Modal */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
          <div className="w-full max-w-sm rounded-xl bg-white border border-slate-200 p-6 space-y-4 shadow-xl">
            <h2 className="font-display text-lg font-semibold text-[#111827]">
              Reset all learning progress?
            </h2>
            <p className="text-sm text-slate-600">
              This will clear your saved chat history, vocabulary notebook, completed grammar lessons, mistake log, and quiz scores from this browser.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmResetAll}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
              >
                Reset everything
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
