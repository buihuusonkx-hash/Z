/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  LayoutDashboard, 
  FileText, 
  BookOpen, 
  Settings as SettingsIcon, 
  Plus, 
  Search, 
  Cpu, 
  Download, 
  Upload, 
  Trash2, 
  ChevronRight,
  BrainCircuit,
  Lightbulb,
  CheckCircle2,
  Clock,
  BarChart3,
  Menu,
  X,
  Eye,
  FileEdit,
  Sparkles,
  Save,
  Key
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import Swal from 'sweetalert2';
import Markdown from 'react-markdown';
import * as XLSX from 'xlsx';

import { AppData, LessonPlan, Subject, Question, Settings } from './types';
import { callGeminiAI, PROMPTS } from './services/gemini';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Dữ liệu mẫu ---
const INITIAL_DATA: AppData = {
  subjects: [
    { id: '1', name: 'Toán học', icon: 'calculator', questionsCount: 120 },
    { id: '2', name: 'Ngữ văn', icon: 'book', questionsCount: 85 },
    { id: '3', name: 'Tiếng Anh', icon: 'languages', questionsCount: 150 },
    { id: '4', name: 'Vật lý', icon: 'atom', questionsCount: 60 },
  ],
  questions: [],
  sessions: [],
  progress: {
    totalAttempts: 24,
    averageScore: 8.5,
    streakDays: 5,
    weakTopics: ['Đạo hàm', 'Câu bị động']
  },
  settings: {
    theme: 'light',
    soundEnabled: true,
    autoSave: true,
    apiKey: '',
    model: 'gemini-3-flash-preview'
  },
  lessonPlans: [
    {
      id: 'lp1',
      title: 'Đạo hàm của hàm số lượng giác',
      subject: 'Toán học',
      grade: '11',
      content: 'Giáo án cũ về đạo hàm sin, cos, tan...',
      convertedContent: '# Giáo án: Đạo hàm hàm số lượng giác\n\n## I. Mục tiêu\n- Kiến thức: Nắm vững công thức đạo hàm...\n- Năng lực: Giải quyết vấn đề...\n\n## II. Thiết bị dạy học\n- Máy tính, máy chiếu.\n- Công cụ: GeoGebra.\n\n## III. Tiến trình dạy học\n1. Xác định vấn đề: Trò chơi khởi động trên Kahoot...',
      digitalTools: ['Kahoot', 'GeoGebra'],
      activities: ['Trò chơi khởi động', 'Thảo luận nhóm'],
      createdAt: new Date().toISOString()
    }
  ]
};

