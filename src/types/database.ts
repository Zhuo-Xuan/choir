/**
 * Hand-written Supabase table shapes. Generate a fresh copy later with
 * `npx supabase gen types` if you change the SQL migrations.
 */

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          created_at: string;
        };
        Insert: {
          id: string;
          username: string;
          created_at?: string;
        };
        Update: {
          username?: string;
        };
      };
      choir_categories: {
        Row: {
          id: string;
          slug: string;
          name: string;
          description: string;
          display_order: number;
          created_at: string;
        };
      };
      songs: {
        Row: {
          id: string;
          title: string;
          composer: string;
          arranger: string | null;
          description: string | null;
          category_id: string;
          cover_image_url: string | null;
          is_published: boolean;
          owner_id: string | null;
          published_from_score_id: string | null;
          created_at: string;
          updated_at: string;
        };
      };
      vocal_parts: {
        Row: {
          id: string;
          song_id: string;
          part_name: string;
          musicxml_path: string | null;
          midi_path: string | null;
          sheet_music_path: string | null;
          display_order: number;
          created_at: string;
        };
      };
      user_scores: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          composer: string;
          arranger: string | null;
          category_id: string | null;
          original_pdf_path: string;
          musicxml_path: string | null;
          processing_status: string;
          processing_error: string | null;
          is_published: boolean;
          created_at: string;
          updated_at: string;
        };
      };
      extracted_parts: {
        Row: {
          id: string;
          score_id: string;
          part_name: string;
          musicxml_path: string | null;
          midi_path: string | null;
          pdf_path: string | null;
          created_at: string;
        };
      };
      practice_sessions: {
        Row: {
          id: string;
          user_id: string;
          song_id: string | null;
          user_score_id: string | null;
          vocal_part_id: string | null;
          song_title: string | null;
          part_name: string | null;
          practice_duration: number;
          playback_speed: number;
          evaluation_enabled: boolean;
          created_at: string;
        };
      };
    };
  };
};
