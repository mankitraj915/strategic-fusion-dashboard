"use client";

import dynamic from 'next/dynamic';
import "./globals.css";

const DashboardClient = dynamic(() => import('@/components/DashboardClient'), {
  ssr: false, // Disables server-side rendering for leaflet
});

export default function Home() {
  return <DashboardClient />;
}
