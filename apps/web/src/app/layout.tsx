import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "APie — API Observability That's Easy as Pie",
  description:
    "Lightweight deploy-regression detection, route normalization, and AI error grouping for Express APIs.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F7F9FC] text-slate-800 antialiased">
        {children}
      </body>
    </html>
  );
}
