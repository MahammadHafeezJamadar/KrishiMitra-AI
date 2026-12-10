import './globals.css';
import { AppProvider, SiteChrome } from '../components/Provider';

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#14532D',
};

export const metadata = {
  title: 'KrishiMitra AI | Team AGRONEXUS — Explainable Crop Health Management',
  description:
    'KrishiMitra AI by Team AGRONEXUS (Where Agriculture Meets Intelligence). Empowering Farmers. Engineering the Future. Apni Fasal Ki Raksha Karo.',
  manifest: '/manifest.json',
  icons: {
    icon: '/branding/logo-icon.png',
    shortcut: '/favicon.ico',
    apple: '/branding/apple-touch-icon.png',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;600;700;900&family=Noto+Sans+Bengali:wght@400;600;700;900&family=Noto+Sans+Devanagari:wght@400;600;700;900&family=Noto+Sans+Gujarati:wght@400;600;700;900&family=Noto+Sans+Gurmukhi:wght@400;600;700;900&family=Noto+Sans+Kannada:wght@400;600;700;900&family=Noto+Sans+Tamil:wght@400;600;700;900&family=Noto+Sans+Telugu:wght@400;600;700;900&display=swap"
        />
      </head>
      <body>
        <AppProvider>
          <SiteChrome>{children}</SiteChrome>
        </AppProvider>
      </body>
    </html>
  );
}
