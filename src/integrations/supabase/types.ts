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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      admin_audit_logs: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          details: Json | null
          id: string
          ip_address: string | null
          target_id: string | null
          target_type: string
        }
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          details?: Json | null
          id?: string
          ip_address?: string | null
          target_id?: string | null
          target_type?: string
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          details?: Json | null
          id?: string
          ip_address?: string | null
          target_id?: string | null
          target_type?: string
        }
        Relationships: []
      }
      admin_permissions: {
        Row: {
          created_at: string
          id: string
          is_allowed: boolean
          permission: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Insert: {
          created_at?: string
          id?: string
          is_allowed?: boolean
          permission: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          created_at?: string
          id?: string
          is_allowed?: boolean
          permission?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      ai_chat_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          metadata: Json | null
          role: string
          user_id: string
        }
        Insert: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          role?: string
          user_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      api_ip_whitelist: {
        Row: {
          created_at: string
          description: string | null
          id: string
          ip_address: string
          is_active: boolean
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          ip_address: string
          is_active?: boolean
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          ip_address?: string
          is_active?: boolean
          user_id?: string
        }
        Relationships: []
      }
      api_provider_public_names: {
        Row: {
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        Insert: {
          id: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      api_providers: {
        Row: {
          api_key: string
          api_type: string
          api_url: string
          auto_sync_names: boolean
          auto_sync_prices: boolean
          auto_sync_services: boolean
          created_at: string
          currency_rate: number
          filter_html: boolean
          id: string
          is_active: boolean
          markup_agent: number
          markup_collaborator: number
          markup_distributor: number
          markup_percent: number
          markup_retail: number
          name: string
          order_sync_limit: number
          pricing_mode: string
        }
        Insert: {
          api_key: string
          api_type?: string
          api_url: string
          auto_sync_names?: boolean
          auto_sync_prices?: boolean
          auto_sync_services?: boolean
          created_at?: string
          currency_rate?: number
          filter_html?: boolean
          id?: string
          is_active?: boolean
          markup_agent?: number
          markup_collaborator?: number
          markup_distributor?: number
          markup_percent?: number
          markup_retail?: number
          name: string
          order_sync_limit?: number
          pricing_mode?: string
        }
        Update: {
          api_key?: string
          api_type?: string
          api_url?: string
          auto_sync_names?: boolean
          auto_sync_prices?: boolean
          auto_sync_services?: boolean
          created_at?: string
          currency_rate?: number
          filter_html?: boolean
          id?: string
          is_active?: boolean
          markup_agent?: number
          markup_collaborator?: number
          markup_distributor?: number
          markup_percent?: number
          markup_retail?: number
          name?: string
          order_sync_limit?: number
          pricing_mode?: string
        }
        Relationships: []
      }
      bank_accounts: {
        Row: {
          account_name: string
          account_number: string
          bank_code: string
          bank_name: string
          created_at: string
          id: string
          is_active: boolean
          sort_order: number
        }
        Insert: {
          account_name: string
          account_number: string
          bank_code: string
          bank_name: string
          created_at?: string
          id?: string
          is_active?: boolean
          sort_order?: number
        }
        Update: {
          account_name?: string
          account_number?: string
          bank_code?: string
          bank_name?: string
          created_at?: string
          id?: string
          is_active?: boolean
          sort_order?: number
        }
        Relationships: []
      }
      blocked_ips: {
        Row: {
          blocked_by: string | null
          created_at: string
          id: string
          ip_address: string
          reason: string | null
          user_id: string | null
        }
        Insert: {
          blocked_by?: string | null
          created_at?: string
          id?: string
          ip_address: string
          reason?: string | null
          user_id?: string | null
        }
        Update: {
          blocked_by?: string | null
          created_at?: string
          id?: string
          ip_address?: string
          reason?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      blog_categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      blog_posts: {
        Row: {
          author_id: string
          category_id: string | null
          content: string | null
          created_at: string
          excerpt: string | null
          featured_image: string | null
          id: string
          is_featured: boolean
          meta_description: string | null
          meta_title: string | null
          published_at: string | null
          slug: string
          status: string
          tags: string[] | null
          title: string
          updated_at: string
          view_count: number
        }
        Insert: {
          author_id: string
          category_id?: string | null
          content?: string | null
          created_at?: string
          excerpt?: string | null
          featured_image?: string | null
          id?: string
          is_featured?: boolean
          meta_description?: string | null
          meta_title?: string | null
          published_at?: string | null
          slug: string
          status?: string
          tags?: string[] | null
          title: string
          updated_at?: string
          view_count?: number
        }
        Update: {
          author_id?: string
          category_id?: string | null
          content?: string | null
          created_at?: string
          excerpt?: string | null
          featured_image?: string | null
          id?: string
          is_featured?: boolean
          meta_description?: string | null
          meta_title?: string | null
          published_at?: string | null
          slug?: string
          status?: string
          tags?: string[] | null
          title?: string
          updated_at?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "blog_posts_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "blog_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          description: string | null
          enable_bulk_order: boolean
          icon: string | null
          id: string
          is_active: boolean
          name: string
          parent_id: string | null
          platform_id: string | null
          slug: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          description?: string | null
          enable_bulk_order?: boolean
          icon?: string | null
          id?: string
          is_active?: boolean
          name: string
          parent_id?: string | null
          platform_id?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          enable_bulk_order?: boolean
          icon?: string | null
          id?: string
          is_active?: boolean
          name?: string
          parent_id?: string | null
          platform_id?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "categories_platform_id_fkey"
            columns: ["platform_id"]
            isOneToOne: false
            referencedRelation: "platforms"
            referencedColumns: ["id"]
          },
        ]
      }
      child_site_orders: {
        Row: {
          charge: number
          child_charge: number
          child_site_id: string
          child_user_id: string | null
          created_at: string
          external_order_id: string | null
          id: string
          link: string
          parent_order_id: string | null
          quantity: number
          service_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          charge?: number
          child_charge?: number
          child_site_id: string
          child_user_id?: string | null
          created_at?: string
          external_order_id?: string | null
          id?: string
          link?: string
          parent_order_id?: string | null
          quantity?: number
          service_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          charge?: number
          child_charge?: number
          child_site_id?: string
          child_user_id?: string | null
          created_at?: string
          external_order_id?: string | null
          id?: string
          link?: string
          parent_order_id?: string | null
          quantity?: number
          service_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_site_orders_child_site_id_fkey"
            columns: ["child_site_id"]
            isOneToOne: false
            referencedRelation: "child_sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_site_orders_child_user_id_fkey"
            columns: ["child_user_id"]
            isOneToOne: false
            referencedRelation: "child_site_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_site_orders_parent_order_id_fkey"
            columns: ["parent_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_site_orders_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      child_site_service_config: {
        Row: {
          child_site_id: string
          created_at: string
          custom_markup: number | null
          custom_price: number | null
          id: string
          is_visible: boolean
          service_id: string
          updated_at: string
        }
        Insert: {
          child_site_id: string
          created_at?: string
          custom_markup?: number | null
          custom_price?: number | null
          id?: string
          is_visible?: boolean
          service_id: string
          updated_at?: string
        }
        Update: {
          child_site_id?: string
          created_at?: string
          custom_markup?: number | null
          custom_price?: number | null
          id?: string
          is_visible?: boolean
          service_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_site_service_config_child_site_id_fkey"
            columns: ["child_site_id"]
            isOneToOne: false
            referencedRelation: "child_sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_site_service_config_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      child_site_settings: {
        Row: {
          announcement_html: string | null
          auto_deposit_enabled: boolean | null
          bank_accounts: Json | null
          child_site_id: string
          created_at: string
          deposit_syntax: string | null
          id: string
          show_announcement: boolean | null
          site_description: string | null
          site_name: string | null
          telegram_bot_token: string | null
          updated_at: string
          welcome_message: string | null
        }
        Insert: {
          announcement_html?: string | null
          auto_deposit_enabled?: boolean | null
          bank_accounts?: Json | null
          child_site_id: string
          created_at?: string
          deposit_syntax?: string | null
          id?: string
          show_announcement?: boolean | null
          site_description?: string | null
          site_name?: string | null
          telegram_bot_token?: string | null
          updated_at?: string
          welcome_message?: string | null
        }
        Update: {
          announcement_html?: string | null
          auto_deposit_enabled?: boolean | null
          bank_accounts?: Json | null
          child_site_id?: string
          created_at?: string
          deposit_syntax?: string | null
          id?: string
          show_announcement?: boolean | null
          site_description?: string | null
          site_name?: string | null
          telegram_bot_token?: string | null
          updated_at?: string
          welcome_message?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "child_site_settings_child_site_id_fkey"
            columns: ["child_site_id"]
            isOneToOne: true
            referencedRelation: "child_sites"
            referencedColumns: ["id"]
          },
        ]
      }
      child_site_transactions: {
        Row: {
          admin_note: string | null
          amount: number
          balance_after: number
          balance_before: number
          child_site_id: string
          child_user_id: string
          created_at: string
          description: string | null
          id: string
          payment_method: string | null
          status: string
          type: string
        }
        Insert: {
          admin_note?: string | null
          amount?: number
          balance_after?: number
          balance_before?: number
          child_site_id: string
          child_user_id: string
          created_at?: string
          description?: string | null
          id?: string
          payment_method?: string | null
          status?: string
          type?: string
        }
        Update: {
          admin_note?: string | null
          amount?: number
          balance_after?: number
          balance_before?: number
          child_site_id?: string
          child_user_id?: string
          created_at?: string
          description?: string | null
          id?: string
          payment_method?: string | null
          status?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_site_transactions_child_site_id_fkey"
            columns: ["child_site_id"]
            isOneToOne: false
            referencedRelation: "child_sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_site_transactions_child_user_id_fkey"
            columns: ["child_user_id"]
            isOneToOne: false
            referencedRelation: "child_site_users"
            referencedColumns: ["id"]
          },
        ]
      }
      child_site_users: {
        Row: {
          balance: number
          child_site_id: string
          created_at: string
          email: string
          full_name: string | null
          id: string
          is_banned: boolean
          password_hash: string
          phone: string | null
          telegram_chat_id: string | null
          updated_at: string
          username: string
        }
        Insert: {
          balance?: number
          child_site_id: string
          created_at?: string
          email: string
          full_name?: string | null
          id?: string
          is_banned?: boolean
          password_hash: string
          phone?: string | null
          telegram_chat_id?: string | null
          updated_at?: string
          username: string
        }
        Update: {
          balance?: number
          child_site_id?: string
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          is_banned?: boolean
          password_hash?: string
          phone?: string | null
          telegram_chat_id?: string | null
          updated_at?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_site_users_child_site_id_fkey"
            columns: ["child_site_id"]
            isOneToOne: false
            referencedRelation: "child_sites"
            referencedColumns: ["id"]
          },
        ]
      }
      child_sites: {
        Row: {
          admin_email: string
          admin_note: string | null
          admin_username: string
          api_token: string
          auto_bank: boolean
          contact_zalo: string | null
          created_at: string
          domain: string
          id: string
          is_active: boolean
          markup_percent: number
          nameservers: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          admin_email: string
          admin_note?: string | null
          admin_username: string
          api_token?: string
          auto_bank?: boolean
          contact_zalo?: string | null
          created_at?: string
          domain: string
          id?: string
          is_active?: boolean
          markup_percent?: number
          nameservers?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_email?: string
          admin_note?: string | null
          admin_username?: string
          api_token?: string
          auto_bank?: boolean
          contact_zalo?: string | null
          created_at?: string
          domain?: string
          id?: string
          is_active?: boolean
          markup_percent?: number
          nameservers?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      contact_links: {
        Row: {
          created_at: string
          icon_url: string | null
          id: string
          is_active: boolean
          sort_order: number
          title: string
          url: string
        }
        Insert: {
          created_at?: string
          icon_url?: string | null
          id?: string
          is_active?: boolean
          sort_order?: number
          title: string
          url?: string
        }
        Update: {
          created_at?: string
          icon_url?: string | null
          id?: string
          is_active?: boolean
          sort_order?: number
          title?: string
          url?: string
        }
        Relationships: []
      }
      faqs: {
        Row: {
          answer: string
          created_at: string
          id: string
          is_active: boolean
          question: string
          sort_order: number
        }
        Insert: {
          answer?: string
          created_at?: string
          id?: string
          is_active?: boolean
          question: string
          sort_order?: number
        }
        Update: {
          answer?: string
          created_at?: string
          id?: string
          is_active?: boolean
          question?: string
          sort_order?: number
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          id: string
          service_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          service_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          service_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_updates: {
        Row: {
          category: string
          created_at: string
          description: string
          details: Json | null
          icon: string | null
          id: string
          is_read: boolean
          title: string
          version: string
        }
        Insert: {
          category?: string
          created_at?: string
          description?: string
          details?: Json | null
          icon?: string | null
          id?: string
          is_read?: boolean
          title: string
          version?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          details?: Json | null
          icon?: string | null
          id?: string
          is_read?: boolean
          title?: string
          version?: string
        }
        Relationships: []
      }
      flash_sales: {
        Row: {
          apply_all: boolean
          category_ids: string[] | null
          created_at: string
          description: string | null
          discount_type: string
          discount_value: number
          end_at: string
          id: string
          is_active: boolean
          max_uses: number
          name: string
          service_ids: string[] | null
          start_at: string
          used_count: number
        }
        Insert: {
          apply_all?: boolean
          category_ids?: string[] | null
          created_at?: string
          description?: string | null
          discount_type?: string
          discount_value?: number
          end_at: string
          id?: string
          is_active?: boolean
          max_uses?: number
          name: string
          service_ids?: string[] | null
          start_at: string
          used_count?: number
        }
        Update: {
          apply_all?: boolean
          category_ids?: string[] | null
          created_at?: string
          description?: string | null
          discount_type?: string
          discount_value?: number
          end_at?: string
          id?: string
          is_active?: boolean
          max_uses?: number
          name?: string
          service_ids?: string[] | null
          start_at?: string
          used_count?: number
        }
        Relationships: []
      }
      gift_code_attempts: {
        Row: {
          attempt_count: number
          blocked_until: string | null
          id: string
          last_attempt_at: string
          user_id: string
        }
        Insert: {
          attempt_count?: number
          blocked_until?: string | null
          id?: string
          last_attempt_at?: string
          user_id: string
        }
        Update: {
          attempt_count?: number
          blocked_until?: string | null
          id?: string
          last_attempt_at?: string
          user_id?: string
        }
        Relationships: []
      }
      gift_code_usages: {
        Row: {
          amount: number
          code_id: string
          id: string
          used_at: string
          user_id: string
        }
        Insert: {
          amount?: number
          code_id: string
          id?: string
          used_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          code_id?: string
          id?: string
          used_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gift_code_usages_code_id_fkey"
            columns: ["code_id"]
            isOneToOne: false
            referencedRelation: "gift_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      gift_codes: {
        Row: {
          code: string
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean
          max_discount: number
          max_uses: number
          min_order: number
          type: string
          used_count: number
          value: number
        }
        Insert: {
          code: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_discount?: number
          max_uses?: number
          min_order?: number
          type?: string
          used_count?: number
          value?: number
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_discount?: number
          max_uses?: number
          min_order?: number
          type?: string
          used_count?: number
          value?: number
        }
        Relationships: []
      }
      landing_pages: {
        Row: {
          category_id: string | null
          content: string | null
          created_at: string
          featured_image: string | null
          hero_description: string | null
          hero_title: string | null
          id: string
          is_active: boolean
          meta_description: string | null
          meta_title: string | null
          platform_id: string | null
          slug: string
          sort_order: number
          title: string
          updated_at: string
        }
        Insert: {
          category_id?: string | null
          content?: string | null
          created_at?: string
          featured_image?: string | null
          hero_description?: string | null
          hero_title?: string | null
          id?: string
          is_active?: boolean
          meta_description?: string | null
          meta_title?: string | null
          platform_id?: string | null
          slug: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          content?: string | null
          created_at?: string
          featured_image?: string | null
          hero_description?: string | null
          hero_title?: string | null
          id?: string
          is_active?: boolean
          meta_description?: string | null
          meta_title?: string | null
          platform_id?: string | null
          slug?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "landing_pages_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "landing_pages_platform_id_fkey"
            columns: ["platform_id"]
            isOneToOne: false
            referencedRelation: "platforms"
            referencedColumns: ["id"]
          },
        ]
      }
      login_logs: {
        Row: {
          created_at: string
          id: string
          ip_address: string | null
          location: string | null
          status: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          ip_address?: string | null
          location?: string | null
          status?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          ip_address?: string | null
          location?: string | null
          status?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      loyalty_points: {
        Row: {
          created_at: string
          description: string | null
          id: string
          order_id: string | null
          points: number
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          order_id?: string | null
          points?: number
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          order_id?: string | null
          points?: number
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_points_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_config: {
        Row: {
          created_at: string
          href: string
          icon: string | null
          id: string
          is_system: boolean
          is_visible: boolean
          label: string
          menu_group: string
          menu_key: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          href: string
          icon?: string | null
          id?: string
          is_system?: boolean
          is_visible?: boolean
          label: string
          menu_group?: string
          menu_key: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          href?: string
          icon?: string | null
          id?: string
          is_system?: boolean
          is_visible?: boolean
          label?: string
          menu_group?: string
          menu_key?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string
          metadata: Json | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          metadata?: Json | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          metadata?: Json | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      order_templates: {
        Row: {
          comment_text: string | null
          created_at: string
          drip_feed: boolean | null
          drip_feed_interval: number | null
          drip_feed_runs: number | null
          id: string
          link: string
          name: string
          quantity: number
          reaction: string | null
          service_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          comment_text?: string | null
          created_at?: string
          drip_feed?: boolean | null
          drip_feed_interval?: number | null
          drip_feed_runs?: number | null
          id?: string
          link?: string
          name: string
          quantity?: number
          reaction?: string | null
          service_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          comment_text?: string | null
          created_at?: string
          drip_feed?: boolean | null
          drip_feed_interval?: number | null
          drip_feed_runs?: number | null
          id?: string
          link?: string
          name?: string
          quantity?: number
          reaction?: string | null
          service_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_templates_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          admin_note: string | null
          charge: number
          created_at: string
          drip_feed: boolean | null
          drip_feed_interval: number | null
          drip_feed_runs: number | null
          id: string
          link: string
          provider_order_id: string | null
          quantity: number
          reaction: string | null
          remains: number | null
          scheduled_at: string | null
          service_id: string | null
          service_server_id: string | null
          start_count: number | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          admin_note?: string | null
          charge?: number
          created_at?: string
          drip_feed?: boolean | null
          drip_feed_interval?: number | null
          drip_feed_runs?: number | null
          id?: string
          link: string
          provider_order_id?: string | null
          quantity: number
          reaction?: string | null
          remains?: number | null
          scheduled_at?: string | null
          service_id?: string | null
          service_server_id?: string | null
          start_count?: number | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          charge?: number
          created_at?: string
          drip_feed?: boolean | null
          drip_feed_interval?: number | null
          drip_feed_runs?: number | null
          id?: string
          link?: string
          provider_order_id?: string | null
          quantity?: number
          reaction?: string | null
          remains?: number | null
          scheduled_at?: string | null
          service_id?: string | null
          service_server_id?: string | null
          start_count?: number | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_service_server_id_fkey"
            columns: ["service_server_id"]
            isOneToOne: false
            referencedRelation: "service_servers"
            referencedColumns: ["id"]
          },
        ]
      }
      platforms: {
        Row: {
          auto_getlink: boolean
          created_at: string
          description: string | null
          icon: string | null
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          slug: string
          sort_order: number
        }
        Insert: {
          auto_getlink?: boolean
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          auto_getlink?: boolean
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          api_key: string | null
          avatar_url: string | null
          balance: number
          created_at: string
          deposit_content: string | null
          email_notifications: boolean
          email_notify_deposit: boolean
          email_notify_order: boolean
          email_notify_refund: boolean
          email_verified: boolean
          facebook_url: string | null
          full_name: string | null
          id: string
          is_banned: boolean
          phone: string | null
          telegram_balance_alert: number | null
          telegram_chat_id: string | null
          telegram_notifications: boolean | null
          telegram_notify_deposit: boolean
          telegram_notify_news: boolean
          telegram_notify_order: boolean
          telegram_notify_refund: boolean
          telegram_otp: boolean | null
          total_points: number
          updated_at: string
          user_id: string
          username: string | null
        }
        Insert: {
          api_key?: string | null
          avatar_url?: string | null
          balance?: number
          created_at?: string
          deposit_content?: string | null
          email_notifications?: boolean
          email_notify_deposit?: boolean
          email_notify_order?: boolean
          email_notify_refund?: boolean
          email_verified?: boolean
          facebook_url?: string | null
          full_name?: string | null
          id?: string
          is_banned?: boolean
          phone?: string | null
          telegram_balance_alert?: number | null
          telegram_chat_id?: string | null
          telegram_notifications?: boolean | null
          telegram_notify_deposit?: boolean
          telegram_notify_news?: boolean
          telegram_notify_order?: boolean
          telegram_notify_refund?: boolean
          telegram_otp?: boolean | null
          total_points?: number
          updated_at?: string
          user_id: string
          username?: string | null
        }
        Update: {
          api_key?: string | null
          avatar_url?: string | null
          balance?: number
          created_at?: string
          deposit_content?: string | null
          email_notifications?: boolean
          email_notify_deposit?: boolean
          email_notify_order?: boolean
          email_notify_refund?: boolean
          email_verified?: boolean
          facebook_url?: string | null
          full_name?: string | null
          id?: string
          is_banned?: boolean
          phone?: string | null
          telegram_balance_alert?: number | null
          telegram_chat_id?: string | null
          telegram_notifications?: boolean | null
          telegram_notify_deposit?: boolean
          telegram_notify_news?: boolean
          telegram_notify_order?: boolean
          telegram_notify_refund?: boolean
          telegram_otp?: boolean | null
          total_points?: number
          updated_at?: string
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      promotions: {
        Row: {
          bonus_percent: number
          created_at: string
          id: string
          is_active: boolean
          min_amount: number
          name: string
          sort_order: number
        }
        Insert: {
          bonus_percent?: number
          created_at?: string
          id?: string
          is_active?: boolean
          min_amount?: number
          name: string
          sort_order?: number
        }
        Update: {
          bonus_percent?: number
          created_at?: string
          id?: string
          is_active?: boolean
          min_amount?: number
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      push_preferences: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          notify_deposit: boolean
          notify_order_status: boolean
          notify_system: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          notify_deposit?: boolean
          notify_order_status?: boolean
          notify_system?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          notify_deposit?: boolean
          notify_order_status?: boolean
          notify_system?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ranks: {
        Row: {
          color: string | null
          created_at: string
          description: string | null
          discount_percent: number
          icon: string | null
          id: string
          is_active: boolean
          min_deposit: number
          name: string
          sort_order: number
        }
        Insert: {
          color?: string | null
          created_at?: string
          description?: string | null
          discount_percent?: number
          icon?: string | null
          id?: string
          is_active?: boolean
          min_deposit?: number
          name: string
          sort_order?: number
        }
        Update: {
          color?: string | null
          created_at?: string
          description?: string | null
          discount_percent?: number
          icon?: string | null
          id?: string
          is_active?: boolean
          min_deposit?: number
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      referral_bank_accounts: {
        Row: {
          account_holder: string
          account_number: string
          bank_name: string
          created_at: string
          id: string
          is_default: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          account_holder: string
          account_number: string
          bank_name: string
          created_at?: string
          id?: string
          is_default?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          account_holder?: string
          account_number?: string
          bank_name?: string
          created_at?: string
          id?: string
          is_default?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referral_codes: {
        Row: {
          code: string
          commission_percent: number
          created_at: string
          id: string
          is_active: boolean
          total_earned: number
          total_referrals: number
          user_id: string
        }
        Insert: {
          code: string
          commission_percent?: number
          created_at?: string
          id?: string
          is_active?: boolean
          total_earned?: number
          total_referrals?: number
          user_id: string
        }
        Update: {
          code?: string
          commission_percent?: number
          created_at?: string
          id?: string
          is_active?: boolean
          total_earned?: number
          total_referrals?: number
          user_id?: string
        }
        Relationships: []
      }
      referral_earnings: {
        Row: {
          amount: number
          commission_percent: number
          created_at: string
          id: string
          order_id: string | null
          referred_user_id: string | null
          referrer_id: string
          status: string
        }
        Insert: {
          amount?: number
          commission_percent?: number
          created_at?: string
          id?: string
          order_id?: string | null
          referred_user_id?: string | null
          referrer_id: string
          status?: string
        }
        Update: {
          amount?: number
          commission_percent?: number
          created_at?: string
          id?: string
          order_id?: string | null
          referred_user_id?: string | null
          referrer_id?: string
          status?: string
        }
        Relationships: []
      }
      referral_withdrawals: {
        Row: {
          account_holder: string
          account_number: string
          admin_note: string | null
          amount: number
          bank_name: string
          created_at: string
          id: string
          processed_at: string | null
          status: string
          user_id: string
        }
        Insert: {
          account_holder: string
          account_number: string
          admin_note?: string | null
          amount: number
          bank_name: string
          created_at?: string
          id?: string
          processed_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          account_holder?: string
          account_number?: string
          admin_note?: string | null
          amount?: number
          bank_name?: string
          created_at?: string
          id?: string
          processed_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      security_events: {
        Row: {
          created_at: string
          description: string
          event_type: string
          id: string
          ip_address: string | null
          metadata: Json | null
          resolved: boolean
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          description: string
          event_type?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          description?: string
          event_type?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          user_id?: string | null
        }
        Relationships: []
      }
      service_servers: {
        Row: {
          cost_price: number
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          markup_percent: number
          max_quantity: number
          min_quantity: number
          name: string
          note: string | null
          price_per_1000: number
          provider_id: string | null
          provider_service_id: string | null
          server_no: number
          service_id: string
          sort_order: number
          status: string
          updated_at: string
        }
        Insert: {
          cost_price?: number
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          markup_percent?: number
          max_quantity?: number
          min_quantity?: number
          name?: string
          note?: string | null
          price_per_1000?: number
          provider_id?: string | null
          provider_service_id?: string | null
          server_no?: number
          service_id: string
          sort_order?: number
          status?: string
          updated_at?: string
        }
        Update: {
          cost_price?: number
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          markup_percent?: number
          max_quantity?: number
          min_quantity?: number
          name?: string
          note?: string | null
          price_per_1000?: number
          provider_id?: string | null
          provider_service_id?: string | null
          server_no?: number
          service_id?: string
          sort_order?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_servers_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "api_providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_servers_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          allow_cancel: boolean
          allow_dripfeed: boolean
          allow_refill: boolean
          avg_completion_time: number
          category_id: string | null
          cost_price: number
          created_at: string
          description: string | null
          enable_reactions: boolean
          id: string
          is_active: boolean
          max_quantity: number
          min_quantity: number
          name: string
          name_color: string | null
          order_mode: string
          price_per_1000: number
          provider_id: string | null
          provider_service_id: string | null
          rank_prices: Json
          reaction_mode: string
          server_status: string
          server_status_color: string | null
          service_type: string
          sort_order: number
        }
        Insert: {
          allow_cancel?: boolean
          allow_dripfeed?: boolean
          allow_refill?: boolean
          avg_completion_time?: number
          category_id?: string | null
          cost_price?: number
          created_at?: string
          description?: string | null
          enable_reactions?: boolean
          id?: string
          is_active?: boolean
          max_quantity?: number
          min_quantity?: number
          name: string
          name_color?: string | null
          order_mode?: string
          price_per_1000?: number
          provider_id?: string | null
          provider_service_id?: string | null
          rank_prices?: Json
          reaction_mode?: string
          server_status?: string
          server_status_color?: string | null
          service_type?: string
          sort_order?: number
        }
        Update: {
          allow_cancel?: boolean
          allow_dripfeed?: boolean
          allow_refill?: boolean
          avg_completion_time?: number
          category_id?: string | null
          cost_price?: number
          created_at?: string
          description?: string | null
          enable_reactions?: boolean
          id?: string
          is_active?: boolean
          max_quantity?: number
          min_quantity?: number
          name?: string
          name_color?: string | null
          order_mode?: string
          price_per_1000?: number
          provider_id?: string | null
          provider_service_id?: string | null
          rank_prices?: Json
          reaction_mode?: string
          server_status?: string
          server_status_color?: string | null
          service_type?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "services_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "api_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        Insert: {
          key: string
          updated_at?: string
          value?: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      support_videos: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          sort_order: number
          title: string
          video_url: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          sort_order?: number
          title: string
          video_url?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          sort_order?: number
          title?: string
          video_url?: string
        }
        Relationships: []
      }
      ticket_messages: {
        Row: {
          created_at: string
          id: string
          is_admin: boolean
          message: string
          ticket_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_admin?: boolean
          message: string
          ticket_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_admin?: boolean
          message?: string
          ticket_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets: {
        Row: {
          created_at: string
          id: string
          priority: string
          status: string
          subject: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          priority?: string
          status?: string
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          priority?: string
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          admin_note: string | null
          amount: number
          balance_after: number
          balance_before: number
          created_at: string
          description: string | null
          id: string
          payment_method: string | null
          status: string
          transaction_ref: string | null
          type: string
          user_id: string
        }
        Insert: {
          admin_note?: string | null
          amount?: number
          balance_after?: number
          balance_before?: number
          created_at?: string
          description?: string | null
          id?: string
          payment_method?: string | null
          status?: string
          transaction_ref?: string | null
          type?: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          amount?: number
          balance_after?: number
          balance_before?: number
          created_at?: string
          description?: string | null
          id?: string
          payment_method?: string | null
          status?: string
          transaction_ref?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      user_2fa: {
        Row: {
          backup_codes: string[] | null
          created_at: string
          id: string
          is_enabled: boolean
          secret: string
          updated_at: string
          user_id: string
          verified_at: string | null
        }
        Insert: {
          backup_codes?: string[] | null
          created_at?: string
          id?: string
          is_enabled?: boolean
          secret: string
          updated_at?: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          backup_codes?: string[] | null
          created_at?: string
          id?: string
          is_enabled?: boolean
          secret?: string
          updated_at?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_sessions: {
        Row: {
          created_at: string
          device_info: string | null
          id: string
          ip_address: string | null
          is_current: boolean
          last_active: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          device_info?: string | null
          id?: string
          ip_address?: string | null
          is_current?: boolean
          last_active?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          device_info?: string | null
          id?: string
          ip_address?: string | null
          is_current?: boolean
          last_active?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      web_announcements: {
        Row: {
          content: string
          created_at: string
          id: string
          image_url: string | null
          is_pinned: boolean
          is_visible: boolean
          show_popup: boolean
          updated_at: string
        }
        Insert: {
          content?: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_pinned?: boolean
          is_visible?: boolean
          show_popup?: boolean
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_pinned?: boolean
          is_visible?: boolean
          show_popup?: boolean
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_get_service_servers_cost: {
        Args: never
        Returns: {
          cost_price: number
          id: string
        }[]
      }
      admin_get_services_cost: {
        Args: never
        Returns: {
          cost_price: number
          id: string
        }[]
      }
      consume_gift_code: { Args: { p_code_id: string }; Returns: boolean }
      deduct_balance: {
        Args: { p_amount: number; p_user_id: string }
        Returns: number
      }
      get_user_rank: {
        Args: { p_user_id: string }
        Returns: {
          rank_color: string
          rank_discount: number
          rank_icon: string
          rank_name: string
        }[]
      }
      get_user_total_deposit: { Args: { _user_id: string }; Returns: number }
      get_user_total_spent: { Args: { _user_id: string }; Returns: number }
      has_admin_permission: {
        Args: { _permission: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin_role: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "user" | "staff" | "manager"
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
    Enums: {
      app_role: ["admin", "user", "staff", "manager"],
    },
  },
} as const
