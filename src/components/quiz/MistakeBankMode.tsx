import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Trash2 } from 'lucide-react';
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

  const mistakeQuestions = useMemo(() => {
    const idSet = new Set(state.mistakeIds);
    return quizData.questions.filter((q) => idSet.has(q.id));
  }, [state.mistakeIds]);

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

  if (mistakeQuestions.length === 0) {
    return (
      <EmptyState
        icon={CheckCircle2}
        title="Ngân hàng câu hay sai đang trống!"
        description="Tuyệt vời! Bạn chưa có câu sai nào hoặc đã ôn đúng hết toàn bộ các câu từng làm sai."
        actionLabel="Ôn tập theo chương"
        onAction={() => onNavigate('#/trac-nghiem?mode=practice')}
      />
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 px-4 py-3 dark:border-rose-900 dark:bg-rose-950/30">
        <p className="text-xs font-semibold text-rose-900 dark:text-rose-200">
          Còn <strong>{mistakeQuestions.length}</strong> câu cần khắc phục. Trả lời đúng 1 lần để tự động xóa khỏi danh sách.
        </p>
        {currentQuestion && (
          <button
            type="button"
            onClick={() => {
              removeMistake(currentQuestion.id);
              setStatusBanner(null);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Đã hiểu, gỡ câu này</span>
          </button>
        )}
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

        <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
          {currentIdx + 1} / {mistakeQuestions.length}
        </span>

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
