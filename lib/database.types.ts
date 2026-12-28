// Generated from Supabase project radiant-soul-platform (lnxsagfqmltgdwayulan).
// Regenerate: supabase gen types typescript --linked > lib/database.types.ts
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      assignments: {
        Row: {
          bank_id: string | null
          category_id: string | null
          content_note: string | null
          credit_minutes: number
          kind: Database["public"]["Enums"]["assignment_kind"]
          max_words: number | null
          prompts: Json
          min_words: number | null
          created_at: string
          due_on: string | null
          id: string
          instructions: string
          module_id: string
          published: boolean
          sort: number
          title: string
          track: string | null
          only_for: string | null
        }
        ComputedFields: never
        Insert: {
          bank_id?: string | null
          category_id?: string | null
          content_note?: string | null
          credit_minutes?: number
          kind?: Database["public"]["Enums"]["assignment_kind"]
          max_words?: number | null
          prompts?: Json
          min_words?: number | null
          created_at?: string
          due_on?: string | null
          id?: string
          instructions?: string
          module_id: string
          published?: boolean
          sort?: number
          title: string
          track?: string | null
          only_for?: string | null
        }
        Update: {
          bank_id?: string | null
          category_id?: string | null
          content_note?: string | null
          credit_minutes?: number
          kind?: Database["public"]["Enums"]["assignment_kind"]
          max_words?: number | null
          prompts?: Json
          min_words?: number | null
          created_at?: string
          due_on?: string | null
          id?: string
          instructions?: string
          module_id?: string
          published?: boolean
          sort?: number
          title?: string
          track?: string | null
          only_for?: string | null
        }
        Relationships: [
          { foreignKeyName: "assignments_module_id_fkey"; columns: ["module_id"]; isOneToOne: false; referencedRelation: "modules"; referencedColumns: ["id"] },
        ]
      }
      access_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          email: string
          full_name: string | null
          source: string
          status: Database["public"]["Enums"]["access_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          email: string
          full_name?: string | null
          source?: string
          status?: Database["public"]["Enums"]["access_status"]
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          email?: string
          full_name?: string | null
          source?: string
          status?: Database["public"]["Enums"]["access_status"]
        }
        Relationships: [
          { foreignKeyName: "access_requests_decided_by_fkey"; columns: ["decided_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      announcements: {
        Row: {
          audience: Database["public"]["Enums"]["announcement_audience"]
          body: string
          created_at: string
          created_by: string | null
          id: string
          link_url: string | null
          published: boolean
          title: string
        }
        ComputedFields: never
        Insert: {
          audience?: Database["public"]["Enums"]["announcement_audience"]
          body: string
          created_at?: string
          created_by?: string | null
          id?: string
          link_url?: string | null
          published?: boolean
          title: string
        }
        Update: {
          audience?: Database["public"]["Enums"]["announcement_audience"]
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          link_url?: string | null
          published?: boolean
          title?: string
        }
        Relationships: [
          { foreignKeyName: "announcements_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      forum_posts: {
        Row: {
          author_id: string
          author_is_staff: boolean
          author_name: string | null
          body: string
          created_at: string
          id: string
          last_activity_at: string
          pinned: boolean
          private: boolean
          reply_count: number
          space: Database["public"]["Enums"]["forum_space"]
          title: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          author_is_staff?: boolean
          author_name?: string | null
          body: string
          created_at?: string
          id?: string
          last_activity_at?: string
          pinned?: boolean
          private?: boolean
          reply_count?: number
          space?: Database["public"]["Enums"]["forum_space"]
          title: string
        }
        Update: {
          author_id?: string
          author_is_staff?: boolean
          author_name?: string | null
          body?: string
          created_at?: string
          id?: string
          last_activity_at?: string
          pinned?: boolean
          private?: boolean
          reply_count?: number
          space?: Database["public"]["Enums"]["forum_space"]
          title?: string
        }
        Relationships: [
          { foreignKeyName: "forum_posts_author_id_fkey"; columns: ["author_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      forum_replies: {
        Row: {
          author_id: string
          author_is_staff: boolean
          author_name: string | null
          body: string
          created_at: string
          id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          author_is_staff?: boolean
          author_name?: string | null
          body: string
          created_at?: string
          id?: string
          post_id: string
        }
        Update: {
          author_id?: string
          author_is_staff?: boolean
          author_name?: string | null
          body?: string
          created_at?: string
          id?: string
          post_id?: string
        }
        Relationships: [
          { foreignKeyName: "forum_replies_post_id_fkey"; columns: ["post_id"]; isOneToOne: false; referencedRelation: "forum_posts"; referencedColumns: ["id"] },
          { foreignKeyName: "forum_replies_author_id_fkey"; columns: ["author_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      lecture_recordings: {
        Row: {
          category_id: string | null
          created_at: string
          created_by: string | null
          description: string
          id: string
          minutes: number
          module_id: string | null
          program: string
          published: boolean
          recorded_on: string | null
          sort: number
          title: string
          url: string
        }
        Insert: {
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          minutes: number
          module_id?: string | null
          program: string
          published?: boolean
          recorded_on?: string | null
          sort?: number
          title: string
          url: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          minutes?: number
          module_id?: string | null
          program?: string
          published?: boolean
          recorded_on?: string | null
          sort?: number
          title?: string
          url?: string
        }
        Relationships: []
      }
      library_practices: {
        Row: {
          class_id: string
          created_at: string
          minutes: number
          practiced_on: string
          user_id: string
        }
        Insert: {
          class_id: string
          created_at?: string
          minutes: number
          practiced_on?: string
          user_id?: string
        }
        Update: {
          class_id?: string
          created_at?: string
          minutes?: number
          practiced_on?: string
          user_id?: string
        }
        Relationships: []
      }
      live_class_series: {
        Row: { created_at: string; created_by: string | null; every: number; freq: string; id: string; monthly_by: string; until: string; weekdays: number[] }
        ComputedFields: never
        Insert: { created_at?: string; created_by?: string | null; every?: number; freq: string; id?: string; monthly_by?: string; until: string; weekdays?: number[] }
        Update: { created_at?: string; created_by?: string | null; every?: number; freq?: string; id?: string; monthly_by?: string; until?: string; weekdays?: number[] }
        Relationships: [
          { foreignKeyName: "live_class_series_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      live_classes: {
        Row: {
          access: Database["public"]["Enums"]["library_access"]
          created_at: string
          created_by: string | null
          description: string | null
          duration_minutes: number
          id: string
          published: boolean
          recording_class_id: string | null
          series_id: string | null
          starts_at: string
          title: string
          kind: string
          price_cents: number | null
          in_person: boolean
          location: string | null
        }
        ComputedFields: never
        Insert: {
          access?: Database["public"]["Enums"]["library_access"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          duration_minutes?: number
          id?: string
          published?: boolean
          recording_class_id?: string | null
          series_id?: string | null
          starts_at: string
          title: string
          kind?: string
          price_cents?: number | null
          in_person?: boolean
          location?: string | null
        }
        Update: {
          access?: Database["public"]["Enums"]["library_access"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          duration_minutes?: number
          id?: string
          published?: boolean
          recording_class_id?: string | null
          series_id?: string | null
          starts_at?: string
          title?: string
          kind?: string
          price_cents?: number | null
          in_person?: boolean
          location?: string | null
        }
        Relationships: [
          { foreignKeyName: "live_classes_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "live_classes_recording_class_id_fkey"; columns: ["recording_class_id"]; isOneToOne: false; referencedRelation: "library_classes"; referencedColumns: ["id"] },
        ]
      }
      live_class_links: {
        Row: { class_id: string; join_url: string }
        ComputedFields: never
        Insert: { class_id: string; join_url: string }
        Update: { class_id?: string; join_url?: string }
        Relationships: [
          { foreignKeyName: "live_class_links_class_id_fkey"; columns: ["class_id"]; isOneToOne: true; referencedRelation: "live_classes"; referencedColumns: ["id"] },
        ]
      }
      library_classes: {
        Row: {
          access: Database["public"]["Enums"]["library_access"]
          created_at: string
          created_by: string | null
          description: string | null
          duration_minutes: number | null
          id: string
          published: boolean
          style: string | null
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          access?: Database["public"]["Enums"]["library_access"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          duration_minutes?: number | null
          id?: string
          published?: boolean
          style?: string | null
          title: string
          url: string
        }
        Update: {
          access?: Database["public"]["Enums"]["library_access"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          duration_minutes?: number | null
          id?: string
          published?: boolean
          style?: string | null
          title?: string
          url?: string
        }
        Relationships: [
          { foreignKeyName: "library_classes_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      lesson_progress: {
        Row: {
          completed_at: string
          lesson_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          lesson_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          lesson_id?: string
          user_id?: string
        }
        Relationships: [
          { foreignKeyName: "lesson_progress_lesson_id_fkey"; columns: ["lesson_id"]; isOneToOne: false; referencedRelation: "lessons"; referencedColumns: ["id"] },
          { foreignKeyName: "lesson_progress_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      notification_settings: {
        Row: {
          user_id: string
          training: boolean
          library: boolean
          community: boolean
          email_mode: Database["public"]["Enums"]["email_mode"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          user_id: string
          training?: boolean
          library?: boolean
          community?: boolean
          email_mode?: Database["public"]["Enums"]["email_mode"]
          updated_at?: string
        }
        Update: {
          user_id?: string
          training?: boolean
          library?: boolean
          community?: boolean
          email_mode?: Database["public"]["Enums"]["email_mode"]
          updated_at?: string
        }
        Relationships: []
      }
      reading_opens: {
        Row: {
          opened_on: string
          reading_id: string
          user_id: string
        }
        Insert: {
          opened_on?: string
          reading_id: string
          user_id?: string
        }
        Update: {
          opened_on?: string
          reading_id?: string
          user_id?: string
        }
        Relationships: []
      }
      seen_marks: {
        Row: { user_id: string; area: string; seen_at: string }
        ComputedFields: never
        Insert: { user_id: string; area: string; seen_at?: string }
        Update: { user_id?: string; area?: string; seen_at?: string }
        Relationships: []
      }
      lesson_quiz_keys: {
        Row: { correct_index: number; explanation: string | null; question_id: string }
        ComputedFields: never
        Insert: { correct_index: number; explanation?: string | null; question_id: string }
        Update: { correct_index?: number; explanation?: string | null; question_id?: string }
        Relationships: [
          { foreignKeyName: "lesson_quiz_keys_question_id_fkey"; columns: ["question_id"]; isOneToOne: true; referencedRelation: "lesson_quiz_questions"; referencedColumns: ["id"] },
        ]
      }
      lesson_quiz_questions: {
        Row: { id: string; lesson_id: string; options: string[]; prompt: string; sort: number }
        ComputedFields: never
        Insert: { id?: string; lesson_id: string; options: string[]; prompt: string; sort?: number }
        Update: { id?: string; lesson_id?: string; options?: string[]; prompt?: string; sort?: number }
        Relationships: [
          { foreignKeyName: "lesson_quiz_questions_lesson_id_fkey"; columns: ["lesson_id"]; isOneToOne: false; referencedRelation: "lessons"; referencedColumns: ["id"] },
        ]
      }
      quiz_attempts: {
        Row: { created_at: string; id: string; lesson_id: string; passed: boolean; score: number; total: number; user_id: string }
        ComputedFields: never
        Insert: { created_at?: string; id?: string; lesson_id: string; passed: boolean; score: number; total: number; user_id: string }
        Update: { created_at?: string; id?: string; lesson_id?: string; passed?: boolean; score?: number; total?: number; user_id?: string }
        Relationships: [
          { foreignKeyName: "quiz_attempts_lesson_id_fkey"; columns: ["lesson_id"]; isOneToOne: false; referencedRelation: "lessons"; referencedColumns: ["id"] },
        ]
      }
      lessons: {
        Row: {
          bank_id: string | null
          body: string | null
          content_note: string | null
          created_at: string
          created_by: string | null
          id: string
          kind: Database["public"]["Enums"]["lesson_kind"]
          module_id: string
          published: boolean
          sort: number
          summary: string | null
          title: string
          track: string | null
          only_for: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          bank_id?: string | null
          body?: string | null
          content_note?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind: Database["public"]["Enums"]["lesson_kind"]
          module_id: string
          published?: boolean
          sort?: number
          summary?: string | null
          title: string
          track?: string | null
          only_for?: string | null
          url?: string | null
        }
        Update: {
          bank_id?: string | null
          body?: string | null
          content_note?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["lesson_kind"]
          module_id?: string
          published?: boolean
          sort?: number
          summary?: string | null
          title?: string
          track?: string | null
          only_for?: string | null
          url?: string | null
        }
        Relationships: [
          { foreignKeyName: "lessons_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "lessons_module_id_fkey"; columns: ["module_id"]; isOneToOne: false; referencedRelation: "modules"; referencedColumns: ["id"] },
        ]
      }
      modules: {
        Row: {
          id: string
          number: number
          description: string | null
          opens_on: string | null
          program: string
          title: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          number: number
          description?: string | null
          opens_on?: string | null
          program: string
          title: string
        }
        Update: {
          id?: string
          number?: number
          description?: string | null
          opens_on?: string | null
          program?: string
          title?: string
        }
        Relationships: []
      }
      submissions: {
        Row: {
          answer_feedback: Json | null
          answers: Json | null
          assignment_id: string
          body: string
          created_at: string
          feedback: string | null
          id: string
          request_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["submission_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer_feedback?: Json | null
          answers?: Json | null
          assignment_id: string
          body: string
          created_at?: string
          feedback?: string | null
          id?: string
          request_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["submission_status"]
          user_id: string
        }
        Update: {
          answer_feedback?: Json | null
          answers?: Json | null
          assignment_id?: string
          body?: string
          created_at?: string
          feedback?: string | null
          id?: string
          request_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["submission_status"]
          user_id?: string
        }
        Relationships: [
          { foreignKeyName: "submissions_assignment_id_fkey"; columns: ["assignment_id"]; isOneToOne: false; referencedRelation: "assignments"; referencedColumns: ["id"] },
          { foreignKeyName: "submissions_reviewed_by_fkey"; columns: ["reviewed_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "submissions_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      attendance: {
        Row: {
          block_id: string
          id: string
          user_id: string
          marked_by: string | null
          marked_at: string
        }
        ComputedFields: never
        Insert: {
          block_id: string
          id?: string
          user_id: string
        }
        Update: {
          block_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_block_id_fkey"
            columns: ["block_id"]
            isOneToOne: false
            referencedRelation: "session_blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      block_categories: {
        Row: {
          block_id: string
          category_id: string
          id: string
          program: string
        }
        ComputedFields: never
        Insert: {
          block_id: string
          category_id: string
          id?: string
          program: string
        }
        Update: {
          block_id?: string
          category_id?: string
          id?: string
          program?: string
        }
        Relationships: [
          {
            foreignKeyName: "block_categories_block_id_fkey"
            columns: ["block_id"]
            isOneToOne: false
            referencedRelation: "session_blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "block_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "ya_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      student_module_dates: {
        Row: { user_id: string; module_id: string; opens_on: string | null }
        ComputedFields: never
        Insert: { user_id: string; module_id: string; opens_on?: string | null }
        Update: { user_id?: string; module_id?: string; opens_on?: string | null }
        Relationships: []
      }
      track_choices: {
        Row: { user_id: string; module_id: string; track: string }
        ComputedFields: never
        Insert: { user_id: string; module_id: string; track: string }
        Update: { user_id?: string; module_id?: string; track?: string }
        Relationships: []
      }
      access_roles: {
        Row: { key: string; name: string; built_in: boolean; sort: number; created_at: string }
        ComputedFields: never
        Insert: { key?: string; name: string; built_in?: boolean; sort?: number; created_at?: string }
        Update: { key?: string; name?: string; built_in?: boolean; sort?: number; created_at?: string }
        Relationships: []
      }
      class_attendance: {
        Row: { class_id: string; user_id: string; created_at: string }
        ComputedFields: never
        Insert: { class_id: string; user_id: string; created_at?: string }
        Update: { class_id?: string; user_id?: string; created_at?: string }
        Relationships: []
      }
      assist_scenarios: {
        Row: {
          id: string
          pose: string
          title: string
          situation: string
          should_touch: boolean
          regions: string[]
          directions: Json
          key_cue: string | null
          alternative: string | null
          why: string | null
          contraindications: string | null
          status: string
          drafted_by_ai: boolean
          created_by: string | null
          approved_by: string | null
          approved_at: string | null
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          pose: string
          title: string
          situation: string
          should_touch?: boolean
          regions?: string[]
          directions?: Json
          key_cue?: string | null
          alternative?: string | null
          why?: string | null
          contraindications?: string | null
          status?: string
          drafted_by_ai?: boolean
          created_by?: string | null
          approved_by?: string | null
          approved_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          pose?: string
          title?: string
          situation?: string
          should_touch?: boolean
          regions?: string[]
          directions?: Json
          key_cue?: string | null
          alternative?: string | null
          why?: string | null
          contraindications?: string | null
          status?: string
          approved_by?: string | null
          approved_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      content_bank: {
        Row: {
          id: string
          item_type: string
          title: string
          lesson_kind: Database["public"]["Enums"]["lesson_kind"] | null
          assignment_kind: Database["public"]["Enums"]["assignment_kind"] | null
          url: string | null
          body: string | null
          summary: string | null
          instructions: string
          min_words: number | null
          max_words: number | null
          prompts: Json
          credit_minutes: number
          content_note: string | null
          quiz: Json
          created_by: string | null
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          item_type: string
          title: string
          lesson_kind?: Database["public"]["Enums"]["lesson_kind"] | null
          assignment_kind?: Database["public"]["Enums"]["assignment_kind"] | null
          url?: string | null
          body?: string | null
          summary?: string | null
          instructions?: string
          min_words?: number | null
          max_words?: number | null
          prompts?: Json
          credit_minutes?: number
          content_note?: string | null
          quiz?: Json
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          title?: string
          lesson_kind?: Database["public"]["Enums"]["lesson_kind"] | null
          assignment_kind?: Database["public"]["Enums"]["assignment_kind"] | null
          url?: string | null
          body?: string | null
          summary?: string | null
          instructions?: string
          min_words?: number | null
          max_words?: number | null
          prompts?: Json
          credit_minutes?: number
          content_note?: string | null
          quiz?: Json
          updated_at?: string
        }
        Relationships: []
      }
      readings: {
        Row: {
          id: string
          title: string
          author: string | null
          url: string | null
          kind: string
          programs: string[]
          module_id: string | null
          note: string | null
          sort: number
          published: boolean
          created_by: string | null
          created_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          title: string
          author?: string | null
          url?: string | null
          kind?: string
          programs?: string[]
          module_id?: string | null
          note?: string | null
          sort?: number
          published?: boolean
          created_by?: string | null
          created_at?: string
        }
        Update: {
          title?: string
          author?: string | null
          url?: string | null
          kind?: string
          programs?: string[]
          module_id?: string | null
          note?: string | null
          sort?: number
          published?: boolean
        }
        Relationships: []
      }
      library_favorites: {
        Row: { user_id: string; class_id: string; created_at: string }
        ComputedFields: never
        Insert: { user_id: string; class_id: string; created_at?: string }
        Update: { user_id?: string; class_id?: string; created_at?: string }
        Relationships: []
      }
      trainings: {
        Row: {
          archived_at: string | null
          ce_hours: number | null
          code: string
          created_at: string
          created_by: string | null
          description: string
          hours: number | null
          kind: string
          member_percent: number | null
          name: string
          open_for_signup: boolean
          pacing: string
          price_cents: number | null
          short_name: string
          sort: number
        }
        Insert: {
          archived_at?: string | null
          ce_hours?: number | null
          code: string
          created_at?: string
          created_by?: string | null
          description?: string
          hours?: number | null
          kind?: string
          member_percent?: number | null
          name: string
          open_for_signup?: boolean
          pacing?: string
          price_cents?: number | null
          short_name: string
          sort?: number
        }
        Update: {
          archived_at?: string | null
          ce_hours?: number | null
          code?: string
          created_at?: string
          created_by?: string | null
          description?: string
          hours?: number | null
          kind?: string
          member_percent?: number | null
          name?: string
          open_for_signup?: boolean
          pacing?: string
          price_cents?: number | null
          short_name?: string
          sort?: number
        }
        Relationships: []
      }
      training_enrolments: {
        Row: {
          cohort_id: string | null
          created_at: string
          graduated_on: string | null
          started_on: string
          status: string
          training_code: string
          user_id: string
        }
        Insert: {
          cohort_id?: string | null
          created_at?: string
          graduated_on?: string | null
          started_on?: string
          status?: string
          training_code: string
          user_id: string
        }
        Update: {
          cohort_id?: string | null
          created_at?: string
          graduated_on?: string | null
          started_on?: string
          status?: string
          training_code?: string
          user_id?: string
        }
        Relationships: []
      }
      training_breaks: {
        Row: {
          created_at: string
          created_by: string | null
          ends_on: string
          id: string
          label: string | null
          program: string | null
          starts_on: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          ends_on: string
          id?: string
          label?: string | null
          program?: string | null
          starts_on: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          ends_on?: string
          id?: string
          label?: string | null
          program?: string | null
          starts_on?: string
        }
        Relationships: []
      }
      ytt_interest: {
        Row: { user_id: string; program: string; created_at: string; contacted_at: string | null }
        ComputedFields: never
        Insert: { user_id: string; program?: string; created_at?: string; contacted_at?: string | null }
        Update: { program?: string; contacted_at?: string | null }
        Relationships: []
      }
      message_threads: {
        Row: {
          id: string
          staff_id: string
          student_id: string
          subject: string
          created_by: string
          group_send_id: string | null
          created_at: string
          last_message_at: string
          last_sender_id: string | null
          staff_read_at: string | null
          student_read_at: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          staff_id: string
          student_id: string
          subject: string
          created_by: string
          group_send_id?: string | null
          created_at?: string
          last_message_at?: string
          last_sender_id?: string | null
          staff_read_at?: string | null
          student_read_at?: string | null
        }
        Update: {
          id?: string
          staff_id?: string
          student_id?: string
          subject?: string
          created_by?: string
          group_send_id?: string | null
          created_at?: string
          last_message_at?: string
          last_sender_id?: string | null
          staff_read_at?: string | null
          student_read_at?: string | null
        }
        Relationships: []
      }
      messages: {
        Row: { id: string; thread_id: string; sender_id: string; body: string; created_at: string }
        ComputedFields: never
        Insert: { id?: string; thread_id: string; sender_id: string; body: string; created_at?: string }
        Update: { id?: string; thread_id?: string; sender_id?: string; body?: string; created_at?: string }
        Relationships: []
      }
      free_class_claims: {
        Row: { user_id: string; class_id: string; month: string; created_at: string }
        ComputedFields: never
        Insert: { user_id: string; class_id: string; month: string; created_at?: string }
        Update: { user_id?: string; class_id?: string; month?: string; created_at?: string }
        Relationships: []
      }
      class_reservations: {
        Row: { class_id: string; user_id: string; created_at: string }
        ComputedFields: never
        Insert: { class_id: string; user_id: string; created_at?: string }
        Update: { class_id?: string; user_id?: string; created_at?: string }
        Relationships: []
      }
      notifications: {
        Row: {
          id: string
          user_id: string
          kind: string
          title: string
          body: string | null
          href: string
          dedupe_key: string
          read_at: string | null
          dismissed_at: string | null
          created_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          user_id: string
          kind: string
          title: string
          body?: string | null
          href?: string
          dedupe_key: string
          read_at?: string | null
          dismissed_at?: string | null
          created_at?: string
        }
        Update: {
          read_at?: string | null
          dismissed_at?: string | null
        }
        Relationships: []
      }
      coach_challenges: {
        Row: {
          id: string
          title: string
          prompt: string
          mode: string
          style: string
          class_level: string
          pose: string | null
          theme: string | null
          program: string | null
          cohort_id: string | null
          due_on: string | null
          published: boolean
          created_by: string | null
          created_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          title: string
          prompt: string
          mode: string
          style: string
          class_level?: string
          pose?: string | null
          theme?: string | null
          program?: string | null
          cohort_id?: string | null
          due_on?: string | null
          published?: boolean
          created_by?: string | null
          created_at?: string
        }
        Update: {
          title?: string
          prompt?: string
          published?: boolean
          due_on?: string | null
        }
        Relationships: []
      }
      sanskrit_progress: {
        Row: { user_id: string; term: string; box: number; due_on: string; reviews: number; updated_at: string }
        ComputedFields: never
        Insert: { user_id: string; term: string; box?: number; due_on: string; reviews?: number; updated_at?: string }
        Update: { box?: number; due_on?: string; reviews?: number; updated_at?: string }
        Relationships: []
      }
      coach_sessions: {
        Row: {
          assist_scenario_id: string | null
          id: string
          user_id: string
          mode: string
          style: string
          class_level: string
          depth: string
          pose: string | null
          input: string
          status: string
          result: Json | null
          score: number | null
          minutes: number | null
          practice_log_id: string | null
          teacher_note: string | null
          teacher_note_by: string | null
          teacher_note_at: string | null
          created_at: string
          theme: string | null
          seconds: number | null
          challenge_id: string | null
        }
        ComputedFields: never
        Insert: {
          assist_scenario_id?: string | null
          id?: string
          user_id: string
          mode: string
          style: string
          class_level: string
          depth: string
          pose?: string | null
          input: string
          status?: string
          result?: Json | null
          score?: number | null
          minutes?: number | null
          practice_log_id?: string | null
          teacher_note?: string | null
          teacher_note_by?: string | null
          teacher_note_at?: string | null
          created_at?: string
          theme?: string | null
          seconds?: number | null
          challenge_id?: string | null
        }
        Update: {
          assist_scenario_id?: string | null
          status?: string
          result?: Json | null
          score?: number | null
          minutes?: number | null
          practice_log_id?: string | null
          teacher_note?: string | null
          teacher_note_by?: string | null
          teacher_note_at?: string | null
          theme?: string | null
          seconds?: number | null
          challenge_id?: string | null
        }
        Relationships: []
      }
      section_access: {
        Row: { role_key: string; section: string }
        ComputedFields: never
        Insert: { role_key: string; section: string }
        Update: { role_key?: string; section?: string }
        Relationships: []
      }
      payment_settings: {
        Row: {
          id: boolean
          membership_monthly_cents: number
          teacher_monthly_cents: number | null
          video_cents: number
          video_rental_cents: number
          free_classes_per_month: number | null
          coach_monthly_cents: number | null
          coach_yearly_cents: number | null
          member_ytt_percent: number | null
          membership_yearly_cents: number | null
          class_cents: number
          workshop_cents: number
          ytt200_full_cents: number | null
          ytt200_deposit_cents: number | null
          ytt200_plan_months: number | null
          ytt300_full_cents: number | null
          ytt300_deposit_cents: number | null
          ytt300_plan_months: number | null
          stripe_mode: string | null
          stripe_webhook_id: string | null
          stripe_portal_config: string | null
          updated_at: string
          ytt200_pif_off_cents: number | null
          ytt300_pif_off_cents: number | null
          ytt200_early_on: boolean
          ytt200_early_off_cents: number | null
          ytt200_early_until: string | null
          ytt300_early_on: boolean
          ytt300_early_off_cents: number | null
          ytt300_early_until: string | null
          special_on: boolean
          special_name: string | null
          special_percent: number | null
          special_until: string | null
          special_tuition: boolean
          special_classes: boolean
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          membership_monthly_cents?: number
          teacher_monthly_cents?: number | null
          video_cents?: number
          video_rental_cents?: number
          free_classes_per_month?: number | null
          coach_monthly_cents?: number | null
          coach_yearly_cents?: number | null
          member_ytt_percent?: number | null
          membership_yearly_cents?: number | null
          class_cents?: number
          workshop_cents?: number
          ytt200_full_cents?: number | null
          ytt200_deposit_cents?: number | null
          ytt200_plan_months?: number | null
          ytt300_full_cents?: number | null
          ytt300_deposit_cents?: number | null
          ytt300_plan_months?: number | null
          stripe_mode?: string | null
          stripe_webhook_id?: string | null
          stripe_portal_config?: string | null
          updated_at?: string
          ytt200_pif_off_cents?: number | null
          ytt300_pif_off_cents?: number | null
          ytt200_early_on?: boolean
          ytt200_early_off_cents?: number | null
          ytt200_early_until?: string | null
          ytt300_early_on?: boolean
          ytt300_early_off_cents?: number | null
          ytt300_early_until?: string | null
          special_on?: boolean
          special_name?: string | null
          special_percent?: number | null
          special_until?: string | null
          special_tuition?: boolean
          special_classes?: boolean
        }
        Update: {
          id?: boolean
          membership_monthly_cents?: number
          teacher_monthly_cents?: number | null
          video_cents?: number
          video_rental_cents?: number
          free_classes_per_month?: number | null
          coach_monthly_cents?: number | null
          coach_yearly_cents?: number | null
          member_ytt_percent?: number | null
          membership_yearly_cents?: number | null
          class_cents?: number
          workshop_cents?: number
          ytt200_full_cents?: number | null
          ytt200_deposit_cents?: number | null
          ytt200_plan_months?: number | null
          ytt300_full_cents?: number | null
          ytt300_deposit_cents?: number | null
          ytt300_plan_months?: number | null
          stripe_mode?: string | null
          stripe_webhook_id?: string | null
          stripe_portal_config?: string | null
          updated_at?: string
          ytt200_pif_off_cents?: number | null
          ytt300_pif_off_cents?: number | null
          ytt200_early_on?: boolean
          ytt200_early_off_cents?: number | null
          ytt200_early_until?: string | null
          ytt300_early_on?: boolean
          ytt300_early_off_cents?: number | null
          ytt300_early_until?: string | null
          special_on?: boolean
          special_name?: string | null
          special_percent?: number | null
          special_until?: string | null
          special_tuition?: boolean
          special_classes?: boolean
        }
        Relationships: []
      }
      memberships: {
        Row: {
          user_id: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          status: string | null
          current_period_end: string | null
          updated_at: string
          plan: string
          started_at: string | null
        }
        ComputedFields: never
        Insert: {
          user_id: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          status?: string | null
          current_period_end?: string | null
          updated_at?: string
          plan?: string
          started_at?: string | null
        }
        Update: {
          user_id?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          status?: string | null
          current_period_end?: string | null
          updated_at?: string
          plan?: string
          started_at?: string | null
        }
        Relationships: []
      }
      purchases: {
        Row: {
          id: string
          user_id: string | null
          kind: string
          item_id: string | null
          attendance: string | null
          amount_cents: number
          list_cents: number | null
          stripe_session_id: string | null
          created_at: string
          expires_at: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          user_id?: string | null
          kind: string
          item_id?: string | null
          attendance?: string | null
          amount_cents: number
          list_cents?: number | null
          stripe_session_id?: string | null
          created_at?: string
          expires_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string | null
          kind?: string
          item_id?: string | null
          attendance?: string | null
          amount_cents?: number
          list_cents?: number | null
          stripe_session_id?: string | null
          created_at?: string
          expires_at?: string | null
        }
        Relationships: []
      }
      enrolments: {
        Row: {
          id: string
          user_id: string
          program: string
          cohort_id: string | null
          plan: string
          note: string | null
          status: string
          paid_cents: number
          created_at: string
          decided_at: string | null
          decided_by: string | null
          total_cents: number | null
          discount_note: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          user_id: string
          program: string
          cohort_id?: string | null
          plan: string
          note?: string | null
          status?: string
          paid_cents?: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          total_cents?: number | null
          discount_note?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          program?: string
          cohort_id?: string | null
          plan?: string
          note?: string | null
          status?: string
          paid_cents?: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          total_cents?: number | null
          discount_note?: string | null
        }
        Relationships: []
      }
      cohort_module_dates: {
        Row: { cohort_id: string; module_id: string; opens_on: string }
        ComputedFields: never
        Insert: { cohort_id: string; module_id: string; opens_on: string }
        Update: { cohort_id?: string; module_id?: string; opens_on?: string }
        Relationships: []
      }
      cohorts: {
        Row: {
          ends_on: string | null
          id: string
          name: string
          program: string
          starts_on: string | null
        }
        ComputedFields: never
        Insert: {
          ends_on?: string | null
          id?: string
          name: string
          program: string
          starts_on?: string | null
        }
        Update: {
          ends_on?: string | null
          id?: string
          name?: string
          program?: string
          starts_on?: string | null
        }
        Relationships: []
      }
      practice_logs: {
        Row: {
          category_id: string | null
          contact: boolean
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["log_kind"]
          logged_on: string
          minutes: number
          note: string | null
          program: string
          recording_id: string | null
          request_id: string
          reviewed_by: string | null
          status: Database["public"]["Enums"]["log_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          contact?: boolean
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["log_kind"]
          logged_on: string
          minutes: number
          note?: string | null
          recording_id?: string | null
          program: string
          request_id: string
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["log_status"]
          user_id: string
        }
        Update: {
          category_id?: string | null
          contact?: boolean
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["log_kind"]
          logged_on?: string
          minutes?: number
          note?: string | null
          recording_id?: string | null
          program?: string
          request_id?: string
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["log_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_logs_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "ya_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_logs_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          cohort_id: string | null
          created_at: string | null
          disabled_at: string | null
          email: string | null
          full_name: string | null
          phone: string | null
          email_verified_at: string | null
          guide_done: string[]
          guide_hidden: boolean
          id: string
          is_demo: boolean
          practice_goal: number | null
          study_goal: number | null
          level: Database["public"]["Enums"]["account_level"]
          membership_comp: boolean
          menu_tabs: string[] | null
          modules_paused: boolean
          program: string | null
          role: Database["public"]["Enums"]["user_role"]
          teach_menu_tabs: string[] | null
          welcome_seen_at: string | null
          whats_new_seen: string | null
          custom_role: string | null
        }
        ComputedFields: never
        Insert: {
          cohort_id?: string | null
          created_at?: string | null
          disabled_at?: string | null
          email?: string | null
          full_name?: string | null
          phone?: string | null
          email_verified_at?: string | null
          guide_done?: string[]
          guide_hidden?: boolean
          id: string
          is_demo?: boolean
          practice_goal?: number | null
          study_goal?: number | null
          level?: Database["public"]["Enums"]["account_level"]
          membership_comp?: boolean
          menu_tabs?: string[] | null
          modules_paused?: boolean
          program?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          teach_menu_tabs?: string[] | null
          welcome_seen_at?: string | null
          whats_new_seen?: string | null
          custom_role?: string | null
        }
        Update: {
          cohort_id?: string | null
          created_at?: string | null
          disabled_at?: string | null
          email?: string | null
          full_name?: string | null
          phone?: string | null
          email_verified_at?: string | null
          guide_done?: string[]
          guide_hidden?: boolean
          id?: string
          is_demo?: boolean
          practice_goal?: number | null
          study_goal?: number | null
          level?: Database["public"]["Enums"]["account_level"]
          membership_comp?: boolean
          menu_tabs?: string[] | null
          modules_paused?: boolean
          program?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          teach_menu_tabs?: string[] | null
          welcome_seen_at?: string | null
          whats_new_seen?: string | null
          custom_role?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      session_blocks: {
        Row: {
          block_type: Database["public"]["Enums"]["block_type"]
          held_on: string
          id: string
          minutes: number
          title: string
          cohort_id: string | null
          guests: number
          note: string | null
          created_by: string | null
          created_at: string
        }
        ComputedFields: never
        Insert: {
          block_type: Database["public"]["Enums"]["block_type"]
          held_on: string
          id?: string
          minutes: number
          title: string
          cohort_id?: string | null
          guests?: number
          note?: string | null
          created_by?: string | null
          created_at?: string
        }
        Update: {
          block_type?: Database["public"]["Enums"]["block_type"]
          held_on?: string
          id?: string
          minutes?: number
          title?: string
          cohort_id?: string | null
          guests?: number
          note?: string | null
          created_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      view_as_sessions: {
        Row: {
          ended_at: string | null
          id: string
          read_only: boolean
          staff_id: string
          started_at: string
          target_id: string
          target_session_id: string
        }
        Insert: {
          ended_at?: string | null
          id?: string
          read_only?: boolean
          staff_id: string
          started_at?: string
          target_id: string
          target_session_id: string
        }
        Update: {
          ended_at?: string | null
          id?: string
          read_only?: boolean
          staff_id?: string
          started_at?: string
          target_id?: string
          target_session_id?: string
        }
        Relationships: []
      }
      ya_categories: {
        Row: {
          id: string
          min_minutes: number
          name: string
          program: string
          sort: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          min_minutes: number
          name: string
          program: string
          sort: number
        }
        Update: {
          id?: string
          min_minutes?: number
          name?: string
          program?: string
          sort?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      assignment_credits: {
        Args: { p_user: string }
        Returns: { category_id: string; minutes: number; program: string }[]
      }
      can_access_program: { Args: { p: string }; Returns: boolean }
      has_membership: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      sign_in_gate: { Args: { p_email: string; p_name?: string }; Returns: string }
      submit_quiz: { Args: { p_lesson: string; p_answers: number[] }; Returns: Json }
      mark_seen: { Args: { p_area: string }; Returns: undefined }
      has_purchased: { Args: { p_item: string }; Returns: boolean }
      library_catalog: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          title: string
          description: string | null
          duration_minutes: number | null
          style: string | null
          access: Database["public"]["Enums"]["library_access"]
          created_at: string
          unlocked: boolean
          watch_until: string | null
        }[]
      }
      stripe_sync_membership: {
        Args: { p_secret: string; p_user: string; p_customer: string; p_subscription: string; p_status: string; p_period_end: string | null; p_plan?: string }
        Returns: undefined
      }
      stripe_sync_customer: { Args: { p_secret: string; p_user: string; p_customer: string }; Returns: undefined }
      stripe_sync_purchase: {
        Args: {
          p_secret: string
          p_session: string
          p_user: string
          p_kind: string
          p_item: string | null
          p_attendance: string | null
          p_amount: number
          p_list: number | null
        }
        Returns: undefined
      }
      payment_totals: { Args: Record<PropertyKey, never>; Returns: { scholarship_cents: number; extra_cents: number; purchase_count: number }[] }
      set_account_active: { Args: { p_user: string; p_active: boolean }; Returns: undefined }
      admin_set_password: { Args: { p_user: string; p_password: string }; Returns: undefined }
      is_active: { Args: Record<PropertyKey, never>; Returns: boolean }
      module_dates_for: { Args: { p_user: string }; Returns: { module_id: string; opens_on: string | null }[] }
      module_is_open: { Args: { p_module: string }; Returns: boolean }
      my_badges: { Args: Record<PropertyKey, never>; Returns: Json }
      my_sections: { Args: Record<PropertyKey, never>; Returns: string[] }
      log_recording_watched: { Args: { p_recording: string }; Returns: string }
      my_streaks: { Args: Record<PropertyKey, never>; Returns: Json }
      study_overview: {
        Args: Record<PropertyKey, never>
        Returns: { user_id: string; full_name: string | null; program: string | null; weeks: number; last_day: string | null; this_week: number; on_break: boolean }[]
      }
      view_only: { Args: Record<PropertyKey, never>; Returns: boolean }
      sync_my_notifications: { Args: Record<PropertyKey, never>; Returns: number }
      mark_email_verified: { Args: Record<PropertyKey, never>; Returns: boolean }
      my_practice: { Args: Record<PropertyKey, never>; Returns: { classes: number; weeks: string[] } }
      my_free_classes: { Args: Record<PropertyKey, never>; Returns: Json }
      cue_coach_prices: { Args: Record<PropertyKey, never>; Returns: { monthly_cents: number | null; yearly_cents: number | null }[] }
      start_message: { Args: { p_to: string[]; p_subject: string; p_body: string }; Returns: string[] }
      reply_message: { Args: { p_thread: string; p_body: string }; Returns: string }
      mark_thread_read: { Args: { p_thread: string }; Returns: undefined }
      my_unread_messages: { Args: Record<PropertyKey, never>; Returns: number }
      my_threads: {
        Args: { p_all?: boolean }
        Returns: {
          id: string
          subject: string
          other_name: string
          staff_name: string
          student_name: string
          mine: boolean
          last_message_at: string
          unread: boolean
          preview: string | null
        }[]
      }
      thread_messages: { Args: { p_thread: string }; Returns: Json }
      message_staff: { Args: Record<PropertyKey, never>; Returns: { id: string; name: string; role: Database["public"]["Enums"]["user_role"] }[] }
      free_class_status: { Args: { p_class: string }; Returns: string }
      claim_free_class: { Args: { p_class: string }; Returns: string }
      release_free_class: { Args: { p_class: string }; Returns: undefined }
      my_reading_programs: { Args: Record<PropertyKey, never>; Returns: string[] }
      sync_bank_quiz: { Args: { p_bank: string }; Returns: undefined }
      can_practice_assists: { Args: Record<PropertyKey, never>; Returns: boolean }
      assist_practice_list: { Args: Record<PropertyKey, never>; Returns: { id: string; pose: string; title: string; situation: string }[] }
      assist_key: { Args: { p_session: string }; Returns: Json }
      is_school_member: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_trainee: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      school_today: { Args: Record<PropertyKey, never>; Returns: string }
    }
    Enums: {
      access_status: "pending" | "approved" | "declined"
      account_level: "free" | "member" | "trainee" | "alumni"
      announcement_audience: "everyone" | "members" | "trainees"
      assignment_kind: "essay" | "reading" | "guided"
      block_type: "together" | "breakout" | "asana_lab"
      email_mode: "instant" | "daily" | "off"
      forum_space: "school" | "everyone"
      lesson_kind: "youtube" | "canva" | "reading" | "link"
      library_access: "free" | "members"
      log_kind: "class" | "meditation" | "self_practice" | "teaching" | "recording"
      log_status: "pending" | "approved" | "rejected"
      submission_status: "submitted" | "passed" | "needs_revision"
      user_role: "member" | "student" | "teacher" | "admin"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type PublicSchema = Database["public"]

export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"]
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"]
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"]
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T]

export const Constants = {
  public: {
    Enums: {
      access_status: ["pending", "approved", "declined"],
      account_level: ["free", "member", "trainee", "alumni"],
      announcement_audience: ["everyone", "members", "trainees"],
      assignment_kind: ["essay", "reading", "guided"],
      block_type: ["together", "breakout", "asana_lab"],
      email_mode: ["instant", "daily", "off"],
      forum_space: ["school", "everyone"],
      lesson_kind: ["youtube", "canva", "reading", "link"],
      library_access: ["free", "members"],
      log_kind: ["class", "meditation", "self_practice", "teaching", "recording"],
      log_status: ["pending", "approved", "rejected"],
      submission_status: ["submitted", "passed", "needs_revision"],
      user_role: ["member", "student", "teacher", "admin"],
    },
  },
} as const
