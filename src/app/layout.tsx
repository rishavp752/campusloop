import type { Metadata, Viewport } from "next";
import "./globals.css";
import { siteConfig } from "@/config/site";
import { AuthProvider } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import Navbar from "@/components/layout/Navbar";
import AmbientBackground from "@/components/ui/AmbientBackground";
import ActivityTracker from "@/components/analytics/ActivityTracker";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: `${siteConfig.name} — ${siteConfig.tagline}`,
  description: siteConfig.description,
  robots: {
    index: false,
    follow: false,
  },
};

const antiFlashScript = `
(function() {
  try {
    var urlParams = new URLSearchParams(window.location.search);
    var urlTheme = urlParams.get('theme');
    var cookieMatch = document.cookie.match(/(?:^|; )hive_theme=([^;]*)/);
    var cookieTheme = cookieMatch ? decodeURIComponent(cookieMatch[1]) : null;
    var saved = urlTheme || localStorage.getItem('hive-theme') || cookieTheme;
    if (urlTheme && (urlTheme === 'light' || urlTheme === 'dark')) {
      localStorage.setItem('hive-theme', urlTheme);
      document.cookie = 'hive_theme=' + urlTheme + '; path=/; max-age=31536000; SameSite=Lax';
    }
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (saved === 'dark' || (!saved && prefersDark)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch(e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,600;12..96,700;12..96,800&family=JetBrains+Mono:wght@400;500;600&family=Outfit:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: antiFlashScript }} />
      </head>
      <body className="antialiased bg-bg text-text min-h-screen selection:bg-primary/20 selection:text-text font-sans">
        <ThemeProvider>
          <AuthProvider>
            <ActivityTracker />
            <AmbientBackground />
            <div className="min-h-screen flex flex-col text-text relative z-10">
              {/* Architectural Sticky Top Navigation + Mobile Dock */}
              <Navbar />

              {/* Main Content Viewport */}
              <main className="flex-1 min-w-0 pt-16 pb-20 lg:pb-12">
                {children}
              </main>
            </div>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
