"use client";

import React, { useState } from "react";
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

export function AdminLoginClient() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const performLogin = async (u: string, p: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: u, password: p }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "نام کاربری یا رمز عبور اشتباه است.");
        setLoading(false);
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setErrorMsg("خطا در ارتباط با سرور احراز هویت.");
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLogin(username, password);
  };

  const handleOneClickDemo = () => {
    setUsername("admin");
    setPassword("Nik@1405");
    performLogin("admin", "Nik@1405");
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        {/* Top Back Link */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#0D9488] transition-colors"
          >
            <ArrowRight className="w-4 h-4" />
            <span>بازگشت به وب‌سایت نیک‌درمان</span>
          </Link>
          <span className="text-xs font-semibold text-slate-400">
            نسخه سازمانی {toPersianDigits("1405")}
          </span>
        </div>

        {/* Main Login Card */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-medical overflow-hidden">
          <div className="bg-[#0F172A] text-white p-6 text-center space-y-2.5">
            <NikDarmanLogo className="w-12 h-12 mx-auto" />
            <h1 className="text-lg font-extrabold">
              پنل مدیریت، پذیرش و امور مالی کلینیک
            </h1>
            <p className="text-xs text-teal-400 font-medium">
              مرکز فوق‌تخصصی و بیمارستان خصوصی نیک‌درمان
            </p>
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
                نام کاربری مدیریت / پذیرش
              </label>
              <div className="relative">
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
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                رمز عبور امنیتی
              </label>
              <div className="relative flex items-center">
                <input
                  type={showPass ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488] text-sm font-mono text-left"
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute left-3 text-slate-400 hover:text-slate-700"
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
              className="w-full py-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60 text-white text-sm font-extrabold shadow-sm flex items-center justify-center gap-2 transition-colors"
            >
              <Lock className="w-4 h-4" />
              <span>
                {loading ? "در حال احراز هویت..." : "ورود امن به داشبورد مدیریت"}
              </span>
            </button>
          </form>

          {/* Sleek One-Click Demo Login Box Below Form */}
          <div className="px-6 pb-6">
            <div className="p-4 rounded-2xl bg-[#F0FDFA] border border-teal-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0F172A]">
                  <Sparkles className="w-3.5 h-3.5 text-[#0D9488]" />
                  <span>دسترسی سریع نسخه دمو (ارزیابی سامانه)</span>
                </span>
                <KeyRound className="w-4 h-4 text-[#0D9488]" />
              </div>

              <div className="flex items-center justify-between text-xs bg-white px-3 py-2 rounded-xl border border-teal-100 text-slate-700">
                <span>
                  نام کاربری: <strong className="font-mono text-[#0F172A]">admin</strong>
                </span>
                <span className="text-slate-300">|</span>
                <span>
                  رمز عبور: <strong className="font-mono text-[#0F172A]">Nik@1405</strong>
                </span>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleOneClickDemo}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-colors shadow-sm"
              >
                <UserCheck className="w-4 h-4 text-teal-400" />
                <span>ورود یک‌کلیکی دمو به پنل مدیریت</span>
              </button>
            </div>
          </div>
        </div>

        <div className="text-center text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488]" />
          <span>احراز هویت مبتنی بر نشست امن (HTTP-Only Session Cookie)</span>
        </div>
      </div>
    </div>
  );
}
