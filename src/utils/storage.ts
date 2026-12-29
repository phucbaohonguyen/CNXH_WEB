import type {
  AnsweredQuestionRecord,
  ExamAttempt,
  ExamChapterBreakdown,
  FinalExamAttempt,
  FlashcardProgress,
  FlashcardStatus,
  OptionKey,
  StudyProgressState,
} from '../types/study';

export const STORAGE_KEY = 'cnxhkh_study_state_v1';

const VALID_OPTIONS = new Set<OptionKey>(['A', 'B', 'C', 'D']);
const VALID_FLASHCARD_STATUS = new Set<FlashcardStatus>(['forgot', 'fuzzy', 'mastered']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function getSystemPreferredTheme(): 'light' | 'dark' {
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  } catch {
    // Bỏ qua lỗi khi không có môi trường trình duyệt
  }
  return 'light';
}

export function getDefaultStudyState(): StudyProgressState {
  return {
    version: 1,
    theme: getSystemPreferredTheme(),
    completedSectionIds: [],
    chapterNotes: {},
    answeredQuestions: {},
    mistakeIds: [],
    flaggedIds: [],
    examHistory: [],
    flashcards: {},
    finalExamAnswers: {},
    finalExamMistakeIds: [],
    finalExamHistory: [],
    lastVisited: undefined,
  };
}

function validateAnsweredQuestionRecord(raw: unknown): AnsweredQuestionRecord | null {
  if (!isPlainObject(raw)) return null;
  if (typeof raw.selected !== 'string' || !VALID_OPTIONS.has(raw.selected as OptionKey)) {
    return null;
  }
  if (raw.isCorrect !== null && typeof raw.isCorrect !== 'boolean') {
    return null;
  }
  if (typeof raw.attempts !== 'number' || !Number.isFinite(raw.attempts) || raw.attempts < 0) {
    return null;
  }
  if (typeof raw.lastAnsweredAt !== 'string') {
    return null;
  }
  return {
    selected: raw.selected as OptionKey,
    isCorrect: raw.isCorrect,
    attempts: raw.attempts,
    lastAnsweredAt: raw.lastAnsweredAt,
  };
}

function validateExamBreakdown(raw: unknown): ExamChapterBreakdown | null {
  if (!isPlainObject(raw)) return null;
  if (
    typeof raw.chapterId !== 'string' ||
    typeof raw.chapterNumber !== 'number' ||
    typeof raw.title !== 'string' ||
    typeof raw.correct !== 'number' ||
    typeof raw.total !== 'number' ||
    typeof raw.unverified !== 'number'
  ) {
    return null;
  }
  return {
    chapterId: raw.chapterId,
    chapterNumber: raw.chapterNumber,
    title: raw.title,
    correct: raw.correct,
    total: raw.total,
    unverified: raw.unverified,
  };
}

function validateExamAttempt(raw: unknown): ExamAttempt | null {
  if (!isPlainObject(raw)) return null;
  if (
    typeof raw.id !== 'string' ||
    typeof raw.createdAt !== 'string' ||
    !isStringArray(raw.chapterIds) ||
    typeof raw.totalQuestions !== 'number' ||
    typeof raw.correctCount !== 'number' ||
    typeof raw.verifiedCount !== 'number' ||
    typeof raw.durationSeconds !== 'number' ||
    typeof raw.timeUsedSeconds !== 'number' ||
    !Array.isArray(raw.breakdown)
  ) {
    return null;
  }
  const breakdown: ExamChapterBreakdown[] = [];
  for (const item of raw.breakdown) {
    const valid = validateExamBreakdown(item);
    if (!valid) return null;
    breakdown.push(valid);
  }
  return {
    id: raw.id,
    createdAt: raw.createdAt,
    chapterIds: raw.chapterIds,
    totalQuestions: raw.totalQuestions,
    correctCount: raw.correctCount,
    verifiedCount: raw.verifiedCount,
    durationSeconds: raw.durationSeconds,
    timeUsedSeconds: raw.timeUsedSeconds,
    breakdown,
  };
}

function validateFlashcardProgress(raw: unknown): FlashcardProgress | null {
  if (!isPlainObject(raw)) return null;
  if (
    typeof raw.status !== 'string' ||
    !VALID_FLASHCARD_STATUS.has(raw.status as FlashcardStatus)
  ) {
    return null;
  }
  if (typeof raw.reviews !== 'number' || !Number.isFinite(raw.reviews) || raw.reviews < 0) {
    return null;
  }
  if (typeof raw.nextReviewAt !== 'string' || typeof raw.updatedAt !== 'string') {
    return null;
  }
  return {
    status: raw.status as FlashcardStatus,
    reviews: raw.reviews,
    nextReviewAt: raw.nextReviewAt,
    updatedAt: raw.updatedAt,
  };
}