export default function App() {
  const [data, setData] = useState<AppData>(() => {
    const saved = localStorage.getItem('edusmart_data');
    return saved ? JSON.parse(saved) : INITIAL_DATA;
  });
  
  const [activeTab, setActiveTab] = useState<'dashboard' | 'lesson-plans' | 'library' | 'settings'>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentLesson, setCurrentLesson] = useState<LessonPlan | null>(null);
  const [showApiModal, setShowApiModal] = useState(false);
  const [tempApiKey, setTempApiKey] = useState(data.settings.apiKey);

  useEffect(() => {
    localStorage.setItem('edusmart_data', JSON.stringify(data));
  }, [data]);

  const updateSettings = (newSettings: Partial<Settings>) => {
    setData(prev => ({
      ...prev,
      settings: { ...prev.settings, ...newSettings }
    }));
  };

  const handleSaveApiKey = () => {
    updateSettings({ apiKey: tempApiKey });
    setShowApiModal(false);
    Swal.fire({
      title: 'Thành công!',
      text: 'Đã lưu API Key.',
      icon: 'success',
      timer: 1500,
      showConfirmButton: false
    });
  };

  const handleConvertLesson = async (lesson: LessonPlan) => {
    if (!data.settings.apiKey) {
      setShowApiModal(true);
      return;
    }

    setIsProcessing(true);
    try {
      const prompt = PROMPTS.CONVERT_LESSON(lesson.content);
      const result = await callGeminiAI(prompt, data.settings.apiKey);
      
      if (result) {
        const updatedPlans = data.lessonPlans.map(lp => 
          lp.id === lesson.id ? { ...lp, convertedContent: result } : lp
        );
        setData(prev => ({ ...prev, lessonPlans: updatedPlans }));
        setCurrentLesson({ ...lesson, convertedContent: result });
        
        Swal.fire({
          title: 'Hoàn tất!',
          text: 'Giáo án đã được chuyển đổi thành công.',
          icon: 'success'
        });
      }
    } catch (error: any) {
      Swal.fire('Lỗi', error.message, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const addNewLesson = () => {
    const newLesson: LessonPlan = {
      id: Date.now().toString(),
      title: 'Giáo án mới',
      subject: 'Chưa chọn',
      grade: 'Chưa chọn',
      content: '',
      createdAt: new Date().toISOString()
    };
    setData(prev => ({
      ...prev,
      lessonPlans: [newLesson, ...prev.lessonPlans]
    }));
    setCurrentLesson(newLesson);
    setActiveTab('lesson-plans');
  };

  const deleteLesson = (id: string) => {
    Swal.fire({
      title: 'Xác nhận xóa?',
      text: "Bạn không thể hoàn tác hành động này!",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Xóa ngay',
      cancelButtonText: 'Hủy'
    }).then((result) => {
      if (result.isConfirmed) {
        setData(prev => ({
          ...prev,
          lessonPlans: prev.lessonPlans.filter(lp => lp.id !== id)
        }));
        if (currentLesson?.id === id) setCurrentLesson(null);
      }
    });
  };

  const exportToExcel = () => {
    const ws = XLSX.utils.json_to_sheet(data.lessonPlans.map(lp => ({
      Tiêu_đề: lp.title,
      Môn_học: lp.subject,
      Khối: lp.grade,
      Ngày_tạo: new Date(lp.createdAt).toLocaleDateString('vi-VN')
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Giáo án");
    XLSX.writeFile(wb, "Danh_sach_giao_an.xlsx");
  };

  return (
    <div className={cn("min-h-screen flex transition-colors duration-300", data.settings.theme === 'dark' ? "bg-slate-900 text-white" : "bg-slate-50 text-slate-900")}>
      
      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-2xl transition-transform duration-300 lg:relative lg:translate-x-0",
        !isSidebarOpen && "-translate-x-full",
        data.settings.theme === 'dark' && "bg-slate-800 border-r border-slate-700"
      )}>
        <div className="p-6 flex flex-col h-full">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-10 h-10 gradient-bg rounded-xl flex items-center justify-center text-white shadow-lg">
              <BrainCircuit size={24} />
            </div>
            <h1 className="text-xl font-bold gradient-text">EduSmart AI</h1>
          </div>

          <nav className="space-y-2 flex-1">
            <SidebarItem 
              icon={<LayoutDashboard size={20} />} 
              label="Dashboard" 
              active={activeTab === 'dashboard'} 
              onClick={() => setActiveTab('dashboard')} 
            />
            <SidebarItem 
              icon={<FileText size={20} />} 
              label="Giáo án của tôi" 
              active={activeTab === 'lesson-plans'} 
              onClick={() => setActiveTab('lesson-plans')} 
            />
            <SidebarItem 
              icon={<BookOpen size={20} />} 
              label="Thư viện học liệu" 
              active={activeTab === 'library'} 
              onClick={() => setActiveTab('library')} 
            />
            <SidebarItem 
              icon={<SettingsIcon size={20} />} 
              label="Cài đặt" 
              active={activeTab === 'settings'} 
              onClick={() => setActiveTab('settings')} 
            />
          </nav>

          <div className="mt-auto pt-6 border-t border-slate-100 dark:border-slate-700">
            <button 
              onClick={() => setShowApiModal(true)}
              className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-slate-600 dark:text-slate-400"
            >
              <Key size={18} />
              <span className="text-sm font-medium">Cấu hình API Key</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="h-16 bg-white/80 dark:bg-slate-800/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-700 flex items-center justify-between px-6 sticky top-0 z-40">
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="lg:hidden p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg">
            <Menu size={24} />
          </button>
          
          <div className="flex-1 max-w-xl mx-4 hidden sm:block">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input 
                type="text" 
                placeholder="Tìm kiếm giáo án, học liệu..." 
                className="w-full pl-10 pr-4 py-2 bg-slate-100 dark:bg-slate-700 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-primary-start/50"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button 
              onClick={addNewLesson}
              className="gradient-bg text-white px-4 py-2 rounded-full text-sm font-medium flex items-center gap-2 shadow-md hover:opacity-90 transition-opacity"
            >
              <Plus size={18} />
              <span className="hidden md:inline">Tạo giáo án</span>
            </button>
            <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden border-2 border-primary-start">
              <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${data.settings.apiKey || 'default'}`} alt="Avatar" />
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
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <StatCard title="Tổng giáo án" value={data.lessonPlans.length} icon={<FileText className="text-blue-500" />} trend="+2 tuần này" />
                  <StatCard title="Điểm trung bình" value={data.progress.averageScore} icon={<BarChart3 className="text-emerald-500" />} trend="+0.5" />
                  <StatCard title="Chuỗi ngày" value={data.progress.streakDays} icon={<Sparkles className="text-orange-500" />} trend="🔥 Đang duy trì" />
                  <StatCard title="Thời gian học" value="12h 30m" icon={<Clock className="text-purple-500" />} trend="Tuần này" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2 space-y-6">
                    <h2 className="text-xl font-bold flex items-center gap-2">
                      <Sparkles className="text-primary-start" />
                      Gợi ý từ AI Tutor
                    </h2>
                    <div className="glass-card p-6 rounded-2xl border-l-4 border-l-primary-start">
                      <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                        Dựa trên tiến độ của bạn, tôi gợi ý bạn nên cập nhật giáo án <strong>"Đạo hàm"</strong> với công cụ <strong>GeoGebra</strong> để học sinh dễ hình dung hơn về sự biến thiên của hàm số.
                      </p>
                      <button className="mt-4 text-primary-start font-semibold flex items-center gap-1 hover:underline">
                        Xem chi tiết gợi ý <ChevronRight size={16} />
                      </button>
                    </div>

                    <h2 className="text-xl font-bold">Môn học phổ biến</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {data.subjects.map(subject => (
                        <div key={subject.id} className="glass-card p-4 rounded-xl flex items-center gap-4 hover:scale-[1.02] transition-transform cursor-pointer">
                          <div className="w-12 h-12 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-2xl">
                            {getSubjectIcon(subject.icon)}
                          </div>
                          <div>
                            <h3 className="font-bold">{subject.name}</h3>
                            <p className="text-xs text-slate-500">{subject.questionsCount} học liệu số</p>
                          </div>
                          <div className="ml-auto">
                            <div className="w-10 h-10 rounded-full border-2 border-slate-100 dark:border-slate-700 flex items-center justify-center text-xs font-bold">
                              80%
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-6">
                    <h2 className="text-xl font-bold">Tiến độ gần đây</h2>
                    <div className="glass-card p-6 rounded-2xl space-y-4">
                      {data.progress.weakTopics.map((topic, i) => (
                        <div key={i} className="flex items-center justify-between">
                          <span className="text-sm font-medium">{topic}</span>
                          <div className="w-32 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div className="h-full bg-orange-400" style={{ width: `${40 + i * 15}%` }}></div>
                          </div>
                        </div>
                      ))}
                      <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                        <p className="text-xs text-slate-500 text-center italic">"Học tập là một hành trình, không phải đích đến."</p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'lesson-plans' && (
              <motion.div 
                key="lesson-plans"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="h-full flex flex-col"
              >
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-bold">Quản lý Giáo án</h2>
                  <div className="flex gap-2">
                    <button onClick={exportToExcel} className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-600 hover:bg-slate-50 transition-colors">
                      <Download size={20} />
                    </button>
                    <button className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-600 hover:bg-slate-50 transition-colors">
                      <Upload size={20} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 flex-1 min-h-0">
                  {/* List */}
                  <div className="lg:col-span-4 overflow-y-auto pr-2 space-y-4">
                    {data.lessonPlans.length === 0 ? (
                      <div className="text-center py-20 text-slate-400">
                        <FileText size={48} className="mx-auto mb-4 opacity-20" />
                        <p>Chưa có giáo án nào. Hãy tạo mới!</p>
                      </div>
                    ) : (
                      data.lessonPlans.map(lp => (
                        <div 
                          key={lp.id}
                          onClick={() => setCurrentLesson(lp)}
                          className={cn(
                            "p-4 rounded-xl cursor-pointer transition-all border-2",
                            currentLesson?.id === lp.id 
                              ? "bg-white dark:bg-slate-800 border-primary-start shadow-md" 
                              : "bg-white/50 dark:bg-slate-800/50 border-transparent hover:border-slate-200 dark:hover:border-slate-700"
                          )}
                        >
                          <div className="flex justify-between items-start mb-2">
                            <span className="text-xs font-bold px-2 py-1 bg-slate-100 dark:bg-slate-700 rounded text-slate-600 dark:text-slate-400">
                              {lp.subject}
                            </span>
                            <button 
                              onClick={(e) => { e.stopPropagation(); deleteLesson(lp.id); }}
                              className="text-slate-400 hover:text-red-500 transition-colors"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                          <h3 className="font-bold truncate">{lp.title}</h3>
                          <p className="text-xs text-slate-500 mt-1">
                            {new Date(lp.createdAt).toLocaleDateString('vi-VN')}
                          </p>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Editor/Viewer */}
                  <div className="lg:col-span-8 glass-card rounded-2xl flex flex-col overflow-hidden">
                    {currentLesson ? (
                      <>
                        <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/50">
                          <div className="flex items-center gap-4">
                            <input 
                              value={currentLesson.title}
                              onChange={(e) => {
                                const updated = { ...currentLesson, title: e.target.value };
                                setCurrentLesson(updated);
                                setData(prev => ({
                                  ...prev,
                                  lessonPlans: prev.lessonPlans.map(lp => lp.id === updated.id ? updated : lp)
                                }));
                              }}
                              className="bg-transparent font-bold text-lg focus:outline-none border-b border-transparent focus:border-primary-start"
                            />
                          </div>
                          <div className="flex gap-2">
                            <button 
                              onClick={() => handleConvertLesson(currentLesson)}
                              disabled={isProcessing}
                              className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-white rounded-lg text-sm font-medium hover:bg-emerald-600 transition-colors disabled:opacity-50"
                            >
                              {isProcessing ? <Cpu className="animate-spin" size={18} /> : <Sparkles size={18} />}
                              AI Chuyển đổi
                            </button>
                            <button className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg">
                              <Download size={20} />
                            </button>
                          </div>
                        </div>
                        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
                          <div className="space-y-4">
                            <label className="text-xs font-bold uppercase tracking-wider text-slate-400">Nội dung gốc / Ghi chú</label>
                            <textarea 
                              value={currentLesson.content}
                              onChange={(e) => {
                                const updated = { ...currentLesson, content: e.target.value };
                                setCurrentLesson(updated);
                                setData(prev => ({
                                  ...prev,
                                  lessonPlans: prev.lessonPlans.map(lp => lp.id === updated.id ? updated : lp)
                                }));
                              }}
                              placeholder="Dán nội dung giáo án cũ vào đây..."
                              className="w-full h-[400px] p-4 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-start/20 resize-none text-sm"
                            />
                          </div>
                          <div className="space-y-4">
                            <label className="text-xs font-bold uppercase tracking-wider text-slate-400">Kết quả từ AI (Công văn 5512)</label>
                            <div className="w-full h-[400px] p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 overflow-y-auto markdown-body text-sm">
                              {currentLesson.convertedContent ? (
                                <Markdown>{currentLesson.convertedContent}</Markdown>
                              ) : (
                                <div className="h-full flex flex-col items-center justify-center text-slate-400 italic text-center">
                                  <Cpu size={32} className="mb-2 opacity-20" />
                                  <p>Nhấn "AI Chuyển đổi" để tạo giáo án hiện đại</p>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
                        <FileEdit size={64} className="mb-4 opacity-10" />
                        <p>Chọn một giáo án để xem hoặc chỉnh sửa</p>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'library' && (
              <motion.div 
                key="library"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="space-y-8"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold">Thư viện học liệu số</h2>
                  <div className="flex gap-2">
                    <span className="px-3 py-1 bg-primary-start/10 text-primary-start rounded-full text-xs font-bold">
                      {data.subjects.reduce((acc, s) => acc + s.questionsCount, 0)} Tài liệu
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="md:col-span-2 space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {['Ngân hàng câu hỏi', 'Video bài giảng', 'Sơ đồ tư duy', 'Phiếu bài tập'].map((item, i) => (
                        <div key={i} className="glass-card p-6 rounded-2xl hover:border-primary-start transition-colors cursor-pointer group">
                          <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-700 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                            {i === 0 ? <BarChart3 className="text-blue-500" /> : i === 1 ? <Eye className="text-red-500" /> : i === 2 ? <BrainCircuit className="text-emerald-500" /> : <FileText className="text-purple-500" />}
                          </div>
                          <h3 className="font-bold text-lg">{item}</h3>
                          <p className="text-sm text-slate-500 mt-1">Khám phá hàng ngàn tài liệu chất lượng cao được kiểm duyệt.</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  <div className="glass-card p-6 rounded-2xl space-y-6">
                    <h3 className="font-bold flex items-center gap-2">
                      <Lightbulb className="text-yellow-500" />
                      Tài liệu mới nhất
                    </h3>
                    <div className="space-y-4">
                      {[1, 2, 3].map(i => (
                        <div key={i} className="flex gap-3 items-start p-2 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer">
                          <div className="w-10 h-10 rounded bg-slate-100 dark:bg-slate-700 flex-shrink-0" />
                          <div>
                            <p className="text-sm font-medium line-clamp-1">Bộ đề ôn tập HK2 Toán 10</p>
                            <p className="text-[10px] text-slate-400">Cập nhật 2 giờ trước</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    <button className="w-full py-2 text-sm font-bold text-primary-start border border-primary-start/20 rounded-xl hover:bg-primary-start/5 transition-colors">
                      Xem tất cả
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'settings' && (
              <motion.div 
                key="settings"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="max-w-2xl mx-auto space-y-8"
              >
                <h2 className="text-2xl font-bold">Cài đặt hệ thống</h2>
                
                <div className="glass-card p-8 rounded-2xl space-y-8">
                  <section className="space-y-4">
                    <h3 className="font-bold flex items-center gap-2">
                      <Cpu size={20} className="text-primary-start" />
                      Cấu hình AI
                    </h3>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium mb-2">Gemini API Key</label>
                        <div className="flex gap-2">
                          <input 
                            type="password" 
                            value={data.settings.apiKey}
                            readOnly
                            className="flex-1 p-3 bg-slate-100 dark:bg-slate-700 rounded-xl border-none text-sm"
                            placeholder="••••••••••••••••"
                          />
                          <button 
                            onClick={() => { setTempApiKey(data.settings.apiKey); setShowApiModal(true); }}
                            className="px-4 py-2 bg-slate-200 dark:bg-slate-600 rounded-xl text-sm font-medium"
                          >
                            Thay đổi
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2">Model ưu tiên</label>
                        <select 
                          value={data.settings.model}
                          onChange={(e) => updateSettings({ model: e.target.value })}
                          className="w-full p-3 bg-slate-100 dark:bg-slate-700 rounded-xl border-none text-sm"
                        >
                          <option value="gemini-3-flash-preview">Gemini 3 Flash (Nhanh, Hiệu quả)</option>
                          <option value="gemini-3.1-pro-preview">Gemini 3.1 Pro (Thông minh nhất)</option>
                          <option value="gemini-2.5-flash-preview">Gemini 2.5 Flash</option>
                        </select>
                      </div>
                    </div>
                  </section>

                  <section className="space-y-4 pt-8 border-t border-slate-100 dark:border-slate-700">
                    <h3 className="font-bold flex items-center gap-2">
                      <LayoutDashboard size={20} className="text-primary-start" />
                      Giao diện & Trải nghiệm
                    </h3>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium">Chế độ tối (Dark Mode)</p>
                          <p className="text-xs text-slate-500">Tiết kiệm pin và bảo vệ mắt</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input 
                            type="checkbox" 
                            className="sr-only peer" 
                            checked={data.settings.theme === 'dark'}
                            onChange={() => updateSettings({ theme: data.settings.theme === 'dark' ? 'light' : 'dark' })}
                          />
                          <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-start"></div>
                        </label>
                      </div>
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium">Âm thanh thông báo</p>
                          <p className="text-xs text-slate-500">Phát âm thanh khi hoàn tất tác vụ</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input 
                            type="checkbox" 
                            className="sr-only peer" 
                            checked={data.settings.soundEnabled}
                            onChange={() => updateSettings({ soundEnabled: !data.settings.soundEnabled })}
                          />
                          <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-start"></div>
                        </label>
                      </div>
                    </div>
                  </section>

                  <div className="pt-8 flex gap-4">
                    <button 
                      onClick={() => {
                        const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `edusmart_backup_${new Date().toISOString().split('T')[0]}.json`;
                        a.click();
                      }}
                      className="flex-1 flex items-center justify-center gap-2 py-3 bg-slate-100 dark:bg-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors"
                    >
                      <Download size={18} /> Sao lưu dữ liệu
                    </button>
                    <button 
                      onClick={() => {
                        Swal.fire({
                          title: 'Xác nhận reset?',
                          text: "Tất cả dữ liệu sẽ bị xóa vĩnh viễn!",
                          icon: 'warning',
                          showCancelButton: true,
                          confirmButtonText: 'Reset ngay',
                          confirmButtonColor: '#ef4444'
                        }).then(res => {
                          if (res.isConfirmed) {
                            setData(INITIAL_DATA);
                            localStorage.removeItem('edusmart_data');
                            window.location.reload();
                          }
                        });
                      }}
                      className="flex-1 flex items-center justify-center gap-2 py-3 bg-red-50 text-red-600 rounded-xl font-bold hover:bg-red-100 transition-colors"
                    >
                      <Trash2 size={18} /> Xóa toàn bộ
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* API Key Modal */}
      {showApiModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white dark:bg-slate-800 rounded-3xl p-8 max-w-md w-full shadow-2xl space-y-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold">Cấu hình Gemini AI</h3>
              <button onClick={() => setShowApiModal(false)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full">
                <X size={20} />
              </button>
            </div>
            <p className="text-sm text-slate-500">
              Để sử dụng các tính năng AI, bạn cần nhập Gemini API Key. Bạn có thể lấy key miễn phí tại <a href="https://aistudio.google.com/app/apikey" target="_blank" className="text-primary-start underline">AI Studio</a>.
            </p>
            <div className="space-y-4">
              <div className="relative">
                <Key className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input 
                  type="password" 
                  value={tempApiKey}
                  onChange={(e) => setTempApiKey(e.target.value)}
                  placeholder="Nhập API Key của bạn..."
                  className="w-full pl-10 pr-4 py-3 bg-slate-100 dark:bg-slate-700 rounded-xl border-none focus:ring-2 focus:ring-primary-start"
                />
              </div>
              <button 
                onClick={handleSaveApiKey}
                className="w-full py-3 gradient-bg text-white rounded-xl font-bold shadow-lg shadow-primary-start/30 hover:opacity-90 transition-opacity"
              >
                Lưu cấu hình
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

// --- Helper Components ---

function SidebarItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 p-3 rounded-xl transition-all duration-200",
        active 
          ? "bg-linear-to-r from-primary-start to-primary-end text-white shadow-md" 
          : "text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700"
      )}
    >
      {icon}
      <span className="font-semibold text-sm">{label}</span>
      {active && <motion.div layoutId="active-pill" className="ml-auto w-1.5 h-1.5 bg-white rounded-full" />}
    </button>
  );
}

function StatCard({ title, value, icon, trend }: { title: string, value: string | number, icon: React.ReactNode, trend: string }) {
  return (
    <div className="glass-card p-6 rounded-2xl hover:shadow-xl transition-shadow">
      <div className="flex justify-between items-start mb-4">
        <div className="p-3 bg-slate-50 dark:bg-slate-700 rounded-xl">
          {icon}
        </div>
        <span className="text-[10px] font-bold px-2 py-1 bg-slate-100 dark:bg-slate-700 rounded-full text-slate-500">
          {trend}
        </span>
      </div>
      <h3 className="text-slate-500 text-sm font-medium">{title}</h3>
      <p className="text-2xl font-bold mt-1">{value}</p>
    </div>
  );
}

function getSubjectIcon(icon: string) {
  switch (icon) {
    case 'calculator': return '🧮';
    case 'book': return '📖';
    case 'languages': return '🌍';
    case 'atom': return '⚛️';
    default: return '📝';
  }
}
