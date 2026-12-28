import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckSquare,
  FileCheck2,
  GitCompare,
  Layers,
  Search,
  X,
} from 'lucide-react';
import type { LogicTreeNode } from '../types/study';
import {
  comparisonData,
  finalExamsData,
  quizData,
  systematizationData,
  theoryData,
} from '../utils/data';
import { highlightMatches, matchesVietnamese } from '../utils/vietnamese';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (hash: string) => void;
}

interface SearchHit {
  id: string;
  group: 'systematization' | 'theory' | 'comparisons' | 'finalExams' | 'quiz';
  title: string;
  snippet: string;
  badge: string;
  hash: string;
}

function flattenLogicTree(
  node: LogicTreeNode,
  chapterId: string,
  roman: string,
  out: { id: string; title: string; snippet: string; badge: string; hash: string }[]
) {
  const text = [node.label, node.summary ?? ''].join(' ').trim();
  if (text) {
    out.push({
      id: `sys-tree-${chapterId}-${node.id}`,
      title: node.label,
      snippet: node.summary ?? `Thuộc sơ đồ cây kiến thức Chương ${roman}`,
      badge: `Chương ${roman} · Sơ đồ cây`,
      hash: `#/ly-thuyet/${encodeURIComponent(chapterId)}?tab=sys&node=${encodeURIComponent(node.id)}`,
    });
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      flattenLogicTree(child, chapterId, roman, out);
    }
  }
}

