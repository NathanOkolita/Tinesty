import type { Metadata, Viewport } from "next";
import { AppState } from "@/components/AppState";
import { LocalProfiles } from "@/components/LocalProfiles";
import { OnlineSessionProvider } from "@/components/OnlineSessionProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tinesty",
  description: "Tabletop games with friends, wherever you are.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0f" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased min-h-dvh min-h-screen">
        <LocalProfiles>
          <OnlineSessionProvider>
            <AppState>{children}</AppState>
          </OnlineSessionProvider>
        </LocalProfiles>
      </body>
    </html>
  );
}
