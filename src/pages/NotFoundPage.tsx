import { Home, Search, ArrowLeft, Sparkles } from 'lucide-react';
import Button from '@/components/common/Button';
import { useNavigate } from 'react-router-dom';

export default function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/40 flex items-center justify-center p-6">
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-12px); }
        }
        @keyframes glow-pulse {
          0%, 100% { opacity: 0.4; filter: blur(30px); }
          50% { opacity: 0.6; filter: blur(40px); }
        }
        @keyframes shimmer {
          0% { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        @keyframes bounce-slow {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          25% { transform: translateY(-8px) rotate(-3deg); }
          75% { transform: translateY(-4px) rotate(3deg); }
        }
      `}</style>

      <div className="relative w-full max-w-2xl mx-auto">
        <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full bg-gradient-to-br from-indigo-400/30 via-purple-400/20 to-blue-400/30" style={{ animation: 'glow-pulse 4s ease-in-out infinite' }} />
        <div className="absolute -top-10 right-10 w-32 h-32 rounded-full bg-gradient-to-br from-pink-300/40 to-rose-400/30" style={{ animation: 'float 5s ease-in-out infinite' }} />
        <div className="absolute -bottom-10 left-10 w-24 h-24 rounded-full bg-gradient-to-br from-cyan-300/40 to-sky-400/30" style={{ animation: 'float 6s ease-in-out infinite', animationDelay: '1s' }} />

        <div className="relative rounded-[2.5rem] bg-white/80 backdrop-blur-xl border border-white/60 p-12 md:p-16 shadow-[0_30px_80px_-20px_rgba(79,70,229,0.15)] overflow-hidden">
          <div className="absolute top-6 right-6 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-100">
            <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
            <span className="text-xs font-medium text-emerald-700">系统运行正常</span>
          </div>

          <div className="text-center">
            <div className="mb-8 inline-block relative">
              <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-[3rem] blur-2xl opacity-30 scale-110" />
              <h1
                className="relative text-[140px] md:text-[200px] font-black leading-none tracking-tight"
                style={{
                  background: 'linear-gradient(135deg, #6366F1 0%, #8B5CF6 25%, #EC4899 50%, #F59E0B 75%, #10B981 100%)',
                  backgroundSize: '200% auto',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text',
                  animation: 'shimmer 4s linear infinite',
                  filter: 'drop-shadow(0 8px 30px rgba(99, 102, 241, 0.25))',
                }}
              >
                404
              </h1>
            </div>

            <div className="mb-6 space-y-3">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 flex items-center justify-center gap-2">
                <span style={{ animation: 'bounce-slow 2s ease-in-out infinite', display: 'inline-block' }}>
                  🧭
                </span>
                迷路啦！
              </h2>
              <p className="text-gray-500 text-base md:text-lg max-w-md mx-auto leading-relaxed">
                您访问的页面似乎在报销单据的海洋中迷失了方向，
                <br className="hidden md:block" />
                让我们带您回到正确的航道～
              </p>
            </div>

            <div className="mb-8 mx-auto max-w-sm">
              <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-gradient-to-br from-surface-50 to-white border border-surface-100">
                <div className="text-center p-3 rounded-xl bg-blue-50/70">
                  <div className="text-2xl mb-1">📄</div>
                  <p className="text-[11px] text-gray-500 font-medium">单据完好</p>
                </div>
                <div className="text-center p-3 rounded-xl bg-emerald-50/70">
                  <div className="text-2xl mb-1">✅</div>
                  <p className="text-[11px] text-gray-500 font-medium">系统正常</p>
                </div>
                <div className="text-center p-3 rounded-xl bg-amber-50/70">
                  <div className="text-2xl mb-1">🔗</div>
                  <p className="text-[11px] text-gray-500 font-medium">链接失效</p>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Button
                variant="primary"
                size="lg"
                icon={<Home className="w-5 h-5" />}
                onClick={() => navigate('/')}
              >
                返回首页
              </Button>
              <Button
                variant="outline"
                size="lg"
                icon={<ArrowLeft className="w-5 h-5" />}
                onClick={() => navigate(-1)}
              >
                返回上一页
              </Button>
            </div>

            <div className="mt-10 pt-8 border-t border-dashed border-gray-200">
              <div className="flex items-center justify-center gap-2 text-sm text-gray-400">
                <Search className="w-4 h-4" />
                <span>试试这些常用页面：</span>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {[
                  { label: '工作台', path: '/' },
                  { label: '新建报销', path: '/new-reimbursement' },
                  { label: '报表分析', path: '/reports' },
                  { label: '通知中心', path: '/notifications' },
                ].map((item) => (
                  <button
                    key={item.path}
                    onClick={() => navigate(item.path)}
                    className="px-4 py-2 rounded-xl text-sm font-medium text-gray-600 bg-gray-50 hover:bg-primary-50 hover:text-primary-600 border border-gray-100 hover:border-primary-100 transition-all"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-gray-400 font-mono">
          Error Code: PAGE_NOT_FOUND · Trace ID: 404-{Date.now().toString(36).toUpperCase()}
        </p>
      </div>
    </div>
  );
}
