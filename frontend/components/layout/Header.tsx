"use client"
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/frontend/components/ui/button";
import { useSession, signOut } from "next-auth/react";
import {
  User,
  Menu,
  Briefcase,
  Award,
  LayoutDashboard,
  LogOut,
  Instagram,
  Linkedin,
} from "lucide-react";
import Image from "next/image";
import logo from "@/public/images/logo.png";
import { ThemeToggle } from "./ThemeToggle";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/frontend/components/ui/dropdown-menu";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetClose,
} from "@/frontend/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/frontend/components/ui/avatar";
import { LoginModal } from "@/frontend/components/auth/LoginModal";

const BASE_NAV_LINKS = [
  { label: "Upcoming Trips", href: "/upcoming-trips" },
  { label: "Past Trips", href: "/past-trips" },
] as const;

const ADMIN_ROLES = ["super_admin", "trip_manager", "ambassador_coordinator", "support", "captain"];
const AMBASSADOR_ROLES = ["ambassador", "super_admin"];

export default function Header() {
  const session = useSession();
  const [userRole, setUserRole] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [scrolledDown, setScrolledDown] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolledDown(window.scrollY > 40);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (session.status !== "authenticated") {
      if (session.status === "unauthenticated") {
        setUserRole(null);
      }
      return;
    }

    const controller = new AbortController();
    fetch("/api/user/profile", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.role) setUserRole(data.role);
      })
      .catch(() => { });

    return () => controller.abort();
  }, [session.status]);

  const isAuthenticated = session.status === "authenticated";
  const userName = session.data?.user?.name;
  const userInitial = userName?.charAt(0)?.toUpperCase() ?? "U";
  const effectiveRole = userRole ?? ((session.data?.user as { role?: string } | undefined)?.role ?? null);
  const showAmbassador = effectiveRole ? AMBASSADOR_ROLES.includes(effectiveRole) : false;
  const showAdmin = effectiveRole ? ADMIN_ROLES.includes(effectiveRole) : false;
  const isTraveler = isAuthenticated && !showAmbassador && !showAdmin;
  const navLinks: Array<{ label: string; href: string; hasPulse?: boolean }> = isTraveler
    ? [
      ...BASE_NAV_LINKS,
      { label: "My Trips", href: "/my-trips" },
    ]
    : [
      ...BASE_NAV_LINKS,
      { label: "Captains", href: "/captains" },
      { label: "Campus Ambassador", href: "/ambassadors", hasPulse: true },
    ];

  const linkClass =
    "text-[11px] font-semibold uppercase tracking-[0.15em] bg-white dark:bg-black text-black dark:text-white rounded-full px-4 py-2 hover:opacity-90 transition-all shadow-sm";

  const hideHeader = scrolledDown && !mobileOpen && !loginModalOpen;

  return (
    <header
      className={`fixed top-0 px-3 py-3 md:px-4 md:py-6 flex justify-end left-0 right-0 z-50 w-full pointer-events-none transition-all duration-300 ${hideHeader ? "-translate-y-full opacity-0" : "translate-y-0 opacity-100"
        }`}
    >
      <div
        className={`container mx-auto flex items-start justify-between ${hideHeader ? "pointer-events-none" : "pointer-events-auto"
          }`}
      >
        {/* Left — Logo */}
        <div className="flex-shrink-0 transition-opacity duration-700 opacity-100 flex items-center">
          {/* Desktop logo: navigates to / */}
          <Link
            href="/"
            className="hidden md:flex items-center gap-2.5 rounded-full bg-white backdrop-blur-md border border-black/10 dark:border-white/20 p-1 lg:pr-4 transition-all duration-300 shadow-lg hover:scale-[1.03]"
          >
            <div className="w-12 h-12 rounded-full bg-white border border-black/10 overflow-hidden shrink-0 flex items-center justify-center">
              <Image src={logo} alt="CONSOUL INDIA logo" width={48} height={48} className="w-full h-full object-contain" priority />
            </div>
            <span className="hidden lg:inline-block text-xs font-black uppercase tracking-[0.18em] text-zinc-950">
              CONSOUL
            </span>
          </Link>
          {/* Mobile logo: tapping toggles the menu bar */}
          <button
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle Menu"
            className="md:hidden w-11 h-11 rounded-full bg-white backdrop-blur-md border border-black/10 dark:border-white/20 flex items-center justify-center p-0.5 overflow-hidden transition-all duration-300 shadow-lg active:scale-95"
          >
            <Image src={logo} alt="CONSOUL INDIA logo" width={42} height={42} className="w-full h-full object-contain rounded-full" priority />
          </button>
        </div>

        {/* Mobile nav */}
        <div className="md:hidden flex items-center">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <button
                aria-label="Toggle Menu"
                className="w-11 h-11 rounded-full bg-black dark:bg-white border border-black/20 dark:border-white/20 flex items-center justify-center shadow-xl active:scale-95 transition-transform"
              >
                <Menu className="h-5 w-5 text-white dark:text-black" />
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[300px] p-0 flex flex-col justify-between overflow-y-auto">
              <div>
                <SheetHeader className="px-6 pt-6 pb-4 border-b border-border">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-white border border-black/10 flex items-center justify-center p-0.5 overflow-hidden shadow-sm shrink-0">
                      <Image src={logo} alt="CONSOUL INDIA logo" width={36} height={36} className="w-full h-full object-contain rounded-full" />
                    </div>
                    <SheetTitle className="text-left text-sm font-black uppercase tracking-[0.14em] text-foreground">
                      CONSOUL INDIA
                    </SheetTitle>
                  </div>
                </SheetHeader>
                <div className="flex flex-col py-4">
                  {navLinks.map((link) => (
                    <SheetClose asChild key={link.href}>
                      <Link
                        href={link.href}
                        className="px-6 py-3 text-sm font-semibold uppercase tracking-[0.1em] text-foreground hover:bg-accent hover:text-accent-foreground transition-colors flex items-center gap-2"
                      >
                        {link.label}
                        {link.hasPulse && (
                          <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75" />
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-500" />
                          </span>
                        )}
                      </Link>
                    </SheetClose>
                  ))}

                  <div className="px-6 py-3 flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                      Theme
                    </span>
                    <ThemeToggle />
                  </div>

                  <div className="mx-6 my-2 h-px bg-border" />

                  {isAuthenticated ? (
                    <>
                      {!isTraveler && (
                        <SheetClose asChild>
                          <Link
                            href="/my-trips"
                            className="px-6 py-3 text-sm font-semibold uppercase tracking-[0.1em] text-foreground hover:bg-accent hover:text-accent-foreground transition-colors flex items-center gap-3"
                          >
                            <Briefcase className="h-4 w-4" />
                            My Trips & Bookings
                          </Link>
                        </SheetClose>
                      )}
                      <SheetClose asChild>
                        <Link
                          href="/profile"
                          className="px-6 py-3 text-sm font-semibold uppercase tracking-[0.1em] text-foreground hover:bg-accent hover:text-accent-foreground transition-colors flex items-center gap-3"
                        >
                          <User className="h-4 w-4" />
                          My Profile
                        </Link>
                      </SheetClose>

                      {showAmbassador && (
                        <SheetClose asChild>
                          <Link
                            href="/ambassador"
                            className="px-6 py-3 text-sm font-semibold uppercase tracking-[0.1em] text-foreground hover:bg-accent hover:text-accent-foreground transition-colors flex items-center gap-3"
                          >
                            <Award className="h-4 w-4" />
                            Ambassador Portal
                          </Link>
                        </SheetClose>
                      )}

                      {showAdmin && (
                        <SheetClose asChild>
                          <Link
                            href="/dashboard"
                            className="px-6 py-3 text-sm font-semibold uppercase tracking-[0.1em] text-foreground hover:bg-accent hover:text-accent-foreground transition-colors flex items-center gap-3"
                          >
                            <LayoutDashboard className="h-4 w-4" />
                            Admin Dashboard
                          </Link>
                        </SheetClose>
                      )}

                      <div className="mx-6 my-2 h-px bg-border" />

                      <button
                        onClick={() => signOut()}
                        className="px-6 py-3 text-sm font-semibold uppercase tracking-[0.1em] hover:bg-accent hover:text-accent-foreground transition-colors flex items-center gap-3 text-left w-full text-destructive"
                      >
                        <LogOut className="h-4 w-4" />
                        Log Out
                      </button>
                    </>
                  ) : (
                    <div className="px-6 py-3">
                      <Button
                        onClick={() => {
                          setMobileOpen(false);
                          setLoginModalOpen(true);
                        }}
                        className="w-full bg-black dark:bg-white text-white dark:text-black hover:opacity-90 font-bold text-xs uppercase tracking-[0.1em] rounded-full"
                      >
                        Login / Sign In
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {/* Social Media Links (Instagram & LinkedIn) */}
              <div className="p-6 border-t border-border mt-auto bg-muted/20">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground mb-3">
                  Connect With Us
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href="https://www.instagram.com/consoul.in"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-foreground/5 hover:bg-foreground/10 border border-border text-foreground text-xs font-semibold uppercase tracking-wider transition-colors group"
                  >
                    <Instagram className="w-4 h-4 text-orange-500 group-hover:scale-110 transition-transform" />
                    <span>Instagram</span>
                  </a>
                  <a
                    href="https://www.linkedin.com/company/consoul-india"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-foreground/5 hover:bg-foreground/10 border border-border text-foreground text-xs font-semibold uppercase tracking-wider transition-colors group"
                  >
                    <Linkedin className="w-4 h-4 text-sky-500 group-hover:scale-110 transition-transform" />
                    <span>LinkedIn</span>
                  </a>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-2 bg-black dark:bg-white border border-black/20 dark:border-white/20 rounded-full px-3 py-1.5 shadow-xl">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={link.hasPulse ? `${linkClass} flex items-center gap-1.5` : linkClass}
            >
              {link.label}
              {link.hasPulse && (
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-500" />
                </span>
              )}
            </Link>
          ))}

          <ThemeToggle />

          <span className="h-4 w-[1px] bg-white/30 dark:bg-black/30 mx-1" />

          {isAuthenticated ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 bg-white dark:bg-black text-black dark:text-white rounded-full px-3 py-1.5 shadow-sm hover:opacity-90 transition-all outline-none">
                  <Avatar className="w-6 h-6">
                    <AvatarFallback className="text-[10px] font-bold bg-black/10 dark:bg-white/10 text-black dark:text-white">
                      {userInitial}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.1em]">
                    {userName?.split(" ")[0]}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 mt-2">
                <DropdownMenuItem asChild>
                  <Link href="/my-trips" className="flex items-center gap-2 cursor-pointer">
                    <Briefcase className="h-4 w-4" />
                    My Trips & Bookings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/profile" className="flex items-center gap-2 cursor-pointer">
                    <User className="h-4 w-4" />
                    My Profile
                  </Link>
                </DropdownMenuItem>

                {(showAmbassador || showAdmin) && <DropdownMenuSeparator />}

                {showAmbassador && (
                  <DropdownMenuItem asChild>
                    <Link href="/ambassador" className="flex items-center gap-2 cursor-pointer">
                      <Award className="h-4 w-4" />
                      Ambassador Portal
                    </Link>
                  </DropdownMenuItem>
                )}

                {showAdmin && (
                  <DropdownMenuItem asChild>
                    <Link href="/dashboard" className="flex items-center gap-2 cursor-pointer">
                      <LayoutDashboard className="h-4 w-4" />
                      Admin Dashboard
                    </Link>
                  </DropdownMenuItem>
                )}

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  onClick={() => signOut()}
                  className="text-destructive cursor-pointer flex items-center gap-2"
                >
                  <LogOut className="h-4 w-4" />
                  Log Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button
              onClick={() => setLoginModalOpen(true)}
              className="bg-white dark:bg-black text-black dark:text-white hover:opacity-90 font-bold text-[10px] uppercase tracking-[0.1em] px-6 py-2 h-auto rounded-full shadow-sm"
            >
              Login
            </Button>
          )}
        </nav>
      </div>

      <LoginModal open={loginModalOpen} onOpenChange={setLoginModalOpen} />
    </header>
  );
}
