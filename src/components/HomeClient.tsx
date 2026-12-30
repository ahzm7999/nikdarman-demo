"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Award,
  BellRing,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileHeart,
  Filter,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  X,
} from "lucide-react";
import {
  BASE_INSURANCE_LABELS,
  DEPARTMENTS,
  SUPP_INSURANCE_LABELS,
} from "@/lib/constants";
import {
  formatToman,
  getDoctorNextAvailableSlot,
  toPersianDigits,
} from "@/lib/jalali";
import { subscribeClinicSync } from "@/lib/sync";
import { Appointment, DepartmentId, Doctor } from "@/lib/types";
import { BookingWizard } from "./BookingWizard";
import { DoctorAvatar, HeroMedicalGraphic } from "./MedicalIllustrations";

interface HomeClientProps {
  initialDoctors: Doctor[];
  initialAppointments: Appointment[];
}

const POPULAR_SEARCH_TAGS = [
  "ایمپلنت",
  "اکو قلب",
  "بوتاکس",
  "جراحی لیزیک",
  "چکاپ کامل",
  "تزریق مفصل زانو",
];

export function HomeClient({
  initialDoctors,
  initialAppointments,
}: HomeClientProps) {
  const [doctors, setDoctors] = useState<Doctor[]>(initialDoctors);
  const [appointments, setAppointments] =
    useState<Appointment[]>(initialAppointments);

  // Hero Live Search
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);

  // Doctors Filter
  const [activeDepartment, setActiveDepartment] =
    useState<DepartmentId>("all");
  const [onlyTodayAvailable, setOnlyTodayAvailable] = useState(false);

  // Pre-selection sent down to inline BookingWizard
  const [wizardDoctorId, setWizardDoctorId] = useState<string | undefined>(
    undefined
  );
  const [wizardServiceId, setWizardServiceId] = useState<string | undefined>(
    undefined
  );
  const [wizardSelectionKey, setWizardSelectionKey] = useState(0);

  const bookingSectionRef = useRef<HTMLElement | null>(null);
  const doctorsSectionRef = useRef<HTMLElement | null>(null);

  const refreshLive = useCallback(async () => {
    try {
      const res = await fetch("/api/clinic", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.doctors) setDoctors(data.doctors);
      if (data.appointments) setAppointments(data.appointments);
    } catch {
      // Ignore network hiccup
    }
  }, []);

  useEffect(() => {
    const unsub = subscribeClinicSync(() => {
      refreshLive();
    });
    return unsub;
  }, [refreshLive]);

  const handleJumpToWizard = (doctorId: string, serviceId?: string) => {
    setWizardDoctorId(doctorId);
    setWizardServiceId(serviceId);
    setWizardSelectionKey((k) => k + 1);
    setSearchFocused(false);
    setTimeout(() => {
      bookingSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 60);
  };

  // Live Search Results (matching Doctor Name, Specialty, Department, or Service Title)
  const liveSearchMatches = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];
    const results: {
      key: string;
      doctor: Doctor;
      matchedServiceId?: string;
      matchedServiceTitle?: string;
      price: number;
    }[] = [];

    for (const doc of doctors) {
      const matchesDoc =
        doc.name.includes(q) ||
        doc.title.includes(q) ||
        doc.departmentTitle.includes(q);

      const matchingServices = doc.services.filter((s) => s.title.includes(q));

      if (matchingServices.length > 0) {
        for (const srv of matchingServices) {
          results.push({
            key: `${doc.id}-${srv.id}`,
            doctor: doc,
            matchedServiceId: srv.id,
            matchedServiceTitle: srv.title,
            price: srv.price,
          });
        }
      } else if (matchesDoc) {
        results.push({
          key: doc.id,
          doctor: doc,
          matchedServiceId: doc.services[0]?.id,
          matchedServiceTitle: doc.services[0]?.title,
          price: doc.visitFee,
        });
      }
    }

    return results.slice(0, 7);
  }, [doctors, searchQuery]);

  // Filtered Doctors in Doctors Grid
  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim();
    return doctors.filter((doc) => {
      if (activeDepartment !== "all" && doc.departmentId !== activeDepartment) {
        return false;
      }
      if (onlyTodayAvailable) {
        const nextSlot = getDoctorNextAvailableSlot(doc, appointments);
        if (!nextSlot.hasTodaySlot) return false;
      }
      if (q) {
        const inDoc =
          doc.name.includes(q) ||
          doc.title.includes(q) ||
          doc.departmentTitle.includes(q) ||
          doc.services.some((s) => s.title.includes(q));
        if (!inDoc) return false;
      }
      return true;
    });
  }, [doctors, appointments, activeDepartment, onlyTodayAvailable, searchQuery]);

  const trustIndicators = [
    {
      icon: Award,
      title: "پزشکان دارای بورد تخصصی",
      subtitle: "اعضای هیات علمی و فوق‌تخصص‌های مجرب",
    },
    {
      icon: ShieldCheck,
      title: "طرف قرارداد با بیمه‌های پایه و تکمیلی",
      subtitle: "کسر آنی سهم بیمه در زمان پذیرش",
    },
    {
      icon: FileCheck2,
      title: "نسخه و پرونده الکترونیک یکپارچه",
      subtitle: "دسترسی برخط به سوابق و جواب آزمایش",
    },
    {
      icon: BellRing,
      title: "یادآور هوشمند پیامکی نوبت",
      subtitle: "اطلاع‌رسانی لحظه‌ای زمان و وضعیت پذیرش",
    },
  ];

  return (
    <main className="flex-1">
      {/* ==================== HERO SECTION ==================== */}
      <section className="relative bg-gradient-to-b from-[#F0FDFA]/80 via-[#F8FAFC] to-[#F8FAFC] border-b border-[#E2E8F0] pt-8 pb-12 sm:pt-12 sm:pb-16 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Hero Text & Live Search */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-teal-200 shadow-sm text-xs font-bold text-[#0F766E]">
                <Activity className="w-3.5 h-3.5 text-[#0D9488]" />
                <span>
                  مرکز فوق‌تخصصی و بیمارستان خصوصی نیک‌درمان — نوبت‌دهی دی و
                  بهمن {toPersianDigits(1405)}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-[38px] font-extrabold text-[#0F172A] leading-[1.4]">
                نوبت‌دهی هوشمند، پرونده الکترونیک و خدمات فوق‌تخصصی درمانی{" "}
                <span className="text-[#0D9488]">بدون معطلی</span>
              </h1>

              <p className="text-sm sm:text-base text-slate-600 leading-7 max-w-2xl">
                رزرو آنلاین نوبت از برترین پزشکان فوق‌تخصص با تقویم شمسی زنده،
                محاسبه خودکار سهم بیمه‌های پایه و تکمیلی، و دسترسی آنی به نسخه
                الکترونیک و جواب آزمایشگاه در یک پلتفرم یکپارچه.
              </p>

              {/* Live Search Bar */}
              <div className="relative max-w-2xl">
                <div className="flex items-center bg-white rounded-2xl border-2 border-[#E2E8F0] focus-within:border-[#0D9488] shadow-medical p-1.5 transition-colors">
                  <div className="pr-3 pl-2 text-[#0D9488]">
                    <Search className="w-5 h-5" />
                  </div>
                  <input
                    type="text"
                    value={searchQuery}
                    onFocus={() => setSearchFocused(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchFocused(true);
                    }}
                    placeholder="جستجوی نام پزشک، تخصص یا خدمت (مثلاً: ایمپلنت، اکو قلب، بوتاکس، لیزیک، چکاپ)..."
                    className="w-full py-2.5 px-2 text-xs sm:text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none bg-transparent"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="p-1.5 text-slate-400 hover:text-slate-700"
                      aria-label="پاک کردن جستجو"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSearchFocused(false);
                      doctorsSectionRef.current?.scrollIntoView({
                        behavior: "smooth",
                      });
                    }}
                    className="px-4 sm:px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0"
                  >
                    جستجوی پزشک
                  </button>
                </div>

                {/* Live Search Dropdown */}
                {searchFocused && searchQuery.trim().length > 0 && (
                  <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl border border-[#E2E8F0] shadow-xl z-40 overflow-hidden">
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-500">
                      <span>
                        نتایج زنده برای «
                        <strong className="text-[#0F172A]">{searchQuery}</strong>»
                      </span>
                      <button
                        type="button"
                        onClick={() => setSearchFocused(false)}
                        className="text-slate-400 hover:text-slate-700"
                      >
                        بستن
                      </button>
                    </div>

                    {liveSearchMatches.length === 0 ? (
                      <div className="p-5 text-center text-xs text-slate-500">
                        موردی با این عبارت یافت نشد. کلیدواژه‌هایی مانند «اکو
                        قلب»، «ایمپلنت» یا «چکاپ» را امتحان کنید.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                        {liveSearchMatches.map((item) => {
                          const slot = getDoctorNextAvailableSlot(
                            item.doctor,
                            appointments
                          );
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() =>
                                handleJumpToWizard(
                                  item.doctor.id,
                                  item.matchedServiceId
                                )
                              }
                              className="w-full p-3.5 hover:bg-[#F0FDFA] transition-colors flex items-center justify-between gap-3 text-right"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <DoctorAvatar
                                  variant={item.doctor.avatarVariant}
                                  className="w-11 h-11 shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs sm:text-sm font-extrabold text-[#0F172A] truncate">
                                    {item.matchedServiceTitle}
                                  </div>
                                  <div className="text-xs text-slate-600 truncate">
                                    {item.doctor.name} —{" "}
                                    {item.doctor.departmentTitle}
                                  </div>
                                </div>
                              </div>
                              <div className="text-left shrink-0">
                                <div className="text-xs font-extrabold text-[#0F766E]">
                                  {formatToman(item.price)}
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  {slot.badgeText}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Popular Medical Services Quick Chips */}
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <span className="text-xs text-slate-500 font-medium">
                    پرتقاضاترین خدمات:
                  </span>
                  {POPULAR_SEARCH_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        setSearchQuery(tag);
                        setSearchFocused(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#F0FDFA] border border-[#E2E8F0] hover:border-teal-300 text-xs font-semibold text-slate-700 hover:text-[#0F766E] transition-colors"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick CTA Row */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#booking"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors"
                >
                  <CalendarCheck2 className="w-4 h-4 text-teal-400" />
                  <span>شروع رزرو نوبت آنلاین</span>
                </a>
                <Link
                  href="/patient"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-[#F0FDFA] text-[#0F172A] border border-[#E2E8F0] hover:border-teal-300 text-xs sm:text-sm font-bold transition-colors"
                >
                  <FileHeart className="w-4 h-4 text-[#0D9488]" />
                  <span>پیگیری نوبت و پرونده الکترونیک بیمار</span>
                </Link>
              </div>
            </div>

            {/* Hero 2D Clean Medical Illustration */}
            <div className="lg:col-span-5">
              <HeroMedicalGraphic />
            </div>
          </div>

          {/* 4 Trust Indicators Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-10 pt-8 border-t border-slate-200/80">
            {trustIndicators.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="bg-white rounded-2xl border border-[#E2E8F0] p-4 flex items-start gap-3.5 shadow-medical"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] border border-teal-200/80 flex items-center justify-center text-[#0D9488] shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-extrabold text-[#0F172A]">
                      {item.title}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-5">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== DEPARTMENTS & SPECIALIST DOCTORS ==================== */}
      <section
        id="doctors"
        ref={doctorsSectionRef}
        className="py-12 sm:py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 no-print"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D9488] mb-1">
              <Stethoscope className="w-4 h-4" />
              <span>دپارتمان‌های تخصصی و فوق‌تخصصی نیک‌درمان</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
              انتخاب پزشک متخصص و مشاهده نزدیک‌ترین نوبت خالی
            </h2>
          </div>

          {/* Toggle: Only Doctors with Appointments Today */}
          <label className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white border border-[#E2E8F0] shadow-sm cursor-pointer select-none self-start md:self-auto">
            <input
              type="checkbox"
              checked={onlyTodayAvailable}
              onChange={(e) => setOnlyTodayAvailable(e.target.checked)}
              className="w-4 h-4 accent-[#0D9488] rounded cursor-pointer"
            />
            <Filter className="w-3.5 h-3.5 text-[#0D9488]" />
            <span className="text-xs font-bold text-[#0F172A]">
              فقط پزشکان دارای نوبت امروز ({toPersianDigits("9")} دی)
            </span>
          </label>
        </div>

        {/* Tabbed Filter for 6 High-Demand Departments + All */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          {DEPARTMENTS.map((dept) => {
            const active = activeDepartment === dept.id;
            return (
              <button
                key={dept.id}
                type="button"
                onClick={() => setActiveDepartment(dept.id)}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-[#0F172A] text-white border-[#0F172A] shadow-sm"
                    : "bg-white text-slate-700 border-[#E2E8F0] hover:border-teal-300 hover:bg-[#F0FDFA]/50"
                }`}
              >
                {dept.title}
              </button>
            );
          })}
        </div>

        {/* Specialist Doctors Cards Grid */}
        {filteredDoctors.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center space-y-3">
            <p className="text-sm font-bold text-slate-700">
              پزشکی با فیلترهای انتخاب‌شده یافت نشد.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveDepartment("all");
                setOnlyTodayAvailable(false);
                setSearchQuery("");
              }}
              className="px-4 py-2 rounded-xl bg-[#0D9488] text-white text-xs font-bold"
            >
              نمایش همه پزشکان کلینیک
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDoctors.map((doc) => {
              const nextSlot = getDoctorNextAvailableSlot(doc, appointments);

              return (
                <article
                  key={doc.id}
                  className="bg-white rounded-2xl border border-[#E2E8F0] hover:border-teal-300 shadow-medical hover:shadow-medicalHover transition-all p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-4">
                    {/* Doctor Header */}
                    <div className="flex items-start gap-3.5">
                      <DoctorAvatar
                        variant={doc.avatarVariant}
                        className="w-16 h-16 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[11px] font-bold text-[#0F766E] bg-[#F0FDFA] px-2.5 py-0.5 rounded-md border border-teal-200/80">
                            {doc.departmentTitle}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/80">
                            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                            <span>{toPersianDigits(doc.rating.toFixed(1))}</span>
                            <span className="text-[10px] font-medium text-slate-500">
                              ({toPersianDigits(doc.reviewsCount)} نظر)
                            </span>
                          </span>
                        </div>

                        <h3 className="text-base font-extrabold text-[#0F172A] mt-2">
                          {doc.name}
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5 leading-5">
                          {doc.title}
                        </p>
                      </div>
                    </div>

                    {/* Medical Council Code & Floor Info */}
                    <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#F8FAFC] p-2.5 rounded-xl border border-slate-200/70">
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />
                        <span>
                          کد نظام پزشکی:{" "}
                          <strong className="text-[#0F172A]">
                            {toPersianDigits(doc.medicalCouncilCode)}
                          </strong>
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-600 truncate">
                        <MapPin className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />
                        <span className="truncate">{doc.floorRoom}</span>
                      </div>
                    </div>

                    {/* Contracted Insurances */}
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-bold text-slate-500 block">
                        بیمه‌های طرف قرارداد مستقیم:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {doc.contractedBaseInsurances.map((ins) => (
                          <span
                            key={ins}
                            className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold"
                          >
                            {BASE_INSURANCE_LABELS[ins]}
                          </span>
                        ))}
                        {doc.contractedSuppInsurances.slice(0, 3).map((ins) => (
                          <span
                            key={ins}
                            className="px-2 py-0.5 rounded-md bg-teal-50/80 text-[#0F766E] border border-teal-200/60 text-[11px] font-semibold"
                          >
                            {SUPP_INSURANCE_LABELS[ins]}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Card Footer: Visit Fee, Earliest Jalali Slot & Reserve CTA */}
                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <div>
                        <span className="text-slate-500 block text-[11px]">
                          تعرفه پایه ویزیت:
                        </span>
                        <strong className="text-sm font-extrabold text-[#0F172A]">
                          {formatToman(doc.visitFee)}
                        </strong>
                      </div>

                      <div className="text-left">
                        <span className="text-slate-500 block text-[11px]">
                          نزدیک‌ترین نوبت خالی:
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-extrabold ${
                            !doc.isActive
                              ? "text-rose-600"
                              : nextSlot.hasTodaySlot
                              ? "text-emerald-700"
                              : "text-[#0F766E]"
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>{nextSlot.badgeText}</span>
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!doc.isActive}
                      onClick={() => handleJumpToWizard(doc.id)}
                      className={`w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                        doc.isActive
                          ? "bg-[#0D9488] hover:bg-[#0F766E] text-white shadow-sm"
                          : "bg-slate-100 text-slate-400 cursor-not-allowed"
                      }`}
                    >
                      <CalendarCheck2 className="w-4 h-4" />
                      <span>
                        {doc.isActive
                          ? "رزرو آنلاین نوبت"
                          : "پزشک در مرخصی است"}
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ==================== INLINE 4-STEP BOOKING WIZARD ==================== */}
      <section
        id="booking"
        ref={bookingSectionRef}
        className="py-10 sm:py-14 bg-slate-100/70 border-t border-[#E2E8F0]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D9488] mb-1">
                <Sparkles className="w-4 h-4" />
                <span>رزرو یکپارچه متصل به پذیرش کلینیک</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
                سامانه رزرو نوبت آنلاین با تقویم شمسی واقعی
              </h2>
            </div>
            <Link
              href="/booking"
              className="text-xs font-bold text-[#0F766E] hover:underline"
            >
              باز کردن در صفحه اختصاصی نوبت‌دهی
            </Link>
          </div>

          <BookingWizard
            initialDoctors={doctors}
            initialAppointments={appointments}
            preselectedDoctorId={wizardDoctorId}
            preselectedServiceId={wizardServiceId}
            externalSelectionKey={wizardSelectionKey}
          />
        </div>
      </section>
    </main>
  );
}
