import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  ExamAttempt,
  FinalExamAttempt,
  FlashcardStatus,
  OptionKey,
  QuizQuestion,
  StudyProgressState,
} from '../types/study';
import {
  exportStudyStateJson,
  getDefaultStudyState,
  loadStudyState,
  saveStudyState,
  validateAndParseImport,
} from '../utils/storage';

interface StudyStateContextValue {
  state: StudyProgressState;
  toggleTheme: () => void;
  toggleSectionCompleted: (sectionId: string) => void;
  setSectionCompleted: (sectionId: string, completed: boolean) => void;
  setChapterNote: (chapterId: string, note: string) => void;
  recordQuizAnswer: (question: QuizQuestion, selected: OptionKey) => boolean | null;
  toggleFlagQuestion: (questionId: string) => void;
  removeMistake: (questionId: string) => void;
  saveExamAttempt: (attempt: ExamAttempt) => void;
  resetQuizAnswers: (questionIds: string[]) => void;
  setFinalExamAnswer: (
    questionId: string,
    selected: OptionKey,
    correctAnswer?: OptionKey
  ) => void;
  clearFinalExamAnswer: (questionId: string) => void;
  recordFinalExamMistakes: (wrongIds: string[], correctIds: string[]) => void;
  removeFinalExamMistake: (questionId: string) => void;
  resetFinalExamAnswers: (examQuestionIds: string[]) => void;
  saveFinalExamAttempt: (attempt: FinalExamAttempt) => void;
  rateFlashcard: (cardId: string, status: FlashcardStatus) => void;
  setLastVisited: (hash: string) => void;
  exportState: () => string;
  importState: (jsonString: string) => { ok: true } | { ok: false; error: string };
  resetState: () => void;
}

const StudyStateContext = createContext<StudyStateContextValue | null>(null);

function computeNextReviewDate(status: FlashcardStatus, nextReviews: number): string {
  const now = Date.now();
  let delayMs = 10 * 60 * 1000; // forgot: 10 phút
  if (status === 'fuzzy') {
    delayMs = 24 * 60 * 60 * 1000; // 1 ngày
  } else if (status === 'mastered') {
    const days = nextReviews <= 1 ? 3 : nextReviews === 2 ? 7 : nextReviews === 3 ? 14 : 30;
    delayMs = days * 24 * 60 * 60 * 1000;
  }
  return new Date(now + delayMs).toISOString();
}

