export type OptionKey = 'A' | 'B' | 'C' | 'D';

export interface TheorySubSection {
  id: string;
  code: string;
  title: string;
  content: string[];
  bulletPoints: string[];
  keyTerms: string[];
}

export interface TheorySection {
  id: string;
  code: string;
  title: string;
  summary: string;
  content: string[];
  bulletPoints: string[];
  keyTerms: string[];
  subsections?: TheorySubSection[];
}

export interface KeyTermDefinition {
  term: string;
  definition: string;
  sectionId?: string;
}

export interface TheoryChapter {
  id: string;
  number: number;
  roman: string;
  title: string;
  shortTitle: string;
  sourceFiles: string[];
  summary: string;
  objectives: string[];
  sections: TheorySection[];
  keyTerms: KeyTermDefinition[];
  keyTakeaways: string[];
}

export interface TheoryData {
  generatedAt: string;
  courseTitle: string;
  chapters: TheoryChapter[];
}

export type LogicTreeLevel = 'chapter' | 'pillar' | 'argument' | 'evidence';

export interface LogicTreeNode {
  id: string;
  label: string;
  level: LogicTreeLevel;
  summary?: string;
  relatedSectionId?: string;
  children?: LogicTreeNode[];
}

export type CoreFlowStage =
  | 'origin'
  | 'essence'
  | 'characteristics'
  | 'role'
  | 'vietnam';

export interface CoreFlowStep {
  stage: CoreFlowStage;
  stageLabel: string;
  title: string;
  points: string[];
  highlight?: string;
}

export interface HistoricalMilestone {
  id: string;
  year: string;
  event: string;
  author?: string;
  work?: string;
  significance: string;
  sourceRef: string;
}

export interface CheatSheet {
  coreThesis: string;
  mustMemorizeKeywords: string[];
  coreDefinitions: {
    term: string;
    brief: string;
  }[];
  quickBullets: string[];
  examFocus: string[];
}

export interface ChapterSystematization {
  chapterId: string;
  chapterNumber: number;
  roman: string;
  title: string;
  logicTree: LogicTreeNode;
  coreFlow: CoreFlowStep[];
  milestones: HistoricalMilestone[];
  cheatSheet: CheatSheet;
}

export interface SystematizationData {
  generatedAt: string;
  chapters: ChapterSystematization[];
}

export type AnswerStatus = 'verified' | 'missing' | 'ambiguous';

export interface QuizChapterSummary {
  chapterId: string;
  chapterNumber: number;
  title: string;
  questionCount: number;
  verifiedCount: number;
  unverifiedCount: number;
}

export interface QuizQuestion {
  id: string;
  chapterId: string;
  chapterNumber: number;
  indexInChapter: number;
  sourceFile: string;
  question: string;
  options: Record<OptionKey, string>;
  correctAnswer: OptionKey | null;
  answerStatus: AnswerStatus;
  answerNote?: string;
  explanation: string;
  keywords: string[];
  trapHint?: string;
  relatedTheorySectionId?: string;
  relatedSystematizationNodeId?: string;
  relatedGraphNodeIds?: string[];
}

export interface QuizData {
  generatedAt: string;
  chapters: QuizChapterSummary[];
  questions: QuizQuestion[];
}

export type GraphNodeType =
  | 'chapter'
  | 'pillar'
  | 'concept'
  | 'milestone'
  | 'practice';

export interface GraphNode {
  id: string;
  label: string;
  chapterId: string;
  chapterNumber: number;
  communityId: number;
  type: GraphNodeType;
  summary: string;
  theorySectionId?: string;
  systematizationNodeId?: string;
  relatedQuizIds: string[];
  importance: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relation: string;
  label: string;
  crossChapter: boolean;
  confidence: 'EXTRACTED' | 'INFERRED';
}

export interface GraphCommunity {
  id: number;
  label: string;
  description: string;
  chapterIds: string[];
  nodeCount: number;
}

export interface GraphData {
  generatedAt: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  communities: GraphCommunity[];
}

export interface ComparisonRow {
  criterion: string;
  values: string[];
}

export interface ComparisonMatrix {
  id: string;
  title: string;
  subtitle: string;
  chapterIds: string[];
  columns: string[];
  rows: ComparisonRow[];
  takeaway: string;
  sourceRef: string;
}

export interface ComparisonData {
  generatedAt: string;
  matrices: ComparisonMatrix[];
}

export interface AnsweredQuestionRecord {
  selected: OptionKey;
  isCorrect: boolean | null;
  attempts: number;
  lastAnsweredAt: string;
}

export interface ExamChapterBreakdown {
  chapterId: string;
  chapterNumber: number;
  title: string;
  correct: number;
  total: number;
  unverified: number;
}

export interface ExamAttempt {
  id: string;
  createdAt: string;
  chapterIds: string[];
  totalQuestions: number;
  correctCount: number;
  verifiedCount: number;
  durationSeconds: number;
  timeUsedSeconds: number;
  breakdown: ExamChapterBreakdown[];
}

export type FlashcardStatus = 'forgot' | 'fuzzy' | 'mastered';

export interface FlashcardProgress {
  status: FlashcardStatus;
  reviews: number;
  nextReviewAt: string;
  updatedAt: string;
}

export interface StudyProgressState {
  version: 1;
  theme: 'light' | 'dark';
  completedSectionIds: string[];
  chapterNotes: Record<string, string>;
  answeredQuestions: Record<string, AnsweredQuestionRecord>;
  mistakeIds: string[];
  flaggedIds: string[];
  examHistory: ExamAttempt[];
  flashcards: Record<string, FlashcardProgress>;
  finalExamAnswers?: Record<string, OptionKey>;
  finalExamMistakeIds?: string[];
  finalExamHistory?: FinalExamAttempt[];
  lastVisited?: string;
}

export interface FinalExamQuestion {
  id: string;
  examId: string;
  number: number;
  loCode?: string;
  points: number;
  chapterId: string;
  chapterNumber: number;
  question: string;
  options: Record<OptionKey, string>;
  correctAnswer: OptionKey;
  answerSource: string;
  explanation: string;
  keywords: string[];
  trapHint?: string;
  relatedTheorySectionId?: string;
  relatedSystematizationNodeId?: string;
}

export interface FinalExamPaper {
  id: string;
  code: string;
  title: string;
  semester: string;
  examDate: string;
  school: string;
  courseCode: string;
  durationMinutes: number;
  questionCount: number;
  hasOfficialKey: boolean;
  answerSourceNote: string;
  questions: FinalExamQuestion[];
}

export interface FinalExamsData {
  generatedAt: string;
  exams: FinalExamPaper[];
}

export interface FinalExamAttempt {
  id: string;
  examId: string;
  examCode: string;
  examTitle: string;
  createdAt: string;
  totalQuestions: number;
  correctCount: number;
  score10: number;
  durationSeconds: number;
  timeUsedSeconds: number;
}
