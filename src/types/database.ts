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
    PostgrestVersion: "14.18"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      academic_programs: {
        Row: {
          admission_requirements: string | null
          application_url: string | null
          campus_id: string | null
          created_at: string
          credential: string | null
          deadline_at: string | null
          deadline_text: string | null
          deadline_timezone: string | null
          degree_level: string
          description: string | null
          duration_months: number | null
          english_requirement_text: string | null
          field_codes: string[]
          has_scholarships: boolean | null
          id: string
          instruction_mode: Database["public"]["Enums"]["delivery_mode"]
          international_eligibility_text: string | null
          last_checked_at: string | null
          last_verified_at: string | null
          official_url: string | null
          search: unknown
          semester_fee_amount: number | null
          semester_fee_currency: string | null
          source_id: string | null
          start_intake: string | null
          status: string
          title: string
          toefl_min_score: number | null
          tuition_amount: number | null
          tuition_currency: string | null
          tuition_period: string | null
          tuition_status: string
          university_id: string
          updated_at: string
          verification_status: Database["public"]["Enums"]["verification_status"]
        }
        Insert: {
          admission_requirements?: string | null
          application_url?: string | null
          campus_id?: string | null
          created_at?: string
          credential?: string | null
          deadline_at?: string | null
          deadline_text?: string | null
          deadline_timezone?: string | null
          degree_level: string
          description?: string | null
          duration_months?: number | null
          english_requirement_text?: string | null
          field_codes?: string[]
          has_scholarships?: boolean | null
          id?: string
          instruction_mode?: Database["public"]["Enums"]["delivery_mode"]
          international_eligibility_text?: string | null
          last_checked_at?: string | null
          last_verified_at?: string | null
          official_url?: string | null
          search?: unknown
          semester_fee_amount?: number | null
          semester_fee_currency?: string | null
          source_id?: string | null
          start_intake?: string | null
          status?: string
          title: string
          toefl_min_score?: number | null
          tuition_amount?: number | null
          tuition_currency?: string | null
          tuition_period?: string | null
          tuition_status?: string
          university_id: string
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
        }
        Update: {
          admission_requirements?: string | null
          application_url?: string | null
          campus_id?: string | null
          created_at?: string
          credential?: string | null
          deadline_at?: string | null
          deadline_text?: string | null
          deadline_timezone?: string | null
          degree_level?: string
          description?: string | null
          duration_months?: number | null
          english_requirement_text?: string | null
          field_codes?: string[]
          has_scholarships?: boolean | null
          id?: string
          instruction_mode?: Database["public"]["Enums"]["delivery_mode"]
          international_eligibility_text?: string | null
          last_checked_at?: string | null
          last_verified_at?: string | null
          official_url?: string | null
          search?: unknown
          semester_fee_amount?: number | null
          semester_fee_currency?: string | null
          source_id?: string | null
          start_intake?: string | null
          status?: string
          title?: string
          toefl_min_score?: number | null
          tuition_amount?: number | null
          tuition_currency?: string | null
          tuition_period?: string | null
          tuition_status?: string
          university_id?: string
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
        }
        Relationships: [
          {
            foreignKeyName: "academic_programs_campus_id_fkey"
            columns: ["campus_id"]
            isOneToOne: false
            referencedRelation: "campuses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_programs_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_programs_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      application_documents: {
        Row: {
          added_at: string
          application_id: string
          document_id: string
          purpose: string | null
        }
        Insert: {
          added_at?: string
          application_id: string
          document_id: string
          purpose?: string | null
        }
        Update: {
          added_at?: string
          application_id?: string
          document_id?: string
          purpose?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "application_documents_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "application_documents_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      application_status_history: {
        Row: {
          application_id: string
          changed_at: string
          from_status: Database["public"]["Enums"]["application_status"] | null
          id: string
          to_status: Database["public"]["Enums"]["application_status"]
        }
        Insert: {
          application_id: string
          changed_at?: string
          from_status?: Database["public"]["Enums"]["application_status"] | null
          id?: string
          to_status: Database["public"]["Enums"]["application_status"]
        }
        Update: {
          application_id?: string
          changed_at?: string
          from_status?: Database["public"]["Enums"]["application_status"] | null
          id?: string
          to_status?: Database["public"]["Enums"]["application_status"]
        }
        Relationships: [
          {
            foreignKeyName: "application_status_history_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      application_tasks: {
        Row: {
          application_id: string
          completed_at: string | null
          created_at: string
          description: string | null
          due_at: string | null
          id: string
          sort_order: number
          status: string
          task_type: string
          title: string
        }
        Insert: {
          application_id: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_at?: string | null
          id?: string
          sort_order?: number
          status?: string
          task_type?: string
          title: string
        }
        Update: {
          application_id?: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_at?: string | null
          id?: string
          sort_order?: number
          status?: string
          task_type?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "application_tasks_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      applications: {
        Row: {
          academic_year: string | null
          application_name: string
          created_at: string
          deadline_at: string | null
          essay_draft: string | null
          id: string
          idempotency_key: string | null
          notes: string | null
          opportunity_id: string | null
          planned_submission_date: string | null
          portal_url: string | null
          program_id: string | null
          recommendation_requirements: string | null
          scholarship_id: string | null
          status: Database["public"]["Enums"]["application_status"]
          submitted_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          academic_year?: string | null
          application_name: string
          created_at?: string
          deadline_at?: string | null
          essay_draft?: string | null
          id?: string
          idempotency_key?: string | null
          notes?: string | null
          opportunity_id?: string | null
          planned_submission_date?: string | null
          portal_url?: string | null
          program_id?: string | null
          recommendation_requirements?: string | null
          scholarship_id?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          submitted_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          academic_year?: string | null
          application_name?: string
          created_at?: string
          deadline_at?: string | null
          essay_draft?: string | null
          id?: string
          idempotency_key?: string | null
          notes?: string | null
          opportunity_id?: string | null
          planned_submission_date?: string | null
          portal_url?: string | null
          program_id?: string | null
          recommendation_requirements?: string | null
          scholarship_id?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          submitted_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "academic_programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_scholarship_id_fkey"
            columns: ["scholarship_id"]
            isOneToOne: false
            referencedRelation: "scholarships"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_conversations: {
        Row: {
          created_at: string
          id: string
          language_code: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          language_code?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          language_code?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      assistant_feedback: {
        Row: {
          created_at: string
          helpful: boolean
          id: string
          message_id: string
          reason: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          helpful: boolean
          id?: string
          message_id: string
          reason?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          helpful?: boolean
          id?: string
          message_id?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_feedback_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "assistant_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          model_metadata: Json | null
          role: string
          structured: Json | null
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          model_metadata?: Json | null
          role: string
          structured?: Json | null
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          model_metadata?: Json | null
          role?: string
          structured?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "assistant_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "assistant_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_events: {
        Row: {
          action: string
          actor_user_id: string | null
          entity_id: string | null
          entity_type: string | null
          id: string
          metadata: Json
          occurred_at: string
          outcome: string
          request_id: string | null
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json
          occurred_at?: string
          outcome?: string
          request_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json
          occurred_at?: string
          outcome?: string
          request_id?: string | null
        }
        Relationships: []
      }
      campuses: {
        Row: {
          city: string | null
          country_code: string | null
          id: string
          name: string
          university_id: string
          website_url: string | null
        }
        Insert: {
          city?: string | null
          country_code?: string | null
          id?: string
          name: string
          university_id: string
          website_url?: string | null
        }
        Update: {
          city?: string | null
          country_code?: string | null
          id?: string
          name?: string
          university_id?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campuses_country_code_fkey"
            columns: ["country_code"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["iso2"]
          },
          {
            foreignKeyName: "campuses_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      countries: {
        Row: {
          iso2: string
          iso3: string | null
          name: string
          name_sq: string | null
          region: string | null
        }
        Insert: {
          iso2: string
          iso3?: string | null
          name: string
          name_sq?: string | null
          region?: string | null
        }
        Update: {
          iso2?: string
          iso3?: string | null
          name?: string
          name_sq?: string | null
          region?: string | null
        }
        Relationships: []
      }
      degree_combination_preferences: {
        Row: {
          created_at: string
          id: string
          kind: string
          primary_field: string
          priority: number
          secondary_field: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind: string
          primary_field: string
          priority?: number
          secondary_field?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          primary_field?: string
          priority?: number
          secondary_field?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "degree_combination_preferences_primary_field_fkey"
            columns: ["primary_field"]
            isOneToOne: false
            referencedRelation: "fields_of_study"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "degree_combination_preferences_secondary_field_fkey"
            columns: ["secondary_field"]
            isOneToOne: false
            referencedRelation: "fields_of_study"
            referencedColumns: ["code"]
          },
        ]
      }
      documents: {
        Row: {
          bucket: string
          created_at: string
          display_name: string
          document_type: string
          expiry_date: string | null
          file_size: number
          id: string
          issue_date: string | null
          mime_type: string
          original_filename: string
          status: string
          storage_path: string
          updated_at: string
          user_id: string
        }
        Insert: {
          bucket?: string
          created_at?: string
          display_name: string
          document_type?: string
          expiry_date?: string | null
          file_size: number
          id?: string
          issue_date?: string | null
          mime_type: string
          original_filename: string
          status?: string
          storage_path: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bucket?: string
          created_at?: string
          display_name?: string
          document_type?: string
          expiry_date?: string | null
          file_size?: number
          id?: string
          issue_date?: string | null
          mime_type?: string
          original_filename?: string
          status?: string
          storage_path?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      education_records: {
        Row: {
          average_value: number | null
          country_code: string | null
          created_at: string
          end_date: string | null
          grading_scale: string | null
          id: string
          institution_name: string
          is_current: boolean
          level: string
          program: string | null
          start_date: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          average_value?: number | null
          country_code?: string | null
          created_at?: string
          end_date?: string | null
          grading_scale?: string | null
          id?: string
          institution_name: string
          is_current?: boolean
          level: string
          program?: string | null
          start_date?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          average_value?: number | null
          country_code?: string | null
          created_at?: string
          end_date?: string | null
          grading_scale?: string | null
          id?: string
          institution_name?: string
          is_current?: boolean
          level?: string
          program?: string | null
          start_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "education_records_country_code_fkey"
            columns: ["country_code"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["iso2"]
          },
        ]
      }
      eligibility_evaluations: {
        Row: {
          engine_version: string
          evaluated_at: string
          explanation: string
          id: string
          item_id: string
          item_kind: Database["public"]["Enums"]["item_kind"]
          missing_facts: string[]
          outcome: Database["public"]["Enums"]["eligibility_outcome"]
          profile_version: number
          rules: Json
          user_id: string
        }
        Insert: {
          engine_version: string
          evaluated_at?: string
          explanation: string
          id?: string
          item_id: string
          item_kind: Database["public"]["Enums"]["item_kind"]
          missing_facts?: string[]
          outcome: Database["public"]["Enums"]["eligibility_outcome"]
          profile_version: number
          rules: Json
          user_id: string
        }
        Update: {
          engine_version?: string
          evaluated_at?: string
          explanation?: string
          id?: string
          item_id?: string
          item_kind?: Database["public"]["Enums"]["item_kind"]
          missing_facts?: string[]
          outcome?: Database["public"]["Enums"]["eligibility_outcome"]
          profile_version?: number
          rules?: Json
          user_id?: string
        }
        Relationships: []
      }
      eligibility_rules: {
        Row: {
          created_at: string
          effective_from: string | null
          effective_to: string | null
          evidence_id: string | null
          human_text: string | null
          id: string
          opportunity_id: string | null
          program_id: string | null
          required: boolean
          rule: Json
          rule_type: string
          scholarship_id: string | null
        }
        Insert: {
          created_at?: string
          effective_from?: string | null
          effective_to?: string | null
          evidence_id?: string | null
          human_text?: string | null
          id?: string
          opportunity_id?: string | null
          program_id?: string | null
          required?: boolean
          rule: Json
          rule_type: string
          scholarship_id?: string | null
        }
        Update: {
          created_at?: string
          effective_from?: string | null
          effective_to?: string | null
          evidence_id?: string | null
          human_text?: string | null
          id?: string
          opportunity_id?: string | null
          program_id?: string | null
          required?: boolean
          rule?: Json
          rule_type?: string
          scholarship_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "eligibility_rules_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_rules_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "academic_programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_rules_scholarship_id_fkey"
            columns: ["scholarship_id"]
            isOneToOne: false
            referencedRelation: "scholarships"
            referencedColumns: ["id"]
          },
        ]
      }
      fields_of_study: {
        Row: {
          code: string
          name: string
          name_sq: string | null
          parent_code: string | null
        }
        Insert: {
          code: string
          name: string
          name_sq?: string | null
          parent_code?: string | null
        }
        Update: {
          code?: string
          name?: string
          name_sq?: string | null
          parent_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fields_of_study_parent_code_fkey"
            columns: ["parent_code"]
            isOneToOne: false
            referencedRelation: "fields_of_study"
            referencedColumns: ["code"]
          },
        ]
      }
      ingestion_runs: {
        Row: {
          error_summary: string | null
          finished_at: string | null
          id: string
          parser_version: string
          records_created: number
          records_found: number
          records_rejected: number
          records_unchanged: number
          records_updated: number
          source_id: string
          started_at: string
          status: string
        }
        Insert: {
          error_summary?: string | null
          finished_at?: string | null
          id?: string
          parser_version?: string
          records_created?: number
          records_found?: number
          records_rejected?: number
          records_unchanged?: number
          records_updated?: number
          source_id: string
          started_at?: string
          status?: string
        }
        Update: {
          error_summary?: string | null
          finished_at?: string | null
          id?: string
          parser_version?: string
          records_created?: number
          records_found?: number
          records_rejected?: number
          records_unchanged?: number
          records_updated?: number
          source_id?: string
          started_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "ingestion_runs_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
        ]
      }
      item_change_log: {
        Row: {
          change_source: string
          changed_at: string
          evidence_id: string | null
          field_name: string
          id: string
          item_id: string
          item_kind: Database["public"]["Enums"]["item_kind"]
          new_value: Json | null
          notified: boolean
          old_value: Json | null
          source_id: string | null
        }
        Insert: {
          change_source?: string
          changed_at?: string
          evidence_id?: string | null
          field_name: string
          id?: string
          item_id: string
          item_kind: Database["public"]["Enums"]["item_kind"]
          new_value?: Json | null
          notified?: boolean
          old_value?: Json | null
          source_id?: string | null
        }
        Update: {
          change_source?: string
          changed_at?: string
          evidence_id?: string | null
          field_name?: string
          id?: string
          item_id?: string
          item_kind?: Database["public"]["Enums"]["item_kind"]
          new_value?: Json | null
          notified?: boolean
          old_value?: Json | null
          source_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "item_change_log_evidence_id_fkey"
            columns: ["evidence_id"]
            isOneToOne: false
            referencedRelation: "source_evidence"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_change_log_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          attempts: number
          created_at: string
          finished_at: string | null
          id: string
          idempotency_key: string | null
          kind: string
          last_error: string | null
          locked_at: string | null
          max_attempts: number
          payload: Json
          run_after: string
          state: Database["public"]["Enums"]["job_state"]
        }
        Insert: {
          attempts?: number
          created_at?: string
          finished_at?: string | null
          id?: string
          idempotency_key?: string | null
          kind: string
          last_error?: string | null
          locked_at?: string | null
          max_attempts?: number
          payload?: Json
          run_after?: string
          state?: Database["public"]["Enums"]["job_state"]
        }
        Update: {
          attempts?: number
          created_at?: string
          finished_at?: string | null
          id?: string
          idempotency_key?: string | null
          kind?: string
          last_error?: string | null
          locked_at?: string | null
          max_attempts?: number
          payload?: Json
          run_after?: string
          state?: Database["public"]["Enums"]["job_state"]
        }
        Relationships: []
      }
      language_skills: {
        Row: {
          certificate_name: string | null
          created_at: string
          expiry_date: string | null
          id: string
          language_code: string
          proficiency_framework: string | null
          proficiency_level: string | null
          score: number | null
          status: string
          test_date: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          certificate_name?: string | null
          created_at?: string
          expiry_date?: string | null
          id?: string
          language_code: string
          proficiency_framework?: string | null
          proficiency_level?: string | null
          score?: number | null
          status?: string
          test_date?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          certificate_name?: string | null
          created_at?: string
          expiry_date?: string | null
          id?: string
          language_code?: string
          proficiency_framework?: string | null
          proficiency_level?: string | null
          score?: number | null
          status?: string
          test_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      match_results: {
        Row: {
          calculated_at: string
          eligibility_outcome:
            | Database["public"]["Enums"]["eligibility_outcome"]
            | null
          explanation: string | null
          gaps: Json
          id: string
          item_id: string
          item_kind: Database["public"]["Enums"]["item_kind"]
          positive_factors: Json
          score: number
          score_version: string
          user_id: string
        }
        Insert: {
          calculated_at?: string
          eligibility_outcome?:
            | Database["public"]["Enums"]["eligibility_outcome"]
            | null
          explanation?: string | null
          gaps?: Json
          id?: string
          item_id: string
          item_kind: Database["public"]["Enums"]["item_kind"]
          positive_factors?: Json
          score: number
          score_version: string
          user_id: string
        }
        Update: {
          calculated_at?: string
          eligibility_outcome?:
            | Database["public"]["Enums"]["eligibility_outcome"]
            | null
          explanation?: string | null
          gaps?: Json
          id?: string
          item_id?: string
          item_kind?: Database["public"]["Enums"]["item_kind"]
          positive_factors?: Json
          score?: number
          score_version?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_deliveries: {
        Row: {
          attempts: number
          channel: Database["public"]["Enums"]["notification_channel"]
          created_at: string
          id: string
          last_error: string | null
          next_attempt_at: string
          notification_id: string | null
          provider_message_id: string | null
          sent_at: string | null
          state: Database["public"]["Enums"]["delivery_state"]
          user_id: string
          weekly_report_id: string | null
        }
        Insert: {
          attempts?: number
          channel: Database["public"]["Enums"]["notification_channel"]
          created_at?: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          notification_id?: string | null
          provider_message_id?: string | null
          sent_at?: string | null
          state?: Database["public"]["Enums"]["delivery_state"]
          user_id: string
          weekly_report_id?: string | null
        }
        Update: {
          attempts?: number
          channel?: Database["public"]["Enums"]["notification_channel"]
          created_at?: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          notification_id?: string | null
          provider_message_id?: string | null
          sent_at?: string | null
          state?: Database["public"]["Enums"]["delivery_state"]
          user_id?: string
          weekly_report_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_deliveries_report"
            columns: ["weekly_report_id"]
            isOneToOne: false
            referencedRelation: "weekly_reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_deliveries_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          deadline_alerts: boolean
          deadline_lead_days: number[]
          digest_day: string
          digest_hour: number
          digest_paused: boolean
          email_consent_at: string | null
          email_enabled: boolean
          in_app_enabled: boolean
          min_relevance: number
          opportunity_alerts: boolean
          push_consent_at: string | null
          push_enabled: boolean
          quiet_hours: Json | null
          unsubscribed_all_at: string | null
          updated_at: string
          user_id: string
          weekly_digest_email: boolean
          weekly_digest_push: boolean
        }
        Insert: {
          deadline_alerts?: boolean
          deadline_lead_days?: number[]
          digest_day?: string
          digest_hour?: number
          digest_paused?: boolean
          email_consent_at?: string | null
          email_enabled?: boolean
          in_app_enabled?: boolean
          min_relevance?: number
          opportunity_alerts?: boolean
          push_consent_at?: string | null
          push_enabled?: boolean
          quiet_hours?: Json | null
          unsubscribed_all_at?: string | null
          updated_at?: string
          user_id: string
          weekly_digest_email?: boolean
          weekly_digest_push?: boolean
        }
        Update: {
          deadline_alerts?: boolean
          deadline_lead_days?: number[]
          digest_day?: string
          digest_hour?: number
          digest_paused?: boolean
          email_consent_at?: string | null
          email_enabled?: boolean
          in_app_enabled?: boolean
          min_relevance?: number
          opportunity_alerts?: boolean
          push_consent_at?: string | null
          push_enabled?: boolean
          quiet_hours?: Json | null
          unsubscribed_all_at?: string | null
          updated_at?: string
          user_id?: string
          weekly_digest_email?: boolean
          weekly_digest_push?: boolean
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          dedupe_key: string
          id: string
          item_id: string | null
          item_kind: Database["public"]["Enums"]["item_kind"] | null
          link_path: string | null
          priority: string
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          dedupe_key: string
          id?: string
          item_id?: string | null
          item_kind?: Database["public"]["Enums"]["item_kind"] | null
          link_path?: string | null
          priority?: string
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          dedupe_key?: string
          id?: string
          item_id?: string | null
          item_kind?: Database["public"]["Enums"]["item_kind"] | null
          link_path?: string | null
          priority?: string
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      opportunities: {
        Row: {
          age_max: number | null
          age_min: number | null
          age_reference: string | null
          age_reference_date: string | null
          application_url: string | null
          canonical_url: string | null
          category_code: string | null
          content_hash: string | null
          cost_amount: number | null
          cost_currency: string | null
          country_code: string | null
          covered_components: Database["public"]["Enums"]["cost_component"][]
          created_at: string
          cycle_confirmed: boolean
          date_precision: string
          deadline_at: string | null
          deadline_timezone: string | null
          delivery_mode: Database["public"]["Enums"]["delivery_mode"]
          description: string | null
          end_date: string | null
          field_codes: string[]
          fingerprint: string | null
          first_seen_at: string
          funding_type: Database["public"]["Enums"]["funding_type"]
          grade_max: number | null
          grade_min: number | null
          id: string
          is_recurring: boolean
          last_checked_at: string | null
          last_verified_at: string | null
          location_text: string | null
          opens_at: string | null
          provider_name: string
          record_version: number
          required_materials: string[] | null
          search: unknown
          source_id: string | null
          start_date: string | null
          status: string
          title: string
          updated_at: string
          verification_status: Database["public"]["Enums"]["verification_status"]
        }
        Insert: {
          age_max?: number | null
          age_min?: number | null
          age_reference?: string | null
          age_reference_date?: string | null
          application_url?: string | null
          canonical_url?: string | null
          category_code?: string | null
          content_hash?: string | null
          cost_amount?: number | null
          cost_currency?: string | null
          country_code?: string | null
          covered_components?: Database["public"]["Enums"]["cost_component"][]
          created_at?: string
          cycle_confirmed?: boolean
          date_precision?: string
          deadline_at?: string | null
          deadline_timezone?: string | null
          delivery_mode?: Database["public"]["Enums"]["delivery_mode"]
          description?: string | null
          end_date?: string | null
          field_codes?: string[]
          fingerprint?: string | null
          first_seen_at?: string
          funding_type?: Database["public"]["Enums"]["funding_type"]
          grade_max?: number | null
          grade_min?: number | null
          id?: string
          is_recurring?: boolean
          last_checked_at?: string | null
          last_verified_at?: string | null
          location_text?: string | null
          opens_at?: string | null
          provider_name: string
          record_version?: number
          required_materials?: string[] | null
          search?: unknown
          source_id?: string | null
          start_date?: string | null
          status?: string
          title: string
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
        }
        Update: {
          age_max?: number | null
          age_min?: number | null
          age_reference?: string | null
          age_reference_date?: string | null
          application_url?: string | null
          canonical_url?: string | null
          category_code?: string | null
          content_hash?: string | null
          cost_amount?: number | null
          cost_currency?: string | null
          country_code?: string | null
          covered_components?: Database["public"]["Enums"]["cost_component"][]
          created_at?: string
          cycle_confirmed?: boolean
          date_precision?: string
          deadline_at?: string | null
          deadline_timezone?: string | null
          delivery_mode?: Database["public"]["Enums"]["delivery_mode"]
          description?: string | null
          end_date?: string | null
          field_codes?: string[]
          fingerprint?: string | null
          first_seen_at?: string
          funding_type?: Database["public"]["Enums"]["funding_type"]
          grade_max?: number | null
          grade_min?: number | null
          id?: string
          is_recurring?: boolean
          last_checked_at?: string | null
          last_verified_at?: string | null
          location_text?: string | null
          opens_at?: string | null
          provider_name?: string
          record_version?: number
          required_materials?: string[] | null
          search?: unknown
          source_id?: string | null
          start_date?: string | null
          status?: string
          title?: string
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
        }
        Relationships: [
          {
            foreignKeyName: "opportunities_category_code_fkey"
            columns: ["category_code"]
            isOneToOne: false
            referencedRelation: "opportunity_categories"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "opportunities_country_code_fkey"
            columns: ["country_code"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["iso2"]
          },
          {
            foreignKeyName: "opportunities_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_categories: {
        Row: {
          code: string
          name: string
          name_sq: string | null
          parent_code: string | null
        }
        Insert: {
          code: string
          name: string
          name_sq?: string | null
          parent_code?: string | null
        }
        Update: {
          code?: string
          name?: string
          name_sq?: string | null
          parent_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_categories_parent_code_fkey"
            columns: ["parent_code"]
            isOneToOne: false
            referencedRelation: "opportunity_categories"
            referencedColumns: ["code"]
          },
        ]
      }
      profile_items: {
        Row: {
          created_at: string
          description: string | null
          end_date: string | null
          evidence_document_id: string | null
          id: string
          issuer: string | null
          item_type: string
          start_date: string | null
          title: string
          updated_at: string
          url: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          end_date?: string | null
          evidence_document_id?: string | null
          id?: string
          issuer?: string | null
          item_type: string
          start_date?: string | null
          title: string
          updated_at?: string
          url?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          end_date?: string | null
          evidence_document_id?: string | null
          id?: string
          issuer?: string | null
          item_type?: string
          start_date?: string | null
          title?: string
          updated_at?: string
          url?: string | null
          user_id?: string
        }
        Relationships: []
      }
      program_components: {
        Row: {
          availability: Database["public"]["Enums"]["formal_availability"]
          component_type: Database["public"]["Enums"]["program_component_type"]
          evidence_url: string | null
          field_code: string | null
          id: string
          notes: string | null
          program_id: string
          title: string
        }
        Insert: {
          availability?: Database["public"]["Enums"]["formal_availability"]
          component_type: Database["public"]["Enums"]["program_component_type"]
          evidence_url?: string | null
          field_code?: string | null
          id?: string
          notes?: string | null
          program_id: string
          title: string
        }
        Update: {
          availability?: Database["public"]["Enums"]["formal_availability"]
          component_type?: Database["public"]["Enums"]["program_component_type"]
          evidence_url?: string | null
          field_code?: string | null
          id?: string
          notes?: string | null
          program_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "program_components_field_code_fkey"
            columns: ["field_code"]
            isOneToOne: false
            referencedRelation: "fields_of_study"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "program_components_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "academic_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      program_languages: {
        Row: {
          confirmed: boolean
          is_primary: boolean
          language_code: string
          program_id: string
        }
        Insert: {
          confirmed?: boolean
          is_primary?: boolean
          language_code: string
          program_id: string
        }
        Update: {
          confirmed?: boolean
          is_primary?: boolean
          language_code?: string
          program_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "program_languages_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "academic_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          failure_count: number
          id: string
          last_success_at: string | null
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          failure_count?: number
          id?: string
          last_success_at?: string | null
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          failure_count?: number
          id?: string
          last_success_at?: string | null
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          bucket: string
          count: number
          window_start: string
        }
        Insert: {
          bucket: string
          count: number
          window_start: string
        }
        Update: {
          bucket?: string
          count?: number
          window_start?: string
        }
        Relationships: []
      }
      roadmap_milestones: {
        Row: {
          category: string | null
          completed_at: string | null
          created_at: string
          description: string | null
          id: string
          linked_application_id: string | null
          phase: string
          sort_order: number
          status: string
          suggestion_key: string | null
          target_date: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          category?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          linked_application_id?: string | null
          phase: string
          sort_order?: number
          status?: string
          suggestion_key?: string | null
          target_date?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          linked_application_id?: string | null
          phase?: string
          sort_order?: number
          status?: string
          suggestion_key?: string | null
          target_date?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_milestones_linked_application_id_fkey"
            columns: ["linked_application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_items: {
        Row: {
          category: Database["public"]["Enums"]["university_category"] | null
          category_reason: string | null
          id: string
          opportunity_id: string | null
          priority: number
          program_id: string | null
          saved_at: string
          scholarship_id: string | null
          university_id: string | null
          user_id: string
          user_notes: string | null
        }
        Insert: {
          category?: Database["public"]["Enums"]["university_category"] | null
          category_reason?: string | null
          id?: string
          opportunity_id?: string | null
          priority?: number
          program_id?: string | null
          saved_at?: string
          scholarship_id?: string | null
          university_id?: string | null
          user_id: string
          user_notes?: string | null
        }
        Update: {
          category?: Database["public"]["Enums"]["university_category"] | null
          category_reason?: string | null
          id?: string
          opportunity_id?: string | null
          priority?: number
          program_id?: string | null
          saved_at?: string
          scholarship_id?: string | null
          university_id?: string | null
          user_id?: string
          user_notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "saved_items_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_items_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "academic_programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_items_scholarship_id_fkey"
            columns: ["scholarship_id"]
            isOneToOne: false
            referencedRelation: "scholarships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_items_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      scholarship_coverage: {
        Row: {
          academic_year: string | null
          cap_notes: string | null
          component: Database["public"]["Enums"]["cost_component"]
          coverage: Database["public"]["Enums"]["coverage_type"]
          coverage_value: number | null
          currency: string | null
          evidence_id: string | null
          frequency: string | null
          id: string
          scholarship_id: string
        }
        Insert: {
          academic_year?: string | null
          cap_notes?: string | null
          component: Database["public"]["Enums"]["cost_component"]
          coverage?: Database["public"]["Enums"]["coverage_type"]
          coverage_value?: number | null
          currency?: string | null
          evidence_id?: string | null
          frequency?: string | null
          id?: string
          scholarship_id: string
        }
        Update: {
          academic_year?: string | null
          cap_notes?: string | null
          component?: Database["public"]["Enums"]["cost_component"]
          coverage?: Database["public"]["Enums"]["coverage_type"]
          coverage_value?: number | null
          currency?: string | null
          evidence_id?: string | null
          frequency?: string | null
          id?: string
          scholarship_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scholarship_coverage_scholarship_id_fkey"
            columns: ["scholarship_id"]
            isOneToOne: false
            referencedRelation: "scholarships"
            referencedColumns: ["id"]
          },
        ]
      }
      scholarship_program_links: {
        Row: {
          program_id: string
          relationship_type: string
          scholarship_id: string
        }
        Insert: {
          program_id: string
          relationship_type?: string
          scholarship_id: string
        }
        Update: {
          program_id?: string
          relationship_type?: string
          scholarship_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scholarship_program_links_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "academic_programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scholarship_program_links_scholarship_id_fkey"
            columns: ["scholarship_id"]
            isOneToOne: false
            referencedRelation: "scholarships"
            referencedColumns: ["id"]
          },
        ]
      }
      scholarships: {
        Row: {
          academic_year: string | null
          application_url: string | null
          award_amount: number | null
          award_currency: string | null
          award_frequency: string | null
          canonical_url: string | null
          competitive: boolean | null
          content_hash: string | null
          country_code: string | null
          created_at: string
          deadline_at: string | null
          deadline_timezone: string | null
          degree_level: string | null
          description: string | null
          eligible_university_id: string | null
          field_codes: string[]
          fingerprint: string | null
          first_seen_at: string
          funding_classified_at: string | null
          funding_type: Database["public"]["Enums"]["funding_type"]
          id: string
          last_checked_at: string | null
          last_verified_at: string | null
          official_url: string | null
          opens_at: string | null
          provider_name: string
          renewable: boolean | null
          renewal_conditions: string | null
          search: unknown
          source_id: string | null
          status: string
          title: string
          updated_at: string
          verification_status: Database["public"]["Enums"]["verification_status"]
        }
        Insert: {
          academic_year?: string | null
          application_url?: string | null
          award_amount?: number | null
          award_currency?: string | null
          award_frequency?: string | null
          canonical_url?: string | null
          competitive?: boolean | null
          content_hash?: string | null
          country_code?: string | null
          created_at?: string
          deadline_at?: string | null
          deadline_timezone?: string | null
          degree_level?: string | null
          description?: string | null
          eligible_university_id?: string | null
          field_codes?: string[]
          fingerprint?: string | null
          first_seen_at?: string
          funding_classified_at?: string | null
          funding_type?: Database["public"]["Enums"]["funding_type"]
          id?: string
          last_checked_at?: string | null
          last_verified_at?: string | null
          official_url?: string | null
          opens_at?: string | null
          provider_name: string
          renewable?: boolean | null
          renewal_conditions?: string | null
          search?: unknown
          source_id?: string | null
          status?: string
          title: string
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
        }
        Update: {
          academic_year?: string | null
          application_url?: string | null
          award_amount?: number | null
          award_currency?: string | null
          award_frequency?: string | null
          canonical_url?: string | null
          competitive?: boolean | null
          content_hash?: string | null
          country_code?: string | null
          created_at?: string
          deadline_at?: string | null
          deadline_timezone?: string | null
          degree_level?: string | null
          description?: string | null
          eligible_university_id?: string | null
          field_codes?: string[]
          fingerprint?: string | null
          first_seen_at?: string
          funding_classified_at?: string | null
          funding_type?: Database["public"]["Enums"]["funding_type"]
          id?: string
          last_checked_at?: string | null
          last_verified_at?: string | null
          official_url?: string | null
          opens_at?: string | null
          provider_name?: string
          renewable?: boolean | null
          renewal_conditions?: string | null
          search?: unknown
          source_id?: string | null
          status?: string
          title?: string
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
        }
        Relationships: [
          {
            foreignKeyName: "scholarships_country_code_fkey"
            columns: ["country_code"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["iso2"]
          },
          {
            foreignKeyName: "scholarships_eligible_university_id_fkey"
            columns: ["eligible_university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scholarships_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
        ]
      }
      source_checks: {
        Row: {
          access_method: Database["public"]["Enums"]["access_method"]
          checked_at: string
          http_status: number | null
          id: string
          result_summary: string | null
          robots_allowed: boolean
          source_id: string
        }
        Insert: {
          access_method: Database["public"]["Enums"]["access_method"]
          checked_at?: string
          http_status?: number | null
          id?: string
          result_summary?: string | null
          robots_allowed: boolean
          source_id: string
        }
        Update: {
          access_method?: Database["public"]["Enums"]["access_method"]
          checked_at?: string
          http_status?: number | null
          id?: string
          result_summary?: string | null
          robots_allowed?: boolean
          source_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "source_checks_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
        ]
      }
      source_evidence: {
        Row: {
          authority: Database["public"]["Enums"]["source_authority"]
          captured_at: string
          claim_type: string
          content_hash: string | null
          excerpt: string | null
          id: string
          item_id: string
          item_kind: Database["public"]["Enums"]["item_kind"]
          page_title: string | null
          published_at: string | null
          raw_payload: Json | null
          source_id: string | null
          source_url: string
        }
        Insert: {
          authority?: Database["public"]["Enums"]["source_authority"]
          captured_at?: string
          claim_type: string
          content_hash?: string | null
          excerpt?: string | null
          id?: string
          item_id: string
          item_kind: Database["public"]["Enums"]["item_kind"]
          page_title?: string | null
          published_at?: string | null
          raw_payload?: Json | null
          source_id?: string | null
          source_url: string
        }
        Update: {
          authority?: Database["public"]["Enums"]["source_authority"]
          captured_at?: string
          claim_type?: string
          content_hash?: string | null
          excerpt?: string | null
          id?: string
          item_id?: string
          item_kind?: Database["public"]["Enums"]["item_kind"]
          page_title?: string | null
          published_at?: string | null
          raw_payload?: Json | null
          source_id?: string | null
          source_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "source_evidence_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
        ]
      }
      sources: {
        Row: {
          access_method: Database["public"]["Enums"]["access_method"]
          authority: Database["public"]["Enums"]["source_authority"]
          base_url: string
          consecutive_failures: number
          country_code: string | null
          created_at: string
          created_by: string | null
          domain: string
          enabled: boolean
          feed_url: string | null
          id: string
          item_kind: Database["public"]["Enums"]["item_kind"]
          language_code: string | null
          last_error: string | null
          last_success_at: string | null
          name: string
          next_check_at: string
          notes: string | null
          polling_interval_hours: number
          provider_name: string
          robots_checked_at: string | null
          source_type: Database["public"]["Enums"]["source_type"]
          terms_review_status: string
          terms_url: string | null
          updated_at: string
        }
        Insert: {
          access_method?: Database["public"]["Enums"]["access_method"]
          authority?: Database["public"]["Enums"]["source_authority"]
          base_url: string
          consecutive_failures?: number
          country_code?: string | null
          created_at?: string
          created_by?: string | null
          domain: string
          enabled?: boolean
          feed_url?: string | null
          id?: string
          item_kind?: Database["public"]["Enums"]["item_kind"]
          language_code?: string | null
          last_error?: string | null
          last_success_at?: string | null
          name: string
          next_check_at?: string
          notes?: string | null
          polling_interval_hours?: number
          provider_name: string
          robots_checked_at?: string | null
          source_type: Database["public"]["Enums"]["source_type"]
          terms_review_status?: string
          terms_url?: string | null
          updated_at?: string
        }
        Update: {
          access_method?: Database["public"]["Enums"]["access_method"]
          authority?: Database["public"]["Enums"]["source_authority"]
          base_url?: string
          consecutive_failures?: number
          country_code?: string | null
          created_at?: string
          created_by?: string | null
          domain?: string
          enabled?: boolean
          feed_url?: string | null
          id?: string
          item_kind?: Database["public"]["Enums"]["item_kind"]
          language_code?: string | null
          last_error?: string | null
          last_success_at?: string | null
          name?: string
          next_check_at?: string
          notes?: string | null
          polling_interval_hours?: number
          provider_name?: string
          robots_checked_at?: string | null
          source_type?: Database["public"]["Enums"]["source_type"]
          terms_review_status?: string
          terms_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sources_country_code_fkey"
            columns: ["country_code"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["iso2"]
          },
        ]
      }
      student_profiles: {
        Row: {
          average_grade: number | null
          bio: string | null
          citizenship_codes: string[]
          created_at: string
          current_grade: number | null
          date_of_birth: string | null
          display_name: string | null
          education_country: string | null
          education_level: string | null
          expected_graduation: string | null
          grading_scale: string | null
          id: string
          onboarding_completed: boolean
          profile_version: number
          profile_visibility: string
          residence_country: string | null
          school_name: string | null
          school_program: string | null
          skills: string[]
          target_intake: string
          target_year: number
          updated_at: string
        }
        Insert: {
          average_grade?: number | null
          bio?: string | null
          citizenship_codes?: string[]
          created_at?: string
          current_grade?: number | null
          date_of_birth?: string | null
          display_name?: string | null
          education_country?: string | null
          education_level?: string | null
          expected_graduation?: string | null
          grading_scale?: string | null
          id: string
          onboarding_completed?: boolean
          profile_version?: number
          profile_visibility?: string
          residence_country?: string | null
          school_name?: string | null
          school_program?: string | null
          skills?: string[]
          target_intake?: string
          target_year?: number
          updated_at?: string
        }
        Update: {
          average_grade?: number | null
          bio?: string | null
          citizenship_codes?: string[]
          created_at?: string
          current_grade?: number | null
          date_of_birth?: string | null
          display_name?: string | null
          education_country?: string | null
          education_level?: string | null
          expected_graduation?: string | null
          grading_scale?: string | null
          id?: string
          onboarding_completed?: boolean
          profile_version?: number
          profile_visibility?: string
          residence_country?: string | null
          school_name?: string | null
          school_program?: string | null
          skills?: string[]
          target_intake?: string
          target_year?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_profiles_education_country_fkey"
            columns: ["education_country"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["iso2"]
          },
          {
            foreignKeyName: "student_profiles_residence_country_fkey"
            columns: ["residence_country"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["iso2"]
          },
        ]
      }
      universities: {
        Row: {
          accommodation_info: string | null
          admissions_url: string | null
          city: string | null
          country_code: string
          created_at: string
          description: string | null
          id: string
          institution_type: string | null
          is_public: boolean | null
          last_checked_at: string | null
          last_verified_at: string | null
          living_cost_currency: string | null
          living_cost_estimate_monthly: number | null
          living_cost_is_estimate: boolean
          name: string
          search: unknown
          slug: string
          source_id: string | null
          updated_at: string
          verification_status: Database["public"]["Enums"]["verification_status"]
          website_url: string | null
        }
        Insert: {
          accommodation_info?: string | null
          admissions_url?: string | null
          city?: string | null
          country_code: string
          created_at?: string
          description?: string | null
          id?: string
          institution_type?: string | null
          is_public?: boolean | null
          last_checked_at?: string | null
          last_verified_at?: string | null
          living_cost_currency?: string | null
          living_cost_estimate_monthly?: number | null
          living_cost_is_estimate?: boolean
          name: string
          search?: unknown
          slug: string
          source_id?: string | null
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
          website_url?: string | null
        }
        Update: {
          accommodation_info?: string | null
          admissions_url?: string | null
          city?: string | null
          country_code?: string
          created_at?: string
          description?: string | null
          id?: string
          institution_type?: string | null
          is_public?: boolean | null
          last_checked_at?: string | null
          last_verified_at?: string | null
          living_cost_currency?: string | null
          living_cost_estimate_monthly?: number | null
          living_cost_is_estimate?: boolean
          name?: string
          search?: unknown
          slug?: string
          source_id?: string | null
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "universities_country_code_fkey"
            columns: ["country_code"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["iso2"]
          },
          {
            foreignKeyName: "universities_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
        ]
      }
      user_preferences: {
        Row: {
          created_at: string
          degree_duration_years: unknown
          excluded_university_countries: string[]
          funding_priority: string
          include_partial_funding: boolean
          interface_language: string
          preferred_fields: string[]
          preferred_opportunity_categories: string[]
          preferred_study_language: string
          preferred_university_countries: string[]
          timezone: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          degree_duration_years?: unknown
          excluded_university_countries?: string[]
          funding_priority?: string
          include_partial_funding?: boolean
          interface_language?: string
          preferred_fields?: string[]
          preferred_opportunity_categories?: string[]
          preferred_study_language?: string
          preferred_university_countries?: string[]
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          degree_duration_years?: unknown
          excluded_university_countries?: string[]
          funding_priority?: string
          include_partial_funding?: boolean
          interface_language?: string
          preferred_fields?: string[]
          preferred_opportunity_categories?: string[]
          preferred_study_language?: string
          preferred_university_countries?: string[]
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          granted_at: string
          granted_by: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          granted_at?: string
          granted_by?: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      verification_records: {
        Row: {
          checked_at: string
          checked_by: string | null
          claims_checked: string[]
          confidence: string | null
          evidence_ids: string[]
          id: string
          item_id: string
          item_kind: Database["public"]["Enums"]["item_kind"]
          method: string
          next_review_at: string | null
          policy: string
          reason: string | null
          status: Database["public"]["Enums"]["verification_status"]
          supersedes_id: string | null
        }
        Insert: {
          checked_at?: string
          checked_by?: string | null
          claims_checked?: string[]
          confidence?: string | null
          evidence_ids?: string[]
          id?: string
          item_id: string
          item_kind: Database["public"]["Enums"]["item_kind"]
          method: string
          next_review_at?: string | null
          policy: string
          reason?: string | null
          status: Database["public"]["Enums"]["verification_status"]
          supersedes_id?: string | null
        }
        Update: {
          checked_at?: string
          checked_by?: string | null
          claims_checked?: string[]
          confidence?: string | null
          evidence_ids?: string[]
          id?: string
          item_id?: string
          item_kind?: Database["public"]["Enums"]["item_kind"]
          method?: string
          next_review_at?: string | null
          policy?: string
          reason?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
          supersedes_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "verification_records_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "verification_records"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_reports: {
        Row: {
          delivery_status: Database["public"]["Enums"]["delivery_state"]
          generated_at: string
          id: string
          is_preview: boolean
          language: string
          period_key: string
          read_at: string | null
          summary: Json
          template_version: string
          user_id: string
          week_end: string
          week_start: string
        }
        Insert: {
          delivery_status?: Database["public"]["Enums"]["delivery_state"]
          generated_at?: string
          id?: string
          is_preview?: boolean
          language?: string
          period_key: string
          read_at?: string | null
          summary: Json
          template_version: string
          user_id: string
          week_end: string
          week_start: string
        }
        Update: {
          delivery_status?: Database["public"]["Enums"]["delivery_state"]
          generated_at?: string
          id?: string
          is_preview?: boolean
          language?: string
          period_key?: string
          read_at?: string | null
          summary?: Json
          template_version?: string
          user_id?: string
          week_end?: string
          week_start?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_jobs: {
        Args: { p_limit: number }
        Returns: {
          attempts: number
          created_at: string
          finished_at: string | null
          id: string
          idempotency_key: string | null
          kind: string
          last_error: string | null
          locked_at: string | null
          max_attempts: number
          payload: Json
          run_after: string
          state: Database["public"]["Enums"]["job_state"]
        }[]
        SetofOptions: {
          from: "*"
          to: "jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      has_role: {
        Args: { r: Database["public"]["Enums"]["app_role"] }
        Returns: boolean
      }
      rate_limit_hit: {
        Args: { p_bucket: string; p_limit: number; p_window_seconds: number }
        Returns: boolean
      }
    }
    Enums: {
      access_method: "api" | "rss" | "atom" | "html"
      app_role: "student" | "verifier" | "admin"
      application_status:
        | "discovered"
        | "interested"
        | "planning"
        | "preparing"
        | "submitted"
        | "under_review"
        | "interview"
        | "accepted"
        | "rejected"
        | "waitlisted"
        | "withdrawn"
      cost_component:
        | "tuition"
        | "mandatory_fees"
        | "accommodation"
        | "meals"
        | "living_stipend"
        | "travel"
        | "insurance"
        | "books"
        | "application_fee"
      coverage_type:
        | "full"
        | "fixed_amount"
        | "percentage"
        | "not_covered"
        | "unknown"
      delivery_mode: "in_person" | "online" | "hybrid" | "unknown"
      delivery_state:
        | "pending"
        | "scheduled"
        | "sent"
        | "delivered"
        | "failed"
        | "suppressed"
        | "skipped"
      eligibility_outcome:
        | "eligible"
        | "likely_eligible"
        | "potentially_eligible"
        | "ineligible"
        | "insufficient_data"
        | "needs_review"
      formal_availability:
        | "formal"
        | "individually_selectable"
        | "electives_only"
        | "not_confirmed"
      funding_type:
        | "full_ride"
        | "full_tuition"
        | "partial"
        | "stipend_only"
        | "fee_waiver"
        | "self_funded"
        | "other"
        | "unknown"
      item_kind: "university" | "program" | "scholarship" | "opportunity"
      job_state: "queued" | "running" | "succeeded" | "failed" | "dead"
      notification_channel: "in_app" | "email" | "web_push"
      program_component_type:
        | "major"
        | "minor"
        | "double_major"
        | "concentration"
        | "specialization"
        | "track"
        | "elective"
      source_authority:
        | "official_primary"
        | "official_partner"
        | "trusted_secondary"
        | "community"
        | "unknown"
      source_type:
        | "government"
        | "university"
        | "scholarship_provider"
        | "international_organization"
        | "nonprofit"
        | "employer"
        | "secondary_listing"
        | "other"
      university_category: "dream" | "target" | "realistic" | "undecided"
      verification_status:
        | "discovered"
        | "unverified"
        | "needs_review"
        | "verified"
        | "updated"
        | "expired"
        | "rejected"
        | "source_unavailable"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      access_method: ["api", "rss", "atom", "html"],
      app_role: ["student", "verifier", "admin"],
      application_status: [
        "discovered",
        "interested",
        "planning",
        "preparing",
        "submitted",
        "under_review",
        "interview",
        "accepted",
        "rejected",
        "waitlisted",
        "withdrawn",
      ],
      cost_component: [
        "tuition",
        "mandatory_fees",
        "accommodation",
        "meals",
        "living_stipend",
        "travel",
        "insurance",
        "books",
        "application_fee",
      ],
      coverage_type: [
        "full",
        "fixed_amount",
        "percentage",
        "not_covered",
        "unknown",
      ],
      delivery_mode: ["in_person", "online", "hybrid", "unknown"],
      delivery_state: [
        "pending",
        "scheduled",
        "sent",
        "delivered",
        "failed",
        "suppressed",
        "skipped",
      ],
      eligibility_outcome: [
        "eligible",
        "likely_eligible",
        "potentially_eligible",
        "ineligible",
        "insufficient_data",
        "needs_review",
      ],
      formal_availability: [
        "formal",
        "individually_selectable",
        "electives_only",
        "not_confirmed",
      ],
      funding_type: [
        "full_ride",
        "full_tuition",
        "partial",
        "stipend_only",
        "fee_waiver",
        "self_funded",
        "other",
        "unknown",
      ],
      item_kind: ["university", "program", "scholarship", "opportunity"],
      job_state: ["queued", "running", "succeeded", "failed", "dead"],
      notification_channel: ["in_app", "email", "web_push"],
      program_component_type: [
        "major",
        "minor",
        "double_major",
        "concentration",
        "specialization",
        "track",
        "elective",
      ],
      source_authority: [
        "official_primary",
        "official_partner",
        "trusted_secondary",
        "community",
        "unknown",
      ],
      source_type: [
        "government",
        "university",
        "scholarship_provider",
        "international_organization",
        "nonprofit",
        "employer",
        "secondary_listing",
        "other",
      ],
      university_category: ["dream", "target", "realistic", "undecided"],
      verification_status: [
        "discovered",
        "unverified",
        "needs_review",
        "verified",
        "updated",
        "expired",
        "rejected",
        "source_unavailable",
      ],
    },
  },
} as const
