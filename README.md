# SOLERA — Frontend Marketplace Web

Aplicación web completa (SPA) para un **Marketplace multi-vendedor** con experiencia dual para **Compradores** y **Vendedores (Seller Center)**. Diseñada con una dirección visual editorial contemporánea e integrada estrictamente con el contrato REST definido en `marketplace-openapi.yaml`.

---

## Tabla de contenidos

1. [Stack tecnológico](#1-stack-tecnológico)
2. [Estructura del proyecto](#2-estructura-del-proyecto)
3. [Arquitectura frontend](#3-arquitectura-frontend)
4. [Sistema de diseño e identidad visual](#4-sistema-de-diseño-e-identidad-visual)
5. [Contextos, hooks y estado](#5-contextos-hooks-y-estado)
6. [Rutas y protección de acceso](#6-rutas-y-protección-de-acceso)
7. [Funcionalidades — Experiencia de Comprador](#7-funcionalidades--experiencia-de-comprador)
8. [Funcionalidades — Experiencia de Vendedor (Seller Center)](#8-funcionalidades--experiencia-de-vendedor-seller-center)
9. [Capa de servicios e integración API](#9-capa-de-servicios-e-integración-api)
10. [Manejo de errores y estados de UX](#10-manejo-de-errores-y-estados-de-ux)
11. [Instalación, configuración y scripts](#11-instalación-configuración-y-scripts)

---

## 1. Stack tecnológico

| Tecnología | Versión | Rol en el proyecto |
| --- | --- | --- |
| **React** | `^19.3` | Biblioteca de interfaz de usuario y composición por componentes |
| **TypeScript** | `~7.0` (strict) | Tipado estricto alineado 1:1 con los esquemas OpenAPI |
| **Vite** | `^8.3` | Bundler y servidor de desarrollo con HMR instantáneo |
| **Tailwind CSS** | `^4.x` (`@tailwindcss/vite`) | Sistema de diseño mediante `@theme` tokens y utilidades CSS |
| **React Router** | `^7.x` (`react-router-dom`) | Enrutamiento SPA, layouts anidados, query params y guardas |
| **TanStack Query** | `^5.x` (`@tanstack/react-query`) | Estado servidor, caché, paginación, mutaciones, invalidaciones y polling |
| **Lucide React** | `latest` | Iconografía vectorial consistente (`strokeWidth` uniforme) |
| **Zod** | `latest` | Soporte de validación de esquemas |
| **clsx** | `latest` | Composición condicional de clases CSS |
| **Oxlint** | `^1.90` | Linter estático ultrarrápido |

---

## 2. Estructura del proyecto

```text
solera-marketplace/
├── index.html                          # Punto de entrada HTML y carga de fuentes Google Fonts
├── vite.config.ts                      # Configuración de Vite, plugin React, Tailwind v4 y alias "@"
├── tsconfig.app.json                   # Configuración estricta de TypeScript y path alias "@/*"
├── .env                                # Variables de entorno activas (URL del API)
├── .env.example                        # Plantilla de variables de entorno
├── package.json                        # Dependencias y scripts de desarrollo/build/lint
└── src/
    ├── main.tsx                        # Montaje de React en #root
    ├── App.tsx                         # QueryClientProvider, Providers globales y árbol de rutas
    ├── index.css                       # Tokens del sistema de diseño (@theme), tipografía y animaciones
    │
    ├── types/
    │   └── api.ts                      # Interfaces y tipos TypeScript derivados de marketplace-openapi.yaml
    │
    ├── api/
    │   ├── client.ts                   # Cliente HTTP centralizado (fetch, JWT, query builder, ApiError)
    │   └── services.ts                 # Servicios organizados por dominio (auth, catalog, user, cart, orders, seller)
    │
    ├── context/
    │   ├── AuthContext.tsx             # Estado global de sesión JWT, perfil activo y hook useAuth()
    │   └── ToastContext.tsx            # Sistema global de notificaciones toast y hook useToast()
    │
    ├── lib/
    │   └── format.ts                   # Formateadores (MXN, fechas), utilidades de categorías y metadatos de estados
    │
    ├── layouts/
    │   ├── MarketplaceLayout.tsx       # Shell público/comprador (barra superior, búsqueda, menú usuario, bolsa, footer)
    │   └── SellerLayout.tsx            # Shell dedicado del Seller Center (sidebar carbón, navegación operativa, móvil)
    │
    ├── components/
    │   ├── ui/
    │   │   └── Primitives.tsx          # Design system: Button, FormField, Input, Select, Textarea, StatusBadge,
    │   │                               # Modal, ConfirmDialog, EmptyState, ErrorState, ProductCardSkeleton
    │   ├── routing/
    │   │   └── RouteGuards.tsx         # ProtectedRoute (requiere sesión) y SellerRoute (requiere is_seller)
    │   ├── catalog/
    │   │   └── ProductCard.tsx         # Tarjeta editorial de producto con fallback de imagen y badge de descuento/stock
    │   └── account/
    │       └── AccountModals.tsx       # Modales reutilizables: AddressFormModal y PaymentMethodFormModal
    │
    └── pages/
        ├── HomePage.tsx                # Portada editorial, categorías dinámicas, tags en tendencia y destacados
        ├── CatalogPage.tsx             # Búsqueda, árbol de categorías, filtros de precio/tags y paginación
        ├── ProductDetailPage.tsx       # Galería, variantes dinámicas, especificaciones, stock y compra
        ├── AuthPage.tsx                # Flujo completo de autenticación OTP por teléfono + registro de usuario nuevo
        ├── CartPage.tsx                # Bolsa de compra, actualización de cantidades y eliminación con confirmación
        ├── CheckoutPage.tsx            # Checkout en 3 pasos: dirección, envíos multi-vendedor y pago
        ├── OrdersPage.tsx              # Historial paginado de órdenes del comprador
        ├── OrderDetailPage.tsx         # Detalle de orden, desglose financiero y seguimiento de envíos por vendedor
        ├── AccountPage.tsx             # Perfil editable, gestión de direcciones y métodos de pago
        └── seller/
            ├── SellerOnboardingPage.tsx   # Activación de cuenta de vendedor mediante RFC
            ├── SellerDashboardPage.tsx    # Resumen operativo con conteos reales y envíos recientes
            ├── SellerMetricsPage.tsx      # Analítica en tiempo real (valor de inventario, logística, categorías, stock bajo)
            ├── SellerProductsPage.tsx     # Listado de productos del vendedor, cambio de precios y programación de descuentos
            ├── SellerNewProductPage.tsx   # Estudio de publicación de producto con subida de imágenes y vista previa en vivo
            ├── SellerWarehousesPage.tsx   # Gestión de almacenes vinculados a direcciones del usuario
            └── SellerShipmentsPage.tsx    # Gestión de envíos por estado y actualización de guías de rastreo
```

---

## 3. Arquitectura frontend

El proyecto sigue una **arquitectura modular por capas y por dominio**, evitando lógica de red dentro de los componentes visuales y manteniendo una separación clara de responsabilidades:

```text
┌────────────────────────────────────────────────────────────────────┐
│  Páginas (src/pages/*) y Layouts (src/layouts/*)                   │
│  Orquestan vistas, formularios y estados (loading/empty/error)     │
└───────────────────────────────┬────────────────────────────────────┘
                                │ usan
┌───────────────────────────────▼────────────────────────────────────┐
│  Componentes UI (src/components/*) + Contextos/Hooks (src/context) │
│  Primitives, ProductCard, Modales, RouteGuards, useAuth, useToast  │
└───────────────────────────────┬────────────────────────────────────┘
                                │ consumen vía TanStack Query
┌───────────────────────────────▼────────────────────────────────────┐
│  Capa de Servicios (src/api/services.ts) + Tipos (src/types/api.ts)│
│  authApi · catalogApi · userApi · cartApi · ordersApi · sellerApi  │
└───────────────────────────────┬────────────────────────────────────┘
                                │ delegan en
┌───────────────────────────────▼────────────────────────────────────┐
│  Cliente HTTP Centralizado (src/api/client.ts)                     │
│  Base URL (env), Bearer JWT, query params, ApiError, manejo 401    │
└────────────────────────────────────────────────────────────────────┘
```

### Decisiones técnicas clave
- **Cero llamadas `fetch` en componentes UI**: todas las peticiones pasan por `src/api/services.ts` → `src/api/client.ts`.
- **Estado servidor desacoplado del estado cliente**: TanStack Query administra caché, revalidación, paginación y sincronización tras mutaciones (ej. al modificar el carrito se actualiza instantáneamente `['cart']`, al crear un almacén se invalida `['seller', 'warehouses']`).
- **URL como fuente de verdad en el catálogo**: los filtros de búsqueda (`q`, `category_id`, `tag`, `min_price`, `max_price`, `page`) se sincronizan con `useSearchParams`, permitiendo compartir enlaces o navegar hacia atrás sin perder filtros.
- **Reutilización sin duplicación**: los modales `AddressFormModal` y `PaymentMethodFormModal` (`src/components/account/AccountModals.tsx`) se comparten entre `AccountPage`, `CheckoutPage` y `SellerWarehousesPage`.

---

## 4. Sistema de diseño e identidad visual

Definido en `src/index.css` con tokens semánticos de Tailwind CSS v4 (`@theme`):

- **Paleta de color**:
  - Fondo principal (*Canvas*): `#F7F5F0` (alabastro cálido)
  - Superficie elevada (*Surface*): `#FDFCF9`
  - Superficie secundaria (*Stone*): `#EFECE5`
  - Tinta principal (*Ink*): `#181715` · Secundaria: `#57534E` · Sutil: `#8A847C`
  - Acento comercial (*Terracotta*): `#B84A27` (hover `#9B3B1D`)
  - Acento operativo / Seller (*Forest*): `#1E3A34` (hover `#162B27`)
  - Semánticos: éxito `#1F6B48`, advertencia `#B26A00`, peligro `#B91C1C`
- **Tipografía**:
  - **Display / Editorial**: `Fraunces` (titulares y encabezados de sección)
  - **Interfaz**: `Plus Jakarta Sans` (navegación, formularios, cuerpo de texto)
  - **Monoespaciada**: `JetBrains Mono` con `tabular-nums` (precios, cantidades, RFCs, códigos OTP y números de guía)
- **Componentes base (`src/components/ui/Primitives.tsx`)**:
  - `Button` (variantes `primary`, `secondary`, `forest`, `outline`, `ghost`, `danger`; estado `loading` integrado para prevenir doble envío)
  - `FormField`, `Input`, `Select`, `Textarea`
  - `StatusBadge` (tonos `neutral`, `info`, `warning`, `success`, `danger`)
  - `Modal` (cierre con `Escape` y backdrop) y `ConfirmDialog` (confirmaciones destructivas sin alertas nativas del navegador)
  - `EmptyState`, `ErrorState` (con acción de reintento) y `ProductCardSkeleton` (animación shimmer)

---

## 5. Contextos, hooks y estado

### Contextos y hooks personalizados
1. **`AuthContext` y `useAuth()`** (`src/context/AuthContext.tsx`):
   - Mantiene `token`, `user` (`UserProfile | null`), `isAuthenticated` e `isLoading`.
   - Expone `setSession(accessToken, initialUser?)`, `refreshUser()` y `logout()`.
   - Escucha el evento global `onUnauthorized` del cliente HTTP para limpiar sesión y caché de TanStack Query (`cart`, `orders`, `user`, `seller`) cuando el token expira o es revocado.
2. **`ToastContext` y `useToast()`** (`src/context/ToastContext.tsx`):
   - Sistema propio de notificaciones flotantes accesibles (`aria-live="polite"`) con cierre manual y auto-cierre a 4.5 s.
   - Métodos: `toast.success(title, desc?)`, `toast.error(title, desc?)`, `toast.info(title, desc?)`.

### Hooks de React y TanStack Query utilizados
- `useQuery` / `useMutation` / `useQueryClient` para todas las lecturas, escrituras e invalidaciones reactivas contra la API.
- `useSearchParams`, `useParams`, `useLocation`, `useNavigate` de React Router para navegación declarativa y redirecciones post-login.
- `useMemo`, `useCallback`, `useEffect`, `useRef` para derivación de métricas en tiempo real, separación de atributos/variantes, temporizador OTP y manejo de archivos de imagen.

### Utilidades de dominio (`src/lib/format.ts`)
- `formatCurrency(amount)`: formato monetario en `es-MX` (`MXN`).
- `formatDate(iso)` / `formatDateTime(iso)`: formateo localizado de fechas.
- `getDiscountPercent(base, final)`: cálculo de porcentaje de descuento.
- `flattenCategories(nodes)` y `findCategoryById(nodes, id)`: recorrido recursivo del árbol jerárquico de categorías.
- `ORDER_STATUS_META` y `SHIPMENT_STATUS_META`: etiquetas en español, tonos visuales y paso de progreso para cada estado de orden y envío.

---

## 6. Rutas y protección de acceso

Configuradas en `src/App.tsx` con guardas en `src/components/routing/RouteGuards.tsx`:

| Ruta | Layout | Acceso | Vista |
| --- | --- | --- | --- |
| `/auth` | Standalone | Público | Login OTP por teléfono y registro de nuevo usuario |
| `/` | `MarketplaceLayout` | Público | Portada editorial del marketplace |
| `/catalog` | `MarketplaceLayout` | Público | Explorador de catálogo con búsqueda, filtros y paginación |
| `/products/:publicId` | `MarketplaceLayout` | Público | Detalle de producto, galería, variantes y compra |
| `/cart` | `MarketplaceLayout` | `ProtectedRoute` | Bolsa de compra |
| `/checkout` | `MarketplaceLayout` | `ProtectedRoute` | Checkout multi-vendedor |
| `/orders` | `MarketplaceLayout` | `ProtectedRoute` | Historial paginado de pedidos |
| `/orders/:orderId` | `MarketplaceLayout` | `ProtectedRoute` | Detalle de pedido y seguimiento de envíos |
| `/account` | `MarketplaceLayout` | `ProtectedRoute` | Perfil, direcciones y métodos de pago |
| `/seller/onboarding` | `MarketplaceLayout` | `ProtectedRoute` | Activación de cuenta de vendedor (RFC) |
| `/seller` | `SellerLayout` | `SellerRoute` | Resumen operativo del vendedor |
| `/seller/metrics` | `SellerLayout` | `SellerRoute` | Métricas y analítica en tiempo real |
| `/seller/products` | `SellerLayout` | `SellerRoute` | Gestión de productos, precios y descuentos |
| `/seller/products/new` | `SellerLayout` | `SellerRoute` | Publicación de nuevos productos |
| `/seller/warehouses` | `SellerLayout` | `SellerRoute` | Gestión de almacenes |
| `/seller/shipments` | `SellerLayout` | `SellerRoute` | Gestión de envíos y guías de rastreo |

- **`ProtectedRoute`**: redirige a `/auth` guardando la ruta original en `location.state.from` para retornar automáticamente tras autenticarse.
- **`SellerRoute`**: valida sesión activa y verifica `user.is_seller`; si el usuario aún es comprador, lo redirige a `/seller/onboarding`.

---

## 7. Funcionalidades — Experiencia de Comprador

- **Autenticación OTP sin contraseñas (`/auth`)**:
  - Paso 1: selección de código de país + número telefónico (`POST /auth/phone/send-code`) con temporizador de expiración.
  - Paso 2: ingreso del código de 5 dígitos (`POST /auth/phone/verify`).
  - Paso 3 (solo usuarios nuevos, `is_new_user: true`): formulario de nombre, apellido y fecha de nacimiento opcional usando `onboarding_token` (`POST /auth/register`).
- **Descubrimiento y Catálogo (`/`, `/catalog`)**:
  - Hero editorial con producto destacado dinámico, directorio jerárquico de categorías, cinta de tags en tendencia y cuadrícula de productos.
  - Búsqueda por texto (`q`), árbol interactivo de categorías (`category_id`), etiquetas populares (`tag`), rango de precio (`min_price`, `max_price`), chips de filtros activos con limpieza individual/global, drawer de filtros en móvil y paginación basada en `meta`.
- **Detalle de Producto (`/products/:publicId`)**:
  - Galería multi-imagen con selector de miniaturas y fallback visual.
  - Detección inteligente de **atributos dinámicos**: los atributos de tipo arreglo (ej. `SizeOptions: ["S", "M", "L", "XL"]`) se renderizan automáticamente como selectores interactivos de variante que alimentan `selected_attributes`, mientras los atributos escalares se presentan en una tabla de especificaciones.
  - Indicador de descuento vigente con fecha de expiración, control de cantidad acotado a `stock_available`, manejo explícito de conflictos `409` (stock insuficiente), botones *"Agregar a la bolsa"* y *"Comprar ahora"*.
- **Carrito y Checkout Multi-vendedor (`/cart`, `/checkout`)**:
  - Actualización de cantidades (`POST /cart/items`) y eliminación con diálogo de confirmación (`DELETE /cart/items/{item_id}`).
  - Checkout estructurado en 3 bloques: selección o creación inline de **dirección de envío**, cotización automática de **paqueterías agrupadas por vendedor** (`GET /checkout/shipping-options?address_id=...`) y selección o creación inline de **método de pago tokenizado**.
  - Resumen sticky en tiempo real con subtotal, descuentos, suma de envíos por vendedor y total final antes de confirmar (`POST /checkout`).
- **Pedidos y Seguimiento (`/orders`, `/orders/:orderId`)**:
  - Historial paginado y vista de detalle con barra de progreso de 4 etapas (`PREPARING` → `SHIPPED` → `IN_TRANSIT` → `DELIVERED`) independiente para cada envío del pedido.
  - Botón para copiar la guía de rastreo al portapapeles.
  - **Polling automático** cada 3 segundos tras confirmar una compra si los envíos aún se están generando de forma asíncrona en el backend.
- **Cuenta de usuario (`/account`)**:
  - Edición de nombre, apellido y fecha de nacimiento (`PATCH /users/me`).
  - Libreta de direcciones con soporte de coordenadas opcionales (`lat`, `lng`).
  - Gestión de métodos de pago tokenizados (`STRIPE`, `PAYPAL`, `MERCADOPAGO`) vinculados a dirección de facturación.

---

## 8. Funcionalidades — Experiencia de Vendedor (Seller Center)

Espacio de trabajo con layout propio (`SellerLayout`) enfocado en productividad operativa:

- **Onboarding de vendedor (`/seller/onboarding`)**: activación inmediata de la cuenta como vendedor registrando el RFC (`POST /sellers/onboarding`) y sincronizando el perfil.
- **Resumen operativo (`/seller`)**: conteos reales de productos publicados, almacenes, envíos por despachar y en tránsito, alerta guiada si falta registrar almacén y tabla de envíos recientes.
- **Métricas en tiempo real (`/seller/metrics`)**:
  - KPIs calculados exclusivamente desde datos reales del API: **valor total de inventario**, unidades disponibles, precio promedio, productos activos/agotados, envíos gestionados, tasa de cumplimiento de entregas, cobertura de guías y volumen gestionado en costos de envío.
  - Barra proporcional apilada de estados logísticos + desglose por paquetería (`carrier`).
  - Gráfica de barras horizontales de valor e inventario por categoría + conteo de promociones activas.
  - Radar de productos con stock bajo o agotado (`≤ 5` unidades).
- **Gestión de almacenes (`/seller/warehouses`)**: listado y alta de almacenes vinculados a direcciones del usuario (con creación inline de nueva dirección si aún no tiene una).
- **Estudio de publicación de productos (`/seller/products/new`)**:
  - Formulario estructurado en 4 secciones: información general + constructor de tags, precio/stock/almacén, galería de imágenes y constructor dinámico de atributos/variantes (valores simples u opciones separadas por coma).
  - **Subida directa de imágenes desde el dispositivo**: selector múltiple (`JPG`, `PNG`, `WebP`, hasta 5 imágenes) con compresión y redimensionamiento automático en navegador (`canvas` a máx. 640 px en WebP/JPEG liviano) + soporte alternativo para pegar URLs.
  - **Vista previa en vivo** de cómo lucirá la tarjeta del producto en el marketplace.
- **Productos, precios y descuentos (`/seller/products`)**:
  - Tabla de productos del vendedor + buscador directo por identificador.
  - Modal para actualizar precio base (`PATCH /sellers/me/products/{public_id}/price`).
  - Modal para programar descuentos por porcentaje o monto fijo con vigencia (`POST /sellers/me/products/{public_id}/discounts`).
- **Envíos y guías (`/seller/shipments`)**:
  - Filtrado por estado (`ALL`, `PREPARING`, `SHIPPED`, `IN_TRANSIT`, `DELIVERED`, `CANCELLED`).
  - Modal para asignar/actualizar número de guía y cambiar el estado del envío (`PATCH /sellers/me/shipments/{shipment_id}`).

---

## 9. Capa de servicios e integración API

Todos los endpoints de `marketplace-openapi.yaml` están tipados en `src/types/api.ts` e implementados en `src/api/services.ts`:

| Servicio | Método Frontend | Endpoint HTTP | Auth |
| --- | --- | --- | --- |
| `authApi` | `sendPhoneCode` | `POST /auth/phone/send-code` | No |
| `authApi` | `verifyPhoneCode` | `POST /auth/phone/verify` | No |
| `authApi` | `register` | `POST /auth/register` | No |
| `authApi` | `logout` | `POST /auth/logout` | Bearer JWT |
| `catalogApi` | `getCategories` | `GET /categories` | No |
| `catalogApi` | `getTrendingTags` | `GET /tags/trending` | No |
| `catalogApi` | `getProducts` | `GET /products` | No |
| `catalogApi` | `getProductDetail` | `GET /products/{public_id}` | No |
| `userApi` | `getMe` / `updateMe` | `GET / PATCH /users/me` | Bearer JWT |
| `userApi` | `getAddresses` / `createAddress` | `GET / POST /users/me/addresses` | Bearer JWT |
| `userApi` | `getPaymentMethods` / `createPaymentMethod` | `GET / POST /users/me/payment-methods` | Bearer JWT |
| `cartApi` | `getCart` | `GET /cart` | Bearer JWT |
| `cartApi` | `upsertItem` | `POST /cart/items` | Bearer JWT |
| `cartApi` | `removeItem` | `DELETE /cart/items/{item_id}` | Bearer JWT |
| `cartApi` | `getShippingOptions` | `GET /checkout/shipping-options` | Bearer JWT |
| `cartApi` | `checkout` | `POST /checkout` | Bearer JWT |
| `ordersApi` | `getOrders` | `GET /orders` | Bearer JWT |
| `ordersApi` | `getOrderDetail` | `GET /orders/{order_id}` | Bearer JWT |
| `sellerApi` | `onboarding` | `POST /sellers/onboarding` | Bearer JWT |
| `sellerApi` | `getWarehouses` / `createWarehouse` | `GET / POST /sellers/me/warehouses` | Bearer JWT |
| `sellerApi` | `createProduct` | `POST /sellers/me/products` | Bearer JWT |
| `sellerApi` | `updateProductPrice` | `PATCH /sellers/me/products/{public_id}/price` | Bearer JWT |
| `sellerApi` | `createDiscount` | `POST /sellers/me/products/{public_id}/discounts` | Bearer JWT |
| `sellerApi` | `getShipments` | `GET /sellers/me/shipments` | Bearer JWT |
| `sellerApi` | `updateShipment` | `PATCH /sellers/me/shipments/{shipment_id}` | Bearer JWT |

---

## 10. Manejo de errores y estados de UX

- **Clase `ApiError` (`src/api/client.ts`)**: encapsula `status`, `code`, `message` y `details` siguiendo el esquema `ErrorResponse` del OpenAPI.
- **Errores de red y gateway**: mensajes legibles en español para fallos de conexión (`NETWORK_ERROR`), `400`, `401`, `403`, `404`, `409` (stock insuficiente), `500`, `502`, `503` y `504`.
- **Protección de sesión en `401`**: solo revoca el token local cuando el error corresponde a una sesión expirada o inválida, evitando cerrar sesión ante errores de permisos de rol vendedor.
- **Prevención de acciones duplicadas**: todos los formularios y botones de mutación deshabilitan el disparo concurrente mediante `isPending` / `loading`.
- **Estados visuales completos**: skeletons con animación shimmer durante carga, estados vacíos diferenciados (ej. catálogo vacío vs. búsqueda sin coincidencias) y componentes `ErrorState` con botón de reintento.

---

## 11. Instalación, configuración y scripts

### Requisitos previos
- Node.js `>= 20`
- npm `>= 10`

### Instalación
```bash
npm install
```

### Configuración de entorno
Copia `.env.example` a `.env` y ajusta la URL base de la API si es necesario:

```env
VITE_API_BASE_URL=https://f7r77j0fic.execute-api.us-east-1.amazonaws.com/prod
```

*(También soporta desarrollo contra mock local Prism `http://localhost:4010` o backend local `http://localhost:8080/api/v1`.)*

### Comandos disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Inicia el servidor de desarrollo Vite con HMR |
| `npm run build` | Verifica tipos TypeScript (`tsc -b`) y genera el bundle de producción en `dist/` |
| `npm run preview` | Previsualiza localmente el build de producción |
| `npm run lint` | Ejecuta análisis estático con `oxlint` |
