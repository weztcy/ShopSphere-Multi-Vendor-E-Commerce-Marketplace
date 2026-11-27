export async function api<T = any>(
  path: string,
  method = "GET",
  body?: unknown,
  headers?: Record<string, string>,
): Promise<T> {
  const form = body instanceof FormData;
  const res = await fetch(`/api${path}`, {
    method,
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(!form && body ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    ...(body ? { body: form ? body : JSON.stringify(body) } : {}),
  });
  const data = await res
    .json()
    .catch(() => ({ message: "Server tidak dapat dihubungi." }));
  if (!res.ok) {
    const first = data.errors ? Object.values(data.errors).flat()[0] : null;
    throw new Error(
      String(first || data.message || "Terjadi kesalahan. Coba kembali."),
    );
  }
  return data as T;
}
export const money = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
const parseDate = (s: string) =>
  new Date(/^\d{4}-\d{2}-\d{2} /.test(s) ? s.replace(" ", "T") + "Z" : s);
export const dateTime = (s: string) => parseDate(s).toLocaleString("id-ID");
export const date = (s: string) =>
  parseDate(s).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export type Store = {
  id: number;
  name: string;
  slug: string;
  city: string;
  description: string;
  status: string;
  address: string;
  phone: string;
  reason?: string;
  products_count?: number;
  user?: User;
  commission_rate?: number | null;
  has_document?: boolean;
  logo?: string | null;
  banner?: string | null;
};
export type Variant = {
  id: number;
  name: string;
  sku: string;
  options: Record<string, string>;
  price: number;
  stock: number;
};
export type Category = {
  id: number;
  name: string;
  slug: string;
  icon: string;
  products_count: number;
};
export type Review = {
  id: number;
  rating: number;
  comment: string;
  created_at: string;
  hidden: boolean;
  user: { name: string };
  product_id: number;
};
export type Product = {
  id: number;
  slug: string;
  name: string;
  description: string;
  brand: string;
  weight: number;
  price: number;
  original_price: number | null;
  images: string[];
  rating: number;
  review_count: number;
  sold: number;
  badge?: string;
  status: string;
  hidden: boolean;
  category_id: number;
  category: Category;
  store: Store;
  variants: Variant[];
  reviews?: Review[];
};
export type User = {
  id: number;
  name: string;
  email: string;
  phone?: string;
  avatar?: string;
  role: string;
  active: boolean;
  email_verified_at: string | null;
  store: Store | null;
};
export type CartItem = {
  id: number;
  quantity: number;
  unit_price: number;
  variant: Variant & { product: Product };
};
export type Address = {
  id: number;
  label: string;
  recipient: string;
  phone: string;
  province: string;
  city: string;
  district: string;
  postal_code: string;
  detail: string;
  is_default: boolean;
};
export type OrderItem = {
  id: number;
  product_id: number;
  name: string;
  sku: string;
  image: string;
  variant: Record<string, string>;
  unit_price: number;
  quantity: number;
  review?: { id: number } | null;
};
export type SellerOrder = {
  id: number;
  number: string;
  status: string;
  subtotal: number;
  shipping: number;
  shipping_service: string;
  commission: number;
  net_income: number;
  tracking_number: string | null;
  store: Store;
  items: OrderItem[];
  history: { status: string; at: string; reason?: string }[];
};
export type Payment = {
  id: number;
  reference: string;
  method: string;
  status: string;
  amount: number;
};
export type Order = {
  id: number;
  number: string;
  status: string;
  total: number;
  subtotal: number;
  discount: number;
  shipping_total: number;
  expires_at: string;
  created_at: string;
  address: Address;
  payment: Payment;
  seller_orders: SellerOrder[];
};
export const statuses: Record<string, string> = {
  AWAITING_PAYMENT: "Menunggu pembayaran",
  PENDING: "Menunggu pembayaran",
  PAID: "Sudah dibayar",
  PROCESSING: "Diproses",
  READY_TO_SHIP: "Siap dikirim",
  SHIPPED: "Dalam pengiriman",
  DELIVERED: "Tiba di tujuan",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
  EXPIRED: "Kedaluwarsa",
  FAILED: "Gagal",
  ACTIVE: "Aktif",
  PENDING_REVIEW: "Menunggu verifikasi",
  REFUNDED: "Dikembalikan",
  PARTIALLY_REFUNDED: "Sebagian dikembalikan",
  REJECTED: "Ditolak",
  SUSPENDED: "Ditangguhkan",
  DRAFT: "Draft",
  ARCHIVED: "Diarsipkan",
  OUT_OF_STOCK: "Stok habis",
  PARTIALLY_FULFILLED: "Dikirim sebagian",
};
