import "@fontsource-variable/vazirmatn";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { AuthProvider } from "@/components/auth/auth-provider";

export const metadata: Metadata = {
  title: "MoneyMap | شبکه تجاری ایران و افغانستان",
  description: "مرکز مدیریت شبکه تجاری، شناخت بازار و کشف فرصت‌های ایران و افغانستان",
  applicationName: "MoneyMap",
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f5f7fa",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fa" dir="rtl"><body><AuthProvider>{children}</AuthProvider></body></html>;
}