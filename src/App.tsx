import React, { useState, useEffect, useRef } from 'react';
import { 
  Calculator, Zap, Beaker, BookOpen, History, Globe, 
  Settings, Plus, FileText, LayoutDashboard, MessageSquare, 
  Clock, CheckCircle2, AlertCircle, Download, Trash2, 
  Eye, Save, ChevronRight, Menu, X, Key, BrainCircuit,
  GraduationCap, Laptop, Sparkles, FileDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { marked } from 'marked';
import Swal from 'sweetalert2';
import confetti from 'canvas-confetti';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx';
import { saveAs } from 'file-saver';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

import { AppData, DEFAULT_DATA, Subject, Question, LessonPlan, Session } from './types';
import { MODELS, callGeminiAI } from './lib/gemini';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Components ---

const Button = ({ 
  children, 
  className, 
  variant = 'primary', 
  size = 'md',
  ...props 
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { 
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'gradient';
  size?: 'sm' | 'md' | 'lg' | 'icon';
}) => {
  const variants = {
    primary: 'bg-slate-900 text-white hover:bg-slate-800',
    secondary: 'bg-slate-100 text-slate-900 hover:bg-slate-200',
    outline: 'border border-slate-200 bg-transparent hover:bg-slate-50',
    ghost: 'bg-transparent hover:bg-slate-100 text-slate-600',
    danger: 'bg-red-500 text-white hover:bg-red-600',
    gradient: 'gradient-bg text-white hover:opacity-90 shadow-md',
  };
  
  const sizes = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2',
    lg: 'px-6 py-3 text-lg',
    icon: 'p-2',
  };

  return (
    <button 
      className={cn(
        'inline-flex items-center justify-center rounded-xl font-medium transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
};

const Card = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn('glass-card rounded-2xl p-6', className)}>
    {children}
  </div>
);

const Badge = ({ children, variant = 'default' }: { children: React.ReactNode; variant?: 'default' | 'success' | 'warning' | 'error' | 'info' }) => {
  const variants = {
    default: 'bg-slate-100 text-slate-600',
    success: 'bg-emerald-100 text-emerald-700',
    warning: 'bg-amber-100 text-amber-700',
    error: 'bg-red-100 text-red-700',
    info: 'bg-blue-100 text-blue-700',
  };
  return (
    <span className={cn('px-2 py-0.5 rounded-full text-xs font-semibold', variants[variant])}>
      {children}
    </span>
  );
};

// --- Main App ---

export default function App() {
  const [data, setData] = useState<AppData>(() => {
    const saved = localStorage.getItem('eduplan_data');
    return saved ? JSON.parse(saved) : DEFAULT_DATA;
  });
  
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('gemini_api_key') || '');
  const [activeTab, setActiveTab] = useState<'dashboard' | 'lesson-plan' | 'quiz' | 'ai-tutor' | 'settings'>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  
  // Lesson Plan State
  const [currentLesson, setCurrentLesson] = useState<Partial<LessonPlan>>({
    title: '',
    grade: '',
    subjectId: 'math',
    duration: '45 phút',
    objectives: '',
    content: '',
    activities: '',
    digitalTools: []
  });

  // Quiz State
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [currentQuiz, setCurrentQuiz] = useState<Question[]>([]);
  const [quizStep, setQuizStep] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [showResult, setShowResult] = useState(false);

  // AI Tutor State
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'ai'; content: string }[]>([]);
  const [chatInput, setChatInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem('eduplan_data', JSON.stringify(data));
  }, [data]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const showToast = (message: string, icon: 'success' | 'error' | 'warning' | 'info' = 'success') => {
    Swal.fire({
      toast: true,
      position: 'top-end',
      showConfirmButton: false,
      timer: 3000,
      timerProgressBar: true,
      icon,
      title: message,
      background: '#fff',
      color: '#1e293b'
    });
  };

  const handleSaveApiKey = (key: string) => {
    localStorage.setItem('gemini_api_key', key);
    setApiKey(key);
    showToast('Đã lưu API Key thành công!');
  };

  const generateLessonPlan = async () => {
    if (!apiKey) {
      showToast('Vui lòng cấu hình API Key trong cài đặt!', 'error');
      setActiveTab('settings');
      return;
    }

    if (!currentLesson.title || !currentLesson.grade) {
      showToast('Vui lòng nhập tên bài học và khối lớp!', 'warning');
      return;
    }

    setIsLoading(true);
    const prompt = `Hãy soạn một giáo án chi tiết cho bài học: "${currentLesson.title}", khối lớp: ${currentLesson.grade}, môn học: ${data.subjects.find(s => s.id === currentLesson.subjectId)?.name}.
    ${currentLesson.objectives ? `Dựa trên nội dung tham khảo sau: "${currentLesson.objectives}"` : ''}
    Yêu cầu:
    1. Tuân thủ định dạng Công văn 5512 của Bộ Giáo dục.
    2. Bao gồm các mục: Mục tiêu (Kiến thức, Năng lực, Phẩm chất), Thiết bị dạy học, Tiến trình dạy học (4 hoạt động: Mở đầu, Hình thành kiến thức, Luyện tập, Vận dụng).
    3. Tích hợp năng lực số: Gợi ý ít nhất 2 ứng dụng công nghệ (như Kahoot, Quizizz, Padlet, Phet Simulation...) vào các hoạt động cụ thể.
    4. Trình bày bằng Markdown rõ ràng.`;

    try {
      const result = await callGeminiAI(prompt, data.settings.modelIndex);
      if (result) {
        setCurrentLesson(prev => ({ ...prev, content: result }));
        showToast('Đã tạo giáo án thành công!');
      }
    } catch (error: any) {
      showToast('Lỗi khi gọi AI: ' + error.message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const exportToWord = async () => {
    if (!currentLesson.content) return;

    const doc = new Document({
      sections: [{
        properties: {},
        children: [
          new Paragraph({
            text: currentLesson.title?.toUpperCase() || "GIÁO ÁN",
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
          }),
          new Paragraph({
            children: [
              new TextRun({ text: `Môn học: ${data.subjects.find(s => s.id === currentLesson.subjectId)?.name}`, bold: true }),
              new TextRun({ text: ` | Khối: ${currentLesson.grade}`, bold: true }),
            ],
            alignment: AlignmentType.CENTER,
          }),
          ...currentLesson.content.split('\n').map(line => new Paragraph({
            children: [new TextRun(line)],
            spacing: { before: 100, after: 100 }
          }))
        ],
      }],
    });

    const blob = await Packer.toBlob(doc);
    saveAs(blob, `GiaoAn_${currentLesson.title?.replace(/\s+/g, '_')}.docx`);
    showToast('Đã xuất file Word!');
  };

  const generateQuiz = async (subject: Subject) => {
    if (!apiKey) {
      showToast('Vui lòng cấu hình API Key!', 'error');
      return;
    }

    setIsLoading(true);
    const prompt = `Hãy tạo 5 câu hỏi trắc nghiệm cho môn ${subject.name}. 
    Trả về định dạng JSON mảng các đối tượng: 
    [{ "content": "câu hỏi", "options": ["A", "B", "C", "D"], "correctAnswer": "đáp án đúng", "explanation": "giải thích", "difficulty": "easy/medium/hard" }]
    Chỉ trả về JSON, không kèm văn bản khác.`;

    try {
      const result = await callGeminiAI(prompt, data.settings.modelIndex);
      if (result) {
        // Clean JSON if AI adds markdown blocks
        const jsonStr = result.replace(/```json|```/g, '').trim();
        const questions = JSON.parse(jsonStr);
        setCurrentQuiz(questions.map((q: any, i: number) => ({ ...q, id: `q-${Date.now()}-${i}`, subjectId: subject.id, type: 'multiple-choice' })));
        setQuizStep(0);
        setQuizScore(0);
        setShowResult(false);
        setSelectedSubject(subject);
        setActiveTab('quiz');
      }
    } catch (error: any) {
      showToast('Lỗi khi tạo câu hỏi: ' + error.message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnswer = (answer: string) => {
    const isCorrect = answer === currentQuiz[quizStep].correctAnswer;
    if (isCorrect) {
      setQuizScore(prev => prev + 1);
      showToast('Chính xác!', 'success');
    } else {
      showToast('Chưa đúng rồi!', 'error');
    }

    if (quizStep < currentQuiz.length - 1) {
      setQuizStep(prev => prev + 1);
    } else {
      setShowResult(true);
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });
      
      // Save session
      const newSession: Session = {
        id: Date.now().toString(),
        subjectId: selectedSubject?.id || '',
        score: Math.round(((quizScore + (isCorrect ? 1 : 0)) / currentQuiz.length) * 100),
        totalQuestions: currentQuiz.length,
        correctAnswers: quizScore + (isCorrect ? 1 : 0),
        timeSpent: 0,
        date: new Date().toISOString()
      };
      
      setData(prev => ({
        ...prev,
        sessions: [newSession, ...prev.sessions],
        progress: {
          ...prev.progress,
          totalAttempts: prev.progress.totalAttempts + 1,
          averageScore: Math.round(((prev.progress.averageScore * prev.progress.totalAttempts) + newSession.score) / (prev.progress.totalAttempts + 1))
        }
      }));
    }
  };

  const sendChatMessage = async () => {
    if (!chatInput.trim() || isLoading) return;

    const userMsg = chatInput.trim();
    setChatMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setChatInput('');
    setIsLoading(true);

    try {
      const result = await callGeminiAI(userMsg, data.settings.modelIndex);
      if (result) {
        setChatMessages(prev => [...prev, { role: 'ai', content: result }]);
      }
    } catch (error: any) {
      setChatMessages(prev => [...prev, { role: 'ai', content: 'Xin lỗi, tôi gặp lỗi: ' + error.message }]);
    } finally {
      setIsLoading(false);
    }
  };

  const getSubjectIcon = (iconName: string) => {
    const icons: Record<string, any> = {
      Calculator, Zap, Beaker, BookOpen, History, Globe
    };
    const Icon = icons[iconName] || BookOpen;
    return <Icon className="w-6 h-6" />;
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {/* Sidebar */}
      <aside 
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 transition-transform duration-300 lg:relative lg:translate-x-0",
          !isSidebarOpen && "-translate-x-full"
        )}
      >
        <div className="flex flex-col h-full">
          <div className="p-6 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl gradient-bg flex items-center justify-center text-white shadow-lg">
              <GraduationCap className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold gradient-text">EduPlan AI</h1>
          </div>

          <nav className="flex-1 px-4 space-y-2 overflow-y-auto">
            <button 
              onClick={() => setActiveTab('dashboard')}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all",
                activeTab === 'dashboard' ? "bg-slate-900 text-white shadow-md" : "text-slate-600 hover:bg-slate-100"
              )}
            >
              <LayoutDashboard className="w-5 h-5" />
              <span className="font-medium">Tổng quan</span>
            </button>
            <button 
              onClick={() => setActiveTab('lesson-plan')}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all",
                activeTab === 'lesson-plan' ? "bg-slate-900 text-white shadow-md" : "text-slate-600 hover:bg-slate-100"
              )}
            >
              <FileText className="w-5 h-5" />
              <span className="font-medium">Soạn giáo án</span>
            </button>
            <button 
              onClick={() => setActiveTab('quiz')}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all",
                activeTab === 'quiz' ? "bg-slate-900 text-white shadow-md" : "text-slate-600 hover:bg-slate-100"
              )}
            >
              <BrainCircuit className="w-5 h-5" />
              <span className="font-medium">Ngân hàng câu hỏi</span>
            </button>
            <button 
              onClick={() => setActiveTab('ai-tutor')}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all",
                activeTab === 'ai-tutor' ? "bg-slate-900 text-white shadow-md" : "text-slate-600 hover:bg-slate-100"
              )}
            >
              <MessageSquare className="w-5 h-5" />
              <span className="font-medium">Trợ lý AI</span>
            </button>
          </nav>

          <div className="p-4 border-t border-slate-100">
            <button 
              onClick={() => setActiveTab('settings')}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all",
                activeTab === 'settings' ? "bg-slate-900 text-white shadow-md" : "text-slate-600 hover:bg-slate-100"
              )}
            >
              <Settings className="w-5 h-5" />
              <span className="font-medium">Cài đặt</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="h-16 bg-white border-bottom border-slate-200 flex items-center justify-between px-6 shrink-0">
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-2 hover:bg-slate-100 rounded-lg lg:hidden"
          >
            {isSidebarOpen ? <X /> : <Menu />}
          </button>
          
          <div className="flex items-center gap-4 ml-auto">
            {!apiKey && (
              <Badge variant="warning">Chưa cấu hình API Key</Badge>
            )}
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-600 hidden sm:inline">Chào giáo viên!</span>
              <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center">
                <GraduationCap className="w-5 h-5 text-slate-500" />
              </div>
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6">
          <AnimatePresence mode="wait">
            {activeTab === 'dashboard' && (
              <motion.div 
                key="dashboard"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-8"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-3xl font-bold text-slate-900">Bảng điều khiển</h2>
                    <p className="text-slate-500">Chào mừng bạn quay trở lại với công cụ soạn thảo thông minh.</p>
                  </div>
                  <Button variant="gradient" onClick={() => setActiveTab('lesson-plan')}>
                    <Plus className="w-5 h-5 mr-2" /> Soạn giáo án mới
                  </Button>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  <Card className="flex items-center gap-4">
                    <div className="p-3 bg-blue-100 text-blue-600 rounded-xl">
                      <FileText className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-sm text-slate-500">Giáo án đã tạo</p>
                      <p className="text-2xl font-bold">{data.lessonPlans.length}</p>
                    </div>
                  </Card>
                  <Card className="flex items-center gap-4">
                    <div className="p-3 bg-emerald-100 text-emerald-600 rounded-xl">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-sm text-slate-500">Điểm trung bình</p>
                      <p className="text-2xl font-bold">{data.progress.averageScore}%</p>
                    </div>
                  </Card>
                  <Card className="flex items-center gap-4">
                    <div className="p-3 bg-amber-100 text-amber-600 rounded-xl">
                      <Clock className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-sm text-slate-500">Lượt làm bài</p>
                      <p className="text-2xl font-bold">{data.progress.totalAttempts}</p>
                    </div>
                  </Card>
                  <Card className="flex items-center gap-4">
                    <div className="p-3 bg-purple-100 text-purple-600 rounded-xl">
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-sm text-slate-500">Chuỗi ngày</p>
                      <p className="text-2xl font-bold">{data.progress.streakDays} ngày</p>
                    </div>
                  </Card>
                </div>

                {/* Subjects Grid */}
                <div>
                  <h3 className="text-xl font-bold text-slate-900 mb-6">Môn học của bạn</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {data.subjects.map(subject => (
                      <motion.div 
                        key={subject.id}
                        whileHover={{ y: -5 }}
                        className="glass-card rounded-2xl p-6 group cursor-pointer"
                        onClick={() => generateQuiz(subject)}
                      >
                        <div className="flex items-start justify-between mb-4">
                          <div className="p-3 bg-slate-100 text-slate-600 rounded-xl group-hover:gradient-bg group-hover:text-white transition-all">
                            {getSubjectIcon(subject.icon)}
                          </div>
                          <Badge>{subject.questionsCount} câu hỏi</Badge>
                        </div>
                        <h4 className="text-lg font-bold text-slate-900 mb-1">{subject.name}</h4>
                        <p className="text-sm text-slate-500 mb-4">Quản lý giáo án và câu hỏi ôn tập cho môn học này.</p>
                        <div className="flex items-center text-sm font-semibold text-slate-900 group-hover:text-primary-start transition-colors">
                          Bắt đầu ngay <ChevronRight className="w-4 h-4 ml-1" />
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'lesson-plan' && (
              <motion.div 
                key="lesson-plan"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="max-w-4xl mx-auto space-y-6"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold text-slate-900">Soạn giáo án thông minh</h2>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setCurrentLesson({ title: '', grade: '', subjectId: 'math', duration: '45 phút', objectives: '', content: '', activities: '', digitalTools: [] })}>
                      Làm mới
                    </Button>
                    <Button variant="gradient" onClick={generateLessonPlan} disabled={isLoading}>
                      {isLoading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" /> : <BrainCircuit className="w-5 h-5 mr-2" />}
                      AI Soạn thảo
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Card className="space-y-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">Tên bài học</label>
                      <input 
                        type="text" 
                        value={currentLesson.title}
                        onChange={e => setCurrentLesson(prev => ({ ...prev, title: e.target.value }))}
                        placeholder="VD: Đạo hàm của hàm số lượng giác"
                        className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary-start outline-none transition-all"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-1">Khối lớp</label>
                        <select 
                          value={currentLesson.grade}
                          onChange={e => setCurrentLesson(prev => ({ ...prev, grade: e.target.value }))}
                          className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary-start outline-none transition-all"
                        >
                          <option value="">Chọn khối</option>
                          {[...Array(12)].map((_, i) => (
                            <option key={i} value={`Lớp ${i + 1}`}>Lớp {i + 1}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-1">Môn học</label>
                        <select 
                          value={currentLesson.subjectId}
                          onChange={e => setCurrentLesson(prev => ({ ...prev, subjectId: e.target.value }))}
                          className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary-start outline-none transition-all"
                        >
                          {data.subjects.map(s => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">Thời lượng</label>
                      <input 
                        type="text" 
                        value={currentLesson.duration}
                        onChange={e => setCurrentLesson(prev => ({ ...prev, duration: e.target.value }))}
                        className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary-start outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">Nội dung tham khảo (Tùy chọn)</label>
                      <textarea 
                        value={currentLesson.objectives}
                        onChange={e => setCurrentLesson(prev => ({ ...prev, objectives: e.target.value }))}
                        placeholder="Dán nội dung giáo án cũ hoặc yêu cầu đặc biệt tại đây..."
                        className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary-start outline-none transition-all h-24 resize-none"
                      />
                    </div>
                  </Card>

                  <Card className="flex flex-col justify-center items-center text-center space-y-4 border-dashed border-2 border-slate-200 bg-slate-50/50">
                    <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                      <Laptop className="w-8 h-8" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900">Tích hợp năng lực số</h4>
                      <p className="text-sm text-slate-500">AI sẽ tự động gợi ý các công cụ như Kahoot, Quizizz, Padlet phù hợp với bài học.</p>
                    </div>
                  </Card>
                </div>

                {currentLesson.content && (
                  <Card className="relative group">
                    <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button size="sm" variant="outline" onClick={exportToWord}>
                        <FileDown className="w-4 h-4 mr-2" /> Word
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => window.print()}>
                        <Download className="w-4 h-4 mr-2" /> PDF
                      </Button>
                    </div>
                    <div className="prose prose-slate max-w-none">
                      <div dangerouslySetInnerHTML={{ __html: marked(currentLesson.content) }} />
                    </div>
                  </Card>
                )}
              </motion.div>
            )}

            {activeTab === 'quiz' && (
              <motion.div 
                key="quiz"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="max-w-2xl mx-auto"
              >
                {!selectedSubject ? (
                  <div className="text-center py-12">
                    <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-6">
                      <BrainCircuit className="w-10 h-10 text-slate-400" />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900 mb-2">Chưa chọn môn học</h2>
                    <p className="text-slate-500 mb-8">Vui lòng chọn một môn học từ bảng điều khiển để tạo câu hỏi.</p>
                    <Button onClick={() => setActiveTab('dashboard')}>Quay lại Dashboard</Button>
                  </div>
                ) : showResult ? (
                  <Card className="text-center py-10 space-y-6">
                    <div className="w-24 h-24 gradient-bg rounded-full flex items-center justify-center mx-auto text-white shadow-xl">
                      <CheckCircle2 className="w-12 h-12" />
                    </div>
                    <div>
                      <h2 className="text-3xl font-bold text-slate-900">Hoàn thành!</h2>
                      <p className="text-slate-500">Bạn đã hoàn thành bộ câu hỏi môn {selectedSubject.name}</p>
                    </div>
                    <div className="flex justify-center gap-8 py-4">
                      <div>
                        <p className="text-sm text-slate-500">Đúng</p>
                        <p className="text-3xl font-bold text-emerald-600">{quizScore}/{currentQuiz.length}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-500">Tỷ lệ</p>
                        <p className="text-3xl font-bold text-blue-600">{Math.round((quizScore / currentQuiz.length) * 100)}%</p>
                      </div>
                    </div>
                    <div className="flex gap-4 justify-center">
                      <Button variant="outline" onClick={() => generateQuiz(selectedSubject)}>Làm lại</Button>
                      <Button variant="gradient" onClick={() => setActiveTab('dashboard')}>Về trang chủ</Button>
                    </div>
                  </Card>
                ) : currentQuiz.length > 0 ? (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <Badge variant="info">{selectedSubject.name}</Badge>
                      <span className="text-sm font-medium text-slate-500">Câu {quizStep + 1} / {currentQuiz.length}</span>
                    </div>
                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                      <motion.div 
                        className="h-full gradient-bg"
                        initial={{ width: 0 }}
                        animate={{ width: `${((quizStep + 1) / currentQuiz.length) * 100}%` }}
                      />
                    </div>
                    <Card>
                      <h3 className="text-xl font-bold text-slate-900 mb-8">{currentQuiz[quizStep].content}</h3>
                      <div className="grid grid-cols-1 gap-4">
                        {currentQuiz[quizStep].options?.map((option, idx) => (
                          <button 
                            key={idx}
                            onClick={() => handleAnswer(option)}
                            className="w-full text-left px-6 py-4 rounded-xl border-2 border-slate-100 hover:border-primary-start hover:bg-slate-50 transition-all font-medium flex items-center gap-4 group"
                          >
                            <span className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500 group-hover:gradient-bg group-hover:text-white transition-all">
                              {String.fromCharCode(65 + idx)}
                            </span>
                            {option}
                          </button>
                        ))}
                      </div>
                    </Card>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 border-4 border-slate-200 border-t-primary-start rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-slate-500">AI đang soạn câu hỏi cho bạn...</p>
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === 'ai-tutor' && (
              <motion.div 
                key="ai-tutor"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="h-full flex flex-col max-w-4xl mx-auto"
              >
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 rounded-2xl bg-purple-100 text-purple-600 flex items-center justify-center">
                    <BrainCircuit className="w-7 h-7" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-slate-900">Trợ lý AI</h2>
                    <p className="text-sm text-slate-500">Hỏi tôi bất cứ điều gì về chuyên môn hoặc phương pháp giảng dạy.</p>
                  </div>
                </div>

                <Card className="flex-1 flex flex-col p-0 overflow-hidden min-h-[500px]">
                  <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    {chatMessages.length === 0 && (
                      <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-50">
                        <MessageSquare className="w-12 h-12" />
                        <p>Bắt đầu cuộc trò chuyện với Trợ lý AI của bạn.</p>
                      </div>
                    )}
                    {chatMessages.map((msg, i) => (
                      <div key={i} className={cn("flex", msg.role === 'user' ? "justify-end" : "justify-start")}>
                        <div className={cn(
                          "max-w-[80%] px-4 py-3 rounded-2xl",
                          msg.role === 'user' ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-900"
                        )}>
                          <div className="prose prose-sm prose-slate" dangerouslySetInnerHTML={{ __html: marked(msg.content) }} />
                        </div>
                      </div>
                    ))}
                    {isLoading && (
                      <div className="flex justify-start">
                        <div className="bg-slate-100 px-4 py-3 rounded-2xl flex gap-1">
                          <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" />
                          <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:0.2s]" />
                          <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:0.4s]" />
                        </div>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>
                  <div className="p-4 border-t border-slate-100 flex gap-2">
                    <input 
                      type="text" 
                      value={chatInput}
                      onChange={e => setChatInput(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && sendChatMessage()}
                      placeholder="Nhập câu hỏi của bạn..."
                      className="flex-1 px-4 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-primary-start"
                    />
                    <Button variant="gradient" onClick={sendChatMessage} disabled={isLoading}>
                      Gửi
                    </Button>
                  </div>
                </Card>
              </motion.div>
            )}

            {activeTab === 'settings' && (
              <motion.div 
                key="settings"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="max-w-2xl mx-auto space-y-8"
              >
                <h2 className="text-2xl font-bold text-slate-900">Cài đặt hệ thống</h2>

                <Card className="space-y-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-blue-100 text-blue-600 rounded-xl">
                      <Key className="w-6 h-6" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-bold text-slate-900">Gemini API Key</h3>
                      <p className="text-sm text-slate-500">Cần thiết để sử dụng các tính năng AI thông minh.</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <input 
                      type="password" 
                      value={apiKey}
                      onChange={e => setApiKey(e.target.value)}
                      placeholder="Nhập API Key của bạn..."
                      className="flex-1 px-4 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-primary-start"
                    />
                    <Button onClick={() => handleSaveApiKey(apiKey)}>Lưu</Button>
                  </div>
                  <p className="text-xs text-slate-400">
                    Lưu ý: API Key được lưu trực tiếp trong trình duyệt của bạn (LocalStorage) và không bao giờ được gửi đi nơi khác ngoại trừ Google API.
                  </p>
                </Card>

                <Card className="space-y-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-purple-100 text-purple-600 rounded-xl">
                      <BrainCircuit className="w-6 h-6" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-bold text-slate-900">Mô hình AI</h3>
                      <p className="text-sm text-slate-500">Chọn mô hình phù hợp với nhu cầu của bạn.</p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    {MODELS.map((model, idx) => (
                      <button 
                        key={model.id}
                        onClick={() => setData(prev => ({ ...prev, settings: { ...prev.settings, modelIndex: idx } }))}
                        className={cn(
                          "w-full flex items-center justify-between px-4 py-3 rounded-xl border-2 transition-all",
                          data.settings.modelIndex === idx ? "border-primary-start bg-blue-50" : "border-slate-100 hover:border-slate-200"
                        )}
                      >
                        <span className="font-medium text-slate-900">{model.name}</span>
                        {data.settings.modelIndex === idx && <CheckCircle2 className="w-5 h-5 text-primary-start" />}
                      </button>
                    ))}
                  </div>
                </Card>

                <div className="flex justify-between items-center">
                  <Button variant="danger" onClick={() => {
                    Swal.fire({
                      title: 'Xóa toàn bộ dữ liệu?',
                      text: "Hành động này không thể hoàn tác!",
                      icon: 'warning',
                      showCancelButton: true,
                      confirmButtonText: 'Xóa ngay',
                      cancelButtonText: 'Hủy'
                    }).then((result) => {
                      if (result.isConfirmed) {
                        localStorage.removeItem('eduplan_data');
                        setData(DEFAULT_DATA);
                        showToast('Đã đặt lại dữ liệu!');
                      }
                    });
                  }}>
                    <Trash2 className="w-4 h-4 mr-2" /> Xóa dữ liệu ứng dụng
                  </Button>
                  <p className="text-sm text-slate-400">Phiên bản 1.0.0</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
