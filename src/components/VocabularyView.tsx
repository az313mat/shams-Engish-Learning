import { useMemo, useState } from "react";
import { Check, Loader2, Plus, Search, Trash2 } from "lucide-react";
import { VOCABULARY_GROUPS } from "../lib/curriculum";
import { LearnerProgress, VocabItem } from "../lib/types";
import { SpeakButton } from "./SpeakButton";

interface VocabularyViewProps {
  progress: LearnerProgress;
  onAddWords: (words: VocabItem[]) => void;
  onToggleMastered: (word: string) => void;
  onRemoveWord: (word: string) => void;
}

export function VocabularyView({
  progress,
  onAddWords,
  onToggleMastered,
  onRemoveWord,
}: VocabularyViewProps) {
  const [search, setSearch] = useState("");
  const [filterGroup, setFilterGroup] = useState<string>("All");
  const [genGroup, setGenGroup] = useState<string>(VOCABULARY_GROUPS[0]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [masteryFilter, setMasteryFilter] = useState<"all" | "learning" | "mastered">("all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return progress.savedVocabulary.filter((w) => {
      if (filterGroup !== "All" && w.group !== filterGroup) return false;
      if (masteryFilter === "learning" && w.mastered) return false;
      if (masteryFilter === "mastered" && !w.mastered) return false;
      if (!q) return true;
      return (
        w.word.toLowerCase().includes(q) ||
        w.meaning.toLowerCase().includes(q) ||
        w.example.toLowerCase().includes(q)
      );
    });
  }, [progress.savedVocabulary, search, filterGroup, masteryFilter]);

  const masteredCount = progress.savedVocabulary.filter((w) => w.mastered).length;

  const handleGeneratePack = async () => {
    setIsGenerating(true);
    setGenError(null);
    try {
      const res = await fetch("/api/vocabulary/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          group: genGroup,
          level: progress.level,
          excludeWords: progress.savedVocabulary.map((w) => w.word),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not generate new vocabulary words.");
      }
      if (Array.isArray(data.words) && data.words.length > 0) {
        onAddWords(data.words);
      }
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Failed to generate words.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#111827]">
            Vocabulary Notebook
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-xl">
            Build active English vocabulary with simple meanings, synonyms, antonyms, pronunciation, and natural examples.
          </p>
          <div className="mt-2 text-xs text-slate-500 flex items-center gap-2 font-mono tabular-nums">
            <span>{progress.savedVocabulary.length} saved</span>
            <span aria-hidden="true">·</span>
            <span>{masteredCount} mastered</span>
            <span aria-hidden="true">·</span>
            <span className="font-sans capitalize">{progress.level} level</span>
          </div>
        </div>

        {/* Generate new pack */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <select
            aria-label="Choose vocabulary group"
            value={genGroup}
            onChange={(e) => setGenGroup(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25 focus:border-[#1D4ED8]"
          >
            {VOCABULARY_GROUPS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGeneratePack}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            {isGenerating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>Add 5 new words</span>
          </button>
        </div>
      </div>

      {genError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {genError}
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search words or meanings..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-[#111827] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25 focus:border-[#1D4ED8]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by word group"
            value={filterGroup}
            onChange={(e) => setFilterGroup(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25"
          >
            <option value="All">All groups</option>
            {VOCABULARY_GROUPS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            {(["all", "learning", "mastered"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setMasteryFilter(status)}
                className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer whitespace-nowrap ${
                  masteryFilter === status
                    ? "bg-white text-[#111827] shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Word Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <p className="text-sm text-slate-600">
            No matching words found. Try clearing your filter or generating a fresh set of 5 words.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <article
              key={item.id || item.word}
              className="rounded-xl border border-slate-200/90 bg-white p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-baseline gap-2.5 flex-wrap">
                      <h2 className="font-display text-xl font-semibold text-[#111827]">
                        {item.word}
                      </h2>
                      {item.ipa && (
                        <span className="font-mono text-xs text-slate-500">{item.ipa}</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                      {item.partOfSpeech && <span>{item.partOfSpeech}</span>}
                      {item.partOfSpeech && <span aria-hidden="true">·</span>}
                      <span>{item.group}</span>
                    </div>
                  </div>

                  <SpeakButton
                    text={`${item.word}. ${item.example}`}
                    voice={progress.voiceName}
                    slow={progress.slowSpeech}
                    label="Listen"
                  />
                </div>

                <p className="text-sm text-[#111827] leading-relaxed">{item.meaning}</p>

                <p className="text-sm text-slate-600 italic leading-relaxed">
                  &ldquo;{item.example}&rdquo;
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                  <div>
                    <span className="font-semibold text-slate-700 mr-1">Synonyms:</span>
                    <span className="text-slate-600">
                      {item.synonyms?.length ? item.synonyms.join(", ") : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-700 mr-1">Antonyms:</span>
                    <span className="text-slate-600">
                      {item.antonyms?.length ? item.antonyms.join(", ") : "—"}
                    </span>
                  </div>
                </div>

                {item.usage && (
                  <p className="text-xs text-slate-500">
                    <span className="font-medium text-slate-700">Usage: </span>
                    {item.usage}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onToggleMastered(item.word)}
                  className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors ${
                    item.mastered
                      ? "text-[#047857]"
                      : "text-slate-600 hover:text-[#1D4ED8]"
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{item.mastered ? "Mastered" : "Mark as mastered"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveWord(item.word)}
                  title="Remove word"
                  className="text-slate-400 hover:text-rose-600 transition-colors cursor-pointer p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
