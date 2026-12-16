
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "admins": {
                  Row: {
                    "created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"events": {
                  Row: {
                    "city": string,"created_at": string,"day_group": string,"description_en": string,"description_fr": string,"dress_en": string,"dress_fr": string,"id": string,"kind": string,"maps_query": string,"sort": number,"starts_at": string,"time_tbc": boolean,"title_en": string,"title_fr": string,"venue": string,"visible": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "city"?: string,"created_at"?: string,"day_group"?: string,"description_en"?: string,"description_fr"?: string,"dress_en"?: string,"dress_fr"?: string,"id"?: string,"kind"?: string,"maps_query"?: string,"sort"?: number,"starts_at": string,"time_tbc"?: boolean,"title_en"?: string,"title_fr": string,"venue"?: string,"visible"?: boolean
                  }
                  Update: {
                    "city"?: string,"created_at"?: string,"day_group"?: string,"description_en"?: string,"description_fr"?: string,"dress_en"?: string,"dress_fr"?: string,"id"?: string,"kind"?: string,"maps_query"?: string,"sort"?: number,"starts_at"?: string,"time_tbc"?: boolean,"title_en"?: string,"title_fr"?: string,"venue"?: string,"visible"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"gallery_photos": {
                  Row: {
                    "caption_en": string,"caption_fr": string,"created_at": string,"featured": boolean,"height": number | null,"id": string,"path": string,"sort": number,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "caption_en"?: string,"caption_fr"?: string,"created_at"?: string,"featured"?: boolean,"height"?: number | null,"id"?: string,"path": string,"sort"?: number,"width"?: number | null
                  }
                  Update: {
                    "caption_en"?: string,"caption_fr"?: string,"created_at"?: string,"featured"?: boolean,"height"?: number | null,"id"?: string,"path"?: string,"sort"?: number,"width"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"gift_categories": {
                  Row: {
                    "created_at": string,"id": string,"name_en": string,"name_fr": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name_en"?: string,"name_fr": string,"sort"?: number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name_en"?: string,"name_fr"?: string,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"gift_donations": {
                  Row: {
                    "amount": number | null,"author_name": string,"created_at": string,"guest_id": string | null,"id": string,"message": string,"method": string,"payment_number": string,"received": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number | null,"author_name": string,"created_at"?: string,"guest_id"?: string | null,"id"?: string,"message"?: string,"method": string,"payment_number": string,"received"?: boolean
                  }
                  Update: {
                    "amount"?: number | null,"author_name"?: string,"created_at"?: string,"guest_id"?: string | null,"id"?: string,"message"?: string,"method"?: string,"payment_number"?: string,"received"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "gift_donations_guest_id_fkey"
      columns: ["guest_id"]
isOneToOne: false
      referencedRelation: "guest_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gift_donations_guest_id_fkey"
      columns: ["guest_id"]
isOneToOne: false
      referencedRelation: "guests"
      referencedColumns: ["id"]
    }
                  ]
                },"gift_reservations": {
                  Row: {
                    "created_at": string,"gift_id": string,"guest_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"gift_id": string,"guest_id": string
                  }
                  Update: {
                    "created_at"?: string,"gift_id"?: string,"guest_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "gift_reservations_gift_id_fkey"
      columns: ["gift_id"]
isOneToOne: false
      referencedRelation: "registry_gifts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gift_reservations_guest_id_fkey"
      columns: ["guest_id"]
isOneToOne: false
      referencedRelation: "guest_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gift_reservations_guest_id_fkey"
      columns: ["guest_id"]
isOneToOne: false
      referencedRelation: "guests"
      referencedColumns: ["id"]
    }
                  ]
                },"guests": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"first_opened_at": string | null,"id": string,"invite_sent_at": string | null,"kind": string,"lang": string,"last_opened_at": string | null,"legacy_places": number | null,"max_attendees": number,"name": string,"notes": string,"open_count": number,"partner_invite_sent_at": string | null,"partner_name": string | null,"partner_phone": string | null,"phone": string | null,"scope": string,"table_id": string | null,"token": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"first_opened_at"?: string | null,"id"?: string,"invite_sent_at"?: string | null,"kind"?: string,"lang"?: string,"last_opened_at"?: string | null,"legacy_places"?: number | null,"max_attendees"?: number,"name": string,"notes"?: string,"open_count"?: number,"partner_invite_sent_at"?: string | null,"partner_name"?: string | null,"partner_phone"?: string | null,"phone"?: string | null,"scope"?: string,"table_id"?: string | null,"token"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"first_opened_at"?: string | null,"id"?: string,"invite_sent_at"?: string | null,"kind"?: string,"lang"?: string,"last_opened_at"?: string | null,"legacy_places"?: number | null,"max_attendees"?: number,"name"?: string,"notes"?: string,"open_count"?: number,"partner_invite_sent_at"?: string | null,"partner_name"?: string | null,"partner_phone"?: string | null,"phone"?: string | null,"scope"?: string,"table_id"?: string | null,"token"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "guests_table_id_fkey"
      columns: ["table_id"]
isOneToOne: false
      referencedRelation: "tables"
      referencedColumns: ["id"]
    }
                  ]
                },"photo_sources": {
                  Row: {
                    "crop": NonNullable<Json>,"height": number | null,"original_path": string,"slot": string,"updated_at": string,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "crop"?: NonNullable<Json>,"height"?: number | null,"original_path": string,"slot": string,"updated_at"?: string,"width"?: number | null
                  }
                  Update: {
                    "crop"?: NonNullable<Json>,"height"?: number | null,"original_path"?: string,"slot"?: string,"updated_at"?: string,"width"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"rapa_orders": {
                  Row: {
                    "admin_note": string,"created_at": string,"customer_name": string,"guest_id": string | null,"id": string,"options": NonNullable<Json>,"payment_number": string,"phone": string,"proof_key": string,"proof_path": string | null,"quantity": number,"status": string,"total": number,"transaction_ref": string,"unit_price": number,"updated_at": string,"verified_at": string | null,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_note"?: string,"created_at"?: string,"customer_name": string,"guest_id"?: string | null,"id"?: string,"options"?: NonNullable<Json>,"payment_number": string,"phone": string,"proof_key"?: string,"proof_path"?: string | null,"quantity": number,"status"?: string,"total": number,"transaction_ref"?: string,"unit_price": number,"updated_at"?: string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Update: {
                    "admin_note"?: string,"created_at"?: string,"customer_name"?: string,"guest_id"?: string | null,"id"?: string,"options"?: NonNullable<Json>,"payment_number"?: string,"phone"?: string,"proof_key"?: string,"proof_path"?: string | null,"quantity"?: number,"status"?: string,"total"?: number,"transaction_ref"?: string,"unit_price"?: number,"updated_at"?: string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "rapa_orders_guest_id_fkey"
      columns: ["guest_id"]
isOneToOne: false
      referencedRelation: "guest_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rapa_orders_guest_id_fkey"
      columns: ["guest_id"]
isOneToOne: false
      referencedRelation: "guests"
      referencedColumns: ["id"]
    }
                  ]
                },"registry_gifts": {
                  Row: {
                    "available": boolean,"category_id": string | null,"created_at": string,"description_en": string,"description_fr": string,"id": string,"photo_path": string | null,"sort": number,"title_en": string,"title_fr": string
                  }
                  ComputedFields: never
                  Insert: {
                    "available"?: boolean,"category_id"?: string | null,"created_at"?: string,"description_en"?: string,"description_fr"?: string,"id"?: string,"photo_path"?: string | null,"sort"?: number,"title_en"?: string,"title_fr": string
                  }
                  Update: {
                    "available"?: boolean,"category_id"?: string | null,"created_at"?: string,"description_en"?: string,"description_fr"?: string,"id"?: string,"photo_path"?: string | null,"sort"?: number,"title_en"?: string,"title_fr"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "registry_gifts_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "gift_categories"
      referencedColumns: ["id"]
    }
                  ]
                },"rsvps": {
                  Row: {
                    "attend_traditional": boolean | null,"attend_yaounde": boolean | null,"attendees": number,"attending": boolean,"guest_id": string,"main_present": boolean | null,"partner_present": boolean | null,"responded_at": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attend_traditional"?: boolean | null,"attend_yaounde"?: boolean | null,"attendees": number,"attending": boolean,"guest_id": string,"main_present"?: boolean | null,"partner_present"?: boolean | null,"responded_at"?: string,"updated_at"?: string
                  }
                  Update: {
                    "attend_traditional"?: boolean | null,"attend_yaounde"?: boolean | null,"attendees"?: number,"attending"?: boolean,"guest_id"?: string,"main_present"?: boolean | null,"partner_present"?: boolean | null,"responded_at"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rsvps_guest_id_fkey"
      columns: ["guest_id"]
isOneToOne: true
      referencedRelation: "guest_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rsvps_guest_id_fkey"
      columns: ["guest_id"]
isOneToOne: true
      referencedRelation: "guests"
      referencedColumns: ["id"]
    }
                  ]
                },"settings": {
                  Row: {
                    "close_replies": boolean,"countdown_at": string,"dress_colours": NonNullable<Json>,"dress_en": string,"dress_fr": string,"dress_traditional_en": string,"dress_traditional_fr": string,"dress_yaounde_en": string,"dress_yaounde_fr": string,"first_name": string,"hero_mobile_path": string | null,"hero_path": string | null,"id": boolean,"intro_en": string,"intro_fr": string,"letter_en": string,"letter_fr": string,"music_enabled": boolean,"music_path": string | null,"music_title": string,"pay_holder": string,"pay_number_1": string | null,"pay_number_2": string | null,"pay_provider_1": string | null,"pay_provider_2": string | null,"rapa_description_en": string,"rapa_description_fr": string,"rapa_enabled": boolean,"rapa_image_path": string | null,"rapa_max_qty": number,"rapa_name_en": string,"rapa_name_fr": string,"rapa_options": NonNullable<Json>,"rapa_price": number,"rsvp_deadline": string | null,"second_name": string,"show_donation": boolean,"show_dress": boolean,"show_gallery": boolean,"show_gifts": boolean,"show_intro": boolean,"show_letter": boolean,"show_programme": boolean,"show_rapa": boolean,"show_rsvp": boolean,"show_story": boolean,"show_table": boolean,"show_wishes": boolean,"theme": NonNullable<Json>,"updated_at": string,"wa_template_en": string,"wa_template_fr": string,"wishes_auto_publish": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "close_replies"?: boolean,"countdown_at"?: string,"dress_colours"?: NonNullable<Json>,"dress_en"?: string,"dress_fr"?: string,"dress_traditional_en"?: string,"dress_traditional_fr"?: string,"dress_yaounde_en"?: string,"dress_yaounde_fr"?: string,"first_name"?: string,"hero_mobile_path"?: string | null,"hero_path"?: string | null,"id"?: boolean,"intro_en"?: string,"intro_fr"?: string,"letter_en"?: string,"letter_fr"?: string,"music_enabled"?: boolean,"music_path"?: string | null,"music_title"?: string,"pay_holder"?: string,"pay_number_1"?: string | null,"pay_number_2"?: string | null,"pay_provider_1"?: string | null,"pay_provider_2"?: string | null,"rapa_description_en"?: string,"rapa_description_fr"?: string,"rapa_enabled"?: boolean,"rapa_image_path"?: string | null,"rapa_max_qty"?: number,"rapa_name_en"?: string,"rapa_name_fr"?: string,"rapa_options"?: NonNullable<Json>,"rapa_price"?: number,"rsvp_deadline"?: string | null,"second_name"?: string,"show_donation"?: boolean,"show_dress"?: boolean,"show_gallery"?: boolean,"show_gifts"?: boolean,"show_intro"?: boolean,"show_letter"?: boolean,"show_programme"?: boolean,"show_rapa"?: boolean,"show_rsvp"?: boolean,"show_story"?: boolean,"show_table"?: boolean,"show_wishes"?: boolean,"theme"?: NonNullable<Json>,"updated_at"?: string,"wa_template_en"?: string,"wa_template_fr"?: string,"wishes_auto_publish"?: boolean
                  }
                  Update: {
                    "close_replies"?: boolean,"countdown_at"?: string,"dress_colours"?: NonNullable<Json>,"dress_en"?: string,"dress_fr"?: string,"dress_traditional_en"?: string,"dress_traditional_fr"?: string,"dress_yaounde_en"?: string,"dress_yaounde_fr"?: string,"first_name"?: string,"hero_mobile_path"?: string | null,"hero_path"?: string | null,"id"?: boolean,"intro_en"?: string,"intro_fr"?: string,"letter_en"?: string,"letter_fr"?: string,"music_enabled"?: boolean,"music_path"?: string | null,"music_title"?: string,"pay_holder"?: string,"pay_number_1"?: string | null,"pay_number_2"?: string | null,"pay_provider_1"?: string | null,"pay_provider_2"?: string | null,"rapa_description_en"?: string,"rapa_description_fr"?: string,"rapa_enabled"?: boolean,"rapa_image_path"?: string | null,"rapa_max_qty"?: number,"rapa_name_en"?: string,"rapa_name_fr"?: string,"rapa_options"?: NonNullable<Json>,"rapa_price"?: number,"rsvp_deadline"?: string | null,"second_name"?: string,"show_donation"?: boolean,"show_dress"?: boolean,"show_gallery"?: boolean,"show_gifts"?: boolean,"show_intro"?: boolean,"show_letter"?: boolean,"show_programme"?: boolean,"show_rapa"?: boolean,"show_rsvp"?: boolean,"show_story"?: boolean,"show_table"?: boolean,"show_wishes"?: boolean,"theme"?: NonNullable<Json>,"updated_at"?: string,"wa_template_en"?: string,"wa_template_fr"?: string,"wishes_auto_publish"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"story_chapters": {
                  Row: {
                    "body_en": string,"body_fr": string,"created_at": string,"date_label_en": string,"date_label_fr": string,"id": string,"photo_path": string | null,"sort": number,"title_en": string,"title_fr": string,"visible": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "body_en"?: string,"body_fr": string,"created_at"?: string,"date_label_en"?: string,"date_label_fr"?: string,"id"?: string,"photo_path"?: string | null,"sort"?: number,"title_en"?: string,"title_fr": string,"visible"?: boolean
                  }
                  Update: {
                    "body_en"?: string,"body_fr"?: string,"created_at"?: string,"date_label_en"?: string,"date_label_fr"?: string,"id"?: string,"photo_path"?: string | null,"sort"?: number,"title_en"?: string,"title_fr"?: string,"visible"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"tables": {
                  Row: {
                    "capacity": number,"created_at": string,"held_note": string,"held_seats": number,"id": string,"name": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "capacity"?: number,"created_at"?: string,"held_note"?: string,"held_seats"?: number,"id"?: string,"name": string,"sort"?: number
                  }
                  Update: {
                    "capacity"?: number,"created_at"?: string,"held_note"?: string,"held_seats"?: number,"id"?: string,"name"?: string,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"wishes": {
                  Row: {
                    "author_name": string,"created_at": string,"guest_id": string,"id": string,"message": string,"source": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_name": string,"created_at"?: string,"guest_id": string,"id"?: string,"message": string,"source"?: string,"status"?: string
                  }
                  Update: {
                    "author_name"?: string,"created_at"?: string,"guest_id"?: string,"id"?: string,"message"?: string,"source"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "wishes_guest_id_fkey"
      columns: ["guest_id"]
isOneToOne: false
      referencedRelation: "guest_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wishes_guest_id_fkey"
      columns: ["guest_id"]
isOneToOne: false
      referencedRelation: "guests"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "guest_list": {
                  Row: {
                    "attend_traditional": boolean | null,"attend_yaounde": boolean | null,"attendees": number | null,"attending": boolean | null,"created_at": string,"deleted_at": string | null,"display_name": string | null,"first_opened_at": string | null,"id": string,"invite_sent_at": string | null,"kind": string,"lang": string,"last_opened_at": string | null,"legacy_places": number | null,"main_present": boolean | null,"max_attendees": number,"name": string,"open_count": number,"partner_invite_sent_at": string | null,"partner_name": string | null,"partner_phone": string | null,"partner_present": boolean | null,"phone": string | null,"responded_at": string | null,"rsvp_message": string | null,"rsvp_message_status": string | null,"scope": string,"seats": number | null,"table_id": string | null,"table_name": string | null,"token": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "guests_table_id_fkey"
      columns: ["table_id"]
isOneToOne: false
      referencedRelation: "tables"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "announce_donation":
{ Args: { "p_amount"?: number,"p_message"?: string,"p_method": string,"p_token": string }; Returns: Json
                           },
"assign_table":
{ Args: { "p_guest_id": string,"p_table_id": string }; Returns: undefined
                           },
"attach_rapa_proof":
{ Args: { "p_order_id": string,"p_path": string,"p_token": string }; Returns: undefined
                           },
"cancel_gift_reservation":
{ Args: { "p_gift_id": string,"p_token": string }; Returns: undefined
                           },
"create_rapa_order":
{ Args: { "p_name": string,"p_options"?: Json,"p_payment_number"?: string,"p_phone": string,"p_quantity": number,"p_token": string,"p_transaction_ref"?: string }; Returns: Json
                           },
"dashboard_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"delete_own_wish":
{ Args: { "p_token": string,"p_wish_id": string }; Returns: boolean
                           },
"get_invitation":
{ Args: { "p_preview"?: boolean,"p_token": string }; Returns: Json
                           },
"get_registry":
{ Args: { "p_token": string }; Returns: Json
                           },
"import_guests":
{ Args: { "p_apply"?: boolean,"p_remove_missing"?: boolean,"p_rows": Json }; Returns: Json
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"mark_invite_sent":
{ Args: { "p_guest_id": string,"p_partner"?: boolean }; Returns: undefined
                           },
"post_wish":
{ Args: { "p_author": string,"p_message": string,"p_token": string }; Returns: Json
                           },
"purge_guest":
{ Args: { "p_guest_id": string }; Returns: boolean
                           },
"regenerate_token":
{ Args: { "p_guest_id": string }; Returns: string
                           },
"reserve_gift":
{ Args: { "p_gift_id": string,"p_token": string }; Returns: undefined
                           },
"restore_guest":
{ Args: { "p_guest_id": string }; Returns: boolean
                           },
"seat_waiting":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"set_language":
{ Args: { "p_lang": string,"p_token": string }; Returns: undefined
                           },
"submit_rsvp":
{ Args: { "p_attendees"?: number,"p_attending": boolean,"p_main_present"?: boolean,"p_message"?: string,"p_partner_present"?: boolean,"p_token": string,"p_traditional"?: boolean,"p_yaounde"?: boolean }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
