export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      alert_settings: {
        Row: {
          down_after_minutes: number;
          notify_device_down: boolean;
          notify_low_stock: boolean;
          sms_numbers: string[];
          tenant_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          down_after_minutes?: number;
          notify_device_down?: boolean;
          notify_low_stock?: boolean;
          sms_numbers?: string[];
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          down_after_minutes?: number;
          notify_device_down?: boolean;
          notify_low_stock?: boolean;
          sms_numbers?: string[];
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "alert_settings_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: true;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_logs: {
        Row: {
          action: string;
          actor_email: string | null;
          actor_id: string | null;
          actor_role: string | null;
          created_at: string;
          description: string;
          id: string;
          metadata: Json | null;
          resource_id: string | null;
          resource_type: string;
          tenant_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_email?: string | null;
          actor_id?: string | null;
          actor_role?: string | null;
          created_at?: string;
          description: string;
          id?: string;
          metadata?: Json | null;
          resource_id?: string | null;
          resource_type: string;
          tenant_id?: string | null;
        };
        Update: {
          action?: string;
          actor_email?: string | null;
          actor_id?: string | null;
          actor_role?: string | null;
          created_at?: string;
          description?: string;
          id?: string;
          metadata?: Json | null;
          resource_id?: string | null;
          resource_type?: string;
          tenant_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "audit_logs_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      auth_login_attempts: {
        Row: {
          attempted_at: string;
          email_hash: string;
          id: number;
          ip_hash: string;
          succeeded: boolean;
        };
        ComputedFields: never;
        Insert: {
          attempted_at?: string;
          email_hash: string;
          id?: number;
          ip_hash: string;
          succeeded: boolean;
        };
        Update: {
          attempted_at?: string;
          email_hash?: string;
          id?: number;
          ip_hash?: string;
          succeeded?: boolean;
        };
        Relationships: [];
      };
      automation_execution_log: {
        Row: {
          evidence: NonNullable<Json>;
          executed_at: string;
          id: string;
          message: string | null;
          rule_id: string;
          status: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          evidence?: NonNullable<Json>;
          executed_at?: string;
          id?: string;
          message?: string | null;
          rule_id: string;
          status: string;
          tenant_id: string;
        };
        Update: {
          evidence?: NonNullable<Json>;
          executed_at?: string;
          id?: string;
          message?: string | null;
          rule_id?: string;
          status?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "automation_execution_log_rule_id_fkey";
            columns: ["rule_id"];
            isOneToOne: false;
            referencedRelation: "tenant_automation_rules";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "automation_execution_log_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      captive_portals: {
        Row: {
          animation: string;
          background_url: string | null;
          enable_otp: boolean | null;
          enable_voucher: boolean | null;
          id: string;
          layout: string;
          logo_url: string | null;
          post_login_url: string | null;
          primary_color: string | null;
          tenant_id: string;
          terms_text: string | null;
          theme: string;
          updated_at: string;
          welcome_text: string | null;
        };
        ComputedFields: never;
        Insert: {
          animation?: string;
          background_url?: string | null;
          enable_otp?: boolean | null;
          enable_voucher?: boolean | null;
          id?: string;
          layout?: string;
          logo_url?: string | null;
          post_login_url?: string | null;
          primary_color?: string | null;
          tenant_id: string;
          terms_text?: string | null;
          theme?: string;
          updated_at?: string;
          welcome_text?: string | null;
        };
        Update: {
          animation?: string;
          background_url?: string | null;
          enable_otp?: boolean | null;
          enable_voucher?: boolean | null;
          id?: string;
          layout?: string;
          logo_url?: string | null;
          post_login_url?: string | null;
          primary_color?: string | null;
          tenant_id?: string;
          terms_text?: string | null;
          theme?: string;
          updated_at?: string;
          welcome_text?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "captive_portals_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: true;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      customer_announcement_reads: {
        Row: {
          announcement_id: string;
          customer_id: string;
          read_at: string;
        };
        ComputedFields: never;
        Insert: {
          announcement_id: string;
          customer_id: string;
          read_at?: string;
        };
        Update: {
          announcement_id?: string;
          customer_id?: string;
          read_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customer_announcement_reads_announcement_id_fkey";
            columns: ["announcement_id"];
            isOneToOne: false;
            referencedRelation: "customer_announcements";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customer_announcement_reads_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
        ];
      };
      customer_announcements: {
        Row: {
          active: boolean;
          body: string;
          created_at: string;
          created_by: string | null;
          customer_id: string | null;
          ends_at: string | null;
          id: string;
          starts_at: string;
          tenant_id: string | null;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          body: string;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string | null;
          ends_at?: string | null;
          id?: string;
          starts_at?: string;
          tenant_id?: string | null;
          title: string;
        };
        Update: {
          active?: boolean;
          body?: string;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string | null;
          ends_at?: string | null;
          id?: string;
          starts_at?: string;
          tenant_id?: string | null;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customer_announcements_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customer_announcements_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      customer_invoices: {
        Row: {
          amount: number;
          created_at: string;
          customer_id: string;
          due_at: string;
          duration_unit: string;
          duration_value: number;
          id: string;
          invoice_number: string;
          issued_at: string;
          package_id: string;
          package_name: string;
          paid_at: string | null;
          payment_id: string | null;
          service_period_end: string;
          service_period_start: string;
          status: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          customer_id: string;
          due_at: string;
          duration_unit: string;
          duration_value: number;
          id?: string;
          invoice_number: string;
          issued_at?: string;
          package_id: string;
          package_name: string;
          paid_at?: string | null;
          payment_id?: string | null;
          service_period_end: string;
          service_period_start: string;
          status?: string;
          tenant_id: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          customer_id?: string;
          due_at?: string;
          duration_unit?: string;
          duration_value?: number;
          id?: string;
          invoice_number?: string;
          issued_at?: string;
          package_id?: string;
          package_name?: string;
          paid_at?: string | null;
          payment_id?: string | null;
          service_period_end?: string;
          service_period_start?: string;
          status?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customer_invoices_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customer_invoices_package_id_fkey";
            columns: ["package_id"];
            isOneToOne: false;
            referencedRelation: "packages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customer_invoices_payment_id_fkey";
            columns: ["payment_id"];
            isOneToOne: false;
            referencedRelation: "payments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customer_invoices_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      customers: {
        Row: {
          created_at: string;
          customer_type: string;
          data_used_bytes: number;
          download_bps: number;
          email: string | null;
          expires_at: string | null;
          full_name: string | null;
          id: string;
          last_ip: string | null;
          last_mac: string | null;
          last_router_id: string | null;
          last_seen_at: string | null;
          package_id: string | null;
          phone: string | null;
          pppoe_password: string | null;
          pppoe_username: string | null;
          router_id: string | null;
          static_ip: string | null;
          status: string;
          tenant_id: string;
          upload_bps: number;
          usage_bytes_in: number;
          usage_bytes_out: number;
          usage_session_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          customer_type?: string;
          data_used_bytes?: number;
          download_bps?: number;
          email?: string | null;
          expires_at?: string | null;
          full_name?: string | null;
          id?: string;
          last_ip?: string | null;
          last_mac?: string | null;
          last_router_id?: string | null;
          last_seen_at?: string | null;
          package_id?: string | null;
          phone?: string | null;
          pppoe_password?: string | null;
          pppoe_username?: string | null;
          router_id?: string | null;
          static_ip?: string | null;
          status?: string;
          tenant_id: string;
          upload_bps?: number;
          usage_bytes_in?: number;
          usage_bytes_out?: number;
          usage_session_id?: string | null;
        };
        Update: {
          created_at?: string;
          customer_type?: string;
          data_used_bytes?: number;
          download_bps?: number;
          email?: string | null;
          expires_at?: string | null;
          full_name?: string | null;
          id?: string;
          last_ip?: string | null;
          last_mac?: string | null;
          last_router_id?: string | null;
          last_seen_at?: string | null;
          package_id?: string | null;
          phone?: string | null;
          pppoe_password?: string | null;
          pppoe_username?: string | null;
          router_id?: string | null;
          static_ip?: string | null;
          status?: string;
          tenant_id?: string;
          upload_bps?: number;
          usage_bytes_in?: number;
          usage_bytes_out?: number;
          usage_session_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "customers_last_router_id_fkey";
            columns: ["last_router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customers_package_id_fkey";
            columns: ["package_id"];
            isOneToOne: false;
            referencedRelation: "packages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customers_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customers_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      direct_mpesa_transactions: {
        Row: {
          amount: number;
          bill_ref_number: string | null;
          created_at: string;
          customer_id: string | null;
          first_name: string | null;
          id: string;
          last_name: string | null;
          middle_name: string | null;
          payment_id: string | null;
          phone: string | null;
          raw_payload: NonNullable<Json>;
          reviewed_at: string | null;
          reviewed_by: string | null;
          shortcode: string;
          status: string;
          suggested_customer_id: string | null;
          tenant_id: string;
          transaction_id: string;
          transaction_time: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          bill_ref_number?: string | null;
          created_at?: string;
          customer_id?: string | null;
          first_name?: string | null;
          id?: string;
          last_name?: string | null;
          middle_name?: string | null;
          payment_id?: string | null;
          phone?: string | null;
          raw_payload: NonNullable<Json>;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          shortcode: string;
          status?: string;
          suggested_customer_id?: string | null;
          tenant_id: string;
          transaction_id: string;
          transaction_time: string;
        };
        Update: {
          amount?: number;
          bill_ref_number?: string | null;
          created_at?: string;
          customer_id?: string | null;
          first_name?: string | null;
          id?: string;
          last_name?: string | null;
          middle_name?: string | null;
          payment_id?: string | null;
          phone?: string | null;
          raw_payload?: NonNullable<Json>;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          shortcode?: string;
          status?: string;
          suggested_customer_id?: string | null;
          tenant_id?: string;
          transaction_id?: string;
          transaction_time?: string;
        };
        Relationships: [
          {
            foreignKeyName: "direct_mpesa_transactions_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "direct_mpesa_transactions_payment_id_fkey";
            columns: ["payment_id"];
            isOneToOne: false;
            referencedRelation: "payments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "direct_mpesa_transactions_suggested_customer_id_fkey";
            columns: ["suggested_customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "direct_mpesa_transactions_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      hotspot_payment_session_samples: {
        Row: {
          connected_seconds: number;
          id: string;
          mac: string;
          observed_at: string;
          payment_id: string;
          router_id: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          connected_seconds: number;
          id?: string;
          mac: string;
          observed_at?: string;
          payment_id: string;
          router_id: string;
          tenant_id: string;
        };
        Update: {
          connected_seconds?: number;
          id?: string;
          mac?: string;
          observed_at?: string;
          payment_id?: string;
          router_id?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "hotspot_payment_session_samples_payment_id_fkey";
            columns: ["payment_id"];
            isOneToOne: false;
            referencedRelation: "payments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "hotspot_payment_session_samples_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "hotspot_payment_session_samples_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      hotspot_payment_sessions: {
        Row: {
          active: boolean;
          completed_seconds: number;
          connected_seconds: number;
          id: string;
          last_active_at: string;
          last_router_uptime_seconds: number;
          mac: string;
          payment_id: string;
          router_id: string;
          tenant_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          completed_seconds?: number;
          connected_seconds?: number;
          id?: string;
          last_active_at?: string;
          last_router_uptime_seconds?: number;
          mac: string;
          payment_id: string;
          router_id: string;
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          completed_seconds?: number;
          connected_seconds?: number;
          id?: string;
          last_active_at?: string;
          last_router_uptime_seconds?: number;
          mac?: string;
          payment_id?: string;
          router_id?: string;
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "hotspot_payment_sessions_payment_id_fkey";
            columns: ["payment_id"];
            isOneToOne: false;
            referencedRelation: "payments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "hotspot_payment_sessions_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "hotspot_payment_sessions_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      hotspot_recovery_batches: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          outage_ended_at: string;
          outage_started_at: string;
          reason: string;
          recovery_mode: string;
          router_id: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          outage_ended_at: string;
          outage_started_at: string;
          reason: string;
          recovery_mode: string;
          router_id: string;
          tenant_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          outage_ended_at?: string;
          outage_started_at?: string;
          reason?: string;
          recovery_mode?: string;
          router_id?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "hotspot_recovery_batches_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "hotspot_recovery_batches_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      hotspot_recovery_items: {
        Row: {
          batch_id: string;
          connected_seconds: number;
          created_at: string;
          estimated: boolean;
          id: string;
          new_expires_at: string;
          notified_at: string | null;
          payment_id: string;
          previous_expires_at: string;
          restored_seconds: number;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          batch_id: string;
          connected_seconds: number;
          created_at?: string;
          estimated?: boolean;
          id?: string;
          new_expires_at: string;
          notified_at?: string | null;
          payment_id: string;
          previous_expires_at: string;
          restored_seconds: number;
          tenant_id: string;
        };
        Update: {
          batch_id?: string;
          connected_seconds?: number;
          created_at?: string;
          estimated?: boolean;
          id?: string;
          new_expires_at?: string;
          notified_at?: string | null;
          payment_id?: string;
          previous_expires_at?: string;
          restored_seconds?: number;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "hotspot_recovery_items_batch_id_fkey";
            columns: ["batch_id"];
            isOneToOne: false;
            referencedRelation: "hotspot_recovery_batches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "hotspot_recovery_items_payment_id_fkey";
            columns: ["payment_id"];
            isOneToOne: true;
            referencedRelation: "payments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "hotspot_recovery_items_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_alerts: {
        Row: {
          created_at: string;
          device_id: string | null;
          id: number;
          item_id: string | null;
          kind: string;
          message: string;
          router_id: string | null;
          sms_error: string | null;
          sms_sent_at: string | null;
          sms_status: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          device_id?: string | null;
          id?: never;
          item_id?: string | null;
          kind: string;
          message: string;
          router_id?: string | null;
          sms_error?: string | null;
          sms_sent_at?: string | null;
          sms_status?: string;
          tenant_id: string;
        };
        Update: {
          created_at?: string;
          device_id?: string | null;
          id?: never;
          item_id?: string | null;
          kind?: string;
          message?: string;
          router_id?: string | null;
          sms_error?: string | null;
          sms_sent_at?: string | null;
          sms_status?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_alerts_device_id_fkey";
            columns: ["device_id"];
            isOneToOne: false;
            referencedRelation: "inventory_devices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_alerts_item_id_fkey";
            columns: ["item_id"];
            isOneToOne: false;
            referencedRelation: "inventory_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_alerts_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_alerts_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_device_events: {
        Row: {
          at: string;
          device_id: string;
          event: string;
          id: number;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          at?: string;
          device_id: string;
          event: string;
          id?: never;
          tenant_id: string;
        };
        Update: {
          at?: string;
          device_id?: string;
          event?: string;
          id?: never;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_device_events_device_id_fkey";
            columns: ["device_id"];
            isOneToOne: false;
            referencedRelation: "inventory_devices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_device_events_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_devices: {
        Row: {
          alerted_at: string | null;
          brand: string | null;
          category: string;
          created_at: string;
          customer_id: string | null;
          id: string;
          ip_address: string | null;
          item_id: string | null;
          last_checked_at: string | null;
          last_seen_at: string | null;
          latency_ms: number | null;
          location: string | null;
          loss_pct: number | null;
          mac_address: string | null;
          model: string | null;
          monitor_enabled: boolean;
          monitor_router_id: string | null;
          name: string;
          notes: string | null;
          online: boolean | null;
          serial_number: string | null;
          status: string;
          status_changed_at: string | null;
          tenant_id: string;
          updated_at: string;
          warranty_expires_on: string | null;
        };
        ComputedFields: never;
        Insert: {
          alerted_at?: string | null;
          brand?: string | null;
          category: string;
          created_at?: string;
          customer_id?: string | null;
          id?: string;
          ip_address?: string | null;
          item_id?: string | null;
          last_checked_at?: string | null;
          last_seen_at?: string | null;
          latency_ms?: number | null;
          location?: string | null;
          loss_pct?: number | null;
          mac_address?: string | null;
          model?: string | null;
          monitor_enabled?: boolean;
          monitor_router_id?: string | null;
          name: string;
          notes?: string | null;
          online?: boolean | null;
          serial_number?: string | null;
          status?: string;
          status_changed_at?: string | null;
          tenant_id: string;
          updated_at?: string;
          warranty_expires_on?: string | null;
        };
        Update: {
          alerted_at?: string | null;
          brand?: string | null;
          category?: string;
          created_at?: string;
          customer_id?: string | null;
          id?: string;
          ip_address?: string | null;
          item_id?: string | null;
          last_checked_at?: string | null;
          last_seen_at?: string | null;
          latency_ms?: number | null;
          location?: string | null;
          loss_pct?: number | null;
          mac_address?: string | null;
          model?: string | null;
          monitor_enabled?: boolean;
          monitor_router_id?: string | null;
          name?: string;
          notes?: string | null;
          online?: boolean | null;
          serial_number?: string | null;
          status?: string;
          status_changed_at?: string | null;
          tenant_id?: string;
          updated_at?: string;
          warranty_expires_on?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_devices_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_devices_item_id_fkey";
            columns: ["item_id"];
            isOneToOne: false;
            referencedRelation: "inventory_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_devices_monitor_router_id_fkey";
            columns: ["monitor_router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_devices_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_items: {
        Row: {
          brand: string | null;
          category: string;
          created_at: string;
          id: string;
          model: string | null;
          name: string;
          notes: string | null;
          quantity: number;
          reorder_level: number;
          tenant_id: string;
          unit: string;
          unit_cost: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          brand?: string | null;
          category: string;
          created_at?: string;
          id?: string;
          model?: string | null;
          name: string;
          notes?: string | null;
          quantity?: number;
          reorder_level?: number;
          tenant_id: string;
          unit?: string;
          unit_cost?: number | null;
          updated_at?: string;
        };
        Update: {
          brand?: string | null;
          category?: string;
          created_at?: string;
          id?: string;
          model?: string | null;
          name?: string;
          notes?: string | null;
          quantity?: number;
          reorder_level?: number;
          tenant_id?: string;
          unit?: string;
          unit_cost?: number | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_items_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      mood_boost_content: {
        Row: {
          campaign_enabled: boolean;
          campaign_tag: string;
          caption: string;
          category: string;
          country_code: string;
          created_at: string;
          created_by: string | null;
          expires_at: string | null;
          generation_day: string | null;
          id: string;
          image_url: string | null;
          language: string;
          moderated_at: string | null;
          moderation_result: Json | null;
          moderation_status: string;
          original_caption: string | null;
          published_at: string | null;
          relevance_score: number;
          reviewed_by: string | null;
          source_reference: string | null;
          source_topic: string | null;
          source_topic_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          campaign_enabled?: boolean;
          campaign_tag?: string;
          caption: string;
          category: string;
          country_code: string;
          created_at?: string;
          created_by?: string | null;
          expires_at?: string | null;
          generation_day?: string | null;
          id?: string;
          image_url?: string | null;
          language: string;
          moderated_at?: string | null;
          moderation_result?: Json | null;
          moderation_status?: string;
          original_caption?: string | null;
          published_at?: string | null;
          relevance_score?: number;
          reviewed_by?: string | null;
          source_reference?: string | null;
          source_topic?: string | null;
          source_topic_id?: string | null;
        };
        Update: {
          campaign_enabled?: boolean;
          campaign_tag?: string;
          caption?: string;
          category?: string;
          country_code?: string;
          created_at?: string;
          created_by?: string | null;
          expires_at?: string | null;
          generation_day?: string | null;
          id?: string;
          image_url?: string | null;
          language?: string;
          moderated_at?: string | null;
          moderation_result?: Json | null;
          moderation_status?: string;
          original_caption?: string | null;
          published_at?: string | null;
          relevance_score?: number;
          reviewed_by?: string | null;
          source_reference?: string | null;
          source_topic?: string | null;
          source_topic_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "mood_boost_content_source_topic_id_fkey";
            columns: ["source_topic_id"];
            isOneToOne: false;
            referencedRelation: "mood_boost_topics";
            referencedColumns: ["id"];
          },
        ];
      };
      mood_boost_feedback: {
        Row: {
          category: string | null;
          content_id: string;
          created_at: string;
          feedback_type: string;
          id: string;
          tenant_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          category?: string | null;
          content_id: string;
          created_at?: string;
          feedback_type: string;
          id?: string;
          tenant_id: string;
          user_id: string;
        };
        Update: {
          category?: string | null;
          content_id?: string;
          created_at?: string;
          feedback_type?: string;
          id?: string;
          tenant_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "mood_boost_feedback_content_id_fkey";
            columns: ["content_id"];
            isOneToOne: false;
            referencedRelation: "mood_boost_content";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "mood_boost_feedback_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      mood_boost_history: {
        Row: {
          content_id: string;
          id: string;
          tenant_id: string;
          user_id: string;
          viewed_at: string;
        };
        ComputedFields: never;
        Insert: {
          content_id: string;
          id?: string;
          tenant_id: string;
          user_id: string;
          viewed_at?: string;
        };
        Update: {
          content_id?: string;
          id?: string;
          tenant_id?: string;
          user_id?: string;
          viewed_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "mood_boost_history_content_id_fkey";
            columns: ["content_id"];
            isOneToOne: false;
            referencedRelation: "mood_boost_content";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "mood_boost_history_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      mood_boost_platform_settings: {
        Row: {
          enabled: boolean;
          id: boolean;
          last_run_at: string | null;
          refresh_interval_hours: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          enabled?: boolean;
          id?: boolean;
          last_run_at?: string | null;
          refresh_interval_hours?: number;
          updated_at?: string;
        };
        Update: {
          enabled?: boolean;
          id?: boolean;
          last_run_at?: string | null;
          refresh_interval_hours?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      mood_boost_settings: {
        Row: {
          categories: string[];
          content_frequency: string;
          contextual_humour_enabled: boolean;
          country_code: string;
          enabled: boolean;
          primary_language: string;
          secondary_language: string | null;
          show_isp_humour: boolean;
          show_trending: boolean;
          sound_enabled: boolean;
          tenant_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          categories?: string[];
          content_frequency?: string;
          contextual_humour_enabled?: boolean;
          country_code?: string;
          enabled?: boolean;
          primary_language?: string;
          secondary_language?: string | null;
          show_isp_humour?: boolean;
          show_trending?: boolean;
          sound_enabled?: boolean;
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          categories?: string[];
          content_frequency?: string;
          contextual_humour_enabled?: boolean;
          country_code?: string;
          enabled?: boolean;
          primary_language?: string;
          secondary_language?: string | null;
          show_isp_humour?: boolean;
          show_trending?: boolean;
          sound_enabled?: boolean;
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "mood_boost_settings_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: true;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      mood_boost_topics: {
        Row: {
          country_code: string;
          created_at: string;
          created_by: string | null;
          discovered_at: string;
          expires_at: string | null;
          id: string;
          language: string;
          relevance_score: number;
          reviewed_by: string | null;
          safety_confirmed: boolean;
          source: string;
          source_reference: string;
          status: string;
          topic: string;
        };
        ComputedFields: never;
        Insert: {
          country_code: string;
          created_at?: string;
          created_by?: string | null;
          discovered_at?: string;
          expires_at?: string | null;
          id?: string;
          language: string;
          relevance_score?: number;
          reviewed_by?: string | null;
          safety_confirmed?: boolean;
          source: string;
          source_reference: string;
          status?: string;
          topic: string;
        };
        Update: {
          country_code?: string;
          created_at?: string;
          created_by?: string | null;
          discovered_at?: string;
          expires_at?: string | null;
          id?: string;
          language?: string;
          relevance_score?: number;
          reviewed_by?: string | null;
          safety_confirmed?: boolean;
          source?: string;
          source_reference?: string;
          status?: string;
          topic?: string;
        };
        Relationships: [];
      };
      mood_boost_user_preferences: {
        Row: {
          hidden_categories: string[];
          tenant_id: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          hidden_categories?: string[];
          tenant_id: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          hidden_categories?: string[];
          tenant_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "mood_boost_user_preferences_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      omada_authorization_jobs: {
        Row: {
          ap_mac: string | null;
          attempts: number;
          authorized_at: string | null;
          client_mac: string;
          context_kind: string;
          created_at: string;
          gateway_mac: string | null;
          id: string;
          last_error: string | null;
          next_attempt_at: string;
          payment_id: string;
          radio_id: string | null;
          redirect_url: string | null;
          router_id: string;
          site_name: string;
          ssid_name: string | null;
          status: string;
          tenant_id: string;
          updated_at: string;
          vlan_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          ap_mac?: string | null;
          attempts?: number;
          authorized_at?: string | null;
          client_mac: string;
          context_kind: string;
          created_at?: string;
          gateway_mac?: string | null;
          id?: string;
          last_error?: string | null;
          next_attempt_at?: string;
          payment_id: string;
          radio_id?: string | null;
          redirect_url?: string | null;
          router_id: string;
          site_name: string;
          ssid_name?: string | null;
          status?: string;
          tenant_id: string;
          updated_at?: string;
          vlan_id?: string | null;
        };
        Update: {
          ap_mac?: string | null;
          attempts?: number;
          authorized_at?: string | null;
          client_mac?: string;
          context_kind?: string;
          created_at?: string;
          gateway_mac?: string | null;
          id?: string;
          last_error?: string | null;
          next_attempt_at?: string;
          payment_id?: string;
          radio_id?: string | null;
          redirect_url?: string | null;
          router_id?: string;
          site_name?: string;
          ssid_name?: string | null;
          status?: string;
          tenant_id?: string;
          updated_at?: string;
          vlan_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "omada_authorization_jobs_payment_id_fkey";
            columns: ["payment_id"];
            isOneToOne: true;
            referencedRelation: "payments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "omada_authorization_jobs_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "omada_authorization_jobs_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      omada_integrations: {
        Row: {
          controller_host: string;
          controller_id: string;
          controller_port: number;
          controller_version: string;
          enabled: boolean;
          operator_password_ciphertext: string;
          operator_username: string;
          router_id: string;
          site_name: string;
          tenant_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          controller_host: string;
          controller_id: string;
          controller_port: number;
          controller_version: string;
          enabled?: boolean;
          operator_password_ciphertext: string;
          operator_username: string;
          router_id: string;
          site_name: string;
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          controller_host?: string;
          controller_id?: string;
          controller_port?: number;
          controller_version?: string;
          enabled?: boolean;
          operator_password_ciphertext?: string;
          operator_username?: string;
          router_id?: string;
          site_name?: string;
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "omada_integrations_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: true;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "omada_integrations_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      packages: {
        Row: {
          active: boolean | null;
          burst_kbps: number | null;
          created_at: string;
          data_limit_mb: number | null;
          description: string | null;
          device_limit: number | null;
          download_kbps: number | null;
          duration_unit: string | null;
          duration_value: number | null;
          fup_download_kbps: number;
          fup_upload_kbps: number;
          id: string;
          idle_timeout_sec: number | null;
          kind: string;
          mac_binding: boolean | null;
          name: string;
          price: number;
          session_timeout_sec: number | null;
          simultaneous_logins: number | null;
          tenant_id: string;
          unlimited: boolean | null;
          upload_kbps: number | null;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean | null;
          burst_kbps?: number | null;
          created_at?: string;
          data_limit_mb?: number | null;
          description?: string | null;
          device_limit?: number | null;
          download_kbps?: number | null;
          duration_unit?: string | null;
          duration_value?: number | null;
          fup_download_kbps?: number;
          fup_upload_kbps?: number;
          id?: string;
          idle_timeout_sec?: number | null;
          kind?: string;
          mac_binding?: boolean | null;
          name: string;
          price?: number;
          session_timeout_sec?: number | null;
          simultaneous_logins?: number | null;
          tenant_id: string;
          unlimited?: boolean | null;
          upload_kbps?: number | null;
        };
        Update: {
          active?: boolean | null;
          burst_kbps?: number | null;
          created_at?: string;
          data_limit_mb?: number | null;
          description?: string | null;
          device_limit?: number | null;
          download_kbps?: number | null;
          duration_unit?: string | null;
          duration_value?: number | null;
          fup_download_kbps?: number;
          fup_upload_kbps?: number;
          id?: string;
          idle_timeout_sec?: number | null;
          kind?: string;
          mac_binding?: boolean | null;
          name?: string;
          price?: number;
          session_timeout_sec?: number | null;
          simultaneous_logins?: number | null;
          tenant_id?: string;
          unlimited?: boolean | null;
          upload_kbps?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "packages_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount: number;
          bound_mac: string | null;
          checkout_request_id: string | null;
          created_at: string;
          customer_id: string | null;
          customer_invoice_id: string | null;
          expires_at: string | null;
          fulfilled_at: string | null;
          fulfillment_status: string;
          id: string;
          manual_mpesa_receipt: string | null;
          manual_verification_error: string | null;
          manual_verification_requested_at: string | null;
          manual_verification_status: string | null;
          manual_verification_token_hash: string | null;
          merchant_request_id: string | null;
          mpesa_receipt: string | null;
          package_id: string | null;
          phone: string | null;
          provider: string;
          raw_callback: Json | null;
          router_id: string | null;
          status: string;
          tenant_id: string;
          tv_device_id: string | null;
          voucher_code: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          bound_mac?: string | null;
          checkout_request_id?: string | null;
          created_at?: string;
          customer_id?: string | null;
          customer_invoice_id?: string | null;
          expires_at?: string | null;
          fulfilled_at?: string | null;
          fulfillment_status?: string;
          id?: string;
          manual_mpesa_receipt?: string | null;
          manual_verification_error?: string | null;
          manual_verification_requested_at?: string | null;
          manual_verification_status?: string | null;
          manual_verification_token_hash?: string | null;
          merchant_request_id?: string | null;
          mpesa_receipt?: string | null;
          package_id?: string | null;
          phone?: string | null;
          provider?: string;
          raw_callback?: Json | null;
          router_id?: string | null;
          status?: string;
          tenant_id: string;
          tv_device_id?: string | null;
          voucher_code?: string | null;
        };
        Update: {
          amount?: number;
          bound_mac?: string | null;
          checkout_request_id?: string | null;
          created_at?: string;
          customer_id?: string | null;
          customer_invoice_id?: string | null;
          expires_at?: string | null;
          fulfilled_at?: string | null;
          fulfillment_status?: string;
          id?: string;
          manual_mpesa_receipt?: string | null;
          manual_verification_error?: string | null;
          manual_verification_requested_at?: string | null;
          manual_verification_status?: string | null;
          manual_verification_token_hash?: string | null;
          merchant_request_id?: string | null;
          mpesa_receipt?: string | null;
          package_id?: string | null;
          phone?: string | null;
          provider?: string;
          raw_callback?: Json | null;
          router_id?: string | null;
          status?: string;
          tenant_id?: string;
          tv_device_id?: string | null;
          voucher_code?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "payments_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_customer_invoice_id_fkey";
            columns: ["customer_invoice_id"];
            isOneToOne: false;
            referencedRelation: "customer_invoices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_package_id_fkey";
            columns: ["package_id"];
            isOneToOne: false;
            referencedRelation: "packages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_tv_device_id_fkey";
            columns: ["tv_device_id"];
            isOneToOne: false;
            referencedRelation: "tv_devices";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_billing_config: {
        Row: {
          commission_tracking_starts_at: string;
          hotspot_commission_pct: number;
          pppoe_commission_pct: number;
          id: number;
        };
        ComputedFields: never;
        Insert: {
          commission_tracking_starts_at?: string;
          hotspot_commission_pct?: number;
          pppoe_commission_pct?: number;
          id?: number;
        };
        Update: {
          commission_tracking_starts_at?: string;
          hotspot_commission_pct?: number;
          pppoe_commission_pct?: number;
          id?: number;
        };
        Relationships: [];
      };
      platform_commissions: {
        Row: {
          collected_at: string | null;
          commission_amount: number;
          commission_rate_pct: number | null;
          created_at: string;
          due_at: string | null;
          email_attempted_at: string | null;
          email_error: string | null;
          email_sent_at: string | null;
          email_status: string;
          gross_amount: number;
          hotspot_commission_amount: number | null;
          hotspot_commission_rate_pct: number | null;
          hotspot_gross_amount: number | null;
          id: string;
          invoice_number: string | null;
          issued_at: string | null;
          mpesa_receipt: string | null;
          payment_reference: string | null;
          period_end: string;
          period_start: string;
          pppoe_commission_amount: number | null;
          pppoe_commission_rate_pct: number | null;
          pppoe_gross_amount: number | null;
          status: string;
          tenant_id: string;
          tenant_mpesa_receipt: string | null;
        };
        ComputedFields: never;
        Insert: {
          collected_at?: string | null;
          commission_amount?: number;
          commission_rate_pct?: number | null;
          created_at?: string;
          due_at?: string | null;
          email_attempted_at?: string | null;
          email_error?: string | null;
          email_sent_at?: string | null;
          email_status?: string;
          gross_amount?: number;
          hotspot_commission_amount?: number | null;
          hotspot_commission_rate_pct?: number | null;
          hotspot_gross_amount?: number | null;
          id?: string;
          invoice_number?: string | null;
          issued_at?: string | null;
          mpesa_receipt?: string | null;
          payment_reference?: string | null;
          period_end: string;
          period_start: string;
          pppoe_commission_amount?: number | null;
          pppoe_commission_rate_pct?: number | null;
          pppoe_gross_amount?: number | null;
          status?: string;
          tenant_id: string;
          tenant_mpesa_receipt?: string | null;
        };
        Update: {
          collected_at?: string | null;
          commission_amount?: number;
          commission_rate_pct?: number | null;
          created_at?: string;
          due_at?: string | null;
          email_attempted_at?: string | null;
          email_error?: string | null;
          email_sent_at?: string | null;
          email_status?: string;
          gross_amount?: number;
          hotspot_commission_amount?: number | null;
          hotspot_commission_rate_pct?: number | null;
          hotspot_gross_amount?: number | null;
          id?: string;
          invoice_number?: string | null;
          issued_at?: string | null;
          mpesa_receipt?: string | null;
          payment_reference?: string | null;
          period_end?: string;
          period_start?: string;
          pppoe_commission_amount?: number | null;
          pppoe_commission_rate_pct?: number | null;
          pppoe_gross_amount?: number | null;
          status?: string;
          tenant_id?: string;
          tenant_mpesa_receipt?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "platform_commissions_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_mpesa_config: {
        Row: {
          c2b_callback_token: string | null;
          c2b_registered_at: string | null;
          callback_base_url: string | null;
          confirmation_url: string | null;
          consumer_key: string | null;
          consumer_secret: string | null;
          id: number;
          mpesa_env: string;
          passkey: string | null;
          shortcode: string | null;
          updated_at: string;
          validation_url: string | null;
        };
        ComputedFields: never;
        Insert: {
          c2b_callback_token?: string | null;
          c2b_registered_at?: string | null;
          callback_base_url?: string | null;
          confirmation_url?: string | null;
          consumer_key?: string | null;
          consumer_secret?: string | null;
          id?: number;
          mpesa_env?: string;
          passkey?: string | null;
          shortcode?: string | null;
          updated_at?: string;
          validation_url?: string | null;
        };
        Update: {
          c2b_callback_token?: string | null;
          c2b_registered_at?: string | null;
          callback_base_url?: string | null;
          confirmation_url?: string | null;
          consumer_key?: string | null;
          consumer_secret?: string | null;
          id?: number;
          mpesa_env?: string;
          passkey?: string | null;
          shortcode?: string | null;
          updated_at?: string;
          validation_url?: string | null;
        };
        Relationships: [];
      };
      platform_mpesa_transactions: {
        Row: {
          amount: number;
          bill_ref_number: string | null;
          commission_id: string | null;
          created_at: string;
          first_name: string | null;
          id: string;
          last_name: string | null;
          middle_name: string | null;
          payment_method: string;
          shortcode: string;
          status: string;
          transaction_id: string;
          transaction_time: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          bill_ref_number?: string | null;
          commission_id?: string | null;
          created_at?: string;
          first_name?: string | null;
          id?: string;
          last_name?: string | null;
          middle_name?: string | null;
          payment_method?: string;
          shortcode: string;
          status?: string;
          transaction_id: string;
          transaction_time: string;
        };
        Update: {
          amount?: number;
          bill_ref_number?: string | null;
          commission_id?: string | null;
          created_at?: string;
          first_name?: string | null;
          id?: string;
          last_name?: string | null;
          middle_name?: string | null;
          payment_method?: string;
          shortcode?: string;
          status?: string;
          transaction_id?: string;
          transaction_time?: string;
        };
        Relationships: [
          {
            foreignKeyName: "platform_mpesa_transactions_commission_id_fkey";
            columns: ["commission_id"];
            isOneToOne: false;
            referencedRelation: "platform_commissions";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_service_secrets: {
        Row: {
          ciphertext: string;
          last4: string | null;
          name: string;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          ciphertext: string;
          last4?: string | null;
          name: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          ciphertext?: string;
          last4?: string | null;
          name?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      platform_shop_order_events: {
        Row: {
          created_at: string;
          created_by: string | null;
          detail: string;
          id: string;
          order_id: string;
          status: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          detail?: string;
          id?: string;
          order_id: string;
          status: string;
          title: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          detail?: string;
          id?: string;
          order_id?: string;
          status?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "platform_shop_order_events_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "platform_shop_orders";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_shop_order_items: {
        Row: {
          created_at: string;
          id: string;
          line_total_kes: number;
          order_id: string;
          product_id: string | null;
          product_name: string;
          quantity: number;
          sku: string;
          stock_reserved: boolean;
          tax_kes: number;
          unit_price_kes: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          line_total_kes: number;
          order_id: string;
          product_id?: string | null;
          product_name: string;
          quantity: number;
          sku: string;
          stock_reserved?: boolean;
          tax_kes?: number;
          unit_price_kes: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          line_total_kes?: number;
          order_id?: string;
          product_id?: string | null;
          product_name?: string;
          quantity?: number;
          sku?: string;
          stock_reserved?: boolean;
          tax_kes?: number;
          unit_price_kes?: number;
        };
        Relationships: [
          {
            foreignKeyName: "platform_shop_order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "platform_shop_orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "platform_shop_order_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "platform_shop_products";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_shop_orders: {
        Row: {
          admin_note: string;
          alternate_phone: string | null;
          cancelled_at: string | null;
          contact_name: string;
          courier_name: string | null;
          created_at: string;
          delivered_at: string | null;
          delivery_address: string;
          delivery_charge_kes: number;
          delivery_method: string;
          delivery_note: string;
          estimated_delivery_at: string | null;
          id: string;
          order_number: string;
          paid_at: string | null;
          payment_method: string;
          payment_receipt: string | null;
          payment_review_reason: string | null;
          payment_status: string;
          phone: string;
          processing_at: string | null;
          recipient_email: string | null;
          shipped_at: string | null;
          shipping_county: string;
          shipping_town: string;
          status: string;
          subtotal_kes: number;
          tax_kes: number;
          tenant_id: string | null;
          total_kes: number;
          tracking_reference: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          admin_note?: string;
          alternate_phone?: string | null;
          cancelled_at?: string | null;
          contact_name: string;
          courier_name?: string | null;
          created_at?: string;
          delivered_at?: string | null;
          delivery_address: string;
          delivery_charge_kes?: number;
          delivery_method?: string;
          delivery_note?: string;
          estimated_delivery_at?: string | null;
          id?: string;
          order_number: string;
          paid_at?: string | null;
          payment_method?: string;
          payment_receipt?: string | null;
          payment_review_reason?: string | null;
          payment_status?: string;
          phone: string;
          processing_at?: string | null;
          recipient_email?: string | null;
          shipped_at?: string | null;
          shipping_county?: string;
          shipping_town?: string;
          status?: string;
          subtotal_kes?: number;
          tax_kes?: number;
          tenant_id?: string | null;
          total_kes?: number;
          tracking_reference?: string | null;
          updated_at?: string;
        };
        Update: {
          admin_note?: string;
          alternate_phone?: string | null;
          cancelled_at?: string | null;
          contact_name?: string;
          courier_name?: string | null;
          created_at?: string;
          delivered_at?: string | null;
          delivery_address?: string;
          delivery_charge_kes?: number;
          delivery_method?: string;
          delivery_note?: string;
          estimated_delivery_at?: string | null;
          id?: string;
          order_number?: string;
          paid_at?: string | null;
          payment_method?: string;
          payment_receipt?: string | null;
          payment_review_reason?: string | null;
          payment_status?: string;
          phone?: string;
          processing_at?: string | null;
          recipient_email?: string | null;
          shipped_at?: string | null;
          shipping_county?: string;
          shipping_town?: string;
          status?: string;
          subtotal_kes?: number;
          tax_kes?: number;
          tenant_id?: string | null;
          total_kes?: number;
          tracking_reference?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "platform_shop_orders_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_shop_products: {
        Row: {
          active: boolean;
          category: string;
          created_at: string;
          description: string;
          id: string;
          image_url: string | null;
          name: string;
          price_kes: number;
          sku: string;
          stock_on_hand: number;
          stock_reserved: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          category: string;
          created_at?: string;
          description?: string;
          id?: string;
          image_url?: string | null;
          name: string;
          price_kes: number;
          sku: string;
          stock_on_hand?: number;
          stock_reserved?: number;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          category?: string;
          created_at?: string;
          description?: string;
          id?: string;
          image_url?: string | null;
          name?: string;
          price_kes?: number;
          sku?: string;
          stock_on_hand?: number;
          stock_reserved?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      platform_shop_rfq_events: {
        Row: {
          created_at: string;
          created_by: string | null;
          detail: string;
          event_type: string;
          id: string;
          rfq_id: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          detail?: string;
          event_type: string;
          id?: string;
          rfq_id: string;
          title: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          detail?: string;
          event_type?: string;
          id?: string;
          rfq_id?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "platform_shop_rfq_events_rfq_id_fkey";
            columns: ["rfq_id"];
            isOneToOne: false;
            referencedRelation: "platform_shop_rfqs";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_shop_rfq_items: {
        Row: {
          created_at: string;
          id: string;
          product_id: string | null;
          quantity: number;
          requested_description: string;
          rfq_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          product_id?: string | null;
          quantity: number;
          requested_description: string;
          rfq_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          product_id?: string | null;
          quantity?: number;
          requested_description?: string;
          rfq_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "platform_shop_rfq_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "platform_shop_products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "platform_shop_rfq_items_rfq_id_fkey";
            columns: ["rfq_id"];
            isOneToOne: false;
            referencedRelation: "platform_shop_rfqs";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_shop_rfq_quote_items: {
        Row: {
          created_at: string;
          description: string;
          id: string;
          line_total_kes: number;
          product_id: string | null;
          quantity: number;
          rfq_id: string;
          sku: string;
          tax_kes: number;
          unit_price_kes: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description: string;
          id?: string;
          line_total_kes: number;
          product_id?: string | null;
          quantity: number;
          rfq_id: string;
          sku?: string;
          tax_kes?: number;
          unit_price_kes: number;
        };
        Update: {
          created_at?: string;
          description?: string;
          id?: string;
          line_total_kes?: number;
          product_id?: string | null;
          quantity?: number;
          rfq_id?: string;
          sku?: string;
          tax_kes?: number;
          unit_price_kes?: number;
        };
        Relationships: [
          {
            foreignKeyName: "platform_shop_rfq_quote_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "platform_shop_products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "platform_shop_rfq_quote_items_rfq_id_fkey";
            columns: ["rfq_id"];
            isOneToOne: false;
            referencedRelation: "platform_shop_rfqs";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_shop_rfqs: {
        Row: {
          accepted_order_id: string | null;
          admin_note: string;
          boq_storage_path: string | null;
          company_name: string;
          contact_name: string;
          created_at: string;
          delivery_address: string;
          delivery_note: string;
          email: string;
          id: string;
          phone: string;
          project_summary: string;
          quote_shipping_kes: number;
          quote_tax_kes: number;
          quote_terms: string;
          quote_total_kes: number;
          quote_valid_until: string | null;
          quoted_at: string | null;
          rfq_number: string;
          shipping_county: string;
          shipping_town: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_order_id?: string | null;
          admin_note?: string;
          boq_storage_path?: string | null;
          company_name?: string;
          contact_name: string;
          created_at?: string;
          delivery_address?: string;
          delivery_note?: string;
          email: string;
          id?: string;
          phone: string;
          project_summary: string;
          quote_shipping_kes?: number;
          quote_tax_kes?: number;
          quote_terms?: string;
          quote_total_kes?: number;
          quote_valid_until?: string | null;
          quoted_at?: string | null;
          rfq_number: string;
          shipping_county?: string;
          shipping_town?: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          accepted_order_id?: string | null;
          admin_note?: string;
          boq_storage_path?: string | null;
          company_name?: string;
          contact_name?: string;
          created_at?: string;
          delivery_address?: string;
          delivery_note?: string;
          email?: string;
          id?: string;
          phone?: string;
          project_summary?: string;
          quote_shipping_kes?: number;
          quote_tax_kes?: number;
          quote_terms?: string;
          quote_total_kes?: number;
          quote_valid_until?: string | null;
          quoted_at?: string | null;
          rfq_number?: string;
          shipping_county?: string;
          shipping_town?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "platform_shop_rfqs_accepted_order_id_fkey";
            columns: ["accepted_order_id"];
            isOneToOne: false;
            referencedRelation: "platform_shop_orders";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_shop_stk_payments: {
        Row: {
          amount_kes: number;
          checkout_request_id: string | null;
          created_at: string;
          id: string;
          merchant_request_id: string | null;
          order_id: string;
          phone: string;
          receipt_number: string | null;
          result_code: string | null;
          result_description: string | null;
          shortcode: string | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount_kes: number;
          checkout_request_id?: string | null;
          created_at?: string;
          id?: string;
          merchant_request_id?: string | null;
          order_id: string;
          phone: string;
          receipt_number?: string | null;
          result_code?: string | null;
          result_description?: string | null;
          shortcode?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          amount_kes?: number;
          checkout_request_id?: string | null;
          created_at?: string;
          id?: string;
          merchant_request_id?: string | null;
          order_id?: string;
          phone?: string;
          receipt_number?: string | null;
          result_code?: string | null;
          result_description?: string | null;
          shortcode?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "platform_shop_stk_payments_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "platform_shop_orders";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_stk_payments: {
        Row: {
          amount: number;
          checkout_request_id: string | null;
          created_at: string;
          id: string;
          invoice_id: string;
          merchant_request_id: string | null;
          phone: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          checkout_request_id?: string | null;
          created_at?: string;
          id?: string;
          invoice_id: string;
          merchant_request_id?: string | null;
          phone: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          amount?: number;
          checkout_request_id?: string | null;
          created_at?: string;
          id?: string;
          invoice_id?: string;
          merchant_request_id?: string | null;
          phone?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "platform_stk_payments_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "platform_commissions";
            referencedColumns: ["id"];
          },
        ];
      };
      portal_status_otp_challenges: {
        Row: {
          attempts: number;
          code_hash: string;
          consumed_at: string | null;
          created_at: string;
          expires_at: string;
          phone: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          code_hash: string;
          consumed_at?: string | null;
          created_at?: string;
          expires_at: string;
          phone: string;
          tenant_id: string;
        };
        Update: {
          attempts?: number;
          code_hash?: string;
          consumed_at?: string | null;
          created_at?: string;
          expires_at?: string;
          phone?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "portal_status_otp_challenges_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string | null;
          first_name: string | null;
          full_name: string | null;
          id: string;
          last_name: string | null;
          phone: string | null;
          preferences: NonNullable<Json>;
          tenant_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email?: string | null;
          first_name?: string | null;
          full_name?: string | null;
          id: string;
          last_name?: string | null;
          phone?: string | null;
          preferences?: NonNullable<Json>;
          tenant_id?: string | null;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          first_name?: string | null;
          full_name?: string | null;
          id?: string;
          last_name?: string | null;
          phone?: string | null;
          preferences?: NonNullable<Json>;
          tenant_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      router_credentials: {
        Row: {
          created_at: string;
          router_id: string;
          token_hash: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          router_id: string;
          token_hash: string;
        };
        Update: {
          created_at?: string;
          router_id?: string;
          token_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: "router_credentials_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: true;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
        ];
      };
      router_devices: {
        Row: {
          authorized: boolean;
          blocked: boolean;
          download_bps: number;
          first_seen_at: string;
          hostname: string | null;
          id: string;
          ip: string | null;
          last_seen_at: string;
          mac: string;
          registered_kind: string | null;
          router_id: string;
          tenant_id: string;
          tether_suspected: boolean;
          traffic_bytes_in: number | null;
          traffic_bytes_out: number | null;
          upload_bps: number;
          voucher_code: string | null;
        };
        ComputedFields: never;
        Insert: {
          authorized?: boolean;
          blocked?: boolean;
          download_bps?: number;
          first_seen_at?: string;
          hostname?: string | null;
          id?: string;
          ip?: string | null;
          last_seen_at?: string;
          mac: string;
          registered_kind?: string | null;
          router_id: string;
          tenant_id: string;
          tether_suspected?: boolean;
          traffic_bytes_in?: number | null;
          traffic_bytes_out?: number | null;
          upload_bps?: number;
          voucher_code?: string | null;
        };
        Update: {
          authorized?: boolean;
          blocked?: boolean;
          download_bps?: number;
          first_seen_at?: string;
          hostname?: string | null;
          id?: string;
          ip?: string | null;
          last_seen_at?: string;
          mac?: string;
          registered_kind?: string | null;
          router_id?: string;
          tenant_id?: string;
          tether_suspected?: boolean;
          traffic_bytes_in?: number | null;
          traffic_bytes_out?: number | null;
          upload_bps?: number;
          voucher_code?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "router_devices_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "router_devices_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      router_hotspot_sessions: {
        Row: {
          created_at: string;
          duration_seconds: number | null;
          ended_at: string | null;
          hostname: string | null;
          id: string;
          last_seen_at: string;
          mac: string;
          router_id: string;
          session_uptime_seconds: number;
          started_at: string;
          tenant_id: string;
          voucher_code: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          duration_seconds?: number | null;
          ended_at?: string | null;
          hostname?: string | null;
          id?: string;
          last_seen_at: string;
          mac: string;
          router_id: string;
          session_uptime_seconds: number;
          started_at: string;
          tenant_id: string;
          voucher_code: string;
        };
        Update: {
          created_at?: string;
          duration_seconds?: number | null;
          ended_at?: string | null;
          hostname?: string | null;
          id?: string;
          last_seen_at?: string;
          mac?: string;
          router_id?: string;
          session_uptime_seconds?: number;
          started_at?: string;
          tenant_id?: string;
          voucher_code?: string;
        };
        Relationships: [
          {
            foreignKeyName: "router_hotspot_sessions_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "router_hotspot_sessions_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      router_interfaces: {
        Row: {
          disabled: boolean;
          id: string;
          name: string;
          router_id: string;
          running: boolean;
          rx_bps: number;
          rx_bytes: number;
          rx_drops: number;
          rx_errors: number;
          tenant_id: string;
          tx_bps: number;
          tx_bytes: number;
          tx_drops: number;
          tx_errors: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          disabled?: boolean;
          id?: string;
          name: string;
          router_id: string;
          running?: boolean;
          rx_bps?: number;
          rx_bytes?: number;
          rx_drops?: number;
          rx_errors?: number;
          tenant_id: string;
          tx_bps?: number;
          tx_bytes?: number;
          tx_drops?: number;
          tx_errors?: number;
          updated_at?: string;
        };
        Update: {
          disabled?: boolean;
          id?: string;
          name?: string;
          router_id?: string;
          running?: boolean;
          rx_bps?: number;
          rx_bytes?: number;
          rx_drops?: number;
          rx_errors?: number;
          tenant_id?: string;
          tx_bps?: number;
          tx_bytes?: number;
          tx_drops?: number;
          tx_errors?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "router_interfaces_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
        ];
      };
      router_metrics: {
        Row: {
          cpu_pct: number | null;
          dns_ok: boolean | null;
          id: number;
          mem_pct: number | null;
          router_id: string;
          rx_bps: number | null;
          temp: number | null;
          tenant_id: string;
          ts: string;
          tx_bps: number | null;
          wan_jitter_ms: number | null;
          wan_latency_ms: number | null;
          wan_loss_pct: number | null;
        };
        ComputedFields: never;
        Insert: {
          cpu_pct?: number | null;
          dns_ok?: boolean | null;
          id?: number;
          mem_pct?: number | null;
          router_id: string;
          rx_bps?: number | null;
          temp?: number | null;
          tenant_id: string;
          ts?: string;
          tx_bps?: number | null;
          wan_jitter_ms?: number | null;
          wan_latency_ms?: number | null;
          wan_loss_pct?: number | null;
        };
        Update: {
          cpu_pct?: number | null;
          dns_ok?: boolean | null;
          id?: number;
          mem_pct?: number | null;
          router_id?: string;
          rx_bps?: number | null;
          temp?: number | null;
          tenant_id?: string;
          ts?: string;
          tx_bps?: number | null;
          wan_jitter_ms?: number | null;
          wan_latency_ms?: number | null;
          wan_loss_pct?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "router_metrics_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
        ];
      };
      router_metrics_daily: {
        Row: {
          avg_cpu: number | null;
          avg_mem: number | null;
          avg_temp: number | null;
          day: string;
          max_cpu: number | null;
          max_mem: number | null;
          router_id: string;
          samples: number;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          avg_cpu?: number | null;
          avg_mem?: number | null;
          avg_temp?: number | null;
          day: string;
          max_cpu?: number | null;
          max_mem?: number | null;
          router_id: string;
          samples?: number;
          tenant_id: string;
        };
        Update: {
          avg_cpu?: number | null;
          avg_mem?: number | null;
          avg_temp?: number | null;
          day?: string;
          max_cpu?: number | null;
          max_mem?: number | null;
          router_id?: string;
          samples?: number;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "router_metrics_daily_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
        ];
      };
      router_support_sessions: {
        Row: {
          access_count: number;
          created_at: string;
          created_by: string | null;
          expires_at: string;
          id: string;
          last_accessed_at: string | null;
          password_hash: string;
          revoked_at: string | null;
          router_id: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          access_count?: number;
          created_at?: string;
          created_by?: string | null;
          expires_at: string;
          id?: string;
          last_accessed_at?: string | null;
          password_hash: string;
          revoked_at?: string | null;
          router_id: string;
          tenant_id: string;
        };
        Update: {
          access_count?: number;
          created_at?: string;
          created_by?: string | null;
          expires_at?: string;
          id?: string;
          last_accessed_at?: string | null;
          password_hash?: string;
          revoked_at?: string | null;
          router_id?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "router_support_sessions_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "router_support_sessions_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      router_uptime_events: {
        Row: {
          ended_at: string | null;
          id: string;
          kind: string;
          router_id: string;
          started_at: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          ended_at?: string | null;
          id?: string;
          kind?: string;
          router_id: string;
          started_at?: string;
          tenant_id: string;
        };
        Update: {
          ended_at?: string | null;
          id?: string;
          kind?: string;
          router_id?: string;
          started_at?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "router_uptime_events_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
        ];
      };
      routers: {
        Row: {
          wan_active: string | null
          wan_changed_at: string | null
          wan_slow_ms: number | null;
          wan2_interface: string | null;
          architecture: string | null;
          auto_chain_discovery: boolean;
          auto_discovered: boolean;
          block_tethering: boolean;
          board_name: string | null;
          capabilities: NonNullable<Json>;
          clients_updated_at: string | null;
          connected_clients_count: number;
          controller_version: string | null;
          cpu_load: number | null;
          cpu_usage: number | null;
          created_at: string;
          device_family: string | null;
          discovered_by_router_id: string | null;
          firmware_version: string | null;
          free_memory_mb: number | null;
          hdd_free_mb: number | null;
          hotspot_clients_count: number;
          id: string;
          lan_ip: string | null;
          last_heartbeat_at: string | null;
          last_seen_at: string | null;
          last_sync_at: string | null;
          legacy_token_auth: boolean;
          mac_address: string | null;
          management_method: string | null;
          management_status: string;
          model: string | null;
          name: string;
          node_role: string;
          parent_router_id: string | null;
          pppoe_clients_count: number;
          provision_token: string | null;
          provision_token_expires_at: string | null;
          public_ip: string | null;
          ram_usage: number | null;
          routeros_version: string | null;
          serial: string | null;
          status: string;
          tags: string[] | null;
          temperature: number | null;
          tenant_id: string;
          total_memory_mb: number | null;
          uplink_interface: string | null;
          uptime_seconds: number | null;
          vendor: string;
          voltage: number | null;
          wan_ip: string | null;
          wg_last_handshake_at: string | null;
          wg_public_key: string | null;
          wg_tunnel_ip: string | null;
          wireless_clients_count: number;
        };
        ComputedFields: never;
        Insert: {
          wan_active?: string | null
          wan_changed_at?: string | null
          wan_slow_ms?: number | null;
          wan2_interface?: string | null;
          architecture?: string | null;
          auto_chain_discovery?: boolean;
          auto_discovered?: boolean;
          block_tethering?: boolean;
          board_name?: string | null;
          capabilities?: NonNullable<Json>;
          clients_updated_at?: string | null;
          connected_clients_count?: number;
          controller_version?: string | null;
          cpu_load?: number | null;
          cpu_usage?: number | null;
          created_at?: string;
          device_family?: string | null;
          discovered_by_router_id?: string | null;
          firmware_version?: string | null;
          free_memory_mb?: number | null;
          hdd_free_mb?: number | null;
          hotspot_clients_count?: number;
          id?: string;
          lan_ip?: string | null;
          last_heartbeat_at?: string | null;
          last_seen_at?: string | null;
          last_sync_at?: string | null;
          legacy_token_auth?: boolean;
          mac_address?: string | null;
          management_method?: string | null;
          management_status?: string;
          model?: string | null;
          name: string;
          node_role?: string;
          parent_router_id?: string | null;
          pppoe_clients_count?: number;
          provision_token?: string | null;
          provision_token_expires_at?: string | null;
          public_ip?: string | null;
          ram_usage?: number | null;
          routeros_version?: string | null;
          serial?: string | null;
          status?: string;
          tags?: string[] | null;
          temperature?: number | null;
          tenant_id: string;
          total_memory_mb?: number | null;
          uplink_interface?: string | null;
          uptime_seconds?: number | null;
          vendor?: string;
          voltage?: number | null;
          wan_ip?: string | null;
          wg_last_handshake_at?: string | null;
          wg_public_key?: string | null;
          wg_tunnel_ip?: string | null;
          wireless_clients_count?: number;
        };
        Update: {
          wan_active?: string | null
          wan_changed_at?: string | null
          wan_slow_ms?: number | null;
          wan2_interface?: string | null;
          architecture?: string | null;
          auto_chain_discovery?: boolean;
          auto_discovered?: boolean;
          block_tethering?: boolean;
          board_name?: string | null;
          capabilities?: NonNullable<Json>;
          clients_updated_at?: string | null;
          connected_clients_count?: number;
          controller_version?: string | null;
          cpu_load?: number | null;
          cpu_usage?: number | null;
          created_at?: string;
          device_family?: string | null;
          discovered_by_router_id?: string | null;
          firmware_version?: string | null;
          free_memory_mb?: number | null;
          hdd_free_mb?: number | null;
          hotspot_clients_count?: number;
          id?: string;
          lan_ip?: string | null;
          last_heartbeat_at?: string | null;
          last_seen_at?: string | null;
          last_sync_at?: string | null;
          legacy_token_auth?: boolean;
          mac_address?: string | null;
          management_method?: string | null;
          management_status?: string;
          model?: string | null;
          name?: string;
          node_role?: string;
          parent_router_id?: string | null;
          pppoe_clients_count?: number;
          provision_token?: string | null;
          provision_token_expires_at?: string | null;
          public_ip?: string | null;
          ram_usage?: number | null;
          routeros_version?: string | null;
          serial?: string | null;
          status?: string;
          tags?: string[] | null;
          temperature?: number | null;
          tenant_id?: string;
          total_memory_mb?: number | null;
          uplink_interface?: string | null;
          uptime_seconds?: number | null;
          vendor?: string;
          voltage?: number | null;
          wan_ip?: string | null;
          wg_last_handshake_at?: string | null;
          wg_public_key?: string | null;
          wg_tunnel_ip?: string | null;
          wireless_clients_count?: number;
        };
        Relationships: [
          {
            foreignKeyName: "routers_discovered_by_router_id_fkey";
            columns: ["discovered_by_router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "routers_parent_router_id_fkey";
            columns: ["parent_router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "routers_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      service_maintenance_windows: {
        Row: {
          active: boolean;
          body: string;
          created_at: string;
          created_by: string | null;
          ends_at: string | null;
          id: string;
          mode: string;
          router_id: string | null;
          starts_at: string;
          tenant_id: string | null;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          body: string;
          created_at?: string;
          created_by?: string | null;
          ends_at?: string | null;
          id?: string;
          mode: string;
          router_id?: string | null;
          starts_at?: string;
          tenant_id?: string | null;
          title: string;
        };
        Update: {
          active?: boolean;
          body?: string;
          created_at?: string;
          created_by?: string | null;
          ends_at?: string | null;
          id?: string;
          mode?: string;
          router_id?: string | null;
          starts_at?: string;
          tenant_id?: string | null;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "service_maintenance_windows_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "service_maintenance_windows_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      sessions: {
        Row: {
          bytes_in: number | null;
          bytes_out: number | null;
          customer_id: string | null;
          ended_at: string | null;
          id: string;
          ip_address: string | null;
          mac_address: string | null;
          package_name: string | null;
          phone: string | null;
          router_id: string | null;
          started_at: string;
          status: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          bytes_in?: number | null;
          bytes_out?: number | null;
          customer_id?: string | null;
          ended_at?: string | null;
          id?: string;
          ip_address?: string | null;
          mac_address?: string | null;
          package_name?: string | null;
          phone?: string | null;
          router_id?: string | null;
          started_at?: string;
          status?: string;
          tenant_id: string;
        };
        Update: {
          bytes_in?: number | null;
          bytes_out?: number | null;
          customer_id?: string | null;
          ended_at?: string | null;
          id?: string;
          ip_address?: string | null;
          mac_address?: string | null;
          package_name?: string | null;
          phone?: string | null;
          router_id?: string | null;
          started_at?: string;
          status?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sessions_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sessions_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sessions_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      settlements: {
        Row: {
          commission_amount: number;
          created_at: string;
          gross_amount: number;
          id: string;
          net_amount: number;
          notes: string | null;
          paid_at: string | null;
          payment_method: string;
          period_end: string;
          period_start: string;
          status: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          commission_amount?: number;
          created_at?: string;
          gross_amount?: number;
          id?: string;
          net_amount?: number;
          notes?: string | null;
          paid_at?: string | null;
          payment_method?: string;
          period_end: string;
          period_start: string;
          status?: string;
          tenant_id: string;
        };
        Update: {
          commission_amount?: number;
          created_at?: string;
          gross_amount?: number;
          id?: string;
          net_amount?: number;
          notes?: string | null;
          paid_at?: string | null;
          payment_method?: string;
          period_end?: string;
          period_start?: string;
          status?: string;
          tenant_id?: string;
        };
        Relationships: [];
      };
      staff_internet_grants: {
        Row: {
          access_type: string;
          created_at: string;
          customer_id: string | null;
          expires_at: string;
          granted_by: string | null;
          id: string;
          note: string | null;
          package_id: string;
          package_name: string;
          pppoe_username: string | null;
          retail_value: number;
          staff_name: string;
          staff_phone: string | null;
          staff_user_id: string | null;
          tenant_id: string;
          voucher_code: string | null;
          voucher_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          access_type: string;
          created_at?: string;
          customer_id?: string | null;
          expires_at: string;
          granted_by?: string | null;
          id?: string;
          note?: string | null;
          package_id: string;
          package_name: string;
          pppoe_username?: string | null;
          retail_value?: number;
          staff_name: string;
          staff_phone?: string | null;
          staff_user_id?: string | null;
          tenant_id: string;
          voucher_code?: string | null;
          voucher_id?: string | null;
        };
        Update: {
          access_type?: string;
          created_at?: string;
          customer_id?: string | null;
          expires_at?: string;
          granted_by?: string | null;
          id?: string;
          note?: string | null;
          package_id?: string;
          package_name?: string;
          pppoe_username?: string | null;
          retail_value?: number;
          staff_name?: string;
          staff_phone?: string | null;
          staff_user_id?: string | null;
          tenant_id?: string;
          voucher_code?: string | null;
          voucher_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "staff_internet_grants_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "staff_internet_grants_package_id_fkey";
            columns: ["package_id"];
            isOneToOne: false;
            referencedRelation: "packages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "staff_internet_grants_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "staff_internet_grants_voucher_id_fkey";
            columns: ["voucher_id"];
            isOneToOne: false;
            referencedRelation: "vouchers";
            referencedColumns: ["id"];
          },
        ];
      };
      stock_movements: {
        Row: {
          change: number;
          created_at: string;
          created_by: string | null;
          customer_id: string | null;
          id: string;
          item_id: string;
          note: string | null;
          reason: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          change: number;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string | null;
          id?: string;
          item_id: string;
          note?: string | null;
          reason: string;
          tenant_id: string;
        };
        Update: {
          change?: number;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string | null;
          id?: string;
          item_id?: string;
          note?: string | null;
          reason?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "stock_movements_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "stock_movements_item_id_fkey";
            columns: ["item_id"];
            isOneToOne: false;
            referencedRelation: "inventory_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "stock_movements_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      support_tickets: {
        Row: {
          assigned_to: string | null;
          body: string | null;
          created_at: string;
          customer_id: string | null;
          id: string;
          priority: string;
          status: string;
          subject: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          assigned_to?: string | null;
          body?: string | null;
          created_at?: string;
          customer_id?: string | null;
          id?: string;
          priority?: string;
          status?: string;
          subject: string;
          tenant_id: string;
        };
        Update: {
          assigned_to?: string | null;
          body?: string | null;
          created_at?: string;
          customer_id?: string | null;
          id?: string;
          priority?: string;
          status?: string;
          subject?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "support_tickets_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "support_tickets_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "support_tickets_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      tenant_api_keys: {
        Row: {
          created_at: string;
          created_by: string | null;
          expires_at: string | null;
          id: string;
          key_hash: string;
          key_prefix: string;
          last_used_at: string | null;
          name: string;
          revoked_at: string | null;
          scopes: string[];
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          expires_at?: string | null;
          id?: string;
          key_hash: string;
          key_prefix: string;
          last_used_at?: string | null;
          name: string;
          revoked_at?: string | null;
          scopes: string[];
          tenant_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          expires_at?: string | null;
          id?: string;
          key_hash?: string;
          key_prefix?: string;
          last_used_at?: string | null;
          name?: string;
          revoked_at?: string | null;
          scopes?: string[];
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tenant_api_keys_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      tenant_automation_rules: {
        Row: {
          action_config: NonNullable<Json>;
          action_type: string;
          created_at: string;
          created_by: string | null;
          enabled: boolean;
          id: string;
          last_run_at: string | null;
          name: string;
          tenant_id: string;
          trigger_config: NonNullable<Json>;
          trigger_type: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          action_config?: NonNullable<Json>;
          action_type: string;
          created_at?: string;
          created_by?: string | null;
          enabled?: boolean;
          id?: string;
          last_run_at?: string | null;
          name: string;
          tenant_id: string;
          trigger_config?: NonNullable<Json>;
          trigger_type: string;
          updated_at?: string;
        };
        Update: {
          action_config?: NonNullable<Json>;
          action_type?: string;
          created_at?: string;
          created_by?: string | null;
          enabled?: boolean;
          id?: string;
          last_run_at?: string | null;
          name?: string;
          tenant_id?: string;
          trigger_config?: NonNullable<Json>;
          trigger_type?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tenant_automation_rules_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      tenant_domains: {
        Row: {
          created_at: string;
          domain: string;
          id: string;
          purpose: string;
          tenant_id: string;
          updated_at: string;
          verification_token: string;
          verified_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          domain: string;
          id?: string;
          purpose: string;
          tenant_id: string;
          updated_at?: string;
          verification_token?: string;
          verified_at?: string | null;
        };
        Update: {
          created_at?: string;
          domain?: string;
          id?: string;
          purpose?: string;
          tenant_id?: string;
          updated_at?: string;
          verification_token?: string;
          verified_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "tenant_domains_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      tenant_integrations: {
        Row: {
          config: NonNullable<Json>;
          created_at: string;
          created_by: string | null;
          enabled: boolean;
          id: string;
          name: string;
          provider: string;
          tenant_id: string;
          updated_at: string;
          webhook_secret_hash: string | null;
          webhook_url: string | null;
        };
        ComputedFields: never;
        Insert: {
          config?: NonNullable<Json>;
          created_at?: string;
          created_by?: string | null;
          enabled?: boolean;
          id?: string;
          name: string;
          provider: string;
          tenant_id: string;
          updated_at?: string;
          webhook_secret_hash?: string | null;
          webhook_url?: string | null;
        };
        Update: {
          config?: NonNullable<Json>;
          created_at?: string;
          created_by?: string | null;
          enabled?: boolean;
          id?: string;
          name?: string;
          provider?: string;
          tenant_id?: string;
          updated_at?: string;
          webhook_secret_hash?: string | null;
          webhook_url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "tenant_integrations_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      tenant_marketplace_listings: {
        Row: {
          active: boolean;
          category: string;
          created_at: string;
          created_by: string | null;
          currency: string;
          description: string;
          id: string;
          price: number | null;
          tenant_id: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          category: string;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          description: string;
          id?: string;
          price?: number | null;
          tenant_id: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          category?: string;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          description?: string;
          id?: string;
          price?: number | null;
          tenant_id?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tenant_marketplace_listings_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      tenant_marketplace_requests: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          listing_id: string;
          note: string | null;
          provider_tenant_id: string;
          requester_tenant_id: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          listing_id: string;
          note?: string | null;
          provider_tenant_id: string;
          requester_tenant_id: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          listing_id?: string;
          note?: string | null;
          provider_tenant_id?: string;
          requester_tenant_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tenant_marketplace_requests_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "tenant_marketplace_listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tenant_marketplace_requests_provider_tenant_id_fkey";
            columns: ["provider_tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tenant_marketplace_requests_requester_tenant_id_fkey";
            columns: ["requester_tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      tenant_operating_costs: {
        Row: {
          amount: number;
          category: string;
          created_at: string;
          created_by: string | null;
          description: string | null;
          effective_month: string;
          ends_after_month: string | null;
          id: string;
          recurring_monthly: boolean;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          category: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          effective_month: string;
          ends_after_month?: string | null;
          id?: string;
          recurring_monthly?: boolean;
          tenant_id: string;
        };
        Update: {
          amount?: number;
          category?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          effective_month?: string;
          ends_after_month?: string | null;
          id?: string;
          recurring_monthly?: boolean;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tenant_operating_costs_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      tenant_service_secrets: {
        Row: {
          ciphertext: string;
          last4: string | null;
          name: string;
          tenant_id: string;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          ciphertext: string;
          last4?: string | null;
          name: string;
          tenant_id: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          ciphertext?: string;
          last4?: string | null;
          name?: string;
          tenant_id?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "tenant_service_secrets_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      tenants: {
        Row: {
          bank_account_name: string | null;
          bank_account_number: string | null;
          bank_branch: string | null;
          bank_name: string | null;
          billing_suspended_at: string | null;
          created_at: string;
          id: string;
          is_demo: boolean;
          logo_url: string | null;
          mpesa_consumer_key: string | null;
          mpesa_consumer_secret: string | null;
          mpesa_env: string;
          mpesa_passkey: string | null;
          mpesa_paybill: string | null;
          mpesa_shortcode: string | null;
          mpesa_till: string | null;
          name: string;
          payment_instructions: string | null;
          platform_commission_pct: number;
          primary_color: string | null;
          public_status_enabled: boolean;
          slug: string;
          status: string;
          subdomain: string | null;
          support_email: string | null;
          support_phone: string | null;
          ui_labels: NonNullable<Json>;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          bank_account_name?: string | null;
          bank_account_number?: string | null;
          bank_branch?: string | null;
          bank_name?: string | null;
          billing_suspended_at?: string | null;
          created_at?: string;
          id?: string;
          is_demo?: boolean;
          logo_url?: string | null;
          mpesa_consumer_key?: string | null;
          mpesa_consumer_secret?: string | null;
          mpesa_env?: string;
          mpesa_passkey?: string | null;
          mpesa_paybill?: string | null;
          mpesa_shortcode?: string | null;
          mpesa_till?: string | null;
          name: string;
          payment_instructions?: string | null;
          platform_commission_pct?: number;
          primary_color?: string | null;
          public_status_enabled?: boolean;
          slug: string;
          status?: string;
          subdomain?: string | null;
          support_email?: string | null;
          support_phone?: string | null;
          ui_labels?: NonNullable<Json>;
          updated_at?: string;
        };
        Update: {
          bank_account_name?: string | null;
          bank_account_number?: string | null;
          bank_branch?: string | null;
          bank_name?: string | null;
          billing_suspended_at?: string | null;
          created_at?: string;
          id?: string;
          is_demo?: boolean;
          logo_url?: string | null;
          mpesa_consumer_key?: string | null;
          mpesa_consumer_secret?: string | null;
          mpesa_env?: string;
          mpesa_passkey?: string | null;
          mpesa_paybill?: string | null;
          mpesa_shortcode?: string | null;
          mpesa_till?: string | null;
          name?: string;
          payment_instructions?: string | null;
          platform_commission_pct?: number;
          primary_color?: string | null;
          public_status_enabled?: boolean;
          slug?: string;
          status?: string;
          subdomain?: string | null;
          support_email?: string | null;
          support_phone?: string | null;
          ui_labels?: NonNullable<Json>;
          updated_at?: string;
        };
        Relationships: [];
      };
      tv_devices: {
        Row: {
          created_at: string;
          expires_at: string | null;
          id: string;
          mac_address: string;
          name: string | null;
          package_id: string | null;
          phone: string | null;
          status: string;
          tenant_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          expires_at?: string | null;
          id?: string;
          mac_address: string;
          name?: string | null;
          package_id?: string | null;
          phone?: string | null;
          status?: string;
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          expires_at?: string | null;
          id?: string;
          mac_address?: string;
          name?: string | null;
          package_id?: string | null;
          phone?: string | null;
          status?: string;
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tv_devices_package_id_fkey";
            columns: ["package_id"];
            isOneToOne: false;
            referencedRelation: "packages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tv_devices_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          tenant_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          tenant_id?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          tenant_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_roles_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      voucher_inventory_settings: {
        Row: {
          batch_size: number;
          enabled: boolean;
          id: string;
          maximum_stock: number;
          minimum_stock: number;
          package_id: string;
          replenishment_lock_until: string | null;
          router_id: string;
          target_stock: number;
          tenant_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          batch_size?: number;
          enabled?: boolean;
          id?: string;
          maximum_stock?: number;
          minimum_stock?: number;
          package_id: string;
          replenishment_lock_until?: string | null;
          router_id: string;
          target_stock?: number;
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          batch_size?: number;
          enabled?: boolean;
          id?: string;
          maximum_stock?: number;
          minimum_stock?: number;
          package_id?: string;
          replenishment_lock_until?: string | null;
          router_id?: string;
          target_stock?: number;
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "voucher_inventory_settings_package_id_fkey";
            columns: ["package_id"];
            isOneToOne: false;
            referencedRelation: "packages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "voucher_inventory_settings_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "voucher_inventory_settings_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      push_subscriptions: {
        Row: {
          endpoint: string;
          tenant_id: string;
          user_id: string;
          p256dh: string;
          auth: string;
          created_at: string;
        };
        Insert: {
          endpoint?: string;
          tenant_id?: string;
          user_id?: string;
          p256dh?: string;
          auth?: string;
          created_at?: string;
        };
        Update: {
          endpoint?: string;
          tenant_id?: string;
          user_id?: string;
          p256dh?: string;
          auth?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      vouchers: {
        Row: {
          activation_started_at: string | null;
          bound_mac: string | null;
          code: string;
          created_at: string;
          expires_at: string | null;
          id: string;
          legacy_cash_access: boolean;
          package_id: string | null;
          payment_id: string | null;
          router_id: string | null;
          status: string;
          sync_acknowledged_at: string | null;
          sync_status: string;
          tenant_id: string;
          used_at: string | null;
          used_by_mac: string | null;
        };
        ComputedFields: never;
        Insert: {
          activation_started_at?: string | null;
          bound_mac?: string | null;
          code: string;
          created_at?: string;
          expires_at?: string | null;
          id?: string;
          legacy_cash_access?: boolean;
          package_id?: string | null;
          payment_id?: string | null;
          router_id?: string | null;
          status?: string;
          sync_acknowledged_at?: string | null;
          sync_status?: string;
          tenant_id: string;
          used_at?: string | null;
          used_by_mac?: string | null;
        };
        Update: {
          activation_started_at?: string | null;
          bound_mac?: string | null;
          code?: string;
          created_at?: string;
          expires_at?: string | null;
          id?: string;
          legacy_cash_access?: boolean;
          package_id?: string | null;
          payment_id?: string | null;
          router_id?: string | null;
          status?: string;
          sync_acknowledged_at?: string | null;
          sync_status?: string;
          tenant_id?: string;
          used_at?: string | null;
          used_by_mac?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "vouchers_router_id_fkey";
            columns: ["router_id"];
            isOneToOne: false;
            referencedRelation: "routers";
            referencedColumns: ["id"];
          },
        ];
      };
      work_orders: {
        Row: {
          assigned_to: string | null;
          completed_at: string | null;
          created_at: string;
          created_by: string | null;
          customer_id: string | null;
          description: string;
          id: string;
          priority: string;
          resolution_notes: string | null;
          scheduled_at: string | null;
          status: string;
          tenant_id: string;
          ticket_id: string | null;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          assigned_to?: string | null;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string | null;
          description?: string;
          id?: string;
          priority?: string;
          resolution_notes?: string | null;
          scheduled_at?: string | null;
          status?: string;
          tenant_id: string;
          ticket_id?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          assigned_to?: string | null;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string | null;
          description?: string;
          id?: string;
          priority?: string;
          resolution_notes?: string | null;
          scheduled_at?: string | null;
          status?: string;
          tenant_id?: string;
          ticket_id?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "work_orders_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "work_orders_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "work_orders_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "work_orders_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: false;
            referencedRelation: "support_tickets";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_approve_user: {
        Args: {
          p_new_tenant_name?: string;
          p_new_tenant_slug?: string;
          p_role: Database["public"]["Enums"]["app_role"];
          p_tenant_id?: string;
          p_user_id: string;
        };
        Returns: string;
      };
      apply_hotspot_outage_recovery: {
        Args: {
          p_created_by: string;
          p_items: Json;
          p_outage_ended_at: string;
          p_outage_started_at: string;
          p_reason: string;
          p_recovery_mode: string;
          p_router_id: string;
          p_tenant_id: string;
        };
        Returns: {
          batch_id: string;
          expires_at: string;
          payment_id: string;
        }[];
      };
      redeem_direct_hotspot_payment: {
        Args: {
          p_tenant_id: string;
          p_receipt: string;
          p_package_id: string;
          p_router_id: string;
          p_expires_at: string;
        };
        Returns: string;
      };
      approve_direct_mpesa_transaction: {
        Args: {
          p_customer_id: string;
          p_expires_at: string;
          p_package_id: string;
          p_reviewed_by: string;
          p_tenant_id: string;
          p_transaction_id: string;
        };
        Returns: string;
      };
      bootstrap_tenant: {
        Args: { p_full_name?: string; p_name: string; p_slug: string };
        Returns: string;
      };
      check_auth_login_throttle: {
        Args: { p_email_hash: string; p_ip_hash: string };
        Returns: {
          blocked: boolean;
          retry_after_seconds: number;
        }[];
      };
      check_router_liveness: { Args: { p_stale?: string }; Returns: number };
      claim_platform_invoice_emails: {
        Args: { p_limit?: number; p_now?: string };
        Returns: {
          collected_at: string | null;
          commission_amount: number;
          commission_rate_pct: number | null;
          created_at: string;
          due_at: string | null;
          email_attempted_at: string | null;
          email_error: string | null;
          email_sent_at: string | null;
          email_status: string;
          gross_amount: number;
          hotspot_commission_amount: number | null;
          hotspot_commission_rate_pct: number | null;
          hotspot_gross_amount: number | null;
          id: string;
          invoice_number: string | null;
          issued_at: string | null;
          mpesa_receipt: string | null;
          payment_reference: string | null;
          period_end: string;
          period_start: string;
          pppoe_commission_amount: number | null;
          pppoe_commission_rate_pct: number | null;
          pppoe_gross_amount: number | null;
          status: string;
          tenant_id: string;
          tenant_mpesa_receipt: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "platform_commissions";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      confirm_platform_shop_order_availability: {
        Args: { p_actor_id: string; p_order_id: string };
        Returns: {
          order_number: string;
          phone: string;
          total_kes: number;
        }[];
      };
      expire_customer_access:
        | { Args: Record<PropertyKey, never>; Returns: Json }
        | { Args: { p_now?: string }; Returns: Json };
      expire_platform_shop_orders: {
        Args: { p_before?: string };
        Returns: number;
      };
      expire_stale_stk_payments: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      fail_platform_shop_stk_payment: {
        Args: {
          p_checkout_request_id: string;
          p_result_code: string;
          p_result_description: string;
        };
        Returns: boolean;
      };
      fail_platform_stk_payment: {
        Args: { p_checkout_request_id: string };
        Returns: boolean;
      };
      finalize_customer_invoice_payment: {
        Args: { p_payment_id: string; p_raw_callback: Json; p_receipt: string };
        Returns: boolean;
      };
      generate_due_customer_invoices: {
        Args: { p_now?: string };
        Returns: number;
      };
      generate_monthly_platform_commission_invoices: {
        Args: { p_now?: string };
        Returns: number;
      };
      get_hotspot_outage_usage: {
        Args: {
          p_outage_started_at: string;
          p_payment_ids: string[];
          p_router_id: string;
          p_tenant_id: string;
        };
        Returns: {
          connected_seconds: number;
          has_usage: boolean;
          payment_id: string;
          was_active: boolean;
        }[];
      };
      grant_staff_internet: {
        Args: {
          p_access_type: string;
          p_actor_id: string;
          p_hotspot_package_id?: string;
          p_note?: string;
          p_pppoe_package_id?: string;
          p_pppoe_password?: string;
          p_pppoe_username?: string;
          p_router_id?: string;
          p_staff_user_id: string;
          p_tenant_id: string;
        };
        Returns: Json;
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      has_tenant_role: {
        Args: {
          _roles: Database["public"]["Enums"]["app_role"][];
          _tenant_id: string;
          _user_id: string;
        };
        Returns: boolean;
      };
      insert_presynced_vouchers: {
        Args: { p_codes: string[]; p_setting_id: string };
        Returns: number;
      };
      is_aal2: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_demo_tenant: { Args: { p_tenant_id: string }; Returns: boolean };
      is_super_admin: { Args: { _user_id: string }; Returns: boolean };
      place_platform_shop_order: {
        Args: {
          p_contact_name: string;
          p_delivery_address: string;
          p_delivery_note: string;
          p_items: Json;
          p_phone: string;
          p_tenant_id: string;
        };
        Returns: {
          order_id: string;
          order_number: string;
          total_kes: number;
        }[];
      };
      provision_isp_tenant: {
        Args: { p_business_name: string; p_full_name: string; p_phone: string };
        Returns: string;
      };
      record_auth_login_attempt: {
        Args: { p_email_hash: string; p_ip_hash: string; p_succeeded: boolean };
        Returns: {
          attempt_count: number;
          event_type: string;
          should_alert: boolean;
        }[];
      };
      record_platform_c2b_transaction: {
        Args: {
          p_amount: number;
          p_bill_ref_number: string;
          p_first_name?: string;
          p_last_name?: string;
          p_middle_name?: string;
          p_shortcode: string;
          p_transaction_id: string;
          p_transaction_time: string;
        };
        Returns: string;
      };
      record_platform_shop_stk_transaction: {
        Args: {
          p_amount_kes: number;
          p_checkout_request_id: string;
          p_receipt_number: string;
          p_shortcode: string;
          p_transaction_time: string;
        };
        Returns: string;
      };
      record_platform_stk_transaction: {
        Args: {
          p_amount: number;
          p_checkout_request_id: string;
          p_shortcode: string;
          p_transaction_id: string;
          p_transaction_time: string;
        };
        Returns: string;
      };
      record_pppoe_sessions: {
        Args: { p_router_id: string; p_sessions: Json; p_tenant_id: string };
        Returns: number;
      };
      refresh_overdue_tenant_billing: {
        Args: { p_now?: string };
        Returns: number;
      };
      remove_tenant_member: {
        Args: { p_actor_id: string; p_user_id: string };
        Returns: undefined;
      };
      respond_platform_shop_rfq: {
        Args: { p_accept: boolean; p_phone: string; p_rfq_number: string };
        Returns: {
          order_id: string;
          order_number: string;
          order_status: string;
          total_kes: number;
        }[];
      };
      rollup_router_metrics: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      rotate_router_token: {
        Args: { p_revoke_device?: boolean; p_router_id: string };
        Returns: string;
      };
      save_platform_shop_rfq_quote: {
        Args: {
          p_actor_id: string;
          p_admin_note: string;
          p_quote_items: Json;
          p_quote_shipping_kes: number;
          p_quote_terms: string;
          p_quote_valid_until: string;
          p_rfq_id: string;
          p_status: string;
        };
        Returns: number;
      };
      save_voucher_inventory_settings: {
        Args: {
          p_batch_size: number;
          p_enabled: boolean;
          p_maximum_stock: number;
          p_minimum_stock: number;
          p_package_id: string;
          p_router_id: string;
          p_target_stock: number;
          p_tenant_id: string;
        };
        Returns: string;
      };
      seed_demo_workspace: { Args: Record<PropertyKey, never>; Returns: string };
      settle_presynced_hotspot_payment: {
        Args: {
          p_legacy_expires_at: string;
          p_payment_id: string;
          p_raw_callback: Json;
          p_receipt: string;
        };
        Returns: {
          assigned_voucher_code: string;
          fulfillment_status: string;
        }[];
      };
      submit_platform_shop_rfq: {
        Args: {
          p_boq_storage_path: string;
          p_company_name: string;
          p_contact_name: string;
          p_delivery_address: string;
          p_delivery_note: string;
          p_email: string;
          p_phone: string;
          p_project_summary: string;
          p_requested_items: Json;
          p_shipping_county: string;
          p_shipping_town: string;
        };
        Returns: {
          rfq_id: string;
          rfq_number: string;
        }[];
      };
      tenant_failed_payment_counts: {
        Args: { p_since: string; p_tenant_id: string };
        Returns: {
          customer_id: string;
          unsuccessful_payment_count: number;
        }[];
      };
      tenant_revenue_by_month: {
        Args: { p_months?: number; p_tenant_id: string };
        Returns: {
          month: string;
          revenue: number;
          successful_payment_count: number;
        }[];
      };
      tenants_with_role: {
        Args: { _roles: Database["public"]["Enums"]["app_role"][] };
        Returns: string[];
      };
      update_tenant_member_roles: {
        Args: {
          p_actor_id: string;
          p_roles: Database["public"]["Enums"]["app_role"][];
          p_user_id: string;
        };
        Returns: undefined;
      };
      user_tenant_id: { Args: { _user_id: string }; Returns: string };
    };
    Enums: {
      app_role:
        | "super_admin"
        | "tenant_admin"
        | "technician"
        | "billing_agent"
        | "support_staff"
        | "end_user"
        | "demo_viewer";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "super_admin",
        "tenant_admin",
        "technician",
        "billing_agent",
        "support_staff",
        "end_user",
        "demo_viewer",
      ],
    },
  },
} as const;
