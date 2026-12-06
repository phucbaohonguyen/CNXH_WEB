import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';
import { EmptyState } from '../common/EmptyState';
import { useStudyState } from '../../hooks/useStudyState';
import type { OptionKey, QuizQuestion } from '../../types/study';
import { quizData } from '../../utils/data';
import { isTypingInInput, OPTION_KEYS, QuizQuestionCard } from './QuizQuestionCard';

interface PracticeModeProps {
  initialChapter?: string;
  initialQuestionId?: string;
  onNavigate: (hash: string) => void;
}

export function PracticeMode({
  initialChapter,
  initialQuestionId,
  onNavigate,
}: PracticeModeProps) {
  const { state, recordQuizAnswer, toggleFlagQuestion } = useStudyState();

  const [selectedChapter, setSelectedChapter] = useState<string>(
    initialChapter || 'all'
  );
  const [filterStatus, setFilterStatus] = useState<
    'all' | 'unanswered' | 'flagged' | 'unverified'
  >('all');
  const [currentIdx, setCurrentIdx] = useState(() => {
    if (initialQuestionId) {
      const pool =
        initialChapter && initialChapter !== 'all'
          ? quizData.questions.filter((q) => q.chapterId === initialChapter)
          : quizData.questions;
      const found = pool.findIndex((q) => q.id === initialQuestionId);
      if (found !== -1) return found;
    }
    return 0;
  });
  const [sessionSelection, setSessionSelection] = useState<
    Record<string, OptionKey>
  >({});
  const [showTrapKeywords, setShowTrapKeywords] = useState(false);

  useEffect(() => {
    if (initialChapter) {
      setSelectedChapter(initialChapter);
    }
  }, [initialChapter]);

  const filteredQuestions: QuizQuestion[] = useMemo(() => {
    return quizData.questions.filter((q) => {
      if (selectedChapter !== 'all' && q.chapterId !== selectedChapter) {
        return false;
      }
      if (filterStatus === 'unanswered' && state.answeredQuestions[q.id]) {
        return false;
      }
      if (filterStatus === 'flagged' && !state.flaggedIds.includes(q.id)) {
        return false;
      }
      if (filterStatus === 'unverified' && q.answerStatus === 'verified') {
        return false;
      }
      return true;
    });
  }, [selectedChapter, filterStatus, state.answeredQuestions, state.flaggedIds]);

  useEffect(() => {
    if (initialQuestionId) {
      const found = filteredQuestions.findIndex((q) => q.id === initialQuestionId);
      if (found !== -1) {
        setCurrentIdx(found);
        return;
      }
    }
    setCurrentIdx((prev) =>
      filteredQuestions.length === 0
        ? 0
        : Math.min(prev, filteredQuestions.length - 1)
    );
  }, [initialQuestionId, filteredQuestions]);

  const currentQuestion = filteredQuestions[currentIdx] ?? null;
  const activeSelection = currentQuestion
    ? sessionSelection[currentQuestion.id] ?? null
    : null;

  const handleSelectOption = (key: OptionKey) => {
    if (!currentQuestion) return;
    setSessionSelection((prev) => ({ ...prev, [currentQuestion.id]: key }));
    recordQuizAnswer(currentQuestion, key);
  };

  const handleRetryQuestion = () => {
    if (!currentQuestion) return;
    setSessionSelection((prev) => {
      const next = { ...prev };
      delete next[currentQuestion.id];
      return next;
    });
  };

  // Keyboard shortcuts
  useEffect(() => {
    if (!currentQuestion) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingInInput(e.target)) return;

      const keyUpper = e.key.toUpperCase();
      if (keyUpper === '1' || keyUpper === 'A') {
        e.preventDefault();
        handleSelectOption('A');
      } else if (keyUpper === '2' || keyUpper === 'B') {
        e.preventDefault();
        handleSelectOption('B');
      } else if (keyUpper === '3' || keyUpper === 'C') {
        e.preventDefault();
        handleSelectOption('C');
      } else if (keyUpper === '4' || keyUpper === 'D') {
        e.preventDefault();
        handleSelectOption('D');
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        setCurrentIdx((prev) =>
          Math.min(filteredQuestions.length - 1, prev + 1)
        );
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentIdx((prev) => Math.max(0, prev - 1));
      } else if (keyUpper === 'F') {
        e.preventDefault();
        toggleFlagQuestion(currentQuestion.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (quizData.questions.length === 0) {
    return (
      <EmptyState
        title="Chưa có dữ liệu câu hỏi trắc nghiệm"
        description="Hệ thống đang chờ dữ liệu câu hỏi từ src/data/quizzes.json."
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row">
          <select
            value={selectedChapter}
            onChange={(e) => {
              setSelectedChapter(e.target.value);
              setCurrentIdx(0);
            }}
            aria-label="Chọn chương ôn tập"
            className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">
              Tất cả các chương ({quizData.questions.length} câu)
            </option>
            {quizData.chapters.map((ch) => (
              <option key={ch.chapterId} value={ch.chapterId}>
                Chương {ch.chapterNumber}: {ch.title} ({ch.questionCount} câu)
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(
                e.target.value as 'all' | 'unanswered' | 'flagged' | 'unverified'
              );
              setCurrentIdx(0);
            }}
            aria-label="Lọc trạng thái câu hỏi"
            className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">Tất cả câu hỏi</option>
            <option value="unanswered">Chưa làm</option>
            <option value="flagged">Đã gắn cờ</option>
            <option value="unverified">Chờ xác thực đáp án</option>
          </select>
        </div>

        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Phím tắt: 1-4 / A-D chọn • ← / → chuyển câu • F gắn cờ
        </div>
      </div>

      {!currentQuestion ? (
        <EmptyState
          title="Không có câu hỏi nào khớp bộ lọc"
          description="Thử chuyển sang 'Tất cả câu hỏi' hoặc chọn chương khác để tiếp tục ôn tập."
          actionLabel="Xem tất cả câu hỏi"
          onAction={() => {
            setSelectedChapter('all');
            setFilterStatus('all');
          }}
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <QuizQuestionCard
              question={currentQuestion}
              selectedOption={activeSelection}
              showFeedback={activeSelection !== null}
              showTrapKeywords={showTrapKeywords}
              isFlagged={state.flaggedIds.includes(currentQuestion.id)}
              onToggleTrapKeywords={() => setShowTrapKeywords((p) => !p)}
              onToggleFlag={() => toggleFlagQuestion(currentQuestion.id)}
              onSelectOption={handleSelectOption}
              onNavigate={onNavigate}
            />

            {/* Bottom Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Câu trước</span>
              </button>

              <div className="flex items-center gap-2">
                {activeSelection && (
                  <button
                    type="button"
                    onClick={handleRetryQuestion}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Chọn lại</span>
                  </button>
                )}
                <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                  {currentIdx + 1} / {filteredQuestions.length}
                </span>
              </div>

              <button
                type="button"
                disabled={currentIdx >= filteredQuestions.length - 1}
                onClick={() =>
                  setCurrentIdx((i) =>
                    Math.min(filteredQuestions.length - 1, i + 1)
                  )
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span>Câu tiếp</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Question Navigator Sidebar */}
          <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4 dark:border-slate-800 dark:bg-slate-900/70">
            <h3 className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Danh sách câu hỏi ({filteredQuestions.length})
            </h3>
            <div className="mt-3 grid max-h-96 grid-cols-6 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-8 lg:grid-cols-5">
              {filteredQuestions.map((q, idx) => {
                const isCurr = idx === currentIdx;
                const rec = state.answeredQuestions[q.id];
                const isFlagged = state.flaggedIds.includes(q.id);

                let cellStyle =
                  'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300';
                if (rec) {
                  if (rec.isCorrect === true) {
                    cellStyle =
                      'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
                  } else if (rec.isCorrect === false) {
                    cellStyle =
                      'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300';
                  } else {
                    cellStyle =
                      'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
                  }
                }
                if (isCurr) {
                  cellStyle += ' ring-2 ring-indigo-600 font-bold';
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    aria-label={`Đến câu ${idx + 1}`}
                    className={`relative flex h-9 cursor-pointer items-center justify-center rounded-lg border text-xs transition ${cellStyle}`}
                  >
                    {idx + 1}
                    {isFlagged && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white dark:ring-slate-900"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap gap-3 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded bg-emerald-500" /> Đúng
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded bg-rose-500" /> Sai
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Gắn cờ
              </span>
            </div>

            <div className="mt-3 rounded-xl bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-950/50 dark:text-slate-400">
              Mẹo: Nhấn phím {OPTION_KEYS.join('/')} hoặc 1–4 để trả lời nhanh trong lúc ôn tập.
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
