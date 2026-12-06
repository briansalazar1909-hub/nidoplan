"use client";

import dynamic from "next/dynamic";

// Mock con fechas relativas a "hoy": render solo en cliente (sin prerender).
const NidoApp = dynamic(() => import("@/components/NidoApp"), { ssr: false });

export default function Page() {
  return <NidoApp />;
}
