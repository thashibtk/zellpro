export interface ThemeSection {
  id: string;
  type: "hero_banner" | "product_grid" | "trust_badges" | string;
  enabled: boolean;
  props: Record<string, unknown>;
}

export interface AnnouncementMessage {
  id: string;
  text: string;
  link?: string;
}

/** An extra page on the storefront (About, policies, custom). Body is simple text: "## Heading", "- item", blank line = new paragraph. */
export interface StorePage {
  slug: string;
  title: string;
  body: string;
  enabled: boolean;
  show_in_footer: boolean;
  kind?: "about" | "contact" | "shipping" | "returns" | "privacy" | "terms" | "custom";
  updated_at?: string;
}

/** A menu link. href is a store path ("/", "/products", "/categories/x", "/pages/x", "/track") or a full https:// URL. */
export interface NavLink {
  id: string;
  label: string;
  href: string;
}

export interface ThemeConfig {
  template_name?: string;
  brand_color: string;
  accent_color: string;
  background_color: string;
  font_family: string;
  /** Font for headings (defaults to font_family). */
  heading_font?: string;
  theme_preset?: string;
  /** Extra colours used by section colour schemes. */
  palette?: { dark?: string; cream?: string; text?: string };
  footer?: { scheme?: "default" | "light" | "cream" | "dark" | "brand" };
  header?: { layout?: "logo_left" | "logo_center"; sticky?: boolean; uppercase_menu?: boolean };
  product_card?: {
    image_ratio?: "square" | "portrait" | "landscape";
    style?: "card" | "minimal";
    text_align?: "left" | "center";
    show_quick_add?: boolean;
  };
  page_width?: "narrow" | "normal" | "wide";
  /** Button / card corner style on the storefront. */
  corner_style?: "rounded" | "pill" | "square";
  logo_size?: "small" | "medium" | "large";
  announcement_bar: {
    enabled: boolean;
    /** Legacy single message (still shown if messages is empty). */
    text: string;
    messages?: AnnouncementMessage[];
    bg_color?: string;
    text_color?: string;
    rotate_seconds?: number;
  };
  seo?: {
    title?: string;
    description?: string;
    /** Served at /llms.txt for AI assistants. Empty = 404. */
    llms_description?: string;
  };
  social_links?: {
    facebook?: string;
    instagram?: string;
    whatsapp?: string;
    twitter?: string;
    linkedin?: string;
    youtube?: string;
  };
  whatsapp_float?: string;
  show_discount_badge?: boolean;
  /** Show "Only N left" when 5 or fewer are in stock. */
  show_stock_details?: boolean;
  show_footer_address?: boolean;
  show_related_products?: boolean;
  pages?: StorePage[];
  navigation?: { header: NavLink[]; footer: NavLink[] };
  sections: ThemeSection[];
}

export interface Store {
  id: number;
  slug: string;
  name: string;
  tagline: string;
  custom_domain: string | null;
  logo_url: string | null;
  favicon_url?: string | null;
  support_phone: string;
  support_email: string;
  pickup_address: string;
  pickup_city: string;
  pickup_state: string;
  pickup_pincode: string;
  gstin: string;
  cod_enabled: boolean;
  cod_fee: string;
  flat_shipping_fee: string;
  theme_config: ThemeConfig;
  /** False when the store has been switched off (storefront returns 404). */
  is_active?: boolean;
  /** Only on the public storefront payload. */
  payment_methods?: StorefrontPaymentMethod[];
}

export interface ProductImage {
  id: number;
  url: string;
  alt_text: string;
  sort_order: number;
}

export interface ProductVariant {
  id: number;
  title: string;
  sku: string;
  price: string;
  stock_qty: number;
}

export interface PublicCategory {
  id: number;
  name: string;
  slug: string;
  subtitle?: string;
  image_url?: string | null;
  products_count?: number;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  subtitle?: string;
  image_url?: string | null;
  products_count?: number;
  products?: Product[];
}

export interface Product {
  id: number;
  category: number | null;
  category_name: string | null;
  title: string;
  slug: string;
  description: string;
  base_price: string;
  compare_at_price: string | null;
  sku: string;
  stock_qty: number;
  weight_grams: number;
  hsn_code: string;
  gst_rate: string;
  features?: string[];
  specifications?: Record<string, string>;
  is_active: boolean;
  variants: ProductVariant[];
  images: ProductImage[];
  orders_count?: number;
  views_count?: number;
}

export interface ActivityNotification {
  id: string;
  type: "order" | "shipping" | "view";
  title: string;
  highlight: string;
  subtitle: string;
  timestamp: string;
  image_url: string | null;
  href: string;
}

export interface OrderItem {
  id: number;
  title: string;
  variant_title: string;
  sku: string;
  hsn_code: string;
  gst_rate: string;
  unit_price: string;
  quantity: number;
  line_total: string;
  image_url?: string | null;
}

