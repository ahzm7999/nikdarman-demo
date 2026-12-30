import React from "react";
import { readDb } from "@/lib/db";
import { Navbar } from "@/components/Navbar";
import { BookingWizard } from "@/components/BookingWizard";
import { Footer } from "@/components/Footer";

export const dynamic = "force-dynamic";

export default function BookingPage({
  searchParams,
}: {
  searchParams?: { doctor?: string; service?: string };
}) {
  const db = readDb();

  return (
    <>
      <Navbar />
      <main className="flex-1 py-8 sm:py-12 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8">
        <BookingWizard
          initialDoctors={db.doctors}
          initialAppointments={db.appointments}
          preselectedDoctorId={searchParams?.doctor}
          preselectedServiceId={searchParams?.service}
        />
      </main>
      <Footer />
    </>
  );
}
