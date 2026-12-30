import React from "react";
import { readDb } from "@/lib/db";
import { Navbar } from "@/components/Navbar";
import { HomeClient } from "@/components/HomeClient";
import { Footer } from "@/components/Footer";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const db = readDb();

  return (
    <>
      <Navbar />
      <HomeClient
        initialDoctors={db.doctors}
        initialAppointments={db.appointments}
      />
      <Footer />
    </>
  );
}
