// Types strictly aligned with marketplace-openapi.yaml (v1.0.0)

export interface ErrorDetail {
  field?: string
  issue?: string
}

export interface ErrorResponse {
  code: string
  message: string
  details?: ErrorDetail[]
}

export interface PaginationMeta {
  page: number
  limit: number
  total_items: number
  total_pages: number
}

export interface PaginatedResponse<T> {
  data: T[]
  meta: PaginationMeta
}

// ==========================================
// AUTH & USER
// ==========================================
export interface SendPhoneCodeRequest {
  country_code: string
  phone_number: string
}

export interface SendPhoneCodeResponse {
  message?: string
  expires_in_seconds?: number
}

export interface VerifyPhoneCodeRequest {
  country_code: string
  phone_number: string
  code: string
}

export interface SendEmailCodeRequest {
  email: string
}

export interface VerifyEmailCodeRequest {
  email: string
  code: string
}

export interface LoginRequest {
  email?: string
  country_code?: string
  phone_number?: string
  password: string
}

export interface ForgotPasswordRequest {
  email?: string
  country_code?: string
  phone_number?: string
}

export interface VerifyPasswordResetRequest {
  email?: string
  country_code?: string
  phone_number?: string
  code: string
}

export interface VerifyPasswordResetResponse {
  reset_token: string
  expires_in: number
}

export interface ResetPasswordRequest {
  reset_token?: string
  email?: string
  country_code?: string
  phone_number?: string
  code?: string
  new_password: string
}

export type OAuthProvider = 'google' | 'github'

export interface OAuthUrlResponse {
  provider: 'GOOGLE' | 'GITHUB'
  authorization_url: string
  state: string
  expires_in: number
}

export interface OAuthCallbackRequest {
  code?: string
  state?: string
  redirect_uri?: string
  id_token?: string
}

export interface RegisterUserRequest {
  onboarding_token: string
  first_name: string
  last_name: string
  password: string
  email?: string | null
  birthday?: string | null
}

export interface UserPhone {
  country_code?: string
  number?: string
  validated?: boolean
}

export interface SellerInfo {
  seller_id?: number
  rfc?: string
}

export interface UserProfile {
  public_id: string
  first_name: string
  last_name: string
  birthday?: string | null
  email?: string | null
  email_validated?: boolean
  phone?: UserPhone | null
  is_seller: boolean
  seller_info?: SellerInfo | null
  created_at: string
}

export interface UpdateUserProfileRequest {
  first_name?: string
  last_name?: string
  birthday?: string
}

export interface AuthResponse {
  is_new_user?: boolean
  provider?: 'GOOGLE' | 'GITHUB' | null
  onboarding_token?: string | null
  access_token?: string | null
  expires_in?: number
  user?: UserProfile
}

// ==========================================
// ADDRESSES & PAYMENT METHODS
// ==========================================
export interface Coordinates {
  lat?: number
  lng?: number
}

export interface AddressInput {
  country_code: string
  postal_code: string
  state: string
  city: string
  street: string
  ext_num: string
  int_num?: string | null
  comments?: string | null
  coordinates?: Coordinates | null
}

export interface AddressResponse extends AddressInput {
  id: number
}

export type PaymentProvider = 'STRIPE' | 'PAYPAL' | 'MERCADOPAGO'
export type PaymentType = 'CREDIT_CARD' | 'DEBIT_CARD' | 'TRANSFER'
export type CardBrand = 'VISA' | 'MASTERCARD' | 'AMEX'

export interface PaymentMethodInput {
  provider: PaymentProvider
  payment_type: PaymentType
  provider_token: string
  card_brand?: CardBrand | null
  card_last_four?: string | null
  exp_month?: number | null
  exp_year?: number | null
  billing_address_id: number
  is_default?: boolean
}

export interface PaymentMethodResponse extends PaymentMethodInput {
  id: number
  created_at: string
}

// ==========================================
// CATALOG & PRODUCTS
// ==========================================
export interface CategoryNode {
  category_id: string
  name: string
  slug: string
  parent_category_id?: string | null
  description?: string
  is_active: boolean
  children?: CategoryNode[]
}

export interface TagItem {
  tag_id: string
  name: string
  slug: string
  usage_count: number
}

export type DiscountType = 'PERCENTAGE' | 'FIXED_AMOUNT'
export type ProductStatus = 'ACTIVE' | 'INACTIVE' | 'OUT_OF_STOCK'

export interface DiscountBadge {
  title: string
  discount_type: DiscountType
  discount_value: number
  final_price: number
  ends_at: string
}

export interface ProductSummary {
  public_id: string
  name: string
  category_id: string
  seller_id?: number
  base_price: number
  final_price: number
  active_discount?: DiscountBadge | null
  stock_available: number
  status: ProductStatus
  images: string[]
  tags?: string[]
}

export interface ProductDetail extends ProductSummary {
  attributes: Record<string, unknown>
  created_at: string
}

