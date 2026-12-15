/// <reference types="vite/client" />

// Typed access to our env variables (import.meta.env.VITE_…).
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  /** Google Analytics 4 measurement id (G-…). Optional: without it nothing is measured. */
  readonly VITE_GA_MEASUREMENT_ID?: string
  readonly VITE_SITE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
