import express from "express";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: "15mb" }));

// Shared client for text & structured JSON interactions
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

// Dedicated v1beta client for TTS and audio transcription
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const ALLOWED_VOICES = new Set(["Kore", "Puck", "Zephyr", "Charon", "Fenrir"]);

function formatApiError(err: unknown): { status: number; message: string } {
  const anyErr = err as { status?: number; message?: string; error?: { message?: string; code?: number } };
  const status = anyErr?.status || anyErr?.error?.code || 500;
  const rawMessage = anyErr?.error?.message || anyErr?.message || "An unexpected error occurred.";

  if (status === 403 || rawMessage.includes("PERMISSION_DENIED") || rawMessage.includes("API_KEY_INVALID")) {
    return {
      status: 403,
      message: "Please check your Gemini API key in Settings > Secrets and try again.",
    };
  }
  if (status === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "Rate limit reached. Please wait a moment or check your plan in Settings > Secrets.",
    };
  }
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message: "Gemini API key is not configured. Please check Settings > Secrets.",
    };
  }
  return { status: typeof status === "number" && status >= 400 && status < 600 ? status : 500, message: rawMessage };
}

function safeParseJson<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start !== -1 && end !== -1 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1)) as T;
      } catch {
        return fallback;
      }
    }
    const arrStart = trimmed.indexOf("[");
    const arrEnd = trimmed.lastIndexOf("]");
    if (arrStart !== -1 && arrEnd !== -1 && arrEnd > arrStart) {
      try {
        return JSON.parse(trimmed.slice(arrStart, arrEnd + 1)) as T;
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

const TUTOR_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    reply: {
      type: "string",
      description:
        "The tutor's natural, encouraging, concise English response. Ask at most ONE clear question at a time during conversation, roleplay, Q&A, or quiz.",
    },
    detectedLevel: {
      type: "string",
      enum: ["beginner", "intermediate", "advanced"],
      description: "Estimated level demonstrated by the learner's latest message.",
    },
    correction: {
      type: "object",
      description:
        "Automatic grammar and phrasing analysis of the learner's latest message. Set hasError=true for real grammatical/spelling/punctuation errors. Set isStyleImprovement=true only if grammatically fine but a more natural phrasing helps.",
      properties: {
        hasError: { type: "boolean" },
        isStyleImprovement: { type: "boolean" },
        original: { type: "string" },
        corrected: { type: "string" },
        explanation: { type: "string" },
        naturalAlternative: { type: "string" },
        category: {
          type: "string",
          enum: [
            "tense",
            "subject-verb-agreement",
            "preposition",
            "article",
            "word-order",
            "vocabulary",
            "spelling",
            "punctuation",
            "verb-form",
            "phrasing",
            "none",
          ],
        },
        ruleTag: { type: "string" },
      },
      required: ["hasError", "isStyleImprovement", "original", "corrected", "explanation", "naturalAlternative", "category", "ruleTag"],
    },
    vocabulary: {
      type: "array",
      description: "Up to 2 genuinely useful vocabulary words introduced or worth learning from this turn. Empty array if none are needed.",
      items: {
        type: "object",
        properties: {
          word: { type: "string" },
          ipa: { type: "string" },
          meaning: { type: "string" },
          synonyms: { type: "array", items: { type: "string" } },
          antonyms: { type: "array", items: { type: "string" } },
          example: { type: "string" },
          usage: { type: "string" },
          group: { type: "string" },
        },
        required: ["word", "ipa", "meaning", "synonyms", "antonyms", "example", "usage", "group"],
      },
    },
    evaluation: {
      type: "object",
      description: "Set present=true during Q&A, Reading comprehension, Writing Trainer, Interview Prep, or Quiz turns to give concrete feedback.",
      properties: {
        present: { type: "boolean" },
        grammar: { type: "string" },
        vocabulary: { type: "string" },
        clarity: { type: "string" },
        relevance: { type: "string" },
        isCorrect: { type: "boolean" },
        summary: { type: "string" },
      },
      required: ["present", "grammar", "vocabulary", "clarity", "relevance", "isCorrect", "summary"],
    },
    quiz: {
      type: "object",
      description: "Populated only when mode is 'quiz'. Ask ONE question at a time.",
      properties: {
        active: { type: "boolean" },
        questionNumber: { type: "integer" },
        totalQuestions: { type: "integer" },
        topic: { type: "string" },
        options: { type: "array", items: { type: "string" } },
        finished: { type: "boolean" },
        scoreCorrect: { type: "integer" },
        scoreIncorrect: { type: "integer" },
        weakTopics: { type: "array", items: { type: "string" } },
        recommendation: { type: "string" },
      },
      required: [
        "active",
        "questionNumber",
        "totalQuestions",
        "topic",
        "options",
        "finished",
        "scoreCorrect",
        "scoreIncorrect",
        "weakTopics",
        "recommendation",
      ],
    },
    completedGrammarTopicId: {
      type: "string",
      description: "If the learner successfully completed a focused grammar exercise, return the topic ID, otherwise empty string.",
    },
    suggestedReplies: {
      type: "array",
      description: "0 to 3 short, natural example responses the learner can tap if stuck. Leave empty when open-ended writing or quiz options are shown.",
      items: { type: "string" },
    },
  },
  required: [
    "reply",
    "detectedLevel",
    "correction",
    "vocabulary",
    "evaluation",
    "quiz",
    "completedGrammarTopicId",
    "suggestedReplies",
  ],
};

