import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { CookieNote } from "@/components/CookieNote";
import { BottomBar } from "@/components/site/BottomBar";
import { ChatBot } from "@/components/site/ChatBot";
import { INSTALL_CATCHER } from "@/components/InstallApp";

// Fonts are bundled with the site (src/app/fonts), so builds never depend on Google Fonts being reachable.
const montserrat = localFont({ src: "./fonts/montserrat-latin-wght-normal.woff2", weight: "100 900", variable: "--font-montserrat" });
const playfair = localFont({
  src: [
    { path: "./fonts/playfair-display-latin-wght-normal.woff2", style: "normal" },
    { path: "./fonts/playfair-display-latin-wght-italic.woff2", style: "italic" },
  ],
  weight: "400 900",
  variable: "--font-playfair",
});
const geistMono = localFont({ src: "./fonts/geist-mono-latin-wght-normal.woff2", weight: "100 900", variable: "--font-geist-mono" });

const title = "Abondhu | Wealth from waste, doorstep scrap pickup across India";
const description =
  "Abondhu connects you with a verified scrap dealer near you. The dealer weighs your scrap on a digital scale in front of you, pays you on the spot, and sends it to licensed recyclers.";

// The link preview image is src/app/opengraph-image.jpg (1200 x 630); Next adds its tags.
// metadataBase makes its URL absolute, which WhatsApp and other apps need.
export const metadata: Metadata = {
  metadataBase: new URL("https://abondhu.com"),
  title,
  description,
  icons: { icon: "/abondhu-mark.png", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { title: "Abondhu", capable: true, statusBarStyle: "default" },
  openGraph: { type: "website", siteName: "Abondhu", locale: "en_IN", title, description },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = {
  themeColor: "#061727",
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" className={`${montserrat.variable} ${playfair.variable} ${geistMono.variable}`}>
      <body>
        <script dangerouslySetInnerHTML={{ __html: INSTALL_CATCHER }} />
        <a
          href="#main"
          className="fixed left-4 top-3 z-[60] -translate-y-20 rounded-sm bg-gold px-4 py-2 text-xs font-bold uppercase tracking-[0.15em] text-midnight transition-transform focus-visible:translate-y-0"
        >
          Skip to content
        </a>
        {children}
        <CookieNote />
        <ChatBot />
        <BottomBar />
      </body>
    </html>
  );
}
