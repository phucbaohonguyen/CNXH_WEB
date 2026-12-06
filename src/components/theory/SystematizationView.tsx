import { useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  CalendarClock,
  Check,
  Copy,
  FileText,
  Printer,
  Route,
  Sparkles,
} from 'lucide-react';
import type { ChapterSystematization, CoreFlowStage } from '../../types/study';
import { LogicTreeView } from './LogicTreeView';

interface SystematizationViewProps {
  chapter: ChapterSystematization;
  focusedNodeId?: string;
  onJumpToSection: (sectionId: string) => void;
}

const STAGE_STYLE: Record<
  CoreFlowStage,
  { badge: string; accent: string }
> = {
  origin: {
    badge: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
    accent: 'border-t-sky-500',
  },
  essence: {
    badge: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300',
    accent: 'border-t-indigo-600',
  },
  characteristics: {
    badge: 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300',
    accent: 'border-t-violet-500',
  },
  role: {
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
    accent: 'border-t-emerald-500',
  },
  vietnam: {
    badge: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
    accent: 'border-t-rose-600',
  },
};

export function SystematizationView({
  chapter,
  focusedNodeId,
  onJumpToSection,
}: SystematizationViewProps) {
  const [copied, setCopied] = useState(false);

  const buildPlainCheatSheet = () => {
    const cs = chapter.cheatSheet;
    const lines: string[] = [
      `CHƯƠNG ${chapter.roman}: ${chapter.title.toUpperCase()}`,
      '',
      `LUẬN ĐIỂM TRUNG TÂM: ${cs.coreThesis}`,
      '',
      `TỪ KHÓA BẮT BUỘC NHỚ: ${cs.mustMemorizeKeywords.join(' | ')}`,
      '',
      'ĐỊNH NGHĨA CỐT LÕI:',
      ...cs.coreDefinitions.map((d) => `- ${d.term}: ${d.brief}`),
      '',
      'Ý CHÍNH CẦN NẮM:',
      ...cs.quickBullets.map((b) => `• ${b}`),
      '',
      'TRỌNG TÂM ÔN THI:',
      ...cs.examFocus.map((e) => `★ ${e}`),
    ];
    return lines.join('\n');
  };

  const handleCopyCheatSheet = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainCheatSheet());
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback khi trình duyệt không hỗ trợ Clipboard API
      setCopied(false);
    }
  };

  const handlePrint = () => {
    try {
      window.print();
    } catch {
      // Bỏ qua lỗi in nếu trình duyệt chặn
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Sơ đồ cây kiến thức */}
      {chapter.logicTree && (
        <LogicTreeView
          rootNode={chapter.logicTree}
          focusedNodeId={focusedNodeId}
          onJumpToSection={onJumpToSection}
        />
      )}

      {/* 2. Chuỗi logic chương (Core Flow) */}
      {chapter.coreFlow && chapter.coreFlow.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <Route className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-serif text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                Chuỗi logic chương (5 bước nắm bản chất)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Nguồn gốc / Điều kiện → Bản chất → Đặc điểm → Vai trò / Ý nghĩa → Liên hệ Việt Nam
              </p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
            {chapter.coreFlow.map((step, index) => {
              const style = STAGE_STYLE[step.stage] ?? STAGE_STYLE.essence;
              return (
                <div
                  key={`${step.stage}-${index}`}
                  className={`relative flex flex-col justify-between rounded-xl border border-slate-200 border-t-4 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900 ${style.accent}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${style.badge}`}
                      >
                        Bước {index + 1} · {step.stageLabel}
                      </span>
                      {index < chapter.coreFlow.length - 1 && (
                        <ArrowRight
                          className="hidden h-4 w-4 text-slate-400 xl:block"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <h4 className="mt-2.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                      {step.title}
                    </h4>
                    <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {step.points.map((pt, idx) => (
                        <li key={idx} className="flex gap-1.5">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400 dark:bg-slate-500" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  {step.highlight && (
                    <div className="mt-3 rounded-lg border border-indigo-200/70 bg-indigo-50/80 px-2.5 py-2 text-xs font-medium text-indigo-900 dark:border-indigo-900/70 dark:bg-indigo-950/50 dark:text-indigo-200">
                      {step.highlight}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Mốc lịch sử & Tác phẩm trọng tâm */}
      {chapter.milestones && chapter.milestones.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
              <CalendarClock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-serif text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                Mốc lịch sử & Tác phẩm trọng tâm
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Trình tự thời gian, tác giả kinh điển, văn kiện và ý nghĩa lý luận – thực tiễn
              </p>
            </div>
          </div>

          <div className="relative space-y-3 pl-5 before:absolute before:top-2 before:bottom-2 before:left-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
            {chapter.milestones.map((ms) => (
              <div
                key={ms.id}
                className="relative rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <span
                  aria-hidden="true"
                  className="absolute top-5 -left-[19px] h-3 w-3 rounded-full border-2 border-white bg-amber-500 dark:border-slate-900"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                    {ms.year}
                  </span>
                  {ms.author && (
                    <span className="rounded-lg bg-slate-200/80 px-2 py-0.5 text-xs font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                      {ms.author}
                    </span>
                  )}
                  {ms.work && (
                    <span className="rounded-lg bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-800">
                      {ms.work}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  {ms.event}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {ms.significance}
                </p>
                {ms.sourceRef && (
                  <p className="mt-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Nguồn: {ms.sourceRef}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Tóm tắt cốt lõi 1 trang (Cheat Sheet) */}
      {chapter.cheatSheet && (
        <section className="print-only-sheet rounded-2xl border border-indigo-200 bg-gradient-to-br from-white to-indigo-50/40 p-5 shadow-xs dark:border-indigo-900/70 dark:from-slate-900 dark:to-indigo-950/20">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100 pb-4 dark:border-indigo-900/60">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-serif text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                  Tóm tắt cốt lõi 1 trang — Chương {chapter.roman}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tổng hợp cô đọng phục vụ ôn tập nhanh trước giờ thi
                </p>
              </div>
            </div>

            <div className="no-print flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCheatSheet}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span className="text-emerald-700 dark:text-emerald-400">Đã sao chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sao chép nhanh</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>In tóm tắt</span>
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border border-indigo-200 bg-white/90 p-4 dark:border-indigo-900/70 dark:bg-slate-900/90">
              <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-indigo-700 uppercase dark:text-indigo-300">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Luận điểm trung tâm</span>
              </div>
              <p className="mt-1.5 text-sm font-semibold leading-relaxed text-slate-900 dark:text-slate-100">
                {chapter.cheatSheet.coreThesis}
              </p>
            </div>

            {chapter.cheatSheet.mustMemorizeKeywords.length > 0 && (
              <div>
                <h4 className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                  Từ khóa bắt buộc nhớ
                </h4>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {chapter.cheatSheet.mustMemorizeKeywords.map((kw, i) => (
                    <span
                      key={i}
                      className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-4 lg:grid-cols-2">
              {chapter.cheatSheet.coreDefinitions.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <h4 className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                    Định nghĩa & Khái niệm cốt lõi
                  </h4>
                  <dl className="mt-2.5 space-y-2.5">
                    {chapter.cheatSheet.coreDefinitions.map((def, i) => (
                      <div key={i} className="border-b border-slate-100 pb-2 last:border-none last:pb-0 dark:border-slate-800">
                        <dt className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {def.term}
                        </dt>
                        <dd className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {def.brief}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              <div className="space-y-4">
                {chapter.cheatSheet.quickBullets.length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <h4 className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                      Ý chính ghi nhớ nhanh
                    </h4>
                    <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {chapter.cheatSheet.quickBullets.map((b, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600 dark:bg-indigo-400" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {chapter.cheatSheet.examFocus.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/70 dark:bg-amber-950/30">
                    <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-amber-800 uppercase dark:text-amber-300">
                      <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                      <span>Trọng tâm hay ra thi</span>
                    </div>
                    <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-amber-950 dark:text-amber-100">
                      {chapter.cheatSheet.examFocus.map((item, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="font-bold">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
