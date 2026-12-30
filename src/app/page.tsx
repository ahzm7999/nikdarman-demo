import React from "react";
import { INITIAL_SEED_DATA } from "@/lib/seed-data";
import { Navbar } from "@/components/Navbar";
import { HomeClient } from "@/components/HomeClient";
import { Footer } from "@/components/Footer";

export default function HomePage() {
  return (
    <>
      <Navbar />
      <HomeClient
        initialDoctors={INITIAL_SEED_DATA.doctors}
        initialAppointments={INITIAL_SEED_DATA.appointments}
      />
      <Footer />
    </>
  );
}
