import {
  evaluateRouteRule,
  findRoutePermissionRule,
  PATH_PREFIXES_ALLOWED_FOR_ALL_AUTHENTICATED,
  SETTINGS_ADMIN_ONLY_PREFIXES,
  type PermissionMatrix,
} from "@/lib/permissions";
import { getCsrfCookieName, shouldValidateCsrf, validateDoubleSubmit } from "@/lib/security/csrf";
import { getToken } from "next-auth/jwt";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

function buildCsp(nonce: string) {
  const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "";
  const apiOrigin = apiBase ? new URL(apiBase).origin : "";
  const s3Bucket = process.env.PELICAN_AWS_BUCKET_NAME || "";
  const awsRegion = process.env.PELICAN_AWS_REGION || "";

  const buckets = new Set<string>();
  if (s3Bucket) {
    buckets.add(s3Bucket);
    if (s3Bucket.endsWith("-eu")) {
      buckets.add(s3Bucket.slice(0, -3));
    }
  }

  const s3Sources = Array.from(buckets).flatMap(bucket => {
    const out = [
      `https://${bucket}.s3.amazonaws.com`,
      `https://${bucket}.s3.us-east-1.amazonaws.com`,
    ];
    if (awsRegion) {
      out.push(`https://${bucket}.s3.${awsRegion}.amazonaws.com`);
    }
    return out;
  });

  const connectSources = [
    "'self'",
    apiOrigin,
    "https://firestore.googleapis.com",
    "https://api.qrserver.com",
    ...s3Sources,
  ]
    .filter(Boolean)
    .join(" ");

  const imgSources = ["'self'", "data:", "blob:", ...s3Sources].join(" ");

  // Nonce-based CSP: no 'unsafe-inline' and no 'unsafe-eval' in prod.
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    `img-src ${imgSources}`,
    `connect-src ${connectSources}`,
    "frame-ancestors 'none'",
  ].join("; ");
}

function withSecurityHeaders(res: NextResponse, nonce: string) {
  res.headers.set("Content-Security-Policy", buildCsp(nonce));
  return res;
}

/**
 * API paths that skip JWT checks. Add new public endpoints here; everything else under /api
 * requires a valid NextAuth session by default (defense in depth).
 */
const PUBLIC_API_PREFIXES = ["/api/auth", "/api/public-settings"] as const;

function isPublicApiPath(path: string): boolean {
  if (path === "/api/csrf" || path.startsWith("/api/csrf/")) {
    return true;
  }
  return PUBLIC_API_PREFIXES.some(prefix => path === prefix || path.startsWith(`${prefix}/`));
}

export async function middleware(req: NextRequest) {
  const url = req.nextUrl.clone();
  const path = url.pathname;
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce);
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const token = await getToken({ req });

  // API protection: JWT unless publicly allowlisted.
  if (path.startsWith("/api") || path.startsWith("/admin/api")) {
    const needsJwtAuth = !isPublicApiPath(path);

    if (needsJwtAuth && !token?.token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (shouldValidateCsrf(path, req.method) && !validateDoubleSubmit(req, getCsrfCookieName())) {
      return NextResponse.json({ error: "Invalid or missing CSRF token" }, { status: 403 });
    }

    const apiRes = NextResponse.next();
    apiRes.headers.set("X-Content-Type-Options", "nosniff");
    apiRes.headers.set("X-Frame-Options", "DENY");
    return apiRes;
  }

  const publicPaths = ["/home", "/signup", "/setup-password", "/forgotpassword", "/login"];
  const customerPaths = [
    "/customer/quote",
    "/customer/invoice",
    "/customer/terms",
    "/customer/qr",
    "/terms-conditions",
  ];

  if (!token?.token) {
    if (!publicPaths.includes(path) && !customerPaths.some(p => path.startsWith(p))) {
      url.pathname = "/login";
      return withSecurityHeaders(NextResponse.redirect(url), nonce);
    }
    return withSecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), nonce);
  }

  const isCustomerPath = customerPaths.some(p => path.startsWith(p));

  const isAuthPage =
    path.startsWith("/signup") ||
    path.startsWith("/setup-password") ||
    path.startsWith("/login") ||
    path.startsWith("/forgotpassword");

  if (token.has_password === false && !isAuthPage && !isCustomerPath) {
    url.pathname = "/signup";
    return withSecurityHeaders(NextResponse.redirect(url), nonce);
  }

  if (
    token.has_password !== false &&
    token.onboarding_status &&
    token.onboarding_status !== "completed" &&
    !isAuthPage &&
    !isCustomerPath
  ) {
    url.pathname = "/signup";
    return withSecurityHeaders(NextResponse.redirect(url), nonce);
  }

  if (token.has_password === false || isCustomerPath) {
    return withSecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), nonce);
  }

  const normalizeRole = (value?: string | null) => (value ?? "").trim().toLowerCase();
  const isAdmin =
    normalizeRole(token.role as string | undefined) === "admin" ||
    normalizeRole((token as { role_name?: string | null }).role_name ?? undefined) === "admin";
  const permissionMatrix = token.permissions as PermissionMatrix | undefined;

  if (isAuthPage && token.has_password !== false) {
    url.pathname = "/admin/dashboard";
    return withSecurityHeaders(NextResponse.redirect(url), nonce);
  }

  if (isAdmin && !path.startsWith("/admin")) {
    if (path !== "/admin/dashboard") {
      url.pathname = "/admin/dashboard";
      return withSecurityHeaders(NextResponse.redirect(url), nonce);
    }
  }

  if (path.startsWith("/admin/settings")) {
    const isExactSettings = path === "/admin/settings" || path === "/admin/settings/";
    if (isExactSettings) {
      url.pathname = isAdmin ? "/admin/settings/company" : "/admin/settings/my-profile";
      return withSecurityHeaders(NextResponse.redirect(url), nonce);
    }
    const isAdminOnlyPath = SETTINGS_ADMIN_ONLY_PREFIXES.some(p => path.startsWith(p));
    if (isAdminOnlyPath && !isAdmin) {
      url.pathname = "/admin/settings/my-profile";
      return withSecurityHeaders(NextResponse.redirect(url), nonce);
    }
    return withSecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), nonce);
  }

  if (PATH_PREFIXES_ALLOWED_FOR_ALL_AUTHENTICATED.some(p => path.startsWith(p))) {
    return withSecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), nonce);
  }

  const rule = findRoutePermissionRule(path);

  if (!permissionMatrix) {
    url.pathname = "/admin/unauthorized";
    return withSecurityHeaders(NextResponse.redirect(url), nonce);
  }

  const adminUnrestrictedPrefixes = ["/admin/dashboard"];

  if (!rule) {
    if (isAdmin && adminUnrestrictedPrefixes.some(prefix => path.startsWith(prefix))) {
      return withSecurityHeaders(
        NextResponse.next({ request: { headers: requestHeaders } }),
        nonce
      );
    }
    url.pathname = "/admin/unauthorized";
    return withSecurityHeaders(NextResponse.redirect(url), nonce);
  }

  if (!evaluateRouteRule(permissionMatrix, rule)) {
    url.pathname = "/admin/unauthorized";
    return withSecurityHeaders(NextResponse.redirect(url), nonce);
  }

  return withSecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), nonce);
}

export const config = {
  matcher: [
    {
      source: "/((?!api|admin/api|_next/static|_next/image|favicon.ico|Logo).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
    // API routes: JWT unless publicly allowlisted.
    "/api/:path*",
  ],
};
