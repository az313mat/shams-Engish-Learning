export type EnglishLevel = "beginner" | "intermediate" | "advanced";

export type AppView = "tutor" | "vocabulary" | "grammar" | "daily-lesson" | "progress";

export type TutorMode =
  | "conversation"
  | "roleplay"
  | "grammar"
  | "sentence"
  | "qa"
  | "reading"
  | "writing"
  | "interview"
  | "quiz";

export type CorrectionCategory =
  | "tense"
  | "subject-verb-agreement"
  | "preposition"
  | "article"
  | "word-order"
  | "vocabulary"
  | "spelling"
  | "punctuation"
  | "verb-form"
  | "phrasing"
  | "none";

export interface GrammarCorrection {
  hasError: boolean;
  isStyleImprovement: boolean;
  original: string;
  corrected: string;
  explanation: string;
  naturalAlternative: string;
  category: CorrectionCategory;
  ruleTag: string;
}

export interface VocabItem {
  id?: string;
  word: string;
  ipa: string;
  partOfSpeech?: string;
  meaning: string;
  synonyms: string[];
  antonyms: string[];
  example: string;
  usage: string;
  group: string;
  mastered?: boolean;
  savedAt?: number;
}

export interface TurnEvaluation {
  present: boolean;
  grammar: string;
  vocabulary: string;
  clarity: string;
  relevance: string;
  isCorrect: boolean;
  summary: string;
}

export interface QuizStatePayload {
  active: boolean;
  questionNumber: number;
  totalQuestions: number;
  topic: string;
  options: string[];
  finished: boolean;
  scoreCorrect: number;
  scoreIncorrect: number;
  weakTopics: string[];
  recommendation: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
  fromVoice?: boolean;
  correction?: GrammarCorrection | null;
  vocabulary?: VocabItem[];
  evaluation?: TurnEvaluation | null;
  quiz?: QuizStatePayload | null;
  suggestedReplies?: string[];
  detectedLevel?: EnglishLevel;
}

export interface TutorApiResponse {
  reply: string;
  detectedLevel: EnglishLevel;
  correction: GrammarCorrection;
  vocabulary: VocabItem[];
  evaluation: TurnEvaluation;
  quiz: QuizStatePayload;
  completedGrammarTopicId: string;
  suggestedReplies: string[];
}

export interface MistakeLogEntry {
  id: string;
  original: string;
  corrected: string;
  explanation: string;
  category: CorrectionCategory;
  ruleTag: string;
  count: number;
  lastSeenAt: number;
}

export interface QuizHistoryEntry {
  id: string;
  date: number;
  topic: string;
  total: number;
  correct: number;
  incorrect: number;
  percentage: number;
  weakTopics: string[];
  recommendation: string;
}

export interface DailyLesson {
  id: string;
  createdAt: number;
  title: string;
  level: string;
  vocabulary: VocabItem[];
  grammar: {
    topic: string;
    rule: string;
    structure: string;
    tip: string;
  };
  examples: string[];
  speakingQuestions: string[];
  conversation: {
    scenario: string;
    lines: { speaker: string; text: string }[];
  };
  reading: {
    title: string;
    passage: string;
    questions: { question: string; answer: string }[];
  };
  quiz: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
}

export interface SentenceExercise {
  type: string;
  hint: string;
  correctSentence: string;
  words: string[];
  explanation: string;
}

export interface LearnerProgress {
  level: EnglishLevel;
  adaptiveLevel: boolean;
  voiceName: "Kore" | "Puck";
  slowSpeech: boolean;
  totalMessages: number;
  speakingTurns: number;
  readingSessions: number;
  writingSessions: number;
  completedGrammarIds: string[];
  savedVocabulary: VocabItem[];
  mistakesLog: MistakeLogEntry[];
  quizHistory: QuizHistoryEntry[];
  completedLessons: string[];
  lastDailyLesson: DailyLesson | null;
  streakDays: number;
  lastActiveDate: string;
}
