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
      attendance: {
        Row: {
          block_id: string
          id: string
          user_id: string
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
          program: Database["public"]["Enums"]["program_code"]
        }
        ComputedFields: never
        Insert: {
          block_id: string
          category_id: string
          id?: string
          program: Database["public"]["Enums"]["program_code"]
        }
        Update: {
          block_id?: string
          category_id?: string
          id?: string
          program?: Database["public"]["Enums"]["program_code"]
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
      cohorts: {
        Row: {
          ends_on: string | null
          id: string
          name: string
          program: Database["public"]["Enums"]["program_code"]
          starts_on: string | null
        }
        ComputedFields: never
        Insert: {
          ends_on?: string | null
          id?: string
          name: string
          program: Database["public"]["Enums"]["program_code"]
          starts_on?: string | null
        }
        Update: {
          ends_on?: string | null
          id?: string
          name?: string
          program?: Database["public"]["Enums"]["program_code"]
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
          program: Database["public"]["Enums"]["program_code"]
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
          program: Database["public"]["Enums"]["program_code"]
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
          program?: Database["public"]["Enums"]["program_code"]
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
          email: string | null
          full_name: string | null
          id: string
          level: Database["public"]["Enums"]["account_level"]
          modules_paused: boolean
          program: Database["public"]["Enums"]["program_code"] | null
          role: Database["public"]["Enums"]["user_role"]
        }
        ComputedFields: never
        Insert: {
          cohort_id?: string | null
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          level?: Database["public"]["Enums"]["account_level"]
          modules_paused?: boolean
          program?: Database["public"]["Enums"]["program_code"] | null
          role?: Database["public"]["Enums"]["user_role"]
        }
        Update: {
          cohort_id?: string | null
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          level?: Database["public"]["Enums"]["account_level"]
          modules_paused?: boolean
          program?: Database["public"]["Enums"]["program_code"] | null
          role?: Database["public"]["Enums"]["user_role"]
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
        }
        ComputedFields: never
        Insert: {
          block_type: Database["public"]["Enums"]["block_type"]
          held_on: string
          id?: string
          minutes: number
          title: string
        }
        Update: {
          block_type?: Database["public"]["Enums"]["block_type"]
          held_on?: string
          id?: string
          minutes?: number
          title?: string
        }
        Relationships: []
      }
      ya_categories: {
        Row: {
          id: string
          min_minutes: number
          name: string
          program: Database["public"]["Enums"]["program_code"]
          sort: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          min_minutes: number
          name: string
          program: Database["public"]["Enums"]["program_code"]
          sort: number
        }
        Update: {
          id?: string
          min_minutes?: number
          name?: string
          program?: Database["public"]["Enums"]["program_code"]
          sort?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      account_level: "free" | "member" | "trainee" | "alumni"
      block_type: "together" | "breakout" | "asana_lab"
      log_kind: "class" | "meditation" | "self_practice" | "teaching"
      log_status: "pending" | "approved" | "rejected"
      program_code: "200HR" | "300HR"
      user_role: "student" | "teacher" | "admin"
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
      account_level: ["free", "member", "trainee", "alumni"],
      block_type: ["together", "breakout", "asana_lab"],
      log_kind: ["class", "meditation", "self_practice", "teaching"],
      log_status: ["pending", "approved", "rejected"],
      program_code: ["200HR", "300HR"],
      user_role: ["student", "teacher", "admin"],
    },
  },
} as const
