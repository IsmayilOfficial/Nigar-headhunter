import React, { useEffect, useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import type { UiLanguage } from '../types.ts';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall.ts';

const DISMISS_KEY = 'nigar_pwa_banner_dismissed_v1';

const COPY: Record<
  UiLanguage,
  {
    title: string;
    subtitle: string;
    installBtn: string;
    iosBtn: string;
    iosTitle: string;
    iosStep1: string;
    iosStep2: string;
    closeBtn: string;
    offlineMsg: string;
  }
> = {
  az: {
    title: 'NIGAR-ı telefona quraşdırın',
    subtitle: 'Sürətli açılış, tam ekran rejimi və oflayn baxış üçün ana ekrana əlavə edin.',
    installBtn: 'Quraşdır',
    iosBtn: 'Necə quraşdırmalı',
    iosTitle: 'iPhone / iPad-ə əlavə et',
    iosStep1: 'Safari panelində Paylaş (Share) düyməsinə toxunun.',
    iosStep2: 'Aşağı sürüşdürüb "Ana ekrana əlavə et" seçin.',
    closeBtn: 'Bağla',
    offlineMsg: 'Oflayn rejim — keşlənmiş məlumatlar göstərilir.',
  },
  ru: {
    title: 'Установите NIGAR на устройство',
    subtitle: 'Добавьте на главный экран для быстрого запуска, полноэкранного режима и офлайн-доступа.',
    installBtn: 'Установить',
    iosBtn: 'Как установить',
    iosTitle: 'Установка на iPhone / iPad',
    iosStep1: 'Нажмите кнопку «Поделиться» на панели Safari.',
    iosStep2: 'Прокрутите вниз и выберите «На экран “Домой”».',
    closeBtn: 'Закрыть',
    offlineMsg: 'Офлайн-режим — отображаются сохранённые данные.',
  },
  en: {
    title: 'Install NIGAR on your device',
    subtitle: 'Add to your home screen for instant launch, standalone view, and offline access.',
    installBtn: 'Install App',
    iosBtn: 'How to Install',
    iosTitle: 'Install on iPhone / iPad',
    iosStep1: 'Tap the Share icon in your Safari toolbar.',
    iosStep2: 'Scroll down and tap "Add to Home Screen".',
    closeBtn: 'Close',
    offlineMsg: 'Offline mode — showing cached workspace data.',
  },
};

export const PWAInstallBanner: React.FC<{ uiLang: UiLanguage }> = ({ uiLang }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [readyToShow, setReadyToShow] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const c = COPY[uiLang];

  // Wait briefly while user browses before revealing subtle install prompt
  useEffect(() => {
    const timer = window.setTimeout(() => setReadyToShow(true), 4500);
    return () => window.clearTimeout(timer);
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  const showInstallPrompt =
    readyToShow && !isInstalled && !dismissed && (isInstallable || isIOS);

  return (
    <>
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-[4.5rem] md:bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950 shadow-sm dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100 no-print"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>{c.offlineMsg}</span>
        </div>
      )}

      {showInstallPrompt && (
        <aside
          aria-label={c.title}
          data-testid="pwa-install-banner"
          className={`fixed right-4 left-4 sm:left-auto sm:w-[360px] z-40 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 shadow-lg flex items-start gap-3 no-print ${
            !isOnline ? 'bottom-[7.25rem] md:bottom-16' : 'bottom-[4.5rem] md:bottom-4'
          }`}
        >
          <img
            src="/pwa-192x192.png"
            alt="NIGAR"
            className="w-10 h-10 rounded-lg shrink-0 object-cover"
          />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="pr-5">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {c.title}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug mt-0.5">
                {c.subtitle}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {isInstallable ? (
                <button
                  id="pwa-install-action-btn"
                  type="button"
                  onClick={() => void install()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 rounded-md transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{c.installBtn}</span>
                </button>
              ) : (
                <button
                  id="pwa-ios-guide-btn"
                  type="button"
                  onClick={() => setShowIOSGuide(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 rounded-md transition-colors whitespace-nowrap"
                >
                  <Share className="w-3.5 h-3.5" />
                  <span>{c.iosBtn}</span>
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label={c.closeBtn}
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </aside>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px] no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
                {c.iosTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label={c.closeBtn}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="list-decimal list-inside space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              <li>{c.iosStep1}</li>
              <li>{c.iosStep2}</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2 px-4 text-xs font-semibold rounded-md bg-teal-700 hover:bg-teal-800 text-white"
            >
              {c.closeBtn}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
