"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Droplets,
  FileCheck2,
  FileText,
  FlaskConical,
  HeartPulse,
  MapPin,
  Pill,
  Printer,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  XCircle,
} from "lucide-react";
import {
  BASE_INSURANCE_LABELS,
  STATUS_META,
  SUPP_INSURANCE_LABELS,
} from "@/lib/constants";
import { formatToman, toPersianDigits } from "@/lib/jalali";
import { notifyClinicSync, subscribeClinicSync } from "@/lib/sync";
import { Appointment, AppointmentStatus, PatientEHR } from "@/lib/types";
import { NikDarmanLogo } from "./MedicalIllustrations";

interface LookupPayload {
  primaryAppointment: Appointment | null;
  allAppointments: Appointment[];
  patientEhr: PatientEHR | null;
}

interface PatientPortalClientProps {
  initialQuery: string;
  initialData: LookupPayload | null;
}

const SAMPLE_CODES = [
  {
    code: "ND-1405-401",
    desc: "سهراب رضایی (قلب و عروق)",
  },
  {
    code: "ND-1405-402",
    desc: "مریم کاویانی (پوست و زیبایی)",
  },
  {
    code: "ND-1405-403",
    desc: "علیرضا محمدی‌پور (دندانپزشکی و ایمپلنت)",
  },
];