function validateFinalExamAttempt(raw: unknown): FinalExamAttempt | null {
  if (!isPlainObject(raw)) return null;
  if (
    typeof raw.id !== 'string' ||
    typeof raw.examId !== 'string' ||
    typeof raw.examCode !== 'string' ||
    typeof raw.examTitle !== 'string' ||
    typeof raw.createdAt !== 'string' ||
    typeof raw.totalQuestions !== 'number' ||
    !Number.isFinite(raw.totalQuestions) ||
    typeof raw.correctCount !== 'number' ||
    !Number.isFinite(raw.correctCount) ||
    typeof raw.score10 !== 'number' ||
    !Number.isFinite(raw.score10) ||
    typeof raw.durationSeconds !== 'number' ||
    !Number.isFinite(raw.durationSeconds) ||
    typeof raw.timeUsedSeconds !== 'number' ||
    !Number.isFinite(raw.timeUsedSeconds)
  ) {
    return null;
  }
  return {
    id: raw.id,
    examId: raw.examId,
    examCode: raw.examCode,
    examTitle: raw.examTitle,
    createdAt: raw.createdAt,
    totalQuestions: raw.totalQuestions,
    correctCount: raw.correctCount,
    score10: raw.score10,
    durationSeconds: raw.durationSeconds,
    timeUsedSeconds: raw.timeUsedSeconds,
  };
}

/**
 * Kiểm tra chặt chẽ cấu trúc dữ liệu StudyProgressState (strict schema validation).
 */
