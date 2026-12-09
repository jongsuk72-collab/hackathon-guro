import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "새온로지스 마감 현황 대시보드",
  description: "새온 월별 매출·비용·이익 및 업체별 KPI",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="min-h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
