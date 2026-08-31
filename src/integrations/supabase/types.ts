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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      alerts: {
        Row: {
          created_at: string
          dedupe_key: string | null
          id: string
          kind: string
          level: string
          message: string
          mine_id: string
          status: string
          updated_at: string
          violation_id: string | null
        }
        Insert: {
          created_at?: string
          dedupe_key?: string | null
          id?: string
          kind?: string
          level?: string
          message: string
          mine_id: string
          status?: string
          updated_at?: string
          violation_id?: string | null
        }
        Update: {
          created_at?: string
          dedupe_key?: string | null
          id?: string
          kind?: string
          level?: string
          message?: string
          mine_id?: string
          status?: string
          updated_at?: string
          violation_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "alerts_mine_id_fkey"
            columns: ["mine_id"]
            isOneToOne: false
            referencedRelation: "mines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerts_violation_id_fkey"
            columns: ["violation_id"]
            isOneToOne: false
            referencedRelation: "violations"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_requests: {
        Row: {
          created_at: string
          current_step: number
          id: string
          mine_id: string | null
          related_id: string
          related_type: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          current_step?: number
          id?: string
          mine_id?: string | null
          related_id: string
          related_type: string
          status?: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_step?: number
          id?: string
          mine_id?: string | null
          related_id?: string
          related_type?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_requests_mine_id_fkey"
            columns: ["mine_id"]
            isOneToOne: false
            referencedRelation: "mines"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_steps: {
        Row: {
          actioned_at: string | null
          approval_request_id: string
          approver_role: string
          comment: string | null
          created_at: string
          id: string
          status: string
          step_order: number
        }
        Insert: {
          actioned_at?: string | null
          approval_request_id: string
          approver_role: string
          comment?: string | null
          created_at?: string
          id?: string
          status?: string
          step_order: number
        }
        Update: {
          actioned_at?: string | null
          approval_request_id?: string
          approver_role?: string
          comment?: string | null
          created_at?: string
          id?: string
          status?: string
          step_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "approval_steps_approval_request_id_fkey"
            columns: ["approval_request_id"]
            isOneToOne: false
            referencedRelation: "approval_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor: string
          created_at: string
          hash: string
          id: string
          mine_id: string
        }
        Insert: {
          action: string
          actor?: string
          created_at?: string
          hash: string
          id?: string
          mine_id: string
        }
        Update: {
          action?: string
          actor?: string
          created_at?: string
          hash?: string
          id?: string
          mine_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_mine_id_fkey"
            columns: ["mine_id"]
            isOneToOne: false
            referencedRelation: "mines"
            referencedColumns: ["id"]
          },
        ]
      }
      contractor_mine_links: {
        Row: {
          blacklisted: boolean
          contractor_id: string
          created_at: string
          id: string
          mine_id: string
        }
        Insert: {
          blacklisted?: boolean
          contractor_id: string
          created_at?: string
          id?: string
          mine_id: string
        }
        Update: {
          blacklisted?: boolean
          contractor_id?: string
          created_at?: string
          id?: string
          mine_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contractor_mine_links_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contractor_mine_links_mine_id_fkey"
            columns: ["mine_id"]
            isOneToOne: false
            referencedRelation: "mines"
            referencedColumns: ["id"]
          },
        ]
      }
      contractors: {
        Row: {
          created_at: string
          id: string
          name: string
          since: string | null
          status: string
          trade: string
        }
        Insert: {
          created_at?: string
          id: string
          name: string
          since?: string | null
          status?: string
          trade?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          since?: string | null
          status?: string
          trade?: string
        }
        Relationships: []
      }
      corrective_actions: {
        Row: {
          created_at: string
          description: string
          due_date: string
          id: string
          status: string
          violation_id: string
        }
        Insert: {
          created_at?: string
          description?: string
          due_date: string
          id?: string
          status?: string
          violation_id: string
        }
        Update: {
          created_at?: string
          description?: string
          due_date?: string
          id?: string
          status?: string
          violation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "corrective_actions_violation_id_fkey"
            columns: ["violation_id"]
            isOneToOne: false
            referencedRelation: "violations"
            referencedColumns: ["id"]
          },
        ]
      }
      dmf_funds: {
        Row: {
          allocated_amount: number
          created_at: string
          id: string
          period: string
          subsidiary_name: string
          utilized_amount: number
        }
        Insert: {
          allocated_amount?: number
          created_at?: string
          id?: string
          period: string
          subsidiary_name: string
          utilized_amount?: number
        }
        Update: {
          allocated_amount?: number
          created_at?: string
          id?: string
          period?: string
          subsidiary_name?: string
          utilized_amount?: number
        }
        Relationships: []
      }
      documents: {
        Row: {
          category: string
          code: string
          content: string | null
          created_at: string
          id: string
          issued_on: string
          issuer: string
          keywords: string[]
          source: string | null
          summary: string
          title: string
        }
        Insert: {
          category: string
          code: string
          content?: string | null
          created_at?: string
          id?: string
          issued_on: string
          issuer?: string
          keywords?: string[]
          source?: string | null
          summary: string
          title: string
        }
        Update: {
          category?: string
          code?: string
          content?: string | null
          created_at?: string
          id?: string
          issued_on?: string
          issuer?: string
          keywords?: string[]
          source?: string | null
          summary?: string
          title?: string
        }
        Relationships: []
      }
      grievances: {
        Row: {
          category: string
          created_at: string
          description: string
          id: string
          is_anonymous: boolean
          mine_id: string
          resolution_note: string | null
          sla_deadline: string
          status: string
          updated_at: string
        }
        Insert: {
          category: string
          created_at?: string
          description?: string
          id?: string
          is_anonymous?: boolean
          mine_id: string
          resolution_note?: string | null
          sla_deadline?: string
          status?: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          id?: string
          is_anonymous?: boolean
          mine_id?: string
          resolution_note?: string | null
          sla_deadline?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "grievances_mine_id_fkey"
            columns: ["mine_id"]
            isOneToOne: false
            referencedRelation: "mines"
            referencedColumns: ["id"]
          },
        ]
      }
      mines: {
        Row: {
          created_at: string
          district: string
          id: string
          last_inspection_date: string | null
          lat: number
          lng: number
          name: string
          operator: string
          state: string
        }
        Insert: {
          created_at?: string
          district?: string
          id: string
          last_inspection_date?: string | null
          lat: number
          lng: number
          name: string
          operator?: string
          state: string
        }
        Update: {
          created_at?: string
          district?: string
          id?: string
          last_inspection_date?: string | null
          lat?: number
          lng?: number
          name?: string
          operator?: string
          state?: string
        }
        Relationships: []
      }
      violations: {
        Row: {
          category: string
          contractor_id: string | null
          created_at: string
          description: string
          geotag: string | null
          id: string
          mine_id: string
          photo: boolean
          severity: string
          status: string
        }
        Insert: {
          category: string
          contractor_id?: string | null
          created_at?: string
          description?: string
          geotag?: string | null
          id?: string
          mine_id: string
          photo?: boolean
          severity: string
          status?: string
        }
        Update: {
          category?: string
          contractor_id?: string | null
          created_at?: string
          description?: string
          geotag?: string | null
          id?: string
          mine_id?: string
          photo?: boolean
          severity?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "violations_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "violations_mine_id_fkey"
            columns: ["mine_id"]
            isOneToOne: false
            referencedRelation: "mines"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
