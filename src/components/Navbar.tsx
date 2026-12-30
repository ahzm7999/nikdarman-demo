"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarCheck2,
  FileHeart,
  Home,
  LayoutDashboard,
  Menu,
  PhoneCall,
  Stethoscope,
  X,
} from "lucide-react";
import { NikDarmanLogo } from "./MedicalIllustrations";
import { toPersianDigits } from "@/lib/jalali";

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "/", label: "صفحه اصلی", icon: Home },
    { href: "/#doctors", label: "پزشکان و دپارتمان‌ها", icon: Stethoscope },
    { href: "/booking", label: "نوبت‌دهی آنلاین", icon: CalendarCheck2 },
    { href: "/patient", label: "پورتال بیمار و پرونده", icon: FileHeart },
    { href: "/admin", label: "پنل مدیریت کلینیک", icon: LayoutDashboard },
  ];

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href.startsWith("/#")) return false;
    return pathname.startsWith(href);
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Brand Identity */}
        <Link
          href="/"
          className="flex items-center gap-2.5 shrink-0 whitespace-nowrap group"
        >
          <NikDarmanLogo className="w-9 h-9 shrink-0 transition-transform group-hover:scale-105" />
          <div className="flex flex-col">
            <span className="text-sm sm:text-base font-extrabold text-[#0F172A] leading-tight whitespace-nowrap">
              مرکز فوق‌تخصصی نیک‌درمان
            </span>
            <span className="text-[11px] font-medium text-[#0D9488] leading-tight whitespace-nowrap">
              NikDarman Medical Center
            </span>
          </div>
        </Link>

        {/* Desktop Single-Line Slim Navigation */}
        <nav
          aria-label="منوی اصلی"
          className="hidden lg:flex items-center gap-1 xl:gap-1.5"
        >
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs xl:text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-[#F0FDFA] text-[#0F766E] border border-teal-200/70"
                    : "text-slate-600 hover:text-[#0F172A] hover:bg-slate-100/80"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0 text-[#0D9488]" />
                <span className="whitespace-nowrap">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Desktop Right Action Buttons (Strictly Single-Line whitespace-nowrap) */}
        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          <a
            href="tel:02188991405"
            className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-slate-700 hover:border-teal-300 transition-colors whitespace-nowrap shrink-0"
          >
            <PhoneCall className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />
            <span className="whitespace-nowrap">
              {toPersianDigits("021-88991405")}
            </span>
          </a>

          <Link
            href="/booking"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs xl:text-[13px] font-bold shadow-sm transition-colors whitespace-nowrap shrink-0"
          >
            <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" />
            <span className="whitespace-nowrap">رزرو آنلاین نوبت</span>
          </Link>
        </div>

        {/* Mobile Menu Trigger */}
        <div className="flex lg:hidden items-center gap-2 shrink-0">
          <Link
            href="/booking"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0D9488] text-white text-xs font-bold whitespace-nowrap shrink-0"
          >
            <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" />
            <span className="whitespace-nowrap">رزرو نوبت</span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="p-2 rounded-lg border border-[#E2E8F0] text-[#0F172A] hover:bg-slate-100 transition-colors shrink-0"
            aria-label="باز کردن منوی موبایل"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Slide-Down Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E2E8F0] bg-white px-4 py-3 space-y-1.5 shadow-lg">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap ${
                  active
                    ? "bg-[#F0FDFA] text-[#0F766E] border border-teal-200"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Icon className="w-4 h-4 text-[#0D9488] shrink-0" />
                <span className="whitespace-nowrap">{item.label}</span>
              </Link>
            );
          })}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between px-2 text-xs text-slate-600">
            <span className="whitespace-nowrap">مرکز تماس شبانه‌روزی:</span>
            <a
              href="tel:02188991405"
              className="font-bold text-[#0F766E] whitespace-nowrap"
            >
              {toPersianDigits("021-88991405")}
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
