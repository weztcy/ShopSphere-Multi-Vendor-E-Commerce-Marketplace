"use client";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronRight,
  ClipboardList,
  Download,
  FileText,
  LayoutDashboard,
  Loader2,
  Package,
  Pencil,
  Plus,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store as StoreIcon,
  TicketPercent,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import {
  api,
  money,
  date,
  dateTime,
  statuses,
  type Category,
  type Order,
  type Product,
  type SellerOrder,
  type Store,
  type User,
  type Variant,
} from "@/lib/api";
import { useShop, Field, Modal, Loading, Empty, Badge } from "./ShopSphere";
type Action = {
  title: string;
  path: string;
  body: Record<string, unknown>;
  method?: "DELETE";
  tracking?: boolean;
};
function ActionModal({
  action,
  close,
  done,
}: {
  action: Action;
  close: () => void;
  done: () => void;
}) {
  const { notify } = useShop();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Modal title={action.title} close={close}>
      <form
        className="form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const fields = Object.fromEntries(new FormData(e.currentTarget));
            await api(action.path, action.method ?? "PATCH", {
              ...action.body,
              ...fields,
            });
            done();
            notify("Perubahan berhasil disimpan.");
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {action.tracking ? (
          <Field label="Nomor resi">
            <input
              name="tracking_number"
              required
              maxLength={100}
              placeholder="Masukkan nomor resi pengiriman"
            />
          </Field>
        ) : action.method === "DELETE" ? null : (
          <Field label="Alasan perubahan">
            <textarea
              name="reason"
              required
              minLength={5}
              maxLength={500}
              placeholder="Jelaskan alasan untuk catatan audit"
            />
          </Field>
        )}
        {error && <div className="error">{error}</div>}
        <button className="btn primary" disabled={busy}>
          {busy ? "Menyimpan…" : "Simpan perubahan"}
        </button>
      </form>
    </Modal>
  );
}
function Metrics({
  items,
}: {
  items: {
    label: string;
    value: string | number;
    note?: string;
    icon: typeof Package;
  }[];
}) {
  return (
    <div className="metrics">
      {items.map(({ label, value, note, icon: Icon }) => (
        <div className="metric" key={label}>
          <span>
            {label}
            <Icon size={17} />
          </span>
          <strong>{value}</strong>
          <small>{note || "Berdasarkan data marketplace"}</small>
        </div>
      ))}
    </div>
  );
}
function PortalLayout({
  kind,
  tab,
  setTab,
  tabs,
  children,
}: {
  kind: "seller" | "admin";
  tab: string;
  setTab: (s: string) => void;
  tabs: [string, string, typeof Package][];
  children: React.ReactNode;
}) {
  const { user } = useShop();
  return (
    <main className="portal">
      <aside className="portal-sidebar">
        <div className="portal-label">
          <span>
            <StoreIcon size={21} />
          </span>
          <div>
            <b>{kind === "seller" ? "Seller Center" : "Admin Center"}</b>
            <small>SHOPSPHERE WORKSPACE</small>
          </div>
        </div>
        {kind === "seller" && (
          <div className="portal-store">
            <span className="avatar small">{user?.store?.name[0]}</span>
            <div>
              <b>{user?.store?.name}</b>
              <small>
                <span className="online-dot" /> Toko aktif
              </small>
            </div>
          </div>
        )}
        <nav>
          {tabs.map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={tab === id ? "active" : ""}
            >
              <Icon size={18} />
              {label}
              <ChevronRight size={14} />
            </button>
          ))}
        </nav>
        <div className="portal-side-bottom">
          <ShieldCheck size={23} />
          <b>Ruang untuk bertumbuh.</b>
          <p>Kelola semua dengan lebih mudah, setiap hari.</p>
          <Link href="/">
            Kembali ke marketplace <ArrowUpRight size={14} />
          </Link>
        </div>
      </aside>
      <div className="portal-content">{children}</div>
    </main>
  );
}
function ProductEditor({
  product,
  close,
  done,
}: {
  product?: Product;
  close: () => void;
  done: () => void;
}) {
  const { categories, notify } = useShop();
  const [variants, setVariants] = useState<Partial<Variant>[]>(
    product?.variants || [
      {
        name: "Original",
        sku: "",
        price: 100000,
        stock: 10,
        options: { Model: "Original" },
      },
    ],
  );
  const [images, setImages] = useState<string[]>(product?.images || []);
  const [imageUrl, setImageUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function upload(file?: File) {
    if (!file) return;
    setBusy(true);
    const form = new FormData();
    form.set("image", file);
    try {
      const d = await api("/seller/uploads", "POST", form);
      setImages((i) => [...i, d.url]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const d = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await api(
        "/seller/products" + (product ? "/" + product.id : ""),
        product ? "PATCH" : "POST",
        {
          ...d,
          price: Math.min(...variants.map((v) => Number(v.price))),
          category_id: Number(d.category_id),
          weight: Number(d.weight),
          original_price: d.original_price ? Number(d.original_price) : null,
          images,
          variants: variants.map((v) => ({
            ...v,
            price: Number(v.price),
            stock: Number(v.stock),
            options: { Model: v.name },
          })),
        },
      );
      notify("Produk tersimpan.");
      done();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={product ? "Ubah produk" : "Produk baru"} close={close} wide>
      <form className="form-stack" onSubmit={submit}>
        <div className="form-grid">
          <Field label="Nama produk">
            <input
              name="name"
              required
              maxLength={160}
              defaultValue={product?.name}
            />
          </Field>
          <Field label="Kategori">
            <select
              name="category_id"
              defaultValue={product?.category_id || categories[0]?.id}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Deskripsi produk">
          <textarea
            name="description"
            required
            minLength={20}
            maxLength={10000}
            rows={4}
            defaultValue={product?.description}
          />
        </Field>
        <div className="form-grid">
          <Field label="Merek (opsional)">
            <input name="brand" maxLength={100} defaultValue={product?.brand} />
          </Field>
          <Field label="Berat (gram)">
            <input
              name="weight"
              type="number"
              min={1}
              max={100000}
              required
              defaultValue={product?.weight || 500}
            />
          </Field>
          <Field label="Harga sebelum diskon (opsional)">
            <input
              name="original_price"
              type="number"
              min={100}
              max={1000000000}
              defaultValue={product?.original_price || ""}
            />
          </Field>
          <Field label="Status produk">
            <select name="status" defaultValue={product?.status || "DRAFT"}>
              {["DRAFT", "ACTIVE", "OUT_OF_STOCK", "ARCHIVED"].map((s) => (
                <option key={s} value={s}>
                  {statuses[s]}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="panel-title">
          <h3>Foto produk</h3>
          <small>Maksimal 8 foto, 5 MB per foto</small>
        </div>
        <div className="editor-images">
          {images.map((url, i) => (
            <div key={i}>
              <img src={url} alt={"Foto produk " + (i + 1)} />
              <button
                type="button"
                aria-label="Hapus foto"
                onClick={() => setImages(images.filter((_, n) => n !== i))}
              >
                <X size={13} />
              </button>
              {i === 0 && <small>Utama</small>}
            </div>
          ))}
        </div>
        {images.length < 8 && (
          <>
            <Field label="Unggah foto JPG, PNG, WebP">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => upload(e.target.files?.[0])}
              />
            </Field>
            <div className="row">
              <input
                aria-label="URL foto"
                placeholder="Atau URL foto HTTPS"
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
              />
              <button
                type="button"
                className="btn secondary small"
                onClick={() => {
                  if (imageUrl.startsWith("https://")) {
                    setImages([...images, imageUrl]);
                    setImageUrl("");
                  } else setError("URL foto harus menggunakan HTTPS.");
                }}
              >
                Tambah
              </button>
            </div>
          </>
        )}
        <div className="panel-title">
          <h3>Variasi & persediaan</h3>
          <button
            type="button"
            className="text-link"
            onClick={() =>
              setVariants([
                ...variants,
                { name: "", sku: "", price: 100000, stock: 0 },
              ])
            }
          >
            + Tambah variasi
          </button>
        </div>
        {variants.map((v, i) => (
          <div className="variant-editor" key={i}>
            {[
              ["name", "Model", "text"],
              ["sku", "SKU", "text"],
              ["price", "Harga (Rp)", "number"],
              ["stock", "Stok tersedia", "number"],
            ].map(([key, label, type]) => (
              <Field label={label} key={key}>
                <input
                  required
                  type={type}
                  min={key === "price" ? 100 : 0}
                  max={
                    key === "price"
                      ? 1000000000
                      : key === "stock"
                        ? 1000000
                        : undefined
                  }
                  value={String(v[key as keyof Variant] ?? "")}
                  onChange={(e) =>
                    setVariants(
                      variants.map((x, n) =>
                        n === i
                          ? {
                              ...x,
                              [key]:
                                type === "number"
                                  ? Number(e.target.value)
                                  : e.target.value,
                            }
                          : x,
                      ),
                    )
                  }
                />
              </Field>
            ))}
            {!v.id && variants.length > 1 && (
              <button
                type="button"
                className="icon-btn"
                aria-label="Hapus variasi"
                onClick={() => setVariants(variants.filter((_, n) => n !== i))}
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        ))}
        <p className="secure-note">
          Stok adalah unit yang tersedia di luar reservasi checkout. Perubahan
          harga berlaku untuk transaksi baru.
        </p>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <button disabled={busy || !images.length} className="btn primary full">
          {busy ? <Loader2 className="spin" size={17} /> : <Check size={17} />}
          Simpan produk
        </button>
      </form>
    </Modal>
  );
}
export function SellerPortal() {
  const { user, notify, refresh } = useShop();
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState<Product | null | undefined>();
  const [action, setAction] = useState<Action | null>(null);
  const [search, setSearch] = useState("");
  const [orderFilter, setOrderFilter] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [report, setReport] = useState<any[] | null>(null);
  const load = useCallback(() => {
    api("/seller/dashboard")
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (user?.store?.status === "ACTIVE") load();
  }, [user, load]);
  if (user?.store?.status !== "ACTIVE")
    return (
      <main className="container page">
        <Empty
          title="Siapkan tokomu terlebih dahulu"
          text="Dashboard penjual tersedia setelah toko disetujui administrator."
        >
          <Link href="/buka-toko" className="btn primary">
            Lihat pengajuan toko
          </Link>
        </Empty>
      </main>
    );
  const products: Product[] = data?.products || [];
  const orders: SellerOrder[] = data?.orders || [];
  const tabs: [string, string, typeof Package][] = [
    ["overview", "Ringkasan", LayoutDashboard],
    ["products", "Produk saya", ShoppingBag],
    ["orders", "Pesanan", Package],
    ["reports", "Laporan penjualan", BarChart3],
    ["store", "Pengaturan toko", Settings],
  ];
  const metrics = data
    ? [
        {
          label: "Omzet penjualan",
          value: money(data.stats.revenue),
          icon: TrendingUp,
          note: "Pesanan yang sudah dibayar",
        },
        {
          label: "Pendapatan bersih",
          value: money(data.stats.net_income),
          icon: BarChart3,
          note: "Setelah komisi marketplace",
        },
        {
          label: "Pesanan masuk",
          value: orders.filter((o) => o.status === "PAID").length,
          icon: Package,
          note: "Siap untuk kamu proses",
        },
        {
          label: "Produk aktif",
          value: data.stats.active_products,
          icon: ShoppingBag,
          note: data.stats.low_stock + " produk dengan stok di bawah 10",
        },
      ]
    : [];
  return (
    <PortalLayout kind="seller" tab={tab} setTab={setTab} tabs={tabs}>
      <div className="portal-heading">
        <div>
          <span className="eyebrow muted">
            SELLER CENTER · {data?.store.city || "SHOPSPHERE"}
          </span>
          <h1>
            {tabs.find((t) => t[0] === tab)?.[1]}
            <span className="orange">.</span>
          </h1>
          <p>
            {tab === "overview"
              ? "Lihat bagaimana tokomu bertumbuh hari ini."
              : "Kelola tokomu dengan lebih mudah."}
          </p>
        </div>
        <div className="row">
          <Link
            className="btn secondary small"
            href={"/toko/" + user.store.slug}
          >
            Lihat toko <ArrowUpRight size={15} />
          </Link>
          <button className="btn primary small" onClick={() => setEditor(null)}>
            <Plus size={16} />
            Produk baru
          </button>
        </div>
      </div>
      {error ? (
        <div className="error">{error}</div>
      ) : !data ? (
        <Loading />
      ) : (
        <>
          {tab === "overview" && (
            <>
              <Metrics items={metrics} />
              <div className="dashboard-grid">
                <section className="panel">
                  <div className="panel-title">
                    <h3>Aktivitas pesanan</h3>
                    <button
                      className="text-link"
                      onClick={() => setTab("orders")}
                    >
                      Semua pesanan <ArrowRight size={15} />
                    </button>
                  </div>
                  <div className="bar-chart">
                    {[
                      "PAID",
                      "PROCESSING",
                      "READY_TO_SHIP",
                      "SHIPPED",
                      "COMPLETED",
                    ].map((s, i) => {
                      const count = orders.filter((o) => o.status === s).length;
                      return (
                        <div key={s}>
                          <span>{count}</span>
                          <i
                            style={{
                              height:
                                Math.max(
                                  5,
                                  (count / Math.max(1, orders.length)) * 150,
                                ) + "px",
                              background: [
                                "#f5b09a",
                                "#f4a180",
                                "#ed8b65",
                                "#ee784f",
                                "#ea653d",
                              ][i],
                            }}
                          />
                          <small>{statuses[s]}</small>
                        </div>
                      );
                    })}
                  </div>
                </section>
                <section className="panel balance-card">
                  <span className="eyebrow">PENDAPATAN TOKO</span>
                  <h3>Dana dari pesanan selesai</h3>
                  <strong>{money(data.stats.available_balance)}</strong>
                  <hr />
                  <div className="summary-row">
                    <span>Total komisi</span>
                    <b>{money(data.stats.commission)}</b>
                  </div>
                  <p>
                    Pencairan dana ditangani manual. Saldo tercatat dari ledger
                    pesanan yang sudah selesai.
                  </p>
                </section>
              </div>
              <section className="panel">
                <div className="panel-title">
                  <h3>Produk pilihan tokomu</h3>
                  <button
                    className="text-link"
                    onClick={() => setTab("products")}
                  >
                    Kelola produk <ArrowRight size={15} />
                  </button>
                </div>
                <ProductTable
                  products={products.slice(0, 4)}
                  edit={setEditor}
                />
              </section>
            </>
          )}
          {tab === "products" && (
            <section className="panel">
              <div className="panel-title">
                <h3>{products.length} produk</h3>
                <div className="table-search">
                  <SearchIcon />
                  <input
                    placeholder="Cari nama atau SKU…"
                    aria-label="Cari produk toko"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>
              <ProductTable
                products={products.filter(
                  (p) =>
                    p.name.toLowerCase().includes(search.toLowerCase()) ||
                    p.variants.some((v) =>
                      v.sku.toLowerCase().includes(search.toLowerCase()),
                    ),
                )}
                edit={setEditor}
                archive={(p) =>
                  setAction({
                    title: "Arsipkan " + p.name,
                    path: "/seller/products/" + p.id,
                    method: "DELETE",
                    body: {},
                  })
                }
              />
              {products.length === 0 && (
                <Empty
                  title="Produk pertamamu dimulai di sini"
                  text="Tambahkan foto, informasi, variasi, dan persediaan produk."
                >
                  <button
                    className="btn primary"
                    onClick={() => setEditor(null)}
                  >
                    Tambah produk
                  </button>
                </Empty>
              )}
            </section>
          )}
          {tab === "orders" && (
            <>
              <div className="filter-tabs">
                {[
                  ["all", "Semua"],
                  ["PAID", "Baru"],
                  ["PROCESSING", "Diproses"],
                  ["READY_TO_SHIP", "Siap dikirim"],
                  ["SHIPPED", "Dikirim"],
                  ["COMPLETED", "Selesai"],
                ].map(([v, l]) => (
                  <button
                    key={v}
                    className={orderFilter === v ? "active" : ""}
                    onClick={() => setOrderFilter(v)}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <div className="order-list">
                {orders
                  .filter(
                    (o) => orderFilter === "all" || o.status === orderFilter,
                  )
                  .map((o) => (
                    <section key={o.id} className="panel">
                      <div className="panel-title">
                        <h3>{o.number}</h3>
                        <Badge status={o.status} />
                      </div>
                      {o.items.map((i) => (
                        <div className="checkout-item" key={i.id}>
                          <img src={i.image} alt={i.name} />
                          <div>
                            <b>{i.name}</b>
                            <span>
                              {i.quantity} × {money(i.unit_price)} · {i.sku}
                            </span>
                          </div>
                        </div>
                      ))}
                      <div className="order-total">
                        <span>
                          Subtotal <b>{money(o.subtotal)}</b>
                          <small>
                            Komisi {money(o.commission)} · Bersih{" "}
                            {money(o.net_income)}
                          </small>
                        </span>
                        {["PAID", "PROCESSING", "READY_TO_SHIP"].includes(
                          o.status,
                        ) && (
                          <button
                            className="btn primary small"
                            onClick={() => {
                              const next = {
                                PAID: "PROCESSING",
                                PROCESSING: "READY_TO_SHIP",
                                READY_TO_SHIP: "SHIPPED",
                              }[o.status as "PAID"];
                              if (next === "SHIPPED")
                                setAction({
                                  title: "Kirim pesanan",
                                  path: "/seller/orders/" + o.id + "/status",
                                  body: { status: next },
                                  tracking: true,
                                });
                              else
                                api(
                                  "/seller/orders/" + o.id + "/status",
                                  "PATCH",
                                  { status: next },
                                )
                                  .then(() => {
                                    load();
                                    notify("Status pesanan diperbarui.");
                                  })
                                  .catch((e) => notify(e.message));
                            }}
                          >
                            {o.status === "PAID"
                              ? "Proses pesanan"
                              : o.status === "PROCESSING"
                                ? "Tandai siap dikirim"
                                : "Masukkan resi"}
                            <ArrowRight size={14} />
                          </button>
                        )}
                        {o.status === "PAID" && (
                          <button
                            className="btn secondary small"
                            onClick={() =>
                              setAction({
                                title: "Tolak pesanan & refund sandbox",
                                path: "/seller/orders/" + o.id + "/reject",
                                body: {},
                              })
                            }
                          >
                            Tolak pesanan
                          </button>
                        )}
                        {o.tracking_number && (
                          <span className="muted">
                            Resi: {o.tracking_number}
                          </span>
                        )}
                      </div>
                    </section>
                  ))}
                {!orders.filter(
                  (o) => orderFilter === "all" || o.status === orderFilter,
                ).length && (
                  <Empty
                    title="Belum ada pesanan"
                    text="Pesanan sesuai status ini akan muncul di sini."
                  />
                )}
              </div>
            </>
          )}
          {tab === "reports" && (
            <>
              <Metrics
                items={metrics.slice(0, 2).concat([
                  {
                    label: "Saldo ledger",
                    value: money(data.stats.available_balance),
                    icon: FileText,
                    note: "Entri penjualan dikurangi komisi",
                  },
                  {
                    label: "Total komisi",
                    value: money(data.stats.commission),
                    icon: TrendingUp,
                    note: "Mengikuti tarif saat checkout",
                  },
                ])}
              />
              <section className="panel">
                <div className="panel-title">
                  <h3>Laporan transaksi</h3>
                  <a
                    className="btn secondary small"
                    href={
                      "/api/seller/reports/sales?download=1&" +
                      new URLSearchParams({
                        ...(from ? { from } : {}),
                        ...(to ? { to } : {}),
                      })
                    }
                  >
                    <Download size={15} /> Unduh CSV
                  </a>
                </div>
                <form
                  className="report-filter"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      setReport(
                        await api(
                          "/seller/reports/sales?" +
                            new URLSearchParams({
                              ...(from ? { from } : {}),
                              ...(to ? { to } : {}),
                            }),
                        ),
                      );
                    } catch (e) {
                      notify((e as Error).message);
                    }
                  }}
                >
                  <Field label="Dari tanggal">
                    <input
                      type="date"
                      value={from}
                      onChange={(e) => setFrom(e.target.value)}
                    />
                  </Field>
                  <Field label="Sampai tanggal">
                    <input
                      type="date"
                      min={from}
                      value={to}
                      onChange={(e) => setTo(e.target.value)}
                    />
                  </Field>
                  <button className="btn primary small">Terapkan</button>
                </form>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Pesanan</th>
                        <th>Status</th>
                        <th>Subtotal</th>
                        <th>Komisi</th>
                        <th>Pendapatan bersih</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(report || orders).map((o) => (
                        <tr key={o.id || o.number}>
                          <td>
                            <b>{o.number}</b>
                          </td>
                          <td>
                            <Badge status={o.status} />
                          </td>
                          <td>{money(o.subtotal)}</td>
                          <td>{money(o.commission)}</td>
                          <td>
                            <b>{money(o.net_income)}</b>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              <section className="panel">
                <h3>Ledger pendapatan</h3>
                <p className="muted">
                  Entri terpisah untuk penjualan dan komisi. Riwayat transaksi
                  dipertahankan.
                </p>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Tanggal</th>
                        <th>Referensi</th>
                        <th>Jenis</th>
                        <th>Nominal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.ledger.map((l: any) => (
                        <tr key={l.id}>
                          <td>{date(l.created_at)}</td>
                          <td>{l.description}</td>
                          <td>{l.type === "SALE" ? "Penjualan" : "Komisi"}</td>
                          <td className={l.amount > 0 ? "green" : "orange"}>
                            {money(l.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
          {tab === "store" && (
            <section className="panel settings-form">
              <h3>Informasi toko</h3>
              <p className="muted">
                Nama dan identitas toko mengikuti hasil verifikasi.
              </p>
              <form
                className="form-stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await api(
                      "/seller/store",
                      "PATCH",
                      Object.fromEntries(new FormData(e.currentTarget)),
                    );
                    await refresh();
                    load();
                    notify("Profil toko tersimpan.");
                  } catch (e) {
                    notify((e as Error).message);
                  }
                }}
              >
                <Field label="Nama toko">
                  <input value={data.store.name} disabled />
                </Field>
                <Field label="Deskripsi">
                  <textarea
                    name="description"
                    required
                    minLength={20}
                    maxLength={2000}
                    defaultValue={data.store.description}
                  />
                </Field>
                <div className="form-grid">
                  <Field label="Kota">
                    <input
                      name="city"
                      required
                      maxLength={100}
                      defaultValue={data.store.city}
                    />
                  </Field>
                  <Field label="Nomor telepon">
                    <input
                      name="phone"
                      required
                      maxLength={25}
                      defaultValue={data.store.phone}
                    />
                  </Field>
                </div>
                <Field label="Alamat toko">
                  <textarea
                    name="address"
                    required
                    maxLength={1000}
                    defaultValue={data.store.address}
                  />
                </Field>
                <button className="btn primary">Simpan profil toko</button>
              </form>
            </section>
          )}
        </>
      )}
      {editor !== undefined && (
        <ProductEditor
          product={editor || undefined}
          close={() => setEditor(undefined)}
          done={() => {
            setEditor(undefined);
            load();
          }}
        />
      )}
      {action && (
        <ActionModal
          action={action}
          close={() => setAction(null)}
          done={() => {
            setAction(null);
            load();
          }}
        />
      )}
    </PortalLayout>
  );
}
function SearchIcon() {
  return <span aria-hidden="true">⌕</span>;
}
function ProductTable({
  products,
  edit,
  archive,
}: {
  products: Product[];
  edit?: (p: Product) => void;
  archive?: (p: Product) => void;
}) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Produk</th>
            <th>Harga</th>
            <th>Stok tersedia</th>
            <th>Status</th>
            <th>Terjual</th>
            {edit && <th>Aksi</th>}
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id}>
              <td>
                <Link href={"/produk/" + p.slug} className="table-product">
                  <img src={p.images[0]} alt="" />
                  <span>
                    <b>{p.name}</b>
                    <small>{p.category?.name || p.store?.name}</small>
                  </span>
                </Link>
              </td>
              <td>{money(p.price)}</td>
              <td>
                <b
                  className={
                    p.variants.reduce((s, v) => s + v.stock, 0) < 10
                      ? "orange"
                      : ""
                  }
                >
                  {p.variants.reduce((s, v) => s + v.stock, 0)}
                </b>{" "}
                unit
              </td>
              <td>
                <Badge status={p.status} />
              </td>
              <td>{p.sold}</td>
              {edit && (
                <td>
                  <div className="row">
                    <button
                      className="icon-btn"
                      aria-label={"Ubah " + p.name}
                      onClick={() => edit(p)}
                    >
                      <Pencil size={16} />
                    </button>
                    {archive && p.status !== "ARCHIVED" && (
                      <button
                        className="icon-btn"
                        aria-label={"Arsipkan " + p.name}
                        onClick={() => archive(p)}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {!products.length && (
        <p className="table-empty">Belum ada produk sesuai pencarian.</p>
      )}
    </div>
  );
}
function VoucherEditor({
  voucher,
  close,
  done,
}: {
  voucher?: any;
  close: () => void;
  done: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Modal title={voucher ? "Ubah voucher" : "Voucher baru"} close={close}>
      <form
        className="form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const raw = Object.fromEntries(new FormData(e.currentTarget));
            const d: any = { ...raw, active: raw.active === "on" };
            for (const k of [
              "value",
              "min_spend",
              "max_discount",
              "quota",
              "per_user",
            ])
              d[k] = Number(d[k]);
            await api(
              "/admin/vouchers" + (voucher ? "/" + voucher.id : ""),
              voucher ? "PATCH" : "POST",
              d,
            );
            done();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Kode voucher">
          <input
            name="code"
            required
            pattern="[A-Za-z0-9_-]+"
            defaultValue={voucher?.code}
          />
        </Field>
        <Field label="Jenis diskon">
          <select name="type" defaultValue={voucher?.type || "percent"}>
            <option value="percent">Persentase</option>
            <option value="fixed">Nominal Rupiah</option>
          </select>
        </Field>
        <div className="form-grid">
          {[
            ["value", "Nilai diskon", 10],
            ["min_spend", "Minimum belanja (Rp)", 100000],
            ["max_discount", "Diskon maksimum (Rp)", 50000],
            ["quota", "Kuota total", 100],
            ["per_user", "Batas per pengguna", 1],
          ].map(([key, label, val]) => (
            <Field key={key} label={String(label)}>
              <input
                name={String(key)}
                type="number"
                min={key === "min_spend" ? 0 : 1}
                required
                defaultValue={voucher?.[key] ?? val}
              />
            </Field>
          ))}
        </div>
        <div className="form-grid">
          <Field label="Mulai berlaku">
            <input
              type="datetime-local"
              name="starts_at"
              required
              defaultValue={
                voucher?.starts_at?.slice(0, 16) ||
                new Date().toISOString().slice(0, 16)
              }
            />
          </Field>
          <Field label="Berlaku hingga">
            <input
              type="datetime-local"
              name="ends_at"
              required
              defaultValue={voucher?.ends_at?.slice(0, 16)}
            />
          </Field>
        </div>
        <label className="check-label">
          <input
            type="checkbox"
            name="active"
            defaultChecked={voucher?.active ?? true}
          />{" "}
          Aktif
        </label>
        {error && <div className="error">{error}</div>}
        <button className="btn primary" disabled={busy}>
          Simpan voucher
        </button>
      </form>
    </Modal>
  );
}
export function AdminPortal() {
  const { user, categories, notify, refreshCatalog } = useShop();
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [action, setAction] = useState<Action | null>(null);
  const [voucher, setVoucher] = useState<any | undefined>();
  const [category, setCategory] = useState<Category | null | undefined>();
  const [search, setSearch] = useState("");
  const [order, setOrder] = useState<Order | null>(null);
  const [rate, setRate] = useState(5);
  const load = useCallback(
    () =>
      api("/admin/dashboard")
        .then((d) => {
          setData(d);
          setRate(d.commission_rate);
        })
        .catch((e) => setError(e.message)),
    [],
  );
  useEffect(() => {
    if (user?.role === "admin") load();
  }, [user, load]);
  if (user?.role !== "admin")
    return (
      <main className="container page">
        <Empty
          title="Area khusus administrator"
          text="Akun Anda tidak memiliki akses ke portal ini."
        />
      </main>
    );
  const tabs: [string, string, typeof Package][] = [
    ["overview", "Ringkasan", LayoutDashboard],
    ["stores", "Verifikasi toko", StoreIcon],
    ["users", "Pengguna", Users],
    ["products", "Moderasi produk", ShoppingBag],
    ["orders", "Transaksi", Package],
    ["vouchers", "Voucher & promo", TicketPercent],
    ["categories", "Kategori", ClipboardList],
    ["commission", "Komisi marketplace", TrendingUp],
    ["reviews", "Moderasi ulasan", ShieldCheck],
    ["tickets", "Laporan pelanggan", FileText],
    ["audit", "Audit log", FileText],
  ];
  function act(title: string, path: string, body: Record<string, unknown>) {
    setAction({ title, path, body });
  }
  return (
    <PortalLayout
      kind="admin"
      tab={tab}
      setTab={(s) => {
        setTab(s);
        setSearch("");
      }}
      tabs={tabs}
    >
      <div className="portal-heading">
        <div>
          <span className="eyebrow muted">MARKETPLACE OPERATIONS</span>
          <h1>
            {tabs.find((t) => t[0] === tab)?.[1]}
            <span className="orange">.</span>
          </h1>
          <p>Visibilitas penuh untuk marketplace yang lebih baik.</p>
        </div>
        <span className="admin-indicator">
          <ShieldCheck size={15} /> Administrator
        </span>
      </div>
      {error ? (
        <div className="error">{error}</div>
      ) : !data ? (
        <Loading />
      ) : (
        <>
          {tab === "overview" && (
            <>
              <Metrics
                items={[
                  {
                    label: "Total transaksi dibayar",
                    value: money(Number(data.stats.gmv)),
                    icon: TrendingUp,
                  },
                  {
                    label: "Pesanan marketplace",
                    value: data.stats.orders,
                    icon: Package,
                  },
                  {
                    label: "Pengguna terdaftar",
                    value: data.stats.customers,
                    icon: Users,
                  },
                  {
                    label: "Toko aktif",
                    value: data.stats.stores,
                    icon: StoreIcon,
                  },
                ]}
              />
              <div className="dashboard-grid">
                <section className="panel">
                  <div className="panel-title">
                    <h3>Pengajuan menunggu tinjauan</h3>
                    <button
                      className="text-link"
                      onClick={() => setTab("stores")}
                    >
                      Lihat semua <ArrowRight size={15} />
                    </button>
                  </div>
                  {data.stores
                    .filter((s: Store) => s.status === "PENDING_REVIEW")
                    .map((s: Store) => (
                      <div className="review-store" key={s.id}>
                        <span className="store-avatar small">{s.name[0]}</span>
                        <div>
                          <b>{s.name}</b>
                          <p>
                            {s.city} · {s.user?.email}
                          </p>
                        </div>
                        <button
                          className="btn primary small"
                          onClick={() => setTab("stores")}
                        >
                          Tinjau
                        </button>
                      </div>
                    ))}
                  {!data.stats.pending_stores && (
                    <p className="muted">Semua pengajuan sudah ditinjau.</p>
                  )}
                </section>
                <section className="panel balance-card">
                  <span className="eyebrow">PENDAPATAN MARKETPLACE</span>
                  <h3>Komisi dari transaksi dibayar</h3>
                  <strong>{money(Number(data.stats.commission))}</strong>
                  <p>
                    Tarif default {data.commission_rate}%. Setiap transaksi
                    menyimpan snapshot komisinya.
                  </p>
                  <button
                    className="text-link"
                    onClick={() => setTab("commission")}
                  >
                    Kelola komisi <ArrowRight size={15} />
                  </button>
                </section>
              </div>
              <section className="panel">
                <div className="panel-title">
                  <h3>Aktivitas terbaru</h3>
                  <button className="text-link" onClick={() => setTab("audit")}>
                    Buka audit log <ArrowRight size={15} />
                  </button>
                </div>
                <AuditTable logs={data.audit_logs.slice(0, 5)} />
              </section>
            </>
          )}
          {["stores", "users", "products"].includes(tab) && (
            <div className="table-search standalone">
              <SearchIcon />
              <input
                placeholder="Cari nama…"
                aria-label="Cari data"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          )}
          {tab === "stores" && (
            <section className="panel">
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Toko</th>
                      <th>Pemilik</th>
                      <th>Status</th>
                      <th>Dokumen</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.stores
                      .filter((s: Store) =>
                        s.name.toLowerCase().includes(search.toLowerCase()),
                      )
                      .map((s: Store) => (
                        <tr key={s.id}>
                          <td>
                            <b>{s.name}</b>
                            <small>{s.city}</small>
                          </td>
                          <td>{s.user?.email}</td>
                          <td>
                            <Badge status={s.status} />
                            {s.reason && <small>{s.reason}</small>}
                          </td>
                          <td>
                            {s.has_document ? (
                              <a
                                className="text-link"
                                href={"/api/admin/stores/" + s.id + "/document"}
                                target="_blank"
                                rel="noreferrer"
                              >
                                Lihat dokumen <ArrowUpRight size={12} />
                              </a>
                            ) : (
                              <small>Data toko contoh</small>
                            )}
                          </td>
                          <td>
                            <div className="row wrap">
                              {s.status !== "ACTIVE" && (
                                <button
                                  className="btn primary small"
                                  onClick={() =>
                                    act(
                                      "Setujui / aktifkan toko",
                                      "/admin/stores/" + s.id + "/status",
                                      { status: "ACTIVE" },
                                    )
                                  }
                                >
                                  Setujui
                                </button>
                              )}
                              {s.status === "PENDING_REVIEW" && (
                                <button
                                  className="btn secondary small"
                                  onClick={() =>
                                    act(
                                      "Tolak pengajuan toko",
                                      "/admin/stores/" + s.id + "/status",
                                      { status: "REJECTED" },
                                    )
                                  }
                                >
                                  Tolak
                                </button>
                              )}
                              {s.status === "ACTIVE" && (
                                <button
                                  className="btn secondary small"
                                  onClick={() =>
                                    act(
                                      "Tangguhkan toko",
                                      "/admin/stores/" + s.id + "/status",
                                      { status: "SUSPENDED" },
                                    )
                                  }
                                >
                                  Tangguhkan
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {tab === "users" && (
            <section className="panel">
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Pengguna</th>
                      <th>Email</th>
                      <th>Peran</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.users
                      .filter(
                        (u: User) =>
                          u.name.toLowerCase().includes(search.toLowerCase()) ||
                          u.email.includes(search),
                      )
                      .map((u: User) => (
                        <tr key={u.id}>
                          <td>
                            <b>{u.name}</b>
                          </td>
                          <td>{u.email}</td>
                          <td>
                            {u.role === "admin"
                              ? "Admin"
                              : "Pelanggan / penjual"}
                          </td>
                          <td>
                            <Badge status={u.active ? "ACTIVE" : "SUSPENDED"} />
                          </td>
                          <td>
                            {u.role !== "admin" && (
                              <button
                                className="btn secondary small"
                                onClick={() =>
                                  act(
                                    u.active
                                      ? "Nonaktifkan akun"
                                      : "Aktifkan akun",
                                    "/admin/users/" + u.id,
                                    { active: !u.active },
                                  )
                                }
                              >
                                {u.active ? "Nonaktifkan" : "Aktifkan"}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {tab === "products" && (
            <section className="panel">
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Produk</th>
                      <th>Toko</th>
                      <th>Status</th>
                      <th>Visibilitas</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.products
                      .filter((p: Product) =>
                        p.name.toLowerCase().includes(search.toLowerCase()),
                      )
                      .map((p: Product) => (
                        <tr key={p.id}>
                          <td>
                            <span className="table-product">
                              <img src={p.images[0]} alt="" />
                              <b>{p.name}</b>
                            </span>
                          </td>
                          <td>{p.store.name}</td>
                          <td>
                            <Badge status={p.status} />
                          </td>
                          <td>{p.hidden ? "Disembunyikan" : "Terlihat"}</td>
                          <td>
                            <button
                              className="btn secondary small"
                              onClick={() =>
                                act(
                                  p.hidden
                                    ? "Tampilkan produk"
                                    : "Sembunyikan produk",
                                  "/admin/products/" + p.id,
                                  { hidden: !p.hidden },
                                )
                              }
                            >
                              {p.hidden ? "Tampilkan" : "Sembunyikan"}
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {tab === "orders" && (
            <section className="panel">
              <h3>Semua transaksi</h3>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Nomor pesanan</th>
                      <th>Tanggal</th>
                      <th>Status</th>
                      <th>Pembayaran</th>
                      <th>Total</th>
                      <th>Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.orders.map((o: Order) => (
                      <tr key={o.id}>
                        <td>
                          <b>{o.number}</b>
                          <small>{o.seller_orders.length} toko</small>
                        </td>
                        <td>{date(o.created_at)}</td>
                        <td>
                          <Badge status={o.status} />
                        </td>
                        <td>
                          <Badge status={o.payment.status} />
                        </td>
                        <td>{money(o.total)}</td>
                        <td>
                          <button
                            className="text-link"
                            onClick={() => setOrder(o)}
                          >
                            Lihat <ArrowRight size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {tab === "vouchers" && (
            <section className="panel">
              <div className="panel-title">
                <h3>Voucher marketplace</h3>
                <button
                  className="btn primary small"
                  onClick={() => setVoucher(null)}
                >
                  <Plus size={16} /> Buat voucher
                </button>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Kode voucher</th>
                      <th>Diskon</th>
                      <th>Minimum belanja</th>
                      <th>Kuota</th>
                      <th>Berlaku hingga</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.vouchers.map((v: any) => (
                      <tr key={v.id}>
                        <td>
                          <b>{v.code}</b>
                        </td>
                        <td>
                          {v.type === "percent"
                            ? v.value + "%"
                            : money(v.value)}
                          <small>Maks. {money(v.max_discount)}</small>
                        </td>
                        <td>{money(v.min_spend)}</td>
                        <td>
                          {v.quota}
                          <small>{v.per_user} per pengguna</small>
                        </td>
                        <td>{date(v.ends_at)}</td>
                        <td>
                          <Badge status={v.active ? "ACTIVE" : "SUSPENDED"} />
                        </td>
                        <td>
                          <button
                            className="icon-btn"
                            onClick={() => setVoucher(v)}
                            aria-label={"Ubah " + v.code}
                          >
                            <Pencil size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {tab === "categories" && (
            <section className="panel">
              <div className="panel-title">
                <h3>Kategori produk</h3>
                <button
                  className="btn primary small"
                  onClick={() => setCategory(null)}
                >
                  <Plus size={16} />
                  Kategori baru
                </button>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Nama kategori</th>
                      <th>Slug</th>
                      <th>Produk aktif</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <b>{c.name}</b>
                        </td>
                        <td>{c.slug}</td>
                        <td>{c.products_count}</td>
                        <td>
                          <button
                            className="icon-btn"
                            aria-label={"Ubah " + c.name}
                            onClick={() => setCategory(c)}
                          >
                            <Pencil size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {tab === "commission" && (
            <section className="panel settings-form">
              <span className="eyebrow muted">ATURAN UNTUK TRANSAKSI BARU</span>
              <h2>Komisi yang transparan.</h2>
              <p className="muted">
                Komisi dihitung dari subtotal produk per toko, di luar ongkir.
                Voucher marketplace ditanggung platform. Histori pesanan memakai
                snapshot tarif saat checkout.
              </p>
              <Field label="Tarif komisi default (%)">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                />
              </Field>
              <button
                className="btn primary"
                onClick={() =>
                  act("Perbarui komisi marketplace", "/admin/commission", {
                    rate,
                  })
                }
              >
                Simpan tarif komisi
              </button>
              <hr />
              <h3>Tarif khusus toko</h3>
              {data.stores
                .filter((s: Store) => s.status === "ACTIVE")
                .map((s: Store) => (
                  <StoreCommission
                    key={s.id}
                    store={s}
                    rate={data.commission_rate}
                    act={act}
                  />
                ))}
            </section>
          )}
          {tab === "reviews" && (
            <section className="panel">
              <h3>Ulasan pembelian terverifikasi</h3>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Pengguna</th>
                      <th>Rating</th>
                      <th>Ulasan</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.reviews.map((r: any) => (
                      <tr key={r.id}>
                        <td>{r.user.name}</td>
                        <td className="stars">{"★".repeat(r.rating)}</td>
                        <td>{r.comment}</td>
                        <td>{r.hidden ? "Disembunyikan" : "Terlihat"}</td>
                        <td>
                          <button
                            className="btn secondary small"
                            onClick={() =>
                              act(
                                r.hidden
                                  ? "Tampilkan ulasan"
                                  : "Sembunyikan ulasan",
                                "/admin/reviews/" + r.id,
                                { hidden: !r.hidden },
                              )
                            }
                          >
                            {r.hidden ? "Tampilkan" : "Sembunyikan"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {tab === "tickets" && (
            <section className="panel">
              <h3>Laporan pelanggan</h3>
              {data.tickets.length ? (
                data.tickets.map((t: any) => (
                  <div className="ticket-row" key={t.id}>
                    <div className="panel-title">
                      <b>
                        #{t.id} · {t.subject}
                      </b>
                      <span className="badge">{t.status}</span>
                    </div>
                    <p>{t.message}</p>
                    <small className="muted">
                      Pengguna #{t.user_id} · {date(t.created_at)}
                    </small>
                    <div className="row">
                      <button
                        className="btn secondary small"
                        onClick={() =>
                          act(
                            "Tinjau laporan pelanggan",
                            "/admin/tickets/" + t.id,
                            { status: "IN_REVIEW" },
                          )
                        }
                      >
                        Tinjau
                      </button>
                      <button
                        className="btn primary small"
                        onClick={() =>
                          act("Selesaikan laporan", "/admin/tickets/" + t.id, {
                            status: "RESOLVED",
                          })
                        }
                      >
                        Selesaikan
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <Empty
                  title="Semua baik-baik saja"
                  text="Laporan pelanggan akan muncul di sini."
                />
              )}
            </section>
          )}
          {tab === "audit" && (
            <section className="panel">
              <h3>Jejak aktivitas penting</h3>
              <p className="muted">
                100 aktivitas terbaru. Perubahan administratif menyimpan aktor,
                waktu, resource, dan alasan.
              </p>
              <AuditTable logs={data.audit_logs} />
            </section>
          )}
        </>
      )}
      {action && (
        <ActionModal
          action={action}
          close={() => setAction(null)}
          done={() => {
            setAction(null);
            load();
          }}
        />
      )}
      {voucher !== undefined && (
        <VoucherEditor
          voucher={voucher || undefined}
          close={() => setVoucher(undefined)}
          done={() => {
            setVoucher(undefined);
            load();
            notify("Voucher tersimpan.");
          }}
        />
      )}
      {category !== undefined && (
        <Modal
          title={category ? "Ubah kategori" : "Kategori baru"}
          close={() => setCategory(undefined)}
        >
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api(
                  "/admin/categories" + (category ? "/" + category.id : ""),
                  category ? "PATCH" : "POST",
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
                await refreshCatalog();
                setCategory(undefined);
                notify("Kategori tersimpan.");
                load();
              } catch (e) {
                notify((e as Error).message);
              }
            }}
          >
            <Field label="Nama kategori">
              <input
                name="name"
                required
                maxLength={80}
                defaultValue={category?.name}
              />
            </Field>
            <Field label="Ikon kategori">
              <select name="icon" defaultValue={category?.icon || "headphones"}>
                {[
                  "headphones",
                  "shirt",
                  "armchair",
                  "sparkles",
                  "bike",
                  "coffee",
                ].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <button className="btn primary">Simpan kategori</button>
          </form>
        </Modal>
      )}
      {order && (
        <Modal
          title={"Detail " + order.number}
          close={() => setOrder(null)}
          wide
        >
          <div className="summary-row">
            <b>Total {money(order.total)}</b>
            <Badge status={order.payment.status} />
          </div>
          <p>Referensi: {order.payment.reference}</p>
          <p className="muted">
            Tujuan: {order.address.recipient}, {order.address.detail},{" "}
            {order.address.city}
          </p>
          {order.seller_orders.map((s) => (
            <section className="panel" key={s.id}>
              <div className="panel-title">
                <b>{s.store.name}</b>
                <Badge status={s.status} />
              </div>
              {s.items.map((i) => (
                <p key={i.id}>
                  {i.name} × {i.quantity} · {money(i.unit_price * i.quantity)}
                </p>
              ))}
              <hr />
              <div className="summary-row">
                <span>Ongkir</span>
                <b>{money(s.shipping)}</b>
              </div>
              <div className="summary-row">
                <span>Komisi</span>
                <b>{money(s.commission)}</b>
              </div>
              <div className="summary-row">
                <span>Pendapatan bersih penjual</span>
                <b>{money(s.net_income)}</b>
              </div>
              {["PAID", "PROCESSING", "READY_TO_SHIP"].includes(s.status) && (
                <button
                  className="btn secondary small"
                  onClick={() => {
                    setOrder(null);
                    act(
                      "Refund sandbox sebelum pengiriman",
                      "/admin/seller-orders/" + s.id + "/refund",
                      {},
                    );
                  }}
                >
                  Refund pesanan toko
                </button>
              )}
            </section>
          ))}
        </Modal>
      )}
    </PortalLayout>
  );
}
function StoreCommission({
  store: s,
  rate,
  act,
}: {
  store: Store;
  rate: number;
  act: (title: string, path: string, body: Record<string, unknown>) => void;
}) {
  const [value, setValue] = useState(s.commission_rate ?? rate);
  return (
    <div className="store-commission">
      <b>{s.name}</b>
      <input
        aria-label={"Tarif " + s.name}
        type="number"
        min={0}
        max={100}
        value={value}
        onChange={(e) => setValue(Number(e.target.value))}
      />
      <span>%</span>
      <button
        className="btn secondary small"
        onClick={() =>
          act("Ubah tarif komisi toko", "/admin/stores/" + s.id + "/status", {
            status: "ACTIVE",
            commission_rate: value,
          })
        }
      >
        Simpan
      </button>
    </div>
  );
}
function AuditTable({ logs }: { logs: any[] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Waktu</th>
            <th>Aktor</th>
            <th>Aktivitas</th>
            <th>Resource</th>
            <th>Detail</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((l) => (
            <tr key={l.id}>
              <td>{dateTime(l.created_at)}</td>
              <td>{l.user_id ? "User #" + l.user_id : "Sistem"}</td>
              <td>
                <code>{l.action}</code>
              </td>
              <td>{l.resource}</td>
              <td>
                <small className="audit-details">
                  {typeof l.details === "string"
                    ? l.details
                    : JSON.stringify(l.details)}
                </small>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!logs.length && (
        <p className="table-empty">Aktivitas penting akan tercatat di sini.</p>
      )}
    </div>
  );
}
