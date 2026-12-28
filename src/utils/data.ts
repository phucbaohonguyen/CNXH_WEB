import rawComparisons from '../data/comparisons.json';
import rawFinalExams from '../data/finalExams.json';
import rawGraph from '../data/graph.json';
import rawQuizzes from '../data/quizzes.json';
import rawSystematization from '../data/systematization.json';
import rawTheory from '../data/theory.json';
import type {
  ComparisonData,
  FinalExamsData,
  GraphData,
  LogicTreeNode,
  QuizData,
  SystematizationData,
  TheoryData,
} from '../types/study';

function safeParseTheory(raw: unknown): TheoryData {
  try {
    const obj = raw as Partial<TheoryData>;
    return {
      generatedAt: typeof obj?.generatedAt === 'string' ? obj.generatedAt : '',
      courseTitle:
        typeof obj?.courseTitle === 'string' && obj.courseTitle
          ? obj.courseTitle
          : 'Chủ nghĩa xã hội khoa học',
      chapters: Array.isArray(obj?.chapters) ? obj.chapters : [],
    };
  } catch {
    return { generatedAt: '', courseTitle: 'Chủ nghĩa xã hội khoa học', chapters: [] };
  }
}

function safeParseSystematization(raw: unknown): SystematizationData {
  try {
    const obj = raw as Partial<SystematizationData>;
    return {
      generatedAt: typeof obj?.generatedAt === 'string' ? obj.generatedAt : '',
      chapters: Array.isArray(obj?.chapters) ? obj.chapters : [],
    };
  } catch {
    return { generatedAt: '', chapters: [] };
  }
}

function safeParseQuizzes(raw: unknown): QuizData {
  try {
    const obj = raw as Partial<QuizData>;
    return {
      generatedAt: typeof obj?.generatedAt === 'string' ? obj.generatedAt : '',
      chapters: Array.isArray(obj?.chapters) ? obj.chapters : [],
      questions: Array.isArray(obj?.questions) ? obj.questions : [],
    };
  } catch {
    return { generatedAt: '', chapters: [], questions: [] };
  }
}

function safeParseGraph(raw: unknown): GraphData {
  try {
    const obj = raw as Partial<GraphData>;
    return {
      generatedAt: typeof obj?.generatedAt === 'string' ? obj.generatedAt : '',
      nodes: Array.isArray(obj?.nodes) ? obj.nodes : [],
      edges: Array.isArray(obj?.edges) ? obj.edges : [],
      communities: Array.isArray(obj?.communities) ? obj.communities : [],
    };
  } catch {
    return { generatedAt: '', nodes: [], edges: [], communities: [] };
  }
}

function safeParseComparisons(raw: unknown): ComparisonData {
  try {
    const obj = raw as Partial<ComparisonData>;
    return {
      generatedAt: typeof obj?.generatedAt === 'string' ? obj.generatedAt : '',
      matrices: Array.isArray(obj?.matrices) ? obj.matrices : [],
    };
  } catch {
    return { generatedAt: '', matrices: [] };
  }
}

function safeParseFinalExams(raw: unknown): FinalExamsData {
  try {
    const obj = raw as Partial<FinalExamsData>;
    return {
      generatedAt: typeof obj?.generatedAt === 'string' ? obj.generatedAt : '',
      exams: Array.isArray(obj?.exams) ? obj.exams : [],
    };
  } catch {
    return { generatedAt: '', exams: [] };
  }
}

export const theoryData: TheoryData = safeParseTheory(rawTheory);
export const systematizationData: SystematizationData =
  safeParseSystematization(rawSystematization);
export const quizData: QuizData = safeParseQuizzes(rawQuizzes);
export const graphData: GraphData = safeParseGraph(rawGraph);
export const comparisonData: ComparisonData = safeParseComparisons(rawComparisons);
export const finalExamsData: FinalExamsData = safeParseFinalExams(rawFinalExams);