export function SearchModal({ open, onClose, onNavigate }: SearchModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [query, setQuery] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      setTimeout(() => inputRef.current?.focus(), 20);
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim();
    if (!q) {
      return {
        systematization: [] as SearchHit[],
        theory: [] as SearchHit[],
        comparisons: [] as SearchHit[],
        finalExams: [] as SearchHit[],
        quiz: [] as SearchHit[],
      };
    }

    const sysHits: SearchHit[] = [];
    for (const ch of systematizationData.chapters) {
      if (ch.logicTree) {
        const treeItems: {
          id: string;
          title: string;
          snippet: string;
          badge: string;
          hash: string;
        }[] = [];
        flattenLogicTree(ch.logicTree, ch.chapterId, ch.roman, treeItems);
        for (const item of treeItems) {
          if (matchesVietnamese(`${item.title} ${item.snippet}`, q)) {
            sysHits.push({ ...item, group: 'systematization' });
          }
        }
      }

      for (const step of ch.coreFlow ?? []) {
        const hay = `${step.stageLabel} ${step.title} ${step.points.join(' ')} ${step.highlight ?? ''}`;
        if (matchesVietnamese(hay, q)) {
          sysHits.push({
            id: `sys-flow-${ch.chapterId}-${step.stage}`,
            group: 'systematization',
            title: `${step.stageLabel}: ${step.title}`,
            snippet: step.highlight || step.points[0] || '',
            badge: `Chương ${ch.roman} · Chuỗi logic`,
            hash: `#/ly-thuyet/${encodeURIComponent(ch.chapterId)}?tab=sys`,
          });
        }
      }

      for (const ms of ch.milestones ?? []) {
        const hay = `${ms.year} ${ms.event} ${ms.author ?? ''} ${ms.work ?? ''} ${ms.significance}`;
        if (matchesVietnamese(hay, q)) {
          sysHits.push({
            id: `sys-ms-${ch.chapterId}-${ms.id}`,
            group: 'systematization',
            title: `${ms.year} — ${ms.event}`,
            snippet: ms.significance,
            badge: `Chương ${ch.roman} · Mốc lịch sử`,
            hash: `#/ly-thuyet/${encodeURIComponent(ch.chapterId)}?tab=sys`,
          });
        }
      }

      if (ch.cheatSheet) {
        for (const def of ch.cheatSheet.coreDefinitions ?? []) {
          if (matchesVietnamese(`${def.term} ${def.brief}`, q)) {
            sysHits.push({
              id: `sys-def-${ch.chapterId}-${def.term}`,
              group: 'systematization',
              title: def.term,
              snippet: def.brief,
              badge: `Chương ${ch.roman} · Tóm tắt 1 trang`,
              hash: `#/ly-thuyet/${encodeURIComponent(ch.chapterId)}?tab=sys`,
            });
          }
        }
      }
    }

    const theoryHits: SearchHit[] = [];
    for (const ch of theoryData.chapters) {
      for (const sec of ch.sections ?? []) {
        const hay = [
          sec.code,
          sec.title,
          sec.summary,
          ...(sec.content ?? []),
          ...(sec.bulletPoints ?? []),
          ...(sec.keyTerms ?? []),
        ].join(' ');
        if (matchesVietnamese(hay, q)) {
          theoryHits.push({
            id: `theory-sec-${ch.id}-${sec.id}`,
            group: 'theory',
            title: `${sec.code ? `${sec.code}. ` : ''}${sec.title}`,
            snippet: sec.summary || sec.content[0] || sec.bulletPoints[0] || '',
            badge: `Chương ${ch.roman} · Lý thuyết`,
            hash: `#/ly-thuyet/${encodeURIComponent(ch.id)}?tab=detail&section=${encodeURIComponent(sec.id)}`,
          });
        }
      }
      for (const kt of ch.keyTerms ?? []) {
        if (matchesVietnamese(`${kt.term} ${kt.definition}`, q)) {
          theoryHits.push({
            id: `theory-kt-${ch.id}-${kt.term}`,
            group: 'theory',
            title: `Thuật ngữ: ${kt.term}`,
            snippet: kt.definition,
            badge: `Chương ${ch.roman} · Từ khóa`,
            hash: `#/ly-thuyet/${encodeURIComponent(ch.id)}?tab=detail${kt.sectionId ? `&section=${encodeURIComponent(kt.sectionId)}` : ''}`,
          });
        }
      }
    }

    const compHits: SearchHit[] = [];
    for (const mat of comparisonData.matrices) {
      const hay = [
        mat.title,
        mat.subtitle,
        mat.takeaway,
        ...mat.columns,
        ...mat.rows.flatMap((r) => [r.criterion, ...r.values]),
      ].join(' ');
      if (matchesVietnamese(hay, q)) {
        compHits.push({
          id: `comp-${mat.id}`,
          group: 'comparisons',
          title: mat.title,
          snippet: mat.takeaway || mat.subtitle,
          badge: 'Bảng so sánh',
          hash: `#/so-sanh?q=${encodeURIComponent(q)}`,
        });
      }
    }

    const finalExamHits: SearchHit[] = [];
    for (const exam of finalExamsData.exams) {
      for (const question of exam.questions) {
        const hay = [
          exam.code,
          exam.title,
          question.question,
          question.options.A,
          question.options.B,
          question.options.C,
          question.options.D,
          question.explanation,
          ...(question.keywords ?? []),
        ].join(' ');
        if (matchesVietnamese(hay, q)) {
          finalExamHits.push({
            id: `final-${question.id}`,
            group: 'finalExams',
            title: question.question,
            snippet: question.explanation,
            badge: `Đề CK ${exam.code} · Câu ${question.number}`,
            hash: `#/de-thi-ck/${encodeURIComponent(exam.id)}?q=${question.number}`,
          });
        }
      }
    }

    const quizHits: SearchHit[] = [];
    for (const question of quizData.questions) {
      const hay = [
        question.question,
        question.options.A,
        question.options.B,
        question.options.C,
        question.options.D,
        question.explanation,
        ...(question.keywords ?? []),
      ].join(' ');
      if (matchesVietnamese(hay, q)) {
        quizHits.push({
          id: `quiz-${question.id}`,
          group: 'quiz',
          title: question.question,
          snippet: question.explanation || `Chương ${question.chapterNumber} · Câu ${question.indexInChapter}`,
          badge: `Chương ${question.chapterNumber} · Trắc nghiệm`,
          hash: `#/trac-nghiem?mode=practice&chapter=${encodeURIComponent(question.chapterId)}&qid=${encodeURIComponent(question.id)}`,
        });
      }
    }

    return {
      systematization: sysHits.slice(0, 8),
      theory: theoryHits.slice(0, 8),
      comparisons: compHits.slice(0, 6),
      finalExams: finalExamHits.slice(0, 8),
      quiz: quizHits.slice(0, 8),
    };
  }, [query]);

  const totalHits =
    results.systematization.length +
    results.theory.length +
    results.comparisons.length +
    results.finalExams.length +
    results.quiz.length;

  const handleSelect = (hash: string) => {
    onClose();
    onNavigate(hash);
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) {
      onClose();
    }
  };

  const groups: {
    key: keyof typeof results;
    label: string;
    icon: typeof Layers;
    items: SearchHit[];
  }[] = [
    {
      key: 'systematization',
      label: 'Hệ thống hóa kiến thức',
      icon: Layers,
      items: results.systematization,
    },
    {
      key: 'theory',
      label: 'Lý thuyết chi tiết & Thuật ngữ',
      icon: BookOpen,
      items: results.theory,
    },
    {
      key: 'comparisons',
      label: 'Bảng so sánh',
      icon: GitCompare,
      items: results.comparisons,
    },
    {
      key: 'finalExams',
      label: 'Đề thi cuối kỳ (CK)',
      icon: FileCheck2,
      items: results.finalExams,
    },
    {
      key: 'quiz',
      label: 'Ngân hàng câu hỏi trắc nghiệm',
      icon: CheckSquare,
      items: results.quiz,
    },
  ];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={handleBackdropClick}
      className="m-auto mt-14 w-[min(94vw,46rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
    >
      <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
        <Search className="h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
        <label htmlFor="global-search-input" id={titleId} className="sr-only">
          Tìm kiếm toàn trang không phân biệt dấu tiếng Việt
        </label>
        <input
          id="global-search-input"
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              onClose();
            }
          }}
          placeholder="Nhập từ khóa (không cần gõ dấu, ví dụ: su menh lich su, dan chu xa hoi chu nghia)..."
          className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Xóa từ khóa tìm kiếm"
            className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng tìm kiếm"
          className="cursor-pointer rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          Esc
        </button>
      </div>

      <div className="max-h-[68vh] overflow-y-auto p-4">
        {!query.trim() ? (
          <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            <p className="font-medium text-slate-700 dark:text-slate-300">
              Tìm kiếm nhanh trên toàn bộ học liệu CNXHKH
            </p>
            <p className="mt-1">
              Hỗ trợ tìm kiếm không dấu tiếng Việt qua Sơ đồ cây, Lý thuyết, Bảng so sánh và Trắc nghiệm.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {['Sứ mệnh lịch sử', 'Thời kỳ quá độ', 'Dân chủ XHCN', 'Liên minh giai cấp'].map(
                (sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setQuery(sample)}
                    className="cursor-pointer rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/60"
                  >
                    {sample}
                  </button>
                )
              )}
            </div>
          </div>
        ) : totalHits === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Không tìm thấy kết quả nào khớp với “{query}”. Hãy thử từ khóa ngắn gọn hơn.
          </div>
        ) : (
          <div className="space-y-5">
            {groups.map((group) => {
              if (group.items.length === 0) return null;
              const Icon = group.icon;
              return (
                <section key={group.key}>
                  <div className="mb-2 flex items-center gap-2 text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{group.label}</span>
                    <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {group.items.length}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {group.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelect(item.hash)}
                        className="group flex w-full cursor-pointer items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 text-left transition hover:border-indigo-300 hover:bg-indigo-50/60 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/40"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-indigo-300 dark:ring-slate-700">
                              {item.badge}
                            </span>
                          </div>
                          <p className="mt-1.5 line-clamp-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {highlightMatches(item.title, query, 'search')}
                          </p>
                          {item.snippet && (
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                              {highlightMatches(item.snippet, query, 'search')}
                            </p>
                          )}
                        </div>
                        <ArrowRight
                          className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-indigo-600 dark:group-hover:text-indigo-400"
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </dialog>
  );
}
