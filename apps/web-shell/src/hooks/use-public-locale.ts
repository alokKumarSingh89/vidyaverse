'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  defaultLocale,
  isLocale,
  type Locale,
} from '@vidyaverse/i18n';

const STORAGE_KEY = 'vidyaverse.public.locale';

export function usePublicLocale() {
  const [locale, setLocaleState] =
    useState<Locale>(defaultLocale);

  useEffect(() => {
    try {
      const storedLocale = window.localStorage.getItem(
        STORAGE_KEY
      );

      if (isLocale(storedLocale)) {
        queueMicrotask(() => {
          setLocaleState(storedLocale);
        });
      }
    } catch {
      // Browser storage may be blocked or unavailable.
      // The public website must remain usable.
    }

    function handleStorage(event: StorageEvent) {
      if (event.key !== STORAGE_KEY) {
        return;
      }

      setLocaleState(
        isLocale(event.newValue)
          ? event.newValue
          : defaultLocale
      );
    }

    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener(
        'storage',
        handleStorage
      );
    };
  }, []);

  useEffect(() => {
    const documentElement = document.documentElement;
    const previousLanguage = documentElement.lang;

    documentElement.lang = locale;

    return () => {
      documentElement.lang = previousLanguage;
    };
  }, [locale]);

  const setLocale = useCallback((nextLocale: Locale) => {
    if (!isLocale(nextLocale)) {
      return;
    }

    setLocaleState(nextLocale);

    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        nextLocale
      );
    } catch {
      // In-memory language selection still works.
    }
  }, []);

  return {
    locale,
    setLocale,
  };
}
