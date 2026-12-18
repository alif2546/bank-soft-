import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Bell, ChevronDown, CircleHelp, CreditCard, Download, Eye, EyeOff, Home, LogOut, Menu, Plus, Search, Settings, ShieldCheck, Wallet, X } from 'lucide-react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:3000';
type User = { id: string; fullName: string; email: string };
type Account = { id: string; accountNumber: string; name: string; currency: string; balance: number };
type Tx = { id: string; type: string; amount: number; description: string; reference: string; createdAt: string; relatedAccount?: string | null; account: { accountNumber: string; name: string } };
type Modal = 'deposit' | 'withdraw' | 'transfer' | null;

const DEMO_TOKEN = 'demo-admin-token';
const DEMO_USER: User = { id: 'admin-1', fullName: 'Admin User', email: 'admin' };
const DEFAULT_DEMO_ACCOUNTS: Account[] = [
  { id: 'acct-1', accountNumber: '100020003000', name: 'Everyday Account', currency: 'BDT', balance: 250000 },
  { id: 'acct-2', accountNumber: '100020003001', name: 'Savings Account', currency: 'BDT', balance: 850000 }
];
const DEFAULT_DEMO_TXS: Tx[] = [
  { id: 'tx-1', type: 'DEPOSIT', amount: 250000, description: 'Opening balance', reference: 'REF-1001', createdAt: new Date().toISOString(), account: { accountNumber: '100020003000', name: 'Everyday Account' } },
  { id: 'tx-2', type: 'DEPOSIT', amount: 850000, description: 'Savings deposit', reference: 'REF-1002', createdAt: new Date().toISOString(), account: { accountNumber: '100020003001', name: 'Savings Account' } }
];

function loadDemoState() {
  try {
    const saved = localStorage.getItem('bank_demo_state');
    if (saved) return JSON.parse(saved) as { accounts: Account[]; transactions: Tx[] };
  } catch {}
  return { accounts: DEFAULT_DEMO_ACCOUNTS, transactions: DEFAULT_DEMO_TXS };
}

