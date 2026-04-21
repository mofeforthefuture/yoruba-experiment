import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildIndex,
  lookup,
  type DictionaryIndex,
} from "./buildDictionaryIndex";
import { suggestPhraseWithOpenRouter } from "./openRouterPhrase";
import {
  collectEntriesForPhrase,
  shouldSuggestWithOpenRouter,
} from "./phraseLookup";
import { parseEnglishTerm } from "./parseQuestion";
import type { DictionaryEntry } from "./types";

const DICTIONARY_URL = "/english-yoruba-dictionary.json";

type AiState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; text: string };

export default function App() {
  const [index, setIndex] = useState<DictionaryIndex | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("What is hello in Yoruba?");
  const [search, setSearch] = useState<{
    term: string;
    matches: DictionaryEntry[] | undefined;
  } | null>(null);
  const [useOpenRouter, setUseOpenRouter] = useState(false);
  const [apiKeyOverride, setApiKeyOverride] = useState("");
  const [aiState, setAiState] = useState<AiState>({ status: "idle" });

  const envKey = import.meta.env.VITE_OPENROUTER_API_KEY?.trim();
  const envModel = import.meta.env.VITE_OPENROUTER_MODEL?.trim();
  const resolvedApiKey = apiKeyOverride.trim() || envKey;
  const aiAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(DICTIONARY_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: unknown = await res.json();
        if (!Array.isArray(data)) throw new Error("Invalid dictionary format");
        if (cancelled) return;
        setIndex(buildIndex(data as DictionaryEntry[]));
      } catch (e) {
        if (!cancelled) {
          setLoadError(
            e instanceof Error ? e.message : "Failed to load dictionary",
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      aiAbortRef.current?.abort();
    };
  }, []);

  const didInitialSearch = useRef(false);
  useEffect(() => {
    if (!index || didInitialSearch.current) return;
    didInitialSearch.current = true;
    const term = parseEnglishTerm(query);
    if (term) setSearch({ term, matches: lookup(index, term) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const runOpenRouter = useCallback(
    (term: string, matches: DictionaryEntry[] | undefined) => {
      if (!index || !useOpenRouter || !resolvedApiKey) return;
      if (!shouldSuggestWithOpenRouter(term, matches)) {
        setAiState({ status: "idle" });
        return;
      }

      aiAbortRef.current?.abort();
      const ac = new AbortController();
      aiAbortRef.current = ac;
      setAiState({ status: "loading" });

      const perWord = collectEntriesForPhrase(index, term);
      void suggestPhraseWithOpenRouter(term, perWord, {
        apiKey: resolvedApiKey,
        model: envModel || undefined,
        signal: ac.signal,
      })
        .then((text) => {
          setAiState({ status: "ok", text });
        })
        .catch((e: unknown) => {
          if (e instanceof Error && e.name === "AbortError") return;
          const message =
            e instanceof Error ? e.message : "OpenRouter request failed";
          setAiState({ status: "error", message });
        });
    },
    [index, useOpenRouter, resolvedApiKey, envModel],
  );

  const runLookup = useCallback(() => {
    const term = parseEnglishTerm(query);
    if (!index) return;
    aiAbortRef.current?.abort();
    setAiState({ status: "idle" });

    if (!term) {
      setSearch({ term: "", matches: undefined });
      return;
    }

    const matches = lookup(index, term);
    setSearch({ term, matches });

    if (useOpenRouter && resolvedApiKey) {
      runOpenRouter(term, matches);
    }
  }, [index, query, useOpenRouter, resolvedApiKey, runOpenRouter]);

  const hasMatches = useMemo(
    () =>
      search !== null &&
      search.matches !== undefined &&
      search.matches.length > 0,
    [search],
  );

  const openRouterHint =
    useOpenRouter && !resolvedApiKey
      ? "Add VITE_OPENROUTER_API_KEY to .env.local or paste a key below."
      : null;

  return (
    <>
      <h1>Yoruba English lookup</h1>
      <p className="sub">
        Ask in plain English (e.g. &quot;What is hello in Yoruba?&quot;) or type
        a word. Optionally use OpenRouter to combine multi-word meanings using
        dictionary data.
      </p>

      <label htmlFor="q">Question or word</label>
      <input
        id="q"
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") runLookup();
        }}
        disabled={!index && !loadError}
        autoComplete="off"
        spellCheck={false}
      />
      <button
        type="button"
        onClick={runLookup}
        disabled={!index || !!loadError}
      >
        Look up
      </button>

      <fieldset className="openrouter-opts">
        <legend className="sr-only">OpenRouter</legend>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={useOpenRouter}
            onChange={(e) => {
              setUseOpenRouter(e.target.checked);
              if (!e.target.checked) {
                aiAbortRef.current?.abort();
                setAiState({ status: "idle" });
              }
            }}
          />
          Use OpenRouter to suggest phrase combinations (multi-word or unknown
          headwords)
        </label>
        {useOpenRouter && (
          <>
            <label htmlFor="or-key" className="or-key-label">
              OpenRouter API key (optional if set in{" "}
              <code className="inline-code">.env.local</code>)
            </label>
            <input
              id="or-key"
              type="password"
              className="or-key-input"
              value={apiKeyOverride}
              onChange={(e) => setApiKeyOverride(e.target.value)}
              placeholder="sk-or-…"
              autoComplete="off"
              spellCheck={false}
            />
          </>
        )}
      </fieldset>

      {openRouterHint && (
        <p className="status error" role="status">
          {openRouterHint}
        </p>
      )}

      {loadError && (
        <p className="status error" role="alert">
          Could not load dictionary: {loadError}
        </p>
      )}
      {!loadError && !index && <p className="status">Loading dictionary…</p>}

      {index && search !== null && (
        <section className="results" aria-live="polite">
          {search.term === "" && (
            <p className="empty">Enter a word or question to search.</p>
          )}
          {search.term !== "" && !hasMatches && (
            <p className="empty">
              No entry found for &quot;{search.term}&quot;.
            </p>
          )}
          {search.term !== "" && hasMatches && (
            <>
              <h2>
                Yoruba for &quot;{search.term}&quot; ({search.matches!.length}{" "}
                {search.matches!.length === 1 ? "match" : "matches"})
              </h2>
              {search.matches!.map((entry, i) => (
                <article key={`${entry.english_word}-${i}`} className="card">
                  <div className="pos">{entry.parts_of_speech.join(", ")}</div>
                  <div className="yoruba">{entry.yoruba_translations}</div>
                </article>
              ))}
            </>
          )}
        </section>
      )}

      {useOpenRouter &&
        resolvedApiKey &&
        search !== null &&
        search.term !== "" && (
          <section className="ai-section" aria-live="polite">
            <h2 className="ai-heading">OpenRouter phrase suggestion</h2>
            {aiState.status === "idle" &&
              shouldSuggestWithOpenRouter(search.term, search.matches) && (
                <p className="empty">
                  Use &quot;Look up&quot; to request a combined phrase
                  suggestion from OpenRouter.
                </p>
              )}
            {aiState.status === "idle" &&
              !shouldSuggestWithOpenRouter(search.term, search.matches) && (
                <p className="empty">
                  Exact dictionary match for a single word — OpenRouter is
                  skipped. Try a phrase (e.g. &quot;good morning&quot;) or a
                  word not in the dictionary.
                </p>
              )}
            {aiState.status === "loading" && (
              <p className="status">Contacting OpenRouter…</p>
            )}
            {aiState.status === "error" && (
              <p className="status error" role="alert">
                {aiState.message}
              </p>
            )}
            {aiState.status === "ok" && (
              <article className="card ai-card">
                <div className="yoruba ai-text">{aiState.text}</div>
              </article>
            )}
          </section>
        )}
    </>
  );
}
