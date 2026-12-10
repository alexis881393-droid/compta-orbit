export type Level = 0 | 1 | 2 | 3;

export type Grade = {
  id: string;
  name: string;
  level: number;
  commission_pct: number;
  base_salary: number;
  is_admin?: boolean;
  permissions?: string[];
  sort: number;
};

export type Profile = {
  id: string;
  username: string;
  full_name: string;
  phone: string | null;
  grade_id: string | null;
  active: boolean;
  hired_at: string;
  social_score: number;
  created_at: string;
  grade?: Grade | null;
};

export type Me = {
  id: string;
  username: string;
  full_name: string;
  grade: Grade | null;
  /** 1 si le compte est actif et a un grade, sinon 0. */
  level: number;
  isAdmin: boolean;
  /** Droits du grade (voir lib/permissions.ts). Un admin a tous les droits. */
  perms: string[];
};

export type Pricing = "unit" | "minute" | "devis";

export type Category =
  | "cocktail"
  | "sans_alcool"
  | "champagne"
  | "a_partager"
  | "dessert"
  | "collab"
  | "vip"
  | "salle"
  | "privatisation";

export type Product = {
  id: string;
  name: string;
  category: Category;
  description: string | null;
  price: number;
  pricing: Pricing;
  min_qty: number;
  is_bar: boolean;
  badges: string[];
  image_url: string | null;
  active: boolean;
  sort: number;
};

export type TierKey = "silver" | "gold" | "black";

export type MemberTier = {
  tier: TierKey;
  label: string;
  price: number;
  min_score: number;
  bar_discount_pct: number;
  places: number | null;
  access: string;
  perks: string[];
  /** Réservations comprises chaque mois : qty en unités, ou en minutes pour une salle à la minute. */
  included?: TierIncluded[];
  sort: number;
};

export type TierIncluded = { product_id: string; qty: number };

export type MemberCard = {
  id: string;
  number: string;
  holder_name: string;
  phone: string | null;
  tier: TierKey;
  social_score: number;
  status: "active" | "suspendue";
  started_at: string;
  expires_at: string;
  employee_id: string | null;
  note: string | null;
  client_id?: string | null;
  created_at: string;
};

export type Partner = {
  id: string;
  name: string;
  kind: string;
  contact_name: string | null;
  phone: string | null;
  discount_pct: number;
  commission_pct: number;
  /** client : le partenaire profite de L'Orbit (remise globale). orbit : L'Orbit profite du partenaire. */
  side: PartnerSide;
  /** Avantage obtenu par L'Orbit chez ce partenaire (%), côté « orbit ». */
  orbit_pct: number;
  notes: string | null;
  active: boolean;
  created_at: string;
};

export type PartnerSide = "client" | "orbit";

export type ResaStatus = "en_attente" | "confirmee" | "facturee" | "arrivee" | "terminee" | "annulee";

export type Reservation = {
  id: string;
  product_id: string | null;
  space: string;
  customer_name: string;
  phone: string | null;
  starts_at: string;
  duration_min: number;
  guests: number;
  price: number;
  status: ResaStatus;
  employee_id: string | null;
  sale_id: string | null;
  note: string | null;
  client_id?: string | null;
  card_id?: string | null;
  included_qty?: number;
  source?: "equipe" | "tablette";
  created_at: string;
};

export type Client = { id: string; full_name: string; phone: string; created_at: string };

export type CardRequestStatus = "demande" | "acceptee" | "refusee" | "activee";

export type CardRequest = {
  id: string;
  client_id: string;
  tier: TierKey;
  social_score: number;
  status: CardRequestStatus;
  card_id: string | null;
  created_at: string;
  client?: { full_name: string; phone: string } | null;
};

export type EventKind = "club" | "rooftop" | "autre";

export type Payment = "especes" | "banque";
export type SaleSource = "caisse" | "reservation" | "carte";

export type SaleItem = {
  id: string;
  sale_id: string;
  product_id: string | null;
  name: string;
  category: string | null;
  pricing: string;
  unit_price: number;
  qty: number;
  discount_pct: number;
  line_total: number;
};

export type Sale = {
  id: string;
  number: number;
  employee_id: string | null;
  source: SaleSource;
  payment_method: Payment;
  member_id: string | null;
  partner_id: string | null;
  reservation_id: string | null;
  customer_name: string | null;
  note: string | null;
  subtotal: number;
  discount: number;
  total: number;
  voided: boolean;
  void_reason: string | null;
  created_at: string;
  sale_items?: SaleItem[];
};

export type ChargeCategory =
  | "stock_bar"
  | "stock_cuisine"
  | "loyer"
  | "energie"
  | "entretien"
  | "securite"
  | "marketing"
  | "partenaire"
  | "autre";

export type Charge = {
  id: string;
  label: string;
  category: ChargeCategory;
  amount: number;
  spent_at: string;
  supplier: string | null;
  partner_id: string | null;
  payment_method: Payment;
  employee_id: string | null;
  note: string | null;
  created_at: string;
};

export type SalaryPayment = {
  id: string;
  employee_id: string;
  period_start: string;
  period_end: string;
  sales_total: number;
  commission: number;
  base: number;
  bonus: number;
  amount: number;
  paid_at: string;
  paid_by: string | null;
  note: string | null;
  closing_id?: string | null;
};
