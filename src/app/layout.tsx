import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Sindy — ผู้ช่วยจัดการตารางสอน",
    template: "%s · Sindy",
  },
  description:
    "Sindy ผู้ช่วยส่วนตัวสำหรับครูสอนพิเศษ จัดตารางสอน ดูรายได้ และจัดการคลาสต่อเนื่องได้ในไม่กี่วินาที",
  applicationName: "Sindy",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0a8f6d",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th">
      <body className="antialiased">{children}</body>
    </html>
  );
}
