"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { INITIAL_SEED_DATA } from "@/lib/seed-data";
import { Navbar } from "@/components/Navbar";
import { BookingWizard } from "@/components/BookingWizard";
import { Footer } from "@/components/Footer";

function BookingPageInner() {
  const searchParams = useSearchParams();
  const doctor = searchParams.get("doctor") || undefined;
  const service = searchParams.get("service") || undefined;

  return (
    <BookingWizard
      initialDoctors={INITIAL_SEED_DATA.doctors}
      initialAppointments={INITIAL_SEED_DATA.appointments}
      preselectedDoctorId={doctor}
      preselectedServiceId={service}
    />
  );
}

export default function BookingPage() {
  return (
    <>
      <Navbar />
      <main className="flex-1 py-8 sm:py-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="no-print">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] leading-[1.35]">
            سامانه هوشمند نوبت‌دهی آنلاین مرکز فوق‌تخصصی نیک‌درمان
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            انتخاب پزشک فوق‌تخصص، تقویم شمسی زنده، محاسبه آنی سهم بیمه و صدور کارت رسمی پذیرش
          </p>
        </div>

        <Suspense
          fallback={
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center text-sm font-bold text-slate-500">
              در حال بارگذاری تقویم نوبت‌دهی...
            </div>
          }
        >
          <BookingPageInner />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
