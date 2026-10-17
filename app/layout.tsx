import type { Metadata, Viewport } from "next";
import { Dela_Gothic_One, Inter } from "next/font/google";
import "./globals.css";

const dela = Dela_Gothic_One({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-dela-gothic-one",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "EventFlow Forms: Build event forms in minutes",
  description:
    "Describe the form you need and EventFlow Forms builds it. Collect registrations, applications and enquiries, then review every response in one place.",
  applicationName: "EventFlow Forms",
  openGraph: {
    title: "EventFlow Forms: Build event forms in minutes",
    description:
      "Describe it, edit it, publish it. Registration, application and enquiry forms for event conveners.",
    type: "website",
    siteName: "EventFlow Forms",
  },
};

export const viewport: Viewport = {
  themeColor: "#fafbff",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${dela.variable} ${inter.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}