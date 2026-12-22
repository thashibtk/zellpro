export interface ThemeSection {
  id: string;
  type: "hero_banner" | "product_grid" | "trust_badges" | string;
  enabled: boolean;
  props: Record<string, unknown>;
}

export interface ThemeConfig {
  template_name?: string;
  brand_color: string;
  accent_color: string;
  background_color: string;
  font_family: string;
  announcement_bar: {
    enabled: boolean;
    text: string;
  };
  seo?: {
    title?: string;
    description?: string;
  };
  social_links?: {
    instagram?: string;
    facebook?: string;
    youtube?: string;
    twitter?: string;
  };
  whatsapp_float?: string;
  show_discount_badge?: boolean;
  sections: ThemeSection[];
}

export interface Store {
  id: number;
  slug: string;
  name: string;
  tagline: string;
  custom_domain: string | null;
  logo_url: string | null;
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
  total_amount: string;
  total_weight_grams: number;
  items: OrderItem[];
  awb_number: string | null;
  courier_provider: string | null;
  courier_name: string | null;
  shipment_status: string | null;
  tracking_history: Array<{ timestamp: string; status: string; location: string }>;
  created_at: string;
}

export interface CourierConfigItem {
  provider: "shiprocket" | "delhivery" | "dtdc";
  has_credentials: boolean;
  settings: Record<string, string>;
  is_enabled: boolean;
  is_default: boolean;
  auto_book_on_confirm: boolean;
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
