import type { Metadata } from "next";
import { Inter, Outfit } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SAVIFE — Every Second Saves a Life | AI Emergency Healthcare",
  description: "SAVIFE is your AI-powered emergency healthcare platform. Talk to our Health AI, find nearby hospitals ranked by specialty and proximity, and dispatch an ambulance with live GPS tracking.",
  keywords: ["SAVIFE", "Emergency Healthcare", "AI Hospital Finder", "Ambulance Booking", "Health AI", "Emergency Response", "Nearby Hospitals"],
  authors: [{ name: "SAVIFE Team" }],
  icons: {
    icon: "/favicon.ico",
  },
  openGraph: {
    title: "SAVIFE — Every Second Saves a Life",
    description: "AI-powered emergency healthcare platform. Voice-activated triage, real-time hospital ranking, and live ambulance tracking.",
    url: "https://savife.in",
    siteName: "SAVIFE",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "SAVIFE — Every Second Saves a Life",
    description: "AI-powered emergency healthcare platform. Voice-activated triage, real-time hospital ranking, and live ambulance tracking.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="scroll-smooth">
      <body
        className={`${inter.variable} ${outfit.variable} font-sans antialiased`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