export function StudyStateProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<StudyProgressState>(() => loadStudyState());

  // Đồng bộ class .dark trên <html> và lưu trạng thái vào localStorage
  useEffect(() => {
    try {
      document.documentElement.classList.toggle('dark', state.theme === 'dark');
    } catch {
      // Bỏ qua nếu không có DOM
    }
    saveStudyState(state);
  }, [state]);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const toggleSectionCompleted = useCallback((sectionId: string) => {
    setState((prev) => {
      const exists = prev.completedSectionIds.includes(sectionId);
      const next = exists
        ? prev.completedSectionIds.filter((id) => id !== sectionId)
        : [...prev.completedSectionIds, sectionId];
      return { ...prev, completedSectionIds: next };
    });
  }, []);

  const setSectionCompleted = useCallback((sectionId: string, completed: boolean) => {
    setState((prev) => {
      const exists = prev.completedSectionIds.includes(sectionId);
      if (completed && !exists) {
        return {
          ...prev,
          completedSectionIds: [...prev.completedSectionIds, sectionId],
        };
      }
      if (!completed && exists) {
        return {
          ...prev,
          completedSectionIds: prev.completedSectionIds.filter((id) => id !== sectionId),
        };
      }
      return prev;
    });
  }, []);

  const setChapterNote = useCallback((chapterId: string, note: string) => {
    setState((prev) => ({
      ...prev,
      chapterNotes: {
        ...prev.chapterNotes,
        [chapterId]: note,
      },
    }));
  }, []);

  const recordQuizAnswer = useCallback(
    (question: QuizQuestion, selected: OptionKey): boolean | null => {
      const isCorrect =
        question.answerStatus === 'verified' && question.correctAnswer !== null
          ? selected === question.correctAnswer
          : null;

      setState((prev) => {
        const prevRec = prev.answeredQuestions[question.id];
        const attempts = (prevRec?.attempts ?? 0) + 1;

        let nextMistakes = prev.mistakeIds;
        if (isCorrect === false && !prev.mistakeIds.includes(question.id)) {
          nextMistakes = [...prev.mistakeIds, question.id];
        } else if (isCorrect === true && prev.mistakeIds.includes(question.id)) {
          nextMistakes = prev.mistakeIds.filter((id) => id !== question.id);
        }

        return {
          ...prev,
          answeredQuestions: {
            ...prev.answeredQuestions,
            [question.id]: {
              selected,
              isCorrect,
              attempts,
              lastAnsweredAt: new Date().toISOString(),
            },
          },
          mistakeIds: nextMistakes,
        };
      });

      return isCorrect;
    },
    []
  );

  const toggleFlagQuestion = useCallback((questionId: string) => {
    setState((prev) => {
      const exists = prev.flaggedIds.includes(questionId);
      return {
        ...prev,
        flaggedIds: exists
          ? prev.flaggedIds.filter((id) => id !== questionId)
          : [...prev.flaggedIds, questionId],
      };
    });
  }, []);

  const removeMistake = useCallback((questionId: string) => {
    setState((prev) => ({
      ...prev,
      mistakeIds: prev.mistakeIds.filter((id) => id !== questionId),
    }));
  }, []);

  const saveExamAttempt = useCallback((attempt: ExamAttempt) => {
    setState((prev) => ({
      ...prev,
      examHistory: [attempt, ...prev.examHistory].slice(0, 50),
    }));
  }, []);

  const resetQuizAnswers = useCallback((questionIds: string[]) => {
    setState((prev) => {
      const nextAnswered = { ...prev.answeredQuestions };
      for (const qid of questionIds) {
        delete nextAnswered[qid];
      }
      return {
        ...prev,
        answeredQuestions: nextAnswered,
      };
    });
  }, []);

  const setFinalExamAnswer = useCallback(
    (questionId: string, selected: OptionKey, correctAnswer?: OptionKey) => {
      setState((prev) => {
        const currentMistakes = prev.finalExamMistakeIds ?? [];
        let nextMistakes = currentMistakes;
        if (correctAnswer !== undefined) {
          if (selected !== correctAnswer && !currentMistakes.includes(questionId)) {
            nextMistakes = [...currentMistakes, questionId];
          } else if (selected === correctAnswer && currentMistakes.includes(questionId)) {
            nextMistakes = currentMistakes.filter((id) => id !== questionId);
          }
        }
        return {
          ...prev,
          finalExamAnswers: {
            ...(prev.finalExamAnswers ?? {}),
            [questionId]: selected,
          },
          finalExamMistakeIds: nextMistakes,
        };
      });
    },
    []
  );

  const clearFinalExamAnswer = useCallback((questionId: string) => {
    setState((prev) => {
      const nextAnswers = { ...(prev.finalExamAnswers ?? {}) };
      delete nextAnswers[questionId];
      return {
        ...prev,
        finalExamAnswers: nextAnswers,
      };
    });
  }, []);

  const recordFinalExamMistakes = useCallback(
    (wrongIds: string[], correctIds: string[]) => {
      setState((prev) => {
        const nextSet = new Set(prev.finalExamMistakeIds ?? []);
        for (const id of correctIds) nextSet.delete(id);
        for (const id of wrongIds) nextSet.add(id);
        return {
          ...prev,
          finalExamMistakeIds: Array.from(nextSet),
        };
      });
    },
    []
  );

  const removeFinalExamMistake = useCallback((questionId: string) => {
    setState((prev) => ({
      ...prev,
      finalExamMistakeIds: (prev.finalExamMistakeIds ?? []).filter(
        (id) => id !== questionId
      ),
    }));
  }, []);

  const resetFinalExamAnswers = useCallback((examQuestionIds: string[]) => {
    setState((prev) => {
      const nextAnswers = { ...(prev.finalExamAnswers ?? {}) };
      for (const qid of examQuestionIds) {
        delete nextAnswers[qid];
      }
      return {
        ...prev,
        finalExamAnswers: nextAnswers,
      };
    });
  }, []);

  const saveFinalExamAttempt = useCallback((attempt: FinalExamAttempt) => {
    setState((prev) => ({
      ...prev,
      finalExamHistory: [attempt, ...(prev.finalExamHistory ?? [])].slice(0, 50),
    }));
  }, []);

  const rateFlashcard = useCallback((cardId: string, status: FlashcardStatus) => {
    setState((prev) => {
      const existing = prev.flashcards[cardId];
      const reviews = status === 'forgot' ? 0 : (existing?.reviews ?? 0) + 1;
      const nowIso = new Date().toISOString();
      return {
        ...prev,
        flashcards: {
          ...prev.flashcards,
          [cardId]: {
            status,
            reviews,
            nextReviewAt: computeNextReviewDate(status, reviews),
            updatedAt: nowIso,
          },
        },
      };
    });
  }, []);

  const setLastVisited = useCallback((hash: string) => {
    setState((prev) => {
      if (prev.lastVisited === hash) return prev;
      return { ...prev, lastVisited: hash };
    });
  }, []);

  const exportState = useCallback(() => exportStudyStateJson(state), [state]);

  const importState = useCallback((jsonString: string) => {
    const res = validateAndParseImport(jsonString);
    if (!res.ok) {
      return { ok: false as const, error: res.error };
    }
    setState(res.state);
    return { ok: true as const };
  }, []);

  const resetState = useCallback(() => {
    setState(getDefaultStudyState());
  }, []);

  return (
    <StudyStateContext.Provider
      value={{
        state,
        toggleTheme,
        toggleSectionCompleted,
        setSectionCompleted,
        setChapterNote,
        recordQuizAnswer,
        toggleFlagQuestion,
        removeMistake,
        saveExamAttempt,
        resetQuizAnswers,
        setFinalExamAnswer,
        clearFinalExamAnswer,
        recordFinalExamMistakes,
        removeFinalExamMistake,
        resetFinalExamAnswers,
        saveFinalExamAttempt,
        rateFlashcard,
        setLastVisited,
        exportState,
        importState,
        resetState,
      }}
    >
      {children}
    </StudyStateContext.Provider>
  );
}

export function useStudyState(): StudyStateContextValue {
  const ctx = useContext(StudyStateContext);
  if (!ctx) {
    throw new Error('useStudyState phải được dùng bên trong StudyStateProvider');
  }
  return ctx;
}
