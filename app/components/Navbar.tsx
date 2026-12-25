"use client";

import React, { Suspense, useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Search, User, Monitor, Briefcase, Trophy, Heart, Film, Landmark, Microscope, Globe, Hash, Settings, Bookmark, Star, Edit3, Menu, X, Home, LayoutGrid, PlusCircle, Info, Anchor, Cpu } from "lucide-react";
import { motion, useScroll, useMotionValueEvent, AnimatePresence } from "framer-motion";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { ThemeToggle } from "./ThemeToggle";
import SeasonalToggle from "./SeasonalToggle";
import SeasonalLightsGarland from "./SeasonalLightsGarland";
import { useSeason } from "./SeasonalThemeProvider";
import { useTier } from "@/components/TierProvider";

let hasSeasonalHatDropped = false;


import SearchOverlay from "../../components/SearchOverlay";
import { HARDCODED_CATEGORIES } from "@/lib/categoryMapping";

const navItems = [
  { name: "Home", href: "/", icon: Home },
  { name: "Categories", href: "/categories", icon: LayoutGrid },
  { name: "Contribute", href: "/contribute", icon: PlusCircle },
  { name: "About", href: "/about", icon: Info },
];

// Remove the old hardcoded categories array as we now use HARDCODED_CATEGORIES

function NavbarCategoryFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const activeCategory = searchParams.get("category");

  const handleCategoryClick = (name: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (activeCategory === name) {
      params.delete("category");
    } else {
      params.set("category", name);
    }
    router.push(`/?${params.toString()}`);
  };

  if (pathname !== "/" && !activeCategory) {
    return null;
  }

  return (
    <div className="w-full md:max-w-7xl md:mx-auto px-4 md:px-8 mb-3 md:mb-6 mt-3 md:mt-6">
      <div className="flex items-center gap-3 overflow-x-auto hide-scrollbar py-1">
        {HARDCODED_CATEGORIES.filter(cat => cat.isPrimary).map((cat) => {
          const Icon = cat.icon;
          const isActive = activeCategory === cat.name;
          return (
            <button
              key={cat.name}
              type="button"
              onClick={() => handleCategoryClick(cat.name)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full whitespace-nowrap text-sm font-medium transition-all shadow-sm border ${isActive
                ? "bg-indigo-600 text-white border-indigo-600 shadow-md"
                : "bg-white text-gray-500 border-gray-200 hover:text-indigo-600 hover:border-indigo-600 dark:bg-slate-800/50 dark:border-slate-700 dark:text-slate-400 dark:hover:text-indigo-400"
                } dark:shadow-none`}
            >
              <Icon size={14} className={isActive ? "text-white" : "text-gray-400 dark:text-slate-400"} />
              <span className="hidden sm:block">
                {cat.shortName || cat.name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function Navbar() {
  const { scrollY } = useScroll();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const { tier } = useTier();
  const { season, mounted: seasonMounted, fxMode, prefersReducedMotion } = useSeason();
  const [animateCap, setAnimateCap] = useState(false);

  useEffect(() => {
    if (
      seasonMounted &&
      (season === "christmas" || season === "new-year") &&
      !hasSeasonalHatDropped &&
      fxMode === "on" &&
      !prefersReducedMotion
    ) {
      setAnimateCap(true);
    }
  }, [seasonMounted, season, fxMode, prefersReducedMotion]);
  const [userName, setUserName] = useState<string>("User");


  const checkAuth = () => {
    import("js-cookie").then((Cookies) => {
      const token = Cookies.default.get("access_token");
      if (token) {
        setIsLoggedIn(true);
        try {
          const payloadBase64 = token.split(".")[1];
          const sanitizedPayload = payloadBase64.replace(/-/g, '+').replace(/_/g, '/');
          const decodedPayload = JSON.parse(decodeURIComponent(escape(atob(sanitizedPayload))));
          setUserRole(decodedPayload.role?.toUpperCase() || "VIEWER");
          setUserName(decodedPayload.display_name || decodedPayload.email || "User");
        } catch (e) {
          console.error("Failed to decode token", e);
          setUserRole("VIEWER");
        }
      } else {
        setIsLoggedIn(false);
        setUserRole(null);
        setUserName("User");
      }
      setIsAuthLoading(false);
    });
  };

  useEffect(() => {
    checkAuth();

    const handleAuthChange = () => {
      checkAuth();
    };
    
    window.addEventListener('auth-change', handleAuthChange);

    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener('auth-change', handleAuthChange);
    };
  }, []);

  useMotionValueEvent(scrollY, "change", (latest) => {
    setIsScrolled(latest > 50);
  });

  const isAdminOrPublisher = userRole === "ADMIN" || userRole === "PUBLISHER";

  return (
    <>
      <SearchOverlay isOpen={searchOpen} onClose={() => setSearchOpen(false)} />

      <div className="fixed top-0 left-0 right-0 z-50 pointer-events-none flex justify-center md:px-4">
        <motion.header
          className="md:pt-4 w-full flex justify-center pointer-events-auto"
          initial={{ width: "100%", maxWidth: "1280px" }}
          animate={{
            width: "100%",
            maxWidth: isScrolled ? "800px" : "1280px"
          }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="w-full">
            <nav className={`relative bg-[#0f172a]/80 backdrop-blur-[12px] border-b md:border border-white/10 px-4 md:px-6 py-3 flex items-center justify-between shadow-lg transition-all ${isScrolled ? "md:rounded-full" : "rounded-none md:rounded-full"}`}>
              <SeasonalLightsGarland />
              {/* Logo */}
              <Link href="/" className="flex items-center gap-2 group flex-shrink-0">
                <div className="relative">
                  <div className="w-8 h-8 md:w-9 md:h-9 bg-indigo-600/20 ring-1 ring-white/10 rounded-xl flex items-center justify-center shadow-md shadow-indigo-500/10 group-hover:scale-105 transition-transform duration-300 overflow-hidden">
                    <img src="/favicon.ico" alt="Logo" className="w-full h-full object-cover" />
                  </div>
                  {seasonMounted && season === "christmas" && (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 36 32"
                      onAnimationEnd={(e) => {
                        if (e.animationName === "santa-cap-drop") {
                          hasSeasonalHatDropped = true;
                          setAnimateCap(false);
                        }
                      }}
                      className={`w-7 h-7 md:w-[30px] md:h-[30px] absolute -top-[13px] -left-[7px] pointer-events-none z-10 overflow-visible drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)] ${
                        animateCap ? "santa-cap-drop" : "santa-cap-rest"
                      }`}
                    >
                      <defs>
                        <linearGradient id="rpSantaFelt" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#ef4444" />
                          <stop offset="55%" stopColor="#dc2626" />
                          <stop offset="100%" stopColor="#991b1b" />
                        </linearGradient>
                        <radialGradient id="rpSantaFluff" cx="38%" cy="32%" r="68%">
                          <stop offset="0%" stopColor="#ffffff" />
                          <stop offset="75%" stopColor="#f1f5f9" />
                          <stop offset="100%" stopColor="#cbd5e1" />
                        </radialGradient>
                      </defs>

                      {/* Soft drooping tail & pom-pom (lags behind landing like fabric) */}
                      <g className={animateCap ? "santa-cap-tail-flop" : "santa-cap-tail-rest"}>
                        <path
                          d="M17.5 6.8 C24.5 5.2, 30.2 9.4, 31.4 17.2 C28.2 15.6, 25.0 13.0, 21.8 11.4 Z"
                          fill="url(#rpSantaFelt)"
                        />
                        <path
                          d="M20.2 8.2 C25.2 7.5, 28.8 10.6, 30.2 15.2"
                          stroke="rgba(255,255,255,0.28)"
                          strokeWidth="1.2"
                          strokeLinecap="round"
                          fill="none"
                        />
                        <circle cx="31.3" cy="18.1" r="3.4" fill="url(#rpSantaFluff)" />
                        <circle cx="30.2" cy="17.0" r="1.1" fill="#ffffff" opacity="0.85" />
                      </g>

                      {/* Main cap crown */}
                      <path
                        d="M5.2 21.8 C5.8 12.2, 11.5 5.6, 18.8 6.4 C22.5 6.8, 25.4 11.5, 26.2 21.8 Z"
                        fill="url(#rpSantaFelt)"
                      />
                      {/* Subtle fabric crease highlight */}
                      <path
                        d="M8.8 19.6 C9.6 13.2, 13.2 8.8, 17.4 8.5"
                        stroke="rgba(255,255,255,0.25)"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        fill="none"
                      />
                      <path
                        d="M19.6 12.2 C21.2 14.5, 22.0 17.4, 22.4 20.4"
                        stroke="rgba(127,29,29,0.45)"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                        fill="none"
                      />

                      {/* Fluffy scalloped fur brim */}
                      <g className={animateCap ? "santa-cap-brim-flex" : undefined}>
                        <path
                          d="M4.0 21.2 C4.0 19.2, 6.2 18.4, 8.2 19.0 C9.6 17.8, 12.2 17.8, 13.8 18.9 C15.6 17.7, 18.4 17.7, 20.0 18.9 C21.8 17.8, 24.4 18.0, 25.6 19.3 C27.2 19.0, 28.6 20.2, 28.4 21.9 C28.2 23.6, 26.6 24.6, 24.8 24.2 C23.2 25.0, 20.8 24.9, 19.2 24.1 C17.4 25.0, 14.8 25.0, 13.0 24.1 C11.2 25.0, 8.8 24.9, 7.2 24.0 C5.2 24.3, 4.0 22.9, 4.0 21.2 Z"
                          fill="url(#rpSantaFluff)"
                        />
                      </g>
                    </svg>
                  )}
                  {seasonMounted && season === "new-year" && (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 36 32"
                      onAnimationEnd={(e) => {
                        if (e.animationName === "santa-cap-drop") {
                          hasSeasonalHatDropped = true;
                          setAnimateCap(false);
                        }
                      }}
                      className={`w-7 h-7 md:w-[30px] md:h-[30px] absolute -top-[14px] -left-[7px] pointer-events-none z-10 overflow-visible drop-shadow-[0_2px_5px_rgba(0,0,0,0.5)] ${
                        animateCap ? "santa-cap-drop" : "santa-cap-rest"
                      }`}
                    >
                      <defs>
                        <linearGradient id="rpNyHatBody" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#1e293b" />
                          <stop offset="55%" stopColor="#0f172a" />
                          <stop offset="100%" stopColor="#334155" />
                        </linearGradient>
                        <linearGradient id="rpNyGold" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#fef08a" />
                          <stop offset="50%" stopColor="#facc15" />
                          <stop offset="100%" stopColor="#ca8a04" />
                        </linearGradient>
                        <clipPath id="rpNyConeClip">
                          <path d="M5.5 22.2 L16.2 4.2 L26.5 22.2 Z" />
                        </clipPath>
                      </defs>

                      {/* Shimmering gold tinsel pom-pom at peak (reuses tail wobble!) */}
                      <g className={animateCap ? "santa-cap-tail-flop" : "santa-cap-tail-rest"} style={{ transformOrigin: "16.2px 5.2px" }}>
                        <path
                          d="M16.2 0.2 L17.3 3.2 L20.5 3.6 L17.9 5.3 L18.7 8.2 L16.2 6.5 L13.7 8.2 L14.5 5.3 L11.9 3.6 L15.1 3.2 Z"
                          fill="url(#rpNyGold)"
                        />
                        <circle cx="16.2" cy="4.4" r="1.4" fill="#fffbeb" opacity="0.9" />
                      </g>

                      {/* Midnight-navy party hat cone */}
                      <path
                        d="M5.5 22.2 L16.2 4.2 L26.5 22.2 Z"
                        fill="url(#rpNyHatBody)"
                        stroke="rgba(250,204,21,0.45)"
                        strokeWidth="0.6"
                      />

                      {/* Diagonal champagne-gold foil stripes clipped inside cone */}
                      <g clipPath="url(#rpNyConeClip)">
                        <path d="M4 13 L26 6" stroke="url(#rpNyGold)" strokeWidth="2.1" opacity="0.9" />
                        <path d="M2 19.2 L28 11.2" stroke="url(#rpNyGold)" strokeWidth="2.1" opacity="0.85" />
                        <path d="M10 4.5 L11.5 22" stroke="rgba(255,255,255,0.18)" strokeWidth="2" />
                      </g>

                      {/* Ruffled champagne-gold brim */}
                      <g className={animateCap ? "santa-cap-brim-flex" : undefined}>
                        <path
                          d="M4.2 21.8 C4.2 20.1, 6.2 19.4, 8.0 20.0 C9.6 18.8, 12.2 18.8, 13.8 19.9 C15.5 18.8, 18.1 18.8, 19.8 19.9 C21.4 18.8, 24.0 18.9, 25.4 20.0 C26.8 19.6, 28.1 20.6, 28.0 22.0 C27.9 23.4, 26.2 24.2, 24.6 23.8 C22.8 24.6, 20.4 24.5, 18.8 23.7 C17.0 24.6, 14.6 24.6, 12.8 23.7 C11.0 24.6, 8.6 24.5, 7.0 23.7 C5.4 24.0, 4.2 23.0, 4.2 21.8 Z"
                          fill="url(#rpNyGold)"
                        />
                      </g>
                    </svg>
                  )}
                </div>
                <div className="flex md:hidden items-center">
                  <span className="text-white font-bold text-lg tracking-tight">RelayPost</span>
                </div>
                <AnimatePresence mode="wait" initial={false}>
                  {!isScrolled && (
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      transition={{ duration: 0.3 }}
                      className="hidden md:flex items-center"
                    >
                      <span className="text-white font-bold text-lg tracking-tight">RelayPost</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Link>

              {/* Links - Desktop */}
              <div className="hidden md:flex items-center gap-1 lg:gap-8">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      className="relative px-3 py-2 text-slate-300 hover:text-white transition-all group rounded-lg overflow-hidden flex items-center justify-center min-w-[40px]"
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        {isScrolled ? (
                          <motion.div
                            key="icon"
                            initial={{ scale: 0, opacity: 0, y: 10 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0, opacity: 0, y: -10 }}
                            transition={{ duration: 0.2 }}
                            title={item.name}
                          >
                            <Icon size={20} className="text-slate-300 group-hover:scale-110 group-hover:text-white transition-all" />
                          </motion.div>
                        ) : (
                          <motion.span
                            key="text"
                            initial={{ opacity: 0, y: -5 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 5 }}
                            transition={{ duration: 0.2 }}
                            className="font-medium text-sm hidden md:block"
                          >
                            {item.name}
                          </motion.span>
                        )}
                      </AnimatePresence>
                      <motion.div
                        className="absolute bottom-1 left-1/2 -translate-x-1/2 w-0 h-0.5 bg-indigo-500 rounded-full group-hover:w-4 transition-all"
                      />
                    </Link>
                  );
                })}
              </div>

              {/* Action icons */}
              <div className="flex items-center gap-2 md:gap-4">
                <div
                  className="relative hidden xl:block cursor-pointer"
                  title={isScrolled ? "Search" : undefined}
                  onClick={() => setSearchOpen(true)}
                >
                  <input
                    readOnly
                    className={`bg-slate-800/50 border-none rounded-full py-2 pl-4 pr-10 text-sm text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all placeholder-slate-400 shadow-inner cursor-pointer ${isScrolled ? "w-10 opacity-0 pointer-events-none" : "w-48 opacity-100"
                      }`}
                    placeholder="Search..."
                    type="text"
                  />
                  <Search size={18} className={`absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 pointer-events-none transition-colors ${isScrolled ? "scale-110" : "scale-100"}`} />
                </div>

                {/* Mobile Search Icon */}
                <button
                  onClick={() => setSearchOpen(true)}
                  className="flex xl:hidden w-9 h-9 md:w-10 md:h-10 items-center justify-center text-slate-400 hover:text-white transition-all rounded-full bg-white/5 border border-white/10"
                >
                  <Search size={18} />
                </button>

                <SeasonalToggle />
                <ThemeToggle />

                {isAuthLoading ? (
                  <div className="w-10 h-10 md:w-24 md:h-10 ml-2 rounded-full animate-pulse bg-slate-800/50"></div>
                ) : isLoggedIn ? (
                  isAdminOrPublisher ? (
                    <Link href="/admin/dashboard" className="w-9 h-9 md:w-10 md:h-10 rounded-full bg-indigo-600/30 border border-indigo-500 flex items-center justify-center text-indigo-400 hover:text-indigo-300 hover:bg-indigo-600/50 transition-colors shadow-lg" title="Go to Dashboard">
                      <Monitor size={18} />
                    </Link>
                  ) : (
                    <div className="relative" ref={dropdownRef}>
                      <button
                        onClick={() => setDropdownOpen(!dropdownOpen)}
                        className="w-9 h-9 md:w-10 md:h-10 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white transition-colors focus:ring-2 focus:ring-indigo-500 outline-none"
                      >
                        <User size={18} />
                      </button>

                      <AnimatePresence>
                        {dropdownOpen && (
                          <motion.div
                            initial={{ opacity: 0, y: 10, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 10, scale: 0.95 }}
                            transition={{ duration: 0.15 }}
                            className="absolute right-0 mt-3 w-56 bg-slate-800 border border-slate-700 rounded-xl overflow-hidden shadow-2xl py-2"
                          >
                            <div className="px-4 py-3 border-b border-slate-700/50 mb-1 flex flex-col gap-0.5">
                              <p className="text-xs text-slate-400">Signed in as</p>
                              <p className="text-sm font-semibold text-white truncate">{userName}</p>
                              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 mt-1 rounded w-fit ${
                                tier === "pro"
                                  ? "bg-violet-900/50 text-violet-300 border border-violet-800"
                                  : tier === "plus"
                                  ? "bg-indigo-900/50 text-indigo-300 border border-indigo-800"
                                  : "bg-slate-700 text-slate-300"
                              }`}>
                                {tier.toUpperCase()} Plan
                              </span>
                            </div>

                            <Link href="/profile" className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-300 hover:text-white hover:bg-slate-700/50 transition-colors">
                              <Settings size={16} className="text-slate-400" /> Profile
                            </Link>
                            <Link href="/profile/saved" className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-300 hover:text-white hover:bg-slate-700/50 transition-colors">
                              <Bookmark size={16} className="text-slate-400" /> Saved Articles
                            </Link>

                            <Link href="/profile/contributions" className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-300 hover:text-white hover:bg-slate-700/50 transition-colors">
                              <Edit3 size={16} className="text-slate-400" /> Contributions
                            </Link>

                            <div className="border-t border-slate-700/50 mt-1 pt-1">
                              <button
                                onClick={() => {
                                  import("js-cookie").then((Cookies) => {
                                    Cookies.default.remove("access_token");
                                    localStorage.removeItem("auth_token");
                                    window.location.reload();
                                  });
                                }}
                                className="flex items-center gap-3 px-4 py-2.5 text-sm text-red-400 hover:text-red-300 hover:bg-slate-700/50 transition-colors w-full text-left"
                              >
                                Sign out
                              </button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )
                ) : (
                  <div className="hidden md:flex items-center gap-3 ml-2">
                    <Link 
                      href="/login" 
                      onClick={() => {
                        import("@/lib/redirectHelper").then(({ RedirectHelper }) => RedirectHelper.saveTarget());
                      }} 
                      className="text-slate-300 hover:text-white font-medium text-sm transition-colors px-2"
                    >
                      Login
                    </Link>
                    <Link 
                      href="/register" 
                      onClick={() => {
                        import("@/lib/redirectHelper").then(({ RedirectHelper }) => RedirectHelper.saveTarget());
                      }} 
                      className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-full font-medium text-sm transition-colors cursor-pointer shadow-lg"
                    >
                      Sign Up
                    </Link>
                  </div>
                )}

                {/* Mobile Menu Toggle */}
                <button
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  className="flex md:hidden w-9 h-9 md:w-10 md:h-10 items-center justify-center text-white bg-white/5 rounded-full"
                >
                  {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
                </button>
              </div>
            </nav>
          </div>
        </motion.header>
      </div>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, x: "100%" }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed inset-0 z-[60] bg-[#0f172a] p-6 flex flex-col pt-24"
          >
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-6 right-6 flex w-9 h-9 items-center justify-center text-white"
            >
              <X size={24} />
            </button>
            <div className="flex flex-col gap-6 mb-12">

              <Link onClick={() => setMobileMenuOpen(false)} className="text-2xl font-bold text-white flex items-center justify-between" href="/">Home</Link>
              <Link onClick={() => setMobileMenuOpen(false)} className="text-2xl font-bold text-slate-300" href="/categories">Categories</Link>
              <Link onClick={() => setMobileMenuOpen(false)} className="text-2xl font-bold text-slate-300" href="/about">About Us</Link>
              <Link onClick={() => setMobileMenuOpen(false)} className="text-2xl font-bold text-slate-300" href="/contribute">Contribute</Link>
            </div>

            <div className="mt-auto space-y-4">
              {!isLoggedIn && (
                <>
                  <Link 
                    onClick={() => {
                      setMobileMenuOpen(false);
                      import("@/lib/redirectHelper").then(({ RedirectHelper }) => RedirectHelper.saveTarget());
                    }} 
                    href="/login" 
                    className="block w-full py-4 text-center text-white font-bold border border-white/10 rounded-2xl"
                  >
                    Login
                  </Link>
                  <Link 
                    onClick={() => {
                      setMobileMenuOpen(false);
                      import("@/lib/redirectHelper").then(({ RedirectHelper }) => RedirectHelper.saveTarget());
                    }} 
                    href="/register" 
                    className="block w-full py-4 text-center bg-indigo-600 text-white font-bold rounded-2xl"
                  >
                    Create Account
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className={`${pathname === '/' ? 'h-20 md:h-28' : 'h-[60px] md:h-28'}`}></div>

      <Suspense
        fallback={
          <div className="max-w-7xl mx-auto px-4 md:px-8 mb-6 mt-4 md:mt-6 min-h-[52px]" aria-hidden />
        }
      >
        <NavbarCategoryFilters />
      </Suspense>
    </>
  );
}
