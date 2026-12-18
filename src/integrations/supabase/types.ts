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
      api_keys: {
        Row: {
          business_id: string
          created_at: string
          id: string
          key_hash: string
          key_prefix: string
          label: string
          last_used_at: string | null
          revoked_at: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          key_hash: string
          key_prefix: string
          label: string
          last_used_at?: string | null
          revoked_at?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          key_hash?: string
          key_prefix?: string
          label?: string
          last_used_at?: string | null
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "api_keys_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_keys_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      app_failures: {
        Row: {
          build_id: string | null
          business_id: string | null
          code: string | null
          created_at: string
          id: string
          message: string
          route: string | null
          step: string
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          build_id?: string | null
          business_id?: string | null
          code?: string | null
          created_at?: string
          id?: string
          message: string
          route?: string | null
          step: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          build_id?: string | null
          business_id?: string | null
          code?: string | null
          created_at?: string
          id?: string
          message?: string
          route?: string | null
          step?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          actor_id: string
          created_at: string
          event_type: string
          id: string
          payload: Json | null
          referral_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          event_type: string
          id?: string
          payload?: Json | null
          referral_id?: string | null
        }
        Update: {
          actor_id?: string
          created_at?: string
          event_type?: string
          id?: string
          payload?: Json | null
          referral_id?: string | null
        }
        Relationships: []
      }
      badges: {
        Row: {
          badge_type: string
          description: string | null
          icon: string | null
          id: string
          name: string
          threshold: number
        }
        ComputedFields: never
        Insert: {
          badge_type?: string
          description?: string | null
          icon?: string | null
          id?: string
          name: string
          threshold?: number
        }
        Update: {
          badge_type?: string
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
          threshold?: number
        }
        Relationships: []
      }
      boost_requests: {
        Row: {
          business_id: string
          clicks: number | null
          created_at: string
          ended_at: string | null
          id: string
          impressions: number | null
          note: string | null
          profile_views: number | null
          quote_requests: number | null
          referrals: number | null
          service_area: string
          spend: number | null
          start_date: string
          started_at: string | null
          status: string
          trade: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          clicks?: number | null
          created_at?: string
          ended_at?: string | null
          id?: string
          impressions?: number | null
          note?: string | null
          profile_views?: number | null
          quote_requests?: number | null
          referrals?: number | null
          service_area: string
          spend?: number | null
          start_date: string
          started_at?: string | null
          status?: string
          trade: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          clicks?: number | null
          created_at?: string
          ended_at?: string | null
          id?: string
          impressions?: number | null
          note?: string | null
          profile_views?: number | null
          quote_requests?: number | null
          referrals?: number | null
          service_area?: string
          spend?: number | null
          start_date?: string
          started_at?: string | null
          status?: string
          trade?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "boost_requests_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boost_requests_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      business_daily_views: {
        Row: {
          business_id: string
          day: string
          kind: string
          views: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          day: string
          kind: string
          views?: number
        }
        Update: {
          business_id?: string
          day?: string
          kind?: string
          views?: number
        }
        Relationships: [
          {
            foreignKeyName: "business_daily_views_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_daily_views_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      business_invites: {
        Row: {
          code: string
          created_at: string
          id: string
          inviter_email: string | null
          inviter_user_id: string | null
          joined_at: string | null
          joined_business_id: string | null
          listing_id: string | null
          typed_city: string | null
          typed_name: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          inviter_email?: string | null
          inviter_user_id?: string | null
          joined_at?: string | null
          joined_business_id?: string | null
          listing_id?: string | null
          typed_city?: string | null
          typed_name?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          inviter_email?: string | null
          inviter_user_id?: string | null
          joined_at?: string | null
          joined_business_id?: string | null
          listing_id?: string | null
          typed_city?: string | null
          typed_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_invites_joined_business_id_fkey"
            columns: ["joined_business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_invites_joined_business_id_fkey"
            columns: ["joined_business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_invites_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "directory_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      business_lifecycle_emails: {
        Row: {
          business_id: string
          id: string
          sent_at: string
          template: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          id?: string
          sent_at?: string
          template: string
        }
        Update: {
          business_id?: string
          id?: string
          sent_at?: string
          template?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_lifecycle_emails_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_lifecycle_emails_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      business_photos: {
        Row: {
          business_id: string
          caption: string | null
          created_at: string
          id: string
          sort_order: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          caption?: string | null
          created_at?: string
          id?: string
          sort_order?: number
          storage_path: string
        }
        Update: {
          business_id?: string
          caption?: string | null
          created_at?: string
          id?: string
          sort_order?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_photos_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_photos_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      business_reviews: {
        Row: {
          body: string | null
          business_id: string
          contact_id: string | null
          created_at: string
          flag_reason: string | null
          flagged_at: string | null
          id: string
          owner_replied_at: string | null
          owner_reply: string | null
          rating: number | null
          reviewer_display_name: string | null
          reviewer_email: string | null
          status: string
          submitted_at: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          business_id: string
          contact_id?: string | null
          created_at?: string
          flag_reason?: string | null
          flagged_at?: string | null
          id?: string
          owner_replied_at?: string | null
          owner_reply?: string | null
          rating?: number | null
          reviewer_display_name?: string | null
          reviewer_email?: string | null
          status?: string
          submitted_at?: string | null
          token: string
        }
        Update: {
          body?: string | null
          business_id?: string
          contact_id?: string | null
          created_at?: string
          flag_reason?: string | null
          flagged_at?: string | null
          id?: string
          owner_replied_at?: string | null
          owner_reply?: string | null
          rating?: number | null
          reviewer_display_name?: string | null
          reviewer_email?: string | null
          status?: string
          submitted_at?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_reviews_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_reviews_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      business_trial_history: {
        Row: {
          granted_at: string
          launch_granted_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          launch_granted_at?: string | null
          user_id: string
        }
        Update: {
          granted_at?: string
          launch_granted_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      businesses: {
        Row: {
          account_status: string
          acquisition: Json | null
          app_installed_at: string | null
          brand_color: string | null
          business_email: string | null
          category: string | null
          city: string | null
          contact_outreach_consent_at: string | null
          country: string | null
          cover_image_url: string | null
          created_at: string
          current_period_end: string | null
          description: string | null
          dunning_notified_at: string | null
          first_share_at: string | null
          founded_year: number | null
          geocode_status: string | null
          geocoded_at: string | null
          google_review_url: string | null
          headline: string | null
          hours: Json | null
          id: string
          index_approved: boolean
          industry: string | null
          invite_code: string | null
          is_demo: boolean | null
          is_disabled: boolean
          is_internal: boolean
          is_published: boolean
          is_verified: boolean
          jobber_access_token_encrypted: string | null
          jobber_account_id: string | null
          jobber_integration_status: string | null
          jobber_refresh_token_encrypted: string | null
          jobber_token_expires_at: string | null
          latitude: number | null
          launch_package_status: string | null
          license_number: string | null
          logo_url: string | null
          longitude: number | null
          marketplace_listed: boolean
          name: string
          offer_amount: string | null
          offer_fine_print: string | null
          offer_trigger: string | null
          ownership_method: string | null
          ownership_status: string
          ownership_verified_at: string | null
          partner_attributed_at: string | null
          partner_id: string | null
          phone: string | null
          plan: string
          postal_code: string | null
          pro_trial_ends_at: string | null
          promo_emails_opt_out: boolean
          published_notified_at: string | null
          qr_downloaded_at: string | null
          referral_cta_label: string | null
          service_area: string | null
          service_radius_km: number | null
          services: string[] | null
          show_on_earn: boolean
          signup_notified_at: string | null
          site_header: string | null
          site_opened_at: string | null
          site_style: string | null
          slug: string | null
          social_links: Json | null
          state: string | null
          street_address: string | null
          stripe_connect_status: string | null
          stripe_connected_account_id: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          subscription_status: string | null
          team_reward_amount: number | null
          testimonials: Json | null
          trigger_delay_hours: number
          trigger_email_enabled: boolean
          trigger_sms_enabled: boolean
          trigger_template_email: string | null
          trigger_template_sms: string | null
          updated_at: string
          user_id: string
          verified: boolean | null
          website: string | null
          welcome_message: string | null
          fn_site_eligible: boolean | null
        }
        ComputedFields: "fn_site_eligible"
        Insert: {
          account_status?: string
          acquisition?: Json | null
          app_installed_at?: string | null
          brand_color?: string | null
          business_email?: string | null
          category?: string | null
          city?: string | null
          contact_outreach_consent_at?: string | null
          country?: string | null
          cover_image_url?: string | null
          created_at?: string
          current_period_end?: string | null
          description?: string | null
          dunning_notified_at?: string | null
          first_share_at?: string | null
          founded_year?: number | null
          geocode_status?: string | null
          geocoded_at?: string | null
          google_review_url?: string | null
          headline?: string | null
          hours?: Json | null
          id?: string
          index_approved?: boolean
          industry?: string | null
          invite_code?: string | null
          is_demo?: boolean | null
          is_disabled?: boolean
          is_internal?: boolean
          is_published?: boolean
          is_verified?: boolean
          jobber_access_token_encrypted?: string | null
          jobber_account_id?: string | null
          jobber_integration_status?: string | null
          jobber_refresh_token_encrypted?: string | null
          jobber_token_expires_at?: string | null
          latitude?: number | null
          launch_package_status?: string | null
          license_number?: string | null
          logo_url?: string | null
          longitude?: number | null
          marketplace_listed?: boolean
          name: string
          offer_amount?: string | null
          offer_fine_print?: string | null
          offer_trigger?: string | null
          ownership_method?: string | null
          ownership_status?: string
          ownership_verified_at?: string | null
          partner_attributed_at?: string | null
          partner_id?: string | null
          phone?: string | null
          plan?: string
          postal_code?: string | null
          pro_trial_ends_at?: string | null
          promo_emails_opt_out?: boolean
          published_notified_at?: string | null
          qr_downloaded_at?: string | null
          referral_cta_label?: string | null
          service_area?: string | null
          service_radius_km?: number | null
          services?: string[] | null
          show_on_earn?: boolean
          signup_notified_at?: string | null
          site_header?: string | null
          site_opened_at?: string | null
          site_style?: string | null
          slug?: string | null
          social_links?: Json | null
          state?: string | null
          street_address?: string | null
          stripe_connect_status?: string | null
          stripe_connected_account_id?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string | null
          team_reward_amount?: number | null
          testimonials?: Json | null
          trigger_delay_hours?: number
          trigger_email_enabled?: boolean
          trigger_sms_enabled?: boolean
          trigger_template_email?: string | null
          trigger_template_sms?: string | null
          updated_at?: string
          user_id: string
          verified?: boolean | null
          website?: string | null
          welcome_message?: string | null
        }
        Update: {
          account_status?: string
          acquisition?: Json | null
          app_installed_at?: string | null
          brand_color?: string | null
          business_email?: string | null
          category?: string | null
          city?: string | null
          contact_outreach_consent_at?: string | null
          country?: string | null
          cover_image_url?: string | null
          created_at?: string
          current_period_end?: string | null
          description?: string | null
          dunning_notified_at?: string | null
          first_share_at?: string | null
          founded_year?: number | null
          geocode_status?: string | null
          geocoded_at?: string | null
          google_review_url?: string | null
          headline?: string | null
          hours?: Json | null
          id?: string
          index_approved?: boolean
          industry?: string | null
          invite_code?: string | null
          is_demo?: boolean | null
          is_disabled?: boolean
          is_internal?: boolean
          is_published?: boolean
          is_verified?: boolean
          jobber_access_token_encrypted?: string | null
          jobber_account_id?: string | null
          jobber_integration_status?: string | null
          jobber_refresh_token_encrypted?: string | null
          jobber_token_expires_at?: string | null
          latitude?: number | null
          launch_package_status?: string | null
          license_number?: string | null
          logo_url?: string | null
          longitude?: number | null
          marketplace_listed?: boolean
          name?: string
          offer_amount?: string | null
          offer_fine_print?: string | null
          offer_trigger?: string | null
          ownership_method?: string | null
          ownership_status?: string
          ownership_verified_at?: string | null
          partner_attributed_at?: string | null
          partner_id?: string | null
          phone?: string | null
          plan?: string
          postal_code?: string | null
          pro_trial_ends_at?: string | null
          promo_emails_opt_out?: boolean
          published_notified_at?: string | null
          qr_downloaded_at?: string | null
          referral_cta_label?: string | null
          service_area?: string | null
          service_radius_km?: number | null
          services?: string[] | null
          show_on_earn?: boolean
          signup_notified_at?: string | null
          site_header?: string | null
          site_opened_at?: string | null
          site_style?: string | null
          slug?: string | null
          social_links?: Json | null
          state?: string | null
          street_address?: string | null
          stripe_connect_status?: string | null
          stripe_connected_account_id?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string | null
          team_reward_amount?: number | null
          testimonials?: Json | null
          trigger_delay_hours?: number
          trigger_email_enabled?: boolean
          trigger_sms_enabled?: boolean
          trigger_template_email?: string | null
          trigger_template_sms?: string | null
          updated_at?: string
          user_id?: string
          verified?: boolean | null
          website?: string | null
          welcome_message?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "businesses_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      callback_requests: {
        Row: {
          business_name: string | null
          city: string | null
          created_at: string
          email: string
          help_with: string | null
          id: string
          is_mock: boolean
          name: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          business_name?: string | null
          city?: string | null
          created_at?: string
          email: string
          help_with?: string | null
          id?: string
          is_mock?: boolean
          name: string
          phone?: string | null
        }
        Update: {
          business_name?: string | null
          city?: string | null
          created_at?: string
          email?: string
          help_with?: string | null
          id?: string
          is_mock?: boolean
          name?: string
          phone?: string | null
        }
        Relationships: []
      }
      campaign_contacts: {
        Row: {
          business_id: string
          consent_confirmed_at: string | null
          created_at: string
          email: string | null
          first_name: string | null
          id: string
          last_name: string | null
          opted_out: boolean
          opted_out_at: string | null
          phone: string | null
          source: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          consent_confirmed_at?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          opted_out?: boolean
          opted_out_at?: string | null
          phone?: string | null
          source?: string | null
        }
        Update: {
          business_id?: string
          consent_confirmed_at?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          opted_out?: boolean
          opted_out_at?: string | null
          phone?: string | null
          source?: string | null
        }
        Relationships: []
      }
      campaign_sends: {
        Row: {
          business_id: string
          campaign_id: string
          click_token: string | null
          clicked_at: string | null
          contact_id: string | null
          created_at: string
          failure_reason: string | null
          id: string
          message_id: string | null
          opened_at: string | null
          recipient_email: string | null
          recipient_phone: string | null
          referrer_id: string | null
          sent_at: string | null
          status: string
          step: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          campaign_id: string
          click_token?: string | null
          clicked_at?: string | null
          contact_id?: string | null
          created_at?: string
          failure_reason?: string | null
          id?: string
          message_id?: string | null
          opened_at?: string | null
          recipient_email?: string | null
          recipient_phone?: string | null
          referrer_id?: string | null
          sent_at?: string | null
          status?: string
          step?: number
        }
        Update: {
          business_id?: string
          campaign_id?: string
          click_token?: string | null
          clicked_at?: string | null
          contact_id?: string | null
          created_at?: string
          failure_reason?: string | null
          id?: string
          message_id?: string | null
          opened_at?: string | null
          recipient_email?: string | null
          recipient_phone?: string | null
          referrer_id?: string | null
          sent_at?: string | null
          status?: string
          step?: number
        }
        Relationships: [
          {
            foreignKeyName: "campaign_sends_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "referrers"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_templates: {
        Row: {
          body: string
          business_id: string | null
          channel: string
          created_at: string
          id: string
          is_system: boolean
          name: string
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          business_id?: string | null
          channel: string
          created_at?: string
          id?: string
          is_system?: boolean
          name: string
          subject?: string | null
        }
        Update: {
          body?: string
          business_id?: string | null
          channel?: string
          created_at?: string
          id?: string
          is_system?: boolean
          name?: string
          subject?: string | null
        }
        Relationships: []
      }
      campaigns: {
        Row: {
          body: string
          business_id: string
          channel: string
          clicked_count: number
          completed_at: string | null
          consent_confirmed: boolean
          created_at: string
          created_by: string
          failed_count: number
          followups_done: number
          followups_enabled: boolean
          id: string
          kind: string
          last_batch_at: string | null
          name: string
          opened_count: number
          opted_out_count: number
          scheduled_at: string | null
          segment_key: string | null
          segment_label: string | null
          sent_count: number
          started_at: string | null
          status: string
          subject: string | null
          total_recipients: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          business_id: string
          channel: string
          clicked_count?: number
          completed_at?: string | null
          consent_confirmed?: boolean
          created_at?: string
          created_by: string
          failed_count?: number
          followups_done?: number
          followups_enabled?: boolean
          id?: string
          kind?: string
          last_batch_at?: string | null
          name: string
          opened_count?: number
          opted_out_count?: number
          scheduled_at?: string | null
          segment_key?: string | null
          segment_label?: string | null
          sent_count?: number
          started_at?: string | null
          status?: string
          subject?: string | null
          total_recipients?: number
          updated_at?: string
        }
        Update: {
          body?: string
          business_id?: string
          channel?: string
          clicked_count?: number
          completed_at?: string | null
          consent_confirmed?: boolean
          created_at?: string
          created_by?: string
          failed_count?: number
          followups_done?: number
          followups_enabled?: boolean
          id?: string
          kind?: string
          last_batch_at?: string | null
          name?: string
          opened_count?: number
          opted_out_count?: number
          scheduled_at?: string | null
          segment_key?: string | null
          segment_label?: string | null
          sent_count?: number
          started_at?: string | null
          status?: string
          subject?: string | null
          total_recipients?: number
          updated_at?: string
        }
        Relationships: []
      }
      directory_chain_brands: {
        Row: {
          created_at: string
          note: string | null
          pattern: string
          phrase: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          note?: string | null
          pattern: string
          phrase?: string | null
        }
        Update: {
          created_at?: string
          note?: string | null
          pattern?: string
          phrase?: string | null
        }
        Relationships: []
      }
      directory_chain_flag_snapshot_20261125: {
        Row: {
          chain_reason: string | null
          id: string | null
          is_chain: boolean | null
        }
        ComputedFields: never
        Insert: {
          chain_reason?: string | null
          id?: string | null
          is_chain?: boolean | null
        }
        Update: {
          chain_reason?: string | null
          id?: string | null
          is_chain?: boolean | null
        }
        Relationships: []
      }
      directory_held_requests: {
        Row: {
          consent: boolean
          created_at: string
          email: string
          id: string
          kind: string
          listing_id: string
          message: string | null
          name: string
          phone: string | null
          visitor_hash: string | null
        }
        ComputedFields: never
        Insert: {
          consent?: boolean
          created_at?: string
          email: string
          id?: string
          kind: string
          listing_id: string
          message?: string | null
          name: string
          phone?: string | null
          visitor_hash?: string | null
        }
        Update: {
          consent?: boolean
          created_at?: string
          email?: string
          id?: string
          kind?: string
          listing_id?: string
          message?: string | null
          name?: string
          phone?: string | null
          visitor_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "directory_held_requests_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "directory_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_listings: {
        Row: {
          category: string
          chain_reason: string | null
          city: string | null
          claimed_business_id: string | null
          country: string
          created_at: string
          id: string
          is_chain: boolean
          latitude: number | null
          longitude: number | null
          name: string
          phone: string | null
          postal_code: string | null
          region: string | null
          slug: string
          source: string
          source_category: string | null
          source_id: string
          source_license: string | null
          source_release: string | null
          status: string
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          chain_reason?: string | null
          city?: string | null
          claimed_business_id?: string | null
          country: string
          created_at?: string
          id?: string
          is_chain?: boolean
          latitude?: number | null
          longitude?: number | null
          name: string
          phone?: string | null
          postal_code?: string | null
          region?: string | null
          slug: string
          source: string
          source_category?: string | null
          source_id: string
          source_license?: string | null
          source_release?: string | null
          status?: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          category?: string
          chain_reason?: string | null
          city?: string | null
          claimed_business_id?: string | null
          country?: string
          created_at?: string
          id?: string
          is_chain?: boolean
          latitude?: number | null
          longitude?: number | null
          name?: string
          phone?: string | null
          postal_code?: string | null
          region?: string | null
          slug?: string
          source?: string
          source_category?: string | null
          source_id?: string
          source_license?: string | null
          source_release?: string | null
          status?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "directory_listings_claimed_business_id_fkey"
            columns: ["claimed_business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "directory_listings_claimed_business_id_fkey"
            columns: ["claimed_business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_referral_interest: {
        Row: {
          created_at: string
          email: string | null
          id: string
          listing_id: string
          visitor_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          listing_id: string
          visitor_hash: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          listing_id?: string
          visitor_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "directory_referral_interest_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "directory_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_removal_requests: {
        Row: {
          created_at: string
          email: string
          id: string
          listing_id: string
          reason: string | null
          requester_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          listing_id: string
          reason?: string | null
          requester_name: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          listing_id?: string
          reason?: string | null
          requester_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "directory_removal_requests_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "directory_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_trade_flag_snapshot_20261125b: {
        Row: {
          category: string | null
          chain_reason: string | null
          id: string | null
          is_chain: boolean | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          chain_reason?: string | null
          id?: string | null
          is_chain?: boolean | null
        }
        Update: {
          category?: string | null
          chain_reason?: string | null
          id?: string | null
          is_chain?: boolean | null
        }
        Relationships: []
      }
      domain_requests: {
        Row: {
          business_id: string
          created_at: string
          domain: string
          id: string
          notes: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          domain: string
          id?: string
          notes?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          domain?: string
          id?: string
          notes?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "domain_requests_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "domain_requests_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      email_leads: {
        Row: {
          business_contact: string | null
          business_name: string | null
          city: string | null
          created_at: string
          email: string
          id: string
          metro_slug: string | null
          referrer: string | null
          source: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          business_contact?: string | null
          business_name?: string | null
          city?: string | null
          created_at?: string
          email: string
          id?: string
          metro_slug?: string | null
          referrer?: string | null
          source?: string
          user_agent?: string | null
        }
        Update: {
          business_contact?: string | null
          business_name?: string | null
          city?: string | null
          created_at?: string
          email?: string
          id?: string
          metro_slug?: string | null
          referrer?: string | null
          source?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      failure_alerts: {
        Row: {
          business_id: string | null
          id: string
          message_id: string
          sent_at: string
          step: string
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          id?: string
          message_id: string
          sent_at?: string
          step: string
        }
        Update: {
          business_id?: string | null
          id?: string
          message_id?: string
          sent_at?: string
          step?: string
        }
        Relationships: []
      }
      funnel_events: {
        Row: {
          bot_reason: string | null
          created_at: string
          event: string
          id: string
          meta: NonNullable<Json>
          path: string | null
          referrer: string | null
          session_id: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          bot_reason?: string | null
          created_at?: string
          event: string
          id?: string
          meta?: NonNullable<Json>
          path?: string | null
          referrer?: string | null
          session_id?: string | null
          user_agent?: string | null
        }
        Update: {
          bot_reason?: string | null
          created_at?: string
          event?: string
          id?: string
          meta?: NonNullable<Json>
          path?: string | null
          referrer?: string | null
          session_id?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      geocode_cache: {
        Row: {
          created_at: string
          latitude: number | null
          longitude: number | null
          query_key: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          latitude?: number | null
          longitude?: number | null
          query_key: string
          status: string
        }
        Update: {
          created_at?: string
          latitude?: number | null
          longitude?: number | null
          query_key?: string
          status?: string
        }
        Relationships: []
      }
      invite_codes: {
        Row: {
          active: boolean
          code: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          label: string
          max_uses: number | null
          trial_days: number
          uses: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          label?: string
          max_uses?: number | null
          trial_days?: number
          uses?: number
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          label?: string
          max_uses?: number | null
          trial_days?: number
          uses?: number
        }
        Relationships: []
      }
      invite_redemptions: {
        Row: {
          business_id: string | null
          id: string
          invite_code_id: string
          redeemed_at: string
          stripe_session_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          id?: string
          invite_code_id: string
          redeemed_at?: string
          stripe_session_id?: string | null
          user_id?: string | null
        }
        Update: {
          business_id?: string | null
          id?: string
          invite_code_id?: string
          redeemed_at?: string
          stripe_session_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invite_redemptions_invite_code_id_fkey"
            columns: ["invite_code_id"]
            isOneToOne: false
            referencedRelation: "invite_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      job_ask_delay_rollback_20261113: {
        Row: {
          business_id: string
          previous_delay_hours: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          previous_delay_hours: number
        }
        Update: {
          business_id?: string
          previous_delay_hours?: number
        }
        Relationships: []
      }
      launch_tasks: {
        Row: {
          amount_paid: number
          assigned_admin_id: string | null
          business_id: string
          created_at: string
          currency: string
          delivered_at: string | null
          id: string
          notes: string | null
          package_type: string
          status: string
          stripe_payment_intent_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          assigned_admin_id?: string | null
          business_id: string
          created_at?: string
          currency?: string
          delivered_at?: string | null
          id?: string
          notes?: string | null
          package_type?: string
          status?: string
          stripe_payment_intent_id?: string | null
          updated_at?: string
        }
        Update: {
          amount_paid?: number
          assigned_admin_id?: string | null
          business_id?: string
          created_at?: string
          currency?: string
          delivered_at?: string | null
          id?: string
          notes?: string | null
          package_type?: string
          status?: string
          stripe_payment_intent_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      leads: {
        Row: {
          business_id: string
          closed_at: string | null
          consent_given: boolean
          created_at: string
          deal_value: number | null
          fast_nudge_sent_at: string | null
          id: string
          lead_email: string | null
          lead_name: string
          lead_need: string
          lead_phone: string
          lead_source: string | null
          notes: string | null
          owner_notified_at: string | null
          referrer_email: string
          referrer_id: string | null
          referrer_name: string
          referrer_phone: string | null
          referrer_user_id: string | null
          relationship_to_lead: string | null
          stale_nudge_sent_at: string | null
          status: string
          status_token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          closed_at?: string | null
          consent_given?: boolean
          created_at?: string
          deal_value?: number | null
          fast_nudge_sent_at?: string | null
          id?: string
          lead_email?: string | null
          lead_name: string
          lead_need: string
          lead_phone: string
          lead_source?: string | null
          notes?: string | null
          owner_notified_at?: string | null
          referrer_email: string
          referrer_id?: string | null
          referrer_name: string
          referrer_phone?: string | null
          referrer_user_id?: string | null
          relationship_to_lead?: string | null
          stale_nudge_sent_at?: string | null
          status?: string
          status_token?: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          closed_at?: string | null
          consent_given?: boolean
          created_at?: string
          deal_value?: number | null
          fast_nudge_sent_at?: string | null
          id?: string
          lead_email?: string | null
          lead_name?: string
          lead_need?: string
          lead_phone?: string
          lead_source?: string | null
          notes?: string | null
          owner_notified_at?: string | null
          referrer_email?: string
          referrer_id?: string | null
          referrer_name?: string
          referrer_phone?: string | null
          referrer_user_id?: string | null
          relationship_to_lead?: string | null
          stale_nudge_sent_at?: string | null
          status?: string
          status_token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "referrers"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_quote_broadcasts: {
        Row: {
          city: string
          created_at: string
          details: string
          email: string
          id: string
          lat: number
          lng: number
          matched_count: number
          name: string
          phone: string | null
          share_later_consent: boolean
          timing: string | null
          trade: string
          visitor_hash: string
        }
        ComputedFields: never
        Insert: {
          city: string
          created_at?: string
          details: string
          email: string
          id?: string
          lat: number
          lng: number
          matched_count?: number
          name: string
          phone?: string | null
          share_later_consent?: boolean
          timing?: string | null
          trade: string
          visitor_hash: string
        }
        Update: {
          city?: string
          created_at?: string
          details?: string
          email?: string
          id?: string
          lat?: number
          lng?: number
          matched_count?: number
          name?: string
          phone?: string | null
          share_later_consent?: boolean
          timing?: string | null
          trade?: string
          visitor_hash?: string
        }
        Relationships: []
      }
      marketplace_reward_alerts: {
        Row: {
          city: string | null
          created_at: string
          email: string
          id: string
          lat: number
          lng: number
          trade: string | null
          unsubscribed_at: string | null
          visitor_hash: string
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          email: string
          id?: string
          lat: number
          lng: number
          trade?: string | null
          unsubscribed_at?: string | null
          visitor_hash: string
        }
        Update: {
          city?: string | null
          created_at?: string
          email?: string
          id?: string
          lat?: number
          lng?: number
          trade?: string | null
          unsubscribed_at?: string | null
          visitor_hash?: string
        }
        Relationships: []
      }
      metros: {
        Row: {
          center_lat: number
          center_lng: number
          created_at: string
          id: string
          is_live: boolean
          launched_at: string | null
          name: string
          radius_km: number
          slug: string
        }
        ComputedFields: never
        Insert: {
          center_lat: number
          center_lng: number
          created_at?: string
          id?: string
          is_live?: boolean
          launched_at?: string | null
          name: string
          radius_km?: number
          slug: string
        }
        Update: {
          center_lat?: number
          center_lng?: number
          created_at?: string
          id?: string
          is_live?: boolean
          launched_at?: string | null
          name?: string
          radius_km?: number
          slug?: string
        }
        Relationships: []
      }
      mock_inquiries: {
        Row: {
          created_at: string
          email: string | null
          id: string
          is_mock: boolean
          kind: string
          listing_slug: string
          message: string | null
          name: string | null
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          is_mock?: boolean
          kind: string
          listing_slug: string
          message?: string | null
          name?: string | null
          phone?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          is_mock?: boolean
          kind?: string
          listing_slug?: string
          message?: string | null
          name?: string | null
          phone?: string | null
        }
        Relationships: []
      }
      mock_listings: {
        Row: {
          about: string | null
          category: string
          city: string
          country: string
          created_at: string
          currency: string
          email: string | null
          gallery: NonNullable<Json>
          hero_image: string
          hours: Json | null
          id: string
          is_mock: boolean
          lat: number | null
          lng: number | null
          name: string
          phone: string | null
          price_max: number | null
          price_min: number | null
          rating: number
          referral_fee: number
          referral_fee_unit: string
          region: string
          review_count: number
          reviews: NonNullable<Json>
          services: NonNullable<Json>
          slug: string
          tagline: string | null
          verified: boolean
          website: string | null
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          category: string
          city: string
          country: string
          created_at?: string
          currency?: string
          email?: string | null
          gallery?: NonNullable<Json>
          hero_image: string
          hours?: Json | null
          id?: string
          is_mock?: boolean
          lat?: number | null
          lng?: number | null
          name: string
          phone?: string | null
          price_max?: number | null
          price_min?: number | null
          rating?: number
          referral_fee: number
          referral_fee_unit: string
          region: string
          review_count?: number
          reviews?: NonNullable<Json>
          services?: NonNullable<Json>
          slug: string
          tagline?: string | null
          verified?: boolean
          website?: string | null
        }
        Update: {
          about?: string | null
          category?: string
          city?: string
          country?: string
          created_at?: string
          currency?: string
          email?: string | null
          gallery?: NonNullable<Json>
          hero_image?: string
          hours?: Json | null
          id?: string
          is_mock?: boolean
          lat?: number | null
          lng?: number | null
          name?: string
          phone?: string | null
          price_max?: number | null
          price_min?: number | null
          rating?: number
          referral_fee?: number
          referral_fee_unit?: string
          region?: string
          review_count?: number
          reviews?: NonNullable<Json>
          services?: NonNullable<Json>
          slug?: string
          tagline?: string | null
          verified?: boolean
          website?: string | null
        }
        Relationships: []
      }
      monthly_recap_log: {
        Row: {
          business_id: string
          created_at: string
          id: string
          period_month: string
          recipient_email: string
          sent_at: string
          status: string
          summary: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          period_month: string
          recipient_email: string
          sent_at?: string
          status?: string
          summary: NonNullable<Json>
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          period_month?: string
          recipient_email?: string
          sent_at?: string
          status?: string
          summary?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "monthly_recap_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "monthly_recap_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_jobs: {
        Row: {
          attempts: number
          business_id: string
          claim_token: string | null
          claimed_at: string | null
          created_at: string
          event: string
          id: string
          in_app_notified_at: string | null
          last_error: string | null
          lead_id: string | null
          next_attempt_at: string
          provider_message_id: string | null
          quote_request_id: string | null
          sent_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          business_id: string
          claim_token?: string | null
          claimed_at?: string | null
          created_at?: string
          event: string
          id?: string
          in_app_notified_at?: string | null
          last_error?: string | null
          lead_id?: string | null
          next_attempt_at?: string
          provider_message_id?: string | null
          quote_request_id?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          business_id?: string
          claim_token?: string | null
          claimed_at?: string | null
          created_at?: string
          event?: string
          id?: string
          in_app_notified_at?: string | null
          last_error?: string | null
          lead_id?: string | null
          next_attempt_at?: string
          provider_message_id?: string | null
          quote_request_id?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_jobs_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_jobs_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_jobs_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_jobs_quote_request_id_fkey"
            columns: ["quote_request_id"]
            isOneToOne: false
            referencedRelation: "quote_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_settings: {
        Row: {
          business_id: string
          created_at: string
          email_notifications_enabled: boolean
          email_on_closed_deal: boolean
          email_on_new_lead: boolean
          id: string
          notification_email: string | null
          notification_phone: string | null
          push_on_new_lead: boolean
          sms_notifications_enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          email_notifications_enabled?: boolean
          email_on_closed_deal?: boolean
          email_on_new_lead?: boolean
          id?: string
          notification_email?: string | null
          notification_phone?: string | null
          push_on_new_lead?: boolean
          sms_notifications_enabled?: boolean
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          email_notifications_enabled?: boolean
          email_on_closed_deal?: boolean
          email_on_new_lead?: boolean
          id?: string
          notification_email?: string | null
          notification_phone?: string | null
          push_on_new_lead?: boolean
          sms_notifications_enabled?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          read: boolean
          referral_id: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          read?: boolean
          referral_id?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          read?: boolean
          referral_id?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications_log: {
        Row: {
          body: string
          created_at: string
          id: string
          recipient_email: string
          recipient_name: string | null
          status: string
          subject: string
          type: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          recipient_email: string
          recipient_name?: string | null
          status?: string
          subject: string
          type: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          recipient_email?: string
          recipient_name?: string | null
          status?: string
          subject?: string
          type?: string
        }
        Relationships: []
      }
      offers: {
        Row: {
          approval_status: string | null
          business_id: string
          category: string
          close_time_days: number | null
          country: string
          created_at: string
          currency: string
          deal_size_max: number | null
          deal_size_min: number | null
          description: string | null
          featured: boolean | null
          id: string
          is_sample: boolean
          location: string | null
          paused_reason: string | null
          payout: number
          payout_type: string
          qualification_criteria: string | null
          remote_eligible: boolean | null
          restricted: boolean | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approval_status?: string | null
          business_id: string
          category: string
          close_time_days?: number | null
          country?: string
          created_at?: string
          currency?: string
          deal_size_max?: number | null
          deal_size_min?: number | null
          description?: string | null
          featured?: boolean | null
          id?: string
          is_sample?: boolean
          location?: string | null
          paused_reason?: string | null
          payout?: number
          payout_type?: string
          qualification_criteria?: string | null
          remote_eligible?: boolean | null
          restricted?: boolean | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          approval_status?: string | null
          business_id?: string
          category?: string
          close_time_days?: number | null
          country?: string
          created_at?: string
          currency?: string
          deal_size_max?: number | null
          deal_size_min?: number | null
          description?: string | null
          featured?: boolean | null
          id?: string
          is_sample?: boolean
          location?: string | null
          paused_reason?: string | null
          payout?: number
          payout_type?: string
          qualification_criteria?: string | null
          remote_eligible?: boolean | null
          restricted?: boolean | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "offers_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      ownership_disputes: {
        Row: {
          business_id: string
          created_at: string
          details: string
          email: string
          file_path: string | null
          id: string
          name: string
          phone: string | null
          prior_method: string | null
          prior_status: string | null
          prior_verified_at: string | null
          resolution: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          role: string
          status: string
          visitor_hash: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          details: string
          email: string
          file_path?: string | null
          id: string
          name: string
          phone?: string | null
          prior_method?: string | null
          prior_status?: string | null
          prior_verified_at?: string | null
          resolution?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          role: string
          status?: string
          visitor_hash: string
        }
        Update: {
          business_id?: string
          created_at?: string
          details?: string
          email?: string
          file_path?: string | null
          id?: string
          name?: string
          phone?: string | null
          prior_method?: string | null
          prior_status?: string | null
          prior_verified_at?: string | null
          resolution?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          role?: string
          status?: string
          visitor_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "ownership_disputes_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ownership_disputes_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      ownership_email_codes: {
        Row: {
          attempts: number
          business_id: string
          code_hash: string
          consumed_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          business_id: string
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          email: string
          expires_at: string
          id: string
        }
        Update: {
          attempts?: number
          business_id?: string
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ownership_email_codes_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ownership_email_codes_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      ownership_verification_requests: {
        Row: {
          business_id: string
          created_at: string
          file_path: string
          id: string
          method: string
          note: string | null
          reject_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          file_path: string
          id?: string
          method?: string
          note?: string | null
          reject_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          file_path?: string
          id?: string
          method?: string
          note?: string | null
          reject_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "ownership_verification_requests_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ownership_verification_requests_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_adjustments: {
        Row: {
          amount_cents: number
          commission_id: string | null
          created_at: string
          id: string
          partner_id: string
          payout_id: string | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          commission_id?: string | null
          created_at?: string
          id?: string
          partner_id: string
          payout_id?: string | null
          reason?: string | null
        }
        Update: {
          amount_cents?: number
          commission_id?: string | null
          created_at?: string
          id?: string
          partner_id?: string
          payout_id?: string | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "partner_adjustments_commission_id_fkey"
            columns: ["commission_id"]
            isOneToOne: false
            referencedRelation: "partner_commissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_adjustments_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_adjustments_payout_id_fkey"
            columns: ["payout_id"]
            isOneToOne: false
            referencedRelation: "partner_payouts"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_clicks: {
        Row: {
          created_at: string
          id: string
          landed_path: string | null
          partner_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          landed_path?: string | null
          partner_id: string
        }
        Update: {
          created_at?: string
          id?: string
          landed_path?: string | null
          partner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_clicks_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_commissions: {
        Row: {
          amount_collected_cents: number
          business_id: string | null
          commission_cents: number
          created_at: string
          currency: string
          id: string
          paid_at: string
          partner_id: string
          payable_at: string
          payout_id: string | null
          product: string
          reversal_reason: string | null
          source_type: string
          status: string
          stripe_charge_id: string | null
          stripe_object_id: string
        }
        ComputedFields: never
        Insert: {
          amount_collected_cents: number
          business_id?: string | null
          commission_cents: number
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string
          partner_id: string
          payable_at: string
          payout_id?: string | null
          product: string
          reversal_reason?: string | null
          source_type: string
          status?: string
          stripe_charge_id?: string | null
          stripe_object_id: string
        }
        Update: {
          amount_collected_cents?: number
          business_id?: string | null
          commission_cents?: number
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string
          partner_id?: string
          payable_at?: string
          payout_id?: string | null
          product?: string
          reversal_reason?: string | null
          source_type?: string
          status?: string
          stripe_charge_id?: string | null
          stripe_object_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_commissions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_commissions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_commissions_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_commissions_payout_id_fkey"
            columns: ["payout_id"]
            isOneToOne: false
            referencedRelation: "partner_payouts"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_payouts: {
        Row: {
          amount_cents: number
          created_at: string
          created_by: string | null
          id: string
          method: string
          paid_at: string
          partner_id: string
          reference: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          created_by?: string | null
          id?: string
          method: string
          paid_at?: string
          partner_id: string
          reference?: string | null
        }
        Update: {
          amount_cents?: number
          created_at?: string
          created_by?: string | null
          id?: string
          method?: string
          paid_at?: string
          partner_id?: string
          reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "partner_payouts_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partners: {
        Row: {
          approved_at: string | null
          audience_size: string | null
          channels: string | null
          code: string | null
          country: string | null
          created_at: string
          dashboard_token: string | null
          email: string
          id: string
          name: string
          notes: string | null
          payout_method: string
          promo_plan: string | null
          status: string
          tax_form_received: boolean
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          audience_size?: string | null
          channels?: string | null
          code?: string | null
          country?: string | null
          created_at?: string
          dashboard_token?: string | null
          email: string
          id?: string
          name: string
          notes?: string | null
          payout_method?: string
          promo_plan?: string | null
          status?: string
          tax_form_received?: boolean
        }
        Update: {
          approved_at?: string | null
          audience_size?: string | null
          channels?: string | null
          code?: string | null
          country?: string | null
          created_at?: string
          dashboard_token?: string | null
          email?: string
          id?: string
          name?: string
          notes?: string | null
          payout_method?: string
          promo_plan?: string | null
          status?: string
          tax_form_received?: boolean
        }
        Relationships: []
      }
      pilot_actors: {
        Row: {
          business_id: string | null
          created_at: string
          id: string
          label: string
          role: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          created_at?: string
          id?: string
          label: string
          role: string
          token_hash: string
        }
        Update: {
          business_id?: string | null
          created_at?: string
          id?: string
          label?: string
          role?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_actors_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "pilot_businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_ad_account: {
        Row: {
          aggregate_limit_cents: number
          eligible: boolean
          global_stop: boolean
          id: number
          reserved_cents: number
          spent_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aggregate_limit_cents: number
          eligible?: boolean
          global_stop?: boolean
          id: number
          reserved_cents?: number
          spent_cents?: number
          updated_at?: string
        }
        Update: {
          aggregate_limit_cents?: number
          eligible?: boolean
          global_stop?: boolean
          id?: number
          reserved_cents?: number
          spent_cents?: number
          updated_at?: string
        }
        Relationships: []
      }
      pilot_alerts: {
        Row: {
          created_at: string
          id: string
          kind: string
          note: string | null
          order_id: string
          resolved_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          note?: string | null
          order_id: string
          resolved_at?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          note?: string | null
          order_id?: string
          resolved_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_alerts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "pilot_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_assets: {
        Row: {
          business_id: string
          created_at: string
          derivative: string
          derivative_sha: string
          height: number
          id: string
          kind: string
          original: string
          original_type: string
          project_id: string
          version_id: string
          width: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          derivative: string
          derivative_sha: string
          height: number
          id?: string
          kind: string
          original: string
          original_type: string
          project_id: string
          version_id: string
          width: number
        }
        Update: {
          business_id?: string
          created_at?: string
          derivative?: string
          derivative_sha?: string
          height?: number
          id?: string
          kind?: string
          original?: string
          original_type?: string
          project_id?: string
          version_id?: string
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "pilot_assets_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "pilot_businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_assets_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "pilot_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_assets_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "pilot_project_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_businesses: {
        Row: {
          acq_source: string
          acq_visitor: string | null
          created_at: string
          fixture: boolean
          id: string
          identity_checked_at: string | null
          identity_status: string
          metro: string
          name: string
          partner_attribution: string
          sales_assisted: boolean
          service_areas: string[]
          slug: string
          trade: string
          pilot_cohort: string | null
        }
        ComputedFields: "pilot_cohort"
        Insert: {
          acq_source?: string
          acq_visitor?: string | null
          created_at?: string
          fixture?: boolean
          id?: string
          identity_checked_at?: string | null
          identity_status?: string
          metro: string
          name: string
          partner_attribution?: string
          sales_assisted?: boolean
          service_areas?: string[]
          slug: string
          trade: string
        }
        Update: {
          acq_source?: string
          acq_visitor?: string | null
          created_at?: string
          fixture?: boolean
          id?: string
          identity_checked_at?: string | null
          identity_status?: string
          metro?: string
          name?: string
          partner_attribution?: string
          sales_assisted?: boolean
          service_areas?: string[]
          slug?: string
          trade?: string
        }
        Relationships: []
      }
      pilot_campaigns: {
        Row: {
          created_at: string
          impressions: number | null
          impressions_at: string | null
          landing_visits: number
          order_id: string
          provider_ref: string
          spend_cents: number
          spend_confirmed_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          impressions?: number | null
          impressions_at?: string | null
          landing_visits?: number
          order_id: string
          provider_ref: string
          spend_cents?: number
          spend_confirmed_at?: string | null
        }
        Update: {
          created_at?: string
          impressions?: number | null
          impressions_at?: string | null
          landing_visits?: number
          order_id?: string
          provider_ref?: string
          spend_cents?: number
          spend_confirmed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pilot_campaigns_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "pilot_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_cost_entries: {
        Row: {
          amount_cents: number | null
          cohort: string
          created_at: string
          id: string
          is_example: boolean
          kind: string
          minutes: number | null
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          cohort: string
          created_at?: string
          id?: string
          is_example: boolean
          kind: string
          minutes?: number | null
        }
        Update: {
          amount_cents?: number | null
          cohort?: string
          created_at?: string
          id?: string
          is_example?: boolean
          kind?: string
          minutes?: number | null
        }
        Relationships: []
      }
      pilot_events: {
        Row: {
          at: string
          audience: string
          business_id: string | null
          campaign_ref: string | null
          dedupe_key: string
          exit_reason: string | null
          id: number
          name: string
          offer_id: string | null
          offer_version: number | null
          order_id: string | null
          project_id: string | null
          source: string | null
          test: boolean
          visitor_id: string | null
        }
        ComputedFields: never
        Insert: {
          at?: string
          audience: string
          business_id?: string | null
          campaign_ref?: string | null
          dedupe_key: string
          exit_reason?: string | null
          id?: never
          name: string
          offer_id?: string | null
          offer_version?: number | null
          order_id?: string | null
          project_id?: string | null
          source?: string | null
          test?: boolean
          visitor_id?: string | null
        }
        Update: {
          at?: string
          audience?: string
          business_id?: string | null
          campaign_ref?: string | null
          dedupe_key?: string
          exit_reason?: string | null
          id?: never
          name?: string
          offer_id?: string | null
          offer_version?: number | null
          order_id?: string | null
          project_id?: string | null
          source?: string | null
          test?: boolean
          visitor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pilot_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "pilot_businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "pilot_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_events_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "pilot_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_links: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          kind: string
          project_id: string
          token_hash: string
          used_at: string | null
          version_id: string
          voided_at: string | null
          pilot_review_state: string | null
        }
        ComputedFields: "pilot_review_state"
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          kind: string
          project_id: string
          token_hash: string
          used_at?: string | null
          version_id: string
          voided_at?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          kind?: string
          project_id?: string
          token_hash?: string
          used_at?: string | null
          version_id?: string
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pilot_links_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "pilot_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_links_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "pilot_project_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_notifications: {
        Row: {
          attempts: number
          business_id: string
          created_at: string
          delivered_at: string | null
          id: string
          last_error: string | null
          request_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          business_id: string
          created_at?: string
          delivered_at?: string | null
          id?: string
          last_error?: string | null
          request_id: string
          status: string
        }
        Update: {
          attempts?: number
          business_id?: string
          created_at?: string
          delivered_at?: string | null
          id?: string
          last_error?: string | null
          request_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_notifications_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "pilot_businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_notifications_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "pilot_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_offer_assignments: {
        Row: {
          assigned_at: string
          assigned_by: string
          business_id: string
          offer_id: string
          offer_version: number
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_by: string
          business_id: string
          offer_id: string
          offer_version: number
        }
        Update: {
          assigned_at?: string
          assigned_by?: string
          business_id?: string
          offer_id?: string
          offer_version?: number
        }
        Relationships: [
          {
            foreignKeyName: "pilot_offer_assignments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "pilot_businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_offer_assignments_offer_id_offer_version_fkey"
            columns: ["offer_id", "offer_version"]
            isOneToOne: false
            referencedRelation: "pilot_offers"
            referencedColumns: ["id", "version"]
          },
        ]
      }
      pilot_offers: {
        Row: {
          active: boolean
          active_days: number
          area_label: string
          created_at: string
          currency: string
          fee_cents: number
          id: string
          internal_only: boolean
          is_default: boolean
          media_cents: number
          metro: string
          total_cents: number
          trade: string
          version: number
          pilot_offer_json: Json | null
        }
        ComputedFields: "pilot_offer_json"
        Insert: {
          active?: boolean
          active_days: number
          area_label: string
          created_at?: string
          currency: string
          fee_cents: number
          id: string
          internal_only?: boolean
          is_default?: boolean
          media_cents: number
          metro: string
          total_cents: number
          trade: string
          version: number
        }
        Update: {
          active?: boolean
          active_days?: number
          area_label?: string
          created_at?: string
          currency?: string
          fee_cents?: number
          id?: string
          internal_only?: boolean
          is_default?: boolean
          media_cents?: number
          metro?: string
          total_cents?: number
          trade?: string
          version?: number
        }
        Relationships: []
      }
      pilot_order_events: {
        Row: {
          actor: string
          at: string
          from_state: string | null
          id: number
          kind: string
          note: string | null
          order_id: string
          to_state: string
        }
        ComputedFields: never
        Insert: {
          actor: string
          at?: string
          from_state?: string | null
          id?: never
          kind: string
          note?: string | null
          order_id: string
          to_state: string
        }
        Update: {
          actor?: string
          at?: string
          from_state?: string | null
          id?: never
          kind?: string
          note?: string | null
          order_id?: string
          to_state?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "pilot_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_orders: {
        Row: {
          active_days: number
          active_seconds: number
          active_since: string | null
          area_label: string
          business_id: string
          checkout_key: string
          created_at: string
          creative: NonNullable<Json>
          currency: string
          destination: string
          ended_at: string | null
          fee_cents: number
          id: string
          launched_at: string | null
          media_cents: number
          metro: string
          offer_id: string
          offer_version: number
          paid_at: string | null
          pending_action: string | null
          permission_snapshot: NonNullable<Json>
          project_id: string
          reconciliation: Json | null
          reserved_cents: number
          sponsor_name: string
          state: string
          stop_reason: string | null
          total_cents: number
          updated_at: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          active_days: number
          active_seconds?: number
          active_since?: string | null
          area_label: string
          business_id: string
          checkout_key: string
          created_at?: string
          creative: NonNullable<Json>
          currency: string
          destination: string
          ended_at?: string | null
          fee_cents: number
          id?: string
          launched_at?: string | null
          media_cents: number
          metro: string
          offer_id: string
          offer_version: number
          paid_at?: string | null
          pending_action?: string | null
          permission_snapshot: NonNullable<Json>
          project_id: string
          reconciliation?: Json | null
          reserved_cents?: number
          sponsor_name: string
          state: string
          stop_reason?: string | null
          total_cents: number
          updated_at?: string
          version_id: string
        }
        Update: {
          active_days?: number
          active_seconds?: number
          active_since?: string | null
          area_label?: string
          business_id?: string
          checkout_key?: string
          created_at?: string
          creative?: NonNullable<Json>
          currency?: string
          destination?: string
          ended_at?: string | null
          fee_cents?: number
          id?: string
          launched_at?: string | null
          media_cents?: number
          metro?: string
          offer_id?: string
          offer_version?: number
          paid_at?: string | null
          pending_action?: string | null
          permission_snapshot?: NonNullable<Json>
          project_id?: string
          reconciliation?: Json | null
          reserved_cents?: number
          sponsor_name?: string
          state?: string
          stop_reason?: string | null
          total_cents?: number
          updated_at?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_orders_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "pilot_businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_orders_offer_id_offer_version_fkey"
            columns: ["offer_id", "offer_version"]
            isOneToOne: false
            referencedRelation: "pilot_offers"
            referencedColumns: ["id", "version"]
          },
          {
            foreignKeyName: "pilot_orders_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "pilot_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_orders_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "pilot_project_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_payment_events: {
        Row: {
          amount_cents: number
          applied_at: string | null
          created_at: string
          delivered_at: string | null
          deliveries: number
          event_id: string
          fee_cents: number
          payment_id: string | null
          refund_id: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          applied_at?: string | null
          created_at?: string
          delivered_at?: string | null
          deliveries?: number
          event_id: string
          fee_cents?: number
          payment_id?: string | null
          refund_id?: string | null
          type: string
        }
        Update: {
          amount_cents?: number
          applied_at?: string | null
          created_at?: string
          delivered_at?: string | null
          deliveries?: number
          event_id?: string
          fee_cents?: number
          payment_id?: string | null
          refund_id?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_payment_events_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "pilot_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_payments: {
        Row: {
          amount_cents: number
          attempt_key: string
          confirmed_at: string | null
          created_at: string
          currency: string
          id: string
          order_id: string
          processor_fee_cents: number | null
          simulated: boolean
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          attempt_key: string
          confirmed_at?: string | null
          created_at?: string
          currency: string
          id?: string
          order_id: string
          processor_fee_cents?: number | null
          simulated?: boolean
          status: string
        }
        Update: {
          amount_cents?: number
          attempt_key?: string
          confirmed_at?: string | null
          created_at?: string
          currency?: string
          id?: string
          order_id?: string
          processor_fee_cents?: number | null
          simulated?: boolean
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "pilot_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_permission_events: {
        Row: {
          actor: string
          at: string
          event: string
          id: string
          note: string | null
          permission_id: string
          project_id: string
        }
        ComputedFields: never
        Insert: {
          actor: string
          at?: string
          event: string
          id?: string
          note?: string | null
          permission_id: string
          project_id: string
        }
        Update: {
          actor?: string
          at?: string
          event?: string
          id?: string
          note?: string | null
          permission_id?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_permission_events_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "pilot_permissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_permission_events_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "pilot_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_permissions: {
        Row: {
          asset_id: string | null
          granted_at: string
          granted_by_name: string
          id: string
          link_id: string | null
          location_label: string
          project_id: string
          rights_source: string
          scope: string
          version_id: string
          withdrawn_at: string | null
          withdrawn_by: string | null
          withdrawn_reason: string | null
        }
        ComputedFields: never
        Insert: {
          asset_id?: string | null
          granted_at?: string
          granted_by_name: string
          id?: string
          link_id?: string | null
          location_label: string
          project_id: string
          rights_source: string
          scope: string
          version_id: string
          withdrawn_at?: string | null
          withdrawn_by?: string | null
          withdrawn_reason?: string | null
        }
        Update: {
          asset_id?: string | null
          granted_at?: string
          granted_by_name?: string
          id?: string
          link_id?: string | null
          location_label?: string
          project_id?: string
          rights_source?: string
          scope?: string
          version_id?: string
          withdrawn_at?: string | null
          withdrawn_by?: string | null
          withdrawn_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pilot_permissions_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "pilot_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_permissions_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "pilot_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_permissions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "pilot_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_permissions_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "pilot_project_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_project_versions: {
        Row: {
          area_label: string
          attest: Json | null
          attested_at: string | null
          completed_month: string | null
          content_hash: string
          created_at: string
          duration_days: number | null
          id: string
          kept: string
          materials: string
          metro: string
          postal_code: string | null
          problem: string
          project_id: string
          project_type: string
          screened_at: string | null
          screening: string
          screening_note: string | null
          trade: string
          version_no: number
          work: string
          pilot_version_json: Json | null
        }
        ComputedFields: "pilot_version_json"
        Insert: {
          area_label: string
          attest?: Json | null
          attested_at?: string | null
          completed_month?: string | null
          content_hash: string
          created_at?: string
          duration_days?: number | null
          id?: string
          kept?: string
          materials?: string
          metro: string
          postal_code?: string | null
          problem?: string
          project_id: string
          project_type: string
          screened_at?: string | null
          screening?: string
          screening_note?: string | null
          trade: string
          version_no: number
          work: string
        }
        Update: {
          area_label?: string
          attest?: Json | null
          attested_at?: string | null
          completed_month?: string | null
          content_hash?: string
          created_at?: string
          duration_days?: number | null
          id?: string
          kept?: string
          materials?: string
          metro?: string
          postal_code?: string | null
          problem?: string
          project_id?: string
          project_type?: string
          screened_at?: string | null
          screening?: string
          screening_note?: string | null
          trade?: string
          version_no?: number
          work?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_project_versions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "pilot_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_projects: {
        Row: {
          business_id: string
          created_at: string
          id: string
          publish_free: boolean
          slug: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          publish_free?: boolean
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          publish_free?: boolean
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_projects_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "pilot_businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_promotions: {
        Row: {
          ends_at: string
          id: string
          project_id: string
          started_at: string
          status: string
          stopped_at: string | null
          version_id: string
        }
        ComputedFields: never
        Insert: {
          ends_at: string
          id?: string
          project_id: string
          started_at?: string
          status: string
          stopped_at?: string | null
          version_id: string
        }
        Update: {
          ends_at?: string
          id?: string
          project_id?: string
          started_at?: string
          status?: string
          stopped_at?: string | null
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_promotions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "pilot_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_promotions_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "pilot_project_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_provider_calls: {
        Row: {
          acknowledged: boolean
          at: string
          id: number
          method: string
          order_id: string | null
          result: string
        }
        ComputedFields: never
        Insert: {
          acknowledged: boolean
          at?: string
          id?: never
          method: string
          order_id?: string | null
          result: string
        }
        Update: {
          acknowledged?: boolean
          at?: string
          id?: never
          method?: string
          order_id?: string | null
          result?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_provider_calls_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "pilot_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_public_assets: {
        Row: {
          asset_id: string
          derivative: string
          height: number
          kind: string
          project_id: string
          width: number
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          derivative: string
          height: number
          kind: string
          project_id: string
          width: number
        }
        Update: {
          asset_id?: string
          derivative?: string
          height?: number
          kind?: string
          project_id?: string
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "pilot_public_assets_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "pilot_public_projects"
            referencedColumns: ["project_id"]
          },
        ]
      }
      pilot_public_projects: {
        Row: {
          business_id: string
          content: NonNullable<Json>
          metro: string
          paid_ok: boolean
          project_id: string
          published_at: string
          slug: string
          trade: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          content: NonNullable<Json>
          metro: string
          paid_ok?: boolean
          project_id: string
          published_at?: string
          slug: string
          trade: string
          version_id: string
        }
        Update: {
          business_id?: string
          content?: NonNullable<Json>
          metro?: string
          paid_ok?: boolean
          project_id?: string
          published_at?: string
          slug?: string
          trade?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_public_projects_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "pilot_businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_public_projects_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: true
            referencedRelation: "pilot_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_public_projects_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "pilot_project_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_refunds: {
        Row: {
          amount_cents: number
          basis: NonNullable<Json>
          due_at: string
          fee_part_cents: number
          id: string
          kind: string
          media_part_cents: number
          order_id: string
          settled_at: string | null
          status: string
          submitted_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          basis: NonNullable<Json>
          due_at?: string
          fee_part_cents: number
          id?: string
          kind: string
          media_part_cents: number
          order_id: string
          settled_at?: string | null
          status: string
          submitted_at?: string | null
        }
        Update: {
          amount_cents?: number
          basis?: NonNullable<Json>
          due_at?: string
          fee_part_cents?: number
          id?: string
          kind?: string
          media_part_cents?: number
          order_id?: string
          settled_at?: string | null
          status?: string
          submitted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pilot_refunds_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "pilot_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_reminders: {
        Row: {
          created_at: string
          done_at: string | null
          due_at: string
          id: string
          kind: string
          order_id: string
          outcome: string | null
          sent: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          done_at?: string | null
          due_at: string
          id?: string
          kind: string
          order_id: string
          outcome?: string | null
          sent?: boolean
        }
        Update: {
          created_at?: string
          done_at?: string | null
          due_at?: string
          id?: string
          kind?: string
          order_id?: string
          outcome?: string | null
          sent?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "pilot_reminders_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "pilot_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_request_events: {
        Row: {
          at: string
          id: string
          reason: string | null
          request_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          id?: string
          reason?: string | null
          request_id: string
          status: string
        }
        Update: {
          at?: string
          id?: string
          reason?: string | null
          request_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_request_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "pilot_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_requests: {
        Row: {
          authorized_at: string
          business_id: string
          contact_method: string
          contact_value: string
          created_at: string
          duplicate_of: string | null
          estimate_day: string | null
          id: string
          idempotency_key: string
          name: string
          postal_code: string
          project_id: string
          reference: string
          source: string
          status: string
          status_reason: string | null
          timeframe: string
          two_way: boolean | null
          updated_at: string
          validity: string
          validity_at: string | null
          validity_reason: string | null
          version_id: string
          work_needed: string
          pilot_request_class: string | null
          pilot_request_order: string | null
        }
        ComputedFields: "pilot_request_class" | "pilot_request_order"
        Insert: {
          authorized_at: string
          business_id: string
          contact_method: string
          contact_value: string
          created_at?: string
          duplicate_of?: string | null
          estimate_day?: string | null
          id?: string
          idempotency_key: string
          name: string
          postal_code: string
          project_id: string
          reference: string
          source: string
          status: string
          status_reason?: string | null
          timeframe: string
          two_way?: boolean | null
          updated_at?: string
          validity?: string
          validity_at?: string | null
          validity_reason?: string | null
          version_id: string
          work_needed: string
        }
        Update: {
          authorized_at?: string
          business_id?: string
          contact_method?: string
          contact_value?: string
          created_at?: string
          duplicate_of?: string | null
          estimate_day?: string | null
          id?: string
          idempotency_key?: string
          name?: string
          postal_code?: string
          project_id?: string
          reference?: string
          source?: string
          status?: string
          status_reason?: string | null
          timeframe?: string
          two_way?: boolean | null
          updated_at?: string
          validity?: string
          validity_at?: string | null
          validity_reason?: string | null
          version_id?: string
          work_needed?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_requests_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "pilot_businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_requests_duplicate_of_fkey"
            columns: ["duplicate_of"]
            isOneToOne: false
            referencedRelation: "pilot_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_requests_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "pilot_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_requests_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "pilot_project_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      pilot_sim_campaigns: {
        Row: {
          provider_ref: string
          reported_at: string | null
          spend_cents: number
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          provider_ref: string
          reported_at?: string | null
          spend_cents?: number
          state: string
          updated_at?: string
        }
        Update: {
          provider_ref?: string
          reported_at?: string | null
          spend_cents?: number
          state?: string
          updated_at?: string
        }
        Relationships: []
      }
      pilot_sim_charges: {
        Row: {
          amount_cents: number
          created_at: string
          fee_cents: number
          outcome: string
          payment_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          fee_cents: number
          outcome: string
          payment_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          fee_cents?: number
          outcome?: string
          payment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_sim_charges_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: true
            referencedRelation: "pilot_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_takedowns: {
        Row: {
          copies_invalidated_at: string | null
          created_at: string
          delivery_blocked_at: string | null
          escalated_at: string | null
          hidden_at: string | null
          id: string
          project_id: string
          provider_ack_at: string | null
          provider_attempts: number
          provider_requested_at: string | null
          provider_status: string
          reason: string | null
          requested_by: string
          scope: string
        }
        ComputedFields: never
        Insert: {
          copies_invalidated_at?: string | null
          created_at?: string
          delivery_blocked_at?: string | null
          escalated_at?: string | null
          hidden_at?: string | null
          id?: string
          project_id: string
          provider_ack_at?: string | null
          provider_attempts?: number
          provider_requested_at?: string | null
          provider_status: string
          reason?: string | null
          requested_by: string
          scope: string
        }
        Update: {
          copies_invalidated_at?: string | null
          created_at?: string
          delivery_blocked_at?: string | null
          escalated_at?: string | null
          hidden_at?: string | null
          id?: string
          project_id?: string
          provider_ack_at?: string | null
          provider_attempts?: number
          provider_requested_at?: string | null
          provider_status?: string
          reason?: string | null
          requested_by?: string
          scope?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_takedowns_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "pilot_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_flags: {
        Row: {
          enabled: boolean
          key: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          key: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          enabled?: boolean
          key?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      print_kit_sends: {
        Row: {
          business_id: string
          copy_to_owner: boolean
          created_at: string
          id: string
          recipient_email: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          copy_to_owner?: boolean
          created_at?: string
          id?: string
          recipient_email: string
        }
        Update: {
          business_id?: string
          copy_to_owner?: boolean
          created_at?: string
          id?: string
          recipient_email?: string
        }
        Relationships: [
          {
            foreignKeyName: "print_kit_sends_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "print_kit_sends_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          city: string | null
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
          state: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          city?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          state?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          city?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          state?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      prospect_pages: {
        Row: {
          city: string | null
          claimed_business_id: string | null
          code: string
          country: string
          created_at: string
          created_by: string | null
          expires_at: string
          first_viewed_at: string | null
          google_place_id: string | null
          headline_override: string | null
          id: string
          last_viewed_at: string | null
          name: string
          notes: string | null
          phone: string | null
          region: string | null
          removed_at: string | null
          status: string
          suggested_reward: number | null
          trade: string
          updated_at: string
          view_alert_sent_at: string | null
          view_count: number
          website: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          claimed_business_id?: string | null
          code?: string
          country?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          first_viewed_at?: string | null
          google_place_id?: string | null
          headline_override?: string | null
          id?: string
          last_viewed_at?: string | null
          name: string
          notes?: string | null
          phone?: string | null
          region?: string | null
          removed_at?: string | null
          status?: string
          suggested_reward?: number | null
          trade: string
          updated_at?: string
          view_alert_sent_at?: string | null
          view_count?: number
          website?: string | null
        }
        Update: {
          city?: string | null
          claimed_business_id?: string | null
          code?: string
          country?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          first_viewed_at?: string | null
          google_place_id?: string | null
          headline_override?: string | null
          id?: string
          last_viewed_at?: string | null
          name?: string
          notes?: string | null
          phone?: string | null
          region?: string | null
          removed_at?: string | null
          status?: string
          suggested_reward?: number | null
          trade?: string
          updated_at?: string
          view_alert_sent_at?: string | null
          view_count?: number
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prospect_pages_claimed_business_id_fkey"
            columns: ["claimed_business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospect_pages_claimed_business_id_fkey"
            columns: ["claimed_business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      push_send_log: {
        Row: {
          business_id: string | null
          created_at: string
          endpoint: string | null
          error: string | null
          id: string
          status: string
          status_code: number | null
          subscription_id: string | null
          tag: string | null
          title: string | null
          url: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          created_at?: string
          endpoint?: string | null
          error?: string | null
          id?: string
          status: string
          status_code?: number | null
          subscription_id?: string | null
          tag?: string | null
          title?: string | null
          url?: string | null
          user_id?: string | null
        }
        Update: {
          business_id?: string | null
          created_at?: string
          endpoint?: string | null
          error?: string | null
          id?: string
          status?: string
          status_code?: number | null
          subscription_id?: string | null
          tag?: string | null
          title?: string | null
          url?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          business_id: string | null
          created_at: string
          disabled_at: string | null
          endpoint: string
          failed_count: number
          id: string
          last_used_at: string | null
          p256dh: string
          platform: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          business_id?: string | null
          created_at?: string
          disabled_at?: string | null
          endpoint: string
          failed_count?: number
          id?: string
          last_used_at?: string | null
          p256dh: string
          platform?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          business_id?: string | null
          created_at?: string
          disabled_at?: string | null
          endpoint?: string
          failed_count?: number
          id?: string
          last_used_at?: string | null
          p256dh?: string
          platform?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_subscriptions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_requests: {
        Row: {
          broadcast_id: string | null
          business_id: string
          created_at: string
          email: string
          first_look_delayed: boolean
          id: string
          message: string | null
          name: string
          phone: string | null
          status: string
          visible_at: string
        }
        ComputedFields: never
        Insert: {
          broadcast_id?: string | null
          business_id: string
          created_at?: string
          email: string
          first_look_delayed?: boolean
          id?: string
          message?: string | null
          name: string
          phone?: string | null
          status?: string
          visible_at?: string
        }
        Update: {
          broadcast_id?: string | null
          business_id?: string
          created_at?: string
          email?: string
          first_look_delayed?: boolean
          id?: string
          message?: string | null
          name?: string
          phone?: string | null
          status?: string
          visible_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_requests_broadcast_id_fkey"
            columns: ["broadcast_id"]
            isOneToOne: false
            referencedRelation: "marketplace_quote_broadcasts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_requests_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_requests_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_contact_sends: {
        Row: {
          business_id: string
          channel: string
          contact_id: string
          id: string
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          channel: string
          contact_id: string
          id?: string
          sent_at?: string
        }
        Update: {
          business_id?: string
          channel?: string
          contact_id?: string
          id?: string
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_contact_sends_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_contact_sends_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_contact_sends_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "referral_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_contacts: {
        Row: {
          business_id: string
          created_at: string
          email: string | null
          id: string
          is_mock: boolean
          last_job_at: string | null
          last_sent_at: string | null
          name: string
          phone: string | null
          referrer_id: string | null
          send_channel: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          email?: string | null
          id?: string
          is_mock?: boolean
          last_job_at?: string | null
          last_sent_at?: string | null
          name: string
          phone?: string | null
          referrer_id?: string | null
          send_channel?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          email?: string | null
          id?: string
          is_mock?: boolean
          last_job_at?: string | null
          last_sent_at?: string | null
          name?: string
          phone?: string | null
          referrer_id?: string | null
          send_channel?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_contacts_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_contacts_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_contacts_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "referrers"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_launch_claims: {
        Row: {
          business_id: string
          campaign_id: string | null
          claimed_at: string
          plan: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          campaign_id?: string | null
          claimed_at?: string
          plan: string
        }
        Update: {
          business_id?: string
          campaign_id?: string | null
          claimed_at?: string
          plan?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_launch_claims_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_launch_claims_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_rate_buckets: {
        Row: {
          bucket_key: string
          hits: number
          window_start: string
        }
        ComputedFields: never
        Insert: {
          bucket_key: string
          hits?: number
          window_start: string
        }
        Update: {
          bucket_key?: string
          hits?: number
          window_start?: string
        }
        Relationships: []
      }
      referral_submissions: {
        Row: {
          business_id: string
          created_at: string
          fingerprint: string
          id: string
          lead_id: string
          request_id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          fingerprint: string
          id?: string
          lead_id: string
          request_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          fingerprint?: string
          id?: string
          lead_id?: string
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_submissions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_submissions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_submissions_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_triggers: {
        Row: {
          amount_paid: number | null
          api_key_id: string | null
          attempts: number
          business_id: string
          channel: string | null
          created_at: string
          customer_email: string | null
          customer_first_name: string | null
          customer_phone: string | null
          failure_reason: string | null
          id: string
          referral_requires_positive_signal: boolean
          review_failure_reason: string | null
          review_request_status: string
          review_requested_at: string | null
          satisfaction_at: string | null
          satisfaction_signal: string | null
          satisfaction_token: string
          scheduled_send_at: string
          sent_at: string | null
          service_description: string | null
          source: string
          source_event_id: string | null
          status: string
          technician_name: string | null
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number | null
          api_key_id?: string | null
          attempts?: number
          business_id: string
          channel?: string | null
          created_at?: string
          customer_email?: string | null
          customer_first_name?: string | null
          customer_phone?: string | null
          failure_reason?: string | null
          id?: string
          referral_requires_positive_signal?: boolean
          review_failure_reason?: string | null
          review_request_status?: string
          review_requested_at?: string | null
          satisfaction_at?: string | null
          satisfaction_signal?: string | null
          satisfaction_token?: string
          scheduled_send_at?: string
          sent_at?: string | null
          service_description?: string | null
          source: string
          source_event_id?: string | null
          status?: string
          technician_name?: string | null
        }
        Update: {
          amount_paid?: number | null
          api_key_id?: string | null
          attempts?: number
          business_id?: string
          channel?: string | null
          created_at?: string
          customer_email?: string | null
          customer_first_name?: string | null
          customer_phone?: string | null
          failure_reason?: string | null
          id?: string
          referral_requires_positive_signal?: boolean
          review_failure_reason?: string | null
          review_request_status?: string
          review_requested_at?: string | null
          satisfaction_at?: string | null
          satisfaction_signal?: string | null
          satisfaction_token?: string
          scheduled_send_at?: string
          sent_at?: string | null
          service_description?: string | null
          source?: string
          source_event_id?: string | null
          status?: string
          technician_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "referral_triggers_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          business_id: string
          created_at: string
          customer_email: string | null
          customer_name: string
          customer_phone: string | null
          deal_value: number | null
          file_url: string | null
          flagged_unpaid_at: string | null
          id: string
          notes: string | null
          offer_id: string
          payment_marked_at: string | null
          payment_status: string
          payout_amount: number | null
          payout_snapshot: number | null
          payout_status: string
          payout_type_snapshot: string | null
          referrer_id: string
          status: string
          updated_at: string
          void_reason: string | null
          won_at: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          customer_email?: string | null
          customer_name: string
          customer_phone?: string | null
          deal_value?: number | null
          file_url?: string | null
          flagged_unpaid_at?: string | null
          id?: string
          notes?: string | null
          offer_id: string
          payment_marked_at?: string | null
          payment_status?: string
          payout_amount?: number | null
          payout_snapshot?: number | null
          payout_status?: string
          payout_type_snapshot?: string | null
          referrer_id: string
          status?: string
          updated_at?: string
          void_reason?: string | null
          won_at?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          customer_email?: string | null
          customer_name?: string
          customer_phone?: string | null
          deal_value?: number | null
          file_url?: string | null
          flagged_unpaid_at?: string | null
          id?: string
          notes?: string | null
          offer_id?: string
          payment_marked_at?: string | null
          payment_status?: string
          payout_amount?: number | null
          payout_snapshot?: number | null
          payout_status?: string
          payout_type_snapshot?: string | null
          referrer_id?: string
          status?: string
          updated_at?: string
          void_reason?: string | null
          won_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "referrals_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
        ]
      }
      referrers: {
        Row: {
          business_id: string
          created_at: string
          email: string | null
          id: string
          is_team: boolean
          member_token: string | null
          name: string
          phone: string | null
          team_added_at: string | null
          team_role: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          email?: string | null
          id?: string
          is_team?: boolean
          member_token?: string | null
          name: string
          phone?: string | null
          team_added_at?: string | null
          team_role?: string | null
          token?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          email?: string | null
          id?: string
          is_team?: boolean
          member_token?: string | null
          name?: string
          phone?: string | null
          team_added_at?: string | null
          team_role?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrers_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrers_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      reward_tiers: {
        Row: {
          created_at: string
          id: string
          min_referrals: number
          offer_id: string
          reward_amount: number
          tier_label: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          min_referrals: number
          offer_id: string
          reward_amount: number
          tier_label: string
        }
        Update: {
          created_at?: string
          id?: string
          min_referrals?: number
          offer_id?: string
          reward_amount?: number
          tier_label?: string
        }
        Relationships: []
      }
      rewards: {
        Row: {
          amount: number
          business_id: string
          created_at: string
          created_notified_at: string | null
          id: string
          is_team: boolean
          lead_id: string
          marked_paid_at: string | null
          paid_notified_at: string | null
          referrer_contact: string | null
          referrer_name: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          business_id: string
          created_at?: string
          created_notified_at?: string | null
          id?: string
          is_team?: boolean
          lead_id: string
          marked_paid_at?: string | null
          paid_notified_at?: string | null
          referrer_contact?: string | null
          referrer_name?: string | null
          status?: string
        }
        Update: {
          amount?: number
          business_id?: string
          created_at?: string
          created_notified_at?: string | null
          id?: string
          is_team?: boolean
          lead_id?: string
          marked_paid_at?: string | null
          paid_notified_at?: string | null
          referrer_contact?: string | null
          referrer_name?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "rewards_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rewards_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rewards_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: true
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_offers: {
        Row: {
          created_at: string
          id: string
          offer_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          offer_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          offer_id?: string
          user_id?: string
        }
        Relationships: []
      }
      scheduled_http_requests: {
        Row: {
          job_key: string
          request_id: number
          requested_at: string
        }
        ComputedFields: never
        Insert: {
          job_key: string
          request_id: number
          requested_at?: string
        }
        Update: {
          job_key?: string
          request_id?: number
          requested_at?: string
        }
        Relationships: []
      }
      scheduled_http_rollback_20261124: {
        Row: {
          applied_definition: string
          object_key: string
          original_definition: string
          timeout_changed: boolean
        }
        ComputedFields: never
        Insert: {
          applied_definition: string
          object_key: string
          original_definition: string
          timeout_changed: boolean
        }
        Update: {
          applied_definition?: string
          object_key?: string
          original_definition?: string
          timeout_changed?: boolean
        }
        Relationships: []
      }
      seasonal_campaigns: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          is_active: boolean
          multiplier: number
          name: string
          offer_id: string
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          is_active?: boolean
          multiplier: number
          name: string
          offer_id: string
          starts_at: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          is_active?: boolean
          multiplier?: number
          name?: string
          offer_id?: string
          starts_at?: string
        }
        Relationships: []
      }
      security_alerts: {
        Row: {
          alert_type: string
          details: Json | null
          id: string
          sent_at: string
          summary: string
        }
        ComputedFields: never
        Insert: {
          alert_type: string
          details?: Json | null
          id?: string
          sent_at?: string
          summary: string
        }
        Update: {
          alert_type?: string
          details?: Json | null
          id?: string
          sent_at?: string
          summary?: string
        }
        Relationships: []
      }
      security_events: {
        Row: {
          created_at: string
          details: Json | null
          event_type: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: Json | null
          event_type: string
          id?: string
        }
        Update: {
          created_at?: string
          details?: Json | null
          event_type?: string
          id?: string
        }
        Relationships: []
      }
      send_log: {
        Row: {
          body: string | null
          business_id: string | null
          channel: string
          context: string | null
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          mode: string
          recipient: string
          status: string
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          business_id?: string | null
          channel: string
          context?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          mode?: string
          recipient: string
          status?: string
          subject?: string | null
        }
        Update: {
          body?: string | null
          business_id?: string | null
          channel?: string
          context?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          mode?: string
          recipient?: string
          status?: string
          subject?: string | null
        }
        Relationships: []
      }
      smoke_test_runs: {
        Row: {
          duration_ms: number | null
          failed_step: string | null
          id: string
          ok: boolean
          ran_at: string
          steps: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          duration_ms?: number | null
          failed_step?: string | null
          id?: string
          ok: boolean
          ran_at?: string
          steps?: NonNullable<Json>
        }
        Update: {
          duration_ms?: number | null
          failed_step?: string | null
          id?: string
          ok?: boolean
          ran_at?: string
          steps?: NonNullable<Json>
        }
        Relationships: []
      }
      sms_outbound_log: {
        Row: {
          body: string
          business_id: string | null
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_phone: string
          status: string
        }
        ComputedFields: never
        Insert: {
          body: string
          business_id?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_phone: string
          status?: string
        }
        Update: {
          body?: string
          business_id?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_phone?: string
          status?: string
        }
        Relationships: []
      }
      stripe_payments: {
        Row: {
          amount_paid_cents: number
          billing_reason: string | null
          business_id: string | null
          collected: boolean
          created_at: string
          currency: string
          id: string
          kind: string
          paid_at: string
          stripe_customer_id: string | null
          stripe_invoice_id: string
          stripe_subscription_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_paid_cents: number
          billing_reason?: string | null
          business_id?: string | null
          collected: boolean
          created_at?: string
          currency: string
          id?: string
          kind: string
          paid_at?: string
          stripe_customer_id?: string | null
          stripe_invoice_id: string
          stripe_subscription_id?: string | null
        }
        Update: {
          amount_paid_cents?: number
          billing_reason?: string | null
          business_id?: string | null
          collected?: boolean
          created_at?: string
          currency?: string
          id?: string
          kind?: string
          paid_at?: string
          stripe_customer_id?: string | null
          stripe_invoice_id?: string
          stripe_subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stripe_payments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stripe_payments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      suppressed_contacts: {
        Row: {
          business_id: string
          contact_type: string
          contact_value: string
          created_at: string
          id: string
          reason: string | null
          source: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          contact_type: string
          contact_value: string
          created_at?: string
          id?: string
          reason?: string | null
          source?: string | null
        }
        Update: {
          business_id?: string
          contact_type?: string
          contact_value?: string
          created_at?: string
          id?: string
          reason?: string | null
          source?: string | null
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      unsubscribe_tokens: {
        Row: {
          business_id: string
          contact_type: string
          contact_value: string
          created_at: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          contact_type: string
          contact_value: string
          created_at?: string
          token: string
          used_at?: string | null
        }
        Update: {
          business_id?: string
          contact_type?: string
          contact_value?: string
          created_at?: string
          token?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "unsubscribe_tokens_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unsubscribe_tokens_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      user_badges: {
        Row: {
          badge_id: string
          earned_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge_id: string
          earned_at?: string
          id?: string
          user_id: string
        }
        Update: {
          badge_id?: string
          earned_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      webhook_deliveries: {
        Row: {
          attempts: number
          business_id: string
          created_at: string
          delivered_at: string | null
          endpoint_id: string
          event: string
          id: string
          last_error: string | null
          next_attempt_at: string
          payload: NonNullable<Json>
          response_status: number | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          business_id: string
          created_at?: string
          delivered_at?: string | null
          endpoint_id: string
          event: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          payload: NonNullable<Json>
          response_status?: number | null
          status?: string
        }
        Update: {
          attempts?: number
          business_id?: string
          created_at?: string
          delivered_at?: string | null
          endpoint_id?: string
          event?: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          payload?: NonNullable<Json>
          response_status?: number | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_deliveries_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "webhook_deliveries_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "webhook_deliveries_endpoint_id_fkey"
            columns: ["endpoint_id"]
            isOneToOne: false
            referencedRelation: "webhook_endpoints"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_endpoints: {
        Row: {
          active: boolean
          business_id: string
          created_at: string
          events: string[]
          id: string
          include_contact: boolean
          secret: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          business_id: string
          created_at?: string
          events?: string[]
          id?: string
          include_contact?: boolean
          secret: string
          updated_at?: string
          url: string
        }
        Update: {
          active?: boolean
          business_id?: string
          created_at?: string
          events?: string[]
          id?: string
          include_contact?: boolean
          secret?: string
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_endpoints_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "webhook_endpoints_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
      website_requests: {
        Row: {
          admin_notes: string | null
          business_id: string
          created_at: string
          current_website: string | null
          id: string
          note: string | null
          quoted_amount: number | null
          source: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          business_id: string
          created_at?: string
          current_website?: string | null
          id?: string
          note?: string | null
          quoted_amount?: number | null
          source: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          business_id?: string
          created_at?: string
          current_website?: string | null
          id?: string
          note?: string | null
          quoted_amount?: number | null
          source?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "website_requests_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "website_requests_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses_public"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      businesses_public: {
        Row: {
          brand_color: string | null
          category: string | null
          city: string | null
          cover_image_url: string | null
          description: string | null
          headline: string | null
          id: string | null
          index_approved: boolean | null
          is_demo: boolean | null
          is_verified: boolean | null
          logo_url: string | null
          name: string | null
          offer_amount: string | null
          offer_fine_print: string | null
          offer_trigger: string | null
          referral_cta_label: string | null
          service_area: string | null
          slug: string | null
          state: string | null
          testimonials: Json | null
          website: string | null
          welcome_message: string | null
        }
        ComputedFields: never
        Insert: {
          brand_color?: string | null
          category?: string | null
          city?: string | null
          cover_image_url?: string | null
          description?: string | null
          headline?: string | null
          id?: string | null
          index_approved?: boolean | null
          is_demo?: never
          is_verified?: boolean | null
          logo_url?: string | null
          name?: string | null
          offer_amount?: string | null
          offer_fine_print?: string | null
          offer_trigger?: string | null
          referral_cta_label?: string | null
          service_area?: string | null
          slug?: string | null
          state?: string | null
          testimonials?: Json | null
          website?: string | null
          welcome_message?: string | null
        }
        Update: {
          brand_color?: string | null
          category?: string | null
          city?: string | null
          cover_image_url?: string | null
          description?: string | null
          headline?: string | null
          id?: string | null
          index_approved?: boolean | null
          is_demo?: never
          is_verified?: boolean | null
          logo_url?: string | null
          name?: string | null
          offer_amount?: string | null
          offer_fine_print?: string | null
          offer_trigger?: string | null
          referral_cta_label?: string | null
          service_area?: string | null
          slug?: string | null
          state?: string | null
          testimonials?: Json | null
          website?: string | null
          welcome_message?: string | null
        }
        Relationships: []
      }
      funnel_events_human: {
        Row: {
          bot_reason: string | null
          created_at: string | null
          event: string | null
          id: string | null
          meta: Json | null
          path: string | null
          referrer: string | null
          session_id: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          bot_reason?: string | null
          created_at?: string | null
          event?: string | null
          id?: string | null
          meta?: Json | null
          path?: string | null
          referrer?: string | null
          session_id?: string | null
          user_agent?: string | null
        }
        Update: {
          bot_reason?: string | null
          created_at?: string | null
          event?: string | null
          id?: string | null
          meta?: Json | null
          path?: string | null
          referrer?: string | null
          session_id?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      assign_self_role: {
        Args: { _role: Database["public"]["Enums"]["app_role"] }
        Returns: undefined
      }
      award_badge_if_qualified: {
        Args: { p_badge_id: string }
        Returns: boolean
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      fn_admin_boost_update: {
        Args: { p_id: string; p_results: Json; p_status: string }
        Returns: boolean
      }
      fn_admin_boosts: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_admin_core_numbers: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_admin_domain_requests: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_admin_domain_update: {
        Args: { p_id: string; p_notes: string; p_status: string }
        Returns: boolean
      }
      fn_admin_failures: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_admin_metros: {
        Args: Record<PropertyKey, never>
        Returns: {
          eligible: number
          id: string
          is_live: boolean
          launched_at: string
          name: string
          slug: string
        }[]
      }
      fn_admin_ownership_queue: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_admin_ownership_review: {
        Args: { p_decision: string; p_reason?: string; p_request_id: string }
        Returns: boolean
      }
      fn_admin_quote_deliver_saved: {
        Args: { p_business_id: string }
        Returns: number
      }
      fn_admin_remove_review: {
        Args: { p_review_id: string }
        Returns: boolean
      }
      fn_admin_resolve_dispute: {
        Args: { p_action: string; p_dispute_id: string }
        Returns: boolean
      }
      fn_admin_set_ownership: {
        Args: { p_business_id: string; p_status: string }
        Returns: boolean
      }
      fn_admin_update_business: {
        Args: { p_business_id: string; p_patch: Json }
        Returns: Json
      }
      fn_admin_website_requests: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_admin_website_update: {
        Args: {
          p_admin_notes: string
          p_id: string
          p_quoted_amount: number
          p_status: string
        }
        Returns: boolean
      }
      fn_boost_ready: { Args: { p_business_id: string }; Returns: string[] }
      fn_boost_request: {
        Args: {
          p_note: string
          p_service_area: string
          p_start_date: string
          p_trade: string
        }
        Returns: string
      }
      fn_boost_window_stats: {
        Args: { p_business_id: string; p_from: string; p_to: string }
        Returns: Json
      }
      fn_bot_reason: {
        Args: { p_referrer: string; p_ua: string }
        Returns: string
      }
      fn_business_is_pro: { Args: { p_business_id: string }; Returns: boolean }
      fn_business_metro: { Args: { p_slug: string }; Returns: string }
      fn_business_photo_public: { Args: { p_path: string }; Returns: boolean }
      fn_business_privileged_unchanged: {
        Args: {
          p_account_status: string
          p_current_period_end: string
          p_id: string
          p_is_disabled: boolean
          p_is_published: boolean
          p_launch_package_status: string
          p_stripe_connect_status: string
          p_stripe_connected_account_id: string
          p_stripe_customer_id: string
          p_stripe_subscription_id: string
          p_subscription_status: string
          p_verified: boolean
        }
        Returns: boolean
      }
      fn_business_profile: { Args: { p_slug: string }; Returns: Json }
      fn_business_referrers: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          id: string
          name: string
          referrals_closed: number
          referrals_sent: number
          rewards_owed: number
          rewards_paid: number
          token: string
        }[]
      }
      fn_business_reviews: {
        Args: { p_limit?: number; p_offset?: number; p_slug: string }
        Returns: {
          body: string
          id: string
          owner_replied_at: string
          owner_reply: string
          rating: number
          reviewer_display_name: string
          submitted_at: string
        }[]
      }
      fn_business_trust: { Args: { p_slug: string }; Returns: Json }
      fn_business_week_stats: { Args: { p_business_id: string }; Returns: Json }
      fn_campaign_click: {
        Args: { p_token: string; p_ua: string }
        Returns: boolean
      }
      fn_campaign_readiness: {
        Args: Record<PropertyKey, never>
        Returns: {
          business_id: string
          missing: string[]
          ready: boolean
        }[]
      }
      fn_check_duplicate_referral: {
        Args: {
          p_business_id: string
          p_email: string
          p_offer_id: string
          p_phone?: string
          p_window_days?: number
        }
        Returns: boolean
      }
      fn_claim_invite_code: {
        Args: { p_code: string }
        Returns: {
          code: string
          id: string
          trial_days: number
          uses: number
        }[]
      }
      fn_claim_notification_jobs: {
        Args: { p_limit?: number }
        Returns: {
          attempts: number
          business_id: string
          claim_token: string | null
          claimed_at: string | null
          created_at: string
          event: string
          id: string
          in_app_notified_at: string | null
          last_error: string | null
          lead_id: string | null
          next_attempt_at: string
          provider_message_id: string | null
          quote_request_id: string | null
          sent_at: string | null
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "notification_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      fn_claim_referrer_leads: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_contact_ask_allowed: {
        Args: { p_business_id: string; p_contact_id: string }
        Returns: boolean
      }
      fn_contact_segments: {
        Args: Record<PropertyKey, never>
        Returns: {
          contacts: number
          segment_key: string
          segment_label: string
        }[]
      }
      fn_create_audit_entry:
        | {
            Args: {
              p_actor_id: string
              p_event_type: string
              p_payload?: Json
              p_referral_id: string
            }
            Returns: undefined
          }
        | {
            Args: {
              p_event_type: string
              p_payload?: Json
              p_referral_id: string
            }
            Returns: undefined
          }
      fn_create_business_invite: {
        Args: {
          p_city: string
          p_email: string
          p_listing_slug: string
          p_name: string
        }
        Returns: Json
      }
      fn_create_job_ask: {
        Args: { p_business_id: string; p_data: Json }
        Returns: string
      }
      fn_create_notification: {
        Args: {
          p_body: string
          p_referral_id?: string
          p_title: string
          p_type: string
          p_user_id: string
        }
        Returns: undefined
      }
      fn_data_retention: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_directory_business_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          category: string
          city: string
          country: string
          has_reward: boolean
          is_pro: boolean
          is_verified: boolean
          kind: string
          lat: number
          lng: number
          logo_url: string
          name: string
          rank: number
          region: string
          reward_text: string
          slug: string
        }[]
      }
      fn_directory_card_extras: {
        Args: { p_slugs: string[] }
        Returns: {
          cover_url: string
          photo_path: string
          rating_avg: number
          review_count: number
          slug: string
        }[]
      }
      fn_directory_card_trust: {
        Args: { p_slugs: string[] }
        Returns: {
          has_license: boolean
          rating_avg: number
          review_count: number
          slug: string
        }[]
      }
      fn_directory_city: {
        Args: { p_q: string }
        Returns: {
          lat: number
          lng: number
        }[]
      }
      fn_directory_claim: {
        Args: { p_business_id: string; p_slug: string }
        Returns: boolean
      }
      fn_directory_clean_name: { Args: { p: string }; Returns: string }
      fn_directory_clusters: {
        Args: {
          p_category?: string
          p_max_lat: number
          p_max_lng: number
          p_min_lat: number
          p_min_lng: number
          p_zoom?: number
        }
        Returns: {
          count: number
          lat: number
          lng: number
        }[]
      }
      fn_directory_country: { Args: { p_raw: string }; Returns: string }
      fn_directory_domain: { Args: { p_url: string }; Returns: string }
      fn_directory_earn_search: {
        Args: {
          p_category?: string
          p_lat?: number
          p_limit?: number
          p_lng?: number
          p_max_lat?: number
          p_max_lng?: number
          p_min_lat?: number
          p_min_lng?: number
          p_offset?: number
          p_order?: string
        }
        Returns: {
          category: string
          city: string
          country: string
          distance_km: number
          has_reward: boolean
          is_pro: boolean
          is_verified: boolean
          kind: string
          lat: number
          lng: number
          logo_url: string
          name: string
          region: string
          reward_text: string
          slug: string
          total_count: number
        }[]
      }
      fn_directory_find: {
        Args: { p_city?: string; p_limit?: number; p_name: string }
        Returns: {
          category: string
          city: string
          claimed: boolean
          id: string
          name: string
          region: string
          slug: string
        }[]
      }
      fn_directory_flag_chains: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_directory_hold_request: {
        Args: {
          p_consent: boolean
          p_email: string
          p_kind: string
          p_message: string
          p_name: string
          p_phone: string
          p_slug: string
          p_website?: string
        }
        Returns: boolean
      }
      fn_directory_html: { Args: { p: string }; Returns: string }
      fn_directory_import: { Args: { p_rows: Json }; Returns: Json }
      fn_directory_interest_count: { Args: { p_slug: string }; Returns: number }
      fn_directory_listing: {
        Args: { p_slug: string }
        Returns: {
          category: string
          city: string
          claimed_slug: string
          country: string
          lat: number
          lng: number
          name: string
          phone: string
          postal_code: string
          region: string
          slug: string
          source: string
          source_license: string
          status: string
          website: string
        }[]
      }
      fn_directory_map_search: {
        Args: {
          p_category?: string
          p_limit?: number
          p_max_lat?: number
          p_max_lng?: number
          p_min_lat?: number
          p_min_lng?: number
          p_offset?: number
          p_q?: string
          p_rewards_only?: boolean
          p_sort?: string
        }
        Returns: {
          category: string
          city: string
          country: string
          has_reward: boolean
          is_pro: boolean
          is_verified: boolean
          kind: string
          lat: number
          lng: number
          logo_url: string
          name: string
          region: string
          reward_text: string
          slug: string
          total_count: number
        }[]
      }
      fn_directory_name_words: { Args: { p: string }; Returns: string }
      fn_directory_nearby: {
        Args: {
          p_category: string
          p_exclude: string
          p_lat: number
          p_lng: number
        }
        Returns: {
          category: string
          city: string
          country: string
          has_reward: boolean
          is_pro: boolean
          is_verified: boolean
          kind: string
          lat: number
          lng: number
          logo_url: string
          name: string
          region: string
          reward_text: string
          slug: string
        }[]
      }
      fn_directory_nearest_city: {
        Args: { p_lat: number; p_lng: number }
        Returns: string
      }
      fn_directory_public_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_directory_referral_interest: {
        Args: { p_email?: string; p_slug: string }
        Returns: number
      }
      fn_directory_regulated: { Args: { p_category: string }; Returns: boolean }
      fn_directory_request_removal: {
        Args: {
          p_email: string
          p_name: string
          p_reason: string
          p_slug: string
        }
        Returns: boolean
      }
      fn_directory_reward_bounds: {
        Args: Record<PropertyKey, never>
        Returns: {
          count: number
          max_lat: number
          max_lng: number
          min_lat: number
          min_lng: number
        }[]
      }
      fn_directory_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          category: string
          city: string
          country: string
          has_reward: boolean
          is_pro: boolean
          is_verified: boolean
          kind: string
          lat: number
          lng: number
          logo_url: string
          name: string
          rank: number
          region: string
          reward_text: string
          slug: string
        }[]
      }
      fn_directory_search: {
        Args: {
          p_category?: string
          p_country?: string
          p_limit?: number
          p_max_lat?: number
          p_max_lng?: number
          p_min_lat?: number
          p_min_lng?: number
          p_offset?: number
          p_q?: string
          p_region?: string
        }
        Returns: {
          category: string
          city: string
          country: string
          has_reward: boolean
          is_pro: boolean
          is_verified: boolean
          kind: string
          lat: number
          lng: number
          logo_url: string
          name: string
          region: string
          reward_text: string
          slug: string
        }[]
      }
      fn_directory_slug_base: {
        Args: { p_city: string; p_name: string }
        Returns: string
      }
      fn_directory_source_trade: { Args: { p: string }; Returns: string }
      fn_directory_trades: {
        Args: Record<PropertyKey, never>
        Returns: {
          category: string
          count: number
        }[]
      }
      fn_domain_request: { Args: { p_domain: string }; Returns: string }
      fn_earn_businesses: {
        Args: { p_metro_slug: string }
        Returns: {
          city: string
          name: string
          reward: string
          slug: string
          trade: string
        }[]
      }
      fn_earn_eligible: {
        Args: {
          b: Omit<
            Database["public"]["Tables"]["businesses"]["Row"],
            Database["public"]["Tables"]["businesses"]["ComputedFields"]
          >
          m: Omit<
            Database["public"]["Tables"]["metros"]["Row"],
            Database["public"]["Tables"]["metros"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      fn_earn_find: {
        Args: {
          p_category?: string
          p_lat: number
          p_limit?: number
          p_lng: number
        }
        Returns: {
          category: string
          city: string
          distance_km: number
          is_verified: boolean
          lat: number
          lng: number
          name: string
          paid_rewards: number
          region: string
          reward_text: string
          reward_trigger: string
          slug: string
        }[]
      }
      fn_earn_get_link: {
        Args: {
          p_business_slug: string
          p_email: string
          p_name: string
          p_phone?: string
        }
        Returns: string
      }
      fn_earn_metro: {
        Args: { p_slug: string }
        Returns: {
          is_live: boolean
          name: string
          slug: string
        }[]
      }
      fn_earn_metros: {
        Args: Record<PropertyKey, never>
        Returns: {
          name: string
          slug: string
        }[]
      }
      fn_earn_waiting_count: { Args: { p_metro_slug: string }; Returns: number }
      fn_effective_plan: { Args: { p_business_id: string }; Returns: string }
      fn_email_owned: { Args: Record<PropertyKey, never>; Returns: boolean }
      fn_email_unsubscribe_token: { Args: { p_email: string }; Returns: string }
      fn_enqueue_webhook: {
        Args: { p_business_id: string; p_event: string; p_payload: Json }
        Returns: undefined
      }
      fn_ensure_lead_notification: {
        Args: { p_claim_token: string; p_job_id: string }
        Returns: boolean
      }
      fn_failure_scrub: { Args: { p_text: string }; Returns: string }
      fn_finish_notification_job: {
        Args: {
          p_claim_token: string
          p_error?: string
          p_job_id: string
          p_outcome: string
          p_provider_message_id?: string
        }
        Returns: boolean
      }
      fn_get_business_roi: {
        Args: { p_business_id: string; p_from?: string; p_to?: string }
        Returns: Json
      }
      fn_get_referral_status: { Args: { p_token: string }; Returns: Json }
      fn_invite_mark_joined: { Args: { p_code: string }; Returns: boolean }
      fn_is_suppressed: {
        Args: {
          p_business_id: string
          p_contact_type: string
          p_contact_value: string
        }
        Returns: boolean
      }
      fn_launch_campaign_results: {
        Args: { p_campaign_id: string }
        Returns: Json
      }
      fn_launch_trial_available: {
        Args: { p_business_id: string }
        Returns: boolean
      }
      fn_marketplace_reward_alert: {
        Args: {
          p_email: string
          p_lat: number
          p_lng: number
          p_trade?: string
        }
        Returns: Json
      }
      fn_me_email_eligible: { Args: { p_email: string }; Returns: boolean }
      fn_monitor_health: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_monitor_scheduled_http: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_my_boosts: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_my_joined_invites: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_my_referrals: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_my_reward_alerts: { Args: { p_on?: boolean }; Returns: Json }
      fn_new_referrer_token: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      fn_normalize_business_website: {
        Args: { p_input: string }
        Returns: string
      }
      fn_normalize_slug: { Args: { p_slug: string }; Returns: string }
      fn_offer_is_restricted_category: {
        Args: { p_category: string }
        Returns: boolean
      }
      fn_owner_held_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          id: string
          kind: string
          listing_name: string
          message: string
          name: string
          phone: string
        }[]
      }
      fn_ownership_auto_verify: {
        Args: { p_business_id: string }
        Returns: boolean
      }
      fn_ownership_file_dispute: {
        Args: {
          p_details: string
          p_email: string
          p_file_path: string
          p_name: string
          p_phone: string
          p_role: string
          p_slug: string
          p_visitor_hash: string
        }
        Returns: string
      }
      fn_ownership_host: { Args: { p_value: string }; Returns: string }
      fn_ownership_registrable_domain: {
        Args: { p_value: string }
        Returns: string
      }
      fn_ownership_release_listing: {
        Args: { p_business_id: string }
        Returns: undefined
      }
      fn_ownership_send_code: { Args: { p_email: string }; Returns: boolean }
      fn_ownership_set_status: {
        Args: { p_business_id: string; p_method?: string; p_status: string }
        Returns: boolean
      }
      fn_ownership_status: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_ownership_submit_document: {
        Args: { p_file_path: string; p_note?: string }
        Returns: string
      }
      fn_ownership_verify_code: { Args: { p_code: string }; Returns: boolean }
      fn_ownership_website_domain: {
        Args: { p_business_id: string }
        Returns: string
      }
      fn_owns_business: { Args: { p_business_id: string }; Returns: boolean }
      fn_page_live: {
        Args: {
          p_account_status: string
          p_is_disabled: boolean
          p_is_published: boolean
        }
        Returns: boolean
      }
      fn_paid_reward_count: { Args: { p_business_id: string }; Returns: number }
      fn_plan_is_pro: {
        Args: { p_plan: string; p_trial_ends_at: string }
        Returns: boolean
      }
      fn_platform_counts: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_platform_flag: { Args: { p_key: string }; Returns: boolean }
      fn_prospect_claim: {
        Args: { p_business_id: string; p_code: string }
        Returns: boolean
      }
      fn_prospect_expire: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_prospect_peek: { Args: { p_code: string }; Returns: Json }
      fn_prospect_remove: { Args: { p_code: string }; Returns: boolean }
      fn_prospect_view: { Args: { p_code: string }; Returns: Json }
      fn_quote_broadcast_submit: { Args: { p: Json }; Returns: Json }
      fn_quote_candidates: {
        Args: {
          p_lat: number
          p_limit?: number
          p_lng: number
          p_trade: string
        }
        Returns: {
          business_email: string
          city: string
          id: string
          is_pro: boolean
          km: number
          name: string
          rating_avg: number
          region: string
          review_count: number
          slug: string
        }[]
      }
      fn_quote_deliver_one: {
        Args: { p_broadcast: string; p_business: string }
        Returns: boolean
      }
      fn_quote_deliver_saved: {
        Args: { p_business_id: string }
        Returns: number
      }
      fn_quote_demand_count: {
        Args: { p_lat: number; p_lng: number; p_trade: string }
        Returns: number
      }
      fn_quote_km: {
        Args: { a_lat: number; a_lng: number; b_lat: number; b_lng: number }
        Returns: number
      }
      fn_quote_match_preview: {
        Args: { p_lat: number; p_lng: number; p_trade: string }
        Returns: {
          city: string
          is_pro: boolean
          km: number
          name: string
          rating_avg: number
          region: string
          review_count: number
          slug: string
        }[]
      }
      fn_quote_unclaimed_nearby: {
        Args: { p_lat: number; p_lng: number; p_trade: string }
        Returns: {
          city: string
          km: number
          name: string
          phone: string
          region: string
          slug: string
          website: string
        }[]
      }
      fn_rate_bucket_hit: {
        Args: { p_key: string; p_max_hits: number; p_window: string }
        Returns: boolean
      }
      fn_record_acquisition_event: {
        Args: { p_event: string; p_path: string }
        Returns: boolean
      }
      fn_record_business_view: {
        Args: { p_kind: string; p_slug: string }
        Returns: boolean
      }
      fn_record_satisfaction: {
        Args: { p_happy: boolean; p_token: string }
        Returns: Json
      }
      fn_record_stripe_payment: {
        Args: {
          p_amount_paid_cents: number
          p_billing_reason: string
          p_business_id: string
          p_currency: string
          p_customer_id: string
          p_invoice_id: string
          p_paid_at: string
          p_subscription_id: string
        }
        Returns: Json
      }
      fn_referral_action: {
        Args: { p_action: string; p_referral_id: string }
        Returns: boolean
      }
      fn_referral_privileged_unchanged: {
        Args: {
          p_business_id: string
          p_deal_value: number
          p_id: string
          p_offer_id: string
          p_payment_marked_at: string
          p_payment_status: string
          p_payout_amount: number
          p_payout_snapshot: number
          p_payout_status: string
          p_payout_type_snapshot: string
          p_referrer_id: string
          p_status: string
        }
        Returns: boolean
      }
      fn_referrer_lead_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          business_name: string
          lead_first_name: string
          reward_amount: number
          reward_status: string
          status: string
        }[]
      }
      fn_release_invite_code: {
        Args: { p_session_id: string }
        Returns: boolean
      }
      fn_report_failure: {
        Args: {
          p_build_id: string
          p_business_id: string
          p_code: string
          p_message: string
          p_route: string
          p_step: string
          p_user_agent: string
        }
        Returns: boolean
      }
      fn_request_bucket: { Args: Record<PropertyKey, never>; Returns: string }
      fn_resolve_referrer: {
        Args: { p_slug: string; p_token: string }
        Returns: Json
      }
      fn_review_display_name: { Args: { p: string }; Returns: string }
      fn_review_flag: {
        Args: { p_reason: string; p_review_id: string }
        Returns: boolean
      }
      fn_review_reply: {
        Args: { p_reply: string; p_review_id: string }
        Returns: boolean
      }
      fn_review_share_link: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      fn_review_submit: {
        Args: {
          p_body: string
          p_display_name: string
          p_rating: number
          p_token: string
        }
        Returns: boolean
      }
      fn_review_text_allowed: { Args: { p: string }; Returns: boolean }
      fn_review_token_info: {
        Args: { p_token: string }
        Returns: {
          business_name: string
          display_name: string
          logo_url: string
          state: string
        }[]
      }
      fn_reward_dollars: { Args: { p_text: string }; Returns: number }
      fn_rewrite_scheduled_http: {
        Args: { job_key: string; source: string }
        Returns: string
      }
      fn_rollback_scheduled_http_20261124: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fn_scheduled_http_get: {
        Args: {
          _job_key?: string
          headers?: Json
          params?: Json
          timeout_milliseconds?: number
          url: string
        }
        Returns: number
      }
      fn_scheduled_http_post: {
        Args: {
          _job_key?: string
          body?: Json
          headers?: Json
          params?: Json
          timeout_milliseconds?: number
          url: string
        }
        Returns: number
      }
      fn_set_business_published: {
        Args: { p_published: boolean }
        Returns: {
          published: boolean
          slug: string
        }[]
      }
      fn_site: { Args: { p_slug: string }; Returns: Json }
      fn_site_eligible: {
        Args: {
          b: Omit<
            Database["public"]["Tables"]["businesses"]["Row"],
            Database["public"]["Tables"]["businesses"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      fn_site_mark_opened: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_site_settings: {
        Args: { p_header: string; p_style: string }
        Returns: boolean
      }
      fn_site_sitemap: {
        Args: Record<PropertyKey, never>
        Returns: {
          slug: string
          updated_at: string
        }[]
      }
      fn_slug_available: { Args: { p_slug: string }; Returns: boolean }
      fn_slug_blocked_terms: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      fn_slug_profanity: { Args: Record<PropertyKey, never>; Returns: string[] }
      fn_slug_rejection: { Args: { p_slug: string }; Returns: string }
      fn_slug_reserved_words: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      fn_slug_status: { Args: { p_slug: string }; Returns: string }
      fn_smoke_customer_journey: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_start_launch_trial: {
        Args: { p_business_id: string }
        Returns: string
      }
      fn_submit_earn_lead: {
        Args: {
          p_business_contact?: string
          p_business_name?: string
          p_city?: string
          p_email: string
          p_metro_slug?: string
          p_source: string
        }
        Returns: boolean
      }
      fn_submit_public_capture: {
        Args: { p_data: Json; p_kind: string }
        Returns: boolean
      }
      fn_submit_public_referral: {
        Args: {
          p_consent: boolean
          p_lead_email?: string
          p_lead_name: string
          p_lead_need: string
          p_lead_phone: string
          p_ref_token?: string
          p_referrer_email: string
          p_referrer_name: string
          p_referrer_phone?: string
          p_relationship?: string
          p_request_id: string
          p_slug: string
        }
        Returns: Json
      }
      fn_suppressed_emails_for_business: {
        Args: { p_business_id: string }
        Returns: {
          email: string
        }[]
      }
      fn_team_add_member: {
        Args: {
          p_email: string
          p_name: string
          p_phone: string
          p_role: string
        }
        Returns: Json
      }
      fn_team_board: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_team_member_page: { Args: { p_member_token: string }; Returns: Json }
      fn_team_remove_member: { Args: { p_id: string }; Returns: boolean }
      fn_team_set_reward: { Args: { p_amount: number }; Returns: boolean }
      fn_upgrade_signals: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_upsert_referrer: {
        Args: {
          p_business_id: string
          p_email: string
          p_name: string
          p_phone: string
        }
        Returns: {
          business_id: string
          created_at: string
          email: string | null
          id: string
          is_team: boolean
          member_token: string | null
          name: string
          phone: string | null
          team_added_at: string | null
          team_role: string | null
          token: string
        }
        SetofOptions: {
          from: "*"
          to: "referrers"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_website_request: {
        Args: {
          p_business_id: string
          p_current_website?: string
          p_note?: string
          p_source: string
        }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      pilot_acquisition_link: {
        Args: { p_token: string; p_visitor: string }
        Returns: Json
      }
      pilot_actor: {
        Args: { p_token: string }
        Returns: {
          business_id: string | null
          created_at: string
          id: string
          label: string
          role: string
          token_hash: string
        }
        SetofOptions: {
          from: "*"
          to: "pilot_actors"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pilot_alert: {
        Args: { p_kind: string; p_note: string; p_order: string }
        Returns: undefined
      }
      pilot_attest: {
        Args: { p_attest: Json; p_token: string; p_version_id: string }
        Returns: Json
      }
      pilot_business_days: { Args: { a: string; b: string }; Returns: number }
      pilot_call: {
        Args: {
          p_ack: boolean
          p_method: string
          p_order: string
          p_result: string
        }
        Returns: undefined
      }
      pilot_campaign_poll: { Args: { p_order: string }; Returns: string }
      pilot_checkout_pay: {
        Args: { p_order_id: string; p_token: string }
        Returns: Json
      }
      pilot_checks_ok: { Args: { p_checks: Json }; Returns: boolean }
      pilot_cohort: {
        Args: {
          b: Omit<
            Database["public"]["Tables"]["pilot_businesses"]["Row"],
            Database["public"]["Tables"]["pilot_businesses"]["ComputedFields"]
          >
        }
        Returns: string
      }
      pilot_create_business: {
        Args: {
          p_metro: string
          p_name: string
          p_service_areas: string[]
          p_trade: string
        }
        Returns: Json
      }
      pilot_create_review_link: {
        Args: { p_hours: number; p_token: string; p_version_id: string }
        Returns: Json
      }
      pilot_creative_for: { Args: { p_project: string }; Returns: Json }
      pilot_do_withdraw: {
        Args: {
          p_by: string
          p_project: string
          p_reason: string
          p_scope: string
        }
        Returns: string
      }
      pilot_ev: {
        Args: {
          p_audience: string
          p_business: string
          p_key: string
          p_name: string
          p_order: string
          p_project: string
          p_source: string
        }
        Returns: undefined
      }
      pilot_event_record: {
        Args: {
          p_audience: string
          p_exit_reason: string
          p_name: string
          p_slug: string
          p_source: string
          p_visitor: string
        }
        Returns: undefined
      }
      pilot_flag: { Args: { p_key: string }; Returns: boolean }
      pilot_guard: { Args: Record<PropertyKey, never>; Returns: undefined }
      pilot_hash: { Args: { p: string }; Returns: string }
      pilot_image_issue: { Args: { p: string }; Returns: string }
      pilot_inbox: { Args: { p_token: string }; Returns: Json }
      pilot_link: {
        Args: { p_kind: string; p_token: string }
        Returns: {
          created_at: string
          expires_at: string | null
          id: string
          kind: string
          project_id: string
          token_hash: string
          used_at: string | null
          version_id: string
          voided_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pilot_links"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pilot_my_asset: {
        Args: { p_asset_id: string; p_token: string }
        Returns: string
      }
      pilot_my_business: { Args: { p_token: string }; Returns: Json }
      pilot_my_orders: { Args: { p_token: string }; Returns: Json }
      pilot_new_token: { Args: Record<PropertyKey, never>; Returns: string }
      pilot_offer_assigned: {
        Args: { p_business: string }
        Returns: {
          active: boolean
          active_days: number
          area_label: string
          created_at: string
          currency: string
          fee_cents: number
          id: string
          internal_only: boolean
          is_default: boolean
          media_cents: number
          metro: string
          total_cents: number
          trade: string
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "pilot_offers"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pilot_offer_json: {
        Args: {
          f: Omit<
            Database["public"]["Tables"]["pilot_offers"]["Row"],
            Database["public"]["Tables"]["pilot_offers"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      pilot_operator: { Args: { p_token: string }; Returns: undefined }
      pilot_ops_act: {
        Args: {
          p_action: string
          p_id: string
          p_token: string
          p_value: string
        }
        Returns: Json
      }
      pilot_ops_state: { Args: { p_token: string }; Returns: Json }
      pilot_order_ask: {
        Args: {
          p_action: string
          p_actor: string
          p_order: string
          p_reason: string
        }
        Returns: string
      }
      pilot_order_json: {
        Args: { p_internal: boolean; p_order: string }
        Returns: Json
      }
      pilot_order_live_seconds: { Args: { p_order: string }; Returns: number }
      pilot_order_move: {
        Args: {
          p_actor: string
          p_kind: string
          p_note: string
          p_order: string
          p_to: string
        }
        Returns: undefined
      }
      pilot_order_request: {
        Args: { p_action: string; p_order_id: string; p_token: string }
        Returns: Json
      }
      pilot_order_retry: {
        Args: {
          p_confirm: boolean
          p_key: string
          p_order_id: string
          p_token: string
        }
        Returns: Json
      }
      pilot_order_rights_check: {
        Args: { p_project: string }
        Returns: undefined
      }
      pilot_order_start: {
        Args: {
          p_confirm: boolean
          p_key: string
          p_offer_id: string
          p_offer_version: number
          p_project_id: string
          p_token: string
          p_total_cents: number
        }
        Returns: Json
      }
      pilot_order_view: {
        Args: { p_order_id: string; p_token: string }
        Returns: Json
      }
      pilot_owner: { Args: { p_token: string }; Returns: string }
      pilot_owner_withdraw: {
        Args: { p_project_id: string; p_scope: string; p_token: string }
        Returns: Json
      }
      pilot_payment_event_deliver: {
        Args: { p_event_id: string }
        Returns: string
      }
      pilot_postal: { Args: { p: string }; Returns: string }
      pilot_postal_in_metro: {
        Args: { p_metro: string; p_postal: string }
        Returns: boolean
      }
      pilot_promo_checks: {
        Args: { p_business: string; p_own_order: string; p_project: string }
        Returns: Json
      }
      pilot_promotion_review: {
        Args: { p_project_id: string; p_token: string }
        Returns: Json
      }
      pilot_public_asset: { Args: { p_asset_id: string }; Returns: string }
      pilot_public_business: { Args: { p_slug: string }; Returns: Json }
      pilot_public_list: {
        Args: { p_metro: string; p_trade: string }
        Returns: Json
      }
      pilot_public_project: { Args: { p_slug: string }; Returns: Json }
      pilot_refund_due: { Args: { p_order: string }; Returns: string }
      pilot_release: {
        Args: { p_order: string; p_spent: number }
        Returns: undefined
      }
      pilot_report: {
        Args: { p_scope: string; p_token: string }
        Returns: Json
      }
      pilot_report_act: {
        Args: {
          p_action: string
          p_id: string
          p_token: string
          p_value: string
        }
        Returns: Json
      }
      pilot_report_sim: {
        Args: {
          p_action: string
          p_id: string
          p_token: string
          p_value: string
        }
        Returns: Json
      }
      pilot_request_class: {
        Args: {
          r: Omit<
            Database["public"]["Tables"]["pilot_requests"]["Row"],
            Database["public"]["Tables"]["pilot_requests"]["ComputedFields"]
          >
        }
        Returns: string
      }
      pilot_request_order: {
        Args: {
          r: Omit<
            Database["public"]["Tables"]["pilot_requests"]["Row"],
            Database["public"]["Tables"]["pilot_requests"]["ComputedFields"]
          >
        }
        Returns: string
      }
      pilot_request_qualify: {
        Args: {
          p_decision_maker: boolean
          p_existing_open: boolean
          p_reachable: boolean
          p_request_id: string
          p_service_match: boolean
          p_token: string
          p_two_way: boolean
        }
        Returns: Json
      }
      pilot_request_update: {
        Args: {
          p_estimate_day: string
          p_reason: string
          p_request_id: string
          p_status: string
          p_token: string
        }
        Returns: Json
      }
      pilot_reserve: {
        Args: { p_cents: number; p_order: string }
        Returns: undefined
      }
      pilot_results: {
        Args: { p_order_id: string; p_token: string }
        Returns: Json
      }
      pilot_review_decide: {
        Args: {
          p_asset_ids: string[]
          p_confirm: boolean
          p_free: boolean
          p_link: string
          p_location_label: string
          p_name: string
          p_paid: boolean
          p_rights_source: string
        }
        Returns: Json
      }
      pilot_review_open: { Args: { p_link: string }; Returns: Json }
      pilot_review_state: {
        Args: {
          l: Omit<
            Database["public"]["Tables"]["pilot_links"]["Row"],
            Database["public"]["Tables"]["pilot_links"]["ComputedFields"]
          >
        }
        Returns: string
      }
      pilot_revoke: {
        Args: { p_link: string; p_reason: string; p_scope: string }
        Returns: Json
      }
      pilot_revoke_open: { Args: { p_link: string }; Returns: Json }
      pilot_save_project: {
        Args: {
          p_fields: Json
          p_photos: Json
          p_project_id: string
          p_token: string
        }
        Returns: Json
      }
      pilot_set_publish: {
        Args: { p_on: boolean; p_project_id: string; p_token: string }
        Returns: Json
      }
      pilot_sim_act: {
        Args: {
          p_action: string
          p_id: string
          p_token: string
          p_value: string
        }
        Returns: Json
      }
      pilot_sim_check_eligibility: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      pilot_sim_launch: { Args: { p_order: string }; Returns: string }
      pilot_sim_set: {
        Args: { p_order: string; p_state: string }
        Returns: undefined
      }
      pilot_sim_validate_creative: {
        Args: { p_creative: Json }
        Returns: string
      }
      pilot_slug: { Args: { p: string }; Returns: string }
      pilot_source_group: { Args: { p_source: string }; Returns: string }
      pilot_sponsored_visit: { Args: { p_slug: string }; Returns: undefined }
      pilot_submit_request: {
        Args: {
          p_authorized: boolean
          p_key: string
          p_method: string
          p_name: string
          p_postal: string
          p_slug: string
          p_source: string
          p_timeframe: string
          p_trap: string
          p_value: string
          p_work: string
        }
        Returns: Json
      }
      pilot_sync_public: { Args: { p_project: string }; Returns: undefined }
      pilot_sync_public_core: {
        Args: { p_project: string }
        Returns: undefined
      }
      pilot_takedown_json: { Args: { p_project: string }; Returns: Json }
      pilot_tester: { Args: { p_token: string }; Returns: undefined }
      pilot_tester_act: {
        Args: {
          p_action: string
          p_id: string
          p_token: string
          p_value: string
        }
        Returns: Json
      }
      pilot_tester_state: { Args: { p_token: string }; Returns: Json }
      pilot_text_issue: { Args: { p: string }; Returns: string }
      pilot_version_json: {
        Args: {
          v: Omit<
            Database["public"]["Tables"]["pilot_project_versions"]["Row"],
            Database["public"]["Tables"]["pilot_project_versions"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
    }
    Enums: {
      app_role: "business" | "referrer" | "admin" | "sales"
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
  public: {
    Enums: {
      app_role: ["business", "referrer", "admin", "sales"],
    },
  },
} as const
