import type { ReactNode } from 'react';
import type { ContractStatus, CheckResult } from '../types';
import { STATUS_LABEL } from '../types';

export function StatusPill({ s }: { s: ContractStatus }) {
  return <span className={`pill st-${s}`}>{STATUS_LABEL[s]}</span>;
}

const RESULT_LABEL: Record<CheckResult, string> = { match: 'Matches contract', mismatch: 'Mismatch', no_contract: 'No contract' };
export function ResultPill({ r }: { r: CheckResult }) {
  return <span className={`pill r-${r}`}>{RESULT_LABEL[r]}</span>;
}

export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: 'warn' | 'bad' | 'good' }) {
  return (
    <div className={`stat ${tone ?? ''}`}>
      <div className="stat-v">{value}</div>
      <div className="stat-l">{label}</div>
    </div>
  );
}

export function Page({ title, sub, children, actions }: { title: string; sub?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page">
      <div className="page-h">
        <div>
          <h1>{title}</h1>
          {sub && <p className="muted">{sub}</p>}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}