export function validateStudyStateStrict(raw: unknown): {
  valid: boolean;
  state?: StudyProgressState;
  error?: string;
} {
  if (!isPlainObject(raw)) {
    return { valid: false, error: 'Dữ liệu gốc không phải đối tượng JSON hợp lệ.' };
  }
  if (raw.version !== 1) {
    return { valid: false, error: 'Phiên bản dữ liệu không tương thích (yêu cầu version = 1).' };
  }
  if (raw.theme !== 'light' && raw.theme !== 'dark') {
    return { valid: false, error: 'Trường theme không hợp lệ (chỉ nhận light hoặc dark).' };
  }
  if (!isStringArray(raw.completedSectionIds)) {
    return { valid: false, error: 'Danh sách completedSectionIds không hợp lệ.' };
  }
  if (!isPlainObject(raw.chapterNotes)) {
    return { valid: false, error: 'Trường chapterNotes không hợp lệ.' };
  }
  const chapterNotes: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw.chapterNotes)) {
    if (typeof v !== 'string') {
      return { valid: false, error: `Ghi chú chương "${k}" không phải chuỗi văn bản.` };
    }
    chapterNotes[k] = v;
  }

  if (!isPlainObject(raw.answeredQuestions)) {
    return { valid: false, error: 'Trường answeredQuestions không hợp lệ.' };
  }
  const answeredQuestions: Record<string, AnsweredQuestionRecord> = {};
  for (const [qid, rec] of Object.entries(raw.answeredQuestions)) {
    const validRec = validateAnsweredQuestionRecord(rec);
    if (!validRec) {
      return { valid: false, error: `Bản ghi câu hỏi "${qid}" không đúng định dạng.` };
    }
    answeredQuestions[qid] = validRec;
  }

  if (!isStringArray(raw.mistakeIds)) {
    return { valid: false, error: 'Danh sách mistakeIds không hợp lệ.' };
  }
  if (!isStringArray(raw.flaggedIds)) {
    return { valid: false, error: 'Danh sách flaggedIds không hợp lệ.' };
  }

  if (!Array.isArray(raw.examHistory)) {
    return { valid: false, error: 'Lịch sử thi thử examHistory không hợp lệ.' };
  }
  const examHistory: ExamAttempt[] = [];
  for (const attempt of raw.examHistory) {
    const validAttempt = validateExamAttempt(attempt);
    if (!validAttempt) {
      return { valid: false, error: 'Một bản ghi trong examHistory không đúng định dạng.' };
    }
    examHistory.push(validAttempt);
  }

  if (!isPlainObject(raw.flashcards)) {
    return { valid: false, error: 'Trường flashcards không hợp lệ.' };
  }
  const flashcards: Record<string, FlashcardProgress> = {};
  for (const [cid, prog] of Object.entries(raw.flashcards)) {
    const validProg = validateFlashcardProgress(prog);
    if (!validProg) {
      return { valid: false, error: `Tiến độ thẻ nhớ "${cid}" không đúng định dạng.` };
    }
    flashcards[cid] = validProg;
  }

  const finalExamAnswers: Record<string, OptionKey> = {};
  if (raw.finalExamAnswers !== undefined) {
    if (!isPlainObject(raw.finalExamAnswers)) {
      return { valid: false, error: 'Trường finalExamAnswers không hợp lệ.' };
    }
    for (const [qid, opt] of Object.entries(raw.finalExamAnswers)) {
      if (typeof opt !== 'string' || !VALID_OPTIONS.has(opt as OptionKey)) {
        return { valid: false, error: `Đáp án đề thi CK "${qid}" không hợp lệ.` };
      }
      finalExamAnswers[qid] = opt as OptionKey;
    }
  }

  let finalExamMistakeIds: string[] = [];
  if (raw.finalExamMistakeIds !== undefined) {
    if (!isStringArray(raw.finalExamMistakeIds)) {
      return {
        valid: false,
        error: 'Danh sách câu sai đề thi CK finalExamMistakeIds không hợp lệ.',
      };
    }
    finalExamMistakeIds = Array.from(new Set(raw.finalExamMistakeIds));
  }

  const finalExamHistory: FinalExamAttempt[] = [];
  if (raw.finalExamHistory !== undefined) {
    if (!Array.isArray(raw.finalExamHistory)) {
      return { valid: false, error: 'Lịch sử thi cuối kỳ finalExamHistory không hợp lệ.' };
    }
    for (const att of raw.finalExamHistory) {
      const validAtt = validateFinalExamAttempt(att);
      if (!validAtt) {
        return { valid: false, error: 'Một bản ghi trong finalExamHistory không đúng định dạng.' };
      }
      finalExamHistory.push(validAtt);
    }
  }

  if (raw.lastVisited !== undefined && typeof raw.lastVisited !== 'string') {
    return { valid: false, error: 'Trường lastVisited không hợp lệ.' };
  }

  return {
    valid: true,
    state: {
      version: 1,
      theme: raw.theme,
      completedSectionIds: Array.from(new Set(raw.completedSectionIds)),
      chapterNotes,
      answeredQuestions,
      mistakeIds: Array.from(new Set(raw.mistakeIds)),
      flaggedIds: Array.from(new Set(raw.flaggedIds)),
      examHistory,
      flashcards,
      finalExamAnswers,
      finalExamMistakeIds,
      finalExamHistory,
      lastVisited: raw.lastVisited,
    },
  };
}

export function loadStudyState(): StudyProgressState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return getDefaultStudyState();
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return getDefaultStudyState();
    }
    const parsed: unknown = JSON.parse(raw);
    const result = validateStudyStateStrict(parsed);
    if (result.valid && result.state) {
      return result.state;
    }
  } catch {
    // Dữ liệu localStorage bị hỏng hoặc bị chặn: tự động khôi phục trạng thái mặc định an toàn
  }
  return getDefaultStudyState();
}

export function saveStudyState(state: StudyProgressState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Bỏ qua nếu vượt hạn mức dung lượng hoặc trình duyệt chặn lưu trữ
  }
}

export function validateAndParseImport(
  jsonString: string
): { ok: true; state: StudyProgressState } | { ok: false; error: string } {
  try {
    if (!jsonString || !jsonString.trim()) {
      return { ok: false, error: 'Tệp nhập vào rỗng.' };
    }
    const parsed: unknown = JSON.parse(jsonString);
    const checked = validateStudyStateStrict(parsed);
    if (!checked.valid || !checked.state) {
      return {
        ok: false,
        error: checked.error ?? 'Cấu trúc tệp tiến độ không hợp lệ.',
      };
    }
    return { ok: true, state: checked.state };
  } catch {
    return {
      ok: false,
      error: 'Không thể đọc tệp JSON. Vui lòng kiểm tra lại cú pháp tệp.',
    };
  }
}

export function exportStudyStateJson(state: StudyProgressState): string {
  try {
    return JSON.stringify(state, null, 2);
  } catch {
    return JSON.stringify(getDefaultStudyState(), null, 2);
  }
}
