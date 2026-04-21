/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AI_API_KEY?: string;
  readonly VITE_AI_MODEL?: string;
  /** Supported for older .env files; prefer VITE_AI_API_KEY. */
  readonly VITE_OPENROUTER_API_KEY?: string;
  /** Supported for older .env files; prefer VITE_AI_MODEL. */
  readonly VITE_OPENROUTER_MODEL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
