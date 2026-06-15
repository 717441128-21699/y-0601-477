import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Receipt,
  BarChart3,
  ShieldCheck,
  Wallet,
  Workflow,
  PieChart,
  User,
  ChevronRight,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { useAuthStore } from '@/store';
import { UserRole } from '@/types';
import { ROLE_LABELS } from '@/utils/constants';

interface RoleQuickLogin {
  role: UserRole;
  label: string;
  description: string;
  color: string;
  bgColor: string;
}

const roleQuickLogins: RoleQuickLogin[] = [
  {
    role: 'employee',
    label: '员工',
    description: '提交报销、查看进度',
    color: 'text-primary-600',
    bgColor: 'from-primary-50 to-primary-100/50 border-primary-200 hover:shadow-primary-500/10',
  },
  {
    role: 'supervisor',
    label: '部门主管',
    description: '审批报销、预算监控',
    color: 'text-accent-600',
    bgColor: 'from-accent-50 to-accent-100/50 border-accent-200 hover:shadow-accent-500/10',
  },
  {
    role: 'finance',
    label: '财务',
    description: '财务审核、支付管理',
    color: 'text-success-600',
    bgColor: 'from-success-50 to-success-100/50 border-success-200 hover:shadow-success-500/10',
  },
  {
    role: 'ceo',
    label: '总经理',
    description: '全局数据、预算配置',
    color: 'text-warning-600',
    bgColor: 'from-warning-50 to-warning-100/50 border-warning-200 hover:shadow-warning-500/10',
  },
];

