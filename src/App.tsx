import { useEffect, useState } from 'react';
import { SearchModal } from './components/SearchModal';
import { Header } from './components/layout/Header';
import { isTypingInInput } from './components/quiz/QuizQuestionCard';
import { useHashRoute } from './hooks/useHashRoute';
import { StudyStateProvider, useStudyState } from './hooks/useStudyState';
import { ComparisonsPage } from './pages/ComparisonsPage';
import { ConceptMapPage } from './pages/ConceptMapPage';
import { DashboardPage } from './pages/DashboardPage';
import { FinalExamsPage } from './pages/FinalExamsPage';
import { FlashcardsPage } from './pages/FlashcardsPage';
import { QuizPage } from './pages/QuizPage';
import { TheoryPage } from './pages/TheoryPage';

function AppShell() {
  const { route, navigate } = useHashRoute();
  const { setLastVisited } = useStudyState();
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    setLastVisited(route.rawHash);
  }, [route.rawHash, setLastVisited]);

  // Global Ctrl+K / '/' search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
        return;
      }
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (isTypingInInput(e.target)) return;
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header
        currentPage={route.page}
        onNavigate={navigate}
        onOpenSearch={() => setSearchOpen(true)}
      />

      <div className="flex-1">
        {route.page === 'dashboard' && <DashboardPage onNavigate={navigate} />}
        {route.page === 'theory' && (
          <TheoryPage
            chapterId={route.chapterId}
            params={route.params}
            onNavigate={navigate}
          />
        )}
        {route.page === 'comparisons' && (
          <ComparisonsPage params={route.params} onNavigate={navigate} />
        )}
        {route.page === 'concept-map' && (
          <ConceptMapPage params={route.params} onNavigate={navigate} />
        )}
        {route.page === 'quiz' && (
          <QuizPage params={route.params} onNavigate={navigate} />
        )}
        {route.page === 'final-exams' && (
          <FinalExamsPage
            examId={route.examId}
            params={route.params}
            onNavigate={navigate}
          />
        )}
        {route.page === 'flashcards' && (
          <FlashcardsPage params={route.params} onNavigate={navigate} />
        )}
      </div>

      <footer className="no-print border-t border-slate-200 bg-white/80 py-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          CNXHKH Study Hub — Hệ thống ôn tập học phần Chủ nghĩa xã hội khoa học (Dữ liệu lưu cục bộ trên trình duyệt)
        </div>
      </footer>

      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={navigate}
      />
    </div>
  );
}

export default function App() {
  return (
    <StudyStateProvider>
      <AppShell />
    </StudyStateProvider>
  );
}
