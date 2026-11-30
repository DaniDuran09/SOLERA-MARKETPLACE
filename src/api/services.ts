import { apiRequest } from './client'
import type {
  AddCartItemRequest,
  AddressInput,
  AddressResponse,
  AuthResponse,
  CartResponse,
  CategoryNode,
  CheckoutRequest,
  CreateDiscountRequest,
  CreateSellerProductRequest,
  CreateWarehouseRequest,
  OrderResponse,
  PaginatedResponse,
  PaymentMethodInput,
  PaymentMethodResponse,
  ProductDetail,
  ProductQueryParams,
  ProductSummary,
  RegisterUserRequest,
  SellerOnboardingRequest,
  SellerOnboardingResponse,
  SellerShippingQuote,
  SendPhoneCodeRequest,
  SendPhoneCodeResponse,
  ShipmentResponse,
  TagItem,
  UpdateProductPriceRequest,
  UpdateShipmentRequest,
  UpdateUserProfileRequest,
  UserProfile,
  VerifyPhoneCodeRequest,
  WarehouseResponse,
} from '@/types/api'

// ==========================================
// 1. AUTH & ONBOARDING
// ==========================================
export const authApi = {
  sendPhoneCode: (data: SendPhoneCodeRequest) =>
    apiRequest<SendPhoneCodeResponse>('/auth/phone/send-code', {
      method: 'POST',
      body: data,
    }),

  verifyPhoneCode: (data: VerifyPhoneCodeRequest) =>
    apiRequest<AuthResponse>('/auth/phone/verify', {
      method: 'POST',
      body: data,
    }),

  register: (data: RegisterUserRequest) =>
    apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: data,
    }),

  logout: () =>
    apiRequest<void>('/auth/logout', {
      method: 'POST',
      auth: true,
    }),
}

// ==========================================
// 2. CATALOG & DISCOVERY
// ==========================================
export const catalogApi = {
  getCategories: () => apiRequest<CategoryNode[]>('/categories'),

  getTrendingTags: (limit = 10) =>
    apiRequest<TagItem[]>('/tags/trending', {
      query: { limit },
    }),

  getProducts: (params: ProductQueryParams = {}) =>
    apiRequest<PaginatedResponse<ProductSummary>>('/products', {
      query: {
        page: params.page ?? 1,
        limit: params.limit ?? 20,
        q: params.q,
        category_id: params.category_id,
        tag: params.tag,
        min_price: params.min_price,
        max_price: params.max_price,
      },
    }),

  getProductDetail: (publicId: string) =>
    apiRequest<ProductDetail>(`/products/${encodeURIComponent(publicId)}`),
}

// ==========================================
// 3. USER PROFILE, ADDRESSES & PAYMENT METHODS
// ==========================================
export const userApi = {
  getMe: () => apiRequest<UserProfile>('/users/me', { auth: true }),

  updateMe: (data: UpdateUserProfileRequest) =>
    apiRequest<UserProfile>('/users/me', {
      method: 'PATCH',
      body: data,
      auth: true,
    }),

  getAddresses: () => apiRequest<AddressResponse[]>('/users/me/addresses', { auth: true }),

  createAddress: (data: AddressInput) =>
    apiRequest<AddressResponse>('/users/me/addresses', {
      method: 'POST',
      body: data,
      auth: true,
    }),

  getPaymentMethods: () =>
    apiRequest<PaymentMethodResponse[]>('/users/me/payment-methods', { auth: true }),

  createPaymentMethod: (data: PaymentMethodInput) =>
    apiRequest<PaymentMethodResponse>('/users/me/payment-methods', {
      method: 'POST',
      body: data,
      auth: true,
    }),
}

// ==========================================
// 4. CART & CHECKOUT
// ==========================================
export const cartApi = {
  getCart: () => apiRequest<CartResponse>('/cart', { auth: true }),

  upsertItem: (data: AddCartItemRequest) =>
    apiRequest<CartResponse>('/cart/items', {
      method: 'POST',
      body: data,
      auth: true,
    }),

  removeItem: (itemId: string) =>
    apiRequest<CartResponse>(`/cart/items/${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
      auth: true,
    }),

  getShippingOptions: (addressId: number) =>
    apiRequest<SellerShippingQuote[]>('/checkout/shipping-options', {
      query: { address_id: addressId },
      auth: true,
    }),

  checkout: (data: CheckoutRequest) =>
    apiRequest<OrderResponse>('/checkout', {
      method: 'POST',
      body: data,
      auth: true,
    }),
}

// ==========================================
// 5. ORDERS & TRACKING
// ==========================================
export const ordersApi = {
  getOrders: (page = 1, limit = 20) =>
    apiRequest<PaginatedResponse<OrderResponse>>('/orders', {
      query: { page, limit },
      auth: true,
    }),

  getOrderDetail: (orderId: number) =>
    apiRequest<OrderResponse>(`/orders/${orderId}`, { auth: true }),
}

// ==========================================
// 6. SELLER CENTER
// ==========================================
export const sellerApi = {
  onboarding: (data: SellerOnboardingRequest) =>
    apiRequest<SellerOnboardingResponse>('/sellers/onboarding', {
      method: 'POST',
      body: data,
      auth: true,
    }),

  getWarehouses: () =>
    apiRequest<WarehouseResponse[]>('/sellers/me/warehouses', { auth: true }),

  createWarehouse: (data: CreateWarehouseRequest) =>
    apiRequest<WarehouseResponse | void>('/sellers/me/warehouses', {
      method: 'POST',
      body: data,
      auth: true,
    }),

  createProduct: (data: CreateSellerProductRequest) =>
    apiRequest<ProductDetail>('/sellers/me/products', {
      method: 'POST',
      body: data,
      auth: true,
    }),

  updateProductPrice: (publicId: string, data: UpdateProductPriceRequest) =>
    apiRequest<void>(`/sellers/me/products/${encodeURIComponent(publicId)}/price`, {
      method: 'PATCH',
      body: data,
      auth: true,
    }),

  createDiscount: (publicId: string, data: CreateDiscountRequest) =>
    apiRequest<void>(`/sellers/me/products/${encodeURIComponent(publicId)}/discounts`, {
      method: 'POST',
      body: data,
      auth: true,
    }),

  getShipments: () =>
    apiRequest<ShipmentResponse[]>('/sellers/me/shipments', { auth: true }),

  updateShipment: (shipmentId: number, data: UpdateShipmentRequest) =>
    apiRequest<ShipmentResponse>(`/sellers/me/shipments/${shipmentId}`, {
      method: 'PATCH',
      body: data,
      auth: true,
    }),
}