const coreValues = [
  {
    icon: ShieldCheck,
    title: '智能核验',
    description: 'AI发票真伪识别，自动查重验真',
    color: 'from-accent-400 to-accent-600',
  },
  {
    icon: Wallet,
    title: '预算管控',
    description: '多维度预算预警，实时费用监控',
    color: 'from-success-400 to-success-600',
  },
  {
    icon: Workflow,
    title: '多级审批',
    description: '灵活审批流程，自动越级催办',
    color: 'from-warning-400 to-warning-600',
  },
  {
    icon: PieChart,
    title: '数据分析',
    description: '可视化报表洞察，智能决策支持',
    color: 'from-primary-400 to-primary-600',
  },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, isAuthenticated } = useAuthStore();

  const [email, setEmail] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('employee');
  const [isLoading, setIsLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/');
    }
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setIsLoading(true);

    await new Promise((resolve) => setTimeout(resolve, 600));

    const success = login(email, selectedRole);
    if (success) {
      navigate('/');
    } else {
      setLoginError('账号不存在，请使用快捷登录或检查输入');
    }
    setIsLoading(false);
  };

  const handleQuickLogin = async (role: UserRole) => {
    setLoginError('');
    setIsLoading(true);
    setSelectedRole(role);

    await new Promise((resolve) => setTimeout(resolve, 500));

    const success = login('', role);
    if (success) {
      navigate('/');
    }
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen flex">
      <div className="w-1/2 relative overflow-hidden bg-gradient-hero flex flex-col justify-between p-12 lg:p-16">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full bg-accent-500/10 blur-3xl" />
          <div className="absolute -bottom-40 -left-40 w-[500px] h-[500px] rounded-full bg-primary-400/10 blur-3xl" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-accent-500/5 blur-3xl" />
          <svg className="absolute inset-0 w-full h-full opacity-[0.03]" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />
          </svg>
        </div>

        <div className="relative z-10">
          <div className="flex items-center gap-4 mb-2">
            <div className="w-14 h-14 rounded-2xl bg-gradient-accent flex items-center justify-center shadow-glow-accent">
              <Receipt className="w-8 h-8 text-primary-700" />
            </div>
            <div>
              <h1 className="text-white font-bold text-2xl font-display tracking-tight">智报销 Pro</h1>
              <p className="text-accent-400/80 text-sm">Enterprise Reimbursement Platform</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex-1 flex flex-col justify-center">
          <div className="max-w-lg">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-sm border border-white/10 mb-6">
              <Sparkles className="w-4 h-4 text-accent-400" />
              <span className="text-white/90 text-sm font-medium">全新升级 v3.0 · 智能报销时代</span>
            </div>
            <h2 className="text-white text-4xl lg:text-5xl font-bold font-display leading-tight mb-4">
              企业智能报销
              <br />
              <span className="bg-gradient-to-r from-accent-400 to-accent-300 bg-clip-text text-transparent">
                与发票管理平台
              </span>
            </h2>
            <p className="text-white/70 text-lg leading-relaxed mb-10">
              一站式解决企业报销流程痛点，智能核验发票、灵活审批流转、实时预算管控、深度数据洞察，让财务管理更高效、更智能。
            </p>

            <div className="grid grid-cols-2 gap-4">
              {coreValues.map((item, idx) => (
                <div
                  key={idx}
                  className="group p-5 rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 hover:bg-white/10 hover:border-white/20 transition-all duration-300"
                >
                  <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${item.color} flex items-center justify-center mb-4 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                    <item.icon className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="text-white font-semibold mb-1.5">{item.title}</h3>
                  <p className="text-white/60 text-sm leading-relaxed">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-white/50 text-sm">
          <p>© 2024 智报销 Pro. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <span className="hover:text-white/80 transition-colors cursor-pointer">使用条款</span>
            <span className="hover:text-white/80 transition-colors cursor-pointer">隐私政策</span>
          </div>
        </div>
      </div>

      <div className="w-1/2 flex items-center justify-center p-8 lg:p-16 bg-white">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-primary-700 font-display mb-2">欢迎回来 👋</h2>
            <p className="text-surface-500">登录您的账户，开启智能报销之旅</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 mb-8">
            <div>
              <label className="block text-sm font-medium text-surface-700 mb-2">
                账号邮箱
              </label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="请输入邮箱地址（演示可留空）"
                  className="w-full h-12 pl-12 pr-4 rounded-xl bg-white/60 backdrop-blur-sm border-2 border-surface-200 text-surface-800 placeholder:text-surface-400 focus:outline-none focus:ring-4 focus:ring-accent-500/10 focus:border-accent-500 transition-all text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-surface-700 mb-2">
                选择角色
              </label>
              <div className="relative">
                <BarChart3 className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400 pointer-events-none" />
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                  className="w-full h-12 pl-12 pr-10 rounded-xl bg-white/60 backdrop-blur-sm border-2 border-surface-200 text-surface-800 focus:outline-none focus:ring-4 focus:ring-accent-500/10 focus:border-accent-500 transition-all text-sm appearance-none cursor-pointer"
                >
                  {Object.entries(ROLE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 -rotate-90 w-5 h-5 text-surface-400 pointer-events-none" />
              </div>
            </div>

            {loginError && (
              <div className="p-4 rounded-xl bg-danger-50 border border-danger-200 text-danger-600 text-sm">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-12 rounded-xl bg-gradient-accent text-primary-700 font-bold shadow-glow-accent hover:shadow-lg hover:shadow-accent-500/30 hover:brightness-105 transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  登录中...
                </>
              ) : (
                <>
                  <span>登 录</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="relative mb-8">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-surface-200" />
            </div>
            <div className="relative flex justify-center">
              <span className="px-4 bg-white text-sm text-surface-500">或选择角色快捷登录（演示模式）</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {roleQuickLogins.map((item) => (
              <button
                key={item.role}
                onClick={() => handleQuickLogin(item.role)}
                disabled={isLoading}
                className={`group p-4 rounded-xl border-2 bg-gradient-to-br ${item.bgColor} hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 text-left disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0`}
              >
                <div className={`w-9 h-9 rounded-lg bg-white shadow-sm flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300`}>
                  <User className={`w-4 h-4 ${item.color}`} />
                </div>
                <p className={`font-bold text-sm mb-0.5 ${item.color}`}>{item.label}</p>
                <p className="text-xs text-surface-500 leading-relaxed">{item.description}</p>
              </button>
            ))}
          </div>

          <p className="text-center text-xs text-surface-400 mt-8 leading-relaxed">
            登录即表示您同意我们的
            <span className="text-accent-600 hover:underline cursor-pointer mx-1">服务条款</span>
            和
            <span className="text-accent-600 hover:underline cursor-pointer mx-1">隐私政策</span>
          </p>
        </div>
      </div>
    </div>
  );
}
