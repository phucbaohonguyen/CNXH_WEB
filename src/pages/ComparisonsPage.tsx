import { useEffect, useMemo, useState } from 'react';
import { BookOpen, GitCompare, Lightbulb, Search, X } from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import { comparisonData, theoryData } from '../utils/data';
import { highlightMatches, matchesVietnamese } from '../utils/vietnamese';

interface ComparisonsPageProps {
  params: Record<string, string>;
  onNavigate: (hash: string) => void;
}

export function ComparisonsPage({ params, onNavigate }: ComparisonsPageProps) {
  const [searchQuery, setSearchQuery] = useState(params.q ?? '');
  const [selectedChapter, setSelectedChapter] = useState(params.chapter ?? 'all');

  useEffect(() => {
    if (params.q !== undefined) setSearchQuery(params.q);
    if (params.chapter !== undefined) setSelectedChapter(params.chapter);
  }, [params.q, params.chapter]);

  const chapterOptions = useMemo(() => {
    if (theoryData.chapters.length > 0) {
      return theoryData.chapters.map((c) => ({
        id: c.id,
        label: `Chương ${c.roman}: ${c.shortTitle || c.title}`,
      }));
    }
    const ids = Array.from(
      new Set(comparisonData.matrices.flatMap((m) => m.chapterIds))
    );
    return ids.map((id) => ({ id, label: id }));
  }, []);

  const filteredMatrices = useMemo(() => {
    return comparisonData.matrices.filter((mat) => {
      if (selectedChapter !== 'all' && !mat.chapterIds.includes(selectedChapter)) {
        return false;
      }
      if (!searchQuery.trim()) return true;
      const hay = [
        mat.title,
        mat.subtitle,
        mat.takeaway,
        ...mat.columns,
        ...mat.rows.flatMap((r) => [r.criterion, ...r.values]),
      ].join(' ');
      return matchesVietnamese(hay, searchQuery);
    });
  }, [searchQuery, selectedChapter]);

  if (comparisonData.matrices.length === 0) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <EmptyState
          icon={GitCompare}
          title="Chưa có dữ liệu bảng so sánh"
          description="Hệ thống đang chờ các ma trận so sánh từ src/data/comparisons.json."
          actionLabel="Quay về Tổng quan"
          onAction={() => onNavigate('#/')}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-indigo-600 uppercase dark:text-indigo-400">
              <GitCompare className="h-4 w-4" aria-hidden="true" />
              <span>Đối chiếu khái niệm & phạm trù</span>
            </div>
            <h1 className="mt-1 font-serif text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100">
              Bảng so sánh trọng tâm CNXHKH
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Phân biệt rạch ròi các cặp khái niệm dễ nhầm lẫn trong đề thi trắc nghiệm và tự luận.
            </p>
          </div>
          <span className="rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            {filteredMatrices.length} / {comparisonData.matrices.length} bảng so sánh
          </span>
        </div>

        {/* Bộ lọc */}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Lọc bảng so sánh theo từ khóa (hỗ trợ không dấu)..."
              aria-label="Lọc bảng so sánh theo từ khóa"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-9 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Xóa bộ lọc tìm kiếm"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <select
            value={selectedChapter}
            onChange={(e) => setSelectedChapter(e.target.value)}
            aria-label="Lọc theo chương"
            className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none sm:w-72 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:focus:bg-slate-900"
          >
            <option value="all">Tất cả các chương</option>
            {chapterOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {filteredMatrices.length === 0 ? (
        <EmptyState
          icon={Search}
          title="Không tìm thấy bảng so sánh phù hợp"
          description="Thử xóa từ khóa hoặc chọn lại bộ lọc 'Tất cả các chương'."
          actionLabel="Đặt lại bộ lọc"
          onAction={() => {
            setSearchQuery('');
            setSelectedChapter('all');
          }}
        />
      ) : (
        <div className="space-y-6">
          {filteredMatrices.map((mat) => {
            const expectedValueCount = mat.rows[0]?.values.length ?? 0;
            const includesCriterionHeader =
              expectedValueCount > 0 && mat.columns.length === expectedValueCount + 1;
            const criterionHeader = includesCriterionHeader
              ? mat.columns[0]
              : 'Tiêu chí so sánh';
            const valueColumns = includesCriterionHeader
              ? mat.columns.slice(1)
              : mat.columns;

            return (
            <article
              key={mat.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900/70"
            >
              <div className="border-b border-slate-100 px-6 py-4 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-100">
                    {searchQuery.trim()
                      ? highlightMatches(mat.title, searchQuery, 'search')
                      : mat.title}
                  </h2>
                  <div className="flex flex-wrap gap-1.5">
                    {mat.chapterIds.map((cid) => (
                      <button
                        key={cid}
                        type="button"
                        onClick={() =>
                          onNavigate(`#/ly-thuyet/${encodeURIComponent(cid)}?tab=sys`)
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-indigo-950 dark:hover:text-indigo-300"
                      >
                        <BookOpen className="h-3 w-3" aria-hidden="true" />
                        <span>{cid}</span>
                      </button>
                    ))}
                  </div>
                </div>
                {mat.subtitle && (
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {searchQuery.trim()
                      ? highlightMatches(mat.subtitle, searchQuery, 'search')
                      : mat.subtitle}
                  </p>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60">
                      <th
                        scope="col"
                        className="sticky left-0 z-10 w-48 border-r border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold tracking-wide text-slate-600 uppercase dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                      >
                        {searchQuery.trim()
                          ? highlightMatches(criterionHeader, searchQuery, 'search')
                          : criterionHeader}
                      </th>
                      {valueColumns.map((col, idx) => (
                        <th
                          key={idx}
                          scope="col"
                          className="px-4 py-3 text-xs font-bold tracking-wide text-indigo-800 uppercase dark:text-indigo-300"
                        >
                          {searchQuery.trim()
                            ? highlightMatches(col, searchQuery, 'search')
                            : col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {mat.rows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <th
                          scope="row"
                          className="sticky left-0 z-10 border-r border-slate-200 bg-white px-4 py-3.5 align-top font-semibold text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                        >
                          {searchQuery.trim()
                            ? highlightMatches(row.criterion, searchQuery, 'search')
                            : row.criterion}
                        </th>
                        {row.values.map((val, vIdx) => (
                          <td
                            key={vIdx}
                            className="px-4 py-3.5 align-top leading-relaxed text-slate-700 dark:text-slate-300"
                          >
                            {searchQuery.trim()
                              ? highlightMatches(val, searchQuery, 'search')
                              : val}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {(mat.takeaway || mat.sourceRef) && (
                <div className="border-t border-slate-100 bg-amber-50/50 px-6 py-3.5 dark:border-slate-800 dark:bg-amber-950/20">
                  {mat.takeaway && (
                    <div className="flex items-start gap-2 text-sm text-amber-950 dark:text-amber-100">
                      <Lightbulb
                        className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                        aria-hidden="true"
                      />
                      <p>
                        <span className="font-bold">Ghi nhớ cốt lõi: </span>
                        {searchQuery.trim()
                          ? highlightMatches(mat.takeaway, searchQuery, 'search')
                          : mat.takeaway}
                      </p>
                    </div>
                  )}
                  {mat.sourceRef && (
                    <p className="mt-1.5 pl-6 text-xs text-slate-500 dark:text-slate-400">
                      Nguồn tham chiếu: {mat.sourceRef}
                    </p>
                  )}
                </div>
              )}
            </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
