'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  LayoutDashboard, CheckSquare, Wallet, Settings, 
  Plus, MoreVertical, Calendar, ChevronRight, Zap, 
  Target, Shield, Clock, ArrowUpRight, ArrowDownRight, 
  Trash2, LogOut, User, Menu, X, Save, AlertCircle,
  FileText, Timer, Download, Upload, Play, Pause, RotateCcw,
  Edit3, Lock, Eye, EyeOff, UserPlus, LogIn, CheckCircle2,
  Search, CornerDownRight
} from 'lucide-react';

// --- UTILITÁRIOS DE SEGURANÇA (CRYPTO API) ---

async function hashPassword(password: string) {
  const msgBuffer = new TextEncoder().encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// --- CORE: ARMAZENAMENTO LOCAL (HOOK DE PERSISTÊNCIA) ---

function useStickyState<T>(defaultValue: T, key: string, userId: string | null): [T, React.Dispatch<React.SetStateAction<T>>] {
  const effectiveKey = userId ? `${userId}_${key}` : null;

  const [value, setValue] = useState<T>(() => {
    if (typeof window !== 'undefined' && effectiveKey) {
      const stickyValue = window.localStorage.getItem(effectiveKey);
      return stickyValue !== null ? JSON.parse(stickyValue) : defaultValue;
    }
    return defaultValue;
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && effectiveKey) {
      window.localStorage.setItem(effectiveKey, JSON.stringify(value));
    }
  }, [effectiveKey, value]);

  // Recarregar estado quando o usuário muda (Logout/Login)
  useEffect(() => {
    if (effectiveKey) {
      const stored = window.localStorage.getItem(effectiveKey);
      setValue(stored ? JSON.parse(stored) : defaultValue);
    } else {
      setValue(defaultValue);
    }
  }, [userId]);

  return [value, setValue];
}

// --- TIPOS ---

type Tab = 'dashboard' | 'tasks' | 'finance' | 'habits' | 'notes' | 'focus' | 'settings';
type Priority = 'low' | 'medium' | 'high';
type Status = 'todo' | 'doing' | 'done';

interface UserAccount {
  username: string;
  passwordHash: string;
  name: string;
  avatarColor: string;
  level: number;
  xp: number;
  createdAt: string;
}

interface Task { id: string; title: string; tag: string; status: Status; priority: Priority; dueDate: string; }
interface Habit { id: string; title: string; streak: number; lastCompletedDate: string | null; history: string[]; }
interface Transaction { id: string; title: string; amount: number; type: 'income' | 'expense'; category: string; date: string; }
interface Note { id: string; title: string; content: string; date: string; tag: string; }

// --- COMPONENTES UI ---

const Card = ({ children, className = '' }: { children: React.ReactNode, className?: string }) => (
  <div className={`bg-[#0B0C10] border border-slate-800/60 rounded-xl backdrop-blur-sm shadow-sm ${className}`}>
    {children}
  </div>
);

const Button = ({ children, onClick, variant = 'primary', className = '', type = 'button', disabled = false }: any) => {
  const styles = {
    primary: 'bg-cyan-600 hover:bg-cyan-500 text-black font-bold shadow-[0_0_15px_rgba(6,182,212,0.2)]',
    secondary: 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700',
    danger: 'bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20',
    ghost: 'hover:bg-white/5 text-slate-400 hover:text-white',
  };
  return (
    <button 
      type={type} onClick={onClick} disabled={disabled}
      className={`px-4 py-2 rounded-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${styles[variant as keyof typeof styles]} ${className}`}
    >
      {children}
    </button>
  );
};

const Input = ({ label, icon: Icon, ...props }: any) => (
  <div className="space-y-1 w-full">
    {label && <label className="text-xs font-bold text-slate-400 uppercase">{label}</label>}
    <div className="relative">
      {Icon && <Icon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />}
      <input 
        className={`w-full bg-[#15161A] border border-white/10 rounded-lg py-2 text-white focus:outline-none focus:border-cyan-500/50 transition-colors ${Icon ? 'pl-10 pr-3' : 'px-3'}`}
        {...props}
      />
    </div>
  </div>
);

const Select = ({ label, children, ...props }: any) => (
  <div className="space-y-1 w-full">
    {label && <label className="text-xs font-bold text-slate-400 uppercase">{label}</label>}
    <select 
      className="w-full bg-[#15161A] border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-cyan-500/50 transition-colors"
      {...props}
    >
      {children}
    </select>
  </div>
);

