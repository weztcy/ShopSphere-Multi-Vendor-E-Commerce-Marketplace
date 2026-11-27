"use client";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Armchair,
  Bike,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coffee,
  CreditCard,
  Heart,
  Headphones,
  LayoutDashboard,
  Leaf,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  Minus,
  Package,
  Plus,
  Search,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store as StoreIcon,
  TicketPercent,
  Trash2,
  Truck,
  UserRound,
  X,
  Bell,
  Clock3,
  Download,
  Pencil,
  CircleHelp,
  Mail,
} from "lucide-react";
import {
  api,
  money,
  date,
  statuses,
  type Address,
  type CartItem,
  type Category,
  type Order,
  type Product,
  type SellerOrder,
  type Store,
  type User,
  type Variant,
} from "@/lib/api";
type AppState = {
  user: User | null;
  ready: boolean;
  categories: Category[];
  stores: Store[];
  cart: CartItem[];
  wishlist: Product[];
  notify: (s: string) => void;
  login: () => void;
  refresh: () => Promise<void>;
  refreshCatalog: () => Promise<void>;
  add: (v: number, q?: number) => Promise<void>;
  wish: (p: Product) => Promise<void>;
};
const Context = createContext<AppState>(null!);
const useShop = () => useContext(Context);
const icons: Record<string, typeof Headphones> = {
  headphones: Headphones,
  shirt: Shirt,
  armchair: Armchair,
  sparkles: Sparkles,
  bike: Bike,
  coffee: Coffee,
};
function Loading() {
  return (
    <div className="loading">
      <Loader2 className="spin" />
      <span>Menyiapkan hal baik untukmu…</span>
    </div>
  );
}
function Empty({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <ShoppingBag size={32} />
      </div>
      <h2>{title}</h2>
      <p>{text}</p>
      {children}
    </div>
  );
}
function Badge({ status }: { status: string }) {
  return (
    <span className={`badge status-${status.toLowerCase()}`}>
      {statuses[status] || status}
    </span>
  );
}
function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const last = document.activeElement as HTMLElement;
    const bodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current
      ?.querySelector<HTMLElement>("input,button,select,textarea")
      ?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        const els = ref.current?.querySelectorAll<HTMLElement>(
          "button:not(:disabled),a,input,select,textarea",
        );
        if (!els?.length) return;
        const first = els[0],
          last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = bodyOverflow;
      document.removeEventListener("keydown", key);
      last?.focus();
    };
  }, [close]);
  return (
    <div className="overlay" onClick={close}>
      <div
        className={`modal ${wide ? "wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        ref={ref}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="Tutup" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
function AuthModal({ close }: { close: () => void }) {
  const { refresh, notify } = useShop();
  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const result = await api(
        `/auth/${mode === "forgot" ? "forgot-password" : mode}`,
        "POST",
        data,
      );
      if (mode === "forgot") {
        notify(result.message);
        setMode("login");
      } else {
        await refresh();
        notify(
          mode === "register"
            ? "Akun dibuat. Periksa email untuk verifikasi."
            : "Selamat datang kembali!",
        );
        close();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={
        mode === "login"
          ? "Senang melihatmu lagi."
          : mode === "register"
            ? "Mulai cerita belanjamu."
            : "Lupa kata sandi?"
      }
      close={close}
    >
      <p className="muted">
        {mode === "forgot"
          ? "Kami akan mengirim tautan pemulihan ke emailmu."
          : "Satu akun untuk belanja dan membangun toko impianmu."}
      </p>
      <form onSubmit={submit} className="form-stack">
        {mode === "register" && (
          <Field label="Nama lengkap">
            <input name="name" required maxLength={100} autoComplete="name" />
          </Field>
        )}
        <Field label="Email">
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="nama@email.com"
          />
        </Field>
        {mode !== "forgot" && (
          <Field label="Kata sandi">
            <input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              placeholder={
                mode === "register"
                  ? "Minimal 8 karakter, huruf dan angka"
                  : "Masukkan kata sandimu"
              }
            />
          </Field>
        )}
        {mode === "register" && (
          <Field label="Ulangi kata sandi">
            <input
              name="password_confirmation"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
            />
          </Field>
        )}
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <button className="btn primary full" disabled={busy}>
          {busy ? (
            <Loader2 className="spin" size={18} />
          ) : mode === "login" ? (
            "Masuk"
          ) : mode === "register" ? (
            "Buat akun"
          ) : (
            "Kirim tautan pemulihan"
          )}
        </button>
      </form>
      <div className="auth-links">
        {mode === "login" && (
          <button
            onClick={() => {
              setMode("forgot");
              setError("");
            }}
          >
            Lupa kata sandi?
          </button>
        )}
        <button
          onClick={() => {
            setMode(mode === "register" ? "login" : "register");
            setError("");
          }}
        >
          {mode === "register"
            ? "Sudah punya akun? Masuk"
            : "Belum punya akun? Daftar"}
        </button>
      </div>
      <div className="demo-note">
        <ShieldCheck size={17} />
        <span>
          Lingkungan lokal dengan data contoh. Akun demo dan kata sandi tersedia
          di panduan proyek.
        </span>
      </div>
    </Modal>
  );
}
function Header() {
  const { user, cart, login, categories } = useShop();
  const [q, setQ] = useState("");
  const [mobile, setMobile] = useState(false);
  const router = useRouter();
  const path = usePathname();
  useEffect(() => setMobile(false), [path]);
  return (
    <>
      <div className="announcement">
        <span>
          <Sparkles size={13} /> Ada yang baru untuk setiap harimu.
        </span>
        <Link href="/produk">
          Temukan favorit barumu <ArrowRight size={13} />
        </Link>
      </div>
      <header>
        <div className="header-inner">
          <Link href="/" className="brand" aria-label="ShopSphere beranda">
            <span className="brand-mark">
              <ShoppingBag size={23} strokeWidth={2.5} />
            </span>
            Shop<span>Sphere</span>
            <i>®</i>
          </Link>
          <form
            className="search"
            onSubmit={(e) => {
              e.preventDefault();
              router.push("/produk?q=" + encodeURIComponent(q));
            }}
          >
            <Search size={19} />
            <input
              aria-label="Cari produk"
              placeholder="Cari sesuatu yang kamu suka…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button aria-label="Cari">
              <ArrowRight size={19} />
            </button>
          </form>
          <div className="header-actions">
            <Link
              href="/wishlist"
              className="icon-btn desktop"
              aria-label="Wishlist"
            >
              <Heart size={22} />
            </Link>
            <Link
              href="/keranjang"
              className="icon-btn cart-button"
              aria-label={`Keranjang, ${cart.reduce((n, i) => n + i.quantity, 0)} item`}
            >
              <ShoppingCart size={22} />
              {cart.length > 0 && (
                <span>{cart.reduce((n, i) => n + i.quantity, 0)}</span>
              )}
            </Link>
            <span className="divider desktop" />
            {user ? (
              <Link href="/akun" className="account-button">
                <span className="avatar small">
                  {user.avatar ? (
                    <img src={user.avatar} alt={user.name} />
                  ) : (
                    user.name.charAt(0)
                  )}
                </span>
                <span className="desktop">Hai, {user.name.split(" ")[0]}</span>
              </Link>
            ) : (
              <button className="btn small primary" onClick={login}>
                Masuk <UserRound size={15} />
              </button>
            )}
            <button
              className="icon-btn mobile"
              onClick={() => setMobile(!mobile)}
              aria-label="Menu"
            >
              <Menu />
            </button>
          </div>
        </div>
        <nav className={`nav ${mobile ? "show" : ""}`}>
          <div className="nav-inner">
            <Link href="/produk" className="all-categories">
              <Menu size={16} /> Semua kategori <ChevronDown size={13} />
            </Link>
            {categories.slice(0, 5).map((c) => (
              <Link key={c.id} href={"/produk?category=" + c.slug}>
                {c.name}
              </Link>
            ))}
            <span className="nav-spacer" />
            <Link href="/buka-toko">
              <StoreIcon size={15} /> Buka toko
            </Link>
            <Link href="/akun" className="location">
              <MapPin size={15} /> Alamat pengiriman
            </Link>
          </div>
        </nav>
      </header>
    </>
  );
}
function Footer() {
  return (
    <footer>
      <div className="footer-inner">
        <div>
          <Link href="/" className="brand">
            <span className="brand-mark">
              <ShoppingBag size={21} />
            </span>
            Shop<span>Sphere</span>
          </Link>
          <p>
            Hal baik dari banyak toko.
            <br />
            Ditemukan dalam satu tempat.
          </p>
        </div>
        <div>
          <b>Jelajahi</b>
          <Link href="/produk">Semua produk</Link>
          <Link href="/toko">Toko pilihan</Link>
          <Link href="/wishlist">Wishlist kamu</Link>
        </div>
        <div>
          <b>Bersama ShopSphere</b>
          <Link href="/buka-toko">Mulai berjualan</Link>
          <Link href="/seller">Pusat penjual</Link>
          <Link href="/bantuan">Pusat bantuan</Link>
        </div>
        <div className="footer-promise">
          <ShieldCheck size={30} />
          <b>Belanja dengan tenang.</b>
          <p>
            Toko terverifikasi. Harga transparan.
            <br />
            Semua pesanan dalam genggaman.
          </p>
        </div>
      </div>
      <div className="footer-bottom">
        <span>
          © {new Date().getFullYear()} ShopSphere. Dibuat untuk keseharian yang
          lebih baik.
        </span>
        <span>
          Indonesia · IDR <span className="flag">🇮🇩</span>
        </span>
      </div>
    </footer>
  );
}
function ProductCard({ product: p }: { product: Product }) {
  const { add, wish, wishlist } = useShop();
  const [busy, setBusy] = useState(false);
  return (
    <article className="product-card">
      <div className="product-image">
        <Link href={"/produk/" + p.slug} tabIndex={-1}>
          <img src={p.images[0]} alt={p.name} loading="lazy" />
        </Link>
        {p.badge && <span className="product-badge">{p.badge}</span>}
        <button
          className={`heart-btn ${wishlist.some((w) => w.id === p.id) ? "liked" : ""}`}
          aria-label={"Wishlist " + p.name}
          onClick={() => wish(p)}
        >
          <Heart size={17} />
        </button>
      </div>
      <div className="product-info">
        <Link className="product-store" href={"/toko/" + p.store.slug}>
          <ShieldCheck size={12} />
          {p.store.name}
        </Link>
        <Link href={"/produk/" + p.slug} className="product-name">
          {p.name}
        </Link>
        <div className="price-row">
          <strong>{money(p.price)}</strong>
          {p.original_price && p.original_price > p.price && (
            <span className="discount">
              −{Math.round((1 - p.price / p.original_price) * 100)}%
            </span>
          )}
        </div>
        {p.original_price && p.original_price > p.price && (
          <del>{money(p.original_price)}</del>
        )}
        <div className="product-bottom">
          <span>
            <Star size={12} className="star" /> {Number(p.rating).toFixed(1)}{" "}
            <i>·</i>{" "}
            {p.sold >= 1000 ? (p.sold / 1000).toFixed(1) + "rb" : p.sold}{" "}
            terjual
          </span>
          <button
            aria-label={"Tambah " + p.name + " ke keranjang"}
            disabled={busy || !p.variants.some((v) => v.stock > 0)}
            onClick={async () => {
              setBusy(true);
              await add(p.variants.find((v) => v.stock > 0)!.id);
              setBusy(false);
            }}
          >
            {busy ? <Loader2 size={16} className="spin" /> : <Plus size={18} />}
          </button>
        </div>
        <div className="product-city">
          <MapPin size={11} />
          {p.store.city}
        </div>
      </div>
    </article>
  );
}
function Home() {
  const { categories, stores, notify } = useShop();
  const [products, setProducts] = useState<Product[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [category, setCategory] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setLoaded(false);
    api("/products?" + new URLSearchParams({ category }))
      .then((d) => {
        if (active) {
          setProducts(d.data.slice(0, 8));
          setError("");
        }
      })
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoaded(true));
    return () => {
      active = false;
    };
  }, [category]);
  return (
    <>
      <main className="home container">
        <div className="welcome-line">
          <span>Pilihan baik, untuk setiap hari.</span>
          <span>
            <MapPin size={13} /> Dari toko lokal di Indonesia
          </span>
        </div>
        <section className="hero-grid">
          <div className="hero">
            <img
              className="hero-photo"
              src="/products/hero.jpg"
              alt="Ruang keluarga hangat dengan furnitur pilihan"
            />
            <div className="hero-shade" />
            <div className="hero-content">
              <span className="eyebrow">
                <span /> THE EVERYDAY EDIT
              </span>
              <h1>
                Hal kecil.
                <br />
                Bahagia <em>besar.</em>
              </h1>
              <p>
                Temukan yang kamu suka, dari toko
                <br className="desktop" /> yang akan kamu cinta.
              </p>
              <Link href="/produk" className="btn dark">
                Jelajahi koleksi <ArrowUpRight size={18} />
              </Link>
              <span className="hero-bottom">
                <span className="mini-avatars">
                  <i>N</i>
                  <i>R</i>
                  <i>L</i>
                </span>{" "}
                Beragam toko. Satu ShopSphere.
              </span>
            </div>
            <div className="hero-tag">
              <span className="tag-dot" />
              <span>
                Ruang yang lebih kamu.
                <br />
                <b>Koleksi Home & Living</b>
              </span>
              <Link
                href="/produk?category=rumah"
                aria-label="Lihat Home dan Living"
              >
                <ArrowUpRight size={20} />
              </Link>
            </div>
          </div>
          <aside className="promo-card">
            <span className="eyebrow">WELCOME TO YOUR SPHERE</span>
            <h2>
              Favorit baru.
              <br />
              Harga lebih seru.
            </h2>
            <p>
              Diskon 10% untuk pilihanmu.
              <br />
              Maksimal Rp50.000.
            </p>
            <button
              className="voucher-pill"
              onClick={() => {
                navigator.clipboard
                  ?.writeText("SPHERE10")
                  .then(() => notify("Kode SPHERE10 disalin."))
                  .catch(() => notify("Gunakan kode SPHERE10 saat checkout."));
              }}
            >
              <TicketPercent size={16} /> SPHERE10 <span>Salin kode</span>
            </button>
            <Link className="promo-image" href="/produk?category=elektronik">
              <img src="/products/1.jpg" alt="Headphone wireless pilihan" />
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <div className="promo-bottom">
              Min. belanja Rp100.000 <span>✦</span>
            </div>
          </aside>
        </section>
        <div className="benefits">
          <div>
            <Truck />
            <span>
              <b>Pengiriman ke seluruh Indonesia</b>
              <small>Dari toko favorit, sampai ke pintumu.</small>
            </span>
          </div>
          <div>
            <ShieldCheck />
            <span>
              <b>Toko terverifikasi</b>
              <small>Belanja nyaman dari penjual pilihan.</small>
            </span>
          </div>
          <div>
            <ShoppingBag />
            <span>
              <b>Banyak toko, satu keranjang</b>
              <small>Lebih praktis untuk semua kebutuhan.</small>
            </span>
          </div>
        </div>
        <section className="category-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow muted">MULAI DARI YANG KAMU SUKA</span>
              <h2>Temukan duniamu.</h2>
            </div>
            <Link href="/produk" className="text-link">
              Semua kategori <ArrowRight size={17} />
            </Link>
          </div>
          <div className="category-grid">
            {categories.map((c, i) => {
              const Icon = icons[c.icon] || ShoppingBag;
              return (
                <Link
                  className={"category-tile tone-" + i}
                  key={c.id}
                  href={"/produk?category=" + c.slug}
                >
                  <span>
                    <Icon size={29} strokeWidth={1.4} />
                  </span>
                  <b>{c.name}</b>
                  <small>
                    {c.products_count} pilihan <ArrowUpRight size={11} />
                  </small>
                </Link>
              );
            })}
          </div>
        </section>
        <section className="recommendations">
          <div className="section-heading">
            <div>
              <span className="eyebrow muted">DIKURASI UNTUK KESEHARIANMU</span>
              <h2>Rasanya, ini kamu banget.</h2>
              <p>Pilihan favorit yang layak masuk wishlist kamu.</p>
            </div>
            <Link href="/produk" className="text-link">
              Lihat semua produk <ArrowRight size={17} />
            </Link>
          </div>
          <div className="filter-tabs">
            <button
              className={!category ? "active" : ""}
              onClick={() => setCategory("")}
            >
              Untuk kamu <Sparkles size={13} />
            </button>
            {categories.slice(0, 4).map((c) => (
              <button
                key={c.id}
                onClick={() => setCategory(c.slug)}
                className={category === c.slug ? "active" : ""}
              >
                {c.name}
              </button>
            ))}
          </div>
          {error ? (
            <div className="error">
              {error}
              <button onClick={() => window.location.reload()}>
                Coba lagi
              </button>
            </div>
          ) : !loaded ? (
            <Loading />
          ) : products.length ? (
            <div className="products-grid">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          ) : (
            <Empty
              title="Pilihan baru segera hadir"
              text="Belum ada produk aktif dalam kategori ini."
            />
          )}
        </section>
        <section className="seller-banner">
          <div className="seller-illustration">
            <StoreIcon size={62} strokeWidth={1.1} />
            <span>✦</span>
          </div>
          <div>
            <span className="eyebrow">
              CERITA BESAR DIMULAI DARI TOKO KECIL
            </span>
            <h2>
              Punya produk hebat?
              <br />
              Ada tempat untukmu di sini.
            </h2>
            <p>
              Bergabung bersama {stores.length} toko lokal pilihan di
              ShopSphere.
            </p>
          </div>
          <Link href="/buka-toko" className="btn dark">
            Mulai buka toko <ArrowUpRight size={18} />
          </Link>
        </section>
      </main>
    </>
  );
}
function Catalog({ storeSlug }: { storeSlug?: string }) {
  const { categories, stores } = useShop();
  const paramsString = useSearchParams().toString();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [sort, setSort] = useState("recommended");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [rating, setRating] = useState("");
  const [store, setStore] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{
    data: Product[];
    total: number;
    last_page: number;
  } | null>(null);
  const [error, setError] = useState("");
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const p = new URLSearchParams(paramsString);
    setQ(p.get("q") || "");
    setCat(p.get("category") || "");
    setPage(1);
  }, [paramsString]);
  const currentStore = stores.find((s) => s.slug === storeSlug);
  useEffect(() => {
    let active = true;
    setData(null);
    setError("");
    const params = new URLSearchParams({
      q,
      category: cat,
      sort,
      page: String(page),
    });
    if (min) params.set("min_price", min);
    if (max) params.set("max_price", max);
    if (rating) params.set("rating", rating);
    if (storeSlug && !currentStore) return;
    if (currentStore) params.set("store", String(currentStore.id));
    else if (store) params.set("store", store);
    api("/products?" + params)
      .then((d) => active && setData(d))
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [q, cat, sort, min, max, rating, store, page, currentStore, storeSlug]);
  function reset() {
    setCat("");
    setMin("");
    setMax("");
    setRating("");
    setStore("");
    setQ("");
    setPage(1);
  }
  return (
    <main className="container page">
      <div className="breadcrumbs">
        <Link href="/">Beranda</Link>
        <ChevronRight size={13} />
        <span>{currentStore?.name || "Jelajahi produk"}</span>
      </div>
      {currentStore ? (
        <section className="store-cover">
          <span className="store-avatar">
            {currentStore.logo ? (
              <img src={currentStore.logo} alt={currentStore.name} />
            ) : (
              currentStore.name.slice(0, 1)
            )}
          </span>
          <div>
            <span className="eyebrow">
              <ShieldCheck size={14} /> TOKO TERVERIFIKASI
            </span>
            <h1>{currentStore.name}</h1>
            <p>{currentStore.description}</p>
            <span>
              <MapPin size={13} /> {currentStore.city}
            </span>
          </div>
        </section>
      ) : (
        <div className="page-heading">
          <span className="eyebrow muted">TEMUKAN FAVORIT BERIKUTNYA</span>
          <h1>{q ? `Hasil pencarian “${q}”` : "Dunia pilihan, untukmu."}</h1>
          <p>Produk berkualitas dari toko lokal yang punya cerita.</p>
        </div>
      )}
      <div className="catalog-layout">
        <aside className={`filters ${mobile ? "open" : ""}`}>
          <div className="filter-head">
            <h3>
              <SlidersHorizontal size={17} /> Filter produk
            </h3>
            <button onClick={reset}>Reset</button>
          </div>
          <div>
            <h4>Kategori</h4>
            <button
              className={"filter-category " + (!cat ? "selected" : "")}
              onClick={() => {
                setCat("");
                setPage(1);
              }}
            >
              Semua kategori
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                className={
                  "filter-category " + (cat === c.slug ? "selected" : "")
                }
                onClick={() => {
                  setCat(c.slug);
                  setPage(1);
                }}
              >
                {c.name}
                <small>{c.products_count}</small>
              </button>
            ))}
          </div>
          <div>
            <h4>Rentang harga</h4>
            <Field label="Harga minimum">
              <input
                type="number"
                min={0}
                placeholder="Rp 0"
                value={min}
                onChange={(e) => {
                  setMin(e.target.value);
                  setPage(1);
                }}
              />
            </Field>
            <Field label="Harga maksimum">
              <input
                type="number"
                min={0}
                placeholder="Tanpa batas"
                value={max}
                onChange={(e) => {
                  setMax(e.target.value);
                  setPage(1);
                }}
              />
            </Field>
          </div>
          <div>
            <h4>Rating</h4>
            <label className="check-label">
              <input
                type="checkbox"
                checked={!!rating}
                onChange={(e) => {
                  setRating(e.target.checked ? "4" : "");
                  setPage(1);
                }}
              />
              <Star size={15} className="star" /> 4 ke atas
            </label>
          </div>
          {!storeSlug && (
            <div>
              <h4>Toko</h4>
              <select
                aria-label="Filter toko"
                value={store}
                onChange={(e) => {
                  setStore(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Semua toko</option>
                {stores.map((s) => (
                  <option value={s.id} key={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </aside>
        <div className="catalog-results">
          <div className="catalog-toolbar">
            <span>
              <b>{data?.total ?? "…"}</b> produk ditemukan
            </span>
            <button
              className="btn secondary small mobile"
              onClick={() => setMobile(!mobile)}
            >
              <SlidersHorizontal size={14} /> Filter
            </button>
            <select
              aria-label="Urutkan produk"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
            >
              <option value="recommended">Paling relevan</option>
              <option value="price_asc">Harga terendah</option>
              <option value="price_desc">Harga tertinggi</option>
              <option value="newest">Terbaru</option>
              <option value="rating">Rating tertinggi</option>
            </select>
          </div>
          {error ? (
            <div className="error">{error}</div>
          ) : !data ? (
            <Loading />
          ) : data.data.length ? (
            <>
              <div className="products-grid catalog-products">
                {data.data.map((p) => (
                  <ProductCard product={p} key={p.id} />
                ))}
              </div>
              {data.last_page > 1 && (
                <div className="pagination">
                  <button
                    className="icon-btn"
                    disabled={page === 1}
                    aria-label="Halaman sebelumnya"
                    onClick={() => setPage(page - 1)}
                  >
                    <ChevronLeft />
                  </button>
                  <span>
                    {page} dari {data.last_page}
                  </span>
                  <button
                    className="icon-btn"
                    disabled={page === data.last_page}
                    aria-label="Halaman berikutnya"
                    onClick={() => setPage(page + 1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              )}
            </>
          ) : (
            <Empty
              title="Belum menemukan yang pas?"
              text="Coba kata kunci lain atau sesuaikan filter."
            >
              <button className="btn primary" onClick={reset}>
                Reset filter
              </button>
            </Empty>
          )}
        </div>
      </div>
    </main>
  );
}
function ProductDetail({ slug }: { slug: string }) {
  const { add, wish, wishlist } = useShop();
  const [p, setP] = useState<Product | null>(null);
  const [v, setV] = useState<Variant | null>(null);
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState("detail");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [image, setImage] = useState(0);
  const [related, setRelated] = useState<Product[]>([]);
  useEffect(() => {
    setP(null);
    setError("");
    api<Product>("/products/" + slug)
      .then((d) => {
        setP(d);
        setV(d.variants[0]);
        setImage(0);
        setQty(1);
        api("/products?category=" + d.category.slug).then((r) =>
          setRelated(r.data.filter((x: Product) => x.id !== d.id).slice(0, 4)),
        );
      })
      .catch((e) => setError(e.message));
  }, [slug]);
  if (error)
    return (
      <main className="container page">
        <Empty title="Produk tidak tersedia" text={error}>
          <Link className="btn primary" href="/produk">
            Kembali ke katalog
          </Link>
        </Empty>
      </main>
    );
  if (!p || !v) return <Loading />;
  return (
    <main className="container page">
      <div className="breadcrumbs">
        <Link href="/">Beranda</Link>
        <ChevronRight size={13} />
        <Link href={"/produk?category=" + p.category.slug}>
          {p.category.name}
        </Link>
        <ChevronRight size={13} />
        <span>{p.name}</span>
      </div>
      <div className="detail-grid">
        <div>
          <div className="detail-photo">
            <img src={p.images[image]} alt={p.name} />
            {p.badge && <span className="product-badge">{p.badge}</span>}
          </div>
          <div className="thumbnails">
            {p.images.map((src, i) => (
              <button
                key={i}
                onClick={() => setImage(i)}
                className={image === i ? "active" : ""}
                aria-label={"Foto " + (i + 1)}
              >
                <img src={src} alt={p.name + " foto " + (i + 1)} />
              </button>
            ))}
          </div>
        </div>
        <div className="detail-info">
          <Link className="product-store" href={"/toko/" + p.store.slug}>
            <ShieldCheck size={15} />
            {p.store.name}
            <ArrowUpRight size={13} />
          </Link>
          <h1>{p.name}</h1>
          <div className="detail-rating">
            <Star size={16} className="star" />
            <b>{Number(p.rating).toFixed(1)}</b>
            <button onClick={() => setTab("reviews")}>
              ({p.review_count} ulasan)
            </button>
            <span>·</span>
            <span>{p.sold} terjual</span>
          </div>
          <div className="detail-price">
            <strong>{money(v.price)}</strong>
            {p.original_price && p.original_price > v.price && (
              <>
                <del>{money(p.original_price)}</del>
                <span className="discount">
                  Hemat {Math.round((1 - v.price / p.original_price) * 100)}%
                </span>
              </>
            )}
          </div>
          <hr />
          <div className="option-label">
            Pilihan model <b>{v.name}</b>
          </div>
          <div className="variant-options">
            {p.variants.map((x) => (
              <button
                key={x.id}
                className={v.id === x.id ? "selected" : ""}
                onClick={() => {
                  setV(x);
                  setQty(1);
                }}
              >
                {x.name}
                {v.id === x.id && <Check size={13} />}
              </button>
            ))}
          </div>
          <div className="option-label">
            Jumlah{" "}
            <span className={v.stock ? "green" : "orange"}>
              {v.stock > 0 ? "Tersedia " + v.stock + " produk" : "Stok habis"}
            </span>
          </div>
          <div className="quantity">
            <button
              disabled={qty <= 1}
              onClick={() => setQty(qty - 1)}
              aria-label="Kurangi jumlah"
            >
              <Minus size={16} />
            </button>
            <span>{qty}</span>
            <button
              disabled={qty >= Math.min(99, v.stock)}
              onClick={() => setQty(qty + 1)}
              aria-label="Tambah jumlah"
            >
              <Plus size={16} />
            </button>
          </div>
          <div className="detail-buttons">
            <button
              className="btn primary"
              disabled={!v.stock || busy}
              onClick={async () => {
                setBusy(true);
                await add(v.id, qty);
                setBusy(false);
              }}
            >
              <ShoppingBag size={19} />
              {busy ? "Menambahkan…" : "Tambah ke keranjang"}
            </button>
            <button
              className={`btn secondary ${wishlist.some((w) => w.id === p.id) ? "liked" : ""}`}
              onClick={() => wish(p)}
              aria-label="Simpan ke wishlist"
            >
              <Heart size={20} />
            </button>
          </div>
          <div className="detail-trust">
            <span>
              <ShieldCheck size={18} /> Produk dari toko terverifikasi
            </span>
            <span>
              <Truck size={18} /> Dikirim dari {p.store.city}
            </span>
            <span>
              <Package size={18} /> Berat produk {p.weight} gram
            </span>
          </div>
        </div>
      </div>
      <div className="detail-tabs">
        <button
          className={tab === "detail" ? "active" : ""}
          onClick={() => setTab("detail")}
        >
          Tentang produk
        </button>
        <button
          className={tab === "reviews" ? "active" : ""}
          onClick={() => setTab("reviews")}
        >
          Ulasan pembeli ({p.review_count})
        </button>
      </div>
      {tab === "detail" ? (
        <div className="description">
          <h3>Detail yang membuat perbedaan.</h3>
          <p>{p.description}</p>
          <dl>
            <div>
              <dt>Merek</dt>
              <dd>{p.brand || "—"}</dd>
            </div>
            <div>
              <dt>Kategori</dt>
              <dd>{p.category.name}</dd>
            </div>
            <div>
              <dt>SKU</dt>
              <dd>{v.sku}</dd>
            </div>
          </dl>
        </div>
      ) : (
        <div className="review-list">
          {p.reviews?.length ? (
            p.reviews.map((r) => (
              <article key={r.id}>
                <div className="row">
                  <span className="avatar small">{r.user.name[0]}</span>
                  <b>{r.user.name}</b>
                  <span className="verified">
                    <CheckCircle2 size={13} /> Pembelian terverifikasi
                  </span>
                  <small>{date(r.created_at)}</small>
                </div>
                <p className="stars">
                  {"★".repeat(r.rating)}
                  {"☆".repeat(5 - r.rating)}
                </p>
                <p>{r.comment}</p>
              </article>
            ))
          ) : (
            <Empty
              title="Jadi yang pertama berbagi cerita"
              text="Ulasan dapat ditulis setelah pesanan diterima."
            />
          )}
        </div>
      )}
      {related.length > 0 && (
        <section className="related">
          <div className="section-heading">
            <h2>Mungkin kamu juga suka.</h2>
            <Link
              href={"/produk?category=" + p.category.slug}
              className="text-link"
            >
              Jelajahi lagi <ArrowRight size={16} />
            </Link>
          </div>
          <div className="products-grid">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
function Protected({ children }: { children: React.ReactNode }) {
  const { user, ready, login } = useShop();
  if (!ready) return <Loading />;
  if (!user)
    return (
      <main className="container page">
        <Empty
          title="Ruangmu menunggu."
          text="Masuk untuk melanjutkan dan menyimpan semua favoritmu."
        >
          <button className="btn primary" onClick={login}>
            Masuk ke akun
          </button>
        </Empty>
      </main>
    );
  return <>{children}</>;
}
function Wishlist() {
  const { wishlist } = useShop();
  return (
    <main className="container page">
      <div className="page-heading">
        <span className="eyebrow muted">SIMPAN SEKARANG, SUKA SELAMANYA</span>
        <h1>Wishlist kamu.</h1>
        <p>{wishlist.length} produk yang menarik perhatianmu.</p>
      </div>
      {wishlist.length ? (
        <div className="products-grid">
          {wishlist.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      ) : (
        <Empty
          title="Beri tempat untuk favoritmu"
          text="Ketuk ikon hati pada produk yang kamu suka."
        >
          <Link href="/produk" className="btn primary">
            Temukan favorit
          </Link>
        </Empty>
      )}
    </main>
  );
}
function Cart() {
  const { cart, refresh, notify } = useShop();
  const [busy, setBusy] = useState(false);
  const groups = Object.groupBy(cart, (i) =>
    String(i.variant.product.store.id),
  );
  const subtotal = cart.reduce((n, i) => n + i.quantity * i.variant.price, 0);
  async function update(id: number, q?: number) {
    setBusy(true);
    try {
      await api(
        "/cart/items/" + id,
        q ? "PATCH" : "DELETE",
        q ? { quantity: q } : undefined,
      );
      await refresh();
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="container page">
      <div className="page-heading">
        <span className="eyebrow muted">BANYAK TOKO, SATU KERANJANG</span>
        <h1>Pilihan baikmu.</h1>
        <p>
          {cart.reduce((n, i) => n + i.quantity, 0)} produk dari{" "}
          {Object.keys(groups).length} toko.
        </p>
      </div>
      {cart.length ? (
        <div className="checkout-layout">
          <div className="cart-groups">
            {Object.values(groups).map(
              (items) =>
                items && (
                  <section
                    className="panel cart-group"
                    key={items[0].variant.product.store.id}
                  >
                    <div className="cart-store">
                      <StoreIcon size={18} />
                      <Link
                        href={"/toko/" + items[0].variant.product.store.slug}
                      >
                        {items[0].variant.product.store.name}
                      </Link>
                      <ShieldCheck size={15} className="green" />
                      <span>{items[0].variant.product.store.city}</span>
                    </div>
                    {items.map((i) => (
                      <div className="cart-line" key={i.id}>
                        <Link href={"/produk/" + i.variant.product.slug}>
                          <img
                            src={i.variant.product.images[0]}
                            alt={i.variant.product.name}
                          />
                        </Link>
                        <div className="cart-line-info">
                          <Link href={"/produk/" + i.variant.product.slug}>
                            <b>{i.variant.product.name}</b>
                          </Link>
                          <span>{i.variant.name}</span>
                          <strong>{money(i.variant.price)}</strong>
                          {i.unit_price !== i.variant.price && (
                            <small className="orange">
                              Harga diperbarui dari {money(i.unit_price)}
                            </small>
                          )}
                          {i.variant.stock < i.quantity && (
                            <small className="orange">
                              Stok tidak mencukupi. Sesuaikan jumlah.
                            </small>
                          )}
                        </div>
                        <div className="cart-line-controls">
                          <button
                            className="icon-btn"
                            disabled={busy}
                            onClick={() => update(i.id)}
                            aria-label={"Hapus " + i.variant.product.name}
                          >
                            <Trash2 size={16} />
                          </button>
                          <div className="quantity small">
                            <button
                              disabled={busy || i.quantity === 1}
                              onClick={() => update(i.id, i.quantity - 1)}
                              aria-label="Kurangi jumlah"
                            >
                              <Minus size={13} />
                            </button>
                            <span>{i.quantity}</span>
                            <button
                              disabled={
                                busy ||
                                i.quantity >= Math.min(99, i.variant.stock)
                              }
                              onClick={() => update(i.id, i.quantity + 1)}
                              aria-label="Tambah jumlah"
                            >
                              <Plus size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </section>
                ),
            )}
            <Link href="/produk" className="text-link">
              <ChevronLeft size={16} /> Lanjut menemukan hal baik
            </Link>
          </div>
          <aside className="panel order-summary">
            <h3>Ringkasan belanja</h3>
            <div className="summary-row">
              <span>Subtotal produk</span>
              <b>{money(subtotal)}</b>
            </div>
            <div className="summary-row">
              <span>Ongkos kirim</span>
              <small>Dihitung saat checkout</small>
            </div>
            <hr />
            <div className="summary-row total">
              <b>Subtotal</b>
              <strong>{money(subtotal)}</strong>
            </div>
            <Link href="/checkout" className="btn primary full">
              Lanjut checkout <ArrowRight size={17} />
            </Link>
            <p className="secure-note">
              <ShieldCheck size={14} /> Harga dan stok divalidasi saat checkout.
            </p>
          </aside>
        </div>
      ) : (
        <Empty
          title="Keranjangmu masih kosong"
          text="Ada banyak hal baik menunggu untuk ditemukan."
        >
          <Link href="/produk" className="btn primary">
            Mulai belanja <ArrowRight size={16} />
          </Link>
        </Empty>
      )}
    </main>
  );
}
type Quote = {
  groups: {
    store: Store;
    items: {
      name: string;
      quantity: number;
      unit_price: number;
      image: string;
      price_changed: boolean;
    }[];
    subtotal: number;
    shipping: number;
    service: string;
  }[];
  subtotal: number;
  shipping_total: number;
  discount: number;
  total: number;
};
function Checkout() {
  const { user, cart, refresh, notify } = useShop();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [address, setAddress] = useState("");
  const [shipping, setShipping] = useState<Record<number, string>>({});
  const [voucher, setVoucher] = useState("");
  const [applied, setApplied] = useState("");
  const [method, setMethod] = useState("virtual_account");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [newAddress, setNewAddress] = useState(false);
  const [reload, setReload] = useState(0);
  const key = useRef("");
  const router = useRouter();
  useEffect(() => {
    api<Address[]>("/me/addresses")
      .then((a) => {
        setAddresses(a);
        setAddress((x) => x || String(a[0]?.id || ""));
      })
      .catch((e) => setError(e.message));
  }, [reload]);
  useEffect(() => {
    let active = true;
    setQuote(null);
    if (!address || !cart.length) return;
    setError("");
    api<Quote>("/checkout/quote", "POST", {
      address_id: Number(address),
      shipping,
      voucher: applied || null,
    })
      .then((q) => {
        if (active) {
          setQuote(q);
          key.current = crypto.randomUUID();
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [address, shipping, applied, cart]);
  async function pay() {
    if (!quote) return;
    setBusy(true);
    setError("");
    try {
      const o = await api<Order>(
        "/checkout",
        "POST",
        {
          address_id: Number(address),
          shipping,
          voucher: applied || null,
          method,
          expected_total: quote.total,
        },
        { "Idempotency-Key": key.current },
      );
      await refresh();
      notify("Pesanan dibuat. Silakan selesaikan pembayaran.");
      router.push("/pesanan?pay=" + o.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!cart.length)
    return (
      <main className="container page">
        <Empty
          title="Keranjang belum terisi"
          text="Tambahkan produk sebelum checkout."
        >
          <Link href="/produk" className="btn primary">
            Jelajahi produk
          </Link>
        </Empty>
      </main>
    );
  return (
    <main className="container page">
      <div className="breadcrumbs">
        <Link href="/keranjang">Keranjang</Link>
        <ChevronRight size={13} />
        <span>Checkout</span>
      </div>
      <div className="page-heading">
        <span className="eyebrow muted">TINGGAL SELANGKAH LAGI</span>
        <h1>Selesaikan pilihanmu.</h1>
      </div>
      {!user?.email_verified_at && (
        <div className="notice">
          <Mail size={20} />
          <span>Verifikasi email diperlukan untuk checkout.</span>
          <button
            className="text-link"
            onClick={() =>
              api("/auth/resend-verification", "POST")
                .then((r) => notify(r.message))
                .catch((e) => notify(e.message))
            }
          >
            Kirim email verifikasi
          </button>
        </div>
      )}
      <div className="checkout-layout">
        <div className="form-stack">
          <section className="panel">
            <div className="panel-title">
              <h3>
                <MapPin size={18} /> Alamat tujuan
              </h3>
              <button className="text-link" onClick={() => setNewAddress(true)}>
                + Alamat baru
              </button>
            </div>
            {addresses.length ? (
              addresses.map((a) => (
                <label
                  key={a.id}
                  className={
                    "address-option " +
                    (address === String(a.id) ? "selected" : "")
                  }
                >
                  <input
                    type="radio"
                    name="address"
                    checked={address === String(a.id)}
                    onChange={() => setAddress(String(a.id))}
                  />
                  <span>
                    <b>
                      {a.recipient} <small>{a.label}</small>
                    </b>
                    <p>{a.phone}</p>
                    <p>
                      {a.detail}, {a.district}, {a.city}, {a.province}{" "}
                      {a.postal_code}
                    </p>
                  </span>
                </label>
              ))
            ) : (
              <p className="muted">
                Tambahkan alamat pengiriman untuk melanjutkan.
              </p>
            )}
          </section>
          {quote?.groups.map((g) => (
            <section className="panel" key={g.store.id}>
              <div className="panel-title">
                <h3>
                  <StoreIcon size={17} />
                  {g.store.name}
                </h3>
                <span className="muted">{g.store.city}</span>
              </div>
              {g.items.map((i, n) => (
                <div className="checkout-item" key={n}>
                  <img src={i.image} alt={i.name} />
                  <div>
                    <b>{i.name}</b>
                    <span>
                      {i.quantity} × {money(i.unit_price)}
                    </span>
                    {i.price_changed && (
                      <small className="orange">
                        Harga terbaru diterapkan.
                      </small>
                    )}
                  </div>
                  <strong>{money(i.quantity * i.unit_price)}</strong>
                </div>
              ))}
              <Field label="Pengiriman (simulasi ongkir)">
                <select
                  value={shipping[g.store.id] || "regular"}
                  onChange={(e) =>
                    setShipping({ ...shipping, [g.store.id]: e.target.value })
                  }
                >
                  <option value="regular">Reguler · estimasi 2–4 hari</option>
                  <option value="express">Express · estimasi 1–2 hari</option>
                </select>
              </Field>
              <div className="summary-row">
                <span>Ongkir {g.store.name}</span>
                <b>{money(g.shipping)}</b>
              </div>
            </section>
          ))}
          <section className="panel">
            <h3>
              <CreditCard size={18} /> Metode pembayaran
            </h3>
            <p className="muted">
              Mode sandbox — tidak ada uang nyata yang ditransfer.
            </p>
            <div className="payment-methods">
              {[
                [
                  "virtual_account",
                  "Virtual account",
                  "Transfer melalui rekening virtual",
                ],
                ["qris", "QRIS", "Simulasi pembayaran QR"],
                ["bank_transfer", "Transfer bank", "Simulasi transfer manual"],
              ].map(([value, label, desc]) => (
                <label
                  className={
                    "payment-option " + (method === value ? "selected" : "")
                  }
                  key={value}
                >
                  <input
                    type="radio"
                    name="method"
                    checked={method === value}
                    onChange={() => setMethod(value)}
                  />
                  <span>
                    <b>{label}</b>
                    <small>{desc}</small>
                  </span>
                  <CreditCard size={20} />
                </label>
              ))}
            </div>
          </section>
        </div>
        <aside className="panel order-summary">
          <h3>Ringkasan pembayaran</h3>
          <form
            className="voucher-input"
            onSubmit={(e) => {
              e.preventDefault();
              setApplied(voucher.trim().toUpperCase());
            }}
          >
            <TicketPercent size={18} />
            <input
              value={voucher}
              onChange={(e) => setVoucher(e.target.value)}
              placeholder="Kode voucher"
              aria-label="Kode voucher"
            />
            <button type="submit">Pakai</button>
          </form>
          {applied && (
            <div className="applied-voucher">
              <span>{applied}</span>
              <button
                aria-label="Hapus voucher"
                onClick={() => {
                  setApplied("");
                  setVoucher("");
                }}
              >
                <X size={14} />
              </button>
            </div>
          )}
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          {quote ? (
            <>
              <div className="summary-row">
                <span>Subtotal</span>
                <b>{money(quote.subtotal)}</b>
              </div>
              <div className="summary-row">
                <span>Ongkos kirim ({quote.groups.length} toko)</span>
                <b>{money(quote.shipping_total)}</b>
              </div>
              <div className="summary-row green">
                <span>Diskon voucher</span>
                <b>−{money(quote.discount)}</b>
              </div>
              <hr />
              <div className="summary-row total">
                <b>Total pembayaran</b>
                <strong>{money(quote.total)}</strong>
              </div>
            </>
          ) : (
            <p className="muted">
              {address
                ? "Menunggu perhitungan biaya yang valid."
                : "Pilih alamat untuk menghitung total."}
            </p>
          )}
          <button
            className="btn primary full"
            disabled={!quote || busy || !user?.email_verified_at}
            onClick={pay}
          >
            {busy ? (
              <Loader2 className="spin" size={18} />
            ) : (
              <ShieldCheck size={18} />
            )}{" "}
            Buat pesanan
          </button>
          <p className="secure-note">
            Stok direservasi selama 30 menit.
            <br />
            Satu pembayaran untuk seluruh toko.
          </p>
        </aside>
      </div>
      {newAddress && (
        <AddressModal
          close={() => setNewAddress(false)}
          saved={() => {
            setNewAddress(false);
            setReload(reload + 1);
          }}
        />
      )}
    </main>
  );
}
function AddressModal({
  close,
  saved,
  address,
}: {
  close: () => void;
  saved: () => void;
  address?: Address;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={address ? "Ubah alamat" : "Alamat baru"} close={close}>
      <form
        className="form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const d = Object.fromEntries(new FormData(e.currentTarget));
            await api(
              "/me/addresses" + (address ? "/" + address.id : ""),
              address ? "PATCH" : "POST",
              { ...d, is_default: d.is_default === "on" },
            );
            saved();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="form-grid">
          {[
            ["label", "Label alamat", "Rumah"],
            ["recipient", "Nama penerima", "Nama lengkap"],
            ["phone", "Nomor telepon", "08…"],
            ["province", "Provinsi", "DKI Jakarta"],
            ["city", "Kota / kabupaten", "Jakarta"],
            ["district", "Kecamatan", "Kebayoran Baru"],
            ["postal_code", "Kode pos", "12160"],
          ].map(([key, label, placeholder]) => (
            <Field key={key} label={label}>
              <input
                name={key}
                required
                maxLength={key === "postal_code" ? 5 : 100}
                pattern={key === "postal_code" ? "[0-9]{5}" : undefined}
                placeholder={placeholder}
                defaultValue={String(address?.[key as keyof Address] || "")}
              />
            </Field>
          ))}
        </div>
        <Field label="Detail alamat">
          <textarea
            name="detail"
            required
            maxLength={1000}
            defaultValue={address?.detail}
            placeholder="Jalan, nomor rumah, RT/RW, patokan"
          />
        </Field>
        <label className="check-label">
          <input
            name="is_default"
            type="checkbox"
            defaultChecked={address?.is_default}
          />{" "}
          Jadikan alamat utama
        </label>
        {error && <div className="error">{error}</div>}
        <button disabled={busy} className="btn primary full">
          {busy ? "Menyimpan…" : "Simpan alamat"}
        </button>
      </form>
    </Modal>
  );
}
function Orders() {
  const { notify } = useShop();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [pay, setPay] = useState<Order | null>(null);
  const [detail, setDetail] = useState<SellerOrder | null>(null);
  const [review, setReview] = useState<{
    item: any;
    order: SellerOrder;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const d = await api<Order[]>("/orders");
      setOrders(d);
      const id = new URLSearchParams(window.location.search).get("pay");
      if (id) {
        setPay(d.find((o) => o.id === Number(id)) || null);
        window.history.replaceState(null, "", "/pesanan");
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  async function action(url: string, body?: unknown) {
    setBusy(true);
    try {
      await api(url, "POST", body);
      await load();
      setPay(null);
      notify("Pesanan berhasil diperbarui.");
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="container page">
      <div className="page-heading">
        <span className="eyebrow muted">SETIAP PILIHAN PUNYA PERJALANAN</span>
        <h1>Pesanan kamu.</h1>
        <p>Pantau setiap paket dari masing-masing toko.</p>
      </div>
      <div className="filter-tabs">
        {[
          ["all", "Semua"],
          ["AWAITING_PAYMENT", "Belum dibayar"],
          ["active", "Sedang berjalan"],
          ["COMPLETED", "Selesai"],
          ["CANCELLED", "Dibatalkan"],
        ].map(([v, l]) => (
          <button
            className={filter === v ? "active" : ""}
            key={v}
            onClick={() => setFilter(v)}
          >
            {l}
          </button>
        ))}
      </div>
      {error ? (
        <div className="error">{error}</div>
      ) : !orders ? (
        <Loading />
      ) : !orders.filter(
          (o) =>
            filter === "all" ||
            (filter === "active"
              ? !["COMPLETED", "CANCELLED", "AWAITING_PAYMENT"].includes(
                  o.status,
                )
              : o.status === filter),
        ).length ? (
        <Empty
          title="Belum ada pesanan di sini"
          text="Pilihan berikutnya mungkin akan jadi favoritmu."
        >
          <Link href="/produk" className="btn primary">
            Jelajahi produk
          </Link>
        </Empty>
      ) : (
        <div className="order-list">
          {orders
            .filter(
              (o) =>
                filter === "all" ||
                (filter === "active"
                  ? !["COMPLETED", "CANCELLED", "AWAITING_PAYMENT"].includes(
                      o.status,
                    )
                  : o.status === filter),
            )
            .map((o) => (
              <section className="panel order-card" key={o.id}>
                <div className="order-top">
                  <span>
                    <ShoppingBag size={17} />
                    <b>{o.number}</b>
                    <small>{date(o.created_at)}</small>
                  </span>
                  <Badge status={o.status} />
                </div>
                {o.seller_orders.map((so) => (
                  <div className="seller-order" key={so.id}>
                    <div className="panel-title">
                      <h4>
                        <StoreIcon size={15} />
                        {so.store.name}
                      </h4>
                      <Badge status={so.status} />
                    </div>
                    {so.items.map((i) => (
                      <div className="checkout-item" key={i.id}>
                        <img src={i.image} alt={i.name} />
                        <div>
                          <b>{i.name}</b>
                          <span>
                            {Object.values(i.variant || {}).join(" · ")} ·{" "}
                            {i.quantity} barang
                          </span>
                        </div>
                        <strong>{money(i.unit_price * i.quantity)}</strong>
                        {so.status === "COMPLETED" && !i.review && (
                          <button
                            className="btn secondary small"
                            onClick={() => setReview({ item: i, order: so })}
                          >
                            Tulis ulasan
                          </button>
                        )}
                      </div>
                    ))}
                    <div className="order-shipping">
                      <span>
                        <Truck size={14} />{" "}
                        {so.shipping_service === "express"
                          ? "Express"
                          : "Reguler"}{" "}
                        · {money(so.shipping)}
                        {so.tracking_number && " · " + so.tracking_number}
                      </span>
                      <div className="row">
                        <button
                          className="text-link"
                          onClick={() => setDetail(so)}
                        >
                          Lacak pesanan
                        </button>
                        {["SHIPPED", "DELIVERED"].includes(so.status) && (
                          <button
                            disabled={busy}
                            className="btn primary small"
                            onClick={() =>
                              action("/seller-orders/" + so.id + "/complete")
                            }
                          >
                            Pesanan diterima
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                <div className="order-total">
                  <span>
                    Total pembayaran <b>{money(o.total)}</b>
                    {o.discount > 0 && (
                      <small className="green">
                        Termasuk diskon {money(o.discount)}
                      </small>
                    )}
                  </span>
                  {o.payment.status === "PENDING" ? (
                    <div className="row">
                      <button
                        className="btn secondary small"
                        disabled={busy}
                        onClick={() =>
                          action("/orders/" + o.id + "/cancel", {
                            reason:
                              "Dibatalkan oleh pelanggan sebelum pembayaran.",
                          })
                        }
                      >
                        Batalkan
                      </button>
                      <button
                        className="btn primary small"
                        onClick={() => setPay(o)}
                      >
                        Bayar sekarang <ArrowRight size={15} />
                      </button>
                    </div>
                  ) : (
                    <span className="muted">
                      {o.payment.reference} ·{" "}
                      {statuses[o.payment.status] || o.payment.status}
                    </span>
                  )}
                </div>
              </section>
            ))}
        </div>
      )}
      {pay && (
        <Modal title="Selesaikan pembayaran" close={() => setPay(null)}>
          <div className="payment-instructions">
            <span className="payment-symbol">
              <CreditCard size={30} />
            </span>
            <h3>{money(pay.total)}</h3>
            <p>
              Referensi: <b>{pay.payment.reference}</b>
            </p>
            <p>Metode: {pay.payment.method.replaceAll("_", " ")}</p>
            <div className="notice">
              <Clock3 size={18} />
              <span>
                Batas waktu: {new Date(pay.expires_at).toLocaleString("id-ID")}
              </span>
            </div>
            <p className="muted">
              Ini adalah pembayaran sandbox. Tombol di bawah mengirim webhook
              bertanda tangan melalui backend untuk menguji alur pembayaran.
              Tidak ada pembayaran nyata.
            </p>
            <button
              disabled={busy}
              className="btn primary full"
              onClick={() =>
                action("/payments/" + pay.payment.id + "/simulate")
              }
            >
              {busy ? "Memverifikasi…" : "Simulasikan pembayaran berhasil"}
            </button>
            <small>
              Status terkonfirmasi setelah webhook diverifikasi backend.
            </small>
          </div>
        </Modal>
      )}
      {detail && (
        <Modal title="Perjalanan pesanan" close={() => setDetail(null)}>
          <p>
            <b>{detail.store.name}</b> · {detail.number}
          </p>
          <p className="muted">
            Resi: {detail.tracking_number || "Belum tersedia"}
          </p>
          <div className="timeline">
            {detail.history.map((h, i) => (
              <div key={i}>
                <CheckCircle2 size={18} />
                <span>
                  <b>{statuses[h.status] || h.status}</b>
                  <small>{new Date(h.at).toLocaleString("id-ID")}</small>
                  {h.reason && <small>{h.reason}</small>}
                </span>
              </div>
            ))}
          </div>
        </Modal>
      )}
      {review && (
        <Modal title="Bagaimana pengalamanmu?" close={() => setReview(null)}>
          <p>{review.item.name}</p>
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const d = Object.fromEntries(new FormData(e.currentTarget));
              setBusy(true);
              try {
                await api(
                  "/products/" + review.item.product_id + "/reviews",
                  "POST",
                  {
                    ...d,
                    rating: Number(d.rating),
                    order_item_id: review.item.id,
                  },
                );
                notify("Terima kasih sudah berbagi cerita.");
                setReview(null);
              } catch (e) {
                notify((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Field label="Rating">
              <select name="rating" defaultValue="5">
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {"★".repeat(n)} — {n} bintang
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Cerita pengalamanmu">
              <textarea
                name="comment"
                required
                minLength={5}
                maxLength={2000}
              />
            </Field>
            <button className="btn primary" disabled={busy}>
              Kirim ulasan
            </button>
          </form>
        </Modal>
      )}
    </main>
  );
}
function Account() {
  const { user, refresh, notify } = useShop();
  const router = useRouter();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [edit, setEdit] = useState<Address | null | undefined>();
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    api<Address[]>("/me/addresses")
      .then(setAddresses)
      .catch((e) => notify(e.message));
    api("/notifications")
      .then(setNotifications)
      .catch((e) => notify(e.message));
  }, [notify]);
  useEffect(load, [load]);
  return (
    <main className="container page">
      <div className="page-heading">
        <span className="eyebrow muted">SELAMAT DATANG DI RUANGMU</span>
        <h1>Hai, {user?.name.split(" ")[0]}.</h1>
        <p>Semua yang kamu butuhkan, dalam satu tempat.</p>
      </div>
      <div className="account-layout">
        <aside className="panel account-menu">
          <span className="avatar">
            {user?.avatar ? (
              <img src={user.avatar} alt={user.name} />
            ) : (
              user?.name[0]
            )}
          </span>
          <h3>{user?.name}</h3>
          <p>{user?.email}</p>
          <Link href="/pesanan">
            <Package size={18} /> Pesanan saya <ChevronRight size={15} />
          </Link>
          <Link href="/wishlist">
            <Heart size={18} /> Wishlist <ChevronRight size={15} />
          </Link>
          <Link href="/buka-toko">
            <StoreIcon size={18} /> {user?.store ? "Status toko" : "Buka toko"}{" "}
            <ChevronRight size={15} />
          </Link>
          {user?.store?.status === "ACTIVE" && (
            <Link href="/seller">
              <LayoutDashboard size={18} /> Dashboard penjual
            </Link>
          )}
          {user?.role === "admin" && (
            <Link href="/admin">
              <ShieldCheck size={18} /> Dashboard admin
            </Link>
          )}
          <button
            onClick={async () => {
              await api("/auth/logout", "POST");
              await refresh();
              router.push("/");
              notify("Berhasil keluar dari akun.");
            }}
          >
            <LogOut size={18} /> Keluar
          </button>
        </aside>
        <div className="form-stack">
          <section className="panel">
            <div className="panel-title">
              <h3>Profil saya</h3>
              <span
                className={
                  "badge " +
                  (user?.email_verified_at ? "status-active" : "status-pending")
                }
              >
                {user?.email_verified_at
                  ? "Email terverifikasi"
                  : "Belum terverifikasi"}
              </span>
            </div>
            <form
              className="form-stack"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                try {
                  await api(
                    "/me",
                    "PATCH",
                    Object.fromEntries(new FormData(e.currentTarget)),
                  );
                  await refresh();
                  notify("Profil berhasil diperbarui.");
                } catch (e) {
                  notify((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <div className="form-grid">
                <Field label="Nama lengkap">
                  <input
                    name="name"
                    required
                    maxLength={100}
                    defaultValue={user?.name}
                  />
                </Field>
                <Field label="Nomor telepon">
                  <input
                    name="phone"
                    maxLength={30}
                    defaultValue={user?.phone}
                  />
                </Field>
              </div>
              <Field label="URL foto profil (HTTPS, opsional)">
                <input name="avatar" type="url" defaultValue={user?.avatar} />
              </Field>
              <div>
                <button disabled={busy} className="btn primary small">
                  Simpan perubahan
                </button>
              </div>
            </form>
            {!user?.email_verified_at && (
              <button
                className="text-link"
                onClick={() =>
                  api("/auth/resend-verification", "POST")
                    .then((d) => notify(d.message))
                    .catch((e) => notify(e.message))
                }
              >
                Kirim ulang email verifikasi
              </button>
            )}
          </section>
          <section className="panel">
            <div className="panel-title">
              <h3>Alamat pengiriman</h3>
              <button className="text-link" onClick={() => setEdit(null)}>
                + Alamat baru
              </button>
            </div>
            {addresses.map((a) => (
              <div className="saved-address" key={a.id}>
                <div>
                  <b>
                    {a.label}{" "}
                    {a.is_default && (
                      <span className="badge status-active">Utama</span>
                    )}
                  </b>
                  <p>
                    {a.recipient} · {a.phone}
                  </p>
                  <p className="muted">
                    {a.detail}, {a.district}, {a.city}, {a.province},{" "}
                    {a.postal_code}
                  </p>
                </div>
                <div className="row">
                  <button
                    aria-label="Ubah alamat"
                    className="icon-btn"
                    onClick={() => setEdit(a)}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    aria-label="Hapus alamat"
                    className="icon-btn"
                    onClick={() =>
                      api("/me/addresses/" + a.id, "DELETE")
                        .then(() => {
                          load();
                          notify("Alamat dihapus.");
                        })
                        .catch((e) => notify(e.message))
                    }
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
            {!addresses.length && (
              <p className="muted">Belum ada alamat tersimpan.</p>
            )}
          </section>
          <section className="panel">
            <div className="panel-title">
              <h3>
                <Bell size={18} /> Kabar untukmu
              </h3>
              <button
                className="text-link"
                onClick={() =>
                  api("/notifications/read", "PATCH")
                    .then(load)
                    .catch((e) => notify(e.message))
                }
              >
                Tandai dibaca
              </button>
            </div>
            {notifications.length ? (
              notifications.slice(0, 8).map((n) => (
                <div
                  className={"notification " + (!n.read_at ? "unread" : "")}
                  key={n.id}
                >
                  <span />
                  <div>
                    <b>{n.title}</b>
                    <p>{n.message}</p>
                    <small>{date(n.created_at)}</small>
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">
                Notifikasi transaksimu akan muncul di sini.
              </p>
            )}
          </section>
        </div>
      </div>
      {edit !== undefined && (
        <AddressModal
          address={edit || undefined}
          close={() => setEdit(undefined)}
          saved={() => {
            setEdit(undefined);
            load();
            notify("Alamat tersimpan.");
          }}
        />
      )}
    </main>
  );
}
function OpenStore() {
  const { user, notify, refresh } = useShop();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const s = user?.store;
  return (
    <main className="container page">
      <div className="open-store-intro">
        <span className="eyebrow muted">DARI IDE KECIL, JADI CERITA BESAR</span>
        <h1>Tokomu. Peluang barumu.</h1>
        <p>Jangkau lebih banyak orang dengan produk yang kamu banggakan.</p>
        <div className="row">
          <span>
            <CheckCircle2 size={16} /> Mudah dikelola
          </span>
          <span>
            <CheckCircle2 size={16} /> Komisi transparan
          </span>
          <span>
            <CheckCircle2 size={16} /> Bertumbuh bersama
          </span>
        </div>
      </div>
      {s && (
        <section className="panel application-status">
          <StoreIcon size={30} />
          <div>
            <h3>{s.name}</h3>
            <Badge status={s.status} />
            {s.reason && <p>{s.reason}</p>}
          </div>
          {s.status === "ACTIVE" && (
            <Link href="/seller" className="btn primary">
              Buka dashboard <ArrowRight size={16} />
            </Link>
          )}
        </section>
      )}
      {(!s || s.status === "REJECTED") && (
        <section className="panel application-form">
          <h2>Kenalkan toko impianmu.</h2>
          <p className="muted">
            Tim kami akan meninjau informasi dan dokumen verifikasi toko.
          </p>
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              try {
                await api(
                  "/seller/store-applications",
                  "POST",
                  new FormData(e.currentTarget),
                );
                await refresh();
                notify(
                  "Pengajuan toko terkirim. Tunggu peninjauan administrator.",
                );
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Field label="Nama toko">
              <input
                name="name"
                defaultValue={s?.name}
                required
                maxLength={100}
              />
            </Field>
            <Field label="Deskripsi toko">
              <textarea
                name="description"
                defaultValue={s?.description}
                required
                minLength={20}
                maxLength={2000}
              />
            </Field>
            <div className="form-grid">
              <Field label="Kota asal pengiriman">
                <input
                  name="city"
                  defaultValue={s?.city}
                  required
                  maxLength={100}
                />
              </Field>
              <Field label="Nomor telepon toko">
                <input
                  name="phone"
                  defaultValue={s?.phone}
                  required
                  maxLength={25}
                />
              </Field>
            </div>
            <Field label="Alamat operasional">
              <textarea
                name="address"
                defaultValue={s?.address}
                required
                maxLength={1000}
              />
            </Field>
            <Field label="Dokumen verifikasi (PDF, JPG, PNG; maks. 5 MB)">
              <input
                name="document"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                required
              />
            </Field>
            <div className="form-grid">
              <Field label="Logo toko (opsional, maks. 5 MB)">
                <input
                  name="logo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                />
              </Field>
              <Field label="Banner toko (opsional, maks. 5 MB)">
                <input
                  name="banner"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                />
              </Field>
            </div>
            <p className="secure-note">
              <ShieldCheck size={15} /> Dokumen disimpan privat dan hanya dapat
              ditinjau administrator.
            </p>
            {error && <div className="error">{error}</div>}
            <button disabled={busy} className="btn primary">
              {busy ? "Mengirim…" : "Ajukan pembukaan toko"}
              <ArrowRight size={17} />
            </button>
          </form>
        </section>
      )}
    </main>
  );
}
function Stores() {
  const { stores } = useShop();
  return (
    <main className="container page">
      <div className="page-heading">
        <span className="eyebrow muted">KENALI ORANG DI BALIK PILIHANMU</span>
        <h1>Toko lokal, cerita hebat.</h1>
        <p>Temukan pilihan yang dikurasi oleh penjual terverifikasi.</p>
      </div>
      <div className="store-grid">
        {stores.map((s, i) => (
          <Link
            href={"/toko/" + s.slug}
            className={"store-card tone-" + i}
            key={s.id}
          >
            <span className="store-avatar">
              {s.logo ? <img src={s.logo} alt={s.name} /> : s.name[0]}
            </span>
            <ShieldCheck className="store-check" size={19} />
            <h2>{s.name}</h2>
            <p>{s.description}</p>
            <div>
              <span>
                <MapPin size={13} />
                {s.city}
              </span>
              <span>
                Lihat toko <ArrowUpRight size={16} />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
function Help() {
  const { user, login, notify } = useShop();
  const [busy, setBusy] = useState(false);
  return (
    <main className="container page">
      <div className="page-heading">
        <span className="eyebrow muted">KAMI ADA UNTUKMU</span>
        <h1>Ada yang bisa dibantu?</h1>
        <p>Jawaban sederhana untuk perjalanan belanja yang nyaman.</p>
      </div>
      <div className="help-grid">
        <div className="faq">
          {[
            [
              "Mengapa pesanan saya dikirim terpisah?",
              "Setiap toko menyiapkan paketnya sendiri. Satu checkout dapat memiliki beberapa pengiriman dan nomor resi, yang bisa kamu pantau di halaman Pesanan.",
            ],
            [
              "Bagaimana menggunakan voucher?",
              "Masukkan kode di ringkasan checkout. Voucher SPHERE10 memberi diskon 10% hingga Rp50.000 untuk minimum belanja Rp100.000, selama kuota tersedia.",
            ],
            [
              "Apakah pembayaran di sini menggunakan uang nyata?",
              "Versi lokal ini menggunakan payment sandbox. Gunakan tombol simulasi pada instruksi pembayaran untuk menguji pembayaran tanpa uang nyata.",
            ],
            [
              "Bagaimana jika saya ingin membatalkan pesanan?",
              "Pesanan yang belum dibayar dapat dibatalkan melalui halaman Pesanan. Untuk kendala setelah pembayaran, ajukan laporan melalui formulir bantuan.",
            ],
            [
              "Kapan stok direservasi?",
              "Stok direservasi saat pesanan dibuat, selama 30 menit. Jika pembayaran gagal atau kedaluwarsa, stok akan dikembalikan.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus size={16} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
        <section className="panel">
          <h3>Ceritakan kendalamu.</h3>
          {user ? (
            <form
              className="form-stack"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                const form = e.currentTarget;
                try {
                  const d = await api(
                    "/support-tickets",
                    "POST",
                    Object.fromEntries(new FormData(form)),
                  );
                  notify(d.message);
                  form.reset();
                } catch (e) {
                  notify((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Field label="Subjek">
                <input name="subject" required maxLength={150} />
              </Field>
              <Field label="Pesan">
                <textarea
                  name="message"
                  required
                  minLength={10}
                  maxLength={3000}
                />
              </Field>
              <button disabled={busy} className="btn primary">
                Kirim laporan <ArrowRight size={16} />
              </button>
            </form>
          ) : (
            <>
              <p className="muted">
                Masuk untuk mengirim laporan ke tim ShopSphere.
              </p>
              <button onClick={login} className="btn primary">
                Masuk
              </button>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
function ResetPassword() {
  const { notify, login } = useShop();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <main className="container page">
      <section className="panel application-form">
        <h1>Kata sandi baru.</h1>
        <form
          className="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              const params = new URLSearchParams(window.location.search);
              const d = Object.fromEntries(new FormData(e.currentTarget));
              await api("/auth/reset-password", "POST", {
                ...d,
                token: params.get("token"),
                email: params.get("email"),
              });
              notify("Kata sandi diperbarui. Silakan masuk.");
              router.push("/");
              login();
            } catch (e) {
              notify((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label="Kata sandi baru">
            <input
              name="password"
              type="password"
              minLength={8}
              required
              autoComplete="new-password"
            />
          </Field>
          <Field label="Ulangi kata sandi">
            <input
              name="password_confirmation"
              type="password"
              minLength={8}
              required
              autoComplete="new-password"
            />
          </Field>
          <button disabled={busy} className="btn primary">
            Simpan kata sandi baru
          </button>
        </form>
      </section>
    </main>
  );
}
// The operational portals use the same authenticated API as the storefront.
import { SellerPortal, AdminPortal } from "./portals";
export { useShop, Field, Modal, Loading, Empty, Badge };
export default function ShopSphere() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<Product[]>([]);
  const [auth, setAuth] = useState(false);
  const [toast, setToast] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const path = usePathname();
  const notify = useCallback((s: string) => {
    setToast(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 5000);
  }, []);
  const refreshCatalog = useCallback(async () => {
    const [c, s] = await Promise.all([
      api<Category[]>("/categories"),
      api<Store[]>("/stores"),
    ]);
    setCategories(c);
    setStores(s);
  }, []);
  const refresh = useCallback(async () => {
    try {
      const d = await api<{ user: User }>("/me");
      setUser(d.user);
      const [c, w] = await Promise.all([
        api<CartItem[]>("/cart"),
        api<Product[]>("/wishlist"),
      ]);
      setCart(c);
      setWishlist(w);
    } catch {
      setUser(null);
      setCart([]);
      setWishlist([]);
    } finally {
      setReady(true);
    }
  }, []);
  useEffect(() => {
    refresh();
    refreshCatalog().catch((e) => notify(e.message));
    return () => clearTimeout(timer.current);
  }, [refresh, refreshCatalog, notify]);
  const add = async (v: number, q = 1) => {
    if (!user) {
      setAuth(true);
      return;
    }
    try {
      const c = await api<CartItem[]>("/cart/items", "POST", {
        variant_id: v,
        quantity: q,
      });
      setCart(c);
      notify("Pilihanmu sudah masuk keranjang.");
    } catch (e) {
      notify((e as Error).message);
    }
  };
  const wish = async (p: Product) => {
    if (!user) {
      setAuth(true);
      return;
    }
    try {
      setWishlist(
        await api<Product[]>("/wishlist/items", "POST", { product_id: p.id }),
      );
    } catch (e) {
      notify((e as Error).message);
    }
  };
  const closeAuth = useCallback(() => setAuth(false), []);
  let content: React.ReactNode;
  if (path === "/") content = <Home />;
  else if (path === "/produk") content = <Catalog key="catalog" />;
  else if (path.startsWith("/produk/"))
    content = <ProductDetail slug={decodeURIComponent(path.split("/")[2])} />;
  else if (path === "/toko") content = <Stores />;
  else if (path.startsWith("/toko/"))
    content = <Catalog storeSlug={decodeURIComponent(path.split("/")[2])} />;
  else if (path === "/bantuan") content = <Help />;
  else if (path === "/reset-password") content = <ResetPassword />;
  else {
    const pages: Record<string, React.ReactNode> = {
      "/wishlist": <Wishlist />,
      "/keranjang": <Cart />,
      "/checkout": <Checkout />,
      "/pesanan": <Orders />,
      "/akun": <Account />,
      "/buka-toko": <OpenStore />,
      "/seller": <SellerPortal />,
      "/admin": <AdminPortal />,
    };
    content = pages[path] ? (
      <Protected>{pages[path]}</Protected>
    ) : (
      <main className="container page">
        <Empty
          title="Halaman belum ditemukan"
          text="Mari kembali menemukan hal baik."
        >
          <Link href="/" className="btn primary">
            Ke beranda
          </Link>
        </Empty>
      </main>
    );
  }
  return (
    <Context.Provider
      value={{
        user,
        ready,
        categories,
        stores,
        cart,
        wishlist,
        notify,
        login: () => setAuth(true),
        refresh,
        refreshCatalog,
        add,
        wish,
      }}
    >
      <a className="skip-link" href="#main">
        Lewati ke konten
      </a>
      <Header />
      <div id="main">{content}</div>
      <Footer />
      {auth && <AuthModal close={closeAuth} />}
      <div
        className={"toast " + (toast ? "visible" : "")}
        role="status"
        aria-live="polite"
      >
        <CheckCircle2 size={19} />
        <span>{toast}</span>
        <button aria-label="Tutup notifikasi" onClick={() => setToast("")}>
          <X size={15} />
        </button>
      </div>
    </Context.Provider>
  );
}
