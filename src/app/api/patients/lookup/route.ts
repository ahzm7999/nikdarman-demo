import { NextRequest, NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { toEnglishDigits } from "@/lib/jalali";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const rawQuery = req.nextUrl.searchParams.get("q") || "";
  const normalized = toEnglishDigits(rawQuery).trim();

  if (!normalized) {
    return NextResponse.json(
      { error: "لطفاً کد رهگیری نوبت یا کد ملی ۱۰ رقمی را وارد کنید." },
      { status: 400 }
    );
  }

  const db = readDb();
  const upper = normalized.toUpperCase();

  // Search by exact tracking code, short tracking suffix (e.g. 401), or national ID
  const matchedByTracking = db.appointments.find(
    (a) =>
      a.trackingCode.toUpperCase() === upper ||
      `ND-1405-${upper}` === a.trackingCode.toUpperCase()
  );

  let primaryAppointment = matchedByTracking;
  let nationalId = matchedByTracking?.nationalId;

  if (!primaryAppointment) {
    const patientAppointments = db.appointments.filter(
      (a) => a.nationalId === normalized
    );
    if (patientAppointments.length > 0) {
      primaryAppointment = patientAppointments[0];
      nationalId = normalized;
    }
  }

  const patientEhr = db.patients.find(
    (p) => p.nationalId === (nationalId || normalized)
  );

  if (!primaryAppointment && !patientEhr) {
    return NextResponse.json(
      {
        error:
          "نوبت یا پرونده‌ای با این کد رهگیری / کد ملی یافت نشد. لطفاً کد واردشده را بررسی کنید یا از کدهای نمونه زیر استفاده نمایید.",
      },
      { status: 404 }
    );
  }

  const targetNationalId =
    primaryAppointment?.nationalId || patientEhr?.nationalId || normalized;

  const allAppointments = db.appointments.filter(
    (a) => a.nationalId === targetNationalId
  );

  return NextResponse.json(
    {
      primaryAppointment: primaryAppointment || allAppointments[0] || null,
      allAppointments,
      patientEhr: patientEhr || null,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
