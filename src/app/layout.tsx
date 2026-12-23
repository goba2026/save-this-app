import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { Toaster } from "sonner";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Save This",
  description: "Your searchable second brain for things you find online.",
  // Opening from the iPhone home screen feels like a regular app.
  appleWebApp: { capable: true, title: "Save This", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  // Lets the page use the full screen; padding below keeps content clear of the notch and home bar.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fcfcfb" },
    { media: "(prefers-color-scheme: dark)", color: "#141417" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} antialiased`} suppressHydrationWarning>
      <body className="min-h-dvh pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] font-sans">
        <ThemeProvider>
          {children}
          <Toaster position="top-center" toastOptions={{ className: "!rounded-xl !text-[13px]" }} />
        </ThemeProvider>
      </body>
    </html>
  );
}
