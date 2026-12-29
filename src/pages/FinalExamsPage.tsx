import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileCheck2,
  Flag,
  Layers,
  LayoutGrid,
  Lightbulb,
  List,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Timer,
  XCircle,
} from 'lucide-react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { isTypingInInput, OPTION_KEYS } from '../components/quiz/QuizQuestionCard';
import { useStudyState } from '../hooks/useStudyState';
import type {
  FinalExamAttempt,
  FinalExamPaper,
  FinalExamQuestion,
  OptionKey,
} from '../types/study';
import { finalExamsData } from '../utils/data';
import { highlightMatches } from '../utils/vietnamese';

interface FinalExamsPageProps {
  examId?: string;
  params: Record<string, string>;
  onNavigate: (hash: string) => void;
}

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface QuestionBlockProps {
  question: FinalExamQuestion;
  selectedOption: OptionKey | null;
  showFeedback: boolean;
  showTrapKeywords: boolean;
  isFlagged: boolean;
  onSelectOption: (key: OptionKey) => void;
  onToggleFlag: () => void;
  onRetryQuestion?: () => void;
  onNavigate: (hash: string) => void;
}

function FinalExamQuestionBlock({
  question,
  selectedOption,
  showFeedback,
  showTrapKeywords,
  isFlagged,
  onSelectOption,
  onToggleFlag,
  onRetryQuestion,
  onNavigate,
}: QuestionBlockProps) {
  const keywords = question.keywords ?? [];
  const isWrong = selectedOption !== null && selectedOption !== question.correctAnswer;

  return (
    <article
      id={`fe-q-${question.number}`}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900/70"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            Câu {question.number}
          </span>
          <span className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            Chương {question.chapterNumber}
          </span>
          {question.loCode && (
            <span className="rounded-lg bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
              {question.loCode}
            </span>
          )}
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {question.points.toFixed(2).replace('.', ',')} điểm
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showFeedback && selectedOption !== null && onRetryQuestion && (
            <button
              type="button"
              onClick={onRetryQuestion}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                isWrong
                  ? 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-950'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Chọn lại câu này</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleFlag}
            aria-pressed={isFlagged}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              isFlagged
                ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isFlagged ? 'Đã gắn cờ' : 'Gắn cờ'}</span>
          </button>
        </div>
      </div>

      <h3 className="mt-4 text-base leading-relaxed font-bold text-slate-900 sm:text-lg dark:text-slate-100">
        {showTrapKeywords && keywords.length > 0
          ? highlightMatches(question.question, keywords, 'keyword')
          : question.question}
      </h3>

      {showTrapKeywords && (
        <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs leading-relaxed text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
          {keywords.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold">Từ khóa nhận diện:</span>
              {keywords.map((kw, i) => (
                <span
                  key={i}
                  className="rounded-md bg-white px-2 py-0.5 font-semibold text-indigo-700 ring-1 ring-indigo-200 dark:bg-slate-900 dark:text-indigo-300 dark:ring-indigo-800"
                >
                  {kw}
                </span>
              ))}
            </div>
          )}
          {question.trapHint && (
            <p className={keywords.length > 0 ? 'mt-1.5' : ''}>
              <span className="font-bold">Bẫy đề cần tránh: </span>
              {question.trapHint}
            </p>
          )}
        </div>
      )}

      <div className="mt-4 space-y-2.5">
        {OPTION_KEYS.map((key) => {
          const isSelected = selectedOption === key;
          const isCorrect = question.correctAnswer === key;

          let optStyle =
            'border-slate-200 bg-slate-50/60 hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700';
          let badgeStyle =
            'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200';

          if (showFeedback) {
            if (isCorrect) {
              optStyle =
                'border-emerald-400 bg-emerald-50/80 dark:border-emerald-700 dark:bg-emerald-950/40';
              badgeStyle = 'border-emerald-600 bg-emerald-600 text-white';
            } else if (isSelected) {
              optStyle =
                'border-rose-400 bg-rose-50/80 dark:border-rose-700 dark:bg-rose-950/40';
              badgeStyle = 'border-rose-600 bg-rose-600 text-white';
            }
          } else if (isSelected) {
            optStyle =
              'border-indigo-500 bg-indigo-50/80 ring-1 ring-indigo-500/40 dark:border-indigo-500 dark:bg-indigo-950/50';
            badgeStyle = 'border-indigo-600 bg-indigo-600 text-white';
          }

          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectOption(key)}
              className={`flex w-full cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${optStyle}`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold transition ${badgeStyle}`}
              >
                {key}
              </span>
              <span className="flex-1 pt-0.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {showTrapKeywords && keywords.length > 0
                  ? highlightMatches(question.options[key], keywords, 'keyword')
                  : question.options[key]}
              </span>
              {showFeedback && isCorrect && (
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-label="Đáp án đúng"
                />
              )}
              {showFeedback && isSelected && !isCorrect && (
                <XCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400"
                  aria-label="Bạn chọn chưa đúng"
                />
              )}
            </button>
          );
        })}
      </div>

      {showFeedback && (
        <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-700 uppercase dark:text-slate-200">
                <Lightbulb className="h-4 w-4 text-amber-500" aria-hidden="true" />
                <span>Giải thích chi tiết</span>
              </div>
              <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                Đáp án đúng: {question.correctAnswer}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {question.explanation}
            </p>
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
              Căn cứ đối chiếu: {question.answerSource}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {isWrong && onRetryQuestion && (
              <button
                type="button"
                onClick={onRetryQuestion}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Chọn lại câu này</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                onNavigate(
                  `#/ly-thuyet/${encodeURIComponent(question.chapterId)}?tab=sys${
                    question.relatedSystematizationNodeId
                      ? `&node=${encodeURIComponent(question.relatedSystematizationNodeId)}`
                      : ''
                  }`
                )
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hệ thống hóa Chương {question.chapterNumber}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onNavigate(
                  `#/ly-thuyet/${encodeURIComponent(question.chapterId)}?tab=detail${
                    question.relatedTheorySectionId
                      ? `&section=${encodeURIComponent(question.relatedTheorySectionId)}`
                      : ''
                  }`
                )
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lý thuyết chi tiết</span>
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

function FinalExamRunner({
  exam,
  initialMode,
  initialView,
  initialQuestionNum,
  initialRetryWrong,
  onNavigate,
}: {
  exam: FinalExamPaper;
  initialMode: 'practice' | 'timed';
  initialView: 'single' | 'all';
  initialQuestionNum?: number;
  initialRetryWrong?: boolean;
  onNavigate: (hash: string) => void;
}) {
  const {
    state,
    setFinalExamAnswer,
    clearFinalExamAnswer,
    recordFinalExamMistakes,
    resetFinalExamAnswers,
    saveFinalExamAttempt,
    toggleFlagQuestion,
  } = useStudyState();

  const [mode, setMode] = useState<'practice' | 'timed'>(
    initialRetryWrong ? 'practice' : initialMode
  );
  const [viewMode, setViewMode] = useState<'single' | 'all'>(initialView);
  const [currentIdx, setCurrentIdx] = useState(() => {
    if (
      !initialRetryWrong &&
      initialQuestionNum &&
      initialQuestionNum >= 1 &&
      initialQuestionNum <= exam.questions.length
    ) {
      return initialQuestionNum - 1;
    }
    return 0;
  });
  const [showTrapKeywords, setShowTrapKeywords] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  // Wrong-question retry mode (practice over a subset of wrong IDs)
  const [retryWrongIds, setRetryWrongIds] = useState<string[] | null>(null);

  // Timed exam state
  const [timedAnswers, setTimedAnswers] = useState<Record<string, OptionKey>>({});
  const [secondsLeft, setSecondsLeft] = useState(exam.durationMinutes * 60);
  const [timedSubmitted, setTimedSubmitted] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [lastAttempt, setLastAttempt] = useState<FinalExamAttempt | null>(null);
  const [timedReviewFilter, setTimedReviewFilter] = useState<'all' | 'wrong' | 'flagged'>('all');
  const [retryingTimedIds, setRetryingTimedIds] = useState<string[]>([]);
  const [retryingTimedAnswers, setRetryingTimedAnswers] = useState<Record<string, OptionKey>>({});

  const examIds = useMemo(() => exam.questions.map((q) => q.id), [exam.questions]);
  const examIdsRef = useRef(examIds);
  examIdsRef.current = examIds;

  const initializedRef = useRef(false);
  const prevInitialModeRef = useRef(initialMode);
  const completionRecordedRef = useRef(false);
  const sessionStartRef = useRef(Date.now());
  const shouldAutoResetOnUnmountRef = useRef(false);
  const retryIdsToResetOnUnmountRef = useRef<string[] | null>(null);

  const savedAnswers = state.finalExamAnswers ?? {};
  const savedMistakeIds = state.finalExamMistakeIds ?? [];

  const resetTimedSession = useCallback(() => {
    setTimedAnswers({});
    setSecondsLeft(exam.durationMinutes * 60);
    setTimedSubmitted(false);
    setLastAttempt(null);
    setCurrentIdx(0);
    setRetryWrongIds(null);
    setTimedReviewFilter('all');
    setRetryingTimedIds([]);
    setRetryingTimedAnswers({});
  }, [exam.durationMinutes]);

  const startRetryWrong = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const ordered = exam.questions.map((q) => q.id).filter((id) => ids.includes(id));
      if (ordered.length === 0) return;
      resetFinalExamAnswers(ordered);
      setMode('practice');
      setTimedSubmitted(false);
      setTimedAnswers({});
      setTimedReviewFilter('all');
      setRetryingTimedIds([]);
      setRetryingTimedAnswers({});
      setRetryWrongIds(ordered);
      setCurrentIdx(0);
    },
    [exam.questions, resetFinalExamAnswers]
  );

  // Initial mount logic: auto-reset previously completed practice paper OR enter retryWrong mode
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    const existingAnswers = state.finalExamAnswers ?? {};
    const existingMistakes = state.finalExamMistakeIds ?? [];

    if (initialRetryWrong) {
      const mistakeSet = new Set(existingMistakes);
      const ids = exam.questions
        .filter(
          (q) =>
            mistakeSet.has(q.id) ||
            (existingAnswers[q.id] !== undefined &&
              existingAnswers[q.id] !== q.correctAnswer)
        )
        .map((q) => q.id);
      if (ids.length > 0) {
        startRetryWrong(ids);
      }
      return;
    }

    if (initialMode === 'practice' && !initialQuestionNum) {
      const answeredAll = exam.questions.every((q) => Boolean(existingAnswers[q.id]));
      if (answeredAll) {
        const wrongIds = exam.questions
          .filter((q) => existingAnswers[q.id] !== q.correctAnswer)
          .map((q) => q.id);
        if (wrongIds.length > 0) {
          recordFinalExamMistakes(wrongIds, []);
        }
        completionRecordedRef.current = true;
        resetFinalExamAnswers(exam.questions.map((q) => q.id));
        sessionStartRef.current = Date.now();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-reset completed practice paper (or fully finished retry session on blank exam) on unmount
  useEffect(() => {
    return () => {
      if (shouldAutoResetOnUnmountRef.current) {
        resetFinalExamAnswers(examIdsRef.current);
      } else if (retryIdsToResetOnUnmountRef.current) {
        resetFinalExamAnswers(retryIdsToResetOnUnmountRef.current);
      }
    };
  }, [resetFinalExamAnswers]);

  useEffect(() => {
    if (prevInitialModeRef.current !== initialMode) {
      prevInitialModeRef.current = initialMode;
      if (initialMode === 'timed') {
        resetTimedSession();
      } else if (!initialRetryWrong) {
        setRetryWrongIds(null);
      }
      setMode(initialMode);
    }
  }, [initialMode, initialRetryWrong, resetTimedSession]);

  useEffect(() => {
    if (
      !retryWrongIds &&
      initialQuestionNum &&
      initialQuestionNum >= 1 &&
      initialQuestionNum <= exam.questions.length
    ) {
      setCurrentIdx(initialQuestionNum - 1);
    }
  }, [initialQuestionNum, exam.questions.length, retryWrongIds]);

  const activeAnswers = mode === 'timed' ? timedAnswers : savedAnswers;

  const timedWrongIds = useMemo(() => {
    if (!timedSubmitted) return [];
    return exam.questions
      .filter((q) => timedAnswers[q.id] !== q.correctAnswer)
      .map((q) => q.id);
  }, [exam.questions, timedAnswers, timedSubmitted]);

  const timedFlaggedCount = useMemo(() => {
    if (!timedSubmitted) return 0;
    return exam.questions.filter((q) => state.flaggedIds.includes(q.id)).length;
  }, [exam.questions, state.flaggedIds, timedSubmitted]);

  const displayedQuestions = useMemo(() => {
    if (retryWrongIds !== null) {
      const idSet = new Set(retryWrongIds);
      return exam.questions.filter((q) => idSet.has(q.id));
    }
    if (mode === 'timed' && timedSubmitted) {
      if (timedReviewFilter === 'wrong') {
        return exam.questions.filter((q) => timedAnswers[q.id] !== q.correctAnswer);
      }
      if (timedReviewFilter === 'flagged') {
        return exam.questions.filter((q) => state.flaggedIds.includes(q.id));
      }
    }
    return exam.questions;
  }, [
    exam.questions,
    mode,
    retryWrongIds,
    state.flaggedIds,
    timedAnswers,
    timedReviewFilter,
    timedSubmitted,
  ]);

  useEffect(() => {
    setCurrentIdx((prev) =>
      displayedQuestions.length === 0
        ? 0
        : Math.min(prev, displayedQuestions.length - 1)
    );
  }, [displayedQuestions.length]);

  const submitTimedExam = useCallback(() => {
    setConfirmSubmitOpen(false);
    if (timedSubmitted) return;
    let correct = 0;
    const wrongIds: string[] = [];
    const correctIds: string[] = [];
    for (const q of exam.questions) {
      if (timedAnswers[q.id] === q.correctAnswer) {
        correct += 1;
        correctIds.push(q.id);
      } else {
        wrongIds.push(q.id);
      }
    }
    recordFinalExamMistakes(wrongIds, correctIds);
    const totalSec = exam.durationMinutes * 60;
    const usedSec = Math.max(0, totalSec - secondsLeft);
    const score10 =
      exam.questionCount > 0
        ? Number(((correct / exam.questionCount) * 10).toFixed(2))
        : 0;
    const attempt: FinalExamAttempt = {
      id: `fe-${Date.now()}`,
      examId: exam.id,
      examCode: exam.code,
      examTitle: exam.title,
      createdAt: new Date().toISOString(),
      totalQuestions: exam.questions.length,
      correctCount: correct,
      score10,
      durationSeconds: totalSec,
      timeUsedSeconds: usedSec,
    };
    saveFinalExamAttempt(attempt);
    setLastAttempt(attempt);
    setTimedSubmitted(true);
    setTimedReviewFilter('all');
    setRetryingTimedIds([]);
    setRetryingTimedAnswers({});
  }, [
    exam,
    recordFinalExamMistakes,
    saveFinalExamAttempt,
    secondsLeft,
    timedAnswers,
    timedSubmitted,
  ]);

  useEffect(() => {
    if (mode !== 'timed' || timedSubmitted) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mode, timedSubmitted]);

  useEffect(() => {
    if (mode === 'timed' && !timedSubmitted && secondsLeft === 0) {
      submitTimedExam();
    }
  }, [mode, timedSubmitted, secondsLeft, submitTimedExam]);

  const handleSelectOption = useCallback(
    (questionId: string, key: OptionKey) => {
      const q = exam.questions.find((item) => item.id === questionId);
      if (mode === 'timed') {
        if (!timedSubmitted) {
          setTimedAnswers((prev) => ({ ...prev, [questionId]: key }));
        } else if (retryingTimedIds.includes(questionId)) {
          setRetryingTimedAnswers((prev) => ({ ...prev, [questionId]: key }));
          if (q) {
            if (key === q.correctAnswer) {
              recordFinalExamMistakes([], [questionId]);
            } else {
              recordFinalExamMistakes([questionId], []);
            }
          }
        }
      } else {
        setFinalExamAnswer(questionId, key, q?.correctAnswer);
      }
    },
    [
      exam.questions,
      mode,
      recordFinalExamMistakes,
      retryingTimedIds,
      setFinalExamAnswer,
      timedSubmitted,
    ]
  );

  const handleRetrySingleQuestion = useCallback(
    (questionId: string) => {
      if (mode === 'timed' && timedSubmitted) {
        setRetryingTimedIds((prev) =>
          prev.includes(questionId) ? prev : [...prev, questionId]
        );
        setRetryingTimedAnswers((prev) => {
          const next = { ...prev };
          delete next[questionId];
          return next;
        });
      } else if (mode === 'practice') {
        clearFinalExamAnswer(questionId);
      }
    },
    [clearFinalExamAnswer, mode, timedSubmitted]
  );

  // Keyboard shortcuts for single-question view
  useEffect(() => {
    if (viewMode !== 'single') return;
    const currentQ = displayedQuestions[currentIdx];
    if (!currentQ) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingInInput(e.target)) return;
      const key = e.key.toUpperCase();
      if (key === '1' || key === 'A') {
        e.preventDefault();
        handleSelectOption(currentQ.id, 'A');
      } else if (key === '2' || key === 'B') {
        e.preventDefault();
        handleSelectOption(currentQ.id, 'B');
      } else if (key === '3' || key === 'C') {
        e.preventDefault();
        handleSelectOption(currentQ.id, 'C');
      } else if (key === '4' || key === 'D') {
        e.preventDefault();
        handleSelectOption(currentQ.id, 'D');
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        setCurrentIdx((i) => Math.min(displayedQuestions.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (key === 'F') {
        e.preventDefault();
        toggleFlagQuestion(currentQ.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentIdx, displayedQuestions, handleSelectOption, toggleFlagQuestion, viewMode]);

  const stats = useMemo(() => {
    let answered = 0;
    let correct = 0;
    const wrongIds: string[] = [];
    const correctIds: string[] = [];
    for (const q of exam.questions) {
      const sel = activeAnswers[q.id];
      if (sel) {
        answered += 1;
        if (sel === q.correctAnswer) {
          correct += 1;
          correctIds.push(q.id);
        } else {
          wrongIds.push(q.id);
        }
      }
    }
    return {
      answered,
      correct,
      wrongIds,
      correctIds,
      score10:
        exam.questionCount > 0
          ? Number(((correct / exam.questionCount) * 10).toFixed(2))
          : 0,
    };
  }, [activeAnswers, exam.questions]);

  const retryStats = useMemo(() => {
    if (!retryWrongIds) {
      return { answered: 0, correct: 0, stillWrongIds: [] as string[] };
    }
    let answered = 0;
    let correct = 0;
    const stillWrongIds: string[] = [];
    const idSet = new Set(retryWrongIds);
    for (const q of exam.questions) {
      if (!idSet.has(q.id)) continue;
      const sel = savedAnswers[q.id];
      if (sel) {
        answered += 1;
        if (sel === q.correctAnswer) {
          correct += 1;
        } else {
          stillWrongIds.push(q.id);
        }
      }
    }
    return { answered, correct, stillWrongIds };
  }, [exam.questions, retryWrongIds, savedAnswers]);

  // All wrong IDs associated with this exam (currently wrong or stored in finalExamMistakeIds)
  const examWrongIds = useMemo(() => {
    const mistakeSet = new Set(savedMistakeIds);
    return exam.questions
      .filter((q) => {
        if (mistakeSet.has(q.id)) return true;
        if (mode === 'practice') {
          const sel = savedAnswers[q.id];
          return Boolean(sel && sel !== q.correctAnswer);
        }
        return timedSubmitted && timedAnswers[q.id] !== q.correctAnswer;
      })
      .map((q) => q.id);
  }, [exam.questions, mode, savedAnswers, savedMistakeIds, timedAnswers, timedSubmitted]);

  // Record completion attempt & enable auto-reset on unmount when full practice paper is finished
  const isPracticeComplete =
    mode === 'practice' && !retryWrongIds && stats.answered === exam.questionCount;

  useEffect(() => {
    shouldAutoResetOnUnmountRef.current = isPracticeComplete;
    if (isPracticeComplete && !completionRecordedRef.current) {
      completionRecordedRef.current = true;
      recordFinalExamMistakes(stats.wrongIds, stats.correctIds);
      const elapsedSec = Math.max(
        1,
        Math.round((Date.now() - sessionStartRef.current) / 1000)
      );
      saveFinalExamAttempt({
        id: `fe-prac-${Date.now()}`,
        examId: exam.id,
        examCode: exam.code,
        examTitle: `${exam.title} (Luyện tập)`,
        createdAt: new Date().toISOString(),
        totalQuestions: exam.questions.length,
        correctCount: stats.correct,
        score10: stats.score10,
        durationSeconds: exam.durationMinutes * 60,
        timeUsedSeconds: elapsedSec,
      });
    } else if (!isPracticeComplete) {
      completionRecordedRef.current = false;
    }
  }, [
    exam.code,
    exam.durationMinutes,
    exam.id,
    exam.questionCount,
    exam.questions.length,
    exam.title,
    isPracticeComplete,
    recordFinalExamMistakes,
    saveFinalExamAttempt,
    stats.correct,
    stats.correctIds,
    stats.score10,
    stats.wrongIds,
  ]);

  // Keep retryIdsToResetOnUnmountRef synced so completed retry answers don't linger when rest is blank
  useEffect(() => {
    if (retryWrongIds && retryStats.answered === retryWrongIds.length) {
      const retrySet = new Set(retryWrongIds);
      const hasOtherAnswers = exam.questions.some(
        (q) => !retrySet.has(q.id) && Boolean(savedAnswers[q.id])
      );
      retryIdsToResetOnUnmountRef.current = hasOtherAnswers ? null : retryWrongIds;
    } else {
      retryIdsToResetOnUnmountRef.current = null;
    }
  }, [exam.questions, retryStats.answered, retryWrongIds, savedAnswers]);

  const chapterBreakdown = useMemo(() => {
    const map = new Map<number, { chapterNumber: number; correct: number; total: number }>();
    for (const q of exam.questions) {
      const entry = map.get(q.chapterNumber) ?? {
        chapterNumber: q.chapterNumber,
        correct: 0,
        total: 0,
      };
      entry.total += 1;
      if (timedAnswers[q.id] === q.correctAnswer) entry.correct += 1;
      map.set(q.chapterNumber, entry);
    }
    return Array.from(map.values()).sort((a, b) => a.chapterNumber - b.chapterNumber);
  }, [exam.questions, timedAnswers]);

  const switchMode = (nextMode: 'practice' | 'timed') => {
    if (nextMode === 'timed') {
      resetTimedSession();
    } else {
      setRetryWrongIds(null);
      setCurrentIdx(0);
    }
    prevInitialModeRef.current = nextMode;
    setMode(nextMode);
    onNavigate(`#/de-thi-ck/${encodeURIComponent(exam.id)}?mode=${nextMode}`);
  };

  const handleRestartFullPractice = () => {
    resetFinalExamAnswers(examIds);
    setRetryWrongIds(null);
    setCurrentIdx(0);
    sessionStartRef.current = Date.now();
    completionRecordedRef.current = false;
    shouldAutoResetOnUnmountRef.current = false;
  };

  const jumpToQuestion = (idx: number, qNumber: number) => {
    setCurrentIdx(idx);
    if (viewMode === 'all') {
      const el = document.getElementById(`fe-q-${qNumber}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const currentQuestion = displayedQuestions[currentIdx] ?? null;

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      {/* Header & Controls */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onNavigate('#/de-thi-ck')}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Quay lại danh sách {finalExamsData.exams.length} đề thi CK</span>
            </button>
            <h1 className="mt-2 font-serif text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100">
              {exam.title}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
              <span>{exam.school}</span>
              <span>•</span>
              <span>{exam.semester}</span>
              <span>•</span>
              <span>Ngày thi: {exam.examDate}</span>
              <span>•</span>
              <span>{exam.questionCount} câu / {exam.durationMinutes} phút</span>
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {exam.answerSourceNote}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => switchMode('practice')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                mode === 'practice'
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Làm & xem giải thích</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode('timed')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                mode === 'timed'
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Timer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thi thử {exam.durationMinutes} phút</span>
            </button>
          </div>
        </div>

        {/* Status Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold">
            {mode === 'timed' && !timedSubmitted ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-bold ${
                  secondsLeft <= 300
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                    : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                }`}
              >
                <Clock className="h-4 w-4" aria-hidden="true" />
                <span>{formatClock(secondsLeft)}</span>
              </span>
            ) : (
              <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                Đúng: {stats.correct}/{exam.questionCount} ({stats.score10.toFixed(2)}/10đ)
              </span>
            )}
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              Đã chọn: {stats.answered}/{exam.questionCount} câu
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTrapKeywords((p) => !p)}
              aria-pressed={showTrapKeywords}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                showTrapKeywords
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Từ khóa / Bẫy đề</span>
            </button>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('single')}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  viewMode === 'single'
                    ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-900 dark:text-indigo-300'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Từng câu</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('all')}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  viewMode === 'all'
                    ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-900 dark:text-indigo-300'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {retryWrongIds
                    ? `Tất cả ${retryWrongIds.length} câu`
                    : `Tất cả ${exam.questionCount} câu`}
                </span>
              </button>
            </div>

            {mode === 'practice' && !retryWrongIds && examWrongIds.length > 0 && (
              <button
                type="button"
                onClick={() => startRetryWrong(examWrongIds)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Làm lại câu sai ({examWrongIds.length})</span>
              </button>
            )}

            {mode === 'practice' && stats.answered > 0 && !isPracticeComplete && (
              <button
                type="button"
                onClick={() => setResetOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Làm lại đề</span>
              </button>
            )}

            {mode === 'timed' && !timedSubmitted && (
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nộp bài</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Practice Completion Banner */}
      {isPracticeComplete && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-xs dark:border-emerald-900 dark:bg-emerald-950/30">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white">
                <Award className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-100">
                  Hoàn thành đề luyện tập: {stats.correct}/{exam.questionCount} câu đúng ({stats.score10.toFixed(2)} / 10 điểm)
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {stats.wrongIds.length > 0
                    ? `Có ${stats.wrongIds.length} câu làm sai đã được lưu lại. `
                    : 'Xuất sắc! Bạn đã trả lời đúng toàn bộ câu hỏi trong đề này. '}
                  Khi bạn rời khỏi trang này hoặc mở lại đề, các đáp án sẽ tự động được đặt lại như ban đầu.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {stats.wrongIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => startRetryWrong(stats.wrongIds)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Làm lại {stats.wrongIds.length} câu đã làm sai</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleRestartFullPractice}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Làm lại đề từ đầu</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('#/de-thi-ck')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <span>Quay lại danh sách đề</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Retry Wrong Questions Banner */}
      {retryWrongIds !== null && (
        <section
          className={`rounded-2xl border p-4 shadow-xs ${
            retryStats.answered === retryWrongIds.length &&
            retryStats.stillWrongIds.length === 0
              ? 'border-emerald-300 bg-emerald-50/80 dark:border-emerald-800 dark:bg-emerald-950/35'
              : 'border-rose-200 bg-rose-50/70 dark:border-rose-900 dark:bg-rose-950/30'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {retryStats.answered === retryWrongIds.length &&
                retryStats.stillWrongIds.length === 0
                  ? 'Tuyệt vời! Bạn đã làm đúng toàn bộ các câu từng sai trong đề này!'
                  : `Đang ôn lại ${retryWrongIds.length} câu đã làm sai`}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                Tiến độ: {retryStats.answered}/{retryWrongIds.length} câu • Đúng:{' '}
                {retryStats.correct} • Vẫn sai: {retryStats.stillWrongIds.length}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {retryStats.answered === retryWrongIds.length &&
                retryStats.stillWrongIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => startRetryWrong(retryStats.stillWrongIds)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Tiếp tục làm lại {retryStats.stillWrongIds.length} câu vẫn sai
                    </span>
                  </button>
                )}
              {retryStats.answered === retryWrongIds.length &&
                retryStats.stillWrongIds.length === 0 && (
                  <button
                    type="button"
                    onClick={handleRestartFullPractice}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Làm lại cả đề từ đầu</span>
                  </button>
                )}
              <button
                type="button"
                onClick={() => {
                  setRetryWrongIds(null);
                  setCurrentIdx(0);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <span>Quay lại toàn bộ {exam.questionCount} câu</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Timed Exam Result Summary */}
      {mode === 'timed' && timedSubmitted && lastAttempt && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 shadow-xs dark:border-emerald-900 dark:bg-emerald-950/30">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white">
                <Award className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-100">
                  Kết quả bài thi cuối kỳ: {lastAttempt.score10.toFixed(2)} / 10 điểm
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Đúng {lastAttempt.correctCount}/{lastAttempt.totalQuestions} câu • Thời gian làm bài:{' '}
                  {Math.floor(lastAttempt.timeUsedSeconds / 60)} phút {lastAttempt.timeUsedSeconds % 60} giây
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {timedWrongIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => startRetryWrong(timedWrongIds)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Làm lại {timedWrongIds.length} câu đã làm sai</span>
                </button>
              )}
              <button
                type="button"
                onClick={resetTimedSession}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thi lại đề này</span>
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {chapterBreakdown.map((item) => {
              const pct = item.total > 0 ? Math.round((item.correct / item.total) * 100) : 0;
              return (
                <div
                  key={item.chapterNumber}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between font-bold text-slate-800 dark:text-slate-200">
                    <span>Chương {item.chapterNumber}</span>
                    <span>
                      {item.correct}/{item.total} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-emerald-200/70 pt-3 dark:border-emerald-900">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Lọc câu xem lại:
            </span>
            {(
              [
                ['all', `Tất cả (${exam.questionCount})`],
                ['wrong', `Câu làm sai (${timedWrongIds.length})`],
                ['flagged', `Đã gắn cờ (${timedFlaggedCount})`],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setTimedReviewFilter(val);
                  setCurrentIdx(0);
                }}
                className={`cursor-pointer rounded-xl border px-3 py-1 text-xs font-semibold transition ${
                  timedReviewFilter === val
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Main layout: Question(s) + Navigator Grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="min-w-0 space-y-4 lg:col-span-8">
          {displayedQuestions.length === 0 ? (
            <EmptyState
              title="Không có câu hỏi nào trong bộ lọc này"
              description="Thử chuyển lại bộ lọc 'Tất cả' để xem toàn bộ đề thi."
              actionLabel="Xem tất cả câu hỏi"
              onAction={() => {
                setTimedReviewFilter('all');
                setCurrentIdx(0);
              }}
            />
          ) : viewMode === 'single' && currentQuestion ? (
            (() => {
              const isRetryingThis =
                mode === 'timed' && timedSubmitted && retryingTimedIds.includes(currentQuestion.id);
              const qSelected = isRetryingThis
                ? retryingTimedAnswers[currentQuestion.id] ?? null
                : activeAnswers[currentQuestion.id] ?? null;
              const qShowFeedback =
                mode === 'practice'
                  ? Boolean(qSelected)
                  : timedSubmitted
                    ? isRetryingThis
                      ? qSelected !== null
                      : true
                    : false;
              const canRetry = mode === 'practice' || (mode === 'timed' && timedSubmitted);

              return (
                <>
                  <FinalExamQuestionBlock
                    question={currentQuestion}
                    selectedOption={qSelected}
                    showFeedback={qShowFeedback}
                    showTrapKeywords={showTrapKeywords}
                    isFlagged={state.flaggedIds.includes(currentQuestion.id)}
                    onSelectOption={(key) => handleSelectOption(currentQuestion.id, key)}
                    onToggleFlag={() => toggleFlagQuestion(currentQuestion.id)}
                    onRetryQuestion={
                      canRetry
                        ? () => handleRetrySingleQuestion(currentQuestion.id)
                        : undefined
                    }
                    onNavigate={onNavigate}
                  />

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

                    <span className="text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
                      {currentIdx + 1} / {displayedQuestions.length}
                      {retryWrongIds ? ` (Câu #${currentQuestion.number})` : ''}
                    </span>

                    <button
                      type="button"
                      disabled={currentIdx >= displayedQuestions.length - 1}
                      onClick={() =>
                        setCurrentIdx((i) => Math.min(displayedQuestions.length - 1, i + 1))
                      }
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <span>Câu tiếp</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                    Phím tắt: <kbd className="rounded border border-slate-300 px-1 py-0.5 dark:border-slate-600">1-4</kbd> /{' '}
                    <kbd className="rounded border border-slate-300 px-1 py-0.5 dark:border-slate-600">A-D</kbd> chọn đáp án •{' '}
                    <kbd className="rounded border border-slate-300 px-1 py-0.5 dark:border-slate-600">←</kbd>{' '}
                    <kbd className="rounded border border-slate-300 px-1 py-0.5 dark:border-slate-600">→</kbd> chuyển câu •{' '}
                    <kbd className="rounded border border-slate-300 px-1 py-0.5 dark:border-slate-600">F</kbd> gắn cờ
                  </p>
                </>
              );
            })()
          ) : (
            <div className="space-y-4">
              {displayedQuestions.map((q) => {
                const isRetryingThis =
                  mode === 'timed' && timedSubmitted && retryingTimedIds.includes(q.id);
                const qSelected = isRetryingThis
                  ? retryingTimedAnswers[q.id] ?? null
                  : activeAnswers[q.id] ?? null;
                const qShowFeedback =
                  mode === 'practice'
                    ? Boolean(qSelected)
                    : timedSubmitted
                      ? isRetryingThis
                        ? qSelected !== null
                        : true
                      : false;
                const canRetry = mode === 'practice' || (mode === 'timed' && timedSubmitted);

                return (
                  <FinalExamQuestionBlock
                    key={q.id}
                    question={q}
                    selectedOption={qSelected}
                    showFeedback={qShowFeedback}
                    showTrapKeywords={showTrapKeywords}
                    isFlagged={state.flaggedIds.includes(q.id)}
                    onSelectOption={(key) => handleSelectOption(q.id, key)}
                    onToggleFlag={() => toggleFlagQuestion(q.id)}
                    onRetryQuestion={
                      canRetry ? () => handleRetrySingleQuestion(q.id) : undefined
                    }
                    onNavigate={onNavigate}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Question Navigator Grid */}
        <aside className="min-w-0 lg:col-span-4">
          <div className="sticky top-22 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
            <h2 className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              {retryWrongIds
                ? `Câu sai cần ôn (${displayedQuestions.length})`
                : `Bảng điều hướng (${displayedQuestions.length} câu)`}
            </h2>
            <div className="mt-3 grid grid-cols-8 gap-1.5 sm:grid-cols-10 lg:grid-cols-5">
              {displayedQuestions.map((q, idx) => {
                const isRetryingThis =
                  mode === 'timed' && timedSubmitted && retryingTimedIds.includes(q.id);
                const sel = isRetryingThis
                  ? retryingTimedAnswers[q.id]
                  : activeAnswers[q.id];
                const flagged = state.flaggedIds.includes(q.id);
                const reveal = mode === 'practice' ? Boolean(sel) : timedSubmitted && (!isRetryingThis || Boolean(sel));
                const isCurrent = viewMode === 'single' && idx === currentIdx;

                let cellStyle =
                  'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';
                if (reveal && sel) {
                  cellStyle =
                    sel === q.correctAnswer
                      ? 'border-emerald-500 bg-emerald-100 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                      : 'border-rose-500 bg-rose-100 text-rose-800 dark:border-rose-700 dark:bg-rose-950/70 dark:text-rose-300';
                } else if (reveal && !sel && mode === 'timed' && timedSubmitted && !isRetryingThis) {
                  cellStyle =
                    'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300';
                } else if (sel) {
                  cellStyle =
                    'border-indigo-500 bg-indigo-100 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-200';
                }
                if (isCurrent) {
                  cellStyle += ' ring-2 ring-indigo-600 ring-offset-1 dark:ring-offset-slate-900';
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => jumpToQuestion(idx, q.number)}
                    aria-label={`Đi tới câu ${q.number}`}
                    className={`relative flex h-9 cursor-pointer items-center justify-center rounded-lg border text-xs font-bold transition ${cellStyle}`}
                  >
                    {q.number}
                    {flagged && (
                      <span
                        className="absolute top-0.5 right-0.5 h-2 w-2 rounded-full bg-amber-500"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                Đúng
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
                Sai
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-indigo-500" />
                Đã chọn
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                Gắn cờ
              </span>
            </div>
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={resetOpen}
        variant="danger"
        title="Làm lại đề thi này?"
        description="Toàn bộ các đáp án bạn đã chọn trong chế độ Luyện tập của đề này sẽ được xóa để bạn làm lại từ đầu."
        confirmLabel="Xóa đáp án & làm lại"
        cancelLabel="Hủy"
        onConfirm={() => {
          handleRestartFullPractice();
          setResetOpen(false);
        }}
        onCancel={() => setResetOpen(false)}
      />

      <ConfirmDialog
        open={confirmSubmitOpen}
        title="Xác nhận nộp bài thi thử?"
        description={`Bạn đã trả lời ${stats.answered}/${exam.questionCount} câu (${exam.questionCount - stats.answered} câu chưa chọn). Sau khi nộp bài, hệ thống sẽ chấm điểm thang 10 và hiển thị giải thích chi tiết từng câu.`}
        confirmLabel="Nộp bài"
        cancelLabel="Làm tiếp"
        onConfirm={submitTimedExam}
        onCancel={() => setConfirmSubmitOpen(false)}
      />
    </div>
  );
}

export function FinalExamsPage({ examId, params, onNavigate }: FinalExamsPageProps) {
  const { state, resetFinalExamAnswers, recordFinalExamMistakes } = useStudyState();
  const exams = finalExamsData.exams;

  if (exams.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <EmptyState
          icon={FileCheck2}
          title="Chưa có dữ liệu đề thi cuối kỳ"
          description="Hệ thống đang chờ dữ liệu từ src/data/finalExams.json."
          actionLabel="Quay về Tổng quan"
          onAction={() => onNavigate('#/')}
        />
      </div>
    );
  }

  if (examId) {
    const selectedExam = exams.find((e) => e.id === examId);
    if (selectedExam) {
      const initialMode = params.mode === 'timed' ? 'timed' : 'practice';
      const initialView = params.view === 'all' ? 'all' : 'single';
      const parsedQ = params.q ? Number.parseInt(params.q, 10) : undefined;
      return (
        <FinalExamRunner
          key={`${selectedExam.id}-${params.retryWrong === '1' ? 'retry' : 'std'}`}
          exam={selectedExam}
          initialMode={initialMode}
          initialView={initialView}
          initialQuestionNum={Number.isFinite(parsedQ) ? parsedQ : undefined}
          initialRetryWrong={params.retryWrong === '1'}
          onNavigate={onNavigate}
        />
      );
    }
  }

  const savedAnswers = state.finalExamAnswers ?? {};
  const mistakeIdSet = new Set(state.finalExamMistakeIds ?? []);
  const history = state.finalExamHistory ?? [];
  const totalQuestions = exams.reduce((acc, e) => acc + e.questionCount, 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-indigo-600 uppercase dark:text-indigo-400">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
              <span>Bộ đề thi thật sưu tầm · SP1035</span>
            </div>
            <h1 className="mt-1 font-serif text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100">
              Đề thi cuối kỳ (CK) Chủ nghĩa xã hội khoa học
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Tổng hợp {exams.length} đề thi cuối kỳ &amp; đề thi thử ({totalQuestions} câu hỏi nguyên văn tiếng Việt). Khi chọn đáp án ở mỗi câu, hệ thống sẽ chấm ngay và hiển thị <strong>lời giải thích chi tiết</strong> kèm liên kết ngược về phần Lý thuyết và Hệ thống hóa.
            </p>
          </div>
          <span className="rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            {exams.length} đề · {totalQuestions} câu hỏi
          </span>
        </div>
      </section>

      {/* Exam Cards */}
      <div className="grid gap-5 md:grid-cols-2">
        {exams.map((exam) => {
          const answered = exam.questions.filter((q) => Boolean(savedAnswers[q.id])).length;
          const correct = exam.questions.filter(
            (q) => savedAnswers[q.id] === q.correctAnswer
          ).length;
          const isCompleted = answered === exam.questionCount;
          const examMistakeIds = exam.questions
            .filter(
              (q) =>
                mistakeIdSet.has(q.id) ||
                (savedAnswers[q.id] !== undefined &&
                  savedAnswers[q.id] !== q.correctAnswer)
            )
            .map((q) => q.id);
          const progressPct =
            exam.questionCount > 0 ? Math.round((answered / exam.questionCount) * 100) : 0;

          const examAttempts = history.filter((h) => h.examId === exam.id);
          const bestScore =
            examAttempts.length > 0
              ? Math.max(...examAttempts.map((h) => h.score10))
              : null;

          return (
            <article
              key={exam.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-indigo-700"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    Mã đề {exam.code}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {examMistakeIds.length > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        {examMistakeIds.length} câu cần ôn lại
                      </span>
                    )}
                    {exam.hasOfficialKey ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Có bảng đáp án gốc
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        Đối soát giáo trình & NHĐ
                      </span>
                    )}
                  </div>
                </div>

                <h2 className="mt-3 font-serif text-lg font-bold text-slate-900 dark:text-slate-100">
                  {exam.title}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    {exam.semester} · {exam.examDate}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {exam.questionCount} câu / {exam.durationMinutes} phút
                  </span>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {exam.answerSourceNote}
                </p>

                {/* Progress */}
                <div className="mt-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-700 dark:text-slate-300">
                      Tiến độ luyện tập: {answered}/{exam.questionCount} câu
                      {answered > 0 ? ` · Đúng ${correct}` : ''}
                    </span>
                    {bestScore !== null && (
                      <span className="text-emerald-700 dark:text-emerald-400">
                        Cao nhất: {bestScore.toFixed(2)}/10đ
                      </span>
                    )}
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    if (isCompleted) {
                      const wrongIds = exam.questions
                        .filter((q) => savedAnswers[q.id] !== q.correctAnswer)
                        .map((q) => q.id);
                      if (wrongIds.length > 0) {
                        recordFinalExamMistakes(wrongIds, []);
                      }
                      resetFinalExamAnswers(exam.questions.map((q) => q.id));
                    }
                    onNavigate(`#/de-thi-ck/${encodeURIComponent(exam.id)}?mode=practice`);
                  }}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isCompleted
                      ? `Làm lại từ đầu (${exam.questionCount} câu)`
                      : answered > 0
                        ? 'Tiếp tục làm bài'
                        : 'Làm & xem giải thích ngay'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(`#/de-thi-ck/${encodeURIComponent(exam.id)}?mode=timed`)
                  }
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Thi thử {exam.durationMinutes} phút</span>
                </button>
                {examMistakeIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(
                        `#/de-thi-ck/${encodeURIComponent(exam.id)}?mode=practice&retryWrong=1`
                      )
                    }
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Làm lại {examMistakeIds.length} câu sai</span>
                  </button>
                )}
                {answered > 0 && (
                  <button
                    type="button"
                    onClick={() => resetFinalExamAnswers(exam.questions.map((q) => q.id))}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    title="Xóa đáp án đã lưu của đề này"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* History */}
      {history.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
          <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-100">
            Lịch sử thi thử đề cuối kỳ
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2 pr-3 font-semibold">Đề thi</th>
                  <th className="py-2 pr-3 font-semibold">Ngày làm</th>
                  <th className="py-2 pr-3 font-semibold">Số câu đúng</th>
                  <th className="py-2 pr-3 font-semibold">Điểm (thang 10)</th>
                  <th className="py-2 font-semibold">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {history.slice(0, 10).map((att) => (
                  <tr key={att.id}>
                    <td className="py-2.5 pr-3 font-semibold text-slate-800 dark:text-slate-200">
                      Mã đề {att.examCode}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">
                      {new Date(att.createdAt).toLocaleString('vi-VN')}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700 dark:text-slate-300">
                      {att.correctCount}/{att.totalQuestions}
                    </td>
                    <td className="py-2.5 pr-3 font-bold text-emerald-700 dark:text-emerald-400">
                      {att.score10.toFixed(2)}đ
                    </td>
                    <td className="py-2.5 text-slate-600 dark:text-slate-400">
                      {Math.floor(att.timeUsedSeconds / 60)}p {att.timeUsedSeconds % 60}s
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
