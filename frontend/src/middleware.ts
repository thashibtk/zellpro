import { NextRequest, NextResponse } from "next/server";

const RESERVED_SUBDOMAINS = new Set(["www", "app", "api"]);

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/|media/).*)"],
};

export function middleware(request: NextRequest) {
  const url = request.nextUrl;
  const host = request.headers.get("host") || "";
  const hostname = host.split(":")[0].toLowerCase();
  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000").split(":")[0].toLowerCase();

  // Direct access to SaaS marketing, auth, admin, or explicit /sites/... paths
  if (
    url.pathname.startsWith("/admin") ||
    url.pathname.startsWith("/auth") ||
    url.pathname.startsWith("/sites")
  ) {
    return NextResponse.next();
  }

  // Root SaaS domain (zellpro.in, localhost, 127.0.0.1)
  if (hostname === rootDomain || hostname === "127.0.0.1" || hostname === `www.${rootDomain}`) {
    return NextResponse.next();
  }

  // app.zellpro.in -> Merchant Dashboard
  if (hostname === `app.${rootDomain}`) {
    const rewriteUrl = url.clone();
    rewriteUrl.pathname = url.pathname === "/" ? "/admin" : `/admin${url.pathname}`;
    return NextResponse.rewrite(rewriteUrl);
  }

  // Subdomain (<slug>.zellpro.in / <slug>.localhost) or Custom Domain (mystore.com)
  const subdomain = hostname.endsWith(`.${rootDomain}`)
    ? hostname.slice(0, -(rootDomain.length + 1))
    : hostname.endsWith(".localhost")
      ? hostname.slice(0, -".localhost".length)
      : "";

  if (subdomain && RESERVED_SUBDOMAINS.has(subdomain)) {
    return NextResponse.next();
  }

  const rewriteUrl = url.clone();
  rewriteUrl.pathname = `/sites/${encodeURIComponent(hostname)}${url.pathname === "/" ? "" : url.pathname}`;
  return NextResponse.rewrite(rewriteUrl);
}
