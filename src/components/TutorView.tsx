import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Loader2,
  Mic,
  RotateCcw,
  SlidersHorizontal,
  Square,
  X,
} from "lucide-react";
import {
  ChatMessage,
  EnglishLevel,
  LearnerProgress,
  TutorMode,
  VocabItem,
} from "../lib/types";
import {
  CONVERSATION_TOPICS,
  GRAMMAR_CURRICULUM,
  READING_TOPICS,
  ROLEPLAY_SCENARIOS,
  TUTOR_MODES,
  WRITING_TASKS,
} from "../lib/curriculum";
import { transcribeAudioBlob } from "../lib/audio";
import { CorrectionCard } from "./CorrectionCard";
import { SpeakButton } from "./SpeakButton";

const TUTOR_AVATAR_URL = "/src/assets/images/tutor_avatar_editorial_1798352306913.jpg";

interface TutorViewProps {
  messages: ChatMessage[];
  progress: LearnerProgress;
  activeMode: TutorMode;
  activeTopic: string;
  activeRoleplayId: string;
  activeGrammarTopicId: string;
  isSending: boolean;
  error: string | null;
  onClearError: () => void;
  onSendMessage: (text: string, options?: { fromVoice?: boolean }) => void;
  onChangeMode: (mode: TutorMode) => void;
  onChangeTopic: (topic: string) => void;
  onChangeRoleplay: (scenarioId: string) => void;
  onChangeGrammarTopic: (topicId: string) => void;
  onStartFocusedSession: (prompt: string, mode: TutorMode, label: string) => void;
  onUpdateLevel: (level: EnglishLevel) => void;
  onToggleAdaptive: () => void;
  onChangeVoice: (voice: "Kore" | "Puck") => void;
  onToggleSlowSpeech: () => void;
  onSaveVocab: (item: VocabItem) => void;
  onResetChat: () => void;
}

