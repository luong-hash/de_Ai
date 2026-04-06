import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { QuizConfig, QuizQuestion, BloomLevel, HistoryItem } from './types';
import ConfigPanel from './components/ConfigPanel';
import QuizCard from './components/QuizCard';
import HistoryModal from './components/HistoryModal';
import ApiKeyModal from './components/ApiKeyModal';
import { generateQuizFromContent } from './services/geminiService';
import { Download, History, BrainCircuit, Copy, Check, Maximize, Minimize, FileCode, KeyRound } from 'lucide-react';
import { exportQuizToHTML } from './utils/exportUtils';

const API_KEY_STORAGE = 'gemini_user_api_key';

const App: React.FC = () => {
  // --- State ---
  const [config, setConfig] = useState<QuizConfig>({
    subject: "Toán",
    grade: "12",
    questionCount: 10,
    bloomLevels: [BloomLevel.KNOWLEDGE, BloomLevel.COMPREHENSION],
    optionCount: 4,
    isTrueFalse: false,
    sourceText: "",
  });
  
  const [files, setFiles] = useState<File[]>([]);
  const [generatedQuiz, setGeneratedQuiz] = useState<QuizQuestion[] | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [isCopied, setIsCopied] = useState(false);

  // API Key state
  const [apiKey, setApiKey] = useState<string>('');
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);
  
  // Other modals
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const resultPanelRef = React.useRef<HTMLDivElement>(null);

  // --- Effects ---
  useEffect(() => {
    // Load quiz history
    const saved = localStorage.getItem('quizHistory');
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse history", e);
      }
    }

    // Load API Key - nếu chưa có thì mở modal
    const savedKey = localStorage.getItem(API_KEY_STORAGE);
    if (savedKey && savedKey.trim()) {
      setApiKey(savedKey.trim());
    } else {
      setIsApiKeyModalOpen(true);
    }

    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // --- Handlers ---
  const handleGenerate = async () => {
    if (files.length === 0 && !config.sourceText?.trim()) return;
    setIsGenerating(true);
    setError(null);
    setGeneratedQuiz(null);

    try {
      const questions = await generateQuizFromContent(files, config, apiKey);
      
      // Ensure unique IDs for React keys and deletion logic
      const questionsWithUniqueIds = questions.map((q, index) => ({
        ...q,
        id: Date.now() + index
      }));
      
      setGeneratedQuiz(questionsWithUniqueIds);
      
      // Save to history
      const newHistoryItem: HistoryItem = {
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        title: `${config.subject} - Lớp ${config.grade}`,
        questions: questionsWithUniqueIds
      };
      
      const newHistory = [newHistoryItem, ...history];
      setHistory(newHistory);
      localStorage.setItem('quizHistory', JSON.stringify(newHistory));

    } catch (err: any) {
      setError(err.message || "Đã xảy ra lỗi không xác định.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteQuestion = (id: number) => {
    if (!generatedQuiz) return;
    
    const updatedQuiz = generatedQuiz.filter(q => q.id !== id);
    setGeneratedQuiz(updatedQuiz);
  };

  const handleUpdateQuestion = (updatedQuestion: QuizQuestion) => {
    if (!generatedQuiz) return;
    const updatedQuiz = generatedQuiz.map(q => q.id === updatedQuestion.id ? updatedQuestion : q);
    setGeneratedQuiz(updatedQuiz);
  };

  const handleExportExcel = () => {
    if (!generatedQuiz) return;

    const exportData = generatedQuiz.map(q => {
      const row: any = {
        "ID": q.id,
        "Câu hỏi": q.question_content,
      };
      
      q.options.forEach(o => {
        row[`Đáp án ${o.key}`] = o.text;
      });
      
      row["Đáp án đúng"] = q.correct_answer;
      row["Mức độ"] = q.level;
      
      return row;
    });

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Quiz");
    XLSX.writeFile(wb, `Quiz_${config.subject}_${Date.now()}.xlsx`);
  };

  const handleCopyJSON = async () => {
    if (!generatedQuiz) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(generatedQuiz, null, 2));
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy JSON", err);
    }
  };

  const loadHistoryItem = (item: HistoryItem) => {
    // Ensure unique IDs even for history items
    const sanitizedQuestions = item.questions.map((q, index) => ({
        ...q,
        id: Date.now() + index
    }));
    setGeneratedQuiz(sanitizedQuestions);
    setIsHistoryModalOpen(false);
  };

  const deleteHistoryItem = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const newHistory = history.filter(h => h.id !== id);
    setHistory(newHistory);
    localStorage.setItem('quizHistory', JSON.stringify(newHistory));
  };

  const toggleFullScreen = () => {
    if (!resultPanelRef.current) return;
    
    if (!document.fullscreenElement) {
      resultPanelRef.current.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable full-screen mode: \${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  const handleExportHTML = () => {
    if (!generatedQuiz) return;
    exportQuizToHTML(generatedQuiz, config);
  };

  // --- Render ---
  return (
    <div className="min-h-screen flex flex-col font-sans text-slate-800">
      
      {/* Header - Increased Opacity */}
      <header className="bg-white/90 backdrop-blur-md border-b border-white/40 sticky top-0 z-30 shadow-sm">
        <div className="max-w-[1600px] mx-auto px-4 h-16 flex justify-between items-center">
            <div className="flex items-center gap-3">
                <img 
                  src="/logo.png"
                  alt="SmartQuiz AI Logo"
                  className="w-10 h-10 rounded-xl shadow-lg shadow-blue-500/20"
                />
                <div>
                    <h1 className="font-bold text-xl text-slate-800 leading-tight drop-shadow-sm">SMARTQUIZ AI</h1>
                    <p className="text-xs text-slate-600 font-bold tracking-wide">Hệ thống tạo câu hỏi trắc nghiệm của bạn</p>
                </div>
            </div>

            <div className="flex items-center gap-2">
                {/* API Key Status Button */}
                <button
                    onClick={() => setIsApiKeyModalOpen(true)}
                    title={apiKey ? `API Key: ${apiKey.slice(0,8)}...` : 'Chưa có API Key'}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg font-semibold transition-all border shadow-sm active:scale-95 backdrop-blur-sm text-sm
                        ${apiKey
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100 animate-pulse'
                        }`
                    }
                >
                    <KeyRound className="w-4 h-4" />
                    <span className="hidden sm:inline">{apiKey ? 'API Key ✓' : 'Nhập API Key'}</span>
                </button>

                {/* History Button */}
                <button 
                    onClick={() => setIsHistoryModalOpen(true)}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/70 hover:bg-white/90 text-slate-800 font-semibold transition-colors border border-white/50 shadow-sm active:scale-95 backdrop-blur-sm"
                >
                    <History className="w-4 h-4" />
                    <span className="hidden sm:inline">Lịch sử</span>
                    {history.length > 0 && (
                        <span className="bg-slate-200/80 text-slate-700 text-xs px-2 py-0.5 rounded-full font-bold shadow-inner">
                            {history.length}
                        </span>
                    )}
                </button>
            </div>
        </div>
      </header>

      {/* Main Content Layout */}
      <main className="flex-1 flex flex-col md:flex-row max-w-[1600px] mx-auto w-full p-4 gap-6 h-[calc(100vh-64px)] overflow-hidden">
            
            {/* Left Panel: Config */}
            <div className="w-full md:w-[400px] flex-shrink-0 h-full overflow-hidden flex flex-col">
                <ConfigPanel 
                    config={config} 
                    setConfig={setConfig} 
                    files={files} 
                    setFiles={setFiles}
                    isGenerating={isGenerating}
                    onGenerate={handleGenerate}
                />
            </div>

            {/* Right Panel: Results - Increased Opacity */}
            <div 
                ref={resultPanelRef}
                className={`flex-1 h-full flex flex-col bg-white/85 backdrop-blur-xl rounded-2xl shadow-xl border border-white/60 overflow-hidden relative ${isFullscreen ? 'p-4 bg-slate-50' : ''}`}
            >
                
                {/* Result Header */}
                <div className="px-6 py-4 border-b border-slate-200/50 flex justify-between items-center bg-white/95 sticky top-0 z-10 backdrop-blur-md">
                    <h2 className="font-bold text-lg text-slate-800 flex items-center gap-2 drop-shadow-sm">
                        {generatedQuiz ? (
                            <>Kết quả: <span className="text-blue-700">{generatedQuiz.length} câu hỏi</span></>
                        ) : (
                            'Khu vực hiển thị'
                        )}
                    </h2>
                    {generatedQuiz && (
                        <div className="flex gap-2">
                             <button 
                                onClick={handleCopyJSON}
                                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-white transition-all shadow-md font-medium text-xs backdrop-blur-sm
                                    \${isCopied 
                                        ? 'bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/30' 
                                        : 'bg-slate-700 hover:bg-slate-800 shadow-slate-500/20'
                                    }
                                `}
                            >
                                {isCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} 
                                {isCopied ? "Đã chép" : "JSON"}
                            </button>
                            <button 
                                onClick={handleExportExcel}
                                className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all shadow-md shadow-green-500/20 font-medium text-xs"
                                title="Xuất file Excel cho giáo viên"
                            >
                                <Download className="w-4 h-4" /> Excel
                            </button>
                            <button 
                                onClick={handleExportHTML}
                                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all shadow-lg shadow-blue-500/30 font-bold text-sm"
                                title="Xuất bản file trắc nghiệm cho học sinh làm bài"
                            >
                                <FileCode className="w-4 h-4" /> Xuất bản HTML
                            </button>
                            <button 
                                onClick={toggleFullScreen}
                                className="flex items-center justify-center w-10 h-10 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 transition-all border border-slate-200"
                                title={isFullscreen ? "Thu nhỏ" : "Toàn màn hình"}
                            >
                                {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
                            </button>
                        </div>
                    )}
                </div>

                {/* Content Area */}
                <div className="flex-1 overflow-y-auto p-6 scroll-smooth">
                    {error && (
                        <div className="bg-red-50 border border-red-200 text-red-700 p-6 rounded-xl shadow-lg animate-in slide-in-from-top-2">
                            <h3 className="font-bold text-lg mb-2">Đã xảy ra lỗi</h3>
                            <p>{error}</p>
                        </div>
                    )}

                    {!generatedQuiz && !isGenerating && !error && (
                        <div className="h-full flex flex-col items-center justify-center text-slate-500">
                            <div className="w-24 h-24 bg-white/50 rounded-full flex items-center justify-center mb-6 shadow-inner border border-white/60">
                                <BrainCircuit className="w-10 h-10 opacity-60 text-slate-600" />
                            </div>
                            <p className="text-lg font-bold text-slate-700 drop-shadow-sm">Sẵn sàng tạo câu hỏi</p>
                            <p className="text-sm mt-2 max-w-md text-center text-slate-600 font-medium">Tải lên tài liệu ở bảng bên trái và nhấn "Tạo Quiz Ngay" để bắt đầu.</p>
                        </div>
                    )}

                    {isGenerating && (
                        <div className="h-full flex flex-col items-center justify-center">
                            <div className="relative mb-8">
                                <div className="w-20 h-20 border-4 border-white/50 rounded-full"></div>
                                <div className="w-20 h-20 border-4 border-primary border-t-transparent rounded-full animate-spin absolute top-0 left-0 shadow-lg"></div>
                            </div>
                            <p className="text-lg font-bold text-slate-800 mb-2 drop-shadow-sm">Đang phân tích tài liệu...</p>
                            <p className="text-slate-600 text-sm font-medium">AI đang soạn thảo câu hỏi theo chuẩn GDPT 2018</p>
                        </div>
                    )}

                    {generatedQuiz && (
                        <div className="max-w-4xl mx-auto pb-10 space-y-6">
                            {generatedQuiz.map((q, idx) => (
                                <QuizCard 
                                    key={q.id} // Use ID instead of index for safer deletion rendering
                                    question={q} 
                                    index={idx} 
                                    onDelete={handleDeleteQuestion}
                                    onUpdate={handleUpdateQuestion}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </div>
      </main>
      
      <HistoryModal 
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        history={history}
        onSelect={loadHistoryItem}
        onDelete={deleteHistoryItem}
      />

      {/* API Key Modal */}
      <ApiKeyModal
        isOpen={isApiKeyModalOpen}
        currentKey={apiKey}
        onSave={(key) => {
          setApiKey(key);
          localStorage.setItem(API_KEY_STORAGE, key);
          setIsApiKeyModalOpen(false);
        }}
        onClose={apiKey ? () => setIsApiKeyModalOpen(false) : undefined}
      />
    </div>
  );
};

export default App;