export interface FlashcardItem {
  id: string;
  source: 'systematization' | 'graph';
  categoryLabel: string;
  chapterId: string;
  chapterNumber: number;
  front: string;
  back: string;
  hint?: string;
  jumpRoute: string;
}

function collectLogicTreeCards(
  node: LogicTreeNode,
  chapterId: string,
  chapterNumber: number,
  roman: string,
  out: FlashcardItem[]
): void {
  if ((node.level === 'pillar' || node.level === 'argument') && node.summary && node.summary.trim()) {
    out.push({
      id: `sys-node-${chapterId}-${node.id}`,
      source: 'systematization',
      categoryLabel:
        node.level === 'pillar'
          ? `Chương ${roman} · Trụ cột kiến thức`
          : `Chương ${roman} · Luận điểm trọng tâm`,
      chapterId,
      chapterNumber,
      front: node.label,
      back: node.summary.trim(),
      hint: node.relatedSectionId ? 'Có phần lý thuyết chi tiết liên kết' : undefined,
      jumpRoute: node.relatedSectionId
        ? `#/ly-thuyet/${encodeURIComponent(chapterId)}?tab=detail&section=${encodeURIComponent(node.relatedSectionId)}`
        : `#/ly-thuyet/${encodeURIComponent(chapterId)}?tab=sys&node=${encodeURIComponent(node.id)}`,
    });
  }

  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      collectLogicTreeCards(child, chapterId, chapterNumber, roman, out);
    }
  }
}

/**
 * Sinh bộ thẻ ghi nhớ ổn định từ systematization.json và graph.json.
 */
export function buildFlashcards(): FlashcardItem[] {
  const cards: FlashcardItem[] = [];
  const seenIds = new Set<string>();

  for (const ch of systematizationData.chapters) {
    if (Array.isArray(ch.cheatSheet?.coreDefinitions)) {
      ch.cheatSheet.coreDefinitions.forEach((def, idx) => {
        const id = `sys-def-${ch.chapterId}-${idx}`;
        if (seenIds.has(id) || !def?.term || !def?.brief) return;
        seenIds.add(id);
        cards.push({
          id,
          source: 'systematization',
          categoryLabel: `Chương ${ch.roman} · Định nghĩa cốt lõi`,
          chapterId: ch.chapterId,
          chapterNumber: ch.chapterNumber,
          front: `Khái niệm: ${def.term}`,
          back: def.brief,
          jumpRoute: `#/ly-thuyet/${encodeURIComponent(ch.chapterId)}?tab=sys`,
        });
      });
    }

    if (ch.logicTree) {
      const treeCards: FlashcardItem[] = [];
      collectLogicTreeCards(
        ch.logicTree,
        ch.chapterId,
        ch.chapterNumber,
        ch.roman,
        treeCards
      );
      for (const card of treeCards) {
        if (!seenIds.has(card.id)) {
          seenIds.add(card.id);
          cards.push(card);
        }
      }
    }
  }

  for (const node of graphData.nodes) {
    if (!node.summary || !node.summary.trim()) continue;
    const id = `graph-${node.id}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const typeLabels: Record<string, string> = {
      chapter: 'Tổng quan chương',
      pillar: 'Trụ cột hệ thống',
      concept: 'Khái niệm lõi',
      milestone: 'Mốc lịch sử / Tác phẩm',
      practice: 'Liên hệ thực tiễn VN',
    };

    cards.push({
      id,
      source: 'graph',
      categoryLabel: `Chương ${node.chapterNumber} · ${typeLabels[node.type] ?? 'Sơ đồ kiến thức'}`,
      chapterId: node.chapterId,
      chapterNumber: node.chapterNumber,
      front: node.label,
      back: node.summary.trim(),
      jumpRoute: `#/so-do?node=${encodeURIComponent(node.id)}`,
    });
  }

  return cards;
}
