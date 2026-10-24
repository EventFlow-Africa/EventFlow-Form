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
  subsets: ["latin", "latin-ext"], // latin-ext includes the naira sign (₦)
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "EventFlow Forms: Build digital forms in seconds",
  description:
    "Describe the form you need and EventFlow Forms builds it. Collect registrations, applications and enquiries, then review every response in one place.",
  applicationName: "EventFlow Forms",
  openGraph: {
    title: "EventFlow Forms: Build digital forms in seconds",
    description:
      "Describe it, edit it, publish it. Registration, application and enquiry forms for event conveners.",
    type: "website",
    siteName: "EventFlow Forms",
  },
  icons: {
    icon: [
      { url: "/icon.png", sizes: "32x32", type: "image/png" },
      { url: "/icon.png", sizes: "64x64", type: "image/png" },
    ],
    apple: "/apple-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#f6f8fc",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${dela.variable} ${inter.variable}`}>
     
      <body className="min-h-screen bg-[#f6f8fc] font-[family-name:var(--font-inter)] text-[#0b1437] antialiased">
        {children}
      </body>
    </html>
  );
}