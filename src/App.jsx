import React, { useState, useEffect, useMemo } from 'react';
import {
  LayoutDashboard, Briefcase, Receipt, BarChart3, Users, Settings, Plus, X,
  Trash2, Pencil, Search, AlertTriangle, TrendingUp, TrendingDown, Download,
  Upload, Check, Building2, Menu, ArrowUpRight, ArrowDownRight, Clock,
  Wallet, MessageCircle, Landmark, LogOut, Key, Database, RefreshCw, UserCheck, Calendar
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip
} from 'recharts';

// ---------------------------------------------------------------------------
// Constants & Options
// ---------------------------------------------------------------------------

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'cases', label: 'Loan Cases', icon: Briefcase },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'reports', label: 'Reports & P&L', icon: BarChart3 },
  { id: 'team', label: 'Team', icon: Users },
];

const VIEW_META = {
  dashboard: { title: 'Dashboard', sub: 'Live pulse of your loan office' },
  cases: { title: 'Loan Cases', sub: 'Pipeline, loan details and payout status' },
  expenses: { title: 'Expenses', sub: 'Office running costs and company expenses' },
  reports: { title: 'Reports & P&L', sub: 'Trends, staff spend, bank mix and exports' },
  team: { title: 'Team', sub: 'Staff who log and own expenses' },
};

const STAGE_OPTIONS = [
  { key: 'LOGIN', label: 'Login', tone: 'azure' },
  { key: 'DOCUMENTS', label: 'Documents', tone: 'azure' },
  { key: 'PROCESSING', label: 'Processing', tone: 'gold' },
  { key: 'SANCTIONED', label: 'Sanctioned', tone: 'emerald' },
  { key: 'DISBURSED', label: 'Disbursed', tone: 'emerald' },
  { key: 'REJECTED', label: 'Rejected', tone: 'coral' },
];

const STAGE_TONE = STAGE_OPTIONS.reduce((m, s) => ({ ...m, [s.key]: s.tone }), {});
const STAGE_LABEL = STAGE_OPTIONS.reduce((m, s) => ({ ...m, [s.key]: s.label }), {});

function stageGroup(stage) {
  if (stage === 'SANCTIONED' || stage === 'DISBURSED') return 'won';
  if (stage === 'REJECTED') return 'lost';
  return 'progress';
}

const LOAN_TYPE_OPTIONS = ['HOME LOAN', 'LAP', 'PERSONAL LOAN', 'BUSINESS LOAN', 'CAR LOAN', 'MORTGAGE LOAN', 'WORKING CAPITAL', 'OTHER'];
const BANK_OPTIONS = ['SBI', 'HDFC BANK', 'ICICI BANK', 'AXIS BANK', 'BANK OF BARODA', 'KOTAK MAHINDRA', 'PNB', 'UNION BANK', 'IDFC FIRST', 'LIC HOUSING FINANCE', 'BAJAJ FINSERV', 'CANARA BANK', 'INDIAN BANK', 'YES BANK'];
const PAYMENT_MODES = ['CASH', 'UPI', 'BANK TRANSFER', 'NEFT/RTGS', 'CHEQUE'];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const formatINR = (num) => {
  const n = Number(num);
  if (isNaN(n)) return '₹0';
  const sign = n < 0 ? '-' : '';
  return sign + '₹' + Math.round(Math.abs(n)).toLocaleString('en-IN');
};

const genId = (prefix = 'id') => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const toMonthKey = (dateStr) => {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return 'unknown';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const toDateKey = (dateStr) => {
  if (!dateStr) return 'unknown';
  if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return 'unknown';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const toYearKey = (dateStr) => {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return 'unknown';
  return String(d.getFullYear());
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthLabel = (key) => {
  const [y, m] = key.split('-');
  return `${MONTH_NAMES[parseInt(m, 10) - 1]} '${y.slice(2)}`;
};

const todayISO = () => new Date().toISOString().slice(0, 10);

function payoutStats(payout) {
  const total = Number(payout && payout.total) || 0;
  const payments = Array.isArray(payout && payout.payments) ? payout.payments : [];
  const received = payments.reduce((s, p) => s + (Number(p && p.amount) || 0), 0);
  return { total, received, pending: total - received, payments };
}

function waLink(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return null;
  const withCountry = digits.length === 10 ? '91' + digits : digits;
  return `https://wa.me/${withCountry}`;
}

// ---------------------------------------------------------------------------
// API Utilities
// ---------------------------------------------------------------------------

async function apiFetch(endpoint, options = {}) {
  const token = localStorage.getItem('kv_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`/api${endpoint}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Server request failed');
  }
  return data;
}

// ---------------------------------------------------------------------------
// Components: UI Helpers & Modals
// ---------------------------------------------------------------------------

function EmptyState({ icon: Icon, title, subtitle }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      padding: '50px 20px', textAlign: 'center', background: 'var(--bg-surface)',
      border: '1px dashed var(--border-light)', borderRadius: 'var(--radius-lg)', margin: '16px 0'
    }}>
      <Icon size={32} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
      <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>{title}</div>
      <div style={{ color: 'var(--text-secondary)', fontSize: 13, maxWidth: 300 }}>{subtitle}</div>
    </div>
  );
}

function Toast({ toast }) {
  if (!toast) return null;
  return <div className={`kv-toast ${toast.type}`}>{toast.message}</div>;
}

