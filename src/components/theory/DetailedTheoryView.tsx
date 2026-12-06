import { useEffect, useState } from 'react';
import {
  BookMarked,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  KeyRound,
  ListOrdered,
  NotebookPen,
  Sparkles,
} from 'lucide-react';
import { useStudyState } from '../../hooks/useStudyState';
import type { TheoryChapter } from '../../types/study';
import { highlightMatches } from '../../utils/vietnamese';

interface DetailedTheoryViewProps {
  chapter: TheoryChapter;
  focusedSectionId?: string;
}

export function DetailedTheoryView({
  chapter,
  focusedSectionId,
}: DetailedTheoryViewProps) {
  const { state, toggleSectionCompleted, setChapterNote } = useStudyState();

  const [expandedSections, setExpandedSections] = useState<Set<string>>(() => {
    const set = new Set<string>();
    chapter.sections.forEach((sec, idx) => {
      if (idx === 0 || sec.id === focusedSectionId) {
        set.add(sec.id);
      }
    });
    return set;
  });

  const [highlightTerms, setHighlightTerms] = useState(true);
  const [pulseSectionId, setPulseSectionId] = useState<string | null>(null);

  useEffect(() => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (chapter.sections.length > 0 && next.size === 0) {
        next.add(chapter.sections[0].id);
      }
      if (focusedSectionId) {
        next.add(focusedSectionId);
      }
      return next;
    });

    if (focusedSectionId) {
      setPulseSectionId(focusedSectionId);
      const scrollTimer = setTimeout(() => {
        const el = document.getElementById(`theory-section-${focusedSectionId}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 90);
      const pulseTimer = setTimeout(() => setPulseSectionId(null), 2600);
      return () => {
        clearTimeout(scrollTimer);
        clearTimeout(pulseTimer);
      };
    }
    return undefined;
  }, [chapter.id, chapter.sections, focusedSectionId]);

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) {
        next.delete(sectionId);
      } else {
        next.add(sectionId);
      }
      return next;
    });
  };

  const scrollToSection = (sectionId: string) => {
    setExpandedSections((prev) => new Set(prev).add(sectionId));
    setPulseSectionId(sectionId);
    setTimeout(() => {
      const el = document.getElementById(`theory-section-${sectionId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    setTimeout(() => setPulseSectionId(null), 2000);
  };

  const chapterKeyTermStrings = chapter.keyTerms.map((k) => k.term);
  const noteValue = state.chapterNotes[chapter.id] ?? '';
  const completedCount = chapter.sections.filter((s) =>
    state.completedSectionIds.includes(s.id)
  ).length;

  return (
    <div className="space-y-6">
      {/* Mục lục trong chương */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ListOrdered className="h-5 w-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <h3 className="font-serif text-base font-bold text-slate-900 dark:text-slate-100">
              Mục lục chương ({completedCount}/{chapter.sections.length} mục đã học)
            </h3>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={highlightTerms}
              onChange={(e) => setHighlightTerms(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Đánh dấu thuật ngữ khóa</span>
          </label>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {chapter.sections.map((sec) => {
            const done = state.completedSectionIds.includes(sec.id);
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => scrollToSection(sec.id)}
                className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-left text-xs font-medium text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50/60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/40"
              >
                <span className="line-clamp-1">
                  {sec.code ? `${sec.code}. ` : ''}
                  {sec.title}
                </span>
                {done ? (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-label="Đã học"
                  />
                ) : (
                  <Circle
                    className="h-4 w-4 shrink-0 text-slate-300 dark:text-slate-600"
                    aria-label="Chưa hoàn thành"
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Các mục nội dung chi tiết */}
      <div className="space-y-4">
        {chapter.sections.map((sec) => {
          const isOpen = expandedSections.has(sec.id);
          const isDone = state.completedSectionIds.includes(sec.id);
          const isPulsing = pulseSectionId === sec.id;
          const termsToHighlight = highlightTerms
            ? Array.from(new Set([...(sec.keyTerms ?? []), ...chapterKeyTermStrings]))
            : [];

          return (
            <article
              key={sec.id}
              id={`theory-section-${sec.id}`}
              className={`scroll-mt-24 rounded-2xl border bg-white shadow-xs transition dark:bg-slate-900/70 ${
                isPulsing
                  ? 'border-indigo-500 ring-2 ring-indigo-500/40'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <button
                  type="button"
                  onClick={() => toggleSection(sec.id)}
                  aria-expanded={isOpen}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                >
                  {isOpen ? (
                    <ChevronDown className="h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <h4 className="font-serif text-base font-bold text-slate-900 dark:text-slate-100">
                      {sec.code ? `${sec.code}. ` : ''}
                      {sec.title}
                    </h4>
                    {sec.summary && (
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {sec.summary}
                      </p>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => toggleSectionCompleted(sec.id)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    isDone
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {isDone ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>Đã học</span>
                    </>
                  ) : (
                    <>
                      <Circle className="h-4 w-4" aria-hidden="true" />
                      <span>Đánh dấu đã học</span>
                    </>
                  )}
                </button>
              </div>

              {isOpen && (
                <div className="space-y-4 border-t border-slate-100 px-5 py-4 dark:border-slate-800">
                  {sec.content.map((para, pIdx) => (
                    <p
                      key={pIdx}
                      className="text-sm leading-relaxed text-slate-700 dark:text-slate-300"
                    >
                      {termsToHighlight.length > 0
                        ? highlightMatches(para, termsToHighlight, 'keyword')
                        : para}
                    </p>
                  ))}

                  {sec.bulletPoints && sec.bulletPoints.length > 0 && (
                    <ul className="space-y-2 rounded-xl bg-slate-50/80 p-4 text-sm leading-relaxed text-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
                      {sec.bulletPoints.map((bp, bIdx) => (
                        <li key={bIdx} className="flex gap-2.5">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600 dark:bg-indigo-400" />
                          <span>
                            {termsToHighlight.length > 0
                              ? highlightMatches(bp, termsToHighlight, 'keyword')
                              : bp}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {sec.subsections && sec.subsections.length > 0 && (
                    <div className="space-y-3 pt-2">
                      {sec.subsections.map((sub) => (
                        <div
                          key={sub.id}
                          className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-950/40"
                        >
                          <h5 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {sub.code ? `${sub.code}. ` : ''}
                            {sub.title}
                          </h5>
                          <div className="mt-2 space-y-2">
                            {sub.content.map((c, idx) => (
                              <p
                                key={idx}
                                className="text-sm leading-relaxed text-slate-700 dark:text-slate-300"
                              >
                                {termsToHighlight.length > 0
                                  ? highlightMatches(c, termsToHighlight, 'keyword')
                                  : c}
                              </p>
                            ))}
                            {sub.bulletPoints.length > 0 && (
                              <ul className="space-y-1.5 pt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                                {sub.bulletPoints.map((bp, idx) => (
                                  <li key={idx} className="flex gap-2">
                                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                                    <span>
                                      {termsToHighlight.length > 0
                                        ? highlightMatches(bp, termsToHighlight, 'keyword')
                                        : bp}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {sec.keyTerms && sec.keyTerms.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Từ khóa mục này:
                      </span>
                      {sec.keyTerms.map((term, idx) => (
                        <span
                          key={idx}
                          className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                        >
                          {term}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Thuật ngữ trọng tâm & Điểm chốt chương */}
      <div className="grid gap-5 lg:grid-cols-2">
        {chapter.keyTerms.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
            <div className="mb-3 flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <h3 className="font-serif text-base font-bold text-slate-900 dark:text-slate-100">
                Thuật ngữ & Khái niệm chương
              </h3>
            </div>
            <div className="space-y-2.5">
              {chapter.keyTerms.map((kt, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-indigo-800 dark:text-indigo-300">
                      {kt.term}
                    </span>
                    {kt.sectionId && (
                      <button
                        type="button"
                        onClick={() => scrollToSection(kt.sectionId!)}
                        className="cursor-pointer text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        Đến mục
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {kt.definition}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {chapter.keyTakeaways.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
            <div className="mb-3 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <h3 className="font-serif text-base font-bold text-slate-900 dark:text-slate-100">
                Điểm chốt cần nhớ
              </h3>
            </div>
            <ul className="space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {chapter.keyTakeaways.map((item, idx) => (
                <li
                  key={idx}
                  className="flex gap-2.5 rounded-xl bg-emerald-50/60 p-3 dark:bg-emerald-950/30"
                >
                  <BookMarked
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {/* Ghi chú cá nhân theo chương */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <NotebookPen className="h-5 w-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <label
              htmlFor={`chapter-note-${chapter.id}`}
              className="font-serif text-base font-bold text-slate-900 dark:text-slate-100"
            >
              Ghi chú cá nhân — Chương {chapter.roman}
            </label>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Tự động lưu trên trình duyệt
          </span>
        </div>
        <textarea
          id={`chapter-note-${chapter.id}`}
          rows={4}
          value={noteValue}
          onChange={(e) => setChapterNote(chapter.id, e.target.value)}
          placeholder="Ghi lại ý cần chú ý, mẹo nhớ hoặc câu hỏi còn phân vân của bạn cho chương này..."
          className="mt-2 w-full rounded-xl border border-slate-300 bg-slate-50/60 p-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
        />
      </section>
    </div>
  );
}
