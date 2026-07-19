import type { ReactNode } from 'react';
import AnimatedNumber from './AnimatedNumber';

export function GlassCard({ children, className = '', title }: { children: ReactNode; className?: string; title?: string }) {
  return (
    <div className={`glass-card p-5 ${className}`}>
      {title && (
        <div className="flex items-center gap-2 text-[11px] tracking-wide uppercase text-[var(--text-dim)] font-semibold mb-3">
          <span className="pulse-dot" style={{ width: 6, height: 6 }} />{title}
        </div>
      )}
      {children}
    </div>
  );
}

export function KpiCard({ label, value, decimals = 1, unit, sub }: { label: string; value: number; decimals?: number; unit?: string; sub?: string }) {
  return (
    <GlassCard title={label}>
      <div className="font-display font-bold text-3xl bg-gradient-to-r from-white to-[#bfe9ff] bg-clip-text text-transparent">
        <AnimatedNumber value={value} decimals={decimals} />
        {unit && <span className="text-sm text-[var(--text-faint)] ml-1">{unit}</span>}
      </div>
      {sub && <div className="text-[11px] font-mono text-[var(--text-faint)] mt-1.5">{sub}</div>}
    </GlassCard>
  );
}

export function SectionTitle({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <div className="mb-4 mt-2">
      <h2 className="font-display font-semibold text-xl flex items-center gap-2.5">
        <span className="pulse-dot" style={{ background: 'var(--magenta)', width: 7, height: 7 }} />
        {children}
      </h2>
      {sub && <p className="text-[13px] text-[var(--text-dim)] mt-1.5 max-w-2xl">{sub}</p>}
    </div>
  );
}