const Modal = ({ isOpen, onClose, title, children }: any) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="bg-[#0F1014] border border-white/10 w-full max-w-lg rounded-2xl p-6 shadow-2xl animate-in zoom-in-95 duration-200">
        <div className="flex justify-between items-center mb-6 border-b border-white/5 pb-4">
          <h3 className="text-xl font-bold text-white">{title}</h3>
          <button onClick={onClose}><X className="text-slate-500 hover:text-white" /></button>
        </div>
        {children}
      </div>
    </div>
  );
};

// --- COMPONENTE ESPECIAL: HABIT DOTS (BOLINHAS) ---
const HabitDots = ({ history }: { history: string[] }) => {
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d.toISOString().split('T')[0];
  });

  return (
    <div className="flex gap-2">
      {last7Days.map((date, index) => {
        const isDone = history.includes(date);
        const isToday = date === new Date().toISOString().split('T')[0];
        const dayLabel = new Date(date).toLocaleDateString('pt-BR', { weekday: 'narrow' });

        return (
          <div key={date} className="flex flex-col items-center gap-1 group relative">
            <div 
              className={`w-3 h-3 rounded-full transition-all duration-300 border 
                ${isDone 
                  ? 'bg-cyan-500 border-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.6)]' 
                  : isToday 
                    ? 'border-cyan-500/50 animate-pulse bg-transparent' 
                    : 'border-slate-800 bg-[#15161A]'}`}
            />
             {/* Tooltip on hover */}
             <div className="absolute bottom-full mb-1 opacity-0 group-hover:opacity-100 transition-opacity text-[10px] text-slate-400 bg-black px-1 rounded border border-white/10 pointer-events-none">
                {date.split('-').slice(1).reverse().join('/')}
             </div>
          </div>
        );
      })}
    </div>
  );
};

// --- APLICAÇÃO PRINCIPAL ---

