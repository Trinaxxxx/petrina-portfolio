import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
});

// Variable font — one file covers the 300/400/500/600 weights the mono labels,
// stats, and eyebrows use. This is the `--pk-mono` the design always specified;
// it was referenced everywhere but never actually loaded until now.
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono-custom",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://petrina-portfolio.vercel.app"),
  title: "Petrina Kinzel | 3D Visualisation, VR & Real-Time Optimisation",
  description:
    "3D visualisation specialist in Brisbane. Revit and CAD models turned into renders and VR walkthroughs, optimised for real time: 37 to a locked 72 FPS on Quest 3.",
  openGraph: {
    title: "Petrina Kinzel | 3D Visualisation, VR & Real-Time Optimisation",
    description:
      "3D visualisation specialist in Brisbane. Revit and CAD models turned into renders and VR walkthroughs, optimised for real time: 37 to a locked 72 FPS on Quest 3.",
    type: "website",
    images: [{ url: "/projects/og-cover.jpg", width: 1200, height: 630, alt: "Petrina Kinzel · VR Environment Art Showreel 2025" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Petrina Kinzel | 3D Visualisation, VR & Real-Time Optimisation",
    description:
      "3D visualisation specialist in Brisbane. Revit and CAD models turned into renders and VR walkthroughs, optimised for real time: 37 to a locked 72 FPS on Quest 3.",
    images: ["/projects/og-cover.jpg"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Lets content extend under the notch/home indicator; the Lightbox reads the
  // safe-area insets. User zoom stays enabled for accessibility.
  viewportFit: "cover",
  themeColor: "#10141e",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} dark`} data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://www.youtube.com" />
        <link rel="preconnect" href="https://www.linkedin.com" />
        <link rel="dns-prefetch" href="https://www.youtube.com" />
        <link rel="dns-prefetch" href="https://www.linkedin.com" />
      </head>
      <body
        className="min-h-full antialiased bg-[var(--pk-bg)] text-[var(--pk-text)]"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}

