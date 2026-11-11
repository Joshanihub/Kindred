export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

type Row<T> = T
type Insert<T> = Partial<T>
type Update<T> = Partial<T>

export type Database = {
  public: {
    Tables: {
      users: {
        Row: Row<import('./types').User>
        Insert: Insert<import('./types').User>
        Update: Update<import('./types').User>
        Relationships: []
      }
      causes: {
        Row: Row<import('./types').Cause>
        Insert: Insert<import('./types').Cause>
        Update: Update<import('./types').Cause>
        Relationships: []
      }
      campaigns: {
        Row: Row<import('./types').Campaign>
        Insert: Insert<import('./types').Campaign>
        Update: Update<import('./types').Campaign>
        Relationships: []
      }
      awareness_updates: {
        Row: Row<import('./types').AwarenessUpdate>
        Insert: Insert<import('./types').AwarenessUpdate>
        Update: Update<import('./types').AwarenessUpdate>
        Relationships: []
      }
      donations: {
        Row: Row<import('./types').Donation>
        Insert: Insert<import('./types').Donation>
        Update: Update<import('./types').Donation>
        Relationships: []
      }
      volunteer_events: {
        Row: Row<import('./types').VolunteerEvent>
        Insert: Insert<import('./types').VolunteerEvent>
        Update: Update<import('./types').VolunteerEvent>
        Relationships: []
      }
      volunteer_registrations: {
        Row: Row<import('./types').VolunteerRegistration>
        Insert: Insert<import('./types').VolunteerRegistration>
        Update: Update<import('./types').VolunteerRegistration>
        Relationships: []
      }
      community_groups: {
        Row: Row<import('./types').CommunityGroup>
        Insert: Insert<import('./types').CommunityGroup>
        Update: Update<import('./types').CommunityGroup>
        Relationships: []
      }
      community_memberships: {
        Row: Row<{
          id: string
          group_id: string
          user_id: string
          role: 'member' | 'moderator' | 'admin'
          joined_at: string
        }>
        Insert: Insert<Database['public']['Tables']['community_memberships']['Row']>
        Update: Update<Database['public']['Tables']['community_memberships']['Row']>
        Relationships: []
      }
      community_posts: {
        Row: Row<import('./types').CommunityPost>
        Insert: Insert<import('./types').CommunityPost>
        Update: Update<import('./types').CommunityPost>
        Relationships: []
      }
      community_replies: {
        Row: Row<import('./types').CommunityReply>
        Insert: Insert<import('./types').CommunityReply>
        Update: Update<import('./types').CommunityReply>
        Relationships: []
      }
      moderation_flags: {
        Row: Row<import('./types').ModerationFlag>
        Insert: Insert<import('./types').ModerationFlag>
        Update: Update<import('./types').ModerationFlag>
        Relationships: []
      }
      [_: string]: {
        Row: Record<string, unknown>
        Insert: Record<string, unknown>
        Update: Record<string, unknown>
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      increment_raised_amount: {
        Args: { campaign_id: string; amount: number }
        Returns: undefined
      }
      increment_event_volunteers: {
        Args: { event_id: string }
        Returns: undefined
      }
      increment_group_members: {
        Args: { group_id: string }
        Returns: undefined
      }
      [_: string]: {
        Args: Record<string, unknown>
        Returns: unknown
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
