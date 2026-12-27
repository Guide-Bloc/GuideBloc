import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { checkApiRateLimit } from "@/lib/rateLimit";

function noCache(res: NextResponse): NextResponse {
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.headers.set("Pragma", "no-cache");
  res.headers.set("Expires", "0");
  return res;
}

export async function middleware(req: NextRequest) {
  const host = req.headers.get("host") || "";
  const { pathname, searchParams } = req.nextUrl;

  // ─── 0. Global API Rate Limiter (Anti-DDoS / Abuse) ──────────────────────
  // Never rate-limit or cache NextAuth session/auth endpoints (prevents random client logouts)
  if (pathname.startsWith("/api/auth/")) {
    const res = NextResponse.next();
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.headers.set("Pragma", "no-cache");
    return res;
  }

  if (pathname.startsWith("/api/")) {
    const clientIp =
      req.headers.get("x-forwarded-for") ||
      req.headers.get("x-real-ip") ||
      "unknown";
    const rl = await checkApiRateLimit(clientIp, pathname);
    if (rl && !rl.allowed) {
      return NextResponse.json(
        {
          error: "Too Many Requests",
          message: `Rate limit exceeded. Please retry in ${rl.retryAfterSeconds}s.`,
          retryAfter: rl.retryAfterSeconds,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rl.retryAfterSeconds),
            "X-RateLimit-Limit": String(rl.limit),
            "X-RateLimit-Remaining": "0",
          },
        }
      );
    }
  }

  // ─── 1. Determine Local vs Real / Production Environment ─────────────────
  const isLocal =
    host.includes("localhost") ||
    host.includes("127.0.0.1") ||
    host.startsWith("192.168.") ||
    host.startsWith("10.") ||
    process.env.NODE_ENV === "development";

  // Maintenance mode is disabled by default so public users can access the platform.
  // It is only enabled if explicitly set to "true" via environment variables.
  const isMaintenanceMode =
    process.env.NEXT_PUBLIC_MAINTENANCE_MODE === "true" ||
    process.env.MAINTENANCE_MODE === "true";

  // Admin secret bypass parameter or cookie
  const bypassParam = searchParams.get("bypass_maintenance");
  const bypassCookie = req.cookies.get("guidebloc_maintenance_bypass")?.value;
  const isBypassed =
    bypassParam === "guidebloc_preview_2026" ||
    bypassCookie === "guidebloc_preview_2026";

  // ─── 2. Handle Maintenance Mode on Real / Live Website ───────────────────
  if (isMaintenanceMode && !isBypassed) {
    // Always allow the maintenance page itself
    if (pathname === "/maintenance") {
      return NextResponse.next();
    }

    // Return 503 Service Unavailable for API endpoints during maintenance
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        {
          error: "Service Unavailable",
          message: "GuideBloc platform is currently undergoing scheduled maintenance and Fuji testnet migration.",
        },
        { status: 503 }
      );
    }

    // Redirect all public and protected web pages to /maintenance
    const maintenanceUrl = new URL("/maintenance", req.url);
    const response = NextResponse.redirect(maintenanceUrl, 307);

    // If admin is activating bypass param, set cookie so subsequent navigation stays bypassed
    if (bypassParam === "guidebloc_preview_2026") {
      response.cookies.set("guidebloc_maintenance_bypass", "guidebloc_preview_2026", {
        path: "/",
        maxAge: 60 * 60 * 24 * 7, // 7 days
        httpOnly: true,
        sameSite: "lax",
      });
      return NextResponse.redirect(new URL(pathname, req.url));
    }

    return response;
  }

  // If on local (or bypassed) and user is accessing /maintenance, allow viewing it
  if (pathname === "/maintenance") {
    return NextResponse.next();
  }

  // ─── 2.5. Subdomain Routing (adm, guide & tourist.guidebloc.com) ─────────
  const cleanHost = host.split(":")[0].toLowerCase();
  const isMainDomain = cleanHost === "guidebloc.com" || cleanHost === "www.guidebloc.com";
  const isGuideSubdomain = cleanHost === "guide.guidebloc.com";
  const isTouristSubdomain = cleanHost === "tourist.guidebloc.com";
  const isAdminSubdomain = cleanHost === "adm.guidebloc.com";
  const ADMIN_ALLOWED_EMAIL = "rayhan@guidebloc.com";
  const isStaticOrApi =
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/auth/");

  // Prevent logged-in guides (especially PENDING/REJECTED) from re-entering login/register/verify-guide
  if (
    pathname === "/auth/login" ||
    pathname === "/auth/register" ||
    pathname === "/auth/verify-guide"
  ) {
    const authToken = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
    if (authToken && authToken.role === "GUIDE") {
      if (authToken.guideStatus !== "APPROVED") {
        const waitingTarget =
          isMainDomain || isTouristSubdomain || isAdminSubdomain
            ? "https://guide.guidebloc.com/waiting"
            : "/waiting";
        return NextResponse.redirect(new URL(waitingTarget, req.url));
      }
      if (pathname === "/auth/verify-guide") {
        const dashTarget = isGuideSubdomain
          ? "/dashboard/overview"
          : isMainDomain || isTouristSubdomain || isAdminSubdomain
          ? "https://guide.guidebloc.com/dashboard/overview"
          : "/dashboard/guide/overview";
        return NextResponse.redirect(new URL(dashTarget, req.url));
      }
    }
  }

  if (!isStaticOrApi) {
    // Redirect logged-in users away from main domain (guidebloc.com / www.guidebloc.com)
    // to their dedicated role subdomain so guidebloc.com is reserved for unauthenticated visitors.
    if (isMainDomain) {
      if (pathname === "/admin" || pathname.startsWith("/admin/")) {
        const subPath = pathname === "/admin" || pathname === "/admin/dashboard"
          ? "/dashboard"
          : pathname.slice("/admin".length);
        return NextResponse.redirect(
          new URL(`https://adm.guidebloc.com${subPath}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`)
        );
      }
      if (pathname === "/dashboard/tourist" || pathname.startsWith("/dashboard/tourist/")) {
        const subPath = pathname.slice("/dashboard/tourist".length) || "/bookings";
        return NextResponse.redirect(
          new URL(`https://tourist.guidebloc.com/dashboard${subPath}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`)
        );
      }
      if (pathname === "/dashboard/guide" || pathname.startsWith("/dashboard/guide/")) {
        const subPath = pathname.slice("/dashboard/guide".length) || "/overview";
        return NextResponse.redirect(
          new URL(`https://guide.guidebloc.com/dashboard${subPath}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`)
        );
      }

      const mainToken = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
      if (mainToken) {
        const mainTokenEmail = String(mainToken.email || "").trim().toLowerCase();
        const qs = searchParams.toString() ? `?${searchParams.toString()}` : "";

        if (mainToken.role === "ADMIN" && mainTokenEmail === ADMIN_ALLOWED_EMAIL) {
          return NextResponse.redirect(new URL(`https://adm.guidebloc.com/dashboard${qs}`));
        }
        if (mainToken.role === "GUIDE") {
          const target =
            mainToken.guideStatus !== "APPROVED"
              ? `https://guide.guidebloc.com/waiting${qs}`
              : `https://guide.guidebloc.com/dashboard/overview${qs}`;
          return NextResponse.redirect(new URL(target));
        }
        if (mainToken.role === "ADMIN") {
          return NextResponse.redirect(new URL(`https://guide.guidebloc.com/dashboard/overview${qs}`));
        }
        if (
          pathname === "/explore" ||
          pathname.startsWith("/gigs/") ||
          pathname.startsWith("/guides/")
        ) {
          return NextResponse.redirect(new URL(`https://tourist.guidebloc.com${pathname}${qs}`));
        }
        return NextResponse.redirect(new URL(`https://tourist.guidebloc.com/dashboard/bookings${qs}`));
      }
    }

    if (isAdminSubdomain) {
      const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
      if (!token) {
        const loginUrl = new URL("/auth/login", req.url);
        loginUrl.searchParams.set("callbackUrl", "https://adm.guidebloc.com/dashboard");
        return NextResponse.redirect(loginUrl);
      }
      const tokenEmail = String(token.email || "").trim().toLowerCase();
      if (tokenEmail !== ADMIN_ALLOWED_EMAIL || token.role !== "ADMIN") {
        const fallback =
          token.role === "GUIDE"
            ? token.guideStatus !== "APPROVED"
              ? "https://guide.guidebloc.com/waiting"
              : "https://guide.guidebloc.com/dashboard/overview"
            : token.role === "TOURIST"
            ? "https://tourist.guidebloc.com/dashboard/bookings"
            : "https://guidebloc.com/";
        return NextResponse.redirect(new URL(fallback));
      }

      if (pathname === "/") {
        return NextResponse.redirect(new URL("/dashboard", req.url));
      }
      if (pathname === "/dashboard") {
        return noCache(NextResponse.rewrite(new URL("/admin/dashboard", req.url)));
      }
      if (pathname === "/users" || pathname === "/revenue" || pathname === "/wallet") {
        return noCache(NextResponse.rewrite(new URL(`/admin${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`, req.url)));
      }
      if (pathname.startsWith("/admin/")) {
        return noCache(NextResponse.next());
      }
    }

    if (isGuideSubdomain) {
      const guideToken = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
      if (guideToken && guideToken.role === "GUIDE" && guideToken.guideStatus !== "APPROVED") {
        if (pathname !== "/waiting") {
          return NextResponse.redirect(new URL("/waiting", req.url));
        }
        return noCache(NextResponse.next());
      }
      if (pathname === "/waiting") {
        if (!guideToken) {
          return NextResponse.redirect(new URL("/auth/login", req.url));
        }
        if (guideToken.role === "TOURIST") {
          return NextResponse.redirect(new URL("https://tourist.guidebloc.com/dashboard/bookings"));
        }
        return NextResponse.redirect(new URL("/dashboard/overview", req.url));
      }
      if (pathname === "/") {
        if (guideToken && (guideToken.role === "GUIDE" || guideToken.role === "ADMIN")) {
          return NextResponse.redirect(new URL("/dashboard/overview", req.url));
        }
        return NextResponse.rewrite(new URL("/freelancer", req.url));
      }
      if (pathname === "/dashboard") {
        return NextResponse.redirect(new URL("/dashboard/overview", req.url));
      }
      if (pathname === "/dashboard/guide" || pathname.startsWith("/dashboard/guide/")) {
        const subPath = pathname.slice("/dashboard/guide".length) || "/overview";
        return NextResponse.redirect(new URL(`/dashboard${subPath}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`, req.url));
      }
      if (pathname === "/dashboard/tourist" || pathname.startsWith("/dashboard/tourist/")) {
        const subPath = pathname.slice("/dashboard/tourist".length) || "/bookings";
        return NextResponse.redirect(
          new URL(`https://tourist.guidebloc.com/dashboard${subPath}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`)
        );
      }
    }

    if (isTouristSubdomain) {
      const touristToken = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
      if (touristToken && touristToken.role === "GUIDE") {
        const target =
          touristToken.guideStatus !== "APPROVED"
            ? "https://guide.guidebloc.com/waiting"
            : "https://guide.guidebloc.com/dashboard/overview";
        return NextResponse.redirect(new URL(target));
      }
      if (pathname === "/") {
        return NextResponse.rewrite(new URL("/explore", req.url));
      }
      if (pathname === "/dashboard") {
        return NextResponse.redirect(new URL("/dashboard/bookings", req.url));
      }
      if (pathname === "/dashboard/tourist" || pathname.startsWith("/dashboard/tourist/")) {
        const subPath = pathname.slice("/dashboard/tourist".length) || "/bookings";
        return NextResponse.redirect(new URL(`/dashboard${subPath}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`, req.url));
      }
      if (pathname === "/dashboard/guide" || pathname.startsWith("/dashboard/guide/")) {
        const subPath = pathname.slice("/dashboard/guide".length) || "/overview";
        return NextResponse.redirect(
          new URL(`https://guide.guidebloc.com/dashboard${subPath}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`)
        );
      }
    }
  }

  // ─── 3. Role-Based Route Protection for Local / Active Platform ──────────
  if (pathname === "/waiting") {
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET,
    });
    if (!token) {
      return NextResponse.redirect(new URL("/auth/login", req.url));
    }
    if (token.role === "TOURIST") {
      return NextResponse.redirect(new URL("/dashboard/tourist/bookings", req.url));
    }
    if (token.role === "GUIDE" && token.guideStatus === "APPROVED") {
      return NextResponse.redirect(new URL("/dashboard/guide/overview", req.url));
    }
    return noCache(NextResponse.next());
  }

  if (pathname.startsWith("/dashboard") || pathname.startsWith("/admin")) {
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET,
    });

    if (!token) {
      const loginUrl = new URL("/auth/login", req.url);
      loginUrl.searchParams.set("callbackUrl", req.url);
      return NextResponse.redirect(loginUrl);
    }

    // Lock unapproved guides to /waiting on all dashboard routes (including meeting-point)
    if (token.role === "GUIDE" && token.guideStatus !== "APPROVED") {
      return NextResponse.redirect(new URL("/waiting", req.url));
    }

    // Rewrite clean subdomain paths:
    // guide.guidebloc.com/dashboard/* -> /dashboard/guide/*
    // tourist.guidebloc.com/dashboard/* -> /dashboard/tourist/*
    if (isGuideSubdomain && pathname.startsWith("/dashboard/") && !pathname.startsWith("/dashboard/meeting-point")) {
      if (token.role === "TOURIST") {
        return NextResponse.redirect(new URL("https://tourist.guidebloc.com/dashboard/bookings"));
      }
      if (token.role !== "GUIDE" && token.role !== "ADMIN") {
        return NextResponse.redirect(new URL("/auth/login", req.url));
      }
      const targetPath = `/dashboard/guide${pathname.slice("/dashboard".length)}`;
      return noCache(NextResponse.rewrite(new URL(`${targetPath}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`, req.url)));
    }

    if (isTouristSubdomain && pathname.startsWith("/dashboard/") && !pathname.startsWith("/dashboard/meeting-point")) {
      if (token.role === "GUIDE") {
        return NextResponse.redirect(new URL("https://guide.guidebloc.com/dashboard/overview"));
      }
      if (token.role !== "TOURIST" && token.role !== "ADMIN") {
        return NextResponse.redirect(new URL("/auth/login", req.url));
      }
      const targetPath = `/dashboard/tourist${pathname.slice("/dashboard".length)}`;
      return noCache(NextResponse.rewrite(new URL(`${targetPath}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`, req.url)));
    }

    // Guide dashboard protection
    if (pathname.startsWith("/dashboard/guide")) {
      if (token.role === "TOURIST") {
        return NextResponse.redirect(new URL("/dashboard/tourist/bookings", req.url));
      }
      if (token.role !== "GUIDE" && token.role !== "ADMIN") {
        return NextResponse.redirect(new URL("/auth/login", req.url));
      }
    }

    // Tourist dashboard protection
    if (pathname.startsWith("/dashboard/tourist")) {
      if (token.role === "GUIDE") {
        return NextResponse.redirect(new URL("/dashboard/guide/overview", req.url));
      }
      if (token.role !== "TOURIST" && token.role !== "ADMIN") {
        return NextResponse.redirect(new URL("/auth/login", req.url));
      }
    }

    // Admin dashboard protection
    if (pathname.startsWith("/admin")) {
      if (token.role !== "ADMIN") {
        const fallback = token.role === "GUIDE" ? "/dashboard/guide/overview" : "/dashboard/tourist/bookings";
        return NextResponse.redirect(new URL(fallback, req.url));
      }
    }
  }

  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/auth") ||
    pathname === "/waiting"
  ) {
    return noCache(NextResponse.next());
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, icon.png, apple-icon.png
     * - assets folder
     * - static image/font extensions
     */
    "/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|assets|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
