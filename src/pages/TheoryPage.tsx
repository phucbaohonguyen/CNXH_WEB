import { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  Layers,
  Target,
} from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import { DetailedTheoryView } from '../components/theory/DetailedTheoryView';
import { SystematizationView } from '../components/theory/SystematizationView';
import { useStudyState } from '../hooks/useStudyState';
import { quizData, systematizationData, theoryData } from '../utils/data';

interface TheoryPageProps {
  chapterId?: string;
  params: Record<string, string>;
  onNavigate: (hash: string) => void;
}

export function TheoryPage({ chapterId, params, onNavigate }: TheoryPageProps) {
  const { state } = useStudyState();
  const [mobileChapterOpen, setMobileChapterOpen] = useState(false);

  const chapters = theoryData.chapters;
  if (chapters.length === 0) {
    return (
      <div className="mx-auto max-w-4xl py-8">
        <EmptyState
          icon={BookOpen}
          title="Chưa có dữ liệu lý thuyết"
          description="Hệ thống đang chờ dữ liệu các chương học từ src/data/theory.json và src/data/systematization.json."
          actionLabel="Quay về Tổng quan"
          onAction={() => onNavigate('#/')}
        />
      </div>
    );
  }

  const activeChapter =
    chapters.find((c) => c.id === chapterId) ?? chapters[0];
  const activeSys = systematizationData.chapters.find(
    (s) => s.chapterId === activeChapter.id
  );
  const activeTab: 'sys' | 'detail' =
    params.tab === 'detail' ? 'detail' : 'sys';

  const chapterQuizCount =
    quizData.chapters.find((q) => q.chapterId === activeChapter.id)
      ?.questionCount ??
    quizData.questions.filter((q) => q.chapterId === activeChapter.id).length;

  const switchChapter = (targetId: string) => {
    setMobileChapterOpen(false);
    onNavigate(`#/ly-thuyet/${encodeURIComponent(targetId)}?tab=${activeTab}`);
  };

  const switchTab = (tab: 'sys' | 'detail') => {
    onNavigate(
      `#/ly-thuyet/${encodeURIComponent(activeChapter.id)}?tab=${tab}`
    );
  };

  const handleJumpToSection = (sectionId: string) => {
    onNavigate(
      `#/ly-thuyet/${encodeURIComponent(activeChapter.id)}?tab=detail&section=${encodeURIComponent(sectionId)}`
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Mobile chapter selector */}
        <div className="lg:hidden">
          <button
            type="button"
            onClick={() => setMobileChapterOpen((prev) => !prev)}
            aria-expanded={mobileChapterOpen}
            className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <span className="text-xs font-bold tracking-wide text-indigo-600 uppercase dark:text-indigo-400">
                Chương {activeChapter.roman}
              </span>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {activeChapter.shortTitle || activeChapter.title}
              </p>
            </div>
            <ChevronDown
              className={`h-5 w-5 text-slate-500 transition ${
                mobileChapterOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {mobileChapterOpen && (
            <div className="mt-2 space-y-1.5 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-md dark:border-slate-800 dark:bg-slate-900">
              {chapters.map((ch) => {
                const isSelected = ch.id === activeChapter.id;
                const doneCount = ch.sections.filter((s) =>
                  state.completedSectionIds.includes(s.id)
                ).length;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => switchChapter(ch.id)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                      isSelected
                        ? 'bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="line-clamp-1">
                      Chương {ch.roman}: {ch.shortTitle || ch.title}
                    </span>
                    <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                      {doneCount}/{ch.sections.length}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Desktop sidebar */}
        <aside className="hidden w-72 shrink-0 lg:block">
          <div className="sticky top-22 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
            <h2 className="px-2 pb-2 text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
              Danh mục chương
            </h2>
            <div className="space-y-1.5">
              {chapters.map((ch) => {
                const isSelected = ch.id === activeChapter.id;
                const doneCount = ch.sections.filter((s) =>
                  state.completedSectionIds.includes(s.id)
                ).length;
                const allDone =
                  ch.sections.length > 0 && doneCount === ch.sections.length;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => switchChapter(ch.id)}
                    className={`w-full cursor-pointer rounded-xl border px-3 py-2.5 text-left transition ${
                      isSelected
                        ? 'border-indigo-200 bg-indigo-50/90 text-indigo-800 dark:border-indigo-900 dark:bg-indigo-950/70 dark:text-indigo-200'
                        : 'border-transparent text-slate-700 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold tracking-wide uppercase">
                        Chương {ch.roman}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {allDone && (
                          <CheckCircle2
                            className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                        )}
                        {doneCount}/{ch.sections.length}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm font-semibold leading-snug">
                      {ch.shortTitle || ch.title}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 space-y-6">
          {/* Chapter Header */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold tracking-wide text-indigo-700 uppercase dark:bg-indigo-950 dark:text-indigo-300">
                  Chương {activeChapter.roman}
                </span>
                <h1 className="mt-2 font-serif text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100">
                  {activeChapter.title}
                </h1>
                {activeChapter.summary && (
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {activeChapter.summary}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    `#/trac-nghiem?mode=practice&chapter=${encodeURIComponent(activeChapter.id)}`
                  )
                }
                className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                <CheckSquare className="h-4 w-4" aria-hidden="true" />
                <span>
                  Làm trắc nghiệm chương này
                  {chapterQuizCount > 0 ? ` (${chapterQuizCount} câu)` : ''}
                </span>
              </button>
            </div>

            {activeChapter.objectives && activeChapter.objectives.length > 0 && (
              <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
                <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-slate-600 uppercase dark:text-slate-300">
                  <Target className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <span>Mục tiêu cần đạt</span>
                </div>
                <ul className="mt-2 grid gap-1.5 text-xs leading-relaxed text-slate-700 sm:grid-cols-2 dark:text-slate-300">
                  {activeChapter.objectives.map((obj, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Accessible Sub-tabs */}
          <div
            role="tablist"
            aria-label="Chế độ xem chương học"
            className="no-print inline-flex w-full rounded-2xl border border-slate-200 bg-slate-100/80 p-1 sm:w-auto dark:border-slate-800 dark:bg-slate-900"
          >
            <button
              type="button"
              role="tab"
              id="tab-sys"
              aria-selected={activeTab === 'sys'}
              aria-controls="panel-sys"
              onClick={() => switchTab('sys')}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') switchTab('detail');
              }}
              className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition sm:flex-initial ${
                activeTab === 'sys'
                  ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-800 dark:text-indigo-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Layers className="h-4 w-4" aria-hidden="true" />
              <span>Hệ thống hóa kiến thức</span>
            </button>
            <button
              type="button"
              role="tab"
              id="tab-detail"
              aria-selected={activeTab === 'detail'}
              aria-controls="panel-detail"
              onClick={() => switchTab('detail')}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') switchTab('sys');
              }}
              className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition sm:flex-initial ${
                activeTab === 'detail'
                  ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-800 dark:text-indigo-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Nội dung chi tiết</span>
            </button>
          </div>

          {activeTab === 'sys' ? (
            <div role="tabpanel" id="panel-sys" aria-labelledby="tab-sys">
              {activeSys ? (
                <SystematizationView
                  chapter={activeSys}
                  focusedNodeId={params.node}
                  onJumpToSection={handleJumpToSection}
                />
              ) : (
                <EmptyState
                  icon={Layers}
                  title="Chưa có dữ liệu hệ thống hóa cho chương này"
                  description="Bạn có thể chuyển sang tab Nội dung chi tiết để đọc bài giảng đầy đủ của chương."
                  actionLabel="Xem Nội dung chi tiết"
                  onAction={() => switchTab('detail')}
                />
              )}
            </div>
          ) : (
            <div role="tabpanel" id="panel-detail" aria-labelledby="tab-detail">
              <DetailedTheoryView
                chapter={activeChapter}
                focusedSectionId={params.section}
              />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
