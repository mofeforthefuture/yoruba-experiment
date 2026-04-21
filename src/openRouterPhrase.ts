import type { DictionaryEntry } from "./types";
import type { WordEntries } from "./phraseLookup";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

function formatEntries(entries: DictionaryEntry[] | undefined): string {
  if (!entries?.length) return "  (no dictionary entries)";
  return entries
    .map((e) => {
      const pos = e.parts_of_speech.join(", ");
      return `  [${pos}] ${e.yoruba_translations}`;
    })
    .join("\n");
}

function buildUserMessage(phrase: string, perWord: WordEntries[]): string {
  const lines = perWord.map(
    (we) => `Word "${we.word}":\n${formatEntries(we.entries)}`,
  );
  return [
    `English phrase to express in Yoruba: "${phrase}"`,
    "",
    "Dictionary material (may be incomplete or missing for some words):",
    lines.join("\n\n"),
  ].join("\n");
}

const SYSTEM_PROMPT = `You help combine English-to-Yoruba dictionary glosses into a natural Yoruba phrase when the user asks for a multi-word expression.
Rules:
- Prefer constructions grounded in the dictionary snippets provided for each English word.
- If the whole phrase exists as a single idiom in the snippets, say so.
- If a word has no entries, note that briefly; you may suggest a plausible Yoruba wording and mark it as uncertain.
- Keep the answer concise: first give the suggested Yoruba phrase (one or two lines), then optional short notes on word choice or alternatives.`;

export interface SuggestPhraseOptions {
  apiKey: string;
  model?: string;
  signal?: AbortSignal;
}

export interface OpenRouterError extends Error {
  status?: number;
}

export async function suggestPhraseWithOpenRouter(
  phrase: string,
  perWord: WordEntries[],
  opts: SuggestPhraseOptions,
): Promise<string> {
  const { apiKey, model, signal } = opts;
  const body = {
    model: model ?? "openai/gpt-4o-mini",
    messages: [
      { role: "system" as const, content: SYSTEM_PROMPT },
      {
        role: "user" as const,
        content: buildUserMessage(phrase, perWord),
      },
    ],
  };

  const referer =
    typeof window !== "undefined" ? window.location.origin : "http://localhost";

  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "HTTP-Referer": referer,
      "X-Title": "Yoruba English lookup",
    },
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const errJson: unknown = await res.json();
      if (
        errJson &&
        typeof errJson === "object" &&
        "error" in errJson &&
        errJson.error &&
        typeof errJson.error === "object" &&
        "message" in errJson.error &&
        typeof (errJson.error as { message: unknown }).message === "string"
      ) {
        detail = (errJson.error as { message: string }).message;
      }
    } catch {
      /* use statusText */
    }
    const err = new Error(
      `OpenRouter request failed (${res.status}): ${detail}`,
    ) as OpenRouterError;
    err.status = res.status;
    throw err;
  }

  const data: unknown = await res.json();
  const content = extractAssistantContent(data);
  if (!content) throw new Error("OpenRouter returned an empty response.");
  return content.trim();
}

function extractAssistantContent(data: unknown): string | undefined {
  if (!data || typeof data !== "object") return undefined;
  const choices = (data as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || !choices[0]) return undefined;
  const msg = (choices[0] as { message?: { content?: unknown } }).message;
  const content = msg?.content;
  if (typeof content === "string") return content;
  return undefined;
}