export interface ProductQueryParams {
  page?: number
  limit?: number
  q?: string
  category_id?: string
  tag?: string
  min_price?: number
  max_price?: number
}

// ==========================================
// CART & CHECKOUT
// ==========================================
export interface AddCartItemRequest {
  product_public_id: string
  quantity: number
  selected_attributes?: Record<string, string> | null
}

export interface CartItemResponse {
  item_id: string
  product_public_id: string
  product_name: string
  image?: string | null
  seller_id?: number
  quantity: number
  unit_price: number
  final_unit_price: number
  subtotal: number
  selected_attributes?: Record<string, string> | null
}

export interface CartResponse {
  cart_public_id: string
  items: CartItemResponse[]
  subtotal: number
  discount_total: number
  estimated_total: number
  updated_at?: string | null
}

export interface ShippingMethodOption {
  shipping_method_id: number
  name: string
  carrier: string
  estimated_days: number
  cost: number
}

export interface SellerShippingQuote {
  seller_id: number
  methods: ShippingMethodOption[]
}

export interface SellerShippingSelection {
  seller_id: number
  shipping_method_id: number
}

export interface CheckoutRequest {
  payment_method_id: number
  shipping_address_id: number
  seller_shipping_selections: SellerShippingSelection[]
}

// ==========================================
// ORDERS & SHIPMENTS
// ==========================================
export type ShipmentStatus =
  | 'PREPARING'
  | 'SHIPPED'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'CANCELLED'

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'PARTIALLY_SHIPPED'
  | 'COMPLETED'
  | 'CANCELLED'

export interface ShipmentResponse {
  id: number
  seller_id: number
  tracking_number?: string | null
  carrier?: string
  status: ShipmentStatus
  shipping_cost: number
  shipped_at?: string | null
  estimated_delivered_at?: string | null
  delivered_at?: string | null
}

export interface OrderItemResponse {
  order_item_id?: number
  product_public_id?: string
  product_name?: string
  quantity?: number
  unit_price?: number
  final_price?: number
  selected_attributes?: Record<string, string> | null
}

export interface OrderResponse {
  order_id: number
  status: OrderStatus
  subtotal: number
  discount_total: number
  shipping_total: number
  total: number
  created_at: string
  items: OrderItemResponse[]
  shipments: ShipmentResponse[]
}

// ==========================================
// SELLER CENTER
// ==========================================
export interface SellerOnboardingRequest {
  rfc: string
}

export interface SellerOnboardingResponse {
  seller_id: number
  rfc: string
}

export interface WarehouseResponse {
  id: number
  name: string
  address_id: number
}

export interface CreateWarehouseRequest {
  name: string
  address_id: number
}

export interface CreateSellerProductRequest {
  name: string
  category_id: string
  price: number
  initial_stock: number
  warehouse_id: number
  tags?: string[]
  images: string[]
  attributes: Record<string, unknown>
}

export interface UpdateProductPriceRequest {
  price: number
}

export interface CreateDiscountRequest {
  title: string
  discount_type: DiscountType
  discount_value: number
  start_date: string
  end_date: string
}

export interface UpdateShipmentRequest {
  tracking_number?: string
  status?: ShipmentStatus
}

export type AllowedImageContentType = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif'

export interface ProductUploadUrlResponse {
  upload_url: string
  public_url: string
  object_key: string
  content_type: string
  expires_in_seconds: number
}

export interface SellerMetricsResponse {
  seller_id: number
  total_products: number
  total_orders: number
  total_units_sold: number
  total_revenue: number
  shipments: {
    preparing: number
    shipped: number
    delivered: number
  }
  updated_at?: string | null
}

// ==========================================
// CHAT (BUYER <-> SELLER)
// ==========================================
export interface ChatConversationCreateRequest {
  seller_id: number
  product_public_id?: string | null
  order_id?: number | null
}

export interface ChatConversationCreateResponse {
  id: number
  public_id: string
  buyer_user_id: number
  seller_id: number
  product_public_id?: string | null
  order_id?: number | null
  created_at: string
  updated_at?: string | null
}

export interface ChatConversationSummary {
  conversation_id: string
  buyer_user_id: number
  seller_id: number
  seller_user_id: number
  product_public_id?: string | null
  order_id?: number | null
  updated_at?: string | null
  buyer_first_name?: string
  buyer_last_name?: string
  seller_first_name?: string
  seller_last_name?: string
  last_message?: string | null
  unread_count: number
}

export interface ChatMessage {
  id: number
  conversation_id?: string
  sender_user_id: number
  sender_name?: string
  sender_first_name?: string
  body: string
  read_at?: string | null
  created_at: string
}

export interface ChatMessagesListResponse {
  conversation_id: string
  messages: ChatMessage[]
}

export interface ChatSendMessageRequest {
  body: string
}

export interface ChatSendMessageResponse {
  delivered_ws: boolean
  message: ChatMessage
}

export interface ChatMarkReadResponse {
  conversation_id: string
  marked_read: number
}