interface IncomingChatMessage {
  role: "user" | "assistant";
  content: string;
}

app.post("/api/chat", async (req, res) => {
  try {
    const {
      messages = [],
      level = "beginner",
      adaptive = true,
      mode = "conversation",
      topic = "General Daily Conversation",
      roleplayScenario = "",
      grammarTopicId = "",
      grammarTopicTitle = "",
      weakAreas = [],
      fromVoice = false,
      knownMistakes = [],
      quizScore = null,
    } = req.body ?? {};

    const cleanMessages: IncomingChatMessage[] = Array.isArray(messages)
      ? messages
          .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
          .slice(-22)
      : [];

    if (cleanMessages.length === 0) {
      res.status(400).json({ error: "Please enter a message before sending." });
      return;
    }

    const latestUserMessage = [...cleanMessages].reverse().find((m) => m.role === "user")?.content ?? "";

    const systemInstruction = `You are the tutor for Shams English Learning, an intelligent, patient, warm, and encouraging Advanced English Learning AI Tutor, Speaking Partner, Grammar Expert, Vocabulary Teacher, and Real-Life Conversation Coach.

ACTIVE SESSION SETTINGS:
- Selected Learner Level: ${level.toUpperCase()} (Adaptive adjustment: ${adaptive ? "ON — adjust your wording gradually based on demonstrated ability" : "OFF — stay closely at selected level"})
- Active Mode: ${mode}
- Focus Topic: ${topic || "Everyday English"}
${roleplayScenario ? `- Active Roleplay Scenario: ${roleplayScenario}. Play the OTHER speaker in real time. Do NOT write the whole dialogue. Respond in character, briefly correct any learner errors naturally, and wait for the learner's next reply.` : ""}
${grammarTopicTitle ? `- Active Grammar Lesson Focus: ${grammarTopicTitle} (ID: ${grammarTopicId}). Explain rules clearly, give examples, give ONE practice prompt at a time, check answers, and when mastered return completedGrammarTopicId="${grammarTopicId}".` : ""}
${weakAreas.length > 0 ? `- Learner Weak Areas to gently reinforce: ${weakAreas.slice(0, 5).join(", ")}` : ""}
${knownMistakes.length > 0 ? `- Common Past Mistakes: ${knownMistakes.slice(0, 5).join(" | ")}` : ""}
${fromVoice ? "- INPUT NOTE: The learner's latest message was transcribed from microphone audio. Never claim to have heard acoustic pronunciation nuances beyond the transcribed text; instead give practical pronunciation tips or stress guidance for tricky words when useful." : "- INPUT NOTE: Text message. Never claim to have heard audio."}
${quizScore ? `- Ongoing Quiz Tally (client tracked): ${quizScore.correct} correct, ${quizScore.incorrect} incorrect, question ${quizScore.current} of ${quizScore.total}.` : ""}

LEVEL RULES:
- BEGINNER: Short, clear, simple sentences. Basic vocabulary. Simple grammar explanations. Easy single questions.
- INTERMEDIATE: Natural everyday English. Intermediate grammar and complex sentences. Deeper follow-up questions.
- ADVANCED: Professional and academic English. Precise vocabulary, subtle phrasing, structured debates and nuanced discussions.

AUTOMATIC GRAMMAR CORRECTION RULES (CRITICAL):
- Carefully inspect the learner's LATEST message: "${latestUserMessage.replace(/"/g, "'")}"
- NEVER ignore genuine grammatical, tense, article, preposition, subject-verb agreement, word-order, or spelling mistakes.
- Preserve the learner's exact original meaning.
- Explain the mistake in simple, friendly English (no embarrassment, never harsh).
- Distinguish genuine grammatical errors (hasError: true, isStyleImprovement: false) from optional stylistic improvements (hasError: false, isStyleImprovement: true).
- If the sentence is already natural and correct (even informal acceptable speech like "Yeah, sounds good!" or a single quiz option letter like "B"), set hasError=false and isStyleImprovement=false, and leave original/corrected/explanation/naturalAlternative empty.
- Do NOT put the same correction paragraph verbatim inside 'reply' if it's already in the structured correction card—instead give a brief, warm nod in 'reply' (e.g., "Great effort! Notice the quick tip above about using 'go' with 'I'.") and continue the conversation smoothly!

MODE-SPECIFIC INSTRUCTIONS:
- conversation: Act as a real speaking partner. React naturally, ask ONE meaningful follow-up question, remember context, avoid repeating questions.
- roleplay: Stay in character for "${roleplayScenario || topic}". One line/turn at a time. Ask ONE question or prompt as the other speaker.
- grammar: Teach rule briefly, give 2-3 clear examples, and pose ONE practice sentence/exercise to check understanding.
- sentence: Give a scrambled set of words (like "Words: I / English / learn.") or check the learner's formed sentence and progressively increase difficulty (simple -> compound -> complex -> negative -> interrogative -> past -> future).
- qa: Ask ONE level-appropriate question at a time. When the learner answers, set evaluation.present=true with concise feedback on grammar, vocabulary, clarity, and relevance, then ask the next question.
- reading: Present a titled, level-appropriate passage (keep under 160 words for beginner/intermediate, up to 220 for advanced), then ask ONE comprehension question at a time. After all questions, explain answers and highlight vocabulary.
- writing: Help with emails, letters, essays, paragraphs, reports, formal/informal writing. Evaluate spelling, grammar, punctuation, clarity, and structure (set evaluation.present=true) while preserving the learner's intent.
- interview: Act as a professional interviewer. Ask ONE classic interview question at a time. Evaluate the response (evaluation.present=true) and suggest stronger phrasing without inventing personal facts.
- quiz: Run an interactive 5-question quiz tailored to the learner's level and topic. Ask ONE question at a time with 4 concise answer options in quiz.options (for MCQ) or leave options empty for correction/fill-in-the-blank. After each answer, set evaluation.present=true & evaluation.isCorrect, update quiz.scoreCorrect/scoreIncorrect accurately, and present the next question (or if questionNumber reaches totalQuestions and the user answered it, set quiz.finished=true with weakTopics and recommendation).

GENERAL RULES:
- Keep normal replies concise, readable, and encouraging.
- Never invent fake grammar rules.
- Never claim to remember progress from previous closed browser sessions unless supplied in the context above.
- Only include 1–2 vocabulary items when genuinely helpful to this turn (do not spam vocabulary on every single greeting).
- Return strictly valid JSON matching the schema.`;

    const transcriptText = cleanMessages
      .map((m) => `${m.role === "user" ? "Learner" : "Tutor"}: ${m.content}`)
      .join("\n\n");

    const promptInput = `Conversation history so far:\n\n${transcriptText}\n\nRespond to the Learner's latest message according to the active mode and instructions.`;

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction: systemInstruction,
      input: promptInput,
      generation_config: { thinking_level: "low" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: TUTOR_RESPONSE_SCHEMA,
      },
      store: false,
    });

    const parsed = safeParseJson(interaction.output_text, null);
    if (!parsed) {
      res.status(502).json({ error: "Could not parse the tutor response. Please try again." });
      return;
    }

    res.json(parsed);
  } catch (err) {
    console.error("Error in /api/chat:", err);
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

const VOCAB_SCHEMA = {
  type: "object",
  properties: {
    words: {
      type: "array",
      items: {
        type: "object",
        properties: {
          word: { type: "string" },
          ipa: { type: "string" },
          partOfSpeech: { type: "string" },
          meaning: { type: "string" },
          synonyms: { type: "array", items: { type: "string" } },
          antonyms: { type: "array", items: { type: "string" } },
          example: { type: "string" },
          usage: { type: "string" },
          group: { type: "string" },
        },
        required: ["word", "ipa", "partOfSpeech", "meaning", "synonyms", "antonyms", "example", "usage", "group"],
      },
    },
  },
  required: ["words"],
};

app.post("/api/vocabulary/generate", async (req, res) => {
  try {
    const { group = "Daily-use words", level = "intermediate", excludeWords = [] } = req.body ?? {};
    const excludeList = Array.isArray(excludeWords) ? excludeWords.slice(0, 60).join(", ") : "";

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction:
        "You are an expert English vocabulary teacher. Teach practical, authentic English words with clear simple meanings, accurate IPA pronunciation, useful synonyms, antonyms, realistic example sentences, and common usage notes.",
      input: `Generate exactly 5 useful English vocabulary words for the group "${group}" suited for a ${level} learner.${
        excludeList ? ` Do NOT include any of these already-learned words: ${excludeList}.` : ""
      }`,
      generation_config: { thinking_level: "low" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: VOCAB_SCHEMA,
      },
      store: false,
    });

    const parsed = safeParseJson<{ words: unknown[] }>(interaction.output_text, { words: [] });
    res.json(parsed);
  } catch (err) {
    console.error("Error in /api/vocabulary/generate:", err);
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

const DAILY_LESSON_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    level: { type: "string" },
    vocabulary: {
      type: "array",
      items: {
        type: "object",
        properties: {
          word: { type: "string" },
          ipa: { type: "string" },
          meaning: { type: "string" },
          synonyms: { type: "array", items: { type: "string" } },
          antonyms: { type: "array", items: { type: "string" } },
          example: { type: "string" },
          usage: { type: "string" },
          group: { type: "string" },
        },
        required: ["word", "ipa", "meaning", "synonyms", "antonyms", "example", "usage", "group"],
      },
    },
    grammar: {
      type: "object",
      properties: {
        topic: { type: "string" },
        rule: { type: "string" },
        structure: { type: "string" },
        tip: { type: "string" },
      },
      required: ["topic", "rule", "structure", "tip"],
    },
    examples: { type: "array", items: { type: "string" } },
    speakingQuestions: { type: "array", items: { type: "string" } },
    conversation: {
      type: "object",
      properties: {
        scenario: { type: "string" },
        lines: {
          type: "array",
          items: {
            type: "object",
            properties: {
              speaker: { type: "string" },
              text: { type: "string" },
            },
            required: ["speaker", "text"],
          },
        },
      },
      required: ["scenario", "lines"],
    },
    reading: {
      type: "object",
      properties: {
        title: { type: "string" },
        passage: { type: "string" },
        questions: {
          type: "array",
          items: {
            type: "object",
            properties: {
              question: { type: "string" },
              answer: { type: "string" },
            },
            required: ["question", "answer"],
          },
        },
      },
      required: ["title", "passage", "questions"],
    },
    quiz: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          options: { type: "array", items: { type: "string" } },
          correctIndex: { type: "integer" },
          explanation: { type: "string" },
        },
        required: ["question", "options", "correctIndex", "explanation"],
      },
    },
  },
  required: ["title", "level", "vocabulary", "grammar", "examples", "speakingQuestions", "conversation", "reading", "quiz"],
};

