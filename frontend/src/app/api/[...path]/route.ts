import type { NextRequest } from "next/server";
export const dynamic = "force-dynamic";
async function proxy(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  const url = `${process.env.API_INTERNAL_URL || "http://127.0.0.1:8000"}/api/${path.map(encodeURIComponent).join("/")}${req.nextUrl.search}`;
  const headers = new Headers();
  for (const key of [
    "accept",
    "content-type",
    "cookie",
    "origin",
    "authorization",
    "idempotency-key",
    "x-payment-signature",
  ]) {
    const val = req.headers.get(key);
    if (val) headers.set(key, val);
  }
  try {
    const res = await fetch(url, {
      method: req.method,
      headers,
      redirect: "manual",
      cache: "no-store",
      ...(!["GET", "HEAD"].includes(req.method)
        ? { body: await req.arrayBuffer() }
        : {}),
    });
    const out = new Headers();
    for (const key of ["content-type", "content-disposition", "location"]) {
      const val = res.headers.get(key);
      if (val) out.set(key, val);
    }
    for (const cookie of res.headers.getSetCookie())
      out.append("set-cookie", cookie);
    out.set("Cache-Control", "no-store");
    return new Response(res.body, { status: res.status, headers: out });
  } catch {
    return Response.json(
      { message: "API belum tersedia. Periksa layanan backend." },
      { status: 503 },
    );
  }
}
export {
  proxy as GET,
  proxy as POST,
  proxy as PATCH,
  proxy as DELETE,
  proxy as PUT,
  proxy as HEAD,
};