function money(value: number, currency = 'BDT') {
  return new Intl.NumberFormat('en-BD', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);
}
function initials(name: string) { return name.split(' ').map(s => s[0]).slice(0, 2).join('').toUpperCase(); }

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('bank_token') || '');
  const [user, setUser] = useState<User | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Tx[]>([]);
  const [modal, setModal] = useState<Modal>(null);
  const [selectedAccount, setSelectedAccount] = useState('');
  const [showBalance, setShowBalance] = useState(true);
  const [tab, setTab] = useState<'overview' | 'transactions'>('overview');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [auth, setAuth] = useState({ fullName: '', email: 'admin', password: 'admin' });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [mobileNav, setMobileNav] = useState(false);

  const request = useCallback(async (path: string, options: RequestInit = {}) => {
    const res = await fetch(`${API}${path}`, {
      ...options, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Request failed');
    return data;
  }, [token]);

  const refresh = useCallback(async () => {
    if (!token) return;
    if (token === DEMO_TOKEN) {
      const state = loadDemoState();
      setUser(DEMO_USER); setAccounts(state.accounts); setTransactions(state.transactions);
      setSelectedAccount((current) => state.accounts.some((a) => a.id === current) ? current : (state.accounts[0]?.id || ''));
      return;
    }
    try {
      const [me, accts, txs] = await Promise.all([request('/auth/me'), request('/accounts'), request('/transactions')]);
      setUser(me); setAccounts(accts); setTransactions(txs);
      setSelectedAccount((current) => accts.some((a: Account) => a.id === current) ? current : (accts[0]?.id || ''));
    } catch (e: any) {
      setNotice(e.message || 'Session expired');
      localStorage.removeItem('bank_token'); setToken(''); setUser(null);
    }
  }, [token, request]);

  useEffect(() => { refresh(); }, [refresh]);
  const total = useMemo(() => accounts.reduce((sum, a) => sum + a.balance, 0), [accounts]);
  const visibleTransactions = useMemo(() => transactions.filter(t => `${t.description} ${t.type} ${t.reference} ${t.account.accountNumber}`.toLowerCase().includes(query.toLowerCase())), [transactions, query]);

  async function submitAuth(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setNotice('');
    try {
      if (authMode === 'login' && auth.email.trim().toLowerCase() === 'admin' && auth.password === 'admin') {
        try {
          const result = await request('/auth/login', { method: 'POST', body: JSON.stringify(auth) });
          localStorage.setItem('bank_token', result.accessToken); setToken(result.accessToken); setUser(result.user); setNotice('Welcome to Northstar Bank.');
          return;
        } catch {
          localStorage.setItem('bank_token', DEMO_TOKEN); setToken(DEMO_TOKEN); setUser(DEMO_USER); setNotice('Welcome to Northstar Bank.');
          return;
        }
      }
      const result = await request(`/auth/${authMode}`, { method: 'POST', body: JSON.stringify(auth) });
      localStorage.setItem('bank_token', result.accessToken); setToken(result.accessToken); setUser(result.user); setNotice('Welcome to Northstar Bank.');
    } catch (e: any) { setNotice(e.message); }
    finally { setBusy(false); }
  }
  async function submitMoney(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = new FormData(e.currentTarget);
    const payload: any = { accountId: selectedAccount, amount: Number(form.get('amount')), description: String(form.get('description') || '').trim() || undefined };
    if (modal === 'transfer') payload.toAccountNumber = String(form.get('toAccountNumber') || '').trim();
    setBusy(true); setNotice('');
    try {
      if (token === DEMO_TOKEN) {
        const state = loadDemoState();
        const acct = state.accounts.find((a) => a.id === payload.accountId);
        if (!acct) throw new Error('Account not found');
        if ((modal === 'withdraw' || modal === 'transfer') && acct.balance < payload.amount) throw new Error('Insufficient balance');
        const delta = modal === 'deposit' ? payload.amount : -payload.amount;
        acct.balance += delta;
        if (modal === 'transfer') {
          const dest = state.accounts.find((a) => a.accountNumber === payload.toAccountNumber);
          if (dest) dest.balance += payload.amount;
        }
        const tx: Tx = {
          id: `tx-${Date.now()}`,
          type: modal!.toUpperCase(),
          amount: delta,
          description: payload.description || `${modal![0].toUpperCase() + modal!.slice(1)}`,
          reference: `REF-${Math.floor(1000 + Math.random() * 9000)}`,
          createdAt: new Date().toISOString(),
          relatedAccount: payload.toAccountNumber || null,
          account: { accountNumber: acct.accountNumber, name: acct.name }
        };
        state.transactions.unshift(tx);
        localStorage.setItem('bank_demo_state', JSON.stringify(state));
        setNotice(`${modal![0].toUpperCase() + modal!.slice(1)} completed successfully.`); setModal(null); await refresh();
        return;
      }
      await request(`/transactions/${modal}`, { method: 'POST', body: JSON.stringify(payload) });
      setNotice(`${modal![0].toUpperCase() + modal!.slice(1)} completed successfully.`); setModal(null); await refresh();
    } catch (e: any) { setNotice(e.message); }
    finally { setBusy(false); }
  }
  function logout() { localStorage.removeItem('bank_token'); setToken(''); setUser(null); setAccounts([]); setTransactions([]); }
  function exportCsv() {
    const rows = [['Date', 'Type', 'Description', 'Account', 'Amount', 'Reference'], ...visibleTransactions.map(t => [new Date(t.createdAt).toISOString(), t.type, t.description, t.account.accountNumber, String(t.amount), t.reference])];
    const csv = rows.map(row => row.map(cell => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a'); a.href = url; a.download = 'northstar-transactions.csv'; a.click(); URL.revokeObjectURL(url);
  }

  if (!token || !user) return <div className="auth-shell"><div className="auth-brand"><div className="brand-mark">N</div><span>NORTHSTAR <b>BANK</b></span></div><div className="auth-card"><div className="eyebrow">YOUR MONEY, IN FOCUS</div><h1>{authMode === 'login' ? 'Welcome back.' : 'Open your account.'}</h1><p className="muted">{authMode === 'login' ? 'Sign in to your personal banking dashboard.' : 'Create a demo profile to get started.'}</p><form onSubmit={submitAuth} className="auth-form">{authMode === 'register' && <label>Full name<input required minLength={2} value={auth.fullName} onChange={e => setAuth({...auth, fullName:e.target.value})} placeholder="Your full name" /></label>}<label>{authMode === 'login' ? 'Username or email' : 'Email address'}<input required type={authMode === 'login' ? 'text' : 'email'} value={auth.email} onChange={e => setAuth({...auth, email:e.target.value})} /></label><label>Password<input required minLength={authMode === 'register' ? 8 : 1} type="password" value={auth.password} onChange={e => setAuth({...auth, password:e.target.value})} /></label><button className="primary full" disabled={busy}>{busy ? 'Please wait…' : authMode === 'login' ? 'Sign in securely' : 'Create account'}</button></form>{notice && <div className="notice">{notice}</div>}<div className="switch-auth">{authMode === 'login' ? "New to Northstar?" : 'Already have an account?'} <button onClick={() => {setAuthMode(authMode === 'login' ? 'register' : 'login');setNotice('')}}>{authMode === 'login' ? 'Create account' : 'Sign in'}</button></div><div className="demo-hint"><ShieldCheck size={17}/><span><b>Demo access</b><br/>admin · admin</span></div><p className="disclaimer">Educational demo only. No real money or banking services.</p></div></div>;

  const current = accounts.find(a => a.id === selectedAccount) || accounts[0];
  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'open' : ''}`}><div className="sidebar-brand"><div className="brand-mark">N</div><div>NORTHSTAR <b>BANK</b><small>PERSONAL BANKING</small></div><button className="mobile-close icon-button" onClick={() => setMobileNav(false)}><X/></button></div><div className="nav-label">WORKSPACE</div><button className={`nav-item ${tab === 'overview' ? 'active' : ''}`} onClick={() => {setTab('overview');setMobileNav(false)}}><Home size={18}/>Overview</button><button className={`nav-item ${tab === 'transactions' ? 'active' : ''}`} onClick={() => {setTab('transactions');setMobileNav(false)}}><Activity size={18}/>Transactions</button><div className="nav-label nav-label-lower">YOUR FINANCES</div><button className="nav-item" onClick={() => setModal('transfer')}><ArrowLeftRight size={18}/>Transfers</button><button className="nav-item" onClick={() => setNotice('Card controls are not included in this demo.')}><CreditCard size={18}/>Cards <span className="coming">DEMO</span></button><div className="sidebar-bottom"><div className="help-box"><div className="help-icon"><CircleHelp size={18}/></div><b>Need a hand?</b><p>This is a demo banking interface.</p><button onClick={() => setNotice('For this demo, use the README for setup and API details.')}>View help <span>→</span></button></div><button className="nav-item logout" onClick={logout}><LogOut size={18}/>Sign out</button><div className="version">NORTHSTAR BANK <span>v1.0.0</span></div></div></aside>
    {mobileNav && <div className="nav-scrim" onClick={() => setMobileNav(false)} />}
    <main className="main-area"><header className="topbar"><div className="top-left"><button className="mobile-menu icon-button" onClick={() => setMobileNav(true)}><Menu/></button><span className="breadcrumb">Workspace <span>/</span> <b>{tab === 'overview' ? 'Overview' : 'Transactions'}</b></span></div><div className="top-actions"><div className="secure-status"><span className="status-dot"/> Secure session</div><button className="icon-button notification" onClick={() => setNotice('You’re all caught up.')} aria-label="Notifications"><Bell size={19}/><i/></button><div className="profile"><div className="avatar">{initials(user.fullName)}</div><div className="profile-text"><b>{user.fullName}</b><span>Personal account</span></div><ChevronDown size={15}/></div></div></header>
    <div className="page-content"><div className="welcome-row"><div><div className="eyebrow">SUNDAY, OCTOBER 11, 2026</div><h1>{tab === 'overview' ? `Good evening, ${user.fullName.split(' ')[0]}.` : 'Transaction history'}</h1><p className="muted">{tab === 'overview' ? 'Here’s what’s happening with your money today.' : 'Review and export activity across your accounts.'}</p></div><div className="welcome-actions"><button className="secondary" onClick={exportCsv}><Download size={16}/> Export</button><button className="primary" onClick={() => setModal('transfer')}><ArrowLeftRight size={16}/> Transfer money</button></div></div>
    {notice && <div className="toast"><span>{notice}</span><button onClick={() => setNotice('')}><X size={16}/></button></div>}
    {tab === 'overview' ? <>
      <section className="summary-grid"><div className="balance-card"><div className="balance-card-top"><div className="balance-label"><span className="balance-icon"><Wallet size={18}/></span><span>Total balance</span></div><button className="balance-eye" onClick={() => setShowBalance(!showBalance)}>{showBalance ? <Eye size={17}/> : <EyeOff size={17}/>} {showBalance ? 'Hide' : 'Show'}</button></div><div className="balance-amount">{showBalance ? money(total) : '••••••••'}</div><div className="balance-foot"><span className="balance-indicator"><span/> All accounts combined</span><span className="balance-chip">BDT</span></div><div className="balance-decoration deco-one"/><div className="balance-decoration deco-two"/></div><div className="stat-card"><div className="stat-top"><span className="stat-icon green"><ArrowDownLeft size={18}/></span><span className="stat-period">Recent activity</span></div><div className="stat-number">{transactions.filter(t => t.amount > 0).length}</div><div className="stat-caption">Incoming transactions <span>across accounts</span></div><div className="stat-line"><span style={{width:`${Math.min(100, transactions.filter(t=>t.amount>0).length*8)}%`}}/></div></div><div className="stat-card"><div className="stat-top"><span className="stat-icon blue"><ArrowUpRight size={18}/></span><span className="stat-period">Recent activity</span></div><div className="stat-number">{transactions.filter(t => t.amount < 0).length}</div><div className="stat-caption">Outgoing transactions <span>across accounts</span></div><div className="stat-line blue-line"><span style={{width:`${Math.min(100, transactions.filter(t=>t.amount<0).length*8)}%`}}/></div></div></section>
      <section className="quick-actions"><div className="section-heading"><div><h2>Quick actions</h2><p>Everyday banking, made simple.</p></div></div><div className="action-grid"><button className="action-card" onClick={() => setModal('deposit')}><span className="action-icon deposit"><Plus/></span><span><b>Deposit</b><small>Add funds to an account</small></span><span className="action-arrow">↗</span></button><button className="action-card" onClick={() => setModal('withdraw')}><span className="action-icon withdraw"><ArrowUpRight/></span><span><b>Withdraw</b><small>Take funds out</small></span><span className="action-arrow">↗</span></button><button className="action-card" onClick={() => setModal('transfer')}><span className="action-icon transfer"><ArrowLeftRight/></span><span><b>Transfer</b><small>Move money between accounts</small></span><span className="action-arrow">↗</span></button></div></section>
      <section className="content-grid"><div className="panel accounts-panel"><div className="panel-heading"><div><h2>Your accounts</h2><p>{accounts.length} active account{accounts.length===1?'':'s'}</p></div><button className="text-button" onClick={() => setNotice('Account creation is not included in this starter demo.')}>Manage <span>→</span></button></div><div className="account-list">{accounts.map((a, i) => <div className="account-row" key={a.id}><div className={`account-symbol sym-${i%2}`}><Wallet size={18}/></div><div className="account-info"><b>{a.name}</b><span>•••• {a.accountNumber.slice(-4)} · {a.accountNumber}</span></div><div className="account-balance"><b>{showBalance ? money(a.balance, a.currency) : '••••••'}</b><span>{a.currency} account</span></div><button className="row-more" onClick={() => {setSelectedAccount(a.id);setModal('transfer')}}>···</button></div>)}</div><div className="panel-footer"><ShieldCheck size={15}/> Your account details are private and secure</div></div>
      <div className="panel activity-panel"><div className="panel-heading"><div><h2>Recent transactions</h2><p>Your latest account activity</p></div><button className="text-button" onClick={() => setTab('transactions')}>View all <span>→</span></button></div><div className="mini-transactions">{transactions.slice(0,5).map(t => <TransactionRow key={t.id} tx={t}/>) }{transactions.length===0 && <div className="empty-state">No transactions yet.<br/><span>Make a deposit to get started.</span></div>}</div></div></section>
    </> : <section className="panel full-transactions"><div className="panel-heading"><div><h2>All transactions</h2><p>Showing up to 100 latest records</p></div><button className="secondary small" onClick={exportCsv}><Download size={15}/> Export CSV</button></div><div className="search-box"><Search size={17}/><input placeholder="Search transactions…" value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="table-wrap"><table><thead><tr><th>Transaction</th><th>Account</th><th>Date</th><th>Reference</th><th className="right">Amount</th></tr></thead><tbody>{visibleTransactions.map(t=><tr key={t.id}><td><TransactionLabel tx={t}/></td><td>{t.account.name}</td><td>{new Date(t.createdAt).toLocaleDateString('en-BD',{day:'2-digit',month:'short',year:'numeric'})}</td><td className="reference">{t.reference}</td><td className={`right amount ${t.amount>0?'positive':''}`}>{t.amount>0?'+':''}{money(t.amount)}</td></tr>)}</tbody></table>{visibleTransactions.length===0&&<div className="empty-state">No matching transactions found.</div>}</div></section>}
    <footer className="page-footer"><span>© 2026 Northstar Bank · Educational demo</span><span><ShieldCheck size={14}/> Protected demo session <span className="footer-divider">·</span> <button onClick={() => setNotice('This demo does not provide regulated banking services.')}>Privacy & security</button></span></footer></div></main>
    {modal && <div className="modal-backdrop" onMouseDown={e => {if(e.target===e.currentTarget)setModal(null)}}><div className="modal"><div className="modal-head"><div><div className="eyebrow">ACCOUNT SERVICES</div><h2>{modal === 'deposit' ? 'Deposit funds' : modal === 'withdraw' ? 'Withdraw funds' : 'Transfer money'}</h2></div><button className="icon-button" onClick={() => setModal(null)}><X/></button></div><p className="muted modal-copy">{modal === 'deposit' ? 'Add demo funds to your selected account.' : modal === 'withdraw' ? 'Withdraw demo funds from your selected account.' : 'Send demo funds to another account number.'}</p><form onSubmit={submitMoney} className="money-form"><label>From account<select value={selectedAccount} onChange={e=>setSelectedAccount(e.target.value)} required>{accounts.map(a=><option key={a.id} value={a.id}>{a.name} · {a.accountNumber} · {money(a.balance)}</option>)}</select></label>{modal==='transfer'&&<label>Recipient account number<input name="toAccountNumber" required placeholder="Enter destination account number"/></label>}<label>Amount (BDT, whole taka)<div className="amount-input"><span>৳</span><input name="amount" required type="number" min="1" step="1" placeholder="0"/></div></label><label>Description <span className="optional">(optional)</span><input name="description" maxLength={120} placeholder={modal==='deposit'?'e.g. Monthly savings':modal==='withdraw'?'e.g. Cash withdrawal':'e.g. Rent payment'}/></label>{current&&<div className="available-balance"><span>Available balance</span><b>{money(current.balance)}</b></div>}<div className="modal-warning"><ShieldCheck size={17}/><span>Demo transaction only. No real money moves.</span></div><div className="modal-buttons"><button type="button" className="secondary" onClick={()=>setModal(null)}>Cancel</button><button className="primary" disabled={busy}>{busy?'Processing…':modal==='deposit'?'Confirm deposit':modal==='withdraw'?'Confirm withdrawal':'Confirm transfer'}</button></div></form></div></div>}
  </div>;
}

function TransactionLabel({tx}: {tx: Tx}) {
  const incoming = tx.amount > 0;
  return <div className="transaction-label"><span className={`transaction-icon ${incoming?'in':'out'}`}>{incoming?<ArrowDownLeft size={17}/>:<ArrowUpRight size={17}/>}</span><span><b>{tx.description || tx.type.replaceAll('_',' ')}</b><small>{tx.type.replaceAll('_',' ')}</small></span></div>;
}
function TransactionRow({tx}: {tx: Tx}) {
  return <div className="mini-row"><TransactionLabel tx={tx}/><div className={`mini-amount ${tx.amount>0?'positive':''}`}><b>{tx.amount>0?'+':''}{money(tx.amount)}</b><span>{new Date(tx.createdAt).toLocaleDateString('en-BD',{day:'2-digit',month:'short'})}</span></div></div>;
}
