import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { ProtectedRoute, SellerRoute } from '@/components/routing/RouteGuards'
import { Button } from '@/components/ui/Primitives'
import { AuthProvider } from '@/context/AuthContext'
import { ToastProvider } from '@/context/ToastContext'
import { MarketplaceLayout } from '@/layouts/MarketplaceLayout'
import { SellerLayout } from '@/layouts/SellerLayout'
import { AccountPage } from '@/pages/AccountPage'
import { AuthPage } from '@/pages/AuthPage'
import { CartPage } from '@/pages/CartPage'
import { CatalogPage } from '@/pages/CatalogPage'
import { CheckoutPage } from '@/pages/CheckoutPage'
import { HomePage } from '@/pages/HomePage'
import { MessagesPage } from '@/pages/MessagesPage'
import { OAuthCallbackPage } from '@/pages/OAuthCallbackPage'
import { OrderDetailPage } from '@/pages/OrderDetailPage'
import { OrdersPage } from '@/pages/OrdersPage'
import { ProductDetailPage } from '@/pages/ProductDetailPage'
import { SellerDashboardPage } from '@/pages/seller/SellerDashboardPage'
import { SellerMetricsPage } from '@/pages/seller/SellerMetricsPage'
import { SellerNewProductPage } from '@/pages/seller/SellerNewProductPage'
import { SellerOnboardingPage } from '@/pages/seller/SellerOnboardingPage'
import { SellerProductsPage } from '@/pages/seller/SellerProductsPage'
import { SellerShipmentsPage } from '@/pages/seller/SellerShipmentsPage'
import { SellerWarehousesPage } from '@/pages/seller/SellerWarehousesPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <p className="font-mono text-xs tracking-widest text-terracotta uppercase">404</p>
      <h1 className="mt-2 font-editorial text-4xl font-normal text-ink">Página no encontrada</h1>
      <p className="mt-3 text-sm text-ink-muted">
        La ruta que buscas no existe o fue movida.
      </p>
      <Link to="/" className="mt-6">
        <Button>Volver al inicio</Button>
      </Link>
    </div>
  )
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Standalone Auth Flow */}
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/auth/oauth/:provider/callback" element={<OAuthCallbackPage />} />
              <Route path="/auth/:provider/callback" element={<OAuthCallbackPage />} />

              {/* Public & Buyer Marketplace Routes */}
              <Route element={<MarketplaceLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/catalog" element={<CatalogPage />} />
                <Route path="/products/:publicId" element={<ProductDetailPage />} />

                <Route element={<ProtectedRoute />}>
                  <Route path="/cart" element={<CartPage />} />
                  <Route path="/checkout" element={<CheckoutPage />} />
                  <Route path="/orders" element={<OrdersPage />} />
                  <Route path="/orders/:orderId" element={<OrderDetailPage />} />
                  <Route path="/messages" element={<MessagesPage />} />
                  <Route path="/account" element={<AccountPage />} />
                  <Route path="/seller/onboarding" element={<SellerOnboardingPage />} />
                </Route>

                <Route path="*" element={<NotFoundPage />} />
              </Route>

              {/* Dedicated Seller Center Workspace */}
              <Route element={<SellerRoute />}>
                <Route path="/seller" element={<SellerLayout />}>
                  <Route index element={<SellerDashboardPage />} />
                  <Route path="metrics" element={<SellerMetricsPage />} />
                  <Route path="products" element={<SellerProductsPage />} />
                  <Route path="products/new" element={<SellerNewProductPage />} />
                  <Route path="warehouses" element={<SellerWarehousesPage />} />
                  <Route path="shipments" element={<SellerShipmentsPage />} />
                  <Route path="messages" element={<MessagesPage embedded />} />
                </Route>
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  )
}

export default App
