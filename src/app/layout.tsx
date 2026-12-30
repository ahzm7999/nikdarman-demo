import type { Metadata } from "next";
import { Vazirmatn } from "next/font/google";
import "./globals.css";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-vazirmatn",
  display: "swap",
  adjustFontFallback: true,
});

export const metadata: Metadata = {
  title: "مرکز فوق‌تخصصی نیک‌درمان | NikDarman Medical",
  description:
    "سامانه جامع نوبت‌دهی آنلاین هوشمند، پرونده الکترونیک بیمار، جوابدهی آزمایشگاه و مدیریت یکپارچه مرکز فوق‌تخصصی و بیمارستان خصوصی نیک‌درمان",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fa"
      dir="rtl"
      className={vazirmatn.variable}
      suppressHydrationWarning
    >
      <body className="font-sans antialiased bg-[#F8FAFC] text-[#0F172A] min-h-screen flex flex-col leading-[1.85]">
        {children}
      </body>
    </html>
  );
}
