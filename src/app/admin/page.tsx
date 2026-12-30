"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { INITIAL_SEED_DATA } from "@/lib/seed-data";
import {
  forceInstantDemoLogin,
  isDemoAdminAuthenticated,
} from "@/lib/client-auth";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";
import { NikDarmanLogo } from "@/components/MedicalIllustrations";
import { UserCheck } from "lucide-react";

export default function AdminPage() {
  const router = useRouter();
  const [status, setStatus] = useState<"checking" | "authed" | "unauthed">(
    "checking"
  );

  useEffect(() => {
    if (isDemoAdminAuthenticated()) {
      setStatus("authed");
    } else {
      setStatus("unauthed");
      router.replace("/admin/login");
    }
  }, [router]);

  if (status === "authed") {
    return <AdminDashboardClient initialDb={INITIAL_SEED_DATA} />;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-center space-y-4">
      <NikDarmanLogo className="w-12 h-12" />
      <h1 className="text-base font-extrabold text-[#0F172A]">
        در حال انتقال به صفحه ورود مدیریت مرکز نیک‌درمان...
      </h1>
      <button
        type="button"
        onClick={() => {
          forceInstantDemoLogin();
          setStatus("authed");
        }}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-extrabold shadow-sm whitespace-nowrap shrink-0"
      >
        <UserCheck className="w-4 h-4 shrink-0" />
        <span>ورود سریع دموی مدیریت</span>
      </button>
    </div>
  );
}
