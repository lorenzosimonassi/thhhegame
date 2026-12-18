import type { Metadata } from "next";

import { CareerScreen } from "@/components/career/career-screen";

export const metadata: Metadata = {
  title: "Carreira — Thhhe Game",
};

export default function CareerPage() {
  return <CareerScreen />;
}