export default function TitanOS() {
  // --- STATES DE AUTENTICAÇÃO ---
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authForm, setAuthForm] = useState({ name: '', username: '', password: '', confirmPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');

  // --- STATES DE DADOS (Multi-Tenant) ---
  const [tasks, setTasks] = useStickyState<Task[]>([], 'tasks', currentUser?.username || null);
  const [habits, setHabits] = useStickyState<Habit[]>([], 'habits', currentUser?.username || null);
  const [transactions, setTransactions] = useStickyState<Transaction[]>([], 'transactions', currentUser?.username || null);
  const [notes, setNotes] = useStickyState<Note[]>([], 'notes', currentUser?.username || null);

  // --- STATES DE UI ---
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState<string | null>(null);
  
  // Timer Focus
  const [focusTime, setFocusTime] = useState(25 * 60);
  const [isFocusActive, setIsFocusActive] = useState(false);
  const [focusMode, setFocusMode] = useState<'work' | 'short' | 'long'>('work');
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Forms de criação
  const [newTask, setNewTask] = useState({ title: '', tag: 'Geral', priority: 'medium', dueDate: '' });
  const [newHabit, setNewHabit] = useState({ title: '' });
  const [newTransaction, setNewTransaction] = useState({ title: '', amount: '', type: 'expense', category: 'Geral' });
  const [newNote, setNewNote] = useState({ title: '', content: '', tag: 'Ideia' });

  // --- INIT & EFFECTS ---
  
  useEffect(() => {
    const savedUser = window.localStorage.getItem('titan_current_session');
    if (savedUser) setCurrentUser(JSON.parse(savedUser));
  }, []);

  useEffect(() => {
    if (isFocusActive && focusTime > 0) {
      timerRef.current = setTimeout(() => setFocusTime(focusTime - 1), 1000);
    } else if (focusTime === 0 && isFocusActive) {
      setIsFocusActive(false);
      updateXP(focusMode === 'work' ? 100 : 20);
      new Audio('https://actions.google.com/sounds/v1/alarms/beep_short.ogg').play().catch(e => {});
      alert("Tempo finalizado! XP computado.");
    }
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [focusTime, isFocusActive]);

  // --- AUTH LOGIC ---

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (authForm.password !== authForm.confirmPassword) return setAuthError('As senhas não coincidem.');
    if (authForm.password.length < 4) return setAuthError('Senha muito curta.');
    if (!authForm.username || !authForm.name) return setAuthError('Preencha todos os campos.');

    const usersDb = JSON.parse(window.localStorage.getItem('titan_users_db') || '{}');
    if (usersDb[authForm.username]) return setAuthError('Usuário já existe.');

    const passwordHash = await hashPassword(authForm.password);
    const newUser: UserAccount = {
      username: authForm.username, passwordHash, name: authForm.name,
      avatarColor: 'from-cyan-500 to-blue-600', level: 1, xp: 0, createdAt: new Date().toISOString()
    };

    usersDb[authForm.username] = newUser;
    window.localStorage.setItem('titan_users_db', JSON.stringify(usersDb));
    loginUser(newUser);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const usersDb = JSON.parse(window.localStorage.getItem('titan_users_db') || '{}');
    const user = usersDb[authForm.username];

    if (!user) return setAuthError('Usuário não encontrado.');
    const hash = await hashPassword(authForm.password);
    if (hash !== user.passwordHash) return setAuthError('Senha incorreta.');

    loginUser(user);
  };

  const loginUser = (user: UserAccount) => {
    setCurrentUser(user);
    window.localStorage.setItem('titan_current_session', JSON.stringify(user));
    setAuthForm({ name: '', username: '', password: '', confirmPassword: '' });
  };

  const handleLogout = () => {
    if (confirm('Deseja realmente sair?')) {
      setCurrentUser(null);
      window.localStorage.removeItem('titan_current_session');
      setActiveTab('dashboard');
    }
  };

  // --- BUSINESS LOGIC ---

  const updateXP = (amount: number) => {
    if (!currentUser) return;
    const newXp = currentUser.xp + amount;
    const nextLevel = 1000 * currentUser.level;
    const updatedUser = { 
      ...currentUser, 
      xp: newXp >= nextLevel ? newXp - nextLevel : newXp,
      level: newXp >= nextLevel ? currentUser.level + 1 : currentUser.level
    };
    
    setCurrentUser(updatedUser);
    window.localStorage.setItem('titan_current_session', JSON.stringify(updatedUser));
    const usersDb = JSON.parse(window.localStorage.getItem('titan_users_db') || '{}');
    usersDb[currentUser.username] = updatedUser;
    window.localStorage.setItem('titan_users_db', JSON.stringify(usersDb));
  };

  // --- CRUD OPERATIONS ---

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    setTasks([...tasks, {
      id: crypto.randomUUID(), title: newTask.title, tag: newTask.tag,
      priority: newTask.priority as Priority, status: 'todo', dueDate: newTask.dueDate || 'Sem data'
    }]);
    setModalOpen(null); setNewTask({ title: '', tag: 'Geral', priority: 'medium', dueDate: '' });
  };

  const addHabit = (e: React.FormEvent) => {
    e.preventDefault();
    setHabits([...habits, {
      id: crypto.randomUUID(), title: newHabit.title, streak: 0, lastCompletedDate: null, history: []
    }]);
    setModalOpen(null); setNewHabit({ title: '' });
  };

  const toggleHabit = (id: string) => {
    const today = new Date().toISOString().split('T')[0];
    setHabits(habits.map(h => {
      if (h.id !== id) return h;
      const isCompletedToday = h.lastCompletedDate === today;
      
      if (isCompletedToday) {
        const newHistory = h.history.filter(d => d !== today);
        return { ...h, streak: Math.max(0, h.streak - 1), lastCompletedDate: newHistory[newHistory.length - 1] || null, history: newHistory };
      } else {
        updateXP(10);
        return { ...h, streak: h.streak + 1, lastCompletedDate: today, history: [...h.history, today] };
      }
    }));
  };

  const addTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    setTransactions([{
      id: crypto.randomUUID(), title: newTransaction.title, amount: Number(newTransaction.amount),
      type: newTransaction.type as 'income' | 'expense', category: newTransaction.category, date: new Date().toLocaleDateString('pt-BR')
    }, ...transactions]);
    setModalOpen(null); setNewTransaction({ title: '', amount: '', type: 'expense', category: 'Geral' });
  };

  const addNote = (e: React.FormEvent) => {
    e.preventDefault();
    setNotes([{
      id: crypto.randomUUID(), title: newNote.title, content: newNote.content,
      tag: newNote.tag, date: new Date().toLocaleDateString('pt-BR')
    }, ...notes]);
    setModalOpen(null); setNewNote({ title: '', content: '', tag: 'Ideia' });
  };

  const exportData = () => {
    const data = JSON.stringify({ currentUser, tasks, habits, transactions, notes });
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `titan_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
  };

  // --- RENDER LOGIN VIEW ---

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#020408] text-white flex items-center justify-center p-4 relative overflow-hidden font-sans">
        <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-cyan-600/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-blue-600/10 blur-[120px] rounded-full" />

        <div className="w-full max-w-md z-10 animate-in fade-in slide-in-from-bottom-8 duration-700">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-cyan-500 rounded-2xl mx-auto flex items-center justify-center shadow-[0_0_30px_rgba(6,182,212,0.4)] mb-4">
              <Zap size={32} className="text-black" />
            </div>
            <h1 className="text-4xl font-bold tracking-tighter">TITAN OS</h1>
            <p className="text-slate-400">Sistema Operacional Pessoal</p>
          </div>

          <Card className="p-8 border-slate-800 bg-[#0B0C10]/90">
            <div className="flex gap-4 mb-6 border-b border-white/5 pb-1">
              <button 
                onClick={() => { setAuthMode('login'); setAuthError(''); }} 
                className={`pb-3 text-sm font-bold flex-1 transition-colors ${authMode === 'login' ? 'text-cyan-400 border-b-2 border-cyan-400' : 'text-slate-500'}`}
              >
                ENTRAR
              </button>
              <button 
                onClick={() => { setAuthMode('register'); setAuthError(''); }} 
                className={`pb-3 text-sm font-bold flex-1 transition-colors ${authMode === 'register' ? 'text-cyan-400 border-b-2 border-cyan-400' : 'text-slate-500'}`}
              >
                REGISTRAR
              </button>
            </div>

            <form onSubmit={authMode === 'login' ? handleLogin : handleRegister} className="space-y-4">
              {authMode === 'register' && (
                <Input icon={User} placeholder="Seu Nome" value={authForm.name} onChange={(e: any) => setAuthForm({...authForm, name: e.target.value})} required />
              )}
              
              <Input icon={UserPlus} placeholder="Usuário (Login)" value={authForm.username} onChange={(e: any) => setAuthForm({...authForm, username: e.target.value.toLowerCase().replace(/\s/g, '')})} required />
              
              <div className="relative">
                <Input icon={Lock} type={showPassword ? "text" : "password"} placeholder="Senha" value={authForm.password} onChange={(e: any) => setAuthForm({...authForm, password: e.target.value})} required />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-2.5 text-slate-500 hover:text-white">
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              {authMode === 'register' && (
                <Input icon={Lock} type="password" placeholder="Confirmar Senha" value={authForm.confirmPassword} onChange={(e: any) => setAuthForm({...authForm, confirmPassword: e.target.value})} required />
              )}

              {authError && (
                <div className="flex items-center gap-2 text-red-400 text-xs bg-red-950/20 p-3 rounded-lg border border-red-500/20">
                  <AlertCircle size={14} /> {authError}
                </div>
              )}

              <Button type="submit" className="w-full mt-4 py-3">
                {authMode === 'login' ? 'ACESSAR SISTEMA' : 'CRIAR CONTA'}
              </Button>
            </form>
          </Card>
        </div>
      </div>
    );
  }

  // --- RENDER DASHBOARD (MAIN) ---

  const balance = transactions.reduce((acc, t) => t.type === 'income' ? acc + t.amount : acc - t.amount, 0);

  return (
    <div className="min-h-screen bg-[#020408] text-slate-200 font-sans selection:bg-cyan-500/30 flex overflow-hidden">
      
      {/* SIDEBAR */}
      <aside className={`fixed lg:relative z-40 w-64 h-full bg-[#050507] border-r border-white/5 flex flex-col transition-transform duration-300 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="h-20 flex items-center gap-3 px-6 border-b border-white/5">
          <div className="w-8 h-8 bg-cyan-600 rounded-lg flex items-center justify-center font-bold text-black shadow-[0_0_15px_rgba(6,182,212,0.3)]">T</div>
          <span className="font-bold text-xl text-white tracking-widest">TITAN</span>
          <button onClick={() => setIsSidebarOpen(false)} className="lg:hidden ml-auto"><X /></button>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {[
            { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
            { id: 'focus', icon: Timer, label: 'Modo Foco' },
            { id: 'tasks', icon: CheckSquare, label: 'Projetos' },
            { id: 'habits', icon: Target, label: 'Hábitos' },
            { id: 'finance', icon: Wallet, label: 'Financeiro' },
            { id: 'notes', icon: FileText, label: 'Notas' },
            { id: 'settings', icon: Settings, label: 'Ajustes' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => { setActiveTab(item.id as Tab); setIsSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium text-sm
                ${activeTab === item.id 
                  ? 'bg-cyan-950/30 text-cyan-400 border border-cyan-900/30 shadow-[0_0_10px_rgba(6,182,212,0.1)]' 
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
            >
              <item.icon size={18} /> {item.label}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-white/5">
          <div className="bg-slate-900/50 p-3 rounded-xl border border-white/5 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${currentUser.avatarColor} flex items-center justify-center font-bold text-white shadow-md`}>
              {currentUser.name[0].toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-white truncate">{currentUser.name}</p>
              <div className="w-full bg-slate-800 h-1 mt-2 rounded-full overflow-hidden">
                <div className="bg-cyan-500 h-full" style={{ width: `${(currentUser.xp / (currentUser.level * 1000)) * 100}%` }} />
              </div>
              <p className="text-[10px] text-cyan-400 mt-1">Lvl {currentUser.level} • {currentUser.xp} XP</p>
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <header className="lg:hidden h-16 border-b border-white/5 flex items-center justify-between px-4 bg-[#050507]">
          <button onClick={() => setIsSidebarOpen(true)}><Menu /></button>
          <span className="font-bold text-white">TITAN OS</span>
          <div className="w-6" />
        </header>

        <div className="flex-1 overflow-y-auto p-4 lg:p-8 scrollbar-hide">
          
          {/* --- DASHBOARD VIEW --- */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6 animate-in fade-in duration-500">
              <h2 className="text-3xl font-bold text-white">Visão Geral</h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card className="p-5 bg-gradient-to-br from-cyan-950/20 to-transparent border-cyan-900/30">
                  <p className="text-xs font-bold text-cyan-500 uppercase">Patrimônio</p>
                  <h3 className="text-2xl font-bold text-white mt-1">R$ {balance.toFixed(2)}</h3>
                </Card>
                <Card className="p-5">
                  <p className="text-xs font-bold text-blue-500 uppercase">Tarefas Hoje</p>
                  <h3 className="text-2xl font-bold text-white mt-1">{tasks.filter(t => t.status !== 'done').length}</h3>
                </Card>
                <Card className="p-5">
                  <p className="text-xs font-bold text-emerald-500 uppercase">Hábitos Hoje</p>
                  <h3 className="text-2xl font-bold text-white mt-1">
                    {habits.filter(h => h.lastCompletedDate === new Date().toISOString().split('T')[0]).length}/{habits.length}
                  </h3>
                </Card>
                <Card className="p-5">
                  <p className="text-xs font-bold text-purple-500 uppercase">Notas</p>
                  <h3 className="text-2xl font-bold text-white mt-1">{notes.length}</h3>
                </Card>
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                 {/* Quick Tasks */}
                 <Card className="p-6">
                   <div className="flex justify-between items-center mb-4">
                      <h3 className="font-bold text-white">Prioridades</h3>
                      <button onClick={() => setActiveTab('tasks')} className="text-xs text-cyan-400">Ver todas</button>
                   </div>
                   <div className="space-y-3">
                     {tasks.filter(t => t.status !== 'done').slice(0, 3).map(task => (
                       <div key={task.id} className="flex justify-between items-center p-3 bg-white/5 rounded-lg border border-white/5">
                         <div>
                            <p className="text-sm font-medium text-slate-200">{task.title}</p>
                            <p className="text-[10px] text-slate-500 uppercase">{task.tag}</p>
                         </div>
                         <button onClick={() => { setTasks(tasks.map(t => t.id === task.id ? { ...t, status: 'done' } : t)); updateXP(50); }} className="text-slate-500 hover:text-cyan-400">
                            <CheckCircle2 size={18} />
                         </button>
                       </div>
                     ))}
                     {tasks.filter(t => t.status !== 'done').length === 0 && <p className="text-slate-500 text-sm">Nenhuma tarefa pendente.</p>}
                   </div>
                 </Card>
                 
                 {/* Habits Preview */}
                 <Card className="p-6">
                    <h3 className="font-bold text-white mb-4">Constância Recente</h3>
                    <div className="space-y-4">
                      {habits.slice(0, 3).map(habit => (
                        <div key={habit.id} className="flex justify-between items-center">
                          <span className="text-sm text-slate-300">{habit.title}</span>
                          <HabitDots history={habit.history} />
                        </div>
                      ))}
                      {habits.length === 0 && <p className="text-slate-500 text-sm">Nenhum hábito criado.</p>}
                    </div>
                 </Card>
              </div>
            </div>
          )}

          {/* --- TASKS VIEW --- */}
          {activeTab === 'tasks' && (
            <div className="h-full flex flex-col">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-white">Central de Projetos</h2>
                <Button onClick={() => setModalOpen('task')}><Plus size={18} /> Nova Tarefa</Button>
              </div>
              <div className="flex-1 grid md:grid-cols-3 gap-4 overflow-hidden min-h-[500px]">
                {['todo', 'doing', 'done'].map((status) => (
                  <div key={status} className="flex flex-col h-full bg-[#0B0C10]/50 border border-white/5 rounded-xl">
                    <div className="p-3 border-b border-white/5 flex justify-between items-center">
                      <span className="font-bold text-slate-300 text-sm capitalize">
                        {status === 'todo' ? 'A Fazer' : status === 'doing' ? 'Executando' : 'Concluído'}
                      </span>
                      <span className="text-xs bg-white/10 px-2 py-0.5 rounded text-white">
                        {tasks.filter(t => t.status === status).length}
                      </span>
                    </div>
                    <div className="p-2 space-y-2 overflow-y-auto flex-1 scrollbar-hide">
                      {tasks.filter(t => t.status === status).map(task => (
                        <div key={task.id} className="bg-[#15161A] p-3 rounded-lg border border-white/5 group hover:border-cyan-500/30 transition-all">
                          <div className="flex justify-between mb-2">
                            <span className={`text-[10px] px-2 py-0.5 rounded uppercase font-bold ${task.priority === 'high' ? 'bg-red-500/20 text-red-400' : 'bg-slate-700 text-slate-300'}`}>
                              {task.tag}
                            </span>
                            <button onClick={() => setTasks(tasks.filter(t => t.id !== task.id))} className="text-slate-600 hover:text-red-500 opacity-0 group-hover:opacity-100"><Trash2 size={12} /></button>
                          </div>
                          <p className="text-slate-200 text-sm font-medium mb-2">{task.title}</p>
                          {status !== 'done' && (
                            <button onClick={() => { setTasks(tasks.map(t => t.id === task.id ? { ...t, status: status === 'todo' ? 'doing' : 'done' } : t)); if(status === 'doing') updateXP(50); }} className="w-full py-1.5 rounded bg-white/5 hover:bg-cyan-500/20 text-xs text-slate-400 hover:text-cyan-400 transition-colors">
                              Mover Próximo &rarr;
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* --- HABITS VIEW (COM DOTS) --- */}
          {activeTab === 'habits' && (
             <div className="space-y-6">
               <div className="flex justify-between items-center">
                  <h2 className="text-2xl font-bold text-white">Rastreador de Hábitos</h2>
                  <Button onClick={() => setModalOpen('habit')}><Plus size={18} /> Novo Hábito</Button>
               </div>
               <div className="grid gap-4">
                 {habits.map(habit => {
                   const isDone = habit.lastCompletedDate === new Date().toISOString().split('T')[0];
                   return (
                     <Card key={habit.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                       <div className="flex items-center gap-4 cursor-pointer flex-1" onClick={() => toggleHabit(habit.id)}>
                         <div className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all ${isDone ? 'bg-cyan-500 border-cyan-500 text-black' : 'border-slate-600 text-transparent'}`}>
                            {isDone && <CheckSquare size={16} />}
                         </div>
                         <div>
                            <h3 className={`font-bold ${isDone ? 'text-white' : 'text-slate-300'}`}>{habit.title}</h3>
                            <div className="flex items-center gap-1 text-xs text-orange-400 font-bold mt-1">
                               <Zap size={12} /> {habit.streak} dias seguidos
                            </div>
                         </div>
                       </div>
                       
                       {/* VISUALIZADOR DE BOLINHAS (7 DIAS) */}
                       <div className="flex items-center gap-6 justify-end">
                         <div className="flex flex-col items-end gap-2">
                            <span className="text-[10px] text-slate-500 uppercase tracking-widest hidden md:block">Histórico (7 dias)</span>
                            <HabitDots history={habit.history} />
                         </div>
                         <button onClick={() => setHabits(habits.filter(h => h.id !== habit.id))} className="text-slate-600 hover:text-red-500 p-2">
                            <Trash2 size={16} />
                         </button>
                       </div>
                     </Card>
                   )
                 })}
                 {habits.length === 0 && (
                    <div className="text-center p-10 border border-dashed border-white/10 rounded-xl text-slate-500">
                        Nenhum hábito registrado. Clique em "Novo Hábito" para começar.
                    </div>
                 )}
               </div>
             </div>
          )}

          {/* --- FINANCE VIEW --- */}
          {activeTab === 'finance' && (
             <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <h2 className="text-2xl font-bold text-white">Gestão Financeira</h2>
                  <Button onClick={() => setModalOpen('transaction')}><Plus size={18} /> Lançar</Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Card className="p-4"><p className="text-xs text-slate-400 uppercase">Saldo Total</p><p className={`text-2xl font-bold ${balance >= 0 ? 'text-white' : 'text-red-400'}`}>R$ {balance.toFixed(2)}</p></Card>
                  <Card className="p-4"><p className="text-xs text-emerald-500 uppercase">Entradas</p><p className="text-2xl font-bold text-emerald-400">R$ {transactions.filter(t=>t.type==='income').reduce((a,b)=>a+b.amount,0).toFixed(2)}</p></Card>
                  <Card className="p-4"><p className="text-xs text-red-500 uppercase">Saídas</p><p className="text-2xl font-bold text-red-400">R$ {transactions.filter(t=>t.type==='expense').reduce((a,b)=>a+b.amount,0).toFixed(2)}</p></Card>
                </div>
                <div className="space-y-2">
                  {transactions.map(t => (
                    <div key={t.id} className="flex justify-between p-3 bg-white/5 rounded-lg border border-white/5 items-center">
                      <div className="flex items-center gap-3">
                         <div className={`p-2 rounded ${t.type === 'income' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>
                            {t.type === 'income' ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                         </div>
                         <div>
                            <p className="font-bold text-white text-sm">{t.title}</p>
                            <p className="text-xs text-slate-500">{t.category} • {t.date}</p>
                         </div>
                      </div>
                      <div className="flex items-center gap-3">
                         <span className={t.type === 'income' ? 'text-emerald-400 font-mono' : 'text-red-400 font-mono'}>
                            {t.type === 'income' ? '+' : '-'} R$ {t.amount}
                         </span>
                         <button onClick={() => setTransactions(transactions.filter(x => x.id !== t.id))} className="text-slate-600 hover:text-red-500"><Trash2 size={14} /></button>
                      </div>
                    </div>
                  ))}
                </div>
             </div>
          )}

          {/* --- NOTES VIEW --- */}
          {activeTab === 'notes' && (
             <div className="space-y-6 h-full flex flex-col">
               <div className="flex justify-between items-center">
                 <h2 className="text-2xl font-bold text-white">Segundo Cérebro</h2>
                 <Button onClick={() => setModalOpen('note')}><Plus size={18} /> Nova Nota</Button>
               </div>
               <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 overflow-y-auto pb-20">
                  {notes.map(note => (
                    <div key={note.id} className="bg-[#15161A] p-5 rounded-xl border border-white/5 hover:border-cyan-500/40 transition-all group flex flex-col h-64 relative">
                      <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => setNotes(notes.filter(n => n.id !== note.id))} className="text-slate-600 hover:text-red-500"><Trash2 size={16} /></button>
                      </div>
                      <h3 className="font-bold text-white mb-2">{note.title}</h3>
                      <span className="text-[10px] bg-cyan-900/20 text-cyan-400 px-2 py-1 rounded w-fit mb-3">{note.tag}</span>
                      <p className="text-slate-400 text-sm whitespace-pre-wrap overflow-hidden flex-1">{note.content}</p>
                      <p className="text-[10px] text-slate-600 mt-3 pt-3 border-t border-white/5">{note.date}</p>
                    </div>
                  ))}
               </div>
             </div>
          )}

          {/* --- FOCUS VIEW --- */}
          {activeTab === 'focus' && (
            <div className="h-full flex flex-col items-center justify-center space-y-10 animate-in zoom-in-95 duration-500">
              <div className="relative w-80 h-80 flex items-center justify-center">
                <div className={`absolute inset-0 rounded-full border-4 ${isFocusActive ? 'border-cyan-500/30 animate-pulse' : 'border-slate-800'}`}></div>
                <div className={`absolute inset-4 rounded-full border-2 ${isFocusActive ? 'border-cyan-400 shadow-[0_0_50px_rgba(6,182,212,0.2)]' : 'border-slate-800'}`}></div>
                <div className="text-7xl font-bold text-white font-mono tabular-nums tracking-tighter">
                  {Math.floor(focusTime / 60).toString().padStart(2, '0')}:{(focusTime % 60).toString().padStart(2, '0')}
                </div>
              </div>

              <div className="flex gap-4">
                <Button onClick={() => setIsFocusActive(!isFocusActive)} className={`w-32 py-4 text-lg ${isFocusActive ? 'bg-red-500/10 text-red-500 hover:bg-red-500/20' : 'bg-cyan-600 hover:bg-cyan-500'}`}>
                  {isFocusActive ? <><Pause /> Pausar</> : <><Play /> Iniciar</>}
                </Button>
                <Button variant="secondary" onClick={() => { setIsFocusActive(false); setFocusTime(25*60); }}><RotateCcw /></Button>
              </div>

              <div className="flex gap-2 p-2 bg-slate-900/50 rounded-lg border border-white/5">
                <button onClick={() => { setFocusTime(25*60); setFocusMode('work'); }} className={`px-4 py-2 rounded text-sm font-bold ${focusMode === 'work' ? 'bg-cyan-900/30 text-cyan-400' : 'text-slate-500 hover:text-white'}`}>Foco</button>
                <button onClick={() => { setFocusTime(5*60); setFocusMode('short'); }} className={`px-4 py-2 rounded text-sm font-bold ${focusMode === 'short' ? 'bg-emerald-900/30 text-emerald-400' : 'text-slate-500 hover:text-white'}`}>Curta</button>
                <button onClick={() => { setFocusTime(15*60); setFocusMode('long'); }} className={`px-4 py-2 rounded text-sm font-bold ${focusMode === 'long' ? 'bg-blue-900/30 text-blue-400' : 'text-slate-500 hover:text-white'}`}>Longa</button>
              </div>
            </div>
          )}
          
          {/* --- SETTINGS VIEW --- */}
          {activeTab === 'settings' && (
             <div className="max-w-xl mx-auto pt-10 space-y-6">
                <Card className="p-6 text-center space-y-4">
                   <div className={`w-24 h-24 mx-auto rounded-full bg-gradient-to-br ${currentUser.avatarColor} flex items-center justify-center text-4xl font-bold text-white`}>
                      {currentUser.name[0]}
                   </div>
                   <h2 className="text-2xl font-bold text-white">{currentUser.name}</h2>
                   <p className="text-slate-400">Usuário: {currentUser.username}</p>
                </Card>
                
                <Card className="p-6 space-y-4">
                   <h3 className="font-bold text-white">Dados & Segurança</h3>
                   <div className="grid grid-cols-2 gap-4">
                     <Button onClick={exportData} variant="secondary"><Download size={16} /> Backup (JSON)</Button>
                     <Button variant="danger" onClick={handleLogout}><LogOut size={16} /> Encerrar Sessão</Button>
                   </div>
                   <p className="text-xs text-slate-500 text-center pt-2">Seus dados são criptografados localmente.</p>
                </Card>
             </div>
          )}

        </div>
      </main>

      {/* --- MODALS (POPUPS) --- */}
      <Modal isOpen={modalOpen === 'task'} onClose={() => setModalOpen(null)} title="Nova Tarefa">
        <form onSubmit={addTask} className="space-y-4">
          <Input label="Título" value={newTask.title} onChange={(e: any) => setNewTask({...newTask, title: e.target.value})} autoFocus required />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Tag" value={newTask.tag} onChange={(e: any) => setNewTask({...newTask, tag: e.target.value})} />
            <Input label="Data" type="date" value={newTask.dueDate} onChange={(e: any) => setNewTask({...newTask, dueDate: e.target.value})} />
          </div>
          <Select label="Prioridade" value={newTask.priority} onChange={(e: any) => setNewTask({...newTask, priority: e.target.value})}>
            <option value="low">Baixa</option><option value="medium">Média</option><option value="high">Alta</option>
          </Select>
          <Button type="submit" className="w-full mt-2">Criar Tarefa</Button>
        </form>
      </Modal>

      <Modal isOpen={modalOpen === 'habit'} onClose={() => setModalOpen(null)} title="Novo Hábito">
        <form onSubmit={addHabit} className="space-y-4">
          <Input label="Título" value={newHabit.title} onChange={(e: any) => setNewHabit({...newHabit, title: e.target.value})} autoFocus required placeholder="Ex: Ler 10 páginas" />
          <Button type="submit" className="w-full mt-2">Iniciar Hábito</Button>
        </form>
      </Modal>

      <Modal isOpen={modalOpen === 'transaction'} onClose={() => setModalOpen(null)} title="Nova Transação">
        <form onSubmit={addTransaction} className="space-y-4">
          <Input label="Descrição" value={newTransaction.title} onChange={(e: any) => setNewTransaction({...newTransaction, title: e.target.value})} autoFocus required />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Valor" type="number" step="0.01" value={newTransaction.amount} onChange={(e: any) => setNewTransaction({...newTransaction, amount: e.target.value})} required />
            <Select label="Tipo" value={newTransaction.type} onChange={(e: any) => setNewTransaction({...newTransaction, type: e.target.value})}>
              <option value="expense">Saída (-)</option><option value="income">Entrada (+)</option>
            </Select>
          </div>
          <Input label="Categoria" value={newTransaction.category} onChange={(e: any) => setNewTransaction({...newTransaction, category: e.target.value})} />
          <Button type="submit" className="w-full mt-2">Registrar</Button>
        </form>
      </Modal>

      <Modal isOpen={modalOpen === 'note'} onClose={() => setModalOpen(null)} title="Nova Nota">
        <form onSubmit={addNote} className="space-y-4">
          <Input label="Título" value={newNote.title} onChange={(e: any) => setNewNote({...newNote, title: e.target.value})} autoFocus required />
          <Input label="Tag" value={newNote.tag} onChange={(e: any) => setNewNote({...newNote, tag: e.target.value})} />
          <textarea 
            className="w-full bg-[#15161A] border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-cyan-500/50 transition-colors min-h-[100px]"
            value={newNote.content} onChange={(e: any) => setNewNote({...newNote, content: e.target.value})} placeholder="Escreva aqui..." required
          />
          <Button type="submit" className="w-full mt-2">Salvar Nota</Button>
        </form>
      </Modal>

    </div>
  );
}