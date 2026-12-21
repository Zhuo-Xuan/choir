export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

export function processingApiUrl(): string {
  return process.env.PROCESSING_API_URL || "http://127.0.0.1:8000";
}
