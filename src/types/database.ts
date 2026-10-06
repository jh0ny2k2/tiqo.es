export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show'
export type UserRole = 'owner' | 'employee' | 'customer'
export type SubscriptionPlan = 'free' | 'pro' | 'business'
export type SubscriptionStatus = 'active' | 'inactive' | 'past_due' | 'cancelled'
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6

// ── Domain types ──────────────────────────────────────────────

export interface Business {
  id: string
  owner_id: string
  name: string
  slug: string
  description: string | null
  phone: string | null
  email: string | null
  address: string | null
  city: string | null
  country: string
  logo_url: string | null
  cover_url: string | null
  photos: string[]
  category: string
  timezone: string
  cancellation_policy_hours: number
  is_active: boolean
  brand_color: string | null
  deposit_amount: number
  stripe_account_id: string | null
  stripe_charges_enabled: boolean
  notify_new_booking: boolean
  notify_employee_new_booking: boolean
  ask_for_reviews: boolean
  loyalty_enabled: boolean
  loyalty_visits: number
  loyalty_reward: string
  weekly_report: boolean
  created_at: string
  updated_at: string
}

export interface BusinessMember {
  id: string
  business_id: string
  user_id: string
  role: UserRole
  created_at: string
}

export interface Employee {
  id: string
  business_id: string
  user_id: string | null
  name: string
  bio: string | null
  avatar_url: string | null
  phone: string | null
  email: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Service {
  id: string
  business_id: string
  name: string
  description: string | null
  price: number
  duration_minutes: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface EmployeeService {
  id: string
  employee_id: string
  service_id: string
  created_at: string
}

export interface BusinessHour {
  id: string
  business_id: string
  day_of_week: DayOfWeek
  open_time: string
  close_time: string
  is_closed: boolean
  created_at: string
}

export interface EmployeeHour {
  id: string
  employee_id: string
  day_of_week: DayOfWeek
  start_time: string
  end_time: string
  is_day_off: boolean
  break_start: string | null
  break_end: string | null
  created_at: string
}

export interface BlockedTime {
  id: string
  business_id: string
  employee_id: string | null
  start_time: string
  end_time: string
  reason: string | null
  created_at: string
}

export interface Customer {
  id: string
  business_id: string
  user_id: string | null
  name: string
  email: string | null
  phone: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export interface Appointment {
  id: string
  business_id: string
  employee_id: string
  service_id: string
  customer_id: string
  start_time: string
  end_time: string
  status: AppointmentStatus
  price: number
  notes: string | null
  deposit_amount: number
  deposit_status: 'none' | 'pending' | 'paid' | 'refunded'
  created_at: string
  updated_at: string
}

export interface AppointmentStatusHistory {
  id: string
  appointment_id: string
  status: AppointmentStatus
  changed_by: string | null
  note: string | null
  created_at: string
}

export interface Review {
  id: string
  business_id: string
  appointment_id: string
  customer_id: string
  rating: number
  comment: string | null
  is_public: boolean
  created_at: string
}

export interface Subscription {
  id: string
  business_id: string
  plan: SubscriptionPlan
  status: SubscriptionStatus
  current_period_start: string | null
  current_period_end: string | null
  stripe_customer_id: string | null
  stripe_subscription_id: string | null
  created_at: string
  updated_at: string
}

export interface NotificationLog {
  id: string
  business_id: string
  appointment_id: string | null
  recipient_email: string | null
  recipient_phone: string | null
  type: string
  channel: string
  status: string
  sent_at: string | null
  created_at: string
}

// ── Extended types (with joins) ──────────────────────────────

export interface AppointmentWithDetails extends Appointment {
  employee: Pick<Employee, 'id' | 'name' | 'avatar_url'>
  service: Pick<Service, 'id' | 'name' | 'duration_minutes'>
  customer: Pick<Customer, 'id' | 'name' | 'email' | 'phone'>
}

export interface EmployeeWithServices extends Employee {
  services: Service[]
  employee_services: EmployeeService[]
}

export interface BusinessWithHours extends Business {
  business_hours: BusinessHour[]
}

// ── Supabase Database type ────────────────────────────────────

export type Database = {
  public: {
    Tables: {
      businesses: {
        Row: Business
        Insert: Omit<Business, 'id' | 'created_at' | 'updated_at' | 'photos'> & { photos?: string[] }
        Update: Partial<Omit<Business, 'id' | 'created_at' | 'updated_at'>>
        Relationships: []
      }
      business_members: {
        Row: BusinessMember
        Insert: Omit<BusinessMember, 'id' | 'created_at'>
        Update: Partial<Omit<BusinessMember, 'id' | 'created_at'>>
        Relationships: []
      }
      employees: {
        Row: Employee
        Insert: Omit<Employee, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<Employee, 'id' | 'created_at' | 'updated_at'>>
        Relationships: []
      }
      services: {
        Row: Service
        Insert: Omit<Service, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<Service, 'id' | 'created_at' | 'updated_at'>>
        Relationships: []
      }
      employee_services: {
        Row: EmployeeService
        Insert: Omit<EmployeeService, 'id' | 'created_at'>
        Update: Partial<Omit<EmployeeService, 'id' | 'created_at'>>
        Relationships: []
      }
      business_hours: {
        Row: BusinessHour
        Insert: Omit<BusinessHour, 'id' | 'created_at'>
        Update: Partial<Omit<BusinessHour, 'id' | 'created_at'>>
        Relationships: []
      }
      employee_hours: {
        Row: EmployeeHour
        Insert: Omit<EmployeeHour, 'id' | 'created_at'>
        Update: Partial<Omit<EmployeeHour, 'id' | 'created_at'>>
        Relationships: []
      }
      blocked_times: {
        Row: BlockedTime
        Insert: Omit<BlockedTime, 'id' | 'created_at'>
        Update: Partial<Omit<BlockedTime, 'id' | 'created_at'>>
        Relationships: []
      }
      customers: {
        Row: Customer
        Insert: Omit<Customer, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<Customer, 'id' | 'created_at' | 'updated_at'>>
        Relationships: []
      }
      appointments: {
        Row: Appointment
        Insert: Omit<Appointment, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<Appointment, 'id' | 'created_at' | 'updated_at'>>
        Relationships: []
      }
      appointment_status_history: {
        Row: AppointmentStatusHistory
        Insert: Omit<AppointmentStatusHistory, 'id' | 'created_at'>
        Update: Partial<Omit<AppointmentStatusHistory, 'id' | 'created_at'>>
        Relationships: []
      }
      reviews: {
        Row: Review
        Insert: Omit<Review, 'id' | 'created_at'>
        Update: Partial<Omit<Review, 'id' | 'created_at'>>
        Relationships: []
      }
      subscriptions: {
        Row: Subscription
        Insert: Omit<Subscription, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<Subscription, 'id' | 'created_at' | 'updated_at'>>
        Relationships: []
      }
      notifications_log: {
        Row: NotificationLog
        Insert: Omit<NotificationLog, 'id' | 'created_at'>
        Update: Partial<Omit<NotificationLog, 'id' | 'created_at'>>
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_appointment_safely: {
        Args: {
          p_business_id: string
          p_employee_id: string
          p_service_id: string
          p_customer_id: string
          p_start_time: string
          p_end_time: string
          p_price: number
          p_notes?: string
        }
        Returns: Appointment
      }
      get_available_slots: {
        Args: {
          p_employee_id: string
          p_service_id: string
          p_date: string
        }
        Returns: { slot_time: string }[]
      }
      is_business_member: {
        Args: { bid: string; min_role?: string }
        Returns: boolean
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
