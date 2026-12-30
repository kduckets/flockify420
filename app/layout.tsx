import type { Metadata } from "next";
import { Raleway } from "next/font/google";
import { AuthProvider } from "@/context/AuthContext";
import "./globals.css";
import "./flockify.css";

const raleway = Raleway({
  variable: "--font-raleway",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

export const viewport = {
  maximumScale: 1,
};

export const metadata: Metadata = {
  title: {
    default: "Flockify 4.2.0",
    template: "%s | Flockify 4.2.0",
  },
  description: "Flockify in the robot era.",
  icons: {
    icon: "/favicon.png",
    apple: "/favicon.png",
  },
  openGraph: {
    title: "Flockify 4.2.0",
    description: "Flockify in the robot era.",
    siteName: "Flockify 4.2.0",
    type: "website",
    images: [{ url: "/favicon.png" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Flockify 4.2.0",
    description: "Flockify in the robot era.",
    images: ["/favicon.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={raleway.variable}>
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
