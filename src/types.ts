export interface Subject {
  id: string;
  name: string;
  icon: string;
  questionsCount: number;
}

export interface Question {
  id: string;
  subjectId: string;
  content: string;
  type: 'multiple-choice' | 'true-false' | 'short-answer';
  options?: string[];
  correctAnswer: string;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface Session {
  id: string;
  subjectId: string;
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  timeSpent: number;
  date: string;
}

export interface LessonPlan {
  id: string;
  subjectId: string;
  title: string;
  grade: string;
  duration: string;
  objectives: string;
  content: string;
  activities: string;
  digitalTools: string[];
  createdAt: string;
}

export interface AppData {
  subjects: Subject[];
  questions: Question[];
  sessions: Session[];
  lessonPlans: LessonPlan[];
  progress: {
    totalAttempts: number;
    averageScore: number;
    streakDays: number;
    weakTopics: string[];
  };
  settings: {
    theme: 'light' | 'dark';
    soundEnabled: boolean;
    autoSave: boolean;
    modelIndex: number;
  };
}

export const DEFAULT_DATA: AppData = {
  subjects: [
    { id: 'math', name: 'Toán học', icon: 'Calculator', questionsCount: 12 },
    { id: 'physics', name: 'Vật lý', icon: 'Zap', questionsCount: 8 },
    { id: 'chem', name: 'Hóa học', icon: 'Beaker', questionsCount: 10 },
    { id: 'literature', name: 'Ngữ văn', icon: 'BookOpen', questionsCount: 15 },
    { id: 'history', name: 'Lịch sử', icon: 'History', questionsCount: 20 },
    { id: 'geo', name: 'Địa lý', icon: 'Globe', questionsCount: 10 },
  ],
  questions: [],
  sessions: [],
  lessonPlans: [],
  progress: {
    totalAttempts: 0,
    averageScore: 0,
    streakDays: 0,
    weakTopics: []
  },
  settings: {
    theme: 'light',
    soundEnabled: true,
    autoSave: true,
    modelIndex: 0
  }
};
