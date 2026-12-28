import { useCallback, useEffect, useState } from 'react';

export type AppPage =
  | 'dashboard'
  | 'theory'
  | 'comparisons'
  | 'concept-map'
  | 'quiz'
  | 'final-exams'
  | 'flashcards';

export interface ParsedRoute {
  page: AppPage;
  chapterId?: string;
  examId?: string;
  params: Record<string, string>;
  rawHash: string;
}

export function parseHashUrl(hash: string): ParsedRoute {
  const cleaned = hash.startsWith('#') ? hash.slice(1) : hash;
  const [pathPartRaw, queryPart = ''] = cleaned.split('?');
  const pathPart = pathPartRaw || '/';
  const segments = pathPart
    .split('/')
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    })
    .filter(Boolean);

  const params: Record<string, string> = {};
  if (queryPart) {
    const searchParams = new URLSearchParams(queryPart);
    searchParams.forEach((value, key) => {
      params[key] = value;
    });
  }

  const root = segments[0] ?? '';

  if (root === 'ly-thuyet') {
    return {
      page: 'theory',
      chapterId: segments[1],
      params,
      rawHash: hash || '#/',
    };
  }
  if (root === 'so-sanh') {
    return { page: 'comparisons', params, rawHash: hash || '#/' };
  }
  if (root === 'so-do') {
    return { page: 'concept-map', params, rawHash: hash || '#/' };
  }
  if (root === 'trac-nghiem') {
    return { page: 'quiz', params, rawHash: hash || '#/' };
  }
  if (root === 'de-thi-ck') {
    return {
      page: 'final-exams',
      examId: segments[1],
      params,
      rawHash: hash || '#/',
    };
  }
  if (root === 'the-ghi-nho') {
    return { page: 'flashcards', params, rawHash: hash || '#/' };
  }

  return { page: 'dashboard', params, rawHash: hash || '#/' };
}

export function useHashRoute() {
  const [route, setRoute] = useState<ParsedRoute>(() => {
    if (typeof window === 'undefined') {
      return parseHashUrl('#/');
    }
    return parseHashUrl(window.location.hash || '#/');
  });

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(parseHashUrl(window.location.hash || '#/'));
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigate = useCallback((targetHash: string) => {
    const normalized = targetHash.startsWith('#') ? targetHash : `#${targetHash}`;
    if (window.location.hash === normalized) {
      setRoute(parseHashUrl(normalized));
    } else {
      window.location.hash = normalized;
    }
  }, []);

  return { route, navigate };
}
