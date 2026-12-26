import type { Metadata, Viewport } from "next";
import "@fontsource-variable/lexend/wght.css";
import PlayerLoader from "@/components/ui/player-loader";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Ajuju",
    template: "%s | Ajuju",
  },
  description: "Quick games for you and your people. Play alone or send a link and play with friends.",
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
      </body>
    </html>
  );
}