function Modal({ open, onClose, title, children, wide }) {
  if (!open) return null;
  return (
    <div className="kv-modal-overlay" onClick={onClose}>
      <div className={`kv-modal ${wide ? 'wide' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="kv-modal-header">
          <h3>{title}</h3>
          <button className="kv-icon-btn" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="kv-modal-body">{children}</div>
      </div>
    </div>
  );
}

function ConfirmDialog({ open, title, message, onConfirm, onCancel }) {
  if (!open) return null;
  return (
    <div className="kv-modal-overlay" onClick={onCancel}>
      <div className="kv-modal small" onClick={(e) => e.stopPropagation()}>
        <div className="kv-modal-header"><h3>{title}</h3></div>
        <div className="kv-modal-body">
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.5, margin: '8px 0 16px' }}>{message}</p>
          <div className="kv-form-actions">
            <button className="kv-btn-ghost" onClick={onCancel}>Cancel</button>
            <button className="kv-btn-danger" onClick={onConfirm}>Confirm</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-light)', borderRadius: 8, padding: '10px 14px', boxShadow: 'var(--shadow-md)', fontSize: 12 }}>
      <div style={{ fontWeight: 700, marginBottom: 4, color: 'var(--text-primary)' }}>{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: 'var(--text-secondary)', display: 'flex', gap: 6, alignItems: 'center' }}>
          <span style={{ color: p.color || p.fill }}>●</span> {p.name}: {formatINR(p.value)}
        </div>
      ))}
    </div>
  );
}

function StatCard({ label, value, icon: Icon, tone = 'azure', sub, trend, trendInverse, trendLabel = 'vs last month' }) {
  const trendGood = trend != null ? (trendInverse ? trend <= 0 : trend >= 0) : null;
  return (
    <div className="kv-stat-card">
      <div className="kv-stat-top">
        <span className="kv-stat-label">{label}</span>
        {Icon && <span className={`kv-stat-icon ${tone}`}><Icon size={16} /></span>}
      </div>
      <div className={`kv-stat-value ${tone === 'emerald' ? 'emerald' : tone === 'coral' ? 'coral' : ''}`}>{value}</div>
      {sub && <div className="kv-stat-sub">{sub}</div>}
      {trend != null && (
        <div style={{ fontSize: 11.5, fontWeight: 700, marginTop: 6, color: trendGood ? 'var(--emerald)' : 'var(--coral)' }}>
          {trend >= 0 ? '▲' : '▼'} {Math.abs(trend)}% {trendLabel}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// LOGIN PAGE
// ---------------------------------------------------------------------------

function LoginPage({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Please enter username and password.');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const res = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: username.trim(), password }),
      });
      localStorage.setItem('kv_token', res.token);
      onLoginSuccess(res.user);
    } catch (err) {
      setError(err.message || 'Login failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="kv-login-wrap">
      <div className="kv-login-card">
        <div className="kv-login-brand">
          <div className="kv-login-logo">ખ</div>
          <div>
            <div className="kv-login-title">Khatavahi</div>
            <div className="kv-login-sub">Finance · Loan OS</div>
          </div>
        </div>

        {error && <div className="kv-form-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="kv-field">
            <label>Login ID / Username</label>
            <input
              className="kv-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. admin"
              autoFocus
            />
          </div>

          <div className="kv-field">
            <label>Password</label>
            <input
              type="password"
              className="kv-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
            />
          </div>

          <button
            type="submit"
            className="kv-btn-primary"
            disabled={loading}
            style={{ width: '100%', justifyContent: 'center', marginTop: 12, padding: '12px' }}
          >
            {loading ? 'Authenticating…' : 'Sign In to Khatavahi'}
          </button>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// CHANGE PASSWORD MODAL
// ---------------------------------------------------------------------------

function ChangePasswordModal({ open, onClose, showToast }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit() {
    if (!currentPassword || !newPassword) {
      setError('Both current and new passwords are required.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await apiFetch('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      showToast('Password updated successfully', 'success');
      onClose();
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setError(err.message || 'Failed to change password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Change Password">
      {error && <div className="kv-form-error">{error}</div>}
      <div className="kv-field">
        <label>Current Password</label>
        <input
          type="password"
          className="kv-input"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
      </div>
      <div className="kv-field">
        <label>New Password</label>
        <input
          type="password"
          className="kv-input"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
      </div>
      <div className="kv-form-actions">
        <button className="kv-btn-ghost" onClick={onClose}>Cancel</button>
        <button className="kv-btn-primary" onClick={handleSubmit} disabled={loading}>
          {loading ? 'Updating…' : 'Update Password'}
        </button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// FORMS
// ---------------------------------------------------------------------------

function CaseForm({ initial, onSave, onCancel }) {
  const [caseName, setCaseName] = useState(initial ? initial.caseName || '' : '');
  const [customerPhone, setCustomerPhone] = useState(initial ? initial.customerPhone || '' : '');
  const [cibilScore, setCibilScore] = useState(initial && initial.cibilScore !== '' && initial.cibilScore != null ? String(initial.cibilScore) : '');
  const [loanType, setLoanType] = useState(initial ? initial.loanType || 'OTHER' : 'OTHER');
  const [bankName, setBankName] = useState(initial ? initial.bankName || '' : '');
  const [loanAmount, setLoanAmount] = useState(initial && initial.loanAmount ? String(initial.loanAmount) : '');
  const [stage, setStage] = useState(initial ? initial.stage || 'LOGIN' : 'LOGIN');
  const [custTotal, setCustTotal] = useState(initial && initial.customerPayout && initial.customerPayout.total ? String(initial.customerPayout.total) : '');
  const [bankTotal, setBankTotal] = useState(initial && initial.bankPayout && initial.bankPayout.total ? String(initial.bankPayout.total) : '');
  const [notes, setNotes] = useState(initial ? initial.notes || '' : '');
  const [error, setError] = useState('');

  const custStats = payoutStats({ total: custTotal, payments: initial && initial.customerPayout ? initial.customerPayout.payments : [] });
  const bankStats = payoutStats({ total: bankTotal, payments: initial && initial.bankPayout ? initial.bankPayout.payments : [] });

  function handleSubmit() {
    if (!caseName.trim()) { setError('Case name is required.'); return; }
    onSave({
      caseName: caseName.trim().toUpperCase(),
      customerPhone: customerPhone.trim(),
      cibilScore: cibilScore !== '' ? Number(cibilScore) : '',
      loanType,
      bankName: bankName.trim().toUpperCase(),
      loanAmount: Number(loanAmount) || 0,
      stage,
      customerPayout: { total: Number(custTotal) || 0, payments: (initial && initial.customerPayout && initial.customerPayout.payments) || [] },
      bankPayout: { total: Number(bankTotal) || 0, payments: (initial && initial.bankPayout && initial.bankPayout.payments) || [] },
      notes,
    });
  }

  return (
    <div>
      {error && <div className="kv-form-error">{error}</div>}

      <div className="kv-field-row">
        <div className="kv-field">
          <label>Case Name</label>
          <input className="kv-input" value={caseName} onChange={(e) => setCaseName(e.target.value)} placeholder="e.g. MANSI NAIK" />
        </div>
        <div className="kv-field">
          <label>Customer Phone</label>
          <input className="kv-input" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="98765 43210" />
        </div>
      </div>

      <div className="kv-form-section">
        <div className="kv-form-section-title"><Landmark size={15} /> Loan Details</div>
        <div className="kv-field-row">
          <div className="kv-field">
            <label>Loan Type</label>
            <select className="kv-input" value={loanType} onChange={(e) => setLoanType(e.target.value)}>
              {LOAN_TYPE_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
          <div className="kv-field">
            <label>Bank / Lender</label>
            <input className="kv-input" list="kv-bank-options" value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="Select or type..." />
            <datalist id="kv-bank-options">
              {BANK_OPTIONS.map((b) => <option key={b} value={b} />)}
            </datalist>
          </div>
        </div>
        <div className="kv-field-row">
          <div className="kv-field">
            <label>Loan Amount</label>
            <input type="number" className="kv-input" value={loanAmount} onChange={(e) => setLoanAmount(e.target.value)} placeholder="0" />
          </div>
          <div className="kv-field">
            <label>CIBIL Score</label>
            <input type="number" className="kv-input" min="300" max="900" value={cibilScore} onChange={(e) => setCibilScore(e.target.value)} placeholder="e.g. 750" />
          </div>
          <div className="kv-field">
            <label>Stage</label>
            <select className="kv-input" value={stage} onChange={(e) => setStage(e.target.value)}>
              {STAGE_OPTIONS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="kv-form-section">
        <div className="kv-form-section-title"><Users size={15} /> Customer Payout</div>
        <div className="kv-field-row">
          <div className="kv-field">
            <label>Total Amount</label>
            <input type="number" className="kv-input" value={custTotal} onChange={(e) => setCustTotal(e.target.value)} placeholder="0" />
          </div>
          <div className="kv-field kv-field-readonly">
            <label>Received so far</label>
            <div className="kv-pending-display">{formatINR(custStats.received)}</div>
          </div>
          <div className="kv-field kv-field-readonly">
            <label>Pending Balance</label>
            <div className={`kv-pending-display ${custStats.pending > 0 ? 'has-pending' : ''}`}>{formatINR(custStats.pending)}</div>
          </div>
        </div>
      </div>

      <div className="kv-form-section">
        <div className="kv-form-section-title"><Building2 size={15} /> Bank Payout</div>
        <div className="kv-field-row">
          <div className="kv-field">
            <label>Total Amount</label>
            <input type="number" className="kv-input" value={bankTotal} onChange={(e) => setBankTotal(e.target.value)} placeholder="0" />
          </div>
          <div className="kv-field kv-field-readonly">
            <label>Received so far</label>
            <div className="kv-pending-display">{formatINR(bankStats.received)}</div>
          </div>
          <div className="kv-field kv-field-readonly">
            <label>Pending Balance</label>
            <div className={`kv-pending-display ${bankStats.pending > 0 ? 'has-pending' : ''}`}>{formatINR(bankStats.pending)}</div>
          </div>
        </div>
      </div>

      <div className="kv-field">
        <label>Notes (optional)</label>
        <textarea className="kv-input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>

      <div className="kv-form-actions">
        <button className="kv-btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="kv-btn-primary" onClick={handleSubmit}><Check size={16} /> Save Case</button>
      </div>
    </div>
  );
}

function ExpenseForm({ initial, staff, onSave, onCancel }) {
  const [type, setType] = useState(initial ? initial.type || 'OFFICE' : 'OFFICE');
  const [details, setDetails] = useState(initial ? initial.details || '' : '');
  const [amount, setAmount] = useState(initial && initial.amount != null ? String(initial.amount) : '');
  const [remarks, setRemarks] = useState((initial && initial.remarks) || (staff[0] ? staff[0].name : ''));
  const [date, setDate] = useState(initial && initial.date ? initial.date.slice(0, 10) : todayISO());
  const [error, setError] = useState('');

  function handleSubmit() {
    if (!details.trim()) { setError('Expense detail is required.'); return; }
    if (!amount || Number(amount) <= 0) { setError('Enter a valid amount.'); return; }
    onSave({
      type,
      details: details.trim().toUpperCase(),
      amount: Number(amount),
      remarks,
      date: new Date(date + 'T00:00:00.000Z').toISOString(),
    });
  }

  return (
    <div>
      {error && <div className="kv-form-error">{error}</div>}
      <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
        <button
          type="button"
          className={`kv-chip ${type === 'OFFICE' ? 'active' : ''}`}
          onClick={() => setType('OFFICE')}
          style={{ flex: 1, textAlign: 'center', padding: '10px' }}
        >
          Office Expense
        </button>
        <button
          type="button"
          className={`kv-chip ${type === 'COMPANY' ? 'active' : ''}`}
          onClick={() => setType('COMPANY')}
          style={{ flex: 1, textAlign: 'center', padding: '10px' }}
        >
          Company Expense
        </button>
      </div>
      <div className="kv-field">
        <label>Expense Details</label>
        <input className="kv-input" value={details} onChange={(e) => setDetails(e.target.value)} placeholder="e.g. JIO FIBER" />
      </div>
      <div className="kv-field-row">
        <div className="kv-field">
          <label>Amount</label>
          <input type="number" className="kv-input" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
        </div>
        <div className="kv-field">
          <label>Date</label>
          <input type="date" className="kv-input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>
      <div className="kv-field">
        <label>Logged By</label>
        <select className="kv-input" value={remarks} onChange={(e) => setRemarks(e.target.value)}>
          {staff.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
        </select>
      </div>
      <div className="kv-form-actions">
        <button className="kv-btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="kv-btn-primary" onClick={handleSubmit}><Check size={16} /> Save Expense</button>
      </div>
    </div>
  );
}

function PayoutBlock({ label, data, onAdd, onDelete }) {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [mode, setMode] = useState('UPI');
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');

  const stats = payoutStats(data);

  function handleAdd() {
    if (!amount || Number(amount) <= 0) { setError('Enter a valid amount.'); return; }
    onAdd({ id: genId('pay'), amount: Number(amount), date: new Date(date + 'T00:00:00.000Z').toISOString(), mode, reference: reference.trim() });
    setAmount(''); setReference(''); setError('');
  }

  const sortedPayments = [...stats.payments].sort((a, b) => new Date(b.date) - new Date(a.date));

  return (
    <div className="kv-payout-block">
      <div className="kv-payout-header">
        <span className="kv-payout-title">{label}</span>
        <span className="kv-payout-totals mono">
          <span>Total {formatINR(stats.total)}</span>
          <span>Received {formatINR(stats.received)}</span>
          <span className={stats.pending > 0 ? 'text-pending' : ''}>Pending {formatINR(stats.pending)}</span>
        </span>
      </div>

      {sortedPayments.length === 0 ? (
        <div style={{ color: 'var(--text-muted)', fontSize: 13, padding: '8px 0' }}>No payments logged yet.</div>
      ) : (
        <div className="kv-payment-list">
          {sortedPayments.map((p) => (
            <div key={p.id} className="kv-payment-row">
              <span className="kv-payment-amt mono">{formatINR(p.amount)}</span>
              <span className="kv-payment-mode">{p.mode}</span>
              <span className="kv-payment-ref">{p.reference || '—'}</span>
              <span className="kv-payment-date mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {new Date(p.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
              </span>
              <button className="kv-icon-btn danger" onClick={() => onDelete(p.id)} title="Remove payment"><Trash2 size={13} /></button>
            </div>
          ))}
        </div>
      )}

      {error && <div className="kv-form-error">{error}</div>}
      <div className="kv-payment-add-row" style={{ marginTop: 10 }}>
        <input type="number" className="kv-input" placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} style={{ flex: '1 1 100px' }} />
        <input type="date" className="kv-input" value={date} onChange={(e) => setDate(e.target.value)} style={{ flex: '1 1 120px' }} />
        <select className="kv-input" value={mode} onChange={(e) => setMode(e.target.value)} style={{ flex: '1 1 120px' }}>
          {PAYMENT_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <input className="kv-input" placeholder="Reference" value={reference} onChange={(e) => setReference(e.target.value)} style={{ flex: '1 1 120px' }} />
        <button className="kv-btn-primary" onClick={handleAdd} style={{ whiteSpace: 'nowrap' }}><Plus size={14} /> Log</button>
      </div>
    </div>
  );
}

function PaymentLedger({ caseItem, onAddPayment, onDeletePayment }) {
  return (
    <div>
      <PayoutBlock
        label="Customer Payout"
        data={caseItem.customerPayout}
        onAdd={(p) => onAddPayment('customerPayout', p)}
        onDelete={(pid) => onDeletePayment('customerPayout', pid)}
      />
      <div className="kv-payout-divider" />
      <PayoutBlock
        label="Bank Payout"
        data={caseItem.bankPayout}
        onAdd={(p) => onAddPayment('bankPayout', p)}
        onDelete={(pid) => onDeletePayment('bankPayout', pid)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// VIEWS
// ---------------------------------------------------------------------------

function DashboardView({
  stats, momDelta, monthlyData, attentionCases, recentActivity,
  filterMode, setFilterMode, filterDate, setFilterDate,
  filterMonth, setFilterMonth, filterMonthYear, setFilterMonthYear,
  filterYear, setFilterYear, availableYears
}) {
  const plPositive = stats.netPL >= 0;

  const activePeriodLabel = (() => {
    if (filterMode === 'ALL') return 'All Time';
    if (filterMode === 'DATE') {
      const d = new Date(filterDate + 'T00:00:00');
      return isNaN(d.getTime()) ? filterDate : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }
    if (filterMode === 'MONTH') return `${MONTH_NAMES[filterMonth - 1]} ${filterMonthYear}`;
    if (filterMode === 'YEAR') return String(filterYear);
    return 'All Time';
  })();

  const trendTitle = filterMode === 'MONTH'
    ? `Daily Income vs Expense (${activePeriodLabel})`
    : filterMode === 'YEAR'
      ? `Monthly Income vs Expense (${activePeriodLabel})`
      : filterMode === 'DATE'
        ? `Income vs Expense (${activePeriodLabel})`
        : 'Income vs Expense Trend';

  return (
    <div>
      <div className="kv-dash-filter-bar">
        <div className="kv-dash-filter-left">
          <div className="kv-filter-chips">
            <button className={`kv-chip ${filterMode === 'ALL' ? 'active' : ''}`} onClick={() => setFilterMode('ALL')}>All Time</button>
            <button className={`kv-chip ${filterMode === 'DATE' ? 'active' : ''}`} onClick={() => setFilterMode('DATE')}>Date</button>
            <button className={`kv-chip ${filterMode === 'MONTH' ? 'active' : ''}`} onClick={() => setFilterMode('MONTH')}>Month</button>
            <button className={`kv-chip ${filterMode === 'YEAR' ? 'active' : ''}`} onClick={() => setFilterMode('YEAR')}>Year</button>
          </div>

          {filterMode === 'DATE' && (
            <input
              type="date"
              className="kv-input kv-dash-filter-input"
              value={filterDate}
              onChange={(e) => e.target.value && setFilterDate(e.target.value)}
            />
          )}

          {filterMode === 'MONTH' && (
            <div className="kv-dash-filter-selects">
              <select
                className="kv-input kv-dash-filter-input"
                value={filterMonth}
                onChange={(e) => setFilterMonth(Number(e.target.value))}
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx + 1}>{name}</option>
                ))}
              </select>
              <select
                className="kv-input kv-dash-filter-input"
                value={filterMonthYear}
                onChange={(e) => setFilterMonthYear(Number(e.target.value))}
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
          )}

          {filterMode === 'YEAR' && (
            <select
              className="kv-input kv-dash-filter-input"
              value={filterYear}
              onChange={(e) => setFilterYear(Number(e.target.value))}
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          )}
        </div>

        <div className="kv-dash-filter-right">
          <span className="kv-dash-period-badge">
            <Calendar size={14} />
            <span>{activePeriodLabel}</span>
          </span>
          {filterMode !== 'ALL' && (
            <button className="kv-chip" onClick={() => setFilterMode('ALL')} title="Reset to All Time">
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="kv-stat-grid">
        <StatCard label="Total Cases" value={stats.totalCases} icon={Briefcase} tone="azure" sub={`${stats.inProgress} active · ${stats.won} won · ${stats.lost} lost`} />
        <StatCard label="Loan Sourced" value={formatINR(stats.totalLoanAmount)} icon={Landmark} tone="azure" />
        <StatCard label="Income Received" value={formatINR(stats.totalIncomeReceived)} icon={ArrowUpRight} tone="emerald" trend={momDelta.incomePct} trendLabel={momDelta.label} />
        <StatCard label="Pending Dues" value={formatINR(stats.totalPending)} icon={Clock} tone="gold" />
        <StatCard label="Office Expense" value={formatINR(stats.officeExpense)} icon={Receipt} tone="coral" trend={momDelta.expensePct} trendInverse trendLabel={momDelta.label} />
        <StatCard label="Company Expense" value={formatINR(stats.companyExpense)} icon={Building2} tone="coral" />
        <StatCard label="Net P&L" value={formatINR(stats.netPL)} icon={plPositive ? TrendingUp : TrendingDown} tone={plPositive ? 'emerald' : 'coral'} />
      </div>

      <div className="kv-dash-grid">
        <div className="kv-panel">
          <div className="kv-section-title">{trendTitle}</div>
          {monthlyData.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13, padding: '20px 0' }}>Not enough records yet to chart trend.</div>
          ) : filterMode === 'DATE' ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={monthlyData} barSize={44}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`)} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="Income" fill="#059669" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Expense" fill="#dc2626" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={monthlyData}>
                <defs>
                  <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#059669" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#dc2626" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#dc2626" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`)} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="Income" stroke="#059669" fill="url(#incomeGrad)" strokeWidth={2.5} />
                <Area type="monotone" dataKey="Expense" stroke="#dc2626" fill="url(#expenseGrad)" strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="kv-panel">
          <div className="kv-section-title">Attention Needed (Pending Dues)</div>
          {attentionCases.length === 0 ? (
            <div style={{ color: 'var(--emerald)', fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, padding: '16px 0' }}>
              <Check size={16} /> All payouts collected cleanly.
            </div>
          ) : (
            <div className="kv-attention-list">
              {attentionCases.map((c) => {
                const cust = payoutStats(c.customerPayout);
                const bank = payoutStats(c.bankPayout);
                return (
                  <div key={c.id} className="kv-attention-row">
                    <span className="kv-attention-name">{c.caseName}</span>
                    <span className="mono" style={{ fontSize: 12.5, color: 'var(--coral)', fontWeight: 700 }}>
                      {cust.pending > 0 && <span style={{ marginRight: 8 }}>Cust: {formatINR(cust.pending)}</span>}
                      {bank.pending > 0 && <span>Bank: {formatINR(bank.pending)}</span>}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="kv-panel" style={{ marginTop: 20 }}>
        <div className="kv-section-title">Recent Activity Log</div>
        {recentActivity.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No recent activity logged.</div>
        ) : (
          <div className="kv-activity-list">
            {recentActivity.map((item, i) => (
              <div key={i} className="kv-activity-row">
                <div className={`kv-activity-icon ${item.amount >= 0 ? 'up' : 'down'}`}>
                  {item.amount >= 0 ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                </div>
                <div className="kv-activity-text">
                  <div className="kv-activity-label">{item.label}</div>
                  <div className="kv-activity-date">{new Date(item.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</div>
                </div>
                <div className={`kv-activity-amt mono ${item.amount >= 0 ? 'up' : 'down'}`}>
                  {item.amount >= 0 ? '+' : ''}{formatINR(item.amount)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CasesView({ cases, search, setSearch, stageFilter, setStageFilter, onEdit, onDelete, onQuickStage, onOpenPayments }) {
  const [sortKey, setSortKey] = useState('no');
  const [sortDir, setSortDir] = useState('asc');

  function toggleSort(key) {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('asc'); }
  }

  const filtered = cases.filter(
    (c) => (stageFilter === 'ALL' || c.stage === stageFilter) && c.caseName.toLowerCase().includes(search.toLowerCase())
  );

  const sorted = [...filtered].sort((a, b) => {
    let av, bv;
    if (sortKey === 'name') { av = a.caseName; bv = b.caseName; }
    else if (sortKey === 'amount') { av = Number(a.loanAmount) || 0; bv = Number(b.loanAmount) || 0; }
    else if (sortKey === 'pending') {
      av = payoutStats(a.customerPayout).pending + payoutStats(a.bankPayout).pending;
      bv = payoutStats(b.customerPayout).pending + payoutStats(b.bankPayout).pending;
    } else { av = a.no; bv = b.no; }
    if (av < bv) return sortDir === 'asc' ? -1 : 1;
    if (av > bv) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  const arrow = (key) => (sortKey === key ? (sortDir === 'asc' ? ' ↑' : ' ↓') : '');

  return (
    <div>
      <div className="kv-toolbar">
        <div className="kv-search">
          <Search size={16} />
          <input placeholder="Search case name..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="kv-filter-chips">
          <button className={`kv-chip ${stageFilter === 'ALL' ? 'active' : ''}`} onClick={() => setStageFilter('ALL')}>All</button>
          {STAGE_OPTIONS.map((s) => (
            <button key={s.key} className={`kv-chip ${stageFilter === s.key ? 'active' : ''}`} onClick={() => setStageFilter(s.key)}>{s.label}</button>
          ))}
        </div>
      </div>

      {sorted.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title={cases.length === 0 ? 'No loan cases yet' : 'No cases match filter'}
          subtitle={cases.length === 0 ? 'Add your first case to track stage and payouts.' : 'Try a different search query or stage.'}
        />
      ) : (
        <div className="kv-table-wrap">
          <table className="kv-table">
            <thead>
              <tr>
                <th className="kv-sortable" onClick={() => toggleSort('no')}>No{arrow('no')}</th>
                <th className="kv-sortable" onClick={() => toggleSort('name')}>Case Name{arrow('name')}</th>
                <th>Bank</th>
                <th>Loan Type</th>
                <th className="kv-sortable num" onClick={() => toggleSort('amount')}>Loan Amount{arrow('amount')}</th>
                <th>Stage</th>
                <th className="kv-sortable num" onClick={() => toggleSort('pending')}>Payout Pending{arrow('pending')}</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((c) => {
                const cust = payoutStats(c.customerPayout);
                const bank = payoutStats(c.bankPayout);
                const totalPending = cust.pending + bank.pending;
                const wa = waLink(c.customerPhone);
                return (
                  <tr key={c.id}>
                    <td className="mono">{c.no}</td>
                    <td className="kv-case-name">{c.caseName}</td>
                    <td>{c.bankName || '—'}</td>
                    <td>{c.loanType || '—'}</td>
                    <td className="mono num">{formatINR(c.loanAmount)}</td>
                    <td>
                      <select
                        className={`kv-stage-select ${STAGE_TONE[c.stage] || 'azure'}`}
                        value={c.stage}
                        onChange={(e) => onQuickStage(c, e.target.value)}
                      >
                        {STAGE_OPTIONS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                      </select>
                    </td>
                    <td className={`mono num ${totalPending > 0 ? 'text-pending' : ''}`}>{formatINR(totalPending)}</td>
                    <td>
                      <div className="kv-row-actions">
                        {wa && (
                          <a className="kv-icon-btn" href={wa} target="_blank" rel="noopener noreferrer" title="WhatsApp customer">
                            <MessageCircle size={15} style={{ color: '#25D366' }} />
                          </a>
                        )}
                        <button className="kv-icon-btn" onClick={() => onOpenPayments(c)} title="Payment ledger"><Wallet size={15} /></button>
                        <button className="kv-icon-btn" onClick={() => onEdit(c)} title="Edit case"><Pencil size={15} /></button>
                        <button className="kv-icon-btn danger" onClick={() => onDelete(c)} title="Delete case"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ExpensesView({ expenses, search, setSearch, typeFilter, setTypeFilter, onEdit, onDelete }) {
  const [sortKey, setSortKey] = useState('date');
  const [sortDir, setSortDir] = useState('desc');

  function toggleSort(key) {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir(key === 'date' ? 'desc' : 'asc'); }
  }

  const filtered = expenses.filter(
    (e) =>
      (typeFilter === 'ALL' || e.type === typeFilter) &&
      (e.details.toLowerCase().includes(search.toLowerCase()) || (e.remarks || '').toLowerCase().includes(search.toLowerCase()))
  );

  const sorted = [...filtered].sort((a, b) => {
    let av, bv;
    if (sortKey === 'amount') { av = Number(a.amount) || 0; bv = Number(b.amount) || 0; }
    else { av = new Date(a.date).getTime(); bv = new Date(b.date).getTime(); }
    if (av < bv) return sortDir === 'asc' ? -1 : 1;
    if (av > bv) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  const arrow = (key) => (sortKey === key ? (sortDir === 'asc' ? ' ↑' : ' ↓') : '');

  return (
    <div>
      <div className="kv-toolbar">
        <div className="kv-search">
          <Search size={16} />
          <input placeholder="Search expenses..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="kv-filter-chips">
          <button className={`kv-chip ${typeFilter === 'ALL' ? 'active' : ''}`} onClick={() => setTypeFilter('ALL')}>All Expenses</button>
          <button className={`kv-chip ${typeFilter === 'OFFICE' ? 'active' : ''}`} onClick={() => setTypeFilter('OFFICE')}>Office</button>
          <button className={`kv-chip ${typeFilter === 'COMPANY' ? 'active' : ''}`} onClick={() => setTypeFilter('COMPANY')}>Company</button>
        </div>
      </div>

      {sorted.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title={expenses.length === 0 ? 'No expenses logged yet' : 'No expenses match filter'}
          subtitle={expenses.length === 0 ? 'Log your first office or company expense.' : 'Try a different search query.'}
        />
      ) : (
        <div className="kv-table-wrap">
          <table className="kv-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Details</th>
                <th>Logged By</th>
                <th className="kv-sortable" onClick={() => toggleSort('date')}>Date{arrow('date')}</th>
                <th className="kv-sortable num" onClick={() => toggleSort('amount')}>Amount{arrow('amount')}</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((e) => (
                <tr key={e.id}>
                  <td>
                    <span className={`kv-badge ${e.type === 'OFFICE' ? 'badge-warning' : 'badge-danger'}`}>
                      {e.type === 'OFFICE' ? 'Office' : 'Company'}
                    </span>
                  </td>
                  <td className="kv-case-name">{e.details}</td>
                  <td>{e.remarks || '—'}</td>
                  <td className="mono">{new Date(e.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                  <td className="mono num">{formatINR(e.amount)}</td>
                  <td>
                    <div className="kv-row-actions">
                      <button className="kv-icon-btn" onClick={() => onEdit(e)}><Pencil size={15} /></button>
                      <button className="kv-icon-btn danger" onClick={() => onDelete(e)}><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ReportsView({ stats, monthlyData, staffExpenseData, categoryData, bankVolumeData, onExport }) {
  const plPositive = stats.netPL >= 0;
  const pieColors = ['#2563eb', '#d97706'];
  return (
    <div>
      <div className="kv-pl-hero">
        <div>
          <div className="kv-pl-hero-label">Net Profit &amp; Loss</div>
          <div className={`kv-pl-hero-value mono ${plPositive ? 'positive' : 'negative'}`}>{formatINR(stats.netPL)}</div>
        </div>
        <div className="kv-pl-breakdown">
          <div>
            <div className="kv-pl-item-label">Income Received</div>
            <div className="kv-pl-item-value mono" style={{ color: 'var(--emerald)' }}>{formatINR(stats.totalIncomeReceived)}</div>
          </div>
          <div>
            <div className="kv-pl-item-label">Total Expenses</div>
            <div className="kv-pl-item-value mono" style={{ color: 'var(--coral)' }}>{formatINR(stats.totalExpense)}</div>
          </div>
          <div>
            <div className="kv-pl-item-label">Pending Dues</div>
            <div className="kv-pl-item-value mono" style={{ color: 'var(--gold)' }}>{formatINR(stats.totalPending)}</div>
          </div>
        </div>
        <button className="kv-btn-ghost" onClick={onExport}><Download size={16} /> Export CSV Report</button>
      </div>

      <div className="kv-reports-grid">
        <div className="kv-panel">
          <div className="kv-section-title">Monthly Income vs Expense</div>
          {monthlyData.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No dated records.</div>
          ) : (
            <ResponsiveContainer width="100%" height={230}>
              <AreaChart data={monthlyData}>
                <defs>
                  <linearGradient id="incomeGrad2" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#059669" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expenseGrad2" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#dc2626" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#dc2626" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`)} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="Income" stroke="#059669" fill="url(#incomeGrad2)" strokeWidth={2} />
                <Area type="monotone" dataKey="Expense" stroke="#dc2626" fill="url(#expenseGrad2)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="kv-panel">
          <div className="kv-section-title">Expense Category Split</div>
          {stats.totalExpense === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No expenses logged yet.</div>
          ) : (
            <ResponsiveContainer width="100%" height={230}>
              <PieChart>
                <Pie data={categoryData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={82} paddingAngle={4}>
                  {categoryData.map((entry, i) => <Cell key={i} fill={pieColors[i % pieColors.length]} />)}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="kv-reports-grid" style={{ marginTop: 20 }}>
        <div className="kv-panel">
          <div className="kv-section-title">Staff-wise Expense Breakdown</div>
          {staffExpenseData.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No office expenses logged yet.</div>
          ) : (
            <ResponsiveContainer width="100%" height={Math.max(160, staffExpenseData.length * 46)}>
              <BarChart data={staffExpenseData} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" stroke="#94a3b8" fontSize={12} tickFormatter={(v) => (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`)} />
                <YAxis type="category" dataKey="name" stroke="#475569" fontSize={12} width={80} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="amount" fill="#d97706" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="kv-panel">
          <div className="kv-section-title">Loan Volume by Bank</div>
          {bankVolumeData.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Add bank names on loan cases to see breakdown.</div>
          ) : (
            <ResponsiveContainer width="100%" height={Math.max(160, bankVolumeData.length * 46)}>
              <BarChart data={bankVolumeData} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" stroke="#94a3b8" fontSize={12} tickFormatter={(v) => (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`)} />
                <YAxis type="category" dataKey="name" stroke="#475569" fontSize={12} width={90} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="amount" fill="#2563eb" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}

function TeamView({ staff, staffExpenseData, newStaffName, setNewStaffName, onAdd, onDelete }) {
  const getTotal = (name) => {
    const found = staffExpenseData.find((s) => s.name === name);
    return found ? found.amount : 0;
  };
  return (
    <div>
      <div style={{ display: 'flex', gap: 12, marginBottom: 20, maxWidth: 440 }}>
        <input
          className="kv-input"
          placeholder="Add new team member..."
          value={newStaffName}
          onChange={(e) => setNewStaffName(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onAdd(); } }}
        />
        <button type="button" className="kv-btn-primary" onClick={onAdd}><Plus size={16} /> Add Member</button>
      </div>

      {staff.length === 0 ? (
        <EmptyState icon={Users} title="No team members registered" subtitle="Add staff to attribute office expenses to them." />
      ) : (
        <div className="kv-staff-grid">
          {staff.map((s) => (
            <div key={s.id} className="kv-staff-card">
              <div className="kv-staff-avatar">{s.name.charAt(0)}</div>
              <div className="kv-staff-name">{s.name}</div>
              <div className="kv-staff-stat mono">{formatINR(getTotal(s.name))} logged</div>
              <div style={{ marginTop: 14 }}>
                <button className="kv-icon-btn danger" onClick={() => onDelete(s)} title="Remove staff member"><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SettingsView({ cases, expenses, staff, onExportJSON, onImportRequested, onResetRequested, user }) {
  function handleFileChange(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = JSON.parse(evt.target.result);
        if (!Array.isArray(data.cases) || !Array.isArray(data.expenses)) throw new Error('invalid format');
        onImportRequested(data);
      } catch (err) {
        alert("That file does not look like a valid Khatavahi JSON backup.");
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <div>
      <div className="kv-panel" style={{ marginBottom: 20 }}>
        <div className="kv-section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Database size={18} style={{ color: 'var(--emerald)' }} /> PostgreSQL Database &amp; System Info
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6, marginBottom: 16 }}>
          Database connected: <strong>khatavahi_db</strong> on <code>localhost:5432</code>.<br />
          Stored data: <strong>{cases.length}</strong> loan cases, <strong>{expenses.length}</strong> expenses, <strong>{staff.length}</strong> team members.
        </p>
      </div>

      <div className="kv-panel" style={{ marginBottom: 20 }}>
        <div className="kv-section-title">JSON Backup &amp; Restore</div>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6, marginBottom: 16 }}>
          Export all cases, payout ledgers, expenses, and staff into a portable JSON backup file, or restore from a file.
        </p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <button className="kv-btn-primary" onClick={onExportJSON}><Download size={16} /> Download Backup JSON</button>
          <label className="kv-btn-ghost" style={{ cursor: 'pointer' }}>
            <Upload size={16} /> Restore from Backup JSON
            <input type="file" accept="application/json" onChange={handleFileChange} style={{ display: 'none' }} />
          </label>
        </div>
      </div>

      <div className="kv-panel" style={{ borderColor: 'var(--coral-border)' }}>
        <div className="kv-section-title" style={{ color: 'var(--coral)' }}>Danger Zone</div>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6, marginBottom: 16 }}>
          Permanently wipe all loan cases and expense records from the PostgreSQL database. Download a backup first.
        </p>
        <button className="kv-btn-danger" onClick={onResetRequested}><Trash2 size={16} /> Clear All Database Records</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// MAIN APP COMPONENT
// ---------------------------------------------------------------------------

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [loading, setLoading] = useState(false);
  const [cases, setCases] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [staff, setStaff] = useState([]);

  const [activeView, setActiveView] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const [caseModalOpen, setCaseModalOpen] = useState(false);
  const [editingCase, setEditingCase] = useState(null);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [paymentCaseId, setPaymentCaseId] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [changePassOpen, setChangePassOpen] = useState(false);

  const [caseSearch, setCaseSearch] = useState('');
  const [caseStageFilter, setCaseStageFilter] = useState('ALL');
  const [expenseSearch, setExpenseSearch] = useState('');
  const [expenseTypeFilter, setExpenseTypeFilter] = useState('ALL');
  const [newStaffName, setNewStaffName] = useState('');

  // Dashboard Date-Wise Filter State
  const [dashFilterMode, setDashFilterMode] = useState('ALL'); // 'ALL' | 'DATE' | 'MONTH' | 'YEAR'
  const [dashDate, setDashDate] = useState(() => todayISO());
  const [dashMonth, setDashMonth] = useState(() => new Date().getMonth() + 1);
  const [dashMonthYear, setDashMonthYear] = useState(() => new Date().getFullYear());
  const [dashYear, setDashYear] = useState(() => new Date().getFullYear());

  function showToast(message, type = 'success') {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  }

  // Check auth session on mount
  useEffect(() => {
    async function checkAuth() {
      const token = localStorage.getItem('kv_token');
      if (!token) {
        setAuthChecking(false);
        return;
      }
      try {
        const u = await apiFetch('/auth/me');
        setUser(u);
      } catch (err) {
        localStorage.removeItem('kv_token');
        setUser(null);
      } finally {
        setAuthChecking(false);
      }
    }
    checkAuth();
  }, []);

  // Fetch database data when authenticated
  const loadAppData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [c, e, s] = await Promise.all([
        apiFetch('/cases'),
        apiFetch('/expenses'),
        apiFetch('/team'),
      ]);
      setCases(c);
      setExpenses(e);
      setStaff(s);
    } catch (err) {
      showToast(err.message || 'Failed to load data from server', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadAppData();
    }
  }, [user]);

  function handleLogout() {
    localStorage.removeItem('kv_token');
    setUser(null);
    showToast('Signed out successfully.', 'success');
  }

  // Derived Analytics Data
  const stats = useMemo(() => {
    const totalCases = cases.length;
    const inProgress = cases.filter((c) => stageGroup(c.stage) === 'progress').length;
    const won = cases.filter((c) => stageGroup(c.stage) === 'won').length;
    const lost = cases.filter((c) => stageGroup(c.stage) === 'lost').length;
    const totalLoanAmount = cases.reduce((s, c) => s + (Number(c.loanAmount) || 0), 0);

    let custTotal = 0, custReceived = 0, bankTotal = 0, bankReceived = 0;
    cases.forEach((c) => {
      const cust = payoutStats(c.customerPayout);
      const bank = payoutStats(c.bankPayout);
      custTotal += cust.total; custReceived += cust.received;
      bankTotal += bank.total; bankReceived += bank.received;
    });
    const custPending = custTotal - custReceived;
    const bankPending = bankTotal - bankReceived;
    const totalIncomeReceived = custReceived + bankReceived;
    const totalPending = custPending + bankPending;

    const officeExpense = expenses.filter((e) => e.type === 'OFFICE').reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const companyExpense = expenses.filter((e) => e.type === 'COMPANY').reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const totalExpense = officeExpense + companyExpense;
    const netPL = totalIncomeReceived - totalExpense;

    return { totalCases, inProgress, won, lost, totalLoanAmount, custTotal, custReceived, custPending, bankTotal, bankReceived, bankPending, totalIncomeReceived, totalPending, officeExpense, companyExpense, totalExpense, netPL };
  }, [cases, expenses]);

  const monthlyData = useMemo(() => {
    const map = {};
    cases.forEach((c) => {
      [...payoutStats(c.customerPayout).payments, ...payoutStats(c.bankPayout).payments].forEach((p) => {
        const k = toMonthKey(p.date);
        if (k === 'unknown') return;
        if (!map[k]) map[k] = { income: 0, expense: 0 };
        map[k].income += Number(p.amount) || 0;
      });
    });
    expenses.forEach((e) => {
      const k = toMonthKey(e.date);
      if (k === 'unknown') return;
      if (!map[k]) map[k] = { income: 0, expense: 0 };
      map[k].expense += Number(e.amount) || 0;
    });
    return Object.keys(map).sort().map((k) => ({ month: monthLabel(k), Income: map[k].income, Expense: map[k].expense }));
  }, [cases, expenses]);

  const staffExpenseData = useMemo(() => {
    const map = {};
    expenses.filter((e) => e.type === 'OFFICE').forEach((e) => {
      const key = e.remarks || 'Unassigned';
      map[key] = (map[key] || 0) + (Number(e.amount) || 0);
    });
    return Object.entries(map).map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  }, [expenses]);

  const bankVolumeData = useMemo(() => {
    const map = {};
    cases.forEach((c) => {
      if (!c.bankName) return;
      map[c.bankName] = (map[c.bankName] || 0) + (Number(c.loanAmount) || 0);
    });
    return Object.entries(map).map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  }, [cases]);

  const categoryData = [
    { name: 'Office Expense', value: stats.officeExpense },
    { name: 'Company Expense', value: stats.companyExpense },
  ];

  const attentionCases = useMemo(() => {
    return cases
      .filter((c) => {
        const cust = payoutStats(c.customerPayout);
        const bank = payoutStats(c.bankPayout);
        return cust.pending > 0 || bank.pending > 0;
      })
      .sort((a, b) => {
        const at = payoutStats(a.customerPayout).pending + payoutStats(a.bankPayout).pending;
        const bt = payoutStats(b.customerPayout).pending + payoutStats(b.bankPayout).pending;
        return bt - at;
      });
  }, [cases]);

  const recentActivity = useMemo(() => {
    const items = [];
    cases.forEach((c) => {
      payoutStats(c.customerPayout).payments.forEach((p) => items.push({ label: `Payment: ${c.caseName} (Customer)`, date: p.date, amount: Number(p.amount) || 0 }));
      payoutStats(c.bankPayout).payments.forEach((p) => items.push({ label: `Payment: ${c.caseName} (Bank)`, date: p.date, amount: Number(p.amount) || 0 }));
    });
    expenses.forEach((e) => {
      items.push({ label: `${e.type === 'OFFICE' ? 'Office' : 'Company'} exp: ${e.details}`, date: e.date, amount: -(Number(e.amount) || 0) });
    });
    return items.filter((i) => i.date).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 6);
  }, [cases, expenses]);

  const momDelta = useMemo(() => {
    const now = new Date();
    const curKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

    let curIncome = 0, prevIncome = 0, curExpense = 0, prevExpense = 0;
    cases.forEach((c) => {
      [...payoutStats(c.customerPayout).payments, ...payoutStats(c.bankPayout).payments].forEach((p) => {
        const k = toMonthKey(p.date);
        if (k === curKey) curIncome += Number(p.amount) || 0;
        if (k === prevKey) prevIncome += Number(p.amount) || 0;
      });
    });
    expenses.forEach((e) => {
      const k = toMonthKey(e.date);
      if (k === curKey) curExpense += Number(e.amount) || 0;
      if (k === prevKey) prevExpense += Number(e.amount) || 0;
    });

    const pct = (cur, prev) => (prev === 0 ? null : Math.round(((cur - prev) / prev) * 100));
    return { incomePct: pct(curIncome, prevIncome), expensePct: pct(curExpense, prevExpense) };
  }, [cases, expenses]);

  // Dashboard Date-Filtered Analytics
  const availableYears = useMemo(() => {
    const yrs = new Set([new Date().getFullYear(), dashYear, dashMonthYear]);
    cases.forEach((c) => {
      const cy = toYearKey(c.createdAt);
      if (cy !== 'unknown') yrs.add(Number(cy));
      [...payoutStats(c.customerPayout).payments, ...payoutStats(c.bankPayout).payments].forEach((p) => {
        const py = toYearKey(p.date);
        if (py !== 'unknown') yrs.add(Number(py));
      });
    });
    expenses.forEach((e) => {
      const ey = toYearKey(e.date);
      if (ey !== 'unknown') yrs.add(Number(ey));
    });
    return Array.from(yrs).sort((a, b) => b - a);
  }, [cases, expenses, dashYear, dashMonthYear]);

  const dashPeriodKey = `${dashMonthYear}-${String(dashMonth).padStart(2, '0')}`;

  const matchesDashPeriod = (dateStr) => {
    if (dashFilterMode === 'ALL') return true;
    if (!dateStr) return false;
    if (dashFilterMode === 'DATE') return toDateKey(dateStr) === dashDate;
    if (dashFilterMode === 'MONTH') return toMonthKey(dateStr) === dashPeriodKey;
    if (dashFilterMode === 'YEAR') return toYearKey(dateStr) === String(dashYear);
    return true;
  };

  const dashStats = useMemo(() => {
    if (dashFilterMode === 'ALL') return stats;

    const filteredCases = cases.filter((c) => matchesDashPeriod(c.createdAt));
    const totalCases = filteredCases.length;
    const inProgress = filteredCases.filter((c) => stageGroup(c.stage) === 'progress').length;
    const won = filteredCases.filter((c) => stageGroup(c.stage) === 'won').length;
    const lost = filteredCases.filter((c) => stageGroup(c.stage) === 'lost').length;
    const totalLoanAmount = filteredCases.reduce((s, c) => s + (Number(c.loanAmount) || 0), 0);

    let custPending = 0, bankPending = 0;
    filteredCases.forEach((c) => {
      custPending += payoutStats(c.customerPayout).pending;
      bankPending += payoutStats(c.bankPayout).pending;
    });

    let custReceived = 0, bankReceived = 0;
    cases.forEach((c) => {
      payoutStats(c.customerPayout).payments.forEach((p) => {
        if (matchesDashPeriod(p.date)) custReceived += Number(p.amount) || 0;
      });
      payoutStats(c.bankPayout).payments.forEach((p) => {
        if (matchesDashPeriod(p.date)) bankReceived += Number(p.amount) || 0;
      });
    });

    const totalIncomeReceived = custReceived + bankReceived;
    const totalPending = custPending + bankPending;

    const filteredExpenses = expenses.filter((e) => matchesDashPeriod(e.date));
    const officeExpense = filteredExpenses.filter((e) => e.type === 'OFFICE').reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const companyExpense = filteredExpenses.filter((e) => e.type === 'COMPANY').reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const totalExpense = officeExpense + companyExpense;
    const netPL = totalIncomeReceived - totalExpense;

    return {
      totalCases, inProgress, won, lost, totalLoanAmount,
      custReceived, custPending, bankReceived, bankPending,
      totalIncomeReceived, totalPending, officeExpense, companyExpense, totalExpense, netPL,
    };
  }, [cases, expenses, stats, dashFilterMode, dashDate, dashPeriodKey, dashYear]);

  const dashTrendData = useMemo(() => {
    if (dashFilterMode === 'ALL') return monthlyData;

    if (dashFilterMode === 'YEAR') {
      const map = {};
      for (let m = 1; m <= 12; m++) {
        const k = `${dashYear}-${String(m).padStart(2, '0')}`;
        map[k] = { income: 0, expense: 0 };
      }
      cases.forEach((c) => {
        [...payoutStats(c.customerPayout).payments, ...payoutStats(c.bankPayout).payments].forEach((p) => {
          const k = toMonthKey(p.date);
          if (map[k]) map[k].income += Number(p.amount) || 0;
        });
      });
      expenses.forEach((e) => {
        const k = toMonthKey(e.date);
        if (map[k]) map[k].expense += Number(e.amount) || 0;
      });
      return Object.keys(map).sort().map((k) => ({ month: MONTH_NAMES[parseInt(k.split('-')[1], 10) - 1], Income: map[k].income, Expense: map[k].expense }));
    }

    if (dashFilterMode === 'MONTH') {
      const daysInMonth = new Date(dashMonthYear, dashMonth, 0).getDate();
      const map = {};
      for (let d = 1; d <= daysInMonth; d++) {
        const k = `${dashPeriodKey}-${String(d).padStart(2, '0')}`;
        map[k] = { income: 0, expense: 0 };
      }
      cases.forEach((c) => {
        [...payoutStats(c.customerPayout).payments, ...payoutStats(c.bankPayout).payments].forEach((p) => {
          const k = toDateKey(p.date);
          if (map[k]) map[k].income += Number(p.amount) || 0;
        });
      });
      expenses.forEach((e) => {
        const k = toDateKey(e.date);
        if (map[k]) map[k].expense += Number(e.amount) || 0;
      });
      return Object.keys(map).sort().map((k) => ({ month: k.slice(8), Income: map[k].income, Expense: map[k].expense }));
    }

    // DATE mode
    let income = 0, expense = 0;
    cases.forEach((c) => {
      [...payoutStats(c.customerPayout).payments, ...payoutStats(c.bankPayout).payments].forEach((p) => {
        if (toDateKey(p.date) === dashDate) income += Number(p.amount) || 0;
      });
    });
    expenses.forEach((e) => {
      if (toDateKey(e.date) === dashDate) expense += Number(e.amount) || 0;
    });
    const dObj = new Date(dashDate + 'T00:00:00');
    const label = isNaN(dObj.getTime()) ? dashDate : dObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    return [{ month: label, Income: income, Expense: expense }];
  }, [cases, expenses, monthlyData, dashFilterMode, dashDate, dashMonth, dashMonthYear, dashPeriodKey, dashYear]);

  const dashDelta = useMemo(() => {
    if (dashFilterMode === 'ALL') return { ...momDelta, label: 'vs last month' };

    let curIncome = 0, prevIncome = 0, curExpense = 0, prevExpense = 0;
    let label = 'vs prev period';

    if (dashFilterMode === 'MONTH') {
      label = 'vs prev month';
      const prevD = new Date(dashMonthYear, dashMonth - 2, 1);
      const prevKey = `${prevD.getFullYear()}-${String(prevD.getMonth() + 1).padStart(2, '0')}`;
      cases.forEach((c) => {
        [...payoutStats(c.customerPayout).payments, ...payoutStats(c.bankPayout).payments].forEach((p) => {
          const k = toMonthKey(p.date);
          if (k === dashPeriodKey) curIncome += Number(p.amount) || 0;
          if (k === prevKey) prevIncome += Number(p.amount) || 0;
        });
      });
      expenses.forEach((e) => {
        const k = toMonthKey(e.date);
        if (k === dashPeriodKey) curExpense += Number(e.amount) || 0;
        if (k === prevKey) prevExpense += Number(e.amount) || 0;
      });
    } else if (dashFilterMode === 'YEAR') {
      label = 'vs prev year';
      const curY = String(dashYear);
      const prevY = String(dashYear - 1);
      cases.forEach((c) => {
        [...payoutStats(c.customerPayout).payments, ...payoutStats(c.bankPayout).payments].forEach((p) => {
          const k = toYearKey(p.date);
          if (k === curY) curIncome += Number(p.amount) || 0;
          if (k === prevY) prevIncome += Number(p.amount) || 0;
        });
      });
      expenses.forEach((e) => {
        const k = toYearKey(e.date);
        if (k === curY) curExpense += Number(e.amount) || 0;
        if (k === prevY) prevExpense += Number(e.amount) || 0;
      });
    } else if (dashFilterMode === 'DATE') {
      label = 'vs prev day';
      const dObj = new Date(dashDate + 'T00:00:00');
      dObj.setDate(dObj.getDate() - 1);
      const prevKey = `${dObj.getFullYear()}-${String(dObj.getMonth() + 1).padStart(2, '0')}-${String(dObj.getDate()).padStart(2, '0')}`;
      cases.forEach((c) => {
        [...payoutStats(c.customerPayout).payments, ...payoutStats(c.bankPayout).payments].forEach((p) => {
          const k = toDateKey(p.date);
          if (k === dashDate) curIncome += Number(p.amount) || 0;
          if (k === prevKey) prevIncome += Number(p.amount) || 0;
        });
      });
      expenses.forEach((e) => {
        const k = toDateKey(e.date);
        if (k === dashDate) curExpense += Number(e.amount) || 0;
        if (k === prevKey) prevExpense += Number(e.amount) || 0;
      });
    }

    const pct = (cur, prev) => (prev === 0 ? null : Math.round(((cur - prev) / prev) * 100));
    return { incomePct: pct(curIncome, prevIncome), expensePct: pct(curExpense, prevExpense), label };
  }, [cases, expenses, momDelta, dashFilterMode, dashDate, dashMonth, dashMonthYear, dashPeriodKey, dashYear]);

  const dashAttentionCases = useMemo(() => {
    if (dashFilterMode === 'ALL') return attentionCases;
    return attentionCases.filter((c) => matchesDashPeriod(c.createdAt));
  }, [attentionCases, dashFilterMode, dashDate, dashPeriodKey, dashYear]);

  const dashRecentActivity = useMemo(() => {
    if (dashFilterMode === 'ALL') return recentActivity;
    const items = [];
    cases.forEach((c) => {
      payoutStats(c.customerPayout).payments.forEach((p) => {
        if (matchesDashPeriod(p.date)) items.push({ label: `Payment: ${c.caseName} (Customer)`, date: p.date, amount: Number(p.amount) || 0 });
      });
      payoutStats(c.bankPayout).payments.forEach((p) => {
        if (matchesDashPeriod(p.date)) items.push({ label: `Payment: ${c.caseName} (Bank)`, date: p.date, amount: Number(p.amount) || 0 });
      });
    });
    expenses.forEach((e) => {
      if (matchesDashPeriod(e.date)) {
        items.push({ label: `${e.type === 'OFFICE' ? 'Office' : 'Company'} exp: ${e.details}`, date: e.date, amount: -(Number(e.amount) || 0) });
      }
    });
    return items.filter((i) => i.date).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 15);
  }, [cases, expenses, recentActivity, dashFilterMode, dashDate, dashPeriodKey, dashYear]);

  const paymentCase = cases.find((c) => c.id === paymentCaseId) || null;

  // Handlers
  async function handleSaveCase(data) {
    try {
      let res;
      if (editingCase) {
        res = await apiFetch(`/cases/${editingCase.id}`, {
          method: 'PUT',
          body: JSON.stringify(data),
        });
        showToast('Case updated', 'success');
      } else {
        res = await apiFetch('/cases', {
          method: 'POST',
          body: JSON.stringify(data),
        });
        showToast('Case added', 'success');
      }
      setCases(res.cases);
      setCaseModalOpen(false);
      setEditingCase(null);
    } catch (err) {
      showToast(err.message || 'Failed to save case.', 'error');
    }
  }

  async function handleSaveExpense(data) {
    try {
      let res;
      if (editingExpense) {
        res = await apiFetch(`/expenses/${editingExpense.id}`, {
          method: 'PUT',
          body: JSON.stringify(data),
        });
        showToast('Expense updated', 'success');
      } else {
        res = await apiFetch('/expenses', {
          method: 'POST',
          body: JSON.stringify(data),
        });
        showToast('Expense added', 'success');
      }
      setExpenses(res.expenses);
      setExpenseModalOpen(false);
      setEditingExpense(null);
    } catch (err) {
      showToast(err.message || 'Failed to save expense.', 'error');
    }
  }

  async function handleQuickStage(c, newStage) {
    try {
      const res = await apiFetch(`/cases/${c.id}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({ stage: newStage }),
      });
      setCases(res.cases);
      showToast('Stage updated', 'success');
    } catch (err) {
      showToast('Could not update stage.', 'error');
    }
  }

  async function handleAddStaff() {
    try {
      if (!newStaffName.trim()) { showToast('Type a name first', 'error'); return; }
      const res = await apiFetch('/team', {
        method: 'POST',
        body: JSON.stringify({ name: newStaffName }),
      });
      setStaff(res.staff);
      setNewStaffName('');
      showToast('Team member added', 'success');
    } catch (err) {
      showToast(err.message || 'Could not add team member.', 'error');
    }
  }

  async function handleAddPayment(payoutKey, payment) {
    try {
      if (!paymentCaseId) return;
      const res = await apiFetch(`/cases/${paymentCaseId}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          payoutType: payoutKey,
          amount: payment.amount,
          date: payment.date,
          mode: payment.mode,
          reference: payment.reference,
        }),
      });
      setCases(res.cases);
      showToast('Payment logged', 'success');
    } catch (err) {
      showToast('Could not log payment.', 'error');
    }
  }

  async function handleDeletePayment(payoutKey, paymentId) {
    try {
      if (!paymentCaseId) return;
      const res = await apiFetch(`/cases/${paymentCaseId}/payments/${paymentId}`, {
        method: 'DELETE',
      });
      setCases(res.cases);
      showToast('Payment removed', 'success');
    } catch (err) {
      showToast('Could not remove payment.', 'error');
    }
  }

  function requestDeleteCase(c) {
    setConfirmAction({
      title: 'Delete Case',
      message: `Delete case "${c.caseName}"? This cannot be undone.`,
      onConfirm: async () => {
        try {
          const res = await apiFetch(`/cases/${c.id}`, { method: 'DELETE' });
          setCases(res.cases);
          showToast('Case deleted', 'success');
        } catch (err) {
          showToast('Failed to delete case', 'error');
        }
        setConfirmAction(null);
      },
    });
  }

  function requestDeleteExpense(e) {
    setConfirmAction({
      title: 'Delete Expense',
      message: `Delete expense "${e.details}"? This cannot be undone.`,
      onConfirm: async () => {
        try {
          const res = await apiFetch(`/expenses/${e.id}`, { method: 'DELETE' });
          setExpenses(res.expenses);
          showToast('Expense deleted', 'success');
        } catch (err) {
          showToast('Failed to delete expense', 'error');
        }
        setConfirmAction(null);
      },
    });
  }

  function requestDeleteStaff(s) {
    setConfirmAction({
      title: 'Remove Team Member',
      message: `Remove "${s.name}" from team? Past expenses remain attributed.`,
      onConfirm: async () => {
        try {
          const res = await apiFetch(`/team/${s.id}`, { method: 'DELETE' });
          setStaff(res.staff);
          showToast('Team member removed', 'success');
        } catch (err) {
          showToast('Failed to remove team member', 'error');
        }
        setConfirmAction(null);
      },
    });
  }

  async function exportJSONBackup() {
    try {
      const data = await apiFetch('/settings/backup');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `khatavahi-backup-${todayISO()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Backup JSON downloaded', 'success');
    } catch (err) {
      showToast('Backup failed', 'error');
    }
  }

  function requestImport(data) {
    setConfirmAction({
      title: 'Restore JSON Backup',
      message: `Replace current database with backup? (${(data.cases || []).length} cases, ${(data.expenses || []).length} expenses). Cannot be undone.`,
      onConfirm: async () => {
        try {
          await apiFetch('/settings/restore', {
            method: 'POST',
            body: JSON.stringify(data),
          });
          await loadAppData();
          showToast('Backup restored successfully', 'success');
        } catch (err) {
          showToast('Restore failed.', 'error');
        }
        setConfirmAction(null);
      },
    });
  }

  function requestResetAll() {
    setConfirmAction({
      title: 'Clear Database Records',
      message: 'Permanently delete all cases and expenses from PostgreSQL database. This cannot be undone.',
      onConfirm: async () => {
        try {
          await apiFetch('/settings/reset', { method: 'POST' });
          await loadAppData();
          showToast('All database records cleared', 'success');
        } catch (err) {
          showToast('Reset failed.', 'error');
        }
        setConfirmAction(null);
      },
    });
  }

  function exportCSV() {
    try {
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const lines = [];
      lines.push('LOAN CASES');
      lines.push(['No', 'Case Name', 'Phone', 'Bank', 'Loan Type', 'Loan Amount', 'CIBIL', 'Stage', 'Customer Total', 'Customer Received', 'Customer Pending', 'Bank Total', 'Bank Received', 'Bank Pending'].map(esc).join(','));
      cases.forEach((c) => {
        const cust = payoutStats(c.customerPayout);
        const bank = payoutStats(c.bankPayout);
        lines.push([c.no, c.caseName, c.customerPhone, c.bankName, c.loanType, c.loanAmount, c.cibilScore, STAGE_LABEL[c.stage] || c.stage, cust.total, cust.received, cust.pending, bank.total, bank.received, bank.pending].map(esc).join(','));
      });
      lines.push('');
      lines.push('PAYMENT HISTORY');
      lines.push(['Case Name', 'Payout Type', 'Amount', 'Mode', 'Reference', 'Date'].map(esc).join(','));
      cases.forEach((c) => {
        payoutStats(c.customerPayout).payments.forEach((p) => lines.push([c.caseName, 'Customer', p.amount, p.mode, p.reference, new Date(p.date).toLocaleDateString('en-IN')].map(esc).join(',')));
        payoutStats(c.bankPayout).payments.forEach((p) => lines.push([c.caseName, 'Bank', p.amount, p.mode, p.reference, new Date(p.date).toLocaleDateString('en-IN')].map(esc).join(',')));
      });
      lines.push('');
      lines.push('EXPENSES');
      lines.push(['Type', 'Details', 'Logged By', 'Date', 'Amount'].map(esc).join(','));
      expenses.forEach((e) => {
        lines.push([e.type, e.details, e.remarks, new Date(e.date).toLocaleDateString('en-IN'), e.amount].map(esc).join(','));
      });
      lines.push('');
      lines.push(['Net P&L', stats.netPL].map(esc).join(','));

      const csvContent = lines.join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `khatavahi-report-${todayISO()}.csv`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('CSV report exported', 'success');
    } catch (err) {
      showToast('Export failed.', 'error');
    }
  }

  // Render Login page if not authenticated
  if (authChecking) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-main)' }}>
        <div style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>Loading Khatavahi OS…</div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLoginSuccess={(u) => setUser(u)} />;
  }

  return (
    <div className="kv-app-root">
      {sidebarOpen && <div className="kv-overlay" onClick={() => setSidebarOpen(false)} />}

      <aside className={`kv-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="kv-brand">
          <div className="kv-brand-mark">ખ</div>
          <div>
            <div className="kv-brand-name">Khatavahi</div>
            <div className="kv-brand-sub">Sidapara Finance</div>
          </div>
        </div>
        <nav className="kv-nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`kv-nav-item ${activeView === item.id ? 'active' : ''}`}
                onClick={() => { setActiveView(item.id); setSidebarOpen(false); }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="kv-sidebar-footer">
          <div className="kv-user-pill">
            <div className="kv-user-info">
              <div className="kv-user-avatar">{user.username.charAt(0).toUpperCase()}</div>
              <div>
                <div className="kv-user-name">{user.fullName || user.username}</div>
                <div className="kv-user-role">PostgreSQL Active</div>
              </div>
            </div>
            <button
              className="kv-icon-btn danger"
              onClick={handleLogout}
              title="Sign Out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className="kv-main">
        <header className="kv-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button className="kv-menu-btn" onClick={() => setSidebarOpen(true)}><Menu size={20} /></button>
            <div>
              <h1 className="kv-view-title">{VIEW_META[activeView].title}</h1>
              <p className="kv-view-sub">{VIEW_META[activeView].sub}</p>
            </div>
          </div>

          <div className="kv-topbar-actions">
            <button className="kv-btn-ghost" onClick={() => setChangePassOpen(true)} title="Change Password">
              <Key size={16} /> Change Password
            </button>
            {activeView === 'cases' && (
              <button className="kv-btn-primary" onClick={() => { setEditingCase(null); setCaseModalOpen(true); }}>
                <Plus size={16} /> New Case
              </button>
            )}
            {activeView === 'expenses' && (
              <button className="kv-btn-primary" onClick={() => { setEditingExpense(null); setExpenseModalOpen(true); }}>
                <Plus size={16} /> New Expense
              </button>
            )}
          </div>
        </header>

        <main className="kv-content">
          {activeView === 'dashboard' && (
            <DashboardView
              stats={dashStats}
              momDelta={dashDelta}
              monthlyData={dashTrendData}
              attentionCases={dashAttentionCases}
              recentActivity={dashRecentActivity}
              filterMode={dashFilterMode}
              setFilterMode={setDashFilterMode}
              filterDate={dashDate}
              setFilterDate={setDashDate}
              filterMonth={dashMonth}
              setFilterMonth={setDashMonth}
              filterMonthYear={dashMonthYear}
              setFilterMonthYear={setDashMonthYear}
              filterYear={dashYear}
              setFilterYear={setDashYear}
              availableYears={availableYears}
            />
          )}
          {activeView === 'cases' && (
            <CasesView
              cases={cases}
              search={caseSearch}
              setSearch={setCaseSearch}
              stageFilter={caseStageFilter}
              setStageFilter={setCaseStageFilter}
              onEdit={(c) => { setEditingCase(c); setCaseModalOpen(true); }}
              onDelete={requestDeleteCase}
              onQuickStage={handleQuickStage}
              onOpenPayments={(c) => setPaymentCaseId(c.id)}
            />
          )}
          {activeView === 'expenses' && (
            <ExpensesView
              expenses={expenses}
              search={expenseSearch}
              setSearch={setExpenseSearch}
              typeFilter={expenseTypeFilter}
              setTypeFilter={setExpenseTypeFilter}
              onEdit={(e) => { setEditingExpense(e); setExpenseModalOpen(true); }}
              onDelete={requestDeleteExpense}
            />
          )}
          {activeView === 'reports' && (
            <ReportsView stats={stats} monthlyData={monthlyData} staffExpenseData={staffExpenseData} categoryData={categoryData} bankVolumeData={bankVolumeData} onExport={exportCSV} />
          )}
          {activeView === 'team' && (
            <TeamView staff={staff} staffExpenseData={staffExpenseData} newStaffName={newStaffName} setNewStaffName={setNewStaffName} onAdd={handleAddStaff} onDelete={requestDeleteStaff} />
          )}
        </main>
      </div>

      {/* MODALS */}
      <Modal open={caseModalOpen} onClose={() => { setCaseModalOpen(false); setEditingCase(null); }} title={editingCase ? 'Edit Loan Case' : 'New Loan Case'} wide>
        <CaseForm key={editingCase ? editingCase.id : 'new-case'} initial={editingCase} onSave={handleSaveCase} onCancel={() => { setCaseModalOpen(false); setEditingCase(null); }} />
      </Modal>

      <Modal open={expenseModalOpen} onClose={() => { setExpenseModalOpen(false); setEditingExpense(null); }} title={editingExpense ? 'Edit Expense' : 'New Expense'}>
        <ExpenseForm key={editingExpense ? editingExpense.id : 'new-expense'} initial={editingExpense} staff={staff} onSave={handleSaveExpense} onCancel={() => { setExpenseModalOpen(false); setEditingExpense(null); }} />
      </Modal>

      <Modal open={!!paymentCaseId} onClose={() => setPaymentCaseId(null)} title={paymentCase ? `Payment Ledger — ${paymentCase.caseName}` : 'Payments'} wide>
        {paymentCase && (
          <PaymentLedger key={paymentCase.id} caseItem={paymentCase} onAddPayment={handleAddPayment} onDeletePayment={handleDeletePayment} />
        )}
      </Modal>

      <ChangePasswordModal open={changePassOpen} onClose={() => setChangePassOpen(false)} showToast={showToast} />

      <ConfirmDialog
        open={!!confirmAction}
        title={confirmAction ? confirmAction.title : ''}
        message={confirmAction ? confirmAction.message : ''}
        onConfirm={confirmAction ? confirmAction.onConfirm : undefined}
        onCancel={() => setConfirmAction(null)}
      />

      <Toast toast={toast} />
    </div>
  );
}
