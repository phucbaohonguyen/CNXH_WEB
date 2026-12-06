import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Layers,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import { isTypingInInput } from '../components/quiz/QuizQuestionCard';
import { useStudyState } from '../hooks/useStudyState';
import type { FlashcardStatus } from '../types/study';
import { buildFlashcards, theoryData } from '../utils/data';

interface FlashcardsPageProps {
  params: Record<string, string>;
  onNavigate: (hash: string) => void;
}

type MasteryFilter = 'all' | 'unseen' | 'due' | 'forgot' | 'fuzzy' | 'mastered';

export function FlashcardsPage({ params, onNavigate }: FlashcardsPageProps) {
  const { state, rateFlashcard } = useStudyState();

  const allCards = useMemo(() => buildFlashcards(), []);
  const [selectedChapter, setSelectedChapter] = useState<string>(
    params.chapter ?? 'all'
  );
  const [statusFilter, setStatusFilter] = useState<MasteryFilter>('all');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const chapterOptions = useMemo(() => {
    if (theoryData.chapters.length > 0) {
      return theoryData.chapters.map((c) => ({
        id: c.id,
        label: `Chương ${c.roman}: ${c.shortTitle || c.title}`,
      }));
    }
    const nums = Array.from(
      new Map(allCards.map((c) => [c.chapterId, c.chapterNumber])).entries()
    ).sort((a, b) => a[1] - b[1]);
    return nums.map(([id, num]) => ({ id, label: `Chương ${num}` }));
  }, [allCards]);

  const counts = useMemo(() => {
    const nowMs = Date.now();
    let unseen = 0;
    let due = 0;
    let forgot = 0;
    let fuzzy = 0;
    let mastered = 0;

    for (const card of allCards) {
      if (selectedChapter !== 'all' && card.chapterId !== selectedChapter) continue;
      const prog = state.flashcards[card.id];
      if (!prog) {
        unseen += 1;
        continue;
      }
      if (prog.status === 'forgot') forgot += 1;
      if (prog.status === 'fuzzy') fuzzy += 1;
      if (prog.status === 'mastered') mastered += 1;
      const nextMs = Date.parse(prog.nextReviewAt);
      if (prog.status === 'forgot' || (!Number.isNaN(nextMs) && nextMs <= nowMs)) {
        due += 1;
      }
    }
    return { unseen, due, forgot, fuzzy, mastered };
  }, [allCards, selectedChapter, state.flashcards]);

  const filteredCards = useMemo(() => {
    const nowMs = Date.now();
    return allCards.filter((card) => {
      if (selectedChapter !== 'all' && card.chapterId !== selectedChapter) {
        return false;
      }
      const prog = state.flashcards[card.id];
      if (statusFilter === 'unseen') return !prog;
      if (statusFilter === 'forgot') return prog?.status === 'forgot';
      if (statusFilter === 'fuzzy') return prog?.status === 'fuzzy';
      if (statusFilter === 'mastered') return prog?.status === 'mastered';
      if (statusFilter === 'due') {
        if (!prog) return true;
        const nextMs = Date.parse(prog.nextReviewAt);
        return (
          prog.status === 'forgot' || (!Number.isNaN(nextMs) && nextMs <= nowMs)
        );
      }
      return true;
    });
  }, [allCards, selectedChapter, statusFilter, state.flashcards]);

  useEffect(() => {
    setCurrentIdx((prev) =>
      filteredCards.length === 0 ? 0 : Math.min(prev, filteredCards.length - 1)
    );
    setFlipped(false);
  }, [selectedChapter, statusFilter, filteredCards.length]);

  const currentCard = filteredCards[currentIdx] ?? null;
  const currentProgress = currentCard
    ? state.flashcards[currentCard.id]
    : undefined;

  const handleRate = (status: FlashcardStatus) => {
    if (!currentCard) return;
    rateFlashcard(currentCard.id, status);
    setFlipped(false);
    setCurrentIdx((prev) =>
      filteredCards.length <= 1 ? 0 : (prev + 1) % filteredCards.length
    );
  };

  useEffect(() => {
    if (!currentCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingInInput(e.target)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((p) => !p);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setFlipped(false);
        setCurrentIdx((i) => Math.min(filteredCards.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setFlipped(false);
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (e.key === '1') {
        e.preventDefault();
        handleRate('forgot');
      } else if (e.key === '2') {
        e.preventDefault();
        handleRate('fuzzy');
      } else if (e.key === '3') {
        e.preventDefault();
        handleRate('mastered');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (allCards.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <EmptyState
          icon={Layers}
          title="Chưa có dữ liệu thẻ ghi nhớ"
          description="Thẻ ghi nhớ được tạo tự động từ src/data/systematization.json và src/data/graph.json."
          actionLabel="Quay về Tổng quan"
          onAction={() => onNavigate('#/')}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      {/* Header & Filters */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-indigo-600 uppercase dark:text-indigo-400">
              <Layers className="h-4 w-4" aria-hidden="true" />
              <span>Lặp lại ngắt quãng (Spaced Repetition)</span>
            </div>
            <h1 className="mt-1 font-serif text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100">
              Thẻ ghi nhớ khái niệm trọng tâm
            </h1>
          </div>

          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              Chưa học: {counts.unseen}
            </span>
            <span className="rounded-lg bg-rose-50 px-2.5 py-1 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
              Quên: {counts.forgot}
            </span>
            <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              Nhớ mờ: {counts.fuzzy}
            </span>
            <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              Thuộc kỹ: {counts.mastered}
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <select
            value={selectedChapter}
            onChange={(e) => setSelectedChapter(e.target.value)}
            aria-label="Lọc thẻ ghi nhớ theo chương"
            className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:outline-none sm:w-72 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">Tất cả các chương ({allCards.length} thẻ)</option>
            {chapterOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'Tất cả'],
                ['unseen', 'Chưa học'],
                ['due', 'Cần ôn'],
                ['forgot', 'Quên'],
                ['fuzzy', 'Nhớ mờ'],
                ['mastered', 'Thuộc kỹ'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  statusFilter === key
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {!currentCard ? (
        <EmptyState
          icon={CheckCircle2}
          title="Không có thẻ nào trong bộ lọc này"
          description="Thử chọn bộ lọc 'Tất cả' hoặc chuyển sang chương khác để tiếp tục ôn tập."
          actionLabel="Xem tất cả thẻ"
          onAction={() => {
            setSelectedChapter('all');
            setStatusFilter('all');
          }}
        />
      ) : (
        <div className="space-y-4">
          {/* Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5 dark:border-slate-800">
              <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                {currentCard.categoryLabel}
              </span>
              <div className="flex items-center gap-2 text-xs">
                {currentProgress && (
                  <span
                    className={`rounded-lg px-2 py-0.5 font-semibold ${
                      currentProgress.status === 'mastered'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : currentProgress.status === 'fuzzy'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                    }`}
                  >
                    {currentProgress.status === 'mastered'
                      ? 'Thuộc kỹ'
                      : currentProgress.status === 'fuzzy'
                        ? 'Nhớ mờ'
                        : 'Quên'}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate(currentCard.jumpRoute)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  <span>Nguồn kiến thức</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFlipped((p) => !p)}
              aria-label={flipped ? 'Lật lại mặt trước' : 'Lật xem đáp án'}
              className="mt-4 flex min-h-56 w-full cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center transition hover:border-indigo-300 hover:bg-indigo-50/30 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-indigo-700"
            >
              <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                {flipped ? 'Mặt sau · Giải thích / Bản chất' : 'Mặt trước · Nhấn hoặc Space để lật'}
              </span>

              {!flipped ? (
                <p className="mt-3 max-w-2xl font-serif text-lg font-bold leading-relaxed text-slate-900 sm:text-xl dark:text-slate-100">
                  {currentCard.front}
                </p>
              ) : (
                <p className="mt-3 max-w-2xl text-base leading-relaxed font-medium text-slate-800 dark:text-slate-200">
                  {currentCard.back}
                </p>
              )}

              <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{flipped ? 'Xem lại câu hỏi' : 'Lật xem nội dung'}</span>
              </span>
            </button>

            {/* Rating buttons */}
            <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => handleRate('forgot')}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800 transition hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>1. Quên (Ôn lại ngay)</span>
              </button>

              <button
                type="button"
                onClick={() => handleRate('fuzzy')}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
              >
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
                <span>2. Nhớ mờ (1 ngày)</span>
              </button>

              <button
                type="button"
                onClick={() => handleRate('mastered')}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>3. Thuộc kỹ (Giãn lịch)</span>
              </button>
            </div>
          </div>

          {/* Navigation footer */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => {
                setFlipped(false);
                setCurrentIdx((i) => Math.max(0, i - 1));
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Thẻ trước</span>
            </button>

            <span className="text-xs font-semibold text-slate-500 sm:text-sm dark:text-slate-400">
              {currentIdx + 1} / {filteredCards.length} • Space lật thẻ • Phím 1/2/3 đánh giá
            </span>

            <button
              type="button"
              disabled={currentIdx >= filteredCards.length - 1}
              onClick={() => {
                setFlipped(false);
                setCurrentIdx((i) => Math.min(filteredCards.length - 1, i + 1));
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <span>Thẻ tiếp</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
