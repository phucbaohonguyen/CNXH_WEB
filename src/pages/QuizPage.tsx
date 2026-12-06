import { AlertCircle, BookCheck, ClipboardList, Flame } from 'lucide-react';
import { CramMode } from '../components/quiz/CramMode';
import { ExamMode } from '../components/quiz/ExamMode';
import { MistakeBankMode } from '../components/quiz/MistakeBankMode';
import { PracticeMode } from '../components/quiz/PracticeMode';
import { useStudyState } from '../hooks/useStudyState';

type QuizMode = 'practice' | 'exam' | 'mistakes' | 'cram';

interface QuizPageProps {
  params: Record<string, string>;
  onNavigate: (hash: string) => void;
}

export function QuizPage({ params, onNavigate }: QuizPageProps) {
  const { state } = useStudyState();

  const rawMode = params.mode;
  const activeMode: QuizMode =
    rawMode === 'exam' || rawMode === 'mistakes' || rawMode === 'cram'
      ? rawMode
      : 'practice';

  const switchMode = (mode: QuizMode) => {
    onNavigate(`#/trac-nghiem?mode=${mode}`);
  };

  const cramCount = new Set([...state.flaggedIds, ...state.mistakeIds]).size;

  const modes: {
    id: QuizMode;
    label: string;
    icon: typeof BookCheck;
    badge?: number;
  }[] = [
    { id: 'practice', label: 'Ôn tập theo chương', icon: BookCheck },
    { id: 'exam', label: 'Thi thử tổng hợp', icon: ClipboardList },
    {
      id: 'mistakes',
      label: 'Ngân hàng câu hay sai',
      icon: AlertCircle,
      badge: state.mistakeIds.length,
    },
    {
      id: 'cram',
      label: 'Chế độ ôn cấp tốc',
      icon: Flame,
      badge: cramCount,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
        <h1 className="font-serif text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100">
          Luyện tập & Thi thử Trắc nghiệm CNXHKH
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Chọn chế độ luyện tập phù hợp với mục tiêu hiện tại của bạn.
        </p>

        <div
          role="tablist"
          aria-label="Chế độ trắc nghiệm"
          className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4"
        >
          {modes.map((m) => {
            const Icon = m.icon;
            const active = activeMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchMode(m.id)}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                  active
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-700 shadow-xs dark:border-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-200'
                    : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{m.label}</span>
                </span>
                {typeof m.badge === 'number' && m.badge > 0 && (
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-rose-700 ring-1 ring-rose-200 dark:bg-slate-950 dark:text-rose-300 dark:ring-rose-900">
                    {m.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {activeMode === 'practice' && (
        <PracticeMode
          initialChapter={params.chapter}
          initialQuestionId={params.qid}
          onNavigate={onNavigate}
        />
      )}
      {activeMode === 'exam' && <ExamMode onNavigate={onNavigate} />}
      {activeMode === 'mistakes' && <MistakeBankMode onNavigate={onNavigate} />}
      {activeMode === 'cram' && <CramMode onNavigate={onNavigate} />}
    </div>
  );
}
