import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans_Arabic, Cairo } from 'next/font/google';
import './globals.css';

const ibmArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-ibm-arabic',
});

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  weight: ['500', '600', '700', '800'],
  display: 'swap',
  variable: '--font-cairo',
});

export const metadata: Metadata = {
  title: 'جيب لي ماركت | كل ما تحتاجه. في مكان واحد.',
  description:
    'JEEPLEE MARKET — سوق رقمي شامل يجمع المطاعم والبقالات والأزياء والإلكترونيات والخدمات والتوصيل في سيئون والغرفة وحضرموت.',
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
  themeColor: '#D90429',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${ibmArabic.className} ${ibmArabic.variable} ${cairo.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
