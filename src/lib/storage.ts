import { ChatMessage, LearnerProgress, VocabItem } from "./types";
import { INITIAL_WELCOME_MESSAGE, STARTER_VOCABULARY } from "./curriculum";

const PROGRESS_KEY = "cadence_english_progress_v1";
const MESSAGES_KEY = "cadence_english_messages_v1";

function todayStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createWelcomeMessage(): ChatMessage {
  return {
    id: `welcome-${Date.now()}`,
    role: "assistant",
    content: INITIAL_WELCOME_MESSAGE,
    timestamp: Date.now(),
    suggestedReplies: [
      "Hi! My name is Alex, and I am a software developer.",
      "Hello, I am a student. I want to improve my spoken English.",
      "Good day! I work in business and enjoy reading and travel.",
    ],
  };
}

export function defaultProgress(): LearnerProgress {
  return {
    level: "beginner",
    adaptiveLevel: true,
    voiceName: "Kore",
    slowSpeech: false,
    totalMessages: 0,
    speakingTurns: 0,
    readingSessions: 0,
    writingSessions: 0,
    completedGrammarIds: [],
    savedVocabulary: STARTER_VOCABULARY.map((w) => ({ ...w, savedAt: Date.now() })),
    mistakesLog: [],
    quizHistory: [],
    completedLessons: [],
    lastDailyLesson: null,
    streakDays: 1,
    lastActiveDate: todayStamp(),
  };
}

export function loadProgress(): LearnerProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return defaultProgress();
    const parsed = JSON.parse(raw) as Partial<LearnerProgress>;
    const base = defaultProgress();

    // Update streak accurately across calendar days
    const today = todayStamp();
    let streakDays = typeof parsed.streakDays === "number" ? parsed.streakDays : 1;
    if (parsed.lastActiveDate && parsed.lastActiveDate !== today) {
      const prev = new Date(parsed.lastActiveDate + "T00:00:00");
      const curr = new Date(today + "T00:00:00");
      const diffDays = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        streakDays += 1;
      } else if (diffDays > 1) {
        streakDays = 1;
      }
    }

    return {
      ...base,
      ...parsed,
      savedVocabulary: Array.isArray(parsed.savedVocabulary) ? parsed.savedVocabulary : base.savedVocabulary,
      completedGrammarIds: Array.isArray(parsed.completedGrammarIds) ? parsed.completedGrammarIds : [],
      mistakesLog: Array.isArray(parsed.mistakesLog) ? parsed.mistakesLog : [],
      quizHistory: Array.isArray(parsed.quizHistory) ? parsed.quizHistory : [],
      completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons : [],
      streakDays,
      lastActiveDate: today,
    };
  } catch {
    return defaultProgress();
  }
}

export function saveProgress(progress: LearnerProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ ...progress, lastActiveDate: todayStamp() }));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(MESSAGES_KEY);
    if (!raw) return [createWelcomeMessage()];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return [createWelcomeMessage()];
  } catch {
    return [createWelcomeMessage()];
  }
}

export function saveMessages(messages: ChatMessage[]): void {
  try {
    localStorage.setItem(MESSAGES_KEY, JSON.stringify(messages.slice(-80)));
  } catch {
    // Ignore storage quota issues
  }
}

export function mergeVocabWord(list: VocabItem[], item: VocabItem): VocabItem[] {
  const exists = list.some((w) => w.word.trim().toLowerCase() === item.word.trim().toLowerCase());
  if (exists) return list;
  return [
    {
      ...item,
      id: item.id || `vocab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      mastered: Boolean(item.mastered),
      savedAt: Date.now(),
    },
    ...list,
  ];
}

export function clearAllLocalData(): void {
  try {
    localStorage.removeItem(PROGRESS_KEY);
    localStorage.removeItem(MESSAGES_KEY);
  } catch {
    // Ignore
  }
}
