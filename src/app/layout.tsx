import type { Metadata, Viewport } from "next";
import "@fontsource-variable/lexend/wght.css";
import PlayerLoader from "@/components/ui/player-loader";
import SoundPlayer from "@/components/ui/sound-player";
import ErrorReporter from "@/components/ui/error-reporter";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const description = "Quick games for you and your people. Play alone or send a link and play with friends.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Ajuju",
    template: "%s | Ajuju",
  },
  description,
  openGraph: { type: "website", siteName: "Ajuju", title: "Ajuju: quick games for you and your people", description },
  twitter: { card: "summary_large_image" },
  applicationName: "Ajuju",
  appleWebApp: { capable: true, title: "Ajuju", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#bdf25a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <div className="app">{children}</div>
        <PlayerLoader />
        <SoundPlayer />
        <ErrorReporter />
      </body>
    </html>
  );
}
