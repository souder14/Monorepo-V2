export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'no_show';

export interface Booking {
  id: string;
  tenant_id: string;
  client_id: string;
  staff_id: string | null;
  service_id: string;
  start_time: string;
  end_time: string;
  status: BookingStatus;
  price: number;
  deposit_paid: boolean;
  deposit_amount: number;
  notes: string | null;
  internal_notes: string | null;
  created_at: string;
  updated_at: string;
  source: string;
  channel_specific_id: string | null;
  upsells: any[];
  calendar_event_id: string | null;
}

export interface Service {
  id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  price: number;
  category: string;
  color: string;
  is_active: boolean;
  requires_deposit: boolean;
  deposit_amount: number;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: string;
  tenant_id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  phone_encrypted: string | null;
  role: 'admin' | 'staff' | 'client';
  auth_user_id: string | null;
  created_at: string;
  updated_at: string;
  is_active: boolean;
  profile_image_url: string | null;
  notification_preferences: any;
}

export interface Staff {
  id: string;
  tenant_id: string;
  user_id: string | null;
  name: string;
  email: string;
  phone: string | null;
  specialties: string[];
  commission_rate: number;
  working_hours: any;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Tenant {
  id: string;
  slug: string;
  business_name: string;
  subdomain: string;
  created_at: string;
  updated_at: string;
  plan_id: string | null;
  is_active: boolean;
  settings: any;
  ai_config: any;
  ai_credits: number;
}
