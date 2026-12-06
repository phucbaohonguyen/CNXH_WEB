import { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  GitBranch,
} from 'lucide-react';
import type { LogicTreeLevel, LogicTreeNode } from '../../types/study';

interface LogicTreeViewProps {
  rootNode: LogicTreeNode;
  focusedNodeId?: string;
  onJumpToSection: (sectionId: string) => void;
}

const LEVEL_STYLES: Record<
  LogicTreeLevel,
  { label: string; badgeClass: string; cardBorder: string }
> = {
  chapter: {
    label: 'Chương',
    badgeClass:
      'bg-indigo-700 text-white dark:bg-indigo-600 dark:text-white',
    cardBorder: 'border-indigo-300 bg-indigo-50/50 dark:border-indigo-800 dark:bg-indigo-950/30',
  },
  pillar: {
    label: 'Trụ cột',
    badgeClass:
      'bg-sky-100 text-sky-800 ring-1 ring-sky-200 dark:bg-sky-950 dark:text-sky-300 dark:ring-sky-800',
    cardBorder: 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900',
  },
  argument: {
    label: 'Luận điểm',
    badgeClass:
      'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:ring-emerald-800',
    cardBorder: 'border-slate-200/80 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/70',
  },
  evidence: {
    label: 'Dẫn chứng',
    badgeClass:
      'bg-amber-100 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:ring-amber-800',
    cardBorder: 'border-slate-200/60 bg-white dark:border-slate-800 dark:bg-slate-950/50',
  },
};

function collectAllExpandableIds(node: LogicTreeNode, out: Set<string>) {
  if (node.children && node.children.length > 0) {
    out.add(node.id);
    for (const child of node.children) {
      collectAllExpandableIds(child, out);
    }
  }
}

function findAncestorIds(
  node: LogicTreeNode,
  targetId: string,
  ancestors: string[] = []
): string[] | null {
  if (node.id === targetId) return ancestors;
  for (const child of node.children ?? []) {
    const found = findAncestorIds(child, targetId, [...ancestors, node.id]);
    if (found) return found;
  }
  return null;
}

export function LogicTreeView({
  rootNode,
  focusedNodeId,
  onJumpToSection,
}: LogicTreeViewProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
    const initial = new Set<string>([rootNode.id]);
    for (const child of rootNode.children ?? []) {
      initial.add(child.id);
    }
    return initial;
  });

  useEffect(() => {
    const next = new Set<string>([rootNode.id]);
    for (const child of rootNode.children ?? []) {
      next.add(child.id);
    }
    if (focusedNodeId) {
      const ancestors = findAncestorIds(rootNode, focusedNodeId);
      if (ancestors) {
        ancestors.forEach((id) => next.add(id));
        next.add(focusedNodeId);
      }
    }
    setExpandedIds(next);
  }, [rootNode, focusedNodeId]);

  useEffect(() => {
    if (!focusedNodeId) return;
    const timer = setTimeout(() => {
      const el = document.getElementById(`logic-node-${focusedNodeId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
    return () => clearTimeout(timer);
  }, [focusedNodeId]);

  const toggleNode = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const expandAll = () => {
    const all = new Set<string>();
    collectAllExpandableIds(rootNode, all);
    setExpandedIds(all);
  };

  const collapseAll = () => {
    setExpandedIds(new Set([rootNode.id]));
  };

  const renderNode = (node: LogicTreeNode, depth: number) => {
    const hasChildren = Boolean(node.children && node.children.length > 0);
    const isExpanded = expandedIds.has(node.id);
    const style = LEVEL_STYLES[node.level] ?? LEVEL_STYLES.argument;
    const isFocused = focusedNodeId === node.id;

    return (
      <div
        key={node.id}
        id={`logic-node-${node.id}`}
        className={depth > 0 ? 'relative mt-2.5 pl-4 sm:pl-6' : ''}
      >
        {depth > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-0 bottom-0 left-1.5 w-px bg-slate-200 sm:left-2.5 dark:bg-slate-800"
          />
        )}
        <div
          className={`rounded-xl border p-3.5 transition ${style.cardBorder} ${
            isFocused
              ? 'ring-2 ring-indigo-500 ring-offset-2 dark:ring-offset-slate-950'
              : ''
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-start gap-2">
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() => toggleNode(node.id)}
                  aria-expanded={isExpanded}
                  aria-label={isExpanded ? `Thu gọn ${node.label}` : `Mở rộng ${node.label}`}
                  className="mt-0.5 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  {isExpanded ? (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              ) : (
                <span
                  aria-hidden="true"
                  className="mt-2 ml-2 h-2 w-2 shrink-0 rounded-full bg-slate-300 dark:bg-slate-600"
                />
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase ${style.badgeClass}`}
                  >
                    {style.label}
                  </span>
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {node.label}
                  </span>
                </div>
                {node.summary && (
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {node.summary}
                  </p>
                )}
              </div>
            </div>

            {node.relatedSectionId && (
              <button
                type="button"
                onClick={() => onJumpToSection(node.relatedSectionId!)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/70"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Xem lý thuyết</span>
              </button>
            )}
          </div>
        </div>

        {hasChildren && isExpanded && (
          <div className="mt-1">
            {node.children!.map((child) => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            <GitBranch className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-serif text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
              Sơ đồ cây kiến thức (Logic Tree)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cấu trúc phân cấp từ Chương → Trụ cột → Luận điểm → Dẫn chứng
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={expandAll}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ChevronsUpDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mở rộng tất cả</span>
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ChevronsDownUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thu gọn tất cả</span>
          </button>
        </div>
      </div>

      {renderNode(rootNode, 0)}
    </section>
  );
}
