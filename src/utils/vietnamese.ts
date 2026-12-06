import React from 'react';

interface NormMap {
  normalized: string;
  /** Original UTF-16 start index in source text for each char in `normalized` */
  origStarts: number[];
  /** Original UTF-16 exclusive end index in source text for each char in `normalized` */
  origEnds: number[];
}

function buildNormMap(text: string): NormMap {
  const normChars: string[] = [];
  const origStarts: number[] = [];
  const origEnds: number[] = [];

  for (let i = 0; i < text.length; ) {
    const codePoint = text.codePointAt(i);
    if (codePoint === undefined) break;
    const charLen = codePoint > 0xffff ? 2 : 1;
    const rawChar = text.slice(i, i + charLen);
    const norm = rawChar
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase();

    for (let j = 0; j < norm.length; j += 1) {
      normChars.push(norm[j]);
      origStarts.push(i);
      origEnds.push(i + charLen);
    }

    i += charLen;
  }

  return {
    normalized: normChars.join(''),
    origStarts,
    origEnds,
  };
}

/**
 * Chuẩn hóa chuỗi tiếng Việt: bỏ dấu thanh & dấu phụ, chuyển đ/Đ -> d, viết thường.
 */
export function normalizeVietnamese(str: string): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();
}

/**
 * Kiểm tra chuỗi `haystack` có khớp truy vấn `query` theo chế độ không phân biệt dấu tiếng Việt.
 */
export function matchesVietnamese(haystack: string, query: string): boolean {
  const normQuery = normalizeVietnamese(query).trim();
  if (!normQuery) return true;
  const normHaystack = normalizeVietnamese(haystack);
  if (normHaystack.includes(normQuery)) return true;

  const tokens = normQuery.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    return tokens.every((token) => normHaystack.includes(token));
  }
  return false;
}

interface Range {
  start: number;
  end: number;
}

function mergeRanges(ranges: Range[]): Range[] {
  if (ranges.length === 0) return [];
  const sorted = [...ranges].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: Range[] = [sorted[0]];
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr.start <= prev.end) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

/**
 * Đánh dấu an toàn các từ khóa/cụm từ tìm kiếm bằng ReactNode[], tuyệt đối không dùng dangerouslySetInnerHTML.
 */
export function highlightMatches(
  text: string,
  queryOrKeywords: string | string[],
  variant: 'search' | 'keyword' = 'search'
): React.ReactNode[] {
  if (!text) return [''];

  const rawTerms = Array.isArray(queryOrKeywords)
    ? queryOrKeywords
    : [queryOrKeywords];

  const cleanTerms = Array.from(
    new Set(
      rawTerms
        .map((t) => normalizeVietnamese(t).trim())
        .filter((t) => t.length >= 2)
    )
  );

  if (cleanTerms.length === 0) {
    return [text];
  }

  const { normalized, origStarts, origEnds } = buildNormMap(text);
  const ranges: Range[] = [];

  for (const term of cleanTerms) {
    let fromIndex = 0;
    while (fromIndex < normalized.length) {
      const idx = normalized.indexOf(term, fromIndex);
      if (idx === -1) break;
      const startOrig = origStarts[idx];
      const endOrig = origEnds[idx + term.length - 1];
      if (startOrig !== undefined && endOrig !== undefined && endOrig > startOrig) {
        ranges.push({ start: startOrig, end: endOrig });
      }
      fromIndex = idx + Math.max(1, term.length);
    }

    // Nếu là cụm từ tìm kiếm gồm nhiều từ mà không khớp nguyên cụm, highlight từng token >= 2 ký tự
    if (variant === 'search' && term.includes(' ')) {
      const tokens = term.split(/\s+/).filter((t) => t.length >= 2);
      for (const token of tokens) {
        let tokIdxFrom = 0;
        while (tokIdxFrom < normalized.length) {
          const idx = normalized.indexOf(token, tokIdxFrom);
          if (idx === -1) break;
          const startOrig = origStarts[idx];
          const endOrig = origEnds[idx + token.length - 1];
          if (startOrig !== undefined && endOrig !== undefined && endOrig > startOrig) {
            ranges.push({ start: startOrig, end: endOrig });
          }
          tokIdxFrom = idx + token.length;
        }
      }
    }
  }

  if (ranges.length === 0) {
    return [text];
  }

  const merged = mergeRanges(ranges);
  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  const markClass =
    variant === 'keyword'
      ? 'rounded bg-indigo-100 px-1 py-0.5 font-semibold text-indigo-900 underline decoration-indigo-400/70 decoration-2 underline-offset-2 dark:bg-indigo-950/70 dark:text-indigo-200 dark:decoration-indigo-500'
      : 'rounded bg-amber-200/80 px-0.5 font-medium text-slate-950 dark:bg-amber-500/30 dark:text-amber-100';

  merged.forEach((range, idx) => {
    if (range.start > cursor) {
      nodes.push(text.slice(cursor, range.start));
    }
    nodes.push(
      React.createElement(
        'mark',
        { key: `hl-${idx}-${range.start}`, className: markClass },
        text.slice(range.start, range.end)
      )
    );
    cursor = range.end;
  });

  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }

  return nodes;
}
