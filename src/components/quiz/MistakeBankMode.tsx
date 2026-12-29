import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, FileCheck2, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import { EmptyState } from '../common/EmptyState';
import { useStudyState } from '../../hooks/useStudyState';
import type { OptionKey } from '../../types/study';
import { quizData } from '../../utils/data';
import { isTypingInInput, QuizQuestionCard } from './QuizQuestionCard';

interface MistakeBankModeProps {
  onNavigate: (hash: string) => void;
}

export function MistakeBankMode({ onNavigate }: MistakeBankModeProps) {
  const { state, recordQuizAnswer, toggleFlagQuestion, removeMistake } =
    useStudyState();

  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedMap, setSelectedMap] = useState<Record<string, OptionKey>>({});
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [showTrapKeywords, setShowTrapKeywords] = useState(false);
  const [sessionIds, setSessionIds] = useState<string[]>(() => [...state.mistakeIds]);

  // Append newly recorded mistakes without dropping the current card on correct answer
  useEffect(() => {
    setSessionIds((prev) => {
      const prevSet = new Set(prev);
      const added = state.mistakeIds.filter((id) => !prevSet.has(id));
      return added.length > 0 ? [...prev, ...added] : prev;
    });
  }, [state.mistakeIds]);

  const mistakeQuestions = useMemo(() => {
    const idSet = new Set(sessionIds);
    return quizData.questions.filter((q) => idSet.has(q.id));
  }, [sessionIds]);

  const finalExamMistakeCount = (state.finalExamMistakeIds ?? []).length;

  useEffect(() => {
    setCurrentIdx((prev) =>
      mistakeQuestions.length === 0
        ? 0
        : Math.min(prev, mistakeQuestions.length - 1)
    );
  }, [mistakeQuestions.length]);

  const currentQuestion = mistakeQuestions[currentIdx] ?? null;
  const activeSelection = currentQuestion
    ? selectedMap[currentQuestion.id] ?? null
    : null;

  const handleSelectOption = (key: OptionKey) => {
    if (!currentQuestion) return;
    setSelectedMap((prev) => ({ ...prev, [currentQuestion.id]: key }));
    const res = recordQuizAnswer(currentQuestion, key);
    if (res === true) {
      setStatusBanner(
        'Chính xác! Câu này đã được tự động gỡ khỏi Ngân hàng câu hay sai.'
      );
    } else if (res === false) {
      setStatusBanner('Vẫn chưa đúng — xem giải thích bên dưới rồi thử lại.');
    } else {
      setStatusBanner(null);
    }
  };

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
        setStatusBanner(null);
        setCurrentIdx((i) => Math.min(mistakeQuestions.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStatusBanner(null);
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (keyUpper === 'F') {
        e.preventDefault();
        toggleFlagQuestion(currentQuestion.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleRetryQuestion = () => {
    if (!currentQuestion) return;
    setSelectedMap((prev) => {
      const next = { ...prev };
      delete next[currentQuestion.id];
      return next;
    });
    setStatusBanner(null);
  };

  const handleRefreshList = () => {
    setSessionIds([...state.mistakeIds]);
    setSelectedMap({});
    setStatusBanner(null);
    setCurrentIdx(0);
  };

  const handleRemoveCurrent = () => {
    if (!currentQuestion) return;
    const removedId = currentQuestion.id;
    removeMistake(removedId);
    setSessionIds((prev) => prev.filter((id) => id !== removedId));
    setStatusBanner(null);
  };

  if (mistakeQuestions.length === 0) {
    return (
      <div className="space-y-4">
        {finalExamMistakeCount > 0 && (
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs font-semibold text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/35 dark:text-indigo-200">
            <span className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Bạn cũng có <strong>{finalExamMistakeCount}</strong> câu đã làm sai ở phần Đề thi cuối kỳ (CK).
              </span>
            </span>
            <button
              type="button"
              onClick={() => onNavigate('#/de-thi-ck')}
              className="cursor-pointer rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Ôn câu sai Đề thi CK
            </button>
          </div>
        )}
        <EmptyState
          icon={CheckCircle2}
          title="Ngân hàng câu hay sai đang trống!"
          description="Tuyệt vời! Bạn chưa có câu sai nào hoặc đã ôn đúng hết toàn bộ các câu từng làm sai."
          actionLabel="Ôn tập theo chương"
          onAction={() => onNavigate('#/trac-nghiem?mode=practice')}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {finalExamMistakeCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs font-semibold text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/35 dark:text-indigo-200">
          <span className="flex items-center gap-2">
            <FileCheck2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Bạn cũng có <strong>{finalExamMistakeCount}</strong> câu đã làm sai ở phần Đề thi cuối kỳ (CK).
            </span>
          </span>
          <button
            type="button"
            onClick={() => onNavigate('#/de-thi-ck')}
            className="cursor-pointer rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Ôn câu sai Đề thi CK
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 px-4 py-3 dark:border-rose-900 dark:bg-rose-950/30">
        <p className="text-xs font-semibold text-rose-900 dark:text-rose-200">
          Còn <strong>{state.mistakeIds.length}</strong> câu cần khắc phục (đang xem phiên ôn {mistakeQuestions.length} câu). Trả lời đúng để tự động xóa khỏi danh sách.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {sessionIds.length !== state.mistakeIds.length && (
            <button
              type="button"
              onClick={handleRefreshList}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Làm mới danh sách</span>
            </button>
          )}
          {currentQuestion && (
            <button
              type="button"
              onClick={handleRemoveCurrent}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Đã hiểu, gỡ câu này</span>
            </button>
          )}
        </div>
      </div>

      {currentQuestion && (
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
          statusBanner={statusBanner}
        />
      )}

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={currentIdx === 0}
          onClick={() => {
            setStatusBanner(null);
            setCurrentIdx((i) => Math.max(0, i - 1));
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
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
            {currentIdx + 1} / {mistakeQuestions.length}
          </span>
        </div>

        <button
          type="button"
          disabled={currentIdx >= mistakeQuestions.length - 1}
          onClick={() => {
            setStatusBanner(null);
            setCurrentIdx((i) => Math.min(mistakeQuestions.length - 1, i + 1));
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span>Câu tiếp</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
