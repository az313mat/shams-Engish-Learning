let currentAudio: HTMLAudioElement | null = null;
const ttsCache = new Map<string, string>();

export function stopSpeaking(): void {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.src = "";
    currentAudio = null;
  }
}

export async function speakText(
  text: string,
  options: { voice?: "Kore" | "Puck"; slow?: boolean } = {}
): Promise<void> {
  const cleanText = text.trim();
  if (!cleanText) return;

  stopSpeaking();

  const voice = options.voice || "Kore";
  const slow = Boolean(options.slow);
  const cacheKey = `${voice}:${slow ? "slow" : "norm"}:${cleanText.slice(0, 600)}`;

  let dataUrl = ttsCache.get(cacheKey);
  if (!dataUrl) {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: cleanText, voice, slow }),
    });
    const data = await res.json();
    if (!res.ok || !data.audioBase64) {
      throw new Error(data.error || "Unable to play audio right now.");
    }
    dataUrl = `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`;
    if (ttsCache.size > 40) {
      const firstKey = ttsCache.keys().next().value;
      if (firstKey) ttsCache.delete(firstKey);
    }
    ttsCache.set(cacheKey, dataUrl);
  }

  await new Promise<void>((resolve, reject) => {
    const audio = new Audio(dataUrl);
    currentAudio = audio;
    audio.onended = () => {
      if (currentAudio === audio) currentAudio = null;
      resolve();
    };
    audio.onerror = () => {
      if (currentAudio === audio) currentAudio = null;
      reject(new Error("Audio playback failed."));
    };
    audio.play().catch((err) => {
      if (currentAudio === audio) currentAudio = null;
      reject(err);
    });
  });
}

export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      resolve(commaIdx !== -1 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read recorded audio."));
    reader.readAsDataURL(blob);
  });
}

export async function transcribeAudioBlob(blob: Blob): Promise<string> {
  const audioBase64 = await blobToBase64(blob);
  const res = await fetch("/api/transcribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      audioBase64,
      mimeType: blob.type || "audio/webm",
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Could not transcribe your recording.");
  }
  return data.transcript;
}
