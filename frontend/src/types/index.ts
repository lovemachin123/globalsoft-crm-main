export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface Customer {
  id: number;
  name: string;
  grade: "VIP" | "일반" | "잠재";
  industry: string;
  business_number: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  owner_id: number;
  owner_name?: string;
  notes: string;
  churn_score?: number;
  lead_score?: number;
  created_at: string;
  updated_at: string;
}

export interface Contact {
  id: number;
  customer_id: number;
  name: string;
  title: string;
  department: string;
  email: string;
  phone: string;
  mobile: string;
  is_primary: boolean;
  is_departed: boolean;
  departed_at?: string;
  notes: string;
  created_at: string;
}

export interface License {
  id: number;
  customer_id: number;
  customer_name?: string;
  product_id: number;
  product_name?: string;
  vendor_name?: string;
  license_key: string;
  license_type: "영구" | "구독" | "임시";
  seats: number;
  start_date: string;
  end_date: string;
  status: "활성" | "만료" | "해지";
  purchase_price: number;
  annual_fee: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface Opportunity {
  id: number;
  customer_id: number;
  customer_name?: string;
  title: string;
  stage: "lead" | "contact" | "proposal" | "negotiation" | "won" | "renewal";
  amount: number;
  probability: number;
  expected_close_date: string;
  owner_id: number;
  owner_name?: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface Ticket {
  id: number;
  customer_id: number;
  customer_name?: string;
  title: string;
  description: string;
  priority: "긴급" | "높음" | "보통" | "낮음";
  status: "대기" | "진행중" | "해결" | "종료";
  category: string;
  assignee_id: number;
  assignee_name?: string;
  sla_deadline: string;
  resolved_at?: string;
  csat_score?: number;
  created_at: string;
  updated_at: string;
}

export interface TicketComment {
  id: number;
  ticket_id: number;
  author_id: number;
  author_name?: string;
  content: string;
  is_internal: boolean;
  created_at: string;
}

export interface Vendor {
  id: number;
  name: string;
  partner_grade: "플래티넘" | "골드" | "실버" | "일반";
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  website: string;
  address: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: number;
  vendor_id: number;
  vendor_name?: string;
  name: string;
  category: string;
  description: string;
  base_price: number;
  license_type: string;
  created_at: string;
}

export interface User {
  id: number;
  email: string;
  name: string;
  role: "admin" | "manager" | "user" | "sales" | "support";
  is_active: boolean;
  custom_role?: string;
  allowed_menus?: string;
  created_at: string;
}

export interface DashboardStats {
  total_revenue: number;
  active_licenses: number;
  open_tickets: number;
  pipeline_value: number;
  renewal_rate: number;
  total_customers: number;
  total_seats: number;
  total_subscriptions: number;
  renewal_opportunities: number;
}

export interface Activity {
  id: number;
  type: string;
  description: string;
  user_name: string;
  created_at: string;
  entity_type: string;
  entity_id: number;
}

export interface AIResult {
  content: string;
  model?: string;
  metadata?: Record<string, any>;
}

// Market Intelligence Types
export interface PwsAccountData {
  id: number;
  csn: string;
  name: string;
  customer_id?: number;
  industry_group?: string;
  segment?: string;
  active_seats: number;
  seats_purchased: number;
  seats_in_use: number;
  assigned_rate?: number;
  basis_date?: string;
  renewal_counter?: number;
  risk_category: number;
  owner?: string;
  city?: string;
  county?: string;
}

export interface MarketSignal {
  id: number;
  signal_type: string;
  severity: string;
  title: string;
  description?: string;
  company_name?: string;
  customer_id?: number;
  related_keywords: string[];
  is_read: boolean;
  is_actioned: boolean;
  created_at: string;
}

export interface MarketOverview {
  total_postings: number;
  autodesk_postings: number;
  competitor_postings: number;
  new_prospects: number;
  signals_unread: number;
  trends: { date: string; keyword: string; count: number }[];
  competitor_ratio: { name: string; count: number; percentage: number }[];
  top_hiring_companies: { company: string; count: number }[];
  region_distribution: Record<string, number>;
}

export interface PwsStats {
  total_accounts: number;
  total_seats: number;
  total_opportunities: number;
  by_risk: Record<number, number>;
  by_industry: Record<string, number>;
  by_owner: Record<string, number>;
}

export interface ProspectPosting {
  title: string;
  url: string;
  keyword: string;
  location: string;
  career: string;
}

export interface Prospect {
  signal_id?: number;
  company_name: string;
  source: string;
  postings_count: number;
  keywords: string[];
  locations: string[];
  signal_type: string;
  confidence_score: number;
  postings: ProspectPosting[];
  employee_count?: number;
  jobplanet_rating?: number;
  jobplanet_url?: string;
  industry_hint?: string;
}

export interface DashboardMarketWidget {
  today_new_postings: number;
  autodesk_demand_trend: string;
  competitor_alert_count: number;
  top_signal?: MarketSignal;
  weekly_trend: { date: string; count: number }[];
}
