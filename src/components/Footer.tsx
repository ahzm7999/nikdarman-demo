import React from "react";
import Link from "next/link";
import {
  Clock,
  HeartPulse,
  MapPin,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { NikDarmanLogo } from "./MedicalIllustrations";
import { toPersianDigits } from "@/lib/jalali";

export function Footer() {
  return (
    <footer className="bg-[#0F172A] text-slate-300 border-t border-slate-800 mt-auto no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Column 1: About Clinic */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <NikDarmanLogo className="w-10 h-10 shrink-0" />
              <div>
                <h3 className="text-base font-extrabold text-white">
                  مرکز فوق‌تخصصی نیک‌درمان
                </h3>
                <p className="text-xs text-teal-400 font-medium">
                  کلینیک جامع تخصصی و بیمارستان خصوصی
                </p>
              </div>
            </div>
            <p className="text-xs leading-6 text-slate-400">
              ارائه‌دهنده خدمات تشخیصی، درمانی و جراحی روز با بهره‌گیری از اعضای
              هیات علمی، پرونده الکترونیک یکپارچه و قرارداد مستقیم با بیمه‌های
              پایه و تکمیلی سراسر کشور.
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700 text-xs text-teal-300">
              <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0" />
              <span>دارای گواهینامه درجه یک اعتباربخشی وزارت بهداشت</span>
            </div>
          </div>

          {/* Column 2: Patient Services (Strictly pure Persian titles, NO technical routes in parentheses!) */}
          <div>
            <h4 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              <HeartPulse className="w-4 h-4 text-teal-400" />
              <span>خدمات الکترونیک مراجعین</span>
            </h4>
            <ul className="space-y-2.5 text-xs">
              <li>
                <Link
                  href="/"
                  className="text-slate-300 hover:text-teal-400 transition-colors"
                >
                  صفحه اصلی و جستجوی پزشکان
                </Link>
              </li>
              <li>
                <Link
                  href="/booking"
                  className="text-slate-300 hover:text-teal-400 transition-colors"
                >
                  سامانه هوشمند نوبت‌دهی آنلاین
                </Link>
              </li>
              <li>
                <Link
                  href="/patient"
                  className="text-slate-300 hover:text-teal-400 transition-colors"
                >
                  پورتال بیمار و پیگیری وضعیت نوبت
                </Link>
              </li>
              <li>
                <Link
                  href="/patient"
                  className="text-slate-300 hover:text-teal-400 transition-colors"
                >
                  مشاهده پرونده الکترونیک و جواب آزمایش
                </Link>
              </li>
              <li>
                <Link
                  href="/admin"
                  className="text-slate-300 hover:text-teal-400 transition-colors"
                >
                  پورتال کادر درمان، پذیرش و مدیریت مرکز
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Specialized Departments */}
          <div>
            <h4 className="text-sm font-bold text-white mb-4">
              دپارتمان‌های فوق‌تخصصی
            </h4>
            <ul className="space-y-2.5 text-xs text-slate-300">
              <li>
                <Link
                  href="/#doctors"
                  className="hover:text-teal-400 transition-colors"
                >
                  کلینیک دندانپزشکی دیجیتال و ایمپلنت
                </Link>
              </li>
              <li>
                <Link
                  href="/#doctors"
                  className="hover:text-teal-400 transition-colors"
                >
                  مرکز تخصصی پوست، مو، زیبایی و لیزر
                </Link>
              </li>
              <li>
                <Link
                  href="/#doctors"
                  className="hover:text-teal-400 transition-colors"
                >
                  کلینیک فوق‌تخصصی قلب، عروق و اکو
                </Link>
              </li>
              <li>
                <Link
                  href="/#doctors"
                  className="hover:text-teal-400 transition-colors"
                >
                  مرکز جراحی ارتوپدی، مفاصل و ستون فقرات
                </Link>
              </li>
              <li>
                <Link
                  href="/#doctors"
                  className="hover:text-teal-400 transition-colors"
                >
                  کلینیک چشم‌پزشکی، لیزیک و آزمایشگاه مرکزی
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Contact & Address */}
          <div className="space-y-3 text-xs">
            <h4 className="text-sm font-bold text-white mb-4">
              نشانی و ارتباط با مرکز
            </h4>
            <div className="flex items-start gap-2.5 text-slate-300">
              <MapPin className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
              <span className="leading-5">
                تهران، خیابان ولیعصر، بالاتر از پارک ساعی، نبش خیابان سی‌ودوم،
                ساختمان پزشکی نیک‌درمان
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-300">
              <Phone className="w-4 h-4 text-teal-400 shrink-0" />
              <span>
                تلفن نوبت‌دهی و پذیرش: {toPersianDigits("021-88991405")}
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-300">
              <Clock className="w-4 h-4 text-teal-400 shrink-0" />
              <span>
                ساعات پذیرش کلینیک‌ها: شنبه تا پنج‌شنبه{" "}
                {toPersianDigits("08:00")} الی {toPersianDigits("21:00")}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>
            تمامی حقوق این سامانه متعلق به مرکز فوق‌تخصصی نیک‌درمان (NikDarman
            Medical) است — سال {toPersianDigits(1405)}
          </p>
          <p className="text-slate-500">
            سامانه یکپارچه نوبت‌دهی، نسخه الکترونیک و مدیریت هوشمند بیمارستانی
          </p>
        </div>
      </div>
    </footer>
  );
}
