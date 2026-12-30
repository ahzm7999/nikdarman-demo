"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { INITIAL_SEED_DATA } from "@/lib/seed-data";
import { lookupPatientClient } from "@/lib/client-db";
import { Navbar } from "@/components/Navbar";
import { PatientPortalClient } from "@/components/PatientPortalClient";
import { Footer } from "@/components/Footer";

function PatientPortalInner() {
  const searchParams = useSearchParams();
  const codeParam = searchParams.get("code")?.trim() || "ND-1405-401";
  const seedLookup = lookupPatientClient(codeParam, INITIAL_SEED_DATA);
  const initialData = "data" in seedLookup ? seedLookup.data : null;

  return (
    <PatientPortalClient
      initialQuery={codeParam}
      initialData={initialData}
    />
  );
}

export default function PatientPortalPage() {
  return (
    <>
      <Navbar />
      <Suspense
        fallback={
          <main className="flex-1 py-12 max-w-7xl w-full mx-auto px-4 text-center text-sm font-bold text-slate-500">
            در حال بارگذاری پرونده الکترونیک بیمار...
          </main>
        }
      >
        <PatientPortalInner />
      </Suspense>
      <Footer />
    </>
  );
}
