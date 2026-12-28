import { useState } from 'react';
import {
  BookOpen,
  CheckSquare,
  Compass,
  FileCheck2,
  GitCompare,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import type { AppPage } from '../../hooks/useHashRoute';
import { useStudyState } from '../../hooks/useStudyState';

interface HeaderProps {
  currentPage: AppPage;
  onNavigate: (hash: string) => void;
  onOpenSearch: () => void;
}

const NAV_ITEMS: {
  page: AppPage;
  label: string;
  hash: string;
  icon: typeof LayoutDashboard;
}[] = [
  { page: 'dashboard', label: 'Tổng quan', hash: '#/', icon: LayoutDashboard },
  { page: 'theory', label: 'Lý thuyết', hash: '#/ly-thuyet', icon: BookOpen },
  { page: 'comparisons', label: 'So sánh', hash: '#/so-sanh', icon: GitCompare },
  { page: 'concept-map', label: 'Sơ đồ', hash: '#/so-do', icon: Compass },
  { page: 'quiz', label: 'Trắc nghiệm', hash: '#/trac-nghiem', icon: CheckSquare },
  { page: 'final-exams', label: 'Đề thi CK', hash: '#/de-thi-ck', icon: FileCheck2 },
  { page: 'flashcards', label: 'Thẻ ghi nhớ', hash: '#/the-ghi-nho', icon: Layers },
];

export function Header({ currentPage, onNavigate, onOpenSearch }: HeaderProps) {
  const { state, toggleTheme } = useStudyState();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const mistakeCount = state.mistakeIds.length;
  const flagCount = state.flaggedIds.length;

  const handleNavClick = (hash: string) => {
    setMobileMenuOpen(false);
    onNavigate(hash);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Logo & Brand */}
        <a
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('#/');
          }}
          className="flex shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-700 text-white shadow-xs dark:bg-indigo-600">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-serif text-sm font-bold tracking-tight text-slate-900 sm:text-base dark:text-slate-100">
              CNXHKH Hub
            </span>
            <span className="hidden text-[11px] font-medium text-slate-500 sm:block dark:text-slate-400">
              Ôn tập & Hệ thống hóa
            </span>
          </span>
        </a>

        {/* Desktop Nav */}
        <nav aria-label="Điều hướng chính" className="hidden items-center gap-1 lg:flex">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.page;
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => handleNavClick(item.hash)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                  active
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
                {item.page === 'quiz' && (mistakeCount > 0 || flagCount > 0) && (
                  <span className="ml-0.5 inline-flex items-center gap-1">
                    {mistakeCount > 0 && (
                      <span
                        title={`${mistakeCount} câu hay sai`}
                        className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                      >
                        {mistakeCount}
                      </span>
                    )}
                    {flagCount > 0 && (
                      <span
                        title={`${flagCount} câu đã gắn cờ`}
                        className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                      >
                        {flagCount}
                      </span>
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Tìm kiếm toàn trang (Ctrl+K)"
            className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800"
          >
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Tìm kiếm...</span>
            <kbd className="hidden rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 md:inline dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400">
              Ctrl+K
            </kbd>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              state.theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'
            }
            title={state.theme === 'dark' ? 'Chế độ sáng' : 'Chế độ tối'}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {state.theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 lg:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Điều hướng di động"
          className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden dark:border-slate-800 dark:bg-slate-950"
        >
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = currentPage === item.page;
              return (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => handleNavClick(item.hash)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition ${
                    active
                      ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/70 dark:text-indigo-300'
                      : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {item.page === 'quiz' && mistakeCount > 0 && (
                    <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                      {mistakeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {(mistakeCount > 0 || flagCount > 0) && (
            <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <span>Câu hay sai: {mistakeCount}</span>
              <span>•</span>
              <span>Đã gắn cờ: {flagCount}</span>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
