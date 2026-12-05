import type { Metadata } from "next";
import localFont from "next/font/local";
import AppChrome from "./components/AppChrome";
import "./globals.css";

const fontDisplay = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-display",
  weight: "100 900",
});

const fontBody = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-body",
  weight: "100 900",
});

const fontData = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-data",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "RecoverX | AI-Powered Post-Surgery Rehabilitation Assistant",
  description:
    "Clinical-grade AI physiotherapy with real-time pose tracking, medical report parsing, hands-free voice coaching, and physician connectivity.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fontDisplay.variable} ${fontBody.variable} ${fontData.variable}`}
    >
      <body className="antialiased min-h-screen">
        <AppChrome>{children}</AppChrome>
      </body>
    </html>
  );
}
