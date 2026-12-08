import type { Metadata } from "next";

import { AuthProvider } from "@/lib/auth";
import { ToastProvider } from "@/lib/toast";

import "./globals.css";

export const metadata: Metadata = {
  title: "M-Pesa Developer Toolkit",
  description:
    "Integrate, test, monitor, debug and reconcile Safaricom M-Pesa Daraja API payments from one professional developer console.",
  keywords: [
    "M-Pesa",
    "Daraja API",
    "Safaricom",
    "STK Push",
    "C2B",
    "B2C",
    "Kenya",
    "developer tools",
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased">
        <AuthProvider>
          <ToastProvider>{children}</ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