export function PatientPortalClient({
  initialQuery,
  initialData,
}: PatientPortalClientProps) {
  const [queryInput, setQueryInput] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [data, setData] = useState<LookupPayload | null>(initialData);
  const [selectedAptId, setSelectedAptId] = useState<string | null>(
    initialData?.primaryAppointment?.id || null
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const fetchLookup = useCallback(
    async (q: string, silent = false) => {
      if (!q.trim()) return;
      if (!silent) {
        setLoading(true);
        setErrorMsg(null);
      }
      try {
        const res = await fetch(
          `/api/patients/lookup?q=${encodeURIComponent(q.trim())}`,
          { cache: "no-store" }
        );
        const json = await res.json();
        if (!res.ok) {
          if (!silent) {
            setErrorMsg(json.error || "اطلاعاتی با این کد یافت نشد.");
            setData(null);
          }
          return;
        }
        setData(json);
        setErrorMsg(null);
        setSelectedAptId((prevId) => {
          if (json.primaryAppointment && !silent) {
            return json.primaryAppointment.id;
          }
          const stillExists = json.allAppointments?.some(
            (a: Appointment) => a.id === prevId
          );
          if (stillExists) return prevId;
          return json.primaryAppointment?.id || null;
        });
      } catch {
        if (!silent) {
          setErrorMsg("خطا در برقراری ارتباط با سرور پرونده الکترونیک.");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    []
  );

  // Live Real-time Sync via BroadcastChannel + 3.5s Polling
  useEffect(() => {
    if (!activeQuery) return;
    const unsub = subscribeClinicSync(() => {
      fetchLookup(activeQuery, true);
    });
    const timer = setInterval(() => {
      fetchLookup(activeQuery, true);
    }, 3500);
    return () => {
      unsub();
      clearInterval(timer);
    };
  }, [activeQuery, fetchLookup]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryInput.trim()) return;
    setConfirmCancel(false);
    setActiveQuery(queryInput.trim());
    fetchLookup(queryInput.trim(), false);
  };

  const handleSampleClick = (code: string) => {
    setQueryInput(code);
    setActiveQuery(code);
    setConfirmCancel(false);
    fetchLookup(code, false);
  };

  const currentAppointment = useMemo(() => {
    if (!data) return null;
    return (
      data.allAppointments.find((a) => a.id === selectedAptId) ??
      data.primaryAppointment
    );
  }, [data, selectedAptId]);

  const handleCancelAppointment = async () => {
    if (!currentAppointment) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/appointments/${currentAppointment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });
      if (res.ok) {
        setConfirmCancel(false);
        setToastMsg(
          `نوبت ${currentAppointment.trackingCode} با موفقیت لغو شد و سانس آن در تقویم آزاد گردید.`
        );
        setTimeout(() => setToastMsg(null), 5000);
        notifyClinicSync("patient_cancelled");
        await fetchLookup(activeQuery, true);
      }
    } finally {
      setCancelling(false);
    }
  };

  // Build 5-Stage Visual Timeline state
  const getTimelineStages = (status: AppointmentStatus) => {
    const isCancelledOrNoShow =
      status === "cancelled" || status === "no_show";

    const normalOrder: AppointmentStatus[] = [
      "reserved",
      "checked_in",
      "in_progress",
      "completed",
    ];
    const currentIndex = normalOrder.indexOf(status);

    return [
      {
        key: "reserved",
        title: "رزروشده",
        subtitle: "ثبت و تایید نوبت",
        icon: CalendarCheck2,
        state: isCancelledOrNoShow
          ? "past"
          : currentIndex > 0
          ? "done"
          : currentIndex === 0
          ? "active"
          : "upcoming",
      },
      {
        key: "checked_in",
        title: "پذیرش در کلینیک",
        subtitle: "حضور در سالن انتظار",
        icon: UserCheck,
        state: isCancelledOrNoShow
          ? "inactive"
          : currentIndex > 1
          ? "done"
          : currentIndex === 1
          ? "active"
          : "upcoming",
      },
      {
        key: "in_progress",
        title: "در حال ویزیت",
        subtitle: "معاینه در اتاق پزشک",
        icon: Stethoscope,
        state: isCancelledOrNoShow
          ? "inactive"
          : currentIndex > 2
          ? "done"
          : currentIndex === 2
          ? "active"
          : "upcoming",
      },
      {
        key: "completed",
        title: "تکمیل ویزیت",
        subtitle: "ثبت شرح حال و نسخه",
        icon: CheckCircle2,
        state: isCancelledOrNoShow
          ? "inactive"
          : currentIndex === 3
          ? "done_active"
          : "upcoming",
      },
      {
        key: "cancelled",
        title: status === "no_show" ? "عدم حضور" : "لغو / جابه‌جایی",
        subtitle:
          status === "no_show"
            ? "عدم مراجعه در ساعت مقرر"
            : "لغو و آزادسازی سانس",
        icon: XCircle,
        state: isCancelledOrNoShow ? "alert_active" : "neutral_optional",
      },
    ] as const;
  };

  const ehr = data?.patientEhr;

  // Prefer appointment-specific prescription/diagnosis if added dynamically by receptionist/doctor, falling back to patient's rich EHR
  const activeDiagnosis =
    currentAppointment?.visitDiagnosis ||
    ehr?.clinicalDiagnosis ||
    "در انتظار معاینه و ثبت تشخیص نهایی توسط پزشک معالج";

  const activeDoctorNotes =
    currentAppointment?.visitNotes ||
    ehr?.doctorNotes ||
    "پس از اتمام ویزیت، توصیه‌های پزشکی و دستورات مراقبتی در این بخش درج می‌گردد.";

  const activePrescription =
    currentAppointment?.prescriptionItems &&
    currentAppointment.prescriptionItems.length > 0
      ? {
          trackingCode:
            currentAppointment.prescriptionCode || "RX-1405-88510",
          issuedDate: currentAppointment.dateLabel,
          doctorName: currentAppointment.doctorName,
          items: currentAppointment.prescriptionItems,
        }
      : ehr?.prescription;

  return (
    <main className="flex-1 py-8 sm:py-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
      {/* ==================== HEADER & SEARCH BAR ==================== */}
      <section className="bg-white rounded-2xl border border-[#E2E8F0] shadow-medical p-5 sm:p-8 space-y-5 no-print">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#0F766E] bg-[#F0FDFA] px-3 py-1 rounded-full border border-teal-200 mb-2">
              <Radio className="w-3.5 h-3.5 text-[#0D9488] animate-pulse" />
              <span>همگام‌سازی لحظه‌ای با تابلوی پذیرش منشی فعال است</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
              پورتال بیمار، پیگیری زنده نوبت و پرونده الکترونیک (EHR)
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              کد رهگیری اختصاصی نوبت (مانند ND-1405-401) یا کد ملی ۱۰ رقمی خود
              را وارد نمایید.
            </p>
          </div>

          <button
            type="button"
            onClick={() => fetchLookup(activeQuery, false)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-slate-100 text-xs font-bold text-slate-700 self-start md:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#0D9488] ${loading ? "animate-spin" : ""}`} />
            <span>بروزرسانی آنی</span>
          </button>
        </div>

        {/* Search Input Form */}
        <form onSubmit={handleSearchSubmit} className="max-w-2xl">
          <div className="flex items-center gap-2 bg-[#F8FAFC] rounded-2xl border-2 border-[#E2E8F0] focus-within:border-[#0D9488] focus-within:bg-white p-1.5 transition-all">
            <Search className="w-5 h-5 text-[#0D9488] mr-2.5 shrink-0" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="کد رهگیری نوبت (مثلاً ND-1405-401) یا کد ملی بیمار..."
              className="w-full py-2 px-2 text-sm bg-transparent focus:outline-none text-[#0F172A] font-medium"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0"
            >
              {loading ? "در حال جستجو..." : "مشاهده پرونده"}
            </button>
          </div>
        </form>

        {/* 3 Clickable Quick-Test Sample Codes */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-bold text-slate-500">
            کدهای نمونه جهت تست سریع:
          </span>
          {SAMPLE_CODES.map((item) => {
            const isSelected =
              activeQuery.toUpperCase() === item.code.toUpperCase();
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => handleSampleClick(item.code)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                  isSelected
                    ? "bg-[#0F172A] text-white border-[#0F172A]"
                    : "bg-[#F8FAFC] hover:bg-[#F0FDFA] text-slate-700 border-[#E2E8F0] hover:border-teal-300"
                }`}
              >
                <span className="font-mono text-teal-500 font-extrabold">
                  {item.code}
                </span>
                <span className="text-[11px] opacity-90">{item.desc}</span>
              </button>
            );
          })}
        </div>

        {toastMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {/* ==================== LIVE APPOINTMENT STATUS & 5-STEP TIMELINE ==================== */}
      {currentAppointment && (
        <section className="bg-white rounded-2xl border border-[#E2E8F0] shadow-medical p-5 sm:p-8 space-y-6 no-print">
          {/* Multiple Appointments Switcher if Patient has > 1 */}
          {data && data.allAppointments.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-500">
                نوبت‌های ثبت‌شده برای این بیمار:
              </span>
              {data.allAppointments.map((apt) => (
                <button
                  key={apt.id}
                  type="button"
                  onClick={() => {
                    setSelectedAptId(apt.id);
                    setConfirmCancel(false);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                    apt.id === currentAppointment.id
                      ? "bg-[#F0FDFA] text-[#0F766E] border-[#0D9488]"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-white"
                  }`}
                >
                  <span className="font-mono ml-1.5">{apt.trackingCode}</span>
                  <span>({apt.departmentTitle})</span>
                </button>
              ))}
            </div>
          )}

          {/* Top Status Card Header */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-sm font-extrabold font-mono bg-[#0F172A] text-teal-400 px-3 py-1 rounded-lg">
                  {currentAppointment.trackingCode}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-extrabold border ${
                    STATUS_META[currentAppointment.status].badgeClass
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      STATUS_META[currentAppointment.status].dotClass
                    }`}
                  />
                  {STATUS_META[currentAppointment.status].label}
                </span>
              </div>
              <h2 className="text-lg font-extrabold text-[#0F172A] pt-1">
                {currentAppointment.doctorName} —{" "}
                <span className="text-[#0F766E]">
                  {currentAppointment.serviceTitle}
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                {STATUS_META[currentAppointment.status].description}
              </p>
            </div>

            {/* Cancel Appointment Action */}
            {(currentAppointment.status === "reserved" ||
              currentAppointment.status === "checked_in") && (
              <div className="shrink-0">
                {!confirmCancel ? (
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>لغو نوبت و آزادسازی سانس</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 bg-rose-50 p-2 rounded-xl border border-rose-200">
                    <span className="text-xs font-bold text-rose-800 px-1">
                      آیا از لغو نوبت مطمئن هستید؟
                    </span>
                    <button
                      type="button"
                      disabled={cancelling}
                      onClick={handleCancelAppointment}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                    >
                      {cancelling ? "..." : "بله، لغو شود"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmCancel(false)}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-bold"
                    >
                      انصراف
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 5-Stage Visual Timeline */}
          <div className="py-4">
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              {getTimelineStages(currentAppointment.status).map(
                (stage, index) => {
                  const Icon = stage.icon;
                  let cardStyle =
                    "bg-slate-50 border-slate-200 text-slate-400";
                  let iconStyle = "bg-slate-200/70 text-slate-400";

                  if (stage.state === "done") {
                    cardStyle =
                      "bg-[#F0FDFA] border-teal-200 text-[#0F172A]";
                    iconStyle = "bg-[#0D9488] text-white";
                  } else if (stage.state === "active") {
                    cardStyle =
                      "bg-[#F0FDFA] border-2 border-[#0D9488] text-[#0F172A] shadow-sm";
                    iconStyle =
                      "bg-[#0D9488] text-white ring-4 ring-teal-500/20";
                  } else if (stage.state === "done_active") {
                    cardStyle =
                      "bg-emerald-50 border-2 border-emerald-500 text-emerald-950 shadow-sm";
                    iconStyle = "bg-emerald-600 text-white";
                  } else if (stage.state === "alert_active") {
                    cardStyle =
                      "bg-rose-50 border-2 border-rose-400 text-rose-950 shadow-sm";
                    iconStyle = "bg-rose-600 text-white";
                  } else if (stage.state === "past") {
                    cardStyle =
                      "bg-slate-50 border-slate-200 text-slate-500";
                    iconStyle = "bg-slate-300 text-slate-600";
                  }

                  return (
                    <div
                      key={stage.key}
                      className={`p-3.5 rounded-2xl border flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2 transition-all ${cardStyle}`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconStyle}`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-xs font-extrabold">
                          {toPersianDigits(index + 1)}. {stage.title}
                        </div>
                        <div className="text-[11px] opacity-80 mt-0.5">
                          {stage.subtitle}
                        </div>
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </div>

          {/* Appointment Metadata Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100 text-xs">
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80 flex items-center gap-2.5">
              <Calendar className="w-4 h-4 text-[#0D9488] shrink-0" />
              <div>
                <span className="text-slate-500 block">تاریخ نوبت شمسی:</span>
                <strong className="text-[#0F172A]">
                  {currentAppointment.dateLabel}
                </strong>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80 flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-[#0D9488] shrink-0" />
              <div>
                <span className="text-slate-500 block">ساعت حضور:</span>
                <strong className="text-[#0F766E]">
                  ساعت {toPersianDigits(currentAppointment.time)}
                </strong>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80 flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-[#0D9488] shrink-0" />
              <div className="min-w-0">
                <span className="text-slate-500 block">طبقه و واحد پذیرش:</span>
                <strong className="text-[#0F172A] block leading-5">
                  {currentAppointment.floorRoom}
                </strong>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80 flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#0D9488] shrink-0" />
              <div>
                <span className="text-slate-500 block">سهم پرداختی بیمار:</span>
                <strong className="text-[#0F172A]">
                  {formatToman(currentAppointment.patientPayable)} (
                  {BASE_INSURANCE_LABELS[currentAppointment.baseInsurance]})
                </strong>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== ELECTRONIC HEALTH RECORD (EHR) & LAB REPORT ==================== */}
      {(ehr || currentAppointment) && (
        <div className="print-sheet space-y-6">
          {/* Print-Only Official Hospital Header */}
          <div className="hidden print-only bg-[#0F172A] text-white p-5 rounded-2xl mb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <NikDarmanLogo className="w-10 h-10" />
                <div>
                  <h2 className="text-base font-extrabold">
                    گزارش رسمی پرونده الکترونیک و نتایج آزمایشگاه — مرکز نیک‌درمان
                  </h2>
                  <p className="text-xs text-teal-300">
                    NikDarman Specialized Medical Center — Official Clinical &
                    Laboratory Report
                  </p>
                </div>
              </div>
              <div className="text-xs text-left">
                <div>
                  نام بیمار:{" "}
                  <strong>
                    {ehr?.fullName || currentAppointment?.patientName}
                  </strong>
                </div>
                <div>
                  کد ملی:{" "}
                  {toPersianDigits(
                    ehr?.nationalId || currentAppointment?.nationalId
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* EHR Core Cards */}
          <section className="bg-white rounded-2xl border border-[#E2E8F0] shadow-medical p-5 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] border border-teal-200 flex items-center justify-center text-[#0D9488]">
                  <HeartPulse className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-[#0F172A]">
                    پرونده الکترونیک سلامت بیمار (EHR)
                  </h2>
                  <p className="text-xs text-slate-500">
                    نام بیمار:{" "}
                    <strong className="text-[#0F172A]">
                      {ehr?.fullName || currentAppointment?.patientName}
                    </strong>{" "}
                    | کد ملی:{" "}
                    <strong className="text-[#0F172A]">
                      {toPersianDigits(
                        ehr?.nationalId || currentAppointment?.nationalId
                      )}
                    </strong>
                    {ehr?.age ? ` | سن: ${toPersianDigits(ehr.age)} سال` : ""}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-extrabold">
                  <Droplets className="w-3.5 h-3.5 text-rose-600" />
                  <span>گروه خونی: {ehr?.bloodGroup || "O+"}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold">
                  <span>
                    بیمه:{" "}
                    {
                      BASE_INSURANCE_LABELS[
                        ehr?.baseInsurance ||
                          currentAppointment?.baseInsurance ||
                          "none"
                      ]
                    }{" "}
                    /{" "}
                    {
                      SUPP_INSURANCE_LABELS[
                        ehr?.suppInsurance ||
                          currentAppointment?.suppInsurance ||
                          "none"
                      ]
                    }
                  </span>
                </span>
              </div>
            </div>

            {/* Allergies, Medical History & Vital Signs Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Drug Allergies */}
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2.5">
                <div className="flex items-center gap-2 text-amber-900 font-extrabold text-xs sm:text-sm">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>حساسیت‌های دارویی و هشدارها</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(ehr?.allergies || ["بدون حساسیت دارویی ثبت‌شده"]).map(
                    (al) => (
                      <span
                        key={al}
                        className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-amber-900 text-xs font-bold"
                      >
                        {al}
                      </span>
                    )
                  )}
                </div>
              </div>

              {/* Medical History */}
              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                <div className="flex items-center gap-2 text-[#0F172A] font-extrabold text-xs sm:text-sm">
                  <FileText className="w-4 h-4 text-[#0D9488] shrink-0" />
                  <span>سوابق بیماری و پزشکی</span>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-700 list-disc list-inside">
                  {(
                    ehr?.medicalHistory || [
                      "تشکیل پرونده الکترونیک در مرکز فوق‌تخصصی نیک‌درمان",
                    ]
                  ).map((hist) => (
                    <li key={hist} className="leading-5">
                      {hist}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Vital Signs */}
              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                <div className="flex items-center gap-2 text-[#0F172A] font-extrabold text-xs sm:text-sm">
                  <Activity className="w-4 h-4 text-[#0D9488] shrink-0" />
                  <span>علائم حیاتی ثبت‌شده در پذیرش</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-white p-2 rounded-lg border border-slate-200/70">
                    <span className="text-slate-500 block text-[11px]">
                      فشار خون:
                    </span>
                    <strong className="text-[#0F172A]">
                      {ehr?.vitalSigns.bp || "۱۲۰/۸۰ میلی‌متر جیوه"}
                    </strong>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-slate-200/70">
                    <span className="text-slate-500 block text-[11px]">
                      ضربان قلب:
                    </span>
                    <strong className="text-[#0F172A]">
                      {ehr?.vitalSigns.hr || "۷۴ ضربان"}
                    </strong>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-slate-200/70">
                    <span className="text-slate-500 block text-[11px]">
                      اکسیژن خون:
                    </span>
                    <strong className="text-[#0F766E]">
                      {ehr?.vitalSigns.spo2 || "۹۸٪"}
                    </strong>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-slate-200/70">
                    <span className="text-slate-500 block text-[11px]">
                      دمای بدن:
                    </span>
                    <strong className="text-[#0F172A]">
                      {ehr?.vitalSigns.temp || "۳۶.۷ درجه"}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Clinical Diagnosis & Doctor Notes */}
            <div className="p-5 rounded-2xl bg-[#F0FDFA]/80 border border-teal-200 space-y-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#0F172A]">
                <Stethoscope className="w-4 h-4 text-[#0D9488]" />
                <span>شرح حال بالینی و تشخیص پزشک معالج</span>
              </div>
              <div className="space-y-2 text-xs sm:text-sm">
                <p className="font-bold text-[#0F172A] leading-6">
                  تشخیص بالینی: {activeDiagnosis}
                </p>
                <p className="text-slate-700 leading-6 bg-white/90 p-3.5 rounded-xl border border-teal-100">
                  یادداشت و دستورات پزشک: {activeDoctorNotes}
                </p>
              </div>
            </div>

            {/* Electronic Drug Prescription */}
            <div className="space-y-3 pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#0F172A]">
                  <Pill className="w-4 h-4 text-[#0D9488]" />
                  <span>نسخه الکترونیک دارویی یکپارچه با بیمه</span>
                </div>
                {activePrescription && (
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#0F172A] text-white text-xs font-bold">
                    <FileCheck2 className="w-3.5 h-3.5 text-teal-400" />
                    <span>
                      کد رهگیری نسخه بیمه:{" "}
                      <strong className="font-mono text-teal-300">
                        {activePrescription.trackingCode}
                      </strong>
                    </span>
                  </div>
                )}
              </div>

              {!activePrescription ? (
                <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
                  هنوز نسخه دارویی الکترونیک برای این ویزیت صادر نشده است (پس از
                  ثبت توسط پزشک یا پذیرش، بلافاصله در این بخش نمایش داده می‌شود).
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0]">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-[#F8FAFC] text-slate-600 border-b border-[#E2E8F0]">
                      <tr>
                        <th className="py-3 px-4 font-bold">ردیف</th>
                        <th className="py-3 px-4 font-bold">نام دارو (فارسی / علمی)</th>
                        <th className="py-3 px-4 font-bold">دوز دارو</th>
                        <th className="py-3 px-4 font-bold">دستور و نحوه مصرف</th>
                        <th className="py-3 px-4 font-bold">تعداد</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {activePrescription.items.map((med, idx) => (
                        <tr key={`${med.name}-${idx}`} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4 font-bold text-slate-500">
                            {toPersianDigits(idx + 1)}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-extrabold text-[#0F172A]">
                              {med.name}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              {med.genericName}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-[#0F766E]">
                            {med.dosage}
                          </td>
                          <td className="py-3.5 px-4 text-slate-700 leading-5">
                            {med.instruction}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-[#0F172A] whitespace-nowrap">
                            {med.count}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          {/* ==================== LABORATORY & IMAGING RESULTS ==================== */}
          <section className="bg-white rounded-2xl border border-[#E2E8F0] shadow-medical p-5 sm:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] border border-teal-200 flex items-center justify-center text-[#0D9488]">
                  <FlaskConical className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-[#0F172A]">
                    نتایج آزمایشگاه تخصصی و تصویربرداری تشخیصی
                  </h2>
                  <p className="text-xs text-slate-500">
                    {ehr?.labReport
                      ? `کد برگه آزمایش: ${ehr.labReport.reportCode} | تاریخ نمونه‌گیری: ${ehr.labReport.testDate} | تاییدکننده: ${ehr.labReport.labDoctor}`
                      : "واحد پاتولوژی و تصویربرداری مرکز فوق‌تخصصی نیک‌درمان"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-colors self-start sm:self-auto no-print"
              >
                <Printer className="w-4 h-4 text-teal-400" />
                <span>چاپ / دانلود PDF جواب آزمایش</span>
              </button>
            </div>

            {!ehr?.labReport ? (
              <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-2">
                <p className="text-xs sm:text-sm font-bold text-slate-600">
                  برای این پرونده هنوز جواب آزمایش جدیدی ثبت نگردیده است.
                </p>
                <Link
                  href="/booking?doctor=doc-lab"
                  className="inline-block text-xs font-bold text-[#0D9488] hover:underline no-print"
                >
                  رزرو نوبت چکاپ کامل آزمایشگاه و تصویربرداری
                </Link>
              </div>
            ) : (
              <>
                {/* Imaging Report Box */}
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs leading-6 text-slate-700">
                  <strong className="text-[#0F172A] block mb-1">
                    گزارش تصویربرداری و تشخیص پاراکلینیک:
                  </strong>
                  {ehr.labReport.imagingSummary}
                </div>

                {/* Lab Parameters Table */}
                <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0]">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-[#F8FAFC] text-slate-600 border-b border-[#E2E8F0]">
                      <tr>
                        <th className="py-3 px-4 font-bold">پارامتر آزمایش</th>
                        <th className="py-3 px-4 font-bold">نتیجه بیمار</th>
                        <th className="py-3 px-4 font-bold">واحد</th>
                        <th className="py-3 px-4 font-bold">محدوده مرجع نرمال</th>
                        <th className="py-3 px-4 font-bold">وضعیت بالینی</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {ehr.labReport.items.map((item) => {
                        const isNormal = item.status === "normal";
                        return (
                          <tr
                            key={item.englishCode}
                            className={
                              isNormal ? "hover:bg-slate-50/60" : "bg-amber-50/30"
                            }
                          >
                            <td className="py-3.5 px-4">
                              <div className="font-extrabold text-[#0F172A]">
                                {item.parameter}
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono">
                                {item.englishCode}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-extrabold text-sm text-[#0F172A]">
                              {toPersianDigits(item.value)}
                            </td>
                            <td className="py-3.5 px-4 text-slate-500 font-mono">
                              <span dir="ltr" className="inline-block">
                                {item.unit}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-slate-600 font-medium">
                              <span dir="ltr" className="inline-block">
                                {toPersianDigits(item.normalRange)}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              {isNormal ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>نرمال</span>
                                </span>
                              ) : (
                                <div className="space-y-1">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-300 font-bold">
                                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                                    <span>نیاز به بررسی پزشک</span>
                                  </span>
                                  {item.note && (
                                    <div className="text-[11px] text-amber-800">
                                      {item.note}
                                    </div>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
