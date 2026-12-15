'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Locale, getDirection, t } from '@/lib/i18n';

interface PortalHeaderProps {
  titleAr: string;
  titleEn: string;
  subtitleAr?: string;
  subtitleEn?: string;
  roleLabel?: string;
  activePath: '/track' | '/courier' | '/store-portal' | '/admin';
  onLocaleChange?: (locale: Locale) => void;
}

export function PortalHeader({
  titleAr,
  titleEn,
  subtitleAr,
  subtitleEn,
  roleLabel,
  activePath,
  onLocaleChange,
}: PortalHeaderProps) {
  const [locale, setLocale] = useState<Locale>('ar');

  useEffect(() => {
    const saved = (typeof window !== 'undefined' && localStorage.getItem('jeeplee_locale')) as Locale | null;
    if (saved === 'en' || saved === 'ar') {
      setLocale(saved);
      document.documentElement.lang = saved;
      document.documentElement.dir = getDirection(saved);
      onLocaleChange?.(saved);
    }
  }, [onLocaleChange]);

  function toggleLocale() {
    const next: Locale = locale === 'ar' ? 'en' : 'ar';
    setLocale(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('jeeplee_locale', next);
      document.documentElement.lang = next;
      document.documentElement.dir = getDirection(next);
    }
    onLocaleChange?.(next);
  }

  return (
    <header className="portal-header">
      <div className="portal-header-inner">
        <div className="portal-brand">
          <Link href="/" className="portal-logo-link" aria-label={t(locale, 'brandName')}>
            <img
              src="/assets/logo-main.webp"
              alt="Jeep Lee Logo"
              width={42}
              height={42}
              className="portal-logo-img"
            />
          </Link>
          <div>
            <h1 className="portal-title">{locale === 'ar' ? titleAr : titleEn}</h1>
            {(subtitleAr || subtitleEn) && (
              <p className="portal-subtitle">{locale === 'ar' ? subtitleAr : subtitleEn}</p>
            )}
          </div>
        </div>

        <nav className="portal-nav" aria-label="Portal Navigation">
          <Link href="/" className="portal-nav-link">
            {t(locale, 'home')}
          </Link>
          <Link
            href="/track"
            className={`portal-nav-link ${activePath === '/track' ? 'is-active' : ''}`}
          >
            {t(locale, 'trackOrder')}
          </Link>
          <Link
            href="/courier"
            className={`portal-nav-link ${activePath === '/courier' ? 'is-active' : ''}`}
          >
            {t(locale, 'courierPortal')}
          </Link>
          <Link
            href="/store-portal"
            className={`portal-nav-link ${activePath === '/store-portal' ? 'is-active' : ''}`}
          >
            {t(locale, 'storePortal')}
          </Link>
          <Link
            href="/admin"
            className={`portal-nav-link ${activePath === '/admin' ? 'is-active' : ''}`}
          >
            {t(locale, 'adminPortal')}
          </Link>
          {roleLabel && <span className="portal-role-badge">{roleLabel}</span>}
          <button type="button" onClick={toggleLocale} className="portal-lang-btn">
            {locale === 'ar' ? 'EN' : 'عربي'}
          </button>
        </nav>
      </div>
    </header>
  );
}
