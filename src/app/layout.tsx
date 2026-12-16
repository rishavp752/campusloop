import type { Metadata } from "next";
import "./globals.css";
import { siteConfig } from "@/config/site";
import { AuthProvider } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import Navbar from "@/components/layout/Navbar";
import AmbientBackground from "@/components/ui/AmbientBackground";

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
    var cookieMatch = document.cookie.match(/(?:^|; )campusloop_theme=([^;]*)/);
    var cookieTheme = cookieMatch ? decodeURIComponent(cookieMatch[1]) : null;
    var saved = urlTheme || localStorage.getItem('campusloop-theme') || cookieTheme;
    if (urlTheme && (urlTheme === 'light' || urlTheme === 'dark')) {
      localStorage.setItem('campusloop-theme', urlTheme);
      document.cookie = 'campusloop_theme=' + urlTheme + '; path=/; max-age=31536000; SameSite=Lax';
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
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&family=Sora:wght@300;400;600&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: antiFlashScript }} />
      </head>
      <body className="antialiased bg-bg text-text min-h-screen selection:bg-primary/25 selection:text-text font-sans">
        <ThemeProvider>
          <AuthProvider>
            <AmbientBackground />
            <div className="min-h-screen flex flex-col bg-bg text-text relative z-10">
              {/* Top Navigation Bar + Mobile Navigation */}
              <Navbar />

              {/* Main Content Viewport */}
              <main className="flex-1 min-w-0 pt-20 md:pt-24 pb-28 md:pb-16">
                {children}
              </main>
            </div>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