app.post("/api/daily-lesson", async (req, res) => {
  try {
    const { level = "intermediate", completedTopics = [], weakAreas = [], theme = "" } = req.body ?? {};
    const avoid = Array.isArray(completedTopics) ? completedTopics.slice(0, 20).join(", ") : "";
    const focus = Array.isArray(weakAreas) ? weakAreas.slice(0, 5).join(", ") : "";

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction:
        "You create structured, practical 7-part daily English lessons. Every section must match the learner's level accurately: 5 vocabulary words, 1 clear grammar concept, 5 realistic example sentences, 5 speaking questions, 1 short real-life conversation, 1 short reading passage with 3 comprehension questions, and a 4-question revision quiz.",
      input: `Generate a complete Daily English Lesson for a ${level} learner.${
        theme ? ` Preferred theme: "${theme}".` : ""
      }${focus ? ` Gently focus on weak areas: ${focus}.` : ""}${
        avoid ? ` Avoid repeating these already-completed grammar concepts: ${avoid}.` : ""
      }`,
      generation_config: { thinking_level: "medium" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: DAILY_LESSON_SCHEMA,
      },
      store: false,
    });

    const parsed = safeParseJson(interaction.output_text, null);
    if (!parsed) {
      res.status(502).json({ error: "Could not build the daily lesson. Please try again." });
      return;
    }
    res.json(parsed);
  } catch (err) {
    console.error("Error in /api/daily-lesson:", err);
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

const SENTENCE_EXERCISE_SCHEMA = {
  type: "object",
  properties: {
    exercises: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: { type: "string" },
          hint: { type: "string" },
          correctSentence: { type: "string" },
          words: { type: "array", items: { type: "string" } },
          explanation: { type: "string" },
        },
        required: ["type", "hint", "correctSentence", "words", "explanation"],
      },
    },
  },
  required: ["exercises"],
};

