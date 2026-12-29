import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Flag,
  Play,
  RotateCcw,
  Send,
  Shuffle,
  XCircle,
} from 'lucide-react';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { useStudyState } from '../../hooks/useStudyState';
import type {
  ExamAttempt,
  ExamChapterBreakdown,
  OptionKey,
  QuizQuestion,
} from '../../types/study';
import { quizData } from '../../utils/data';
import { isTypingInInput, OPTION_KEYS, QuizQuestionCard } from './QuizQuestionCard';

interface ExamModeProps {
  onNavigate: (hash: string) => void;
}

interface PreparedExamItem {
  question: QuizQuestion;
  displayOptions: Record<OptionKey, string>;
  optionOriginMap: Record<OptionKey, OptionKey>;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ExamMode({ onNavigate }: ExamModeProps) {
  const { state, saveExamAttempt, recordQuizAnswer, toggleFlagQuestion } =
    useStudyState();

  const [phase, setPhase] = useState<'setup' | 'active' | 'result'>('setup');

  // Setup configuration
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>(() =>
    quizData.chapters.map((c) => c.chapterId)
  );
  const [questionLimit, setQuestionLimit] = useState<number | 'all'>(30);
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [shuffleQuestions, setShuffleQuestions] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(true);

  // Active exam state
  const [examItems, setExamItems] = useState<PreparedExamItem[]>([]);
  const [answers, setAnswers] = useState<Record<string, OptionKey>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [totalDurationSec, setTotalDurationSec] = useState(0);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [showTrapKeywords, setShowTrapKeywords] = useState(false);

  // Result state
  const [lastAttempt, setLastAttempt] = useState<ExamAttempt | null>(null);
  const [reviewFilter, setReviewFilter] = useState<
    'all' | 'wrong' | 'flagged' | 'unverified'
  >('all');
  const [isWrongRetrySession, setIsWrongRetrySession] = useState(false);
  const [inlineRetryState, setInlineRetryState] = useState<
    Record<string, { active: boolean; selected: OptionKey | null }>
  >({});

  const availablePool = useMemo(() => {
    const allowed = new Set(selectedChapterIds);
    return quizData.questions.filter((q) => allowed.has(q.chapterId));
  }, [selectedChapterIds]);

  const toggleChapter = (cid: string) => {
    setSelectedChapterIds((prev) =>
      prev.includes(cid) ? prev.filter((id) => id !== cid) : [...prev, cid]
    );
  };

  const startExam = () => {
    if (availablePool.length === 0) return;

    const ordered = shuffleQuestions ? shuffleArray(availablePool) : [...availablePool];
    const targetCount =
      questionLimit === 'all'
        ? ordered.length
        : Math.min(questionLimit, ordered.length);
    const picked = ordered.slice(0, targetCount);

    const prepared: PreparedExamItem[] = picked.map((q) => {
      if (!shuffleOptions) {
        return {
          question: q,
          displayOptions: q.options,
          optionOriginMap: { A: 'A', B: 'B', C: 'C', D: 'D' },
        };
      }
      const perm = shuffleArray(OPTION_KEYS);
      const displayOptions: Record<OptionKey, string> = {
        A: q.options[perm[0]],
        B: q.options[perm[1]],
        C: q.options[perm[2]],
        D: q.options[perm[3]],
      };
      const optionOriginMap: Record<OptionKey, OptionKey> = {
        A: perm[0],
        B: perm[1],
        C: perm[2],
        D: perm[3],
      };
      return { question: q, displayOptions, optionOriginMap };
    });

    const durSec = durationMinutes * 60;
    setExamItems(prepared);
    setAnswers({});
    setCurrentIdx(0);
    setTotalDurationSec(durSec);
    setSecondsLeft(durSec);
    setLastAttempt(null);
    setReviewFilter('all');
    setIsWrongRetrySession(false);
    setInlineRetryState({});
    setPhase('active');
  };

  const resetToSetup = () => {
    setPhase('setup');
    setExamItems([]);
    setAnswers({});
    setCurrentIdx(0);
    setLastAttempt(null);
    setReviewFilter('all');
    setIsWrongRetrySession(false);
    setInlineRetryState({});
  };

  const startWrongRetryExam = (wrongItems: PreparedExamItem[]) => {
    if (wrongItems.length === 0) return;
    const prepared: PreparedExamItem[] = wrongItems.map(({ question: q }) => {
      if (!shuffleOptions) {
        return {
          question: q,
          displayOptions: q.options,
          optionOriginMap: { A: 'A', B: 'B', C: 'C', D: 'D' },
        };
      }
      const perm = shuffleArray(OPTION_KEYS);
      return {
        question: q,
        displayOptions: {
          A: q.options[perm[0]],
          B: q.options[perm[1]],
          C: q.options[perm[2]],
          D: q.options[perm[3]],
        },
        optionOriginMap: {
          A: perm[0],
          B: perm[1],
          C: perm[2],
          D: perm[3],
        },
      };
    });
    const durSec = Math.max(5, Math.ceil(prepared.length * 1.2)) * 60;
    setExamItems(prepared);
    setAnswers({});
    setCurrentIdx(0);
    setTotalDurationSec(durSec);
    setSecondsLeft(durSec);
    setLastAttempt(null);
    setReviewFilter('all');
    setIsWrongRetrySession(true);
    setInlineRetryState({});
    setPhase('active');
  };

  const submitExam = useCallback(() => {
    setConfirmSubmitOpen(false);
    const timeUsed = Math.max(0, totalDurationSec - secondsLeft);

    const chapterInfoMap = new Map(
      quizData.chapters.map((c) => [c.chapterId, c])
    );
    const breakdownMap = new Map<string, ExamChapterBreakdown>();

    let correctCount = 0;
    let verifiedCount = 0;

    for (const item of examItems) {
      const q = item.question;
      const selectedDisplay = answers[q.id];
      const selectedOriginal = selectedDisplay
        ? item.optionOriginMap[selectedDisplay]
        : null;

      if (selectedOriginal) {
        recordQuizAnswer(q, selectedOriginal);
      }

      const existing = breakdownMap.get(q.chapterId) ?? {
        chapterId: q.chapterId,
        chapterNumber: q.chapterNumber,
        title:
          chapterInfoMap.get(q.chapterId)?.title ?? `Chương ${q.chapterNumber}`,
        correct: 0,
        total: 0,
        unverified: 0,
      };
      existing.total += 1;

      if (q.answerStatus === 'verified' && q.correctAnswer !== null) {
        verifiedCount += 1;
        if (selectedOriginal === q.correctAnswer) {
          correctCount += 1;
          existing.correct += 1;
        }
      } else {
        existing.unverified += 1;
      }

      breakdownMap.set(q.chapterId, existing);
    }

    const attempt: ExamAttempt = {
      id: `exam-${Date.now()}`,
      createdAt: new Date().toISOString(),
      chapterIds: Array.from(new Set(examItems.map((i) => i.question.chapterId))),
      totalQuestions: examItems.length,
      correctCount,
      verifiedCount,
      durationSeconds: totalDurationSec,
      timeUsedSeconds: timeUsed,
      breakdown: Array.from(breakdownMap.values()).sort(
        (a, b) => a.chapterNumber - b.chapterNumber
      ),
    };

    saveExamAttempt(attempt);
    setLastAttempt(attempt);
    setPhase('result');
  }, [
    answers,
    examItems,
    recordQuizAnswer,
    saveExamAttempt,
    secondsLeft,
    totalDurationSec,
  ]);

  // Countdown timer
  useEffect(() => {
    if (phase !== 'active') return;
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
  }, [phase]);

  // Auto-submit when timer hits 0
  useEffect(() => {
    if (phase === 'active' && secondsLeft === 0 && examItems.length > 0) {
      submitExam();
    }
  }, [phase, secondsLeft, examItems.length, submitExam]);

  // Keyboard shortcuts during active exam
  useEffect(() => {
    if (phase !== 'active' || examItems.length === 0) return;
    const curr = examItems[currentIdx];
    if (!curr) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingInInput(e.target)) return;

      const keyUpper = e.key.toUpperCase();
      if (keyUpper === '1' || keyUpper === 'A') {
        e.preventDefault();
        setAnswers((p) => ({ ...p, [curr.question.id]: 'A' }));
      } else if (keyUpper === '2' || keyUpper === 'B') {
        e.preventDefault();
        setAnswers((p) => ({ ...p, [curr.question.id]: 'B' }));
      } else if (keyUpper === '3' || keyUpper === 'C') {
        e.preventDefault();
        setAnswers((p) => ({ ...p, [curr.question.id]: 'C' }));
      } else if (keyUpper === '4' || keyUpper === 'D') {
        e.preventDefault();
        setAnswers((p) => ({ ...p, [curr.question.id]: 'D' }));
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        setCurrentIdx((i) => Math.min(examItems.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (keyUpper === 'F') {
        e.preventDefault();
        toggleFlagQuestion(curr.question.id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, examItems, currentIdx, toggleFlagQuestion]);

  if (quizData.questions.length === 0) {
    return (
      <EmptyState
        title="Chưa có câu hỏi để tạo đề thi thử"
        description="Hệ thống đang chờ dữ liệu câu hỏi từ src/data/quizzes.json."
      />
    );
  }

  // SETUP SCREEN
  if (phase === 'setup') {
    return (
      <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
        <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-slate-100">
          Thiết lập bài thi thử tổng hợp
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Tùy chỉnh phạm vi chương, số câu hỏi, thời gian và chế độ xáo trộn đề thi.
        </p>

        <div className="mt-6 space-y-6">
          {/* Chọn chương */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                1. Chọn phạm vi chương ({selectedChapterIds.length}/{quizData.chapters.length})
              </span>
              <div className="flex gap-2 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedChapterIds(quizData.chapters.map((c) => c.chapterId))
                  }
                  className="cursor-pointer text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Chọn tất cả
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => setSelectedChapterIds([])}
                  className="cursor-pointer text-slate-500 hover:underline dark:text-slate-400"
                >
                  Bỏ chọn
                </button>
              </div>
            </div>

            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
              {quizData.chapters.map((ch) => {
                const checked = selectedChapterIds.includes(ch.chapterId);
                return (
                  <label
                    key={ch.chapterId}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm transition ${
                      checked
                        ? 'border-indigo-300 bg-indigo-50/70 dark:border-indigo-800 dark:bg-indigo-950/40'
                        : 'border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-950/40'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleChapter(ch.chapterId)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    <span className="flex-1">
                      <span className="block font-semibold text-slate-900 dark:text-slate-100">
                        Chương {ch.chapterNumber}: {ch.title}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {ch.questionCount} câu ({ch.verifiedCount} câu đã xác thực)
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Số câu & Thời gian */}
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <span className="block text-sm font-bold text-slate-800 dark:text-slate-200">
                2. Số lượng câu hỏi
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {([10, 20, 30, 40, 'all'] as const).map((cnt) => (
                  <button
                    key={String(cnt)}
                    type="button"
                    onClick={() => setQuestionLimit(cnt)}
                    className={`cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                      questionLimit === cnt
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {cnt === 'all' ? `Tất cả (${availablePool.length})` : `${cnt} câu`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-sm font-bold text-slate-800 dark:text-slate-200">
                3. Thời gian làm bài
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {[15, 30, 45, 60].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDurationMinutes(mins)}
                    className={`cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                      durationMinutes === mins
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {mins} phút
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Tùy chọn xáo trộn */}
          <div className="flex flex-wrap gap-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={shuffleQuestions}
                onChange={(e) => setShuffleQuestions(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <Shuffle className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>Xáo trộn thứ tự câu hỏi</span>
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={shuffleOptions}
                onChange={(e) => setShuffleOptions(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <Shuffle className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>Xáo trộn đáp án A / B / C / D</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ngân hàng khả dụng từ các chương đã chọn: <strong>{availablePool.length}</strong> câu.
            </p>
            <button
              type="button"
              disabled={availablePool.length === 0}
              onClick={startExam}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Bắt đầu làm bài</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ACTIVE EXAM
  if (phase === 'active') {
    const currentItem = examItems[currentIdx];
    const answeredCount = Object.keys(answers).length;
    const unansweredCount = examItems.length - answeredCount;
    const flaggedInExam = examItems.filter((item) =>
      state.flaggedIds.includes(item.question.id)
    ).length;

    return (
      <div className="space-y-5">
        {/* Sticky Exam Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-bold ${
                secondsLeft <= 120
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                  : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
              }`}
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span>{formatSeconds(secondsLeft)}</span>
            </span>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Đã làm {answeredCount}/{examItems.length} câu
            </span>
            {isWrongRetrySession && (
              <span className="rounded-lg bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                Chế độ làm lại câu sai
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setConfirmSubmitOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Nộp bài</span>
          </button>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {currentItem && (
              <QuizQuestionCard
                question={currentItem.question}
                displayOptions={currentItem.displayOptions}
                optionOriginMap={currentItem.optionOriginMap}
                selectedOption={answers[currentItem.question.id] ?? null}
                showFeedback={false}
                showTrapKeywords={showTrapKeywords}
                isFlagged={state.flaggedIds.includes(currentItem.question.id)}
                onToggleTrapKeywords={() => setShowTrapKeywords((p) => !p)}
                onToggleFlag={() => toggleFlagQuestion(currentItem.question.id)}
                onSelectOption={(key) =>
                  setAnswers((prev) => ({
                    ...prev,
                    [currentItem.question.id]: key,
                  }))
                }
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

              <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                Câu {currentIdx + 1} / {examItems.length}
              </span>

              <button
                type="button"
                disabled={currentIdx >= examItems.length - 1}
                onClick={() =>
                  setCurrentIdx((i) => Math.min(examItems.length - 1, i + 1))
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span>Câu tiếp</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Navigator Grid */}
          <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4 dark:border-slate-800 dark:bg-slate-900/70">
            <h3 className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Phiếu trả lời ({answeredCount}/{examItems.length})
            </h3>
            <div className="mt-3 grid grid-cols-6 gap-1.5 sm:grid-cols-8 lg:grid-cols-5">
              {examItems.map((item, idx) => {
                const isCurr = idx === currentIdx;
                const isAnswered = Boolean(answers[item.question.id]);
                const isFlagged = state.flaggedIds.includes(item.question.id);
                return (
                  <button
                    key={item.question.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    aria-label={`Chuyển đến câu ${idx + 1}`}
                    className={`relative flex h-9 cursor-pointer items-center justify-center rounded-lg border text-xs font-semibold transition ${
                      isAnswered
                        ? 'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-200'
                        : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                    } ${isCurr ? 'ring-2 ring-indigo-600' : ''}`}
                  >
                    {idx + 1}
                    {isFlagged && (
                      <Flag
                        className="absolute -top-1 -right-1 h-3 w-3 fill-amber-500 text-amber-500"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <p>Chưa trả lời: {unansweredCount} câu</p>
              <p>Đã gắn cờ xem lại: {flaggedInExam} câu</p>
            </div>
          </aside>
        </div>

        <ConfirmDialog
          open={confirmSubmitOpen}
          title="Xác nhận nộp bài thi?"
          description={
            unansweredCount > 0
              ? `Bạn còn ${unansweredCount} câu chưa trả lời${flaggedInExam > 0 ? ` và ${flaggedInExam} câu đang gắn cờ` : ''}. Bạn vẫn muốn nộp bài ngay?`
              : `Bạn đã trả lời toàn bộ ${examItems.length} câu hỏi. Nhấn Nộp bài để xem điểm và lời giải chi tiết.`
          }
          confirmLabel="Nộp bài ngay"
          cancelLabel="Làm tiếp"
          onConfirm={submitExam}
          onCancel={() => setConfirmSubmitOpen(false)}
        />
      </div>
    );
  }

  // RESULT & REVIEW SCREEN
  const accuracy =
    lastAttempt && lastAttempt.verifiedCount > 0
      ? Math.round((lastAttempt.correctCount / lastAttempt.verifiedCount) * 100)
      : 0;

  const wrongExamItems = examItems.filter((item) => {
    const q = item.question;
    const selectedDisplay = answers[q.id];
    const selectedOrig = selectedDisplay
      ? item.optionOriginMap[selectedDisplay]
      : null;
    const isVerified = q.answerStatus === 'verified' && q.correctAnswer !== null;
    return isVerified && selectedOrig !== q.correctAnswer;
  });

  const filteredReviewItems = examItems.filter((item) => {
    const q = item.question;
    const selectedDisplay = answers[q.id];
    const selectedOrig = selectedDisplay
      ? item.optionOriginMap[selectedDisplay]
      : null;
    const isVerified = q.answerStatus === 'verified' && q.correctAnswer !== null;
    const isWrong = isVerified && selectedOrig !== q.correctAnswer;

    if (reviewFilter === 'wrong') return isWrong;
    if (reviewFilter === 'flagged') return state.flaggedIds.includes(q.id);
    if (reviewFilter === 'unverified') return !isVerified;
    return true;
  });

  return (
    <div className="space-y-6">
      {lastAttempt && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                <Award className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-slate-100">
                  Kết quả bài thi thử
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Thời gian làm bài: {formatSeconds(lastAttempt.timeUsedSeconds)} /{' '}
                  {formatSeconds(lastAttempt.durationSeconds)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-indigo-50 px-5 py-3 text-center dark:bg-indigo-950/60">
                <span className="block text-2xl font-extrabold text-indigo-700 dark:text-indigo-300">
                  {lastAttempt.correctCount}/{lastAttempt.verifiedCount}
                </span>
                <span className="text-xs font-semibold text-indigo-800/80 dark:text-indigo-300/80">
                  Độ chính xác {accuracy}%
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {wrongExamItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => startWrongRetryExam(wrongExamItems)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Làm lại {wrongExamItems.length} câu đã làm sai</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetToSetup}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Thi đề mới</span>
                </button>
              </div>
            </div>
          </div>

          {lastAttempt.totalQuestions > lastAttempt.verifiedCount && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Có {lastAttempt.totalQuestions - lastAttempt.verifiedCount} câu chưa xác thực đáp án gốc nên không tính vào điểm số chuẩn.
              </span>
            </div>
          )}

          {/* Breakdown table */}
          <div className="mt-5 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
                  <th className="px-4 py-2.5">Chương</th>
                  <th className="px-4 py-2.5">Số câu</th>
                  <th className="px-4 py-2.5">Số câu đúng</th>
                  <th className="px-4 py-2.5">Tỷ lệ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {lastAttempt.breakdown.map((b) => {
                  const graded = b.total - b.unverified;
                  const pct = graded > 0 ? Math.round((b.correct / graded) * 100) : 0;
                  return (
                    <tr key={b.chapterId}>
                      <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                        Chương {b.chapterNumber}: {b.title}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                        {b.total}
                        {b.unverified > 0 ? ` (${b.unverified} chờ xác thực)` : ''}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-emerald-700 dark:text-emerald-400">
                        {b.correct}/{graded}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-slate-800 dark:text-slate-200">
                        {graded > 0 ? `${pct}%` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Review Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-100">
          Xem lại chi tiết từng câu ({filteredReviewItems.length})
        </h3>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['all', 'Tất cả'],
              ['wrong', 'Câu làm sai'],
              ['flagged', 'Đã gắn cờ'],
              ['unverified', 'Chưa xác thực'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setReviewFilter(val)}
              className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                reviewFilter === val
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Review list */}
      <div className="space-y-4">
        {filteredReviewItems.map((item, idx) => {
          const q = item.question;
          const selectedDisplay = answers[q.id] ?? null;
          const selectedOrig = selectedDisplay
            ? item.optionOriginMap[selectedDisplay]
            : null;
          const isVerified =
            q.answerStatus === 'verified' && q.correctAnswer !== null;
          const isCorrect = isVerified && selectedOrig === q.correctAnswer;
          const inlineRetry = inlineRetryState[q.id];
          const isRetrying = Boolean(inlineRetry?.active);
          const displaySelected = isRetrying ? inlineRetry?.selected ?? null : selectedDisplay;
          const showReviewFeedback = isRetrying ? displaySelected !== null : true;

          return (
            <article
              key={q.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                  Câu {idx + 1} · Chương {q.chapterNumber}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {isVerified && !isCorrect && (
                    <button
                      type="button"
                      onClick={() =>
                        setInlineRetryState((prev) => ({
                          ...prev,
                          [q.id]: { active: true, selected: null },
                        }))
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>{isRetrying && displaySelected !== null ? 'Chọn lại' : 'Chọn lại câu này'}</span>
                    </button>
                  )}
                  {isVerified ? (
                    (() => {
                      const effectiveOrig = displaySelected
                        ? item.optionOriginMap[displaySelected]
                        : null;
                      const effectiveCorrect = effectiveOrig === q.correctAnswer;
                      if (isRetrying && displaySelected === null) {
                        return (
                          <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-300">
                            Chọn đáp án mới
                          </span>
                        );
                      }
                      return effectiveCorrect ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Đúng
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 dark:text-rose-400">
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          {displaySelected ? 'Sai' : 'Bỏ trống'}
                        </span>
                      );
                    })()
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-300">
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                      Chưa xác thực đáp án
                    </span>
                  )}
                </div>
              </div>

              <p className="mt-2 font-semibold text-slate-900 dark:text-slate-100">
                {q.question}
              </p>

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {OPTION_KEYS.map((dispKey) => {
                  const origKey = item.optionOriginMap[dispKey];
                  const isPicked = displaySelected === dispKey;
                  const isAns = showReviewFeedback && isVerified && q.correctAnswer === origKey;
                  const optionClass = isAns
                    ? 'border-emerald-400 bg-emerald-50 font-semibold text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : isPicked && showReviewFeedback
                      ? 'border-rose-400 bg-rose-50 text-rose-950 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-200'
                      : isPicked
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-950 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200'
                        : 'border-slate-200 bg-slate-50/60 text-slate-700 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300';

                  if (isRetrying) {
                    return (
                      <button
                        key={dispKey}
                        type="button"
                        onClick={() => {
                          setInlineRetryState((prev) => ({
                            ...prev,
                            [q.id]: { active: true, selected: dispKey },
                          }));
                          recordQuizAnswer(q, origKey);
                        }}
                        className={`cursor-pointer rounded-xl border px-3 py-2 text-left text-xs leading-relaxed transition hover:border-indigo-400 ${optionClass}`}
                      >
                        <strong>{dispKey}.</strong> {item.displayOptions[dispKey]}
                      </button>
                    );
                  }

                  return (
                    <div
                      key={dispKey}
                      className={`rounded-xl border px-3 py-2 text-xs leading-relaxed ${optionClass}`}
                    >
                      <strong>{dispKey}.</strong> {item.displayOptions[dispKey]}
                    </div>
                  );
                })}
              </div>

              {showReviewFeedback && q.explanation && (
                <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                  <strong>Giải thích: </strong>
                  {q.explanation}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
