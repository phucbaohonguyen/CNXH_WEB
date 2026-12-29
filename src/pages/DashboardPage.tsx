import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  Compass,
  Download,
  FileCheck2,
  Flame,
  GitCompare,
  Layers,
  RotateCcw,
  Target,
  Upload,
} from 'lucide-react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useStudyState } from '../hooks/useStudyState';
import { buildFlashcards, finalExamsData, quizData, theoryData } from '../utils/data';

interface DashboardPageProps {
  onNavigate: (hash: string) => void;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { state, exportState, importState, resetState } = useStudyState();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importFeedback, setImportFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);

  const flashcards = useMemo(() => buildFlashcards(), []);

  const stats = useMemo(() => {
    const totalSections = theoryData.chapters.reduce(
      (acc, c) => acc + c.sections.length,
      0
    );
    const completedSections = theoryData.chapters.reduce(
      (acc, c) =>
        acc +
        c.sections.filter((s) => state.completedSectionIds.includes(s.id)).length,
      0
    );

    const chaptersStudied = theoryData.chapters.filter((c) =>
      c.sections.some((s) => state.completedSectionIds.includes(s.id))
    ).length;

    const answeredValues = Object.values(state.answeredQuestions);
    const gradedAnswers = answeredValues.filter((a) => a.isCorrect !== null);
    const correctAnswers = gradedAnswers.filter((a) => a.isCorrect === true);
    const accuracy =
      gradedAnswers.length > 0
        ? Math.round((correctAnswers.length / gradedAnswers.length) * 100)
        : 0;

    const masteredCards = flashcards.filter(
      (card) => state.flashcards[card.id]?.status === 'mastered'
    ).length;

    return {
      totalChapters: theoryData.chapters.length,
      chaptersStudied,
      totalSections,
      completedSections,
      answeredCount: answeredValues.length,
      gradedCount: gradedAnswers.length,
      accuracy,
      mistakeCount: state.mistakeIds.length,
      masteredCards,
      totalCards: flashcards.length,
    };
  }, [state, flashcards]);

  const handleExport = () => {
    try {
      const json = exportState();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cnxhkh-tien-do-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setImportFeedback({
        type: 'success',
        message: 'Đã xuất tệp sao lưu tiến độ học tập thành công.',
      });
    } catch {
      setImportFeedback({
        type: 'error',
        message: 'Không thể tạo tệp sao lưu. Vui lòng thử lại.',
      });
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const res = importState(text);
      if (res.ok) {
        setImportFeedback({
          type: 'success',
          message: 'Đã khôi phục tiến độ học tập từ tệp JSON thành công.',
        });
      } else {
        setImportFeedback({
          type: 'error',
          message: res.error,
        });
      }
    } catch {
      setImportFeedback({
        type: 'error',
        message: 'Không thể đọc tệp đã chọn. Vui lòng kiểm tra lại định dạng JSON.',
      });
    }
  };

  const quickActions = [
    {
      title: `Đề thi cuối kỳ (${finalExamsData.exams.length} đề)`,
      desc: `${finalExamsData.exams.reduce((s, e) => s + e.questionCount, 0)} câu đề thật & đề thi thử ĐH Bách Khoa có giải thích chi tiết`,
      icon: FileCheck2,
      color: 'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300',
      hash: '#/de-thi-ck',
    },
    {
      title: 'Thi thử tổng hợp',
      desc: 'Đề thi bấm giờ, trộn câu & đáp án, phân tích điểm theo chương',
      icon: ClipboardList,
      color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
      hash: '#/trac-nghiem?mode=exam',
    },
    {
      title: 'Ngân hàng câu hay sai',
      desc: `${state.mistakeIds.length} câu đang chờ khắc phục`,
      icon: AlertCircle,
      color: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
      hash: '#/trac-nghiem?mode=mistakes',
    },
    {
      title: 'Chế độ ôn cấp tốc',
      desc: 'Luyện nhanh các câu gắn cờ và câu hay sai trước giờ thi',
      icon: Flame,
      color: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
      hash: '#/trac-nghiem?mode=cram',
    },
    {
      title: 'Sơ đồ kiến thức',
      desc: 'Khám phá liên kết khái niệm liên chương trực quan',
      icon: Compass,
      color: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
      hash: '#/so-do',
    },
    {
      title: 'Thẻ ghi nhớ',
      desc: `${stats.masteredCards}/${stats.totalCards} thẻ đã thuộc kỹ`,
      icon: Layers,
      color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
      hash: '#/the-ghi-nho',
    },
    {
      title: 'Bảng so sánh',
      desc: 'Phân biệt nhanh các phạm trù & khái niệm dễ nhầm lẫn',
      icon: GitCompare,
      color: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
      hash: '#/so-sanh',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Hero Summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold tracking-wide text-indigo-700 uppercase dark:bg-indigo-950 dark:text-indigo-300">
              <Target className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hệ thống ôn tập học phần</span>
            </span>
            <h1 className="mt-2 font-serif text-2xl font-bold text-slate-900 sm:text-3xl dark:text-slate-100">
              {theoryData.courseTitle || 'Chủ nghĩa xã hội khoa học'}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Tổng quan tiến độ học lý thuyết, hệ thống hóa kiến thức theo sơ đồ cây, luyện trắc nghiệm và ôn thẻ ghi nhớ ngắt quãng.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('#/ly-thuyet')}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Vào học Lý thuyết</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('#/trac-nghiem?mode=practice')}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <CheckSquare className="h-4 w-4" aria-hidden="true" />
              <span>Luyện trắc nghiệm</span>
            </button>
          </div>
        </div>

        {/* KPI Grid */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Chương đang học
            </span>
            <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              {stats.chaptersStudied}/{stats.totalChapters}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Mục lý thuyết đã học
            </span>
            <p className="mt-1 text-2xl font-extrabold text-indigo-700 dark:text-indigo-300">
              {stats.completedSections}/{stats.totalSections}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Độ chính xác trắc nghiệm
            </span>
            <p className="mt-1 text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
              {stats.gradedCount > 0 ? `${stats.accuracy}%` : '—'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Câu hay sai cần ôn
            </span>
            <p className="mt-1 text-2xl font-extrabold text-rose-700 dark:text-rose-400">
              {stats.mistakeCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Thẻ ghi nhớ thuộc kỹ
            </span>
            <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              {stats.masteredCards}/{stats.totalCards}
            </p>
          </div>
        </div>
      </section>

      {/* Quick Start Cards */}
      <section>
        <h2 className="mb-3 font-serif text-lg font-bold text-slate-900 dark:text-slate-100">
          Lối tắt ôn tập nhanh
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quickActions.map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.title}
                type="button"
                onClick={() => onNavigate(act.hash)}
                className="flex cursor-pointer items-start gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-indigo-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-indigo-700"
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${act.color}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {act.title}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {act.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Per-Chapter Progress */}
      <section>
        <h2 className="mb-3 font-serif text-lg font-bold text-slate-900 dark:text-slate-100">
          Tiến độ theo từng chương
        </h2>
        {theoryData.chapters.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-400">
            Chưa có dữ liệu chương học trong src/data/theory.json.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {theoryData.chapters.map((ch) => {
              const totalSec = ch.sections.length;
              const doneSec = ch.sections.filter((s) =>
                state.completedSectionIds.includes(s.id)
              ).length;
              const secPct =
                totalSec > 0 ? Math.round((doneSec / totalSec) * 100) : 0;

              const chQuestions = quizData.questions.filter(
                (q) => q.chapterId === ch.id
              );
              const answeredInCh = chQuestions.filter(
                (q) => state.answeredQuestions[q.id]
              );
              const gradedInCh = answeredInCh.filter(
                (q) => state.answeredQuestions[q.id]?.isCorrect !== null
              );
              const rightInCh = gradedInCh.filter(
                (q) => state.answeredQuestions[q.id]?.isCorrect === true
              );
              const quizAcc =
                gradedInCh.length > 0
                  ? Math.round((rightInCh.length / gradedInCh.length) * 100)
                  : null;

              return (
                <article
                  key={ch.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-lg bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                        Chương {ch.roman}
                      </span>
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Lý thuyết: {doneSec}/{totalSec} mục ({secPct}%)
                      </span>
                    </div>
                    <h3 className="mt-2 font-serif text-base font-bold text-slate-900 dark:text-slate-100">
                      {ch.title}
                    </h3>

                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all dark:bg-indigo-500"
                        style={{ width: `${secPct}%` }}
                      />
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-400">
                      <span>
                        Trắc nghiệm: {answeredInCh.length}/{chQuestions.length} câu đã làm
                      </span>
                      {quizAcc !== null && (
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          • Chính xác {quizAcc}%
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(`#/ly-thuyet/${encodeURIComponent(ch.id)}?tab=sys`)
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300"
                    >
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Hệ thống hóa</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(`#/ly-thuyet/${encodeURIComponent(ch.id)}?tab=detail`)
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Chi tiết</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(
                          `#/trac-nghiem?mode=practice&chapter=${encodeURIComponent(ch.id)}`
                        )
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
                    >
                      <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Trắc nghiệm</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Exam History & Backup */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/70">
          <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-100">
            Lịch sử thi thử gần đây
          </h2>
          {state.examHistory.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              Bạn chưa hoàn thành bài thi thử tổng hợp nào. Hãy thử sức để theo dõi điểm số theo từng lần thi.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="py-2 pr-3 font-semibold">Thời gian</th>
                    <th className="py-2 pr-3 font-semibold">Điểm chuẩn</th>
                    <th className="py-2 pr-3 font-semibold">Tỷ lệ</th>
                    <th className="py-2 font-semibold">Thời lượng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {state.examHistory.slice(0, 8).map((att) => {
                    const pct =
                      att.verifiedCount > 0
                        ? Math.round((att.correctCount / att.verifiedCount) * 100)
                        : 0;
                    const minsUsed = Math.floor(att.timeUsedSeconds / 60);
                    const secsUsed = att.timeUsedSeconds % 60;
                    return (
                      <tr key={att.id}>
                        <td className="py-2.5 pr-3 text-slate-700 dark:text-slate-300">
                          {new Date(att.createdAt).toLocaleString('vi-VN')}
                        </td>
                        <td className="py-2.5 pr-3 font-bold text-slate-900 dark:text-slate-100">
                          {att.correctCount}/{att.verifiedCount}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-indigo-700 dark:text-indigo-300">
                          {att.verifiedCount > 0 ? `${pct}%` : '—'}
                        </td>
                        <td className="py-2.5 text-slate-600 dark:text-slate-400">
                          {minsUsed}p {secsUsed}s
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Export / Import / Reset */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/70">
          <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-100">
            Sao lưu & Khôi phục dữ liệu học tập
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Toàn bộ tiến độ, ghi chú chương, lịch sử thi và thẻ nhớ được lưu cục bộ trên trình duyệt. Bạn có thể xuất tệp JSON để đồng bộ sang thiết bị khác.
          </p>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Xuất tiến độ (.json)</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Nhập từ tệp JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="sr-only"
              aria-label="Chọn tệp JSON tiến độ học tập"
            />

            <button
              type="button"
              onClick={() => setResetDialogOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Đặt lại tiến độ</span>
            </button>
          </div>

          {importFeedback && (
            <div
              role="status"
              className={`mt-4 flex items-start gap-2 rounded-xl border p-3 text-xs font-medium ${
                importFeedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                  : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
              }`}
            >
              {importFeedback.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{importFeedback.message}</span>
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={resetDialogOpen}
        variant="danger"
        title="Đặt lại toàn bộ tiến độ học tập?"
        description="Hành động này sẽ xóa toàn bộ mục lý thuyết đã đánh dấu, ghi chú cá nhân, lịch sử thi thử, ngân hàng câu hay sai và thẻ ghi nhớ trên trình duyệt này. Bạn nên xuất bản sao lưu JSON trước khi tiếp tục."
        confirmLabel="Xóa và đặt lại"
        cancelLabel="Giữ nguyên dữ liệu"
        onConfirm={() => {
          resetState();
          setResetDialogOpen(false);
          setImportFeedback({
            type: 'success',
            message: 'Đã đặt lại toàn bộ dữ liệu học tập về trạng thái ban đầu.',
          });
        }}
        onCancel={() => setResetDialogOpen(false)}
      />
    </div>
  );
}
