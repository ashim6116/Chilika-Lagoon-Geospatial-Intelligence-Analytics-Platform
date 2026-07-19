import { NavLink, useNavigate, Outlet } from 'react-router-dom';
import { useState } from 'react';
import { interpretCommand } from '../lib/aiCommands';

const TABS = [
  { to: '/', label: 'Home', end: true },
  { to: '/about', label: 'About' },
  { to: '/remote-sensing', label: 'Remote Sensing' },
  { to: '/statistical-analysis', label: 'Statistical Analysis' },
  { to: '/data-manager', label: 'Data Manager' },
  { to: '/reports', label: 'Reports' },
];

export default function Layout() {
  const [aiOpen, setAiOpen] = useState(false);
  const [messages, setMessages] = useState<{ role: 'user' | 'ai'; text: string }[]>([
    { role: 'ai', text: 'Ask me things like "show NDVI for 2026" or "generate a water quality report". I route you to the right module — I\'m rule-based, not a hosted LLM, so I work fully offline.' },
  ]);
  const [input, setInput] = useState('');
  const navigate = useNavigate();

  function send() {
    if (!input.trim()) return;
    const action = interpretCommand(input);
    setMessages((m) => [...m, { role: 'user', text: input }, { role: 'ai', text: action.reply }]);
    if (action.navigate) setTimeout(() => navigate(action.navigate!), 300);
    setInput('');
  }

  return (
    <div className="min-h-screen">
      <div className="bg-layers" />
      <div className="bg-glow" />

      <header className="sticky top-0 z-50 flex items-center gap-5 px-6 py-3.5 flex-wrap"
        style={{ background: 'rgba(7,11,31,.65)', backdropFilter: 'blur(16px) saturate(140%)', borderBottom: '1px solid var(--border)' }}>
        <div className="flex items-center gap-2.5 font-display font-bold text-[17px] whitespace-nowrap">
          <span className="pulse-dot" /> <span className="title-grad">Chilika GIAP</span>
        </div>
        <span className="tag hidden md:inline-block">GIS · REMOTE SENSING · STATISTICS · AI</span>

        <nav className="flex gap-1.5 flex-wrap ml-2">
          {TABS.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end}
              className={({ isActive }) =>
                `text-[13px] font-medium px-3.5 py-2 rounded-[10px] transition-all whitespace-nowrap ${
                  isActive ? 'text-[#04121a] font-semibold' : 'text-[var(--text-dim)] hover:text-white hover:bg-white/5'
                }`
              }
              style={({ isActive }) => isActive ? { background: 'linear-gradient(120deg,var(--cyan),#8be9ff)', boxShadow: '0 0 18px rgba(34,211,238,.45)' } : {}}
            >
              {t.label}
            </NavLink>
          ))}
        </nav>

        <button className="btn-magenta ml-auto text-xs" onClick={() => setAiOpen((v) => !v)}>✦ AI Assistant</button>
      </header>

      <main className="max-w-[1500px] mx-auto px-6 py-6 pb-16">
        <Outlet />
      </main>

      <footer className="text-center py-8 text-[11px] font-mono text-[var(--text-faint)]">
        Chilika Lagoon Geospatial Intelligence &amp; Analytics Platform · Wetland Research &amp; Training Centre, Chilika Development Authority
      </footer>

      {aiOpen && (
        <div className="fixed bottom-5 right-5 w-[360px] max-w-[92vw] glass-card p-4 z-[60]" style={{ background: 'rgba(10,14,35,.92)' }}>
          <div className="flex items-center justify-between mb-3">
            <div className="font-display font-semibold text-sm flex items-center gap-2"><span className="pulse-dot" style={{ background: 'var(--magenta)' }} />AI Assistant</div>
            <button className="text-[var(--text-faint)] hover:text-white" onClick={() => setAiOpen(false)}>✕</button>
          </div>
          <div className="h-56 overflow-y-auto flex flex-col gap-2 mb-3 pr-1">
            {messages.map((m, i) => (
              <div key={i} className={`text-[12px] px-3 py-2 rounded-lg max-w-[88%] ${m.role === 'user' ? 'self-end bg-[rgba(34,211,238,.15)] text-white' : 'self-start bg-white/5 text-[var(--text-dim)]'}`}>
                {m.text}
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="Show NDVI for 2026…" />
            <button className="btn-primary text-xs px-3" onClick={send}>→</button>
          </div>
        </div>
      )}
    </div>
  );
}
