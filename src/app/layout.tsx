import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans_Arabic } from 'next/font/google';
import './globals.css';

const ibmArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-ibm-arabic',
});

export const metadata: Metadata = {
  title: 'شركة جيب لي للتوصيل | توصيل سريع في أي وقت ومكان',
  description: 'تطبيق وموقع شركة جيب لي للتوصيل — مطاعم، بقالات، صيدليات، وخدمات مالية في سيئون وضواحيها',
  manifest: '/manifest.json',
  icons: {
    icon: '/icon-192.png',
    apple: '/icon-192.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: '#09090B',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${ibmArabic.className} ${ibmArabic.variable}`}>
      <body>{children}</body>
    </html>
  );
}
