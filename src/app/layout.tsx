import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";

import { APP_DESCRIPTION, APP_NAME } from "@/config/app";
import { ConfirmHost } from "@/components/ui/ConfirmDialog";

import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-be-vietnam-pro",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: `${APP_NAME} — Gia sư Toán AI cho học sinh THCS`,
  description: APP_DESCRIPTION,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-blue-50/40 font-sans text-blue-950">
        {children}
        <ConfirmHost />
      </body>
    </html>
  );
}
