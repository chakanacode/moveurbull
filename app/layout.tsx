import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter, Ubuntu, Playfair_Display, Baloo_2, Anton, Luckiest_Guy, Modak } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// The site's main body/UI typeface per the redesign brief ("Improve
// typography hierarchy using Inter or Manrope") — was 'Archivo', a family
// never actually loaded anywhere (no @font-face, no next/font), so it was
// silently falling back to the system sans-serif the whole time, same
// issue Playfair Display below fixed for the old speech-box tagline.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Display face for just the hero's giant "Moving?" headline (see
// Homepage.module.css's .heroHeadlineGold/.heroHeadlineWhite) — at the
// huge size that headline grew to, Inter Black's lowercase "g" (used
// everywhere else on the page, still the body/UI typeface) has a short,
// flat-ended tail flourish that read as a rendering glitch/cut-off letter
// once blown up that large (reported live, confirmed NOT an actual CSS
// clipping bug by testing with the gradient's noise texture removed and
// at a lighter weight — the shape was identical both times). Manrope (the
// other option this project's own color-system brief named alongside
// Inter) was tried next and still read the same way at this size, per
// feedback, so swapped again for Ubuntu per explicit request. 700 (Bold)
// is the heaviest weight Ubuntu offers (no 800/900 cut).
const ubuntu = Ubuntu({
  variable: "--font-ubuntu",
  subsets: ["latin"],
  weight: ["700"],
});

// Per explicit request: thick, rounded display face for the hero's two
// main headlines specifically (.heroHeadlineGold/.heroHeadlineWhite),
// replacing Ubuntu there — ExtraBold (800) is the weight asked for, and
// is available on this family (Ubuntu's own ceiling was 700, part of why
// it was swapped in last time; Baloo 2 goes a step heavier). Kept as its
// own separate variable/font rather than replacing the `ubuntu` face
// above outright, since nothing else on the page uses Ubuntu currently
// but there's no reason to force a wholesale rename for a single
// consumer.
// Tall condensed display face for the hero's "We'll Handle the Bull."
// (per request; "Moving?" stays Baloo 2). Anton ships a single weight.
const anton = Anton({
  variable: "--font-anton",
  subsets: ["latin"],
  weight: ["400"],
});

// Chunky cartoon display face for the hero's "Moving?" (per request).
const luckiestGuy = Luckiest_Guy({
  variable: "--font-luckiest",
  subsets: ["latin"],
  weight: ["400"],
});

// Puffy "bubble" display face for the hero's "Moving?" (per request).
const modak = Modak({
  variable: "--font-modak",
  subsets: ["latin"],
  weight: ["400"],
});

const baloo2 = Baloo_2({
  variable: "--font-baloo",
  subsets: ["latin"],
  weight: ["800"],
});


// Heavy serif display font for the hero speech-box tagline — the "Anton"/
// "Archivo Black" families referenced in some component CSS were never
// actually loaded anywhere (no @font-face, no next/font), so they were
// silently falling back to the system sans-serif the whole time. This one
// is loaded for real via next/font/google. 900 (black) for the bold
// headline half of the dual-tone treatment, 700 italic for the subtext half
// (was 400 italic — bumped up for more "pop", per feedback), matching the
// reference's "Moving? / leave ur bull to us" two-tone look.
const playfairDisplay = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["700", "900"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: "MoveUrBull",
  description: "Moving marketplace platform",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${inter.variable} ${ubuntu.variable} ${playfairDisplay.variable} ${baloo2.variable} ${anton.variable} ${luckiestGuy.variable} ${modak.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">

        {/* ✅ CLEAN HEADER (NO BUBBLE) */}
        <Header />

        {/* ✅ LET PAGES CONTROL THEIR OWN LAYOUT */}
        <main style={{ flex: 1 }}>
          {children}
        </main>

      </body>
    </html>
  );
}