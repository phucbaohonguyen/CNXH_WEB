import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Flag,
  Layers,
  Lightbulb,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { OptionKey, QuizQuestion } from '../../types/study';
import { highlightMatches } from '../../utils/vietnamese';

export const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

export function isTypingInInput(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  if (document.querySelector('dialog[open]')) return true;
  return false;
}

interface QuizQuestionCardProps {
  question: QuizQuestion;
  displayOptions?: Record<OptionKey, string>;
  /** Map from displayed key (A-D) to original OptionKey when shuffled */
  optionOriginMap?: Record<OptionKey, OptionKey>;
  selectedOption: OptionKey | null;
  showFeedback: boolean;
  showTrapKeywords: boolean;
  isFlagged: boolean;
  onToggleTrapKeywords: () => void;
  onToggleFlag: () => void;
  onSelectOption: (displayOrOriginalKey: OptionKey) => void;
  onNavigate: (hash: string) => void;
  statusBanner?: string | null;
}

export function QuizQuestionCard({
  question,
  displayOptions,
  optionOriginMap,
  selectedOption,
  showFeedback,
  showTrapKeywords,
  isFlagged,
  onToggleTrapKeywords,
  onToggleFlag,
  onSelectOption,
  onNavigate,
  statusBanner,
}: QuizQuestionCardProps) {
  const options = displayOptions ?? question.options;
  const isVerified =
    question.answerStatus === 'verified' && question.correctAnswer !== null;

  const getOriginalKey = (displayKey: OptionKey): OptionKey =>
    optionOriginMap ? optionOriginMap[displayKey] : displayKey;

  const keywords = question.keywords ?? [];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900/70">
      {/* Top Meta Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            Chương {question.chapterNumber} · Câu {question.indexInChapter}
          </span>
          {!isVerified && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {question.answerStatus === 'missing'
                  ? 'Chưa có đáp án xác thực'
                  : 'Đáp án còn nghi vấn'}
              </span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleTrapKeywords}
            aria-pressed={showTrapKeywords}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              showTrapKeywords
                ? 'border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Từ khóa / Bẫy đề</span>
          </button>

          <button
            type="button"
            onClick={onToggleFlag}
            aria-pressed={isFlagged}
            title="Gắn cờ câu hỏi (phím F)"
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              isFlagged
                ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isFlagged ? 'Đã gắn cờ' : 'Gắn cờ'}</span>
          </button>
        </div>
      </div>

      {/* Status banner (e.g. Mistake bank removed notification) */}
      {statusBanner && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusBanner}</span>
        </div>
      )}

      {/* Question Stem */}
      <h2 className="mt-4 text-base leading-relaxed font-bold text-slate-900 sm:text-lg dark:text-slate-100">
        {showTrapKeywords && keywords.length > 0
          ? highlightMatches(question.question, keywords, 'keyword')
          : question.question}
      </h2>

      {/* Trap Hint when toggled */}
      {showTrapKeywords && (
        <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs leading-relaxed text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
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
            <p className={keywords.length > 0 ? 'mt-2' : ''}>
              <span className="font-bold">Bẫy đề thường gặp: </span>
              {question.trapHint}
            </p>
          )}
          {!question.trapHint && keywords.length === 0 && (
            <p>Đọc kỹ từng từ khóa phủ định/khẳng định và đối chiếu chủ thể trong câu hỏi.</p>
          )}
        </div>
      )}

      {/* Options */}
      <div className="mt-5 space-y-2.5">
        {OPTION_KEYS.map((displayKey) => {
          const origKey = getOriginalKey(displayKey);
          const isSelected = selectedOption === displayKey;
          const isCorrectOption = isVerified && question.correctAnswer === origKey;

          let optionStyle =
            'border-slate-200 bg-slate-50/60 hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700';
          let badgeStyle =
            'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200';

          if (showFeedback) {
            if (isVerified) {
              if (isCorrectOption) {
                optionStyle =
                  'border-emerald-400 bg-emerald-50/80 dark:border-emerald-700 dark:bg-emerald-950/40';
                badgeStyle = 'border-emerald-600 bg-emerald-600 text-white';
              } else if (isSelected) {
                optionStyle =
                  'border-rose-400 bg-rose-50/80 dark:border-rose-700 dark:bg-rose-950/40';
                badgeStyle = 'border-rose-600 bg-rose-600 text-white';
              }
            } else if (isSelected) {
              optionStyle =
                'border-amber-400 bg-amber-50/70 dark:border-amber-700 dark:bg-amber-950/30';
              badgeStyle = 'border-amber-600 bg-amber-600 text-white';
            }
          } else if (isSelected) {
            optionStyle =
              'border-indigo-500 bg-indigo-50/80 ring-1 ring-indigo-500/40 dark:border-indigo-500 dark:bg-indigo-950/50';
            badgeStyle = 'border-indigo-600 bg-indigo-600 text-white';
          }

          return (
            <button
              key={displayKey}
              type="button"
              onClick={() => onSelectOption(displayKey)}
              className={`flex w-full cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${optionStyle}`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold transition ${badgeStyle}`}
              >
                {displayKey}
              </span>
              <span className="flex-1 pt-0.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {showTrapKeywords && keywords.length > 0
                  ? highlightMatches(options[displayKey], keywords, 'keyword')
                  : options[displayKey]}
              </span>
              {showFeedback && isVerified && isCorrectOption && (
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-label="Đáp án đúng"
                />
              )}
              {showFeedback && isVerified && isSelected && !isCorrectOption && (
                <XCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400"
                  aria-label="Bạn chọn chưa đúng"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Feedback & Explanation */}
      {showFeedback && (
        <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          {!isVerified && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Lưu ý về tính xác thực đáp án</span>
              </div>
              <p className="mt-1">
                {question.answerNote ||
                  'Câu hỏi này hiện chưa có đáp án đối chiếu chuẩn trong bộ nguồn, nên hệ thống không chấm Đúng/Sai tự động.'}
              </p>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-600 uppercase dark:text-slate-300">
              <Lightbulb className="h-4 w-4 text-amber-500" aria-hidden="true" />
              <span>Giải thích chi tiết</span>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {question.explanation ||
                'Đối chiếu trực tiếp nội dung giáo trình Chương ' +
                  question.chapterNumber +
                  ' để nắm vững bản chất câu hỏi.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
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
              <span>Xem Hệ thống hóa Chương {question.chapterNumber}</span>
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
              <span>Xem lại Lý thuyết chi tiết</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
