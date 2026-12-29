import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Flame, RotateCcw } from 'lucide-react';
import { EmptyState } from '../common/EmptyState';
import { useStudyState } from '../../hooks/useStudyState';
import type { OptionKey } from '../../types/study';
import { quizData } from '../../utils/data';
import { isTypingInInput, QuizQuestionCard } from './QuizQuestionCard';

interface CramModeProps {
  onNavigate: (hash: string) => void;
}

export function CramMode({ onNavigate }: CramModeProps) {
  const { state, recordQuizAnswer, toggleFlagQuestion } = useStudyState();

  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedMap, setSelectedMap] = useState<Record<string, OptionKey>>({});
  const [showTrapKeywords, setShowTrapKeywords] = useState(true);

  const cramDeck = useMemo(() => {
    const union = new Set([...state.flaggedIds, ...state.mistakeIds]);
    return quizData.questions.filter((q) => union.has(q.id));
  }, [state.flaggedIds, state.mistakeIds]);

  useEffect(() => {
    setCurrentIdx((prev) =>
      cramDeck.length === 0 ? 0 : Math.min(prev, cramDeck.length - 1)
    );
  }, [cramDeck.length]);

  const currentQuestion = cramDeck[currentIdx] ?? null;
  const activeSelection = currentQuestion
    ? selectedMap[currentQuestion.id] ?? null
    : null;

  const handleSelectOption = (key: OptionKey) => {
    if (!currentQuestion) return;
    setSelectedMap((prev) => ({ ...prev, [currentQuestion.id]: key }));
    recordQuizAnswer(currentQuestion, key);
  };

  const handleRetryQuestion = () => {
    if (!currentQuestion) return;
    setSelectedMap((prev) => {
      const next = { ...prev };
      delete next[currentQuestion.id];
      return next;
    });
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
        setCurrentIdx((i) => Math.min(cramDeck.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (keyUpper === 'F') {
        e.preventDefault();
        toggleFlagQuestion(currentQuestion.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (cramDeck.length === 0) {
    return (
      <EmptyState
        icon={Flame}
        title="Bộ ôn cấp tốc hiện đang trống"
        description="Chế độ ôn cấp tốc tổng hợp tất cả câu hỏi bạn đã Gắn cờ hoặc từng làm Sai. Hãy luyện tập hoặc gắn cờ các câu trọng tâm trước."
        actionLabel="Bắt đầu ôn tập theo chương"
        onAction={() => onNavigate('#/trac-nghiem?mode=practice')}
      />
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs font-semibold text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
        <span className="flex items-center gap-1.5">
          <Flame className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <span>
            Chế độ ôn cấp tốc: {cramDeck.length} câu (gồm {state.mistakeIds.length} câu hay sai & {state.flaggedIds.length} câu gắn cờ)
          </span>
        </span>
        <span>Mặc định bật Từ khóa / Bẫy đề</span>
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
        />
      )}

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={currentIdx === 0}
          onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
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
            {currentIdx + 1} / {cramDeck.length}
          </span>
        </div>

        <button
          type="button"
          disabled={currentIdx >= cramDeck.length - 1}
          onClick={() => setCurrentIdx((i) => Math.min(cramDeck.length - 1, i + 1))}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span>Câu tiếp</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
