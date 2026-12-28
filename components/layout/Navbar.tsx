"use client";

import Link from "next/link";
import Image from "next/image";
import { useSession, signOut } from "next-auth/react";
import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X, User, Wallet, LogOut, LayoutDashboard, MessageSquare, Compass, CreditCard, Bell, CheckCheck, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import ThemeToggle from "@/components/theme/ThemeToggle";
import { toast } from "sonner";
import {
  getNotifications,
  markAllNotificationsRead,
  clearNotifications,
  NOTIFICATIONS_EVENT,
  type AppNotification,
} from "@/lib/notifications";

export default function Navbar() {
  const { data: session, status: sessionStatus, update } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  useEffect(() => {
    const sync = () => setNotifications(getNotifications());
    sync();
    window.addEventListener(NOTIFICATIONS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(NOTIFICATIONS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const [switchingRole, setSwitchingRole] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const user = session?.user as any;
  const [avatar, setAvatar] = useState<string | null>(null);
  const [profileName, setProfileName] = useState<string | null>(null);
  const isSuperAccount = Boolean(user?.canSwitchRole);

  const handleSwitchRole = async (targetRole: "ADMIN" | "GUIDE" | "TOURIST") => {
    if (!isSuperAccount || switchingRole || user?.role === targetRole) return;
    setSwitchingRole(true);
    try {
      const res = await fetch("/api/auth/switch-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: targetRole }),
      });
      const rawText = await res.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        throw new Error(`Unexpected response (${res.status}). Please refresh and try again.`);
      }
      if (!res.ok) {
        throw new Error(data.message || "Failed to switch role");
      }
      await update({ role: targetRole });
      setUserMenuOpen(false);
      setMobileOpen(false);
      toast.success(`Switched mode to ${targetRole}`);
      const isProdDomain =
        typeof window !== "undefined" &&
        window.location.hostname.endsWith("guidebloc.com");
      if (isProdDomain) {
        const subUrl =
          targetRole === "ADMIN"
            ? "https://adm.guidebloc.com/dashboard"
            : targetRole === "GUIDE"
            ? "https://guide.guidebloc.com/dashboard/overview"
            : "https://tourist.guidebloc.com/explore";
        window.location.href = subUrl;
        return;
      }
      const targetUrl =
        targetRole === "ADMIN"
          ? "/admin/dashboard"
          : targetRole === "GUIDE"
          ? "/dashboard/guide/overview"
          : "/explore";
      router.push(targetUrl);
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Unable to switch role");
    } finally {
      setSwitchingRole(false);
    }
  };

  useEffect(() => {
    const handleScroll = () => {
      const next = window.scrollY > 24;
      setScrolled((prev) => (prev !== next ? next : prev));
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (session) {
      if (user?.avatar && !user.avatar.startsWith("data:")) {
        setAvatar(user.avatar);
      }
      fetch("/api/users/profile")
        .then(async (res) => {
          if (!res.ok) return null;
          return res.json();
        })
        .then((data) => {
          if (data?.avatar) {
            setAvatar(data.avatar);
          }
          if (data?.name) {
            setProfileName(data.name);
          }
        })
        .catch((err) => console.error("Error loading navbar avatar:", err));
    } else {
      setAvatar(null);
      setProfileName(null);
    }
  }, [session, user?.avatar, user?.name]);

  const displayName = profileName || user?.name || "";

  const bleedPages = ["/", "/about", "/how-it-works", "/explore", "/verify", "/milestones", "/freelancer", "/team", "/help-center", "/safety", "/terms-of-service", "/privacy-policy", "/cookie-policy"];
  const shouldShowSpacer = !bleedPages.includes(pathname);

  const isGuide = user?.role === "GUIDE";
  const isAdmin = user?.role === "ADMIN";

  // Distinct top navbar formations per role (Guest / Tourist / Tour Guide / Admin)
  const navLinks = !session
    ? [
        { label: "Explore", href: "/explore" },
        { label: "Tutorial", href: "/how-it-works" },
        { label: "About", href: "/about" },
        { label: "Milestones", href: "/milestones" },
        { label: "For Guides", href: "/freelancer" },
      ]
    : isAdmin
    ? [
        { label: "Overview", href: "/admin/dashboard" },
        { label: "Users", href: "/admin/users" },
        { label: "Revenue", href: "/admin/revenue" },
        { label: "Wallet", href: "/admin/wallet" },
        { label: "Explore", href: "/explore" },
      ]
    : isGuide
    ? [
        { label: "Overview", href: "/dashboard/guide/overview" },
        { label: "Gigs", href: "/dashboard/guide/gigs" },
        { label: "Bookings", href: "/dashboard/guide/bookings" },
        { label: "Earnings", href: "/dashboard/guide/earnings" },
        { label: "Messages", href: "/dashboard/guide/messages" },
        { label: "Wallet", href: "/dashboard/guide/wallet" },
      ]
    : [
        { label: "Explore", href: "/explore" },
        { label: "My Bookings", href: "/dashboard/tourist/bookings" },
        { label: "Messages", href: "/dashboard/tourist/messages" },
        { label: "Wallet", href: "/dashboard/tourist/wallet" },
        { label: "Profile", href: "/dashboard/tourist/profile" },
      ];

  const isLinkActive = (href: string) => {
    if (href === "/explore") {
      return (
        pathname.startsWith("/explore") ||
        pathname.startsWith("/gigs") ||
        (Boolean(session) && !isGuide && !isAdmin && pathname === "/")
      );
    }
    if (href === "/admin/wallet") {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(href + "/");
  };

  const isDocked =
    scrolled ||
    shouldShowSpacer ||
    (Boolean(session) && (pathname === "/explore" || pathname === "/"));

  return (
    <>
      <div className="fixed top-0 inset-x-0 z-50 flex justify-center pointer-events-none">
        <nav className={cn(
          "pointer-events-auto relative transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-between whitespace-nowrap",
          isDocked
            ? "bg-dark-950 rounded-b-[26px] shadow-2xl px-4 sm:px-8 py-2.5 w-[calc(100%-56px)] sm:w-[92%] lg:w-auto lg:max-w-[94vw] lg:gap-10"
            : "bg-transparent shadow-none px-4 sm:px-8 py-4 w-full max-w-7xl gap-4"
        )}>
        {/* Left & Right Concave Inverted Fillets (visible when docked/scrolled) */}
        <div
          aria-hidden="true"
          className={cn(
            "block absolute -left-[24px] top-0 w-[26px] h-[24px] bg-dark-950 pointer-events-none transition-opacity duration-300",
            isDocked ? "opacity-100" : "opacity-0"
          )}
          style={{
            WebkitMaskImage: "radial-gradient(circle at 0% 100%, transparent 24px, black 24.5px)",
            maskImage: "radial-gradient(circle at 0% 100%, transparent 24px, black 24.5px)",
          }}
        />
        <div
          aria-hidden="true"
          className={cn(
            "block absolute -right-[24px] top-0 w-[26px] h-[24px] bg-dark-950 pointer-events-none transition-opacity duration-300",
            isDocked ? "opacity-100" : "opacity-0"
          )}
          style={{
            WebkitMaskImage: "radial-gradient(circle at 100% 100%, transparent 24px, black 24.5px)",
            maskImage: "radial-gradient(circle at 100% 100%, transparent 24px, black 24.5px)",
          }}
        />

        {/* Left Logo (pure white & transparent at top, glides inward when scrolled) */}
        <div
          className={cn(
            "flex items-center flex-shrink-0 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
            isDocked ? "translate-x-0" : "-translate-x-1"
          )}
        >
          <Link
            href="/"
            className="flex items-center group py-0.5 flex-shrink-0"
          >
            <Image 
              src="/assets/assemble.webp" 
              alt="GuideBloc. Logo" 
              width={140}
              height={36}
              priority
              className={cn(
                "h-8 md:h-9 w-auto object-contain transition-all duration-300 group-hover:scale-105",
                !isDocked && "brightness-0 invert drop-shadow-[0_2px_10px_rgba(255,255,255,0.28)]"
              )}
            />
          </Link>
        </div>

        {/* Center Menu Links (no background at top, glides together when scrolled) */}
        <div
          className={cn(
            "hidden lg:flex items-center flex-shrink-0 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
            isDocked ? "gap-1.5 scale-100" : "gap-3 scale-[1.02]"
          )}
        >
          {navLinks.map((link) => {
            const isActive = isLinkActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "relative px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all duration-300 whitespace-nowrap",
                  isActive
                    ? isDocked
                      ? "text-white bg-primary shadow-lg shadow-primary/20"
                      : "text-white bg-white/15 backdrop-blur-xs"
                    : "text-white/85 hover:text-white hover:bg-white/10"
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        {/* Right Action Menu (no background at top, glides inward when scrolled) */}
        <div
          className={cn(
            "hidden lg:flex items-center gap-2.5 flex-shrink-0 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
            isDocked ? "translate-x-0" : "translate-x-1"
          )}
        >
          {session && isSuperAccount && (
            <div
              className="flex items-center gap-0.5 bg-white/5 border border-white/10 rounded-full p-0.5"
              title="Switch Role"
            >
              {(["ADMIN", "GUIDE", "TOURIST"] as const).map((r) => {
                const active = user?.role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    disabled={switchingRole}
                    onClick={() => handleSwitchRole(r)}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50",
                      active
                        ? "bg-primary text-white shadow-sm"
                        : "text-white/60 hover:text-white hover:bg-white/10"
                    )}
                  >
                    {r === "ADMIN" ? "Admin" : r === "GUIDE" ? "Guide" : "Tourist"}
                  </button>
                );
              })}
            </div>
          )}
          <ThemeToggle />
          {session ? (
            <>
              {/* Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    const next = !notifOpen;
                    setNotifOpen(next);
                    setUserMenuOpen(false);
                    if (next && unreadCount > 0) {
                      markAllNotificationsRead();
                    }
                  }}
                  aria-label="Notifications"
                  className="relative p-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-white/85 hover:text-white transition-all cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-blue-500 text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>

                <AnimatePresence>
                  {notifOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      transition={{ duration: 0.18 }}
                      className="absolute right-0 mt-3 w-80 bg-dark-900/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/10 overflow-hidden z-50 text-white"
                    >
                      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                        <span className="text-xs font-bold text-white">Notifications</span>
                        {notifications.length > 0 && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => markAllNotificationsRead()}
                              className="text-[11px] text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 cursor-pointer"
                              title="Mark all as read"
                            >
                              <CheckCheck className="w-3.5 h-3.5" /> Read
                            </button>
                            <button
                              type="button"
                              onClick={() => clearNotifications()}
                              className="text-[11px] text-white/50 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                              title="Clear all"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Clear
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="max-h-72 overflow-y-auto divide-y divide-white/5">
                        {notifications.length === 0 ? (
                          <div className="px-4 py-8 text-center text-xs text-white/50">
                            No notifications yet.
                          </div>
                        ) : (
                          notifications.map((n) => (
                            <div
                              key={n.id}
                              className="px-4 py-3 hover:bg-white/5 transition-colors flex items-start gap-2.5"
                            >
                              <span
                                className={cn(
                                  "w-2 h-2 rounded-full mt-1.5 shrink-0",
                                  n.type === "success"
                                    ? "bg-emerald-400"
                                    : n.type === "warning"
                                    ? "bg-amber-400"
                                    : n.type === "error"
                                    ? "bg-rose-400"
                                    : "bg-sky-400"
                                )}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-white leading-tight">
                                  {n.title}
                                </p>
                                <p className="text-[11px] text-white/65 mt-0.5 leading-snug">
                                  {n.message}
                                </p>
                                <p className="text-[10px] text-white/40 mt-1">
                                  {new Date(n.createdAt).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </p>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="relative">
                <button
                  onClick={() => {
                    setUserMenuOpen(!userMenuOpen);
                    setNotifOpen(false);
                  }}
                  className="flex items-center gap-2 p-1 bg-white/5 hover:bg-white/10 border border-white/5 rounded-full transition-all pr-3.5 cursor-pointer"
                >
                  <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center overflow-hidden border border-white/10">
                    {avatar ? (
                      <img src={avatar} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-3.5 h-3.5 text-white" />
                    )}
                  </div>
                  <span className="text-xs font-semibold text-white/90">{displayName.split(" ")[0]}</span>
                </button>

                <AnimatePresence>
                  {userMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      transition={{ duration: 0.2 }}
                      className="absolute right-0 mt-3 w-56 bg-dark-900/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/10 py-2 z-50 text-white"
                    >
                      <div className="px-4 py-2.5 border-b border-white/5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-white truncate">{displayName}</p>
                          <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-primary/20 text-primary-300 border border-primary/30">
                            {isAdmin ? "Admin" : isGuide ? "Guide" : "Tourist"}
                          </span>
                        </div>
                        <p className="text-[10px] text-white/50 truncate mt-0.5">{user?.email}</p>
                      </div>

                      {isAdmin ? (
                        <>
                          <Link
                            href="/admin/dashboard"
                            className="flex items-center gap-2 px-4 py-2.5 text-xs text-white/70 hover:text-white hover:bg-white/5 transition-colors"
                            onClick={() => setUserMenuOpen(false)}
                          >
                            <LayoutDashboard className="w-4 h-4" /> Admin Overview
                          </Link>
                          <Link
                            href="/admin/wallet"
                            className="flex items-center gap-2 px-4 py-2.5 text-xs text-white/70 hover:text-white hover:bg-white/5 transition-colors"
                            onClick={() => setUserMenuOpen(false)}
                          >
                            <Wallet className="w-4 h-4" /> Treasury Wallet
                          </Link>
                        </>
                      ) : isGuide ? (
                        <>
                          <Link
                            href="/dashboard/guide/profile"
                            className="flex items-center gap-2 px-4 py-2.5 text-xs text-white/70 hover:text-white hover:bg-white/5 transition-colors"
                            onClick={() => setUserMenuOpen(false)}
                          >
                            <User className="w-4 h-4" /> Profile
                          </Link>
                          <Link
                            href="/dashboard/guide/subscription"
                            className="flex items-center gap-2 px-4 py-2.5 text-xs text-white/70 hover:text-white hover:bg-white/5 transition-colors"
                            onClick={() => setUserMenuOpen(false)}
                          >
                            <CreditCard className="w-4 h-4" /> Guide Plans
                          </Link>
                          <Link
                            href="/explore"
                            className="flex items-center gap-2 px-4 py-2.5 text-xs text-white/70 hover:text-white hover:bg-white/5 transition-colors"
                            onClick={() => setUserMenuOpen(false)}
                          >
                            <Compass className="w-4 h-4" /> Explore Tours
                          </Link>
                        </>
                      ) : (
                        <>
                          <Link
                            href="/dashboard/tourist/profile"
                            className="flex items-center gap-2 px-4 py-2.5 text-xs text-white/70 hover:text-white hover:bg-white/5 transition-colors"
                            onClick={() => setUserMenuOpen(false)}
                          >
                            <User className="w-4 h-4" /> Profile
                          </Link>
                          <Link
                            href="/dashboard/tourist/messages"
                            className="flex items-center gap-2 px-4 py-2.5 text-xs text-white/70 hover:text-white hover:bg-white/5 transition-colors"
                            onClick={() => setUserMenuOpen(false)}
                          >
                            <MessageSquare className="w-4 h-4" /> Messages
                          </Link>
                          <Link
                            href="/dashboard/tourist/wallet"
                            className="flex items-center gap-2 px-4 py-2.5 text-xs text-white/70 hover:text-white hover:bg-white/5 transition-colors"
                            onClick={() => setUserMenuOpen(false)}
                          >
                            <Wallet className="w-4 h-4" /> Wallet
                          </Link>
                          <Link
                            href="/dashboard/tourist/subscription"
                            className="flex items-center gap-2 px-4 py-2.5 text-xs text-white/70 hover:text-white hover:bg-white/5 transition-colors"
                            onClick={() => setUserMenuOpen(false)}
                          >
                            <CreditCard className="w-4 h-4" /> Membership
                          </Link>
                        </>
                      )}

                      <hr className="my-1.5 border-white/5" />

                      <button
                        onClick={() => signOut({ callbackUrl: "/" })}
                        className="flex items-center gap-2 px-4 py-2.5 text-xs text-red-400 hover:text-red-300 w-full text-left hover:bg-white/5 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" /> Sign Out
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </>
          ) : sessionStatus === "loading" ? (
            <div className="w-28 h-8 rounded-full bg-white/10 animate-pulse" />
          ) : (
            <>
              <Link 
                href="/auth/login" 
                className="border border-white/20 text-white/90 hover:text-white hover:bg-white/10 px-4 py-2 rounded-full text-xs font-semibold transition-all"
              >
                Log In
              </Link>
              <Link 
                href="/auth/register" 
                className="bg-white text-dark-950 hover:bg-white/90 px-5 py-2 rounded-full text-xs font-bold transition-all shadow-md shadow-white/5"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>

        {/* Mobile Action & Toggle Button */}
        <div className="flex lg:hidden items-center gap-1.5">
          <ThemeToggle />
          <button
            className="p-2 rounded-full hover:bg-white/10 text-white transition-colors"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        {/* Mobile Nav Menu */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, y: -15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="absolute top-full left-0 right-0 mt-2.5 bg-dark-950/95 backdrop-blur-xl border border-white/10 rounded-2xl p-4 space-y-2 shadow-2xl z-50 max-h-[80vh] overflow-y-auto"
            >
              {navLinks.map((link) => {
                const isActive = isLinkActive(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      "block text-xs font-semibold py-2.5 px-4 rounded-xl transition-all",
                      isActive 
                        ? "text-white bg-primary" 
                        : "text-white/70 hover:text-white hover:bg-white/5"
                    )}
                    onClick={() => setMobileOpen(false)}
                  >
                    {link.label}
                  </Link>
                );
              })}
              <hr className="border-white/5" />
              {session ? (
                <>
                  {isSuperAccount && (
                    <div className="px-2 py-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-white/40 mb-1.5 px-2">
                        Switch Role
                      </p>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(["ADMIN", "GUIDE", "TOURIST"] as const).map((r) => {
                          const active = user?.role === r;
                          return (
                            <button
                              key={r}
                              type="button"
                              disabled={switchingRole}
                              onClick={() => handleSwitchRole(r)}
                              className={cn(
                                "py-2 rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer",
                                active
                                  ? "bg-primary text-white"
                                  : "bg-white/5 text-white/70 hover:text-white hover:bg-white/10"
                              )}
                            >
                              {r === "ADMIN" ? "Admin" : r === "GUIDE" ? "Guide" : "Tourist"}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  {isGuide && (
                    <>
                      <Link
                        href="/dashboard/guide/profile"
                        className="block text-xs font-semibold py-2.5 px-4 rounded-xl text-white/80 hover:text-white hover:bg-white/5"
                        onClick={() => setMobileOpen(false)}
                      >
                        Profile
                      </Link>
                      <Link
                        href="/dashboard/guide/subscription"
                        className="block text-xs font-semibold py-2.5 px-4 rounded-xl text-white/80 hover:text-white hover:bg-white/5"
                        onClick={() => setMobileOpen(false)}
                      >
                        Guide Plans
                      </Link>
                    </>
                  )}
                  {!isAdmin && !isGuide && (
                    <Link
                      href="/dashboard/tourist/subscription"
                      className="block text-xs font-semibold py-2.5 px-4 rounded-xl text-white/80 hover:text-white hover:bg-white/5"
                      onClick={() => setMobileOpen(false)}
                    >
                      Membership
                    </Link>
                  )}
                  <button
                    onClick={() => { signOut({ callbackUrl: "/" }); setMobileOpen(false); }}
                    className="block w-full text-left text-xs font-semibold py-2.5 px-4 rounded-xl text-red-400 hover:bg-white/5"
                  >
                    Sign Out
                  </button>
                </>
              ) : sessionStatus === "loading" ? (
            <div className="w-28 h-8 rounded-full bg-white/10 animate-pulse" />
          ) : (
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <Link 
                    href="/auth/login" 
                    className="text-center text-xs font-semibold py-2.5 rounded-xl border border-white/10 text-white hover:bg-white/5"
                    onClick={() => setMobileOpen(false)}
                  >
                    Log In
                  </Link>
                  <Link 
                    href="/auth/register" 
                    className="text-center text-xs font-bold py-2.5 rounded-xl bg-white text-dark-950"
                    onClick={() => setMobileOpen(false)}
                  >
                    Sign Up
                  </Link>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        </nav>
      </div>

      {/* Spacer to prevent header overlaying layout */}
      {shouldShowSpacer && <div className="h-24 w-full" />}
    </>
  );
}
