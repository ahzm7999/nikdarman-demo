import React from "react";
import { readDb } from "@/lib/db";
import { toEnglishDigits } from "@/lib/jalali";
import { Navbar } from "@/components/Navbar";
import { PatientPortalClient } from "@/components/PatientPortalClient";
import { Footer } from "@/components/Footer";

export const dynamic = "force-dynamic";

export default function PatientPortalPage({
  searchParams,
}: {
  searchParams?: { code?: string };
}) {
  const db = readDb();
  const initialQuery = searchParams?.code?.trim() || "ND-1405-401";
  const normalized = toEnglishDigits(initialQuery).toUpperCase();

  const matchedApt =
    db.appointments.find(
      (a) =>
        a.trackingCode.toUpperCase() === normalized ||
        a.nationalId === normalized
    ) || db.appointments[0];

  const targetNationalId = matchedApt?.nationalId || "";
  const allAppointments = db.appointments.filter(
    (a) => a.nationalId === targetNationalId
  );
  const patientEhr =
    db.patients.find((p) => p.nationalId === targetNationalId) || null;

  return (
    <>
      <Navbar />
      <PatientPortalClient
        initialQuery={initialQuery}
        initialData={{
          primaryAppointment: matchedApt || null,
          allAppointments,
          patientEhr,
        }}
      />
      <Footer />
    </>
  );
}
