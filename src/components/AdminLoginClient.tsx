"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { NikDarmanLogo } from "./MedicalIllustrations";
import { toPersianDigits } from "@/lib/jalali";
import {
  DEMO_ADMIN_PASS,
  DEMO_ADMIN_USER,
  forceInstantDemoLogin,
  isDemoAdminAuthenticated,
  loginDemoAdmin,
} from "@/lib/client-auth";

export function AdminLoginClient() {
  const router = useRouter();
  const [username, setUsername] = useState(DEMO_ADMIN_USER);
  const [password, setPassword] = useState(DEMO_ADMIN_PASS);
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isDemoAdminAuthenticated()) {
      router.replace("/admin");
    }
  }, [router]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    const res = loginDemoAdmin(username, password);
    if (!res.ok) {
      setErrorMsg(res.error || "نام کاربری یا رمز عبور اشتباه است.");
      setLoading(false);
      return;
    }
    router.push("/admin");
  };

  const handleOneClickDemo = () => {
    setLoading(true);
    setErrorMsg(null);
    setUsername(DEMO_ADMIN_USER);
    setPassword(DEMO_ADMIN_PASS);
    forceInstantDemoLogin();
    router.push("/admin");
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        {/* Top Back Link */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#0D9488] transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowRight className="w-4 h-4 shrink-0" />
            <span>بازگشت به وب‌سایت نیک‌درمان</span>
          </Link>
          <span className="text-xs font-semibold text-slate-400 whitespace-nowrap shrink-0">
            سامانه یکپارچه {toPersianDigits("1405")}
          </span>
        </div>

        {/* Main Login Card */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-medical overflow-hidden">
          <div className="bg-[#0F172A] text-white p-6 text-center space-y-2.5">
            <NikDarmanLogo className="w-12 h-12 mx-auto" />
            <h1 className="text-lg font-extrabold leading-[1.35]">
              پنل مدیریت، پذیرش و امور مالی کلینیک
            </h1>
            <p className="text-xs text-teal-400 font-medium">
              مرکز فوق‌تخصصی و بیمارستان خصوصی نیک‌درمان
            </p>
          </div>

          {/* Instant 1-Click Employer Demo Access Banner */}
          <div className="px-6 pt-6">
            <div className="p-4 rounded-2xl bg-[#F0FDFA] border-2 border-[#0D9488]/40 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0F172A]">
                  <Sparkles className="w-4 h-4 text-[#0D9488] shrink-0" />
                  <span>دسترسی فوری کارفرما (بدون نیاز به تایپ)</span>
                </span>
                <KeyRound className="w-4 h-4 text-[#0D9488] shrink-0" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleOneClickDemo}
                className="w-full py-3 px-4 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60 text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors shadow-sm whitespace-nowrap shrink-0"
              >
                <UserCheck className="w-4 h-4 shrink-0" />
                <span>ورود سریع دموی مدیریت</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                نام کاربری مدیریت (از پیش تکمیل‌شده)
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488] text-sm font-mono text-left"
                dir="ltr"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                رمز عبور امنیتی (از پیش تکمیل‌شده)
              </label>
              <div className="relative flex items-center">
                <input
                  type={showPass ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full ps-3.5 pe-10 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488] text-sm font-mono text-left"
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute start-3 text-slate-400 hover:text-slate-700"
                  aria-label="نمایش رمز عبور"
                >
                  {showPass ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold shadow-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Lock className="w-4 h-4 text-teal-400 shrink-0" />
              <span>
                {loading ? "در حال ورود به پنل..." : "ورود با نام کاربری و رمز عبور"}
              </span>
            </button>
          </form>
        </div>

        <div className="text-center text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />
          <span>نشست مدیریت متصل به پایگاه داده تعاملی مرورگر</span>
        </div>
      </div>
    </div>
  );
}