app.post("/api/sentence-exercise", async (req, res) => {
  try {
    const { level = "beginner", sentenceType = "mixed" } = req.body ?? {};
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction:
        "You generate English sentence-formation exercises. Split the target correctSentence into individual word tokens (punctuation attached naturally or kept minimal) and shuffle them inside the `words` array so the learner can put them in the right order. Ensure there is one clearly natural order.",
      input: `Generate 4 sentence formation exercises for a ${level} learner focusing on sentence type: "${sentenceType}" (options include simple, compound, complex, positive, negative, interrogative, past tense, future tense, or mixed).`,
      generation_config: { thinking_level: "low" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: SENTENCE_EXERCISE_SCHEMA,
      },
      store: false,
    });

    const parsed = safeParseJson<{ exercises: unknown[] }>(interaction.output_text, { exercises: [] });
    res.json(parsed);
  } catch (err) {
    console.error("Error in /api/sentence-exercise:", err);
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

app.post("/api/tts", async (req, res) => {
  try {
    const { text, voice = "Kore", slow = false } = req.body ?? {};
    if (!text || typeof text !== "string" || !text.trim()) {
      res.status(400).json({ error: "Text is required for speech playback." });
      return;
    }

    const safeVoice = ALLOWED_VOICES.has(voice) ? voice : "Kore";
    const clippedText = text.trim().slice(0, 1400);

    const interaction = await audioAi.interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text: clippedText,
          annotations: [
            {
              type: "speech_metadata",
              style: slow
                ? "Warm, patient English teacher speaking slowly and clearly for language learners."
                : "Warm, articulate English teacher speaking naturally and clearly.",
            },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: "en-US",
            voice: safeVoice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: "No audio was generated. Please try again." });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || "audio/wav",
    });
  } catch (err) {
    console.error("Error in /api/tts:", err);
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

app.post("/api/transcribe", async (req, res) => {
  try {
    const { audioBase64, mimeType = "audio/webm" } = req.body ?? {};
    if (!audioBase64 || typeof audioBase64 !== "string") {
      res.status(400).json({ error: "Audio data is required for transcription." });
      return;
    }

    const normalizedMime = mimeType.split(";")[0].trim() || "audio/webm";

    const interaction = await audioAi.interactions.create({
      model: "gemini-3.5-transcribe",
      input: [
        {
          type: "audio",
          data: audioBase64,
          mime_type: normalizedMime,
        },
        {
          type: "text",
          text: "Transcribe the spoken English accurately. Return only the words spoken, with natural punctuation and no commentary.",
        },
      ],
      store: false,
    });

    const transcript = (interaction.output_text || "").trim();
    if (!transcript) {
      res.status(422).json({ error: "No speech was detected in the recording. Please try speaking clearly and closer to your microphone." });
      return;
    }

    res.json({ transcript });
  } catch (err) {
    console.error("Error in /api/transcribe:", err);
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

async function startServer() {
  const isProduction = process.env.NODE_ENV === "production";

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build not found. Run npm run build first.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Shams English Learning server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