export interface Order {
  id: number;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  shipping_address: string;
  shipping_city: string;
  shipping_state: string;
  shipping_pincode: string;
  payment_method: "COD" | "PREPAID";
  payment_status: string;
  cod_verified: boolean;
  status: string;
  subtotal: string;
  tax_amount: string;
  shipping_fee: string;
  cod_fee: string;
  /** Extra charge for the chosen online/UPI method (included in total_amount). */
  payment_fee?: string;
  total_amount: string;
  /** "", "razorpay", "cashfree" or "upi_manual" */
  payment_gateway?: string;
  amount_refunded?: string;
  refundable_amount?: string;
  payments?: OrderPayment[];
  refunds?: OrderRefund[];
  total_weight_grams: number;
  items: OrderItem[];
  awb_number: string | null;
  courier_provider: string | null;
  courier_name: string | null;
  shipment_status: string | null;
  tracking_history: Array<{ timestamp: string; status: string; location: string }>;
  created_at: string;
}

export interface OrderPayment {
  id: number;
  provider: string;
  amount: string;
  status: "created" | "submitted" | "paid" | "failed";
  test_mode: boolean;
  gateway_order_id: string;
  gateway_payment_id: string;
  utr: string;
  error: string;
  created_at: string;
}

export interface OrderRefund {
  id: number;
  provider: string;
  amount: string;
  status: "pending" | "processed" | "failed";
  reason: string;
  gateway_refund_id: string;
  error: string;
  created_by: string;
  created_at: string;
}

/** Payment option offered on the storefront (never contains secrets). */
export interface StorefrontPaymentMethod {
  code: "cod" | "razorpay" | "cashfree" | "upi_manual";
  label: string;
  description: string;
  extra_charge: string;
  min_order_value?: string | null;
  max_order_value?: string | null;
  environment?: "sandbox" | "production";
}

/** What the checkout API returns to collect an online/UPI payment. */
export interface CheckoutPaymentPayload {
  provider: "razorpay" | "cashfree" | "upi_manual";
  error?: string;
  test_mode?: boolean;
  store_name?: string;
  order_number?: string;
  amount?: string;
  customer?: { name: string; phone: string; email: string };
  // Razorpay
  key_id?: string;
  gateway_order_id?: string;
  amount_paise?: number;
  currency?: string;
  // Cashfree
  payment_session_id?: string;
  environment?: "sandbox" | "production";
  // UPI & Notify
  upi_id?: string;
  payee_name?: string;
  upi_link?: string;
  qr_svg?: string;
}

export interface PaymentMethodsSettings {
  cod: { provider: "cod"; is_enabled: boolean; extra_charge: string; min_order_value: string; max_order_value: string };
  razorpay: OnlineGatewaySettings & { key_id: string; has_webhook_secret: boolean };
  cashfree: OnlineGatewaySettings & { app_id_hint: string; environment: "sandbox" | "production" };
  upi_manual: { provider: "upi_manual"; is_enabled: boolean; extra_charge: string; upi_id: string; payee_name: string };
}

export interface OnlineGatewaySettings {
  provider: "razorpay" | "cashfree";
  is_enabled: boolean;
  extra_charge: string;
  has_credentials: boolean;
  mode: "test" | "live" | null;
  webhook_url: string;
}

export interface CourierConfigItem {
  provider: "shiprocket" | "delhivery" | "dtdc";
  has_credentials: boolean;
  /** "live" = real bookings with the courier, "test" = fake AWBs (credentials missing). */
  mode?: "live" | "test";
  settings: Record<string, string>;
  is_enabled: boolean;
  is_default: boolean;
  auto_book_on_confirm: boolean;
}

export interface CourierBookingResult {
  order_id: number | string;
  order_number?: string;
  status: "booked" | "already_booked" | "failed" | "order_not_found";
  provider?: string;
  awb?: string;
  error?: string;
  test_mode?: boolean;
}

export interface CourierBookingResponse {
  booked_count: number;
  already_booked_count: number;
  failed_count: number;
  test_mode: boolean;
  results: CourierBookingResult[];
}

export interface SaaSPlan {
  id: number;
  slug: string;
  name: string;
  monthly_price_inr: string;
  max_products: number;
  custom_domain_enabled: boolean;
  dtdc_enabled: boolean;
  whatsapp_enabled: boolean;
}

export interface MerchantSubscription {
  id: number;
  plan: SaaSPlan;
  status: string;
  is_currently_active: boolean;
  cashfree_subscription_id: string;
  cashfree_auth_link: string;
  trial_ends_at: string | null;
  current_period_end: string | null;
}


export interface StoreMediaItem {
  id: number;
  url: string;
  width: number;
  height: number;
  alt_text: string;
  created_at: string;
}

export interface StoreVideoItem {
  id: number;
  url: string;
  name: string;
  size_bytes: number;
  created_at: string;
}

export interface DnsRecord {
  type: "CNAME" | "A";
  /** What most domain providers call Host or Name ("@" = the root domain). */
  name: string;
  value: string;
  /** The full address this record makes work. */
  for: string;
}

export interface DomainInfo {
  address: string;
  domain: string;
  domain_error: string;
  status: "" | "pending" | "connected";
  checked_at: string | null;
  verified_at: string | null;
  is_apex: boolean;
  apex_supported: boolean;
  records: DnsRecord[];
  plan_allows: boolean;
  plan_name: string;
  check: { connected: boolean; reason: string; message: string } | null;
}
