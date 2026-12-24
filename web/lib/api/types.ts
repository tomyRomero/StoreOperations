import type { components } from "./schema";

// Shorter names for the API's shapes, generated from its contract
type Schemas = components["schemas"];

export type CurrentUser = Schemas["CurrentUserResponse"];
export type OrderStatus = Schemas["OrderStatus"];

export type Category = Schemas["CategoryResponse"];
export type Product = Schemas["ProductResponse"];
export type ProductDetail = Schemas["ProductDetailResponse"];
export type Variant = Schemas["ProductVariantResponse"];
export type FilterChoices = Schemas["ProductFiltersResponse"];
export type ProductSort = Schemas["ProductSort"];

export type Cart = Schemas["CartResponse"];
export type CartLine = Schemas["CartLineResponse"];

export type StoreSettings = Schemas["PublicStoreSettingsResponse"];
export type HomeSection = Schemas["HomeSection"];
export type StoreThemeName = Schemas["StorefrontTheme"];
export type AdminStorefront = Schemas["StorefrontSettingsResponse"];
export type UpdateStorefrontRequest = Schemas["UpdateStorefrontRequest"];

export type PostalAddress = Schemas["PostalAddress"];
export type Address = Schemas["AddressResponse"];

export type OrderSummary = Schemas["OrderSummaryResponse"];
export type Order = Schemas["OrderResponse"];
export type GuestOrder = Schemas["GuestOrderResponse"];
export type OrderLine = Schemas["OrderLineResponse"];
export type Carrier = NonNullable<Schemas["Carrier"]>;

export type Checkout = Schemas["CheckoutResponse"];
export type GuestCheckoutRequest = Schemas["GuestCheckoutRequest"];
export type PaymentResult = Schemas["PaymentResult"];

export type AdminOrderSummary = Schemas["AdminOrderSummaryResponse"];
export type AdminOrder = Schemas["AdminOrderResponse"];
export type OrderCounts = Record<OrderStatus, number>;
export type AdminOrderSort = Schemas["AdminOrderSort"];
export type AdminSettings = Schemas["StoreSettingsResponse"];
export type AdminProduct = Schemas["AdminProductResponse"];
export type AdminProductSummary = Schemas["AdminProductSummaryResponse"];
export type AdminCategory = Schemas["AdminCategoryResponse"];
export type ProductStatus = Schemas["ProductStatus"];
export type AdminProductSort = Schemas["AdminProductSort"];
export type StockLevel = NonNullable<Schemas["StockLevel"]>;
export type AdminCustomer = Schemas["AdminCustomerResponse"];
export type AdminCustomerSort = Schemas["AdminCustomerSort"];
export type AccountRole = NonNullable<Schemas["AccountRole"]>;
export type ActivityEntry = Schemas["ActivityEntryResponse"];
export type ActivityEntity = NonNullable<Schemas["ActivityEntity"]>;
export type Subscriber = Schemas["SubscriberResponse"];
export type Dashboard = Schemas["DashboardResponse"];
export type Comparison = Schemas["Comparison"];
export type DailyRevenue = Schemas["DailyRevenue"];