export function TutorView({
  messages,
  progress,
  activeMode,
  activeTopic,
  activeRoleplayId,
  activeGrammarTopicId,
  isSending,
  error,
  onClearError,
  onSendMessage,
  onChangeMode,
  onChangeTopic,
  onChangeRoleplay,
  onChangeGrammarTopic,
  onStartFocusedSession,
  onUpdateLevel,
  onToggleAdaptive,
  onChangeVoice,
  onToggleSlowSpeech,
  onSaveVocab,
  onResetChat,
}: TutorViewProps) {
  const [input, setInput] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [lastWasVoice, setLastWasVoice] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isSending]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const savedWordSet = new Set(progress.savedVocabulary.map((w) => w.word.trim().toLowerCase()));

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    onSendMessage(trimmed, { fromVoice: lastWasVoice });
    setInput("");
    setLastWasVoice(false);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleToggleRecording = async () => {
    setVoiceError(null);
    if (isRecording) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setVoiceError("Microphone recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
      const supportedType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t));
      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (blob.size < 400) {
          setVoiceError("Recording was too short. Please try speaking again.");
          return;
        }
        setIsTranscribing(true);
        try {
          const transcript = await transcribeAudioBlob(blob);
          setInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
          setLastWasVoice(true);
          textareaRef.current?.focus();
        } catch (err) {
          setVoiceError(err instanceof Error ? err.message : "Could not transcribe your voice.");
        } finally {
          setIsTranscribing(false);
          setRecordSeconds(0);
        }
      };

      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setVoiceError("Microphone access was denied. Please allow microphone permission to practice speaking.");
    }
  };

  const handleLaunchMode = () => {
    setMobileSettingsOpen(false);
    if (activeMode === "roleplay") {
      const scenario = ROLEPLAY_SCENARIOS.find((s) => s.id === activeRoleplayId) || ROLEPLAY_SCENARIOS[0];
      onStartFocusedSession(
        `Let's start a realistic roleplay: "${scenario.title}". (${scenario.setting}) Please play the other speaker and ask me the first line.`,
        "roleplay",
        scenario.title
      );
      return;
    }
    if (activeMode === "grammar") {
      const gTopic = GRAMMAR_CURRICULUM.find((g) => g.id === activeGrammarTopicId) || GRAMMAR_CURRICULUM[0];
      onStartFocusedSession(
        `Please teach me the grammar lesson "${gTopic.title}" (${gTopic.section}), give clear examples, and ask me ONE practice question to check my understanding.`,
        "grammar",
        gTopic.title
      );
      return;
    }
    if (activeMode === "sentence") {
      onStartFocusedSession(
        `Let's practice sentence formation at the ${progress.level} level. Give me my first set of words to build a sentence.`,
        "sentence",
        "Sentence Formation"
      );
      return;
    }
    if (activeMode === "qa") {
      onStartFocusedSession(
        `Start Question & Answer training on "${activeTopic}" at the ${progress.level} level. Ask me ONE question.`,
        "qa",
        activeTopic
      );
      return;
    }
    if (activeMode === "reading") {
      onStartFocusedSession(
        `Give me a short reading comprehension passage about "${activeTopic}" suited for a ${progress.level} learner, then ask me the first comprehension question.`,
        "reading",
        activeTopic
      );
      return;
    }
    if (activeMode === "writing") {
      onStartFocusedSession(
        `Let's practice "${activeTopic}". Give me one realistic writing prompt suited for a ${progress.level} learner.`,
        "writing",
        activeTopic
      );
      return;
    }
    if (activeMode === "interview") {
      onStartFocusedSession(
        `Please act as a professional interviewer and ask me the first interview question suited for a ${progress.level} English speaker.`,
        "interview",
        "Job Interview"
      );
      return;
    }
    if (activeMode === "quiz") {
      onStartFocusedSession(
        `Start a 5-question interactive English quiz for a ${progress.level} learner focusing on "${activeTopic}". Ask Question 1 now.`,
        "quiz",
        activeTopic
      );
      return;
    }
    onStartFocusedSession(
      `Let's have a natural English conversation about "${activeTopic}". Start with a friendly opening and ONE question.`,
      "conversation",
      activeTopic
    );
  };

  const renderContextRail = () => (
    <div className="space-y-6">
      {/* Level */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold text-slate-900">Learner level</h3>
          <button
            type="button"
            onClick={onToggleAdaptive}
            className="text-xs text-slate-500 hover:text-[#1D4ED8] transition-colors cursor-pointer"
          >
            Adaptive: {progress.adaptiveLevel ? "On" : "Off"}
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
          {(["beginner", "intermediate", "advanced"] as EnglishLevel[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => onUpdateLevel(lvl)}
              className={`py-1.5 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer whitespace-nowrap ${
                progress.level === lvl
                  ? "bg-white text-[#111827] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </section>

      {/* Voice */}
      <section className="pt-4 border-t border-slate-200/80">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold text-slate-900">Tutor voice</h3>
          <button
            type="button"
            onClick={onToggleSlowSpeech}
            className="text-xs text-slate-500 hover:text-[#1D4ED8] transition-colors cursor-pointer"
          >
            Pace: {progress.slowSpeech ? "Slow" : "Natural"}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
          {(["Kore", "Puck"] as const).map((voice) => (
            <button
              key={voice}
              type="button"
              onClick={() => onChangeVoice(voice)}
              className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                progress.voiceName === voice
                  ? "bg-white text-[#111827] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {voice === "Kore" ? "Clara (Warm)" : "Daniel (Clear)"}
            </button>
          ))}
        </div>
      </section>

      {/* Mode Selection */}
      <section className="pt-4 border-t border-slate-200/80">
        <h3 className="text-xs font-semibold text-slate-900 mb-2.5">Practice mode</h3>
        <div className="space-y-1">
          {TUTOR_MODES.map((m) => {
            const active = activeMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeMode(m.id)}
                className={`w-full text-left px-3 py-2 rounded-lg transition-colors cursor-pointer ${
                  active
                    ? "bg-[#EFF4FF] text-[#1D4ED8]"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <div className="text-xs font-semibold leading-snug">{m.label}</div>
                <div className={`text-[11px] leading-snug ${active ? "text-[#1D4ED8]/80" : "text-slate-500"}`}>
                  {m.description}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Contextual Picker */}
      <section className="pt-4 border-t border-slate-200/80 space-y-3">
        {activeMode === "roleplay" && (
          <div>
            <label htmlFor="roleplay-select" className="block text-xs font-semibold text-slate-900 mb-1.5">
              Real-life situation
            </label>
            <select
              id="roleplay-select"
              value={activeRoleplayId}
              onChange={(e) => onChangeRoleplay(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
            >
              {ROLEPLAY_SCENARIOS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>
        )}

        {activeMode === "grammar" && (
          <div>
            <label htmlFor="grammar-select" className="block text-xs font-semibold text-slate-900 mb-1.5">
              Grammar topic
            </label>
            <select
              id="grammar-select"
              value={activeGrammarTopicId}
              onChange={(e) => onChangeGrammarTopic(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
            >
              {GRAMMAR_CURRICULUM.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title} ({g.section})
                </option>
              ))}
            </select>
          </div>
        )}

        {(activeMode === "conversation" || activeMode === "qa" || activeMode === "quiz") && (
          <div>
            <label htmlFor="topic-select" className="block text-xs font-semibold text-slate-900 mb-1.5">
              Conversation topic
            </label>
            <select
              id="topic-select"
              value={activeTopic}
              onChange={(e) => onChangeTopic(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
            >
              {CONVERSATION_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        )}

        {activeMode === "reading" && (
          <div>
            <label htmlFor="reading-select" className="block text-xs font-semibold text-slate-900 mb-1.5">
              Passage topic
            </label>
            <select
              id="reading-select"
              value={READING_TOPICS.includes(activeTopic) ? activeTopic : READING_TOPICS[0]}
              onChange={(e) => onChangeTopic(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
            >
              {READING_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        )}

        {activeMode === "writing" && (
          <div>
            <label htmlFor="writing-select" className="block text-xs font-semibold text-slate-900 mb-1.5">
              Writing task
            </label>
            <select
              id="writing-select"
              value={WRITING_TASKS.includes(activeTopic) ? activeTopic : WRITING_TASKS[0]}
              onChange={(e) => onChangeTopic(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
            >
              {WRITING_TASKS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        )}

        <button
          type="button"
          onClick={handleLaunchMode}
          disabled={isSending}
          className="w-full py-2 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          Start {TUTOR_MODES.find((m) => m.id === activeMode)?.label}
        </button>

        <button
          type="button"
          onClick={onResetChat}
          className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset conversation</span>
        </button>
      </section>
    </div>
  );

  const lastMessage = messages[messages.length - 1];

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-4 sm:py-6 h-[calc(100vh-65px)] flex flex-col lg:flex-row gap-6">
      {/* Main Conversation Stage */}
      <div className="flex-1 min-w-0 flex flex-col bg-white border border-slate-200/90 rounded-xl overflow-hidden">
        {/* Compact session header */}
        <div className="px-4 sm:px-6 py-3 border-b border-slate-200/80 flex items-center justify-between gap-4 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full overflow-hidden border border-slate-200 shrink-0 bg-slate-100 flex items-center justify-center">
              {!avatarFailed ? (
                <img
                  src={TUTOR_AVATAR_URL}
                  alt="Shams English Learning Tutor"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <span className="font-display text-sm font-semibold text-slate-700">S</span>
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#111827] truncate">
                {TUTOR_MODES.find((m) => m.id === activeMode)?.label || "Conversation"}
              </div>
              <div className="text-xs text-slate-500 flex items-center gap-1.5 truncate">
                <span className="capitalize">{progress.level}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{activeTopic}</span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="hidden sm:inline">Grammar check active</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileSettingsOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Practice</span>
          </button>
        </div>

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-6 bg-[#FCFCFD]">
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? "items-end" : "items-start"} gap-2.5`}
              >
                <div
                  className={`max-w-[88%] sm:max-w-[78%] ${
                    isUser
                      ? "bg-[#111827] text-white rounded-2xl rounded-br-sm px-4 py-3 text-[15px] leading-relaxed"
                      : "bg-white border border-slate-200/90 text-[#111827] rounded-2xl rounded-bl-sm px-5 py-4 text-[15px] leading-[1.65] space-y-3"
                  }`}
                >
                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {!isUser && (
                    <div className="flex items-center justify-between pt-1.5 border-t border-slate-100">
                      <SpeakButton
                        text={msg.content}
                        voice={progress.voiceName}
                        slow={progress.slowSpeech}
                        label="Listen"
                      />
                      {msg.quiz?.active && (
                        <span className="text-xs font-mono tabular-nums text-slate-500">
                          Question {msg.quiz.questionNumber} / {msg.quiz.totalQuestions}
                          {msg.quiz.scoreCorrect + msg.quiz.scoreIncorrect > 0 && (
                            <> · {msg.quiz.scoreCorrect} correct</>
                          )}
                        </span>
                      )}
                    </div>
                  )}

                  {isUser && msg.fromVoice && (
                    <div className="text-[11px] text-slate-300 mt-1 flex items-center gap-1">
                      <Mic className="w-3 h-3" />
                      <span>Spoken reply</span>
                    </div>
                  )}
                </div>

                {/* Automatic Grammar Correction Card */}
                {!isUser && msg.correction && (msg.correction.hasError || msg.correction.isStyleImprovement) && (
                  <div className="w-full max-w-[88%] sm:max-w-[78%]">
                    <CorrectionCard
                      correction={msg.correction}
                      voice={progress.voiceName}
                      slow={progress.slowSpeech}
                    />
                  </div>
                )}

                {/* Evaluation Feedback (Q&A / Writing / Interview / Quiz) */}
                {!isUser && msg.evaluation?.present && (
                  <div className="w-full max-w-[88%] sm:max-w-[78%] rounded-lg border border-slate-200 bg-white p-3.5 text-xs space-y-2">
                    <div className="flex items-center gap-2 font-semibold text-slate-900">
                      <CheckCircle2
                        className={`w-3.5 h-3.5 ${
                          msg.evaluation.isCorrect ? "text-[#047857]" : "text-[#B45309]"
                        }`}
                      />
                      <span>{msg.evaluation.isCorrect ? "Answer feedback" : "Coaching notes"}</span>
                    </div>
                    {msg.evaluation.summary && (
                      <p className="text-slate-700 leading-relaxed">{msg.evaluation.summary}</p>
                    )}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px] text-slate-600">
                      {msg.evaluation.grammar && (
                        <div>
                          <span className="font-semibold text-slate-800 block">Grammar</span>
                          <span>{msg.evaluation.grammar}</span>
                        </div>
                      )}
                      {msg.evaluation.vocabulary && (
                        <div>
                          <span className="font-semibold text-slate-800 block">Vocabulary</span>
                          <span>{msg.evaluation.vocabulary}</span>
                        </div>
                      )}
                      {msg.evaluation.clarity && (
                        <div>
                          <span className="font-semibold text-slate-800 block">Clarity</span>
                          <span>{msg.evaluation.clarity}</span>
                        </div>
                      )}
                      {msg.evaluation.relevance && (
                        <div>
                          <span className="font-semibold text-slate-800 block">Relevance</span>
                          <span>{msg.evaluation.relevance}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Quiz Summary Card */}
                {!isUser && msg.quiz?.finished && (
                  <div className="w-full max-w-[88%] sm:max-w-[78%] rounded-lg border border-[#D6E2F5] bg-[#F8FAFD] p-4 text-sm space-y-2">
                    <div className="font-display font-semibold text-base text-[#111827]">
                      Quiz complete
                    </div>
                    <div className="grid grid-cols-3 gap-3 py-2 border-y border-slate-200/80 text-center">
                      <div>
                        <div className="font-mono tabular-nums text-lg font-semibold text-[#111827]">
                          {msg.quiz.scoreCorrect + msg.quiz.scoreIncorrect}
                        </div>
                        <div className="text-[11px] text-slate-500">Questions</div>
                      </div>
                      <div>
                        <div className="font-mono tabular-nums text-lg font-semibold text-[#047857]">
                          {msg.quiz.scoreCorrect}
                        </div>
                        <div className="text-[11px] text-slate-500">Correct</div>
                      </div>
                      <div>
                        <div className="font-mono tabular-nums text-lg font-semibold text-[#1D4ED8]">
                          {msg.quiz.scoreCorrect + msg.quiz.scoreIncorrect > 0
                            ? Math.round(
                                (msg.quiz.scoreCorrect /
                                  (msg.quiz.scoreCorrect + msg.quiz.scoreIncorrect)) *
                                  100
                              )
                            : 0}
                          %
                        </div>
                        <div className="text-[11px] text-slate-500">Score</div>
                      </div>
                    </div>
                    {msg.quiz.weakTopics?.length > 0 && (
                      <p className="text-xs text-slate-700">
                        <span className="font-semibold">Topics to review: </span>
                        {msg.quiz.weakTopics.join(", ")}
                      </p>
                    )}
                    {msg.quiz.recommendation && (
                      <p className="text-xs text-slate-600">{msg.quiz.recommendation}</p>
                    )}
                  </div>
                )}

                {/* Interactive Quiz Options (only on latest assistant message) */}
                {!isUser &&
                  msg.id === lastMessage?.id &&
                  msg.quiz?.active &&
                  !msg.quiz.finished &&
                  msg.quiz.options?.length > 0 && (
                    <div className="w-full max-w-[88%] sm:max-w-[78%] grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {msg.quiz.options.map((opt, idx) => (
                        <button
                          key={`${opt}-${idx}`}
                          type="button"
                          disabled={isSending}
                          onClick={() => onSendMessage(opt)}
                          className="text-left px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#1D4ED8] hover:bg-[#EFF4FF] text-xs font-medium text-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}

                {/* Vocabulary Highlights */}
                {!isUser && msg.vocabulary && msg.vocabulary.length > 0 && (
                  <div className="w-full max-w-[88%] sm:max-w-[78%] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {msg.vocabulary.map((v) => {
                      const isSaved = savedWordSet.has(v.word.trim().toLowerCase());
                      return (
                        <div
                          key={v.word}
                          className="rounded-lg border border-slate-200 bg-white p-3.5 text-xs space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-semibold text-sm text-[#111827]">{v.word}</span>
                              {v.ipa && (
                                <span className="ml-2 font-mono text-[11px] text-slate-500">
                                  {v.ipa}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => onSaveVocab(v)}
                              className={`inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer shrink-0 ${
                                isSaved
                                  ? "text-[#047857]"
                                  : "text-slate-500 hover:text-[#1D4ED8]"
                              }`}
                            >
                              {isSaved ? (
                                <>
                                  <BookmarkCheck className="w-3.5 h-3.5" />
                                  <span>Saved</span>
                                </>
                              ) : (
                                <>
                                  <Bookmark className="w-3.5 h-3.5" />
                                  <span>Save</span>
                                </>
                              )}
                            </button>
                          </div>
                          <p className="text-slate-700 leading-relaxed">{v.meaning}</p>
                          <p className="text-slate-500 italic">&ldquo;{v.example}&rdquo;</p>
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[11px] text-slate-400">
                              {v.synonyms?.slice(0, 2).join(", ")}
                            </span>
                            <SpeakButton
                              text={v.word}
                              voice={progress.voiceName}
                              slow={progress.slowSpeech}
                              label="Pronounce"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Quick suggested replies for latest message */}
                {!isUser &&
                  msg.id === lastMessage?.id &&
                  !isSending &&
                  msg.suggestedReplies &&
                  msg.suggestedReplies.length > 0 &&
                  (!msg.quiz?.active || msg.quiz.finished) && (
                    <div className="flex flex-wrap gap-2 max-w-[88%] sm:max-w-[78%] pt-1">
                      {msg.suggestedReplies.slice(0, 3).map((reply) => (
                        <button
                          key={reply}
                          type="button"
                          onClick={() => onSendMessage(reply)}
                          className="text-left px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#1D4ED8] hover:text-[#1D4ED8] text-xs text-slate-700 transition-colors cursor-pointer"
                        >
                          {reply}
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            );
          })}

          {isSending && (
            <div className="flex items-start gap-2">
              <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-4 py-3 text-sm text-slate-500 inline-flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
                <span>Reviewing your English and replying...</span>
              </div>
            </div>
          )}

          {(error || voiceError) && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-start justify-between gap-3">
              <span>{error || voiceError}</span>
              <button
                type="button"
                onClick={() => {
                  onClearError();
                  setVoiceError(null);
                }}
                className="text-rose-700 hover:text-rose-900 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="px-4 sm:px-5 py-3.5 bg-white border-t border-slate-200/80"
        >
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={handleToggleRecording}
              disabled={isSending || isTranscribing}
              title={isRecording ? "Stop recording" : "Speak in English"}
              className={`h-11 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                isRecording
                  ? "bg-rose-600 border-rose-600 text-white hover:bg-rose-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              } disabled:opacity-50`}
            >
              {isTranscribing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isRecording ? (
                <Square className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
              <span className="hidden sm:inline font-mono tabular-nums">
                {isTranscribing
                  ? "Transcribing..."
                  : isRecording
                    ? `Stop (${recordSeconds}s)`
                    : "Speak"}
              </span>
            </button>

            <div className="flex-1 relative">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 132)}px`;
                }}
                onKeyDown={handleKeyDown}
                placeholder="Write or speak in English..."
                className="w-full min-h-[44px] max-h-[132px] resize-none rounded-lg border border-slate-200 bg-[#FCFCFD] px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25 focus:border-[#1D4ED8]"
              />
            </div>

            <button
              type="submit"
              disabled={!input.trim() || isSending}
              aria-label="Send message"
              className="h-11 w-11 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-200 disabled:text-slate-400 text-white inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 px-0.5">
            <span>Enter to send · Shift + Enter for new line</span>
            {lastWasVoice && input.trim() && (
              <span className="text-[#1D4ED8]">Transcribed from your voice — review and send</span>
            )}
          </div>
        </form>
      </div>

      {/* Desktop Right Context Rail */}
      <aside className="hidden lg:block w-[292px] shrink-0 bg-white border border-slate-200/90 rounded-xl p-5 overflow-y-auto">
        {renderContextRail()}
      </aside>

      {/* Mobile Settings Drawer */}
      {mobileSettingsOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="flex-1 bg-slate-900/40"
            onClick={() => setMobileSettingsOpen(false)}
          />
          <div className="w-[300px] max-w-[85vw] bg-white h-full p-5 overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
              <h2 className="font-display font-semibold text-base text-[#111827]">
                Practice settings
              </h2>
              <button
                type="button"
                onClick={() => setMobileSettingsOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderContextRail()}
          </div>
        </div>
      )}
    </div>
  );
}
