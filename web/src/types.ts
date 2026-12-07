export type Role = 'admin' | 'member';
export type PropertyStatus = 'rented' | 'vacant' | 'maintenance';
export type LeaseStatus = 'active' | 'ended' | 'pending';
export type RenewalType = 'automatic' | 'addendum_required' | 'notice_30d' | 'notice_60d' | 'other';
export type DocumentCategory = 'lease' | 'addendum' | 'deed' | 'inspection' | 'tax' | 'correspondence' | 'other';
export type ThreadType = 'internal' | 'tenant_log' | 'agency_log';
export type ThreadStatus = 'open' | 'resolved';
export type Direction = 'internal' | 'outbound' | 'inbound';
export type Channel = 'platform' | 'whatsapp' | 'email' | 'phone' | 'in_person';

export interface User {
  id: number;
  email: string;
  name: string | null;
  role: Role;
  created_at: string;
}

export interface Agency {
  id: number;
  name: string;
  tax_id: string | null;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  default_fee_percent: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  active_leases_count: number;
  leases_count: number;
}

export interface Tenant {
  id: number;
  full_name: string;
  document_id: string | null;
  email: string | null;
  phone: string | null;
  emergency_contact: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  active_leases_count: number;
  leases_count: number;
  documents_count: number;
}

export interface Property {
  id: number;
  nickname: string;
  address: string;
  registration_number: string | null;
  estimated_value_cents: number | null;
  valuation_date: string | null;
  status: PropertyStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
  active_lease_id: number | null;
  active_rent_cents: number | null;
  active_lease_end_date: string | null;
  active_tenant_id: number | null;
  tenant_name: string | null;
  active_agency_id: number | null;
  agency_name: string | null;
  documents_count: number;
  open_threads_count: number;
}

export interface Lease {
  id: number;
  property_id: number;
  agency_id: number | null;
  tenant_id: number;
  rent_amount_cents: number;
  adjustment_index: string;
  start_date: string;
  end_date: string | null;
  renewal_type: RenewalType;
  renewal_terms: string | null;
  status: LeaseStatus;
  created_at: string;
  updated_at: string;
  property_nickname: string;
  property_address: string;
  tenant_name: string;
  agency_name: string | null;
  agency_fee_percent: number | null;
  days_until_end: number | null;
}

export interface DocumentRecord {
  id: number;
  property_id: number;
  lease_id: number | null;
  tenant_id: number | null;
  category: DocumentCategory;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  r2_key: string;
  uploaded_by: number | null;
  created_at: string;
  property_nickname: string;
  tenant_name: string | null;
  uploaded_by_name: string | null;
  uploaded_by_email: string | null;
}

export interface Thread {
  id: number;
  title: string;
  type: ThreadType;
  property_id: number | null;
  lease_id: number | null;
  tenant_id: number | null;
  agency_id: number | null;
  status: ThreadStatus;
  created_by: number | null;
  created_at: string;
  updated_at: string;
  property_nickname: string | null;
  tenant_name: string | null;
  agency_name: string | null;
  created_by_name: string | null;
  message_count: number;
  last_message_body: string | null;
  last_message_at: string | null;
}

export interface Message {
  id: number;
  thread_id: number;
  author_user_id: number | null;
  direction: Direction;
  channel: Channel;
  external_contact_name: string | null;
  body: string;
  attachment_document_id: number | null;
  occurred_at: string;
  created_at: string;
  author_name: string | null;
  author_email: string | null;
  attachment_file_name: string | null;
  attachment_mime_type: string | null;
  attachment_size_bytes: number | null;
}

export interface DashboardData {
  total_properties: number;
  rented_count: number;
  vacant_count: number;
  maintenance_count: number;
  total_estimated_value_cents: number;
  active_leases_count: number;
  total_monthly_rent_cents: number;
  expiring_within_60_days: number;
  overdue_leases: number;
  upcoming_renewals: Lease[];
  recent_threads: Thread[];
}
