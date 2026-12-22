import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { ChartConfiguration } from 'chart.js/auto';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react';
import type {
  AccentColor,
  ThemeMode,
  Transaction,
  TransactionType,
} from '../../types/dashboard';
import {
  createId,
  EXPENSE_CATEGORIES,
  exportToCSV,
  formatCurrency,
  formatMonthLabel,
  formatShortDate,
  getCurrentMonthISO,
  getTodayISO,
  INCOME_CATEGORIES,
} from '../../utils/storage';
import { ChartCanvas } from '../ui/ChartCanvas';
import { ConfirmModal, Modal } from '../ui/ConfirmModal';

interface FinanceModuleProps {
  transactions: Transaction[];
  currency: string;
  themeMode: ThemeMode;
  accent: AccentColor;
  openCreateSignal: number;
  openCreateType: TransactionType;
  onAddTransaction: (tx: Transaction) => void;
  onUpdateTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const PAYMENT_METHODS = ['UPI', 'Bank Transfer', 'Cash', 'Debit Card', 'Credit Card'];

export function FinanceModule({
  transactions,
  currency,
  themeMode,
  accent,
  openCreateSignal,
  openCreateType,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onNotify,
}: FinanceModuleProps) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO());
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);

  const [txType, setTxType] = useState<TransactionType>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (openCreateSignal > 0) {
      openNewModal(openCreateType);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCreateSignal, openCreateType]);

  const openNewModal = (defaultType: TransactionType = 'expense') => {
    setEditing(null);
    setTxType(defaultType);
    setTitle('');
    setAmount('');
    setCategory(defaultType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
    setDate(getTodayISO());
    setPaymentMethod('UPI');
    setNotes('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (tx: Transaction) => {
    setEditing(tx);
    setTxType(tx.type);
    setTitle(tx.title);
    setAmount(String(tx.amount));
    setCategory(tx.category);
    setDate(tx.date);
    setPaymentMethod(tx.paymentMethod);
    setNotes(tx.notes);
    setFormError('');
    setModalOpen(true);
  };

  const handleTypeChange = (next: TransactionType) => {
    setTxType(next);
    const list = next === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!list.includes(category)) {
      setCategory(list[0]);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    const numAmount = Number(amount);
    if (!trimmed) {
      setFormError('Please enter a description for this transaction.');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setFormError('Amount must be a positive number.');
      return;
    }
    if (!date) {
      setFormError('Please select a transaction date.');
      return;
    }

    if (editing) {
      onUpdateTransaction({
        ...editing,
        type: txType,
        title: trimmed,
        amount: Math.round(numAmount * 100) / 100,
        category,
        date,
        paymentMethod,
        notes: notes.trim(),
      });
      onNotify('success', 'Transaction updated.');
    } else {
      onAddTransaction({
        id: createId('txn'),
        type: txType,
        title: trimmed,
        amount: Math.round(numAmount * 100) / 100,
        category,
        date,
        paymentMethod,
        notes: notes.trim(),
        createdAt: new Date().toISOString(),
      });
      onNotify('success', `${txType === 'income' ? 'Income' : 'Expense'} recorded.`);
    }
    setModalOpen(false);
  };

  const monthTransactions = useMemo(
    () =>
      selectedMonth
        ? transactions.filter((tx) => tx.date.startsWith(selectedMonth))
        : transactions,
    [transactions, selectedMonth]
  );

  const monthIncome = monthTransactions
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const monthExpense = monthTransactions
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const monthBalance = monthIncome - monthExpense;
  const savingsRate =
    monthIncome > 0 ? Math.round(((monthIncome - monthExpense) / monthIncome) * 100) : 0;

  const overallBalance = useMemo(() => {
    return transactions.reduce(
      (sum, tx) => sum + (tx.type === 'income' ? tx.amount : -tx.amount),
      0
    );
  }, [transactions]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>(transactions.map((tx) => tx.category));
    return ['All', ...Array.from(set).sort()];
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const baseList = fromDate || toDate ? transactions : monthTransactions;
    return baseList
      .filter((tx) => (fromDate ? tx.date >= fromDate : true))
      .filter((tx) => (toDate ? tx.date <= toDate : true))
      .filter((tx) => (typeFilter === 'all' ? true : tx.type === typeFilter))
      .filter((tx) => (categoryFilter === 'All' ? true : tx.category === categoryFilter))
      .filter((tx) =>
        q
          ? tx.title.toLowerCase().includes(q) ||
            tx.category.toLowerCase().includes(q) ||
            tx.notes.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [transactions, monthTransactions, fromDate, toDate, typeFilter, categoryFilter, searchQuery]);

  // Charts
  const isLight = themeMode === 'light';
  const accentHex =
    accent === 'indigo'
      ? '#6366F1'
      : accent === 'emerald'
        ? '#10B981'
        : accent === 'rose'
          ? '#EC4899'
          : '#A855F7';
  const tickColor = isLight ? '#4E4761' : '#9B94B0';
  const gridColor = isLight ? 'rgba(20, 17, 29, 0.08)' : 'rgba(196, 181, 253, 0.09)';

  const categoryBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    for (const tx of monthTransactions) {
      if (tx.type === 'expense') {
        map[tx.category] = (map[tx.category] ?? 0) + tx.amount;
      }
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [monthTransactions]);

  const doughnutConfig = useMemo<ChartConfiguration<'doughnut'>>(() => {
    const palette = [
      accentHex,
      '#C4B5FD',
      '#6366F1',
      '#10B981',
      '#F59E0B',
      '#EC4899',
      '#64748B',
      '#38BDF8',
    ];
    return {
      type: 'doughnut',
      data: {
        labels: categoryBreakdown.map(([k]) => k),
        datasets: [
          {
            data: categoryBreakdown.map(([, v]) => v),
            backgroundColor: categoryBreakdown.map((_, i) => palette[i % palette.length]),
            borderWidth: 0,
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '66%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: tickColor,
              boxWidth: 9,
              boxHeight: 9,
              usePointStyle: true,
              pointStyle: 'circle',
              padding: 12,
              font: { family: 'DM Sans, sans-serif', size: 11 },
            },
          },
          tooltip: {
            callbacks: {
              label: (ctx) =>
                `${ctx.label}: ${formatCurrency(Number(ctx.parsed ?? 0), currency)}`,
            },
          },
        },
      },
    };
  }, [categoryBreakdown, accentHex, tickColor, currency]);

  const monthlyBarConfig = useMemo<ChartConfiguration<'bar'>>(() => {
    const months: string[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }
    return {
      type: 'bar',
      data: {
        labels: months.map((m) => formatMonthLabel(m)),
        datasets: [
          {
            label: 'Income',
            data: months.map((m) =>
              transactions
                .filter((tx) => tx.type === 'income' && tx.date.startsWith(m))
                .reduce((s, tx) => s + tx.amount, 0)
            ),
            backgroundColor: '#10B981',
            borderRadius: 6,
            maxBarThickness: 28,
          },
          {
            label: 'Expenses',
            data: months.map((m) =>
              transactions
                .filter((tx) => tx.type === 'expense' && tx.date.startsWith(m))
                .reduce((s, tx) => s + tx.amount, 0)
            ),
            backgroundColor: accentHex,
            borderRadius: 6,
            maxBarThickness: 28,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: {
              color: tickColor,
              boxWidth: 10,
              boxHeight: 10,
              usePointStyle: true,
              pointStyle: 'circle',
              font: { family: 'DM Sans, sans-serif', size: 12 },
            },
          },
          tooltip: {
            callbacks: {
              label: (ctx) =>
                `${ctx.dataset.label}: ${formatCurrency(Number(ctx.parsed.y ?? 0), currency)}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: tickColor, font: { family: 'DM Sans, sans-serif', size: 12 } },
          },
          y: {
            beginAtZero: true,
            grid: { color: gridColor },
            ticks: {
              color: tickColor,
              font: { family: 'JetBrains Mono, monospace', size: 11 },
            },
          },
        },
      },
    };
  }, [transactions, accentHex, tickColor, gridColor, currency]);

  const handleExportCSV = () => {
    if (transactions.length === 0) {
      onNotify('info', 'No transactions to export.');
      return;
    }
    exportToCSV(
      `finance-transactions-${selectedMonth || 'all'}.csv`,
      ['Date', 'Type', 'Title', 'Category', 'Amount', 'Payment Method', 'Notes'],
      filteredTransactions.map((tx) => [
        tx.date,
        tx.type,
        tx.title,
        tx.category,
        tx.amount,
        tx.paymentMethod,
        tx.notes,
      ])
    );
    onNotify('success', 'Exported transactions to CSV.');
  };

  return (
    <div className="space-y-6 animate-view-in">
      {/* KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="surface-card p-5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Income ({formatMonthLabel(selectedMonth)})</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
            {formatCurrency(monthIncome, currency)}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            {monthTransactions.filter((t) => t.type === 'income').length} inflow entries
          </p>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Expenses ({formatMonthLabel(selectedMonth)})</span>
            <ArrowUpRight className="w-4 h-4 text-rose-400" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
            {formatCurrency(monthExpense, currency)}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            {monthTransactions.filter((t) => t.type === 'expense').length} outflow entries
          </p>
        </div>

        <div className="surface-card p-5">
          <div className="text-xs text-[var(--text-muted)]">Monthly Net Balance</div>
          <div
            className={`mt-2 font-mono-num text-2xl font-semibold ${
              monthBalance < 0 ? 'text-rose-400' : 'text-[var(--text-primary)]'
            }`}
          >
            {formatCurrency(monthBalance, currency)}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)] font-mono-num">
            {monthIncome > 0 ? `Savings rate ${savingsRate}%` : 'Log income to track rate'}
          </p>
        </div>

        <div className="surface-card p-5">
          <div className="text-xs text-[var(--text-muted)]">All-Time Remaining Balance</div>
          <div
            className={`mt-2 font-mono-num text-2xl font-semibold ${
              overallBalance < 0 ? 'text-rose-400' : 'text-[var(--accent-secondary)]'
            }`}
          >
            {formatCurrency(overallBalance, currency)}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            Across {transactions.length} recorded transactions
          </p>
        </div>
      </section>

      {transactions.length === 0 ? (
        <div className="surface-card px-6 py-12 flex flex-col items-center justify-center text-center">
          <div className="w-11 h-11 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-secondary)] flex items-center justify-center mb-4">
            <Wallet className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            No transactions recorded yet
          </h3>
          <p className="text-sm text-[var(--text-secondary)] max-w-sm mt-1.5 leading-relaxed">
            Your balance starts at {formatCurrency(0, currency)}. Add your first income or expense entry to begin tracking.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-5">
            <button
              type="button"
              onClick={() => openNewModal('income')}
              className="btn-ghost inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap"
            >
              <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
              Add Income
            </button>
            <button
              type="button"
              onClick={() => openNewModal('expense')}
              className="btn-accent inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap"
            >
              <ArrowUpRight className="w-4 h-4" />
              Add Expense
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Charts Row */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="surface-card p-5 lg:col-span-7 flex flex-col">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  6-Month Financial Summary
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Monthly income compared with total expenses
                </p>
              </div>
              <div className="flex-1 min-h-[240px]">
                <ChartCanvas
                  config={monthlyBarConfig}
                  className="h-60 w-full"
                  ariaLabel="Six-month income and expense bar chart"
                />
              </div>
            </div>

            <div className="surface-card p-5 lg:col-span-5 flex flex-col">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Expenses by Category
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {formatMonthLabel(selectedMonth)}
                </p>
              </div>
              {categoryBreakdown.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-sm text-[var(--text-muted)] py-10">
                  No expenses logged for {formatMonthLabel(selectedMonth)}.
                </div>
              ) : (
                <div className="flex-1 min-h-[240px]">
                  <ChartCanvas
                    config={doughnutConfig}
                    className="h-60 w-full"
                    ariaLabel="Expense category distribution chart"
                  />
                </div>
              )}
            </div>
          </section>

          {/* Transaction History Table */}
          <section className="surface-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)]">
                  {(['all', 'income', 'expense'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTypeFilter(t)}
                      className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                        typeFilter === t
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-secondary)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => {
                    setSelectedMonth(e.target.value);
                    setFromDate('');
                    setToDate('');
                  }}
                  aria-label="Filter by month"
                  className="field-input w-auto py-1.5 text-xs font-mono-num"
                />

                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  aria-label="From date"
                  title="Filter from date"
                  className="field-input w-auto py-1.5 text-xs font-mono-num"
                />

                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  aria-label="To date"
                  title="Filter to date"
                  className="field-input w-auto py-1.5 text-xs font-mono-num"
                />

                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label="Filter by category"
                  className="field-input w-auto py-1.5 text-xs"
                >
                  {availableCategories.map((c) => (
                    <option key={c} value={c}>
                      {c === 'All' ? 'All categories' : c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:flex-initial">
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search ledger..."
                    className="field-input pl-8 py-1.5 text-xs w-full sm:w-44"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleExportCSV}
                  className="btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => openNewModal('income')}
                  className="btn-ghost inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Income
                </button>
                <button
                  type="button"
                  onClick={() => openNewModal('expense')}
                  className="btn-accent inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Expense
                </button>
              </div>
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="p-10 text-center text-sm text-[var(--text-muted)]">
                No transactions match the selected filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                      <th className="text-left font-medium px-5 py-3">Description</th>
                      <th className="text-left font-medium px-4 py-3">Category</th>
                      <th className="text-left font-medium px-4 py-3">Date</th>
                      <th className="text-left font-medium px-4 py-3">Method</th>
                      <th className="text-right font-medium px-4 py-3">Amount</th>
                      <th className="text-right font-medium px-5 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {filteredTransactions.map((tx) => (
                      <tr
                        key={tx.id}
                        className="hover:bg-[var(--bg-surface-hover)]/60 transition-colors"
                      >
                        <td className="px-5 py-3">
                          <div className="font-medium text-[var(--text-primary)]">
                            {tx.title}
                          </div>
                          {tx.notes && (
                            <div className="text-xs text-[var(--text-muted)] truncate max-w-xs mt-0.5">
                              {tx.notes}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--text-secondary)] whitespace-nowrap">
                          {tx.category}
                        </td>
                        <td className="px-4 py-3 text-xs font-mono-num text-[var(--text-muted)] whitespace-nowrap">
                          {formatShortDate(tx.date)}
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--text-muted)] whitespace-nowrap">
                          {tx.paymentMethod}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono-num font-medium whitespace-nowrap ${
                            tx.type === 'income' ? 'text-emerald-400' : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '-'}
                          {formatCurrency(tx.amount, currency)}
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(tx)}
                              aria-label={`Edit ${tx.title}`}
                              className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(tx)}
                              aria-label={`Delete ${tx.title}`}
                              className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-rose-400 hover:bg-[var(--bg-surface-hover)]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Transaction' : 'Log Transaction'}
        subtitle="Record an income or expense entry to keep your monthly balance accurate."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)]">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleTypeChange(t)}
                className={`py-2 text-xs font-medium rounded-md capitalize transition-colors ${
                  txType === t
                    ? t === 'income'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-[var(--accent-soft)] text-[var(--accent-secondary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Description
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={txType === 'income' ? 'e.g., Freelance project payout' : 'e.g., Groceries & snacks'}
              className="field-input"
              maxLength={90}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Amount ({currency})
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="field-input font-mono-num"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="field-input font-mono-num"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="field-input"
              >
                {(txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="field-input"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Notes (optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Optional receipt details or memo"
              className="field-input resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-ghost px-4 py-2 text-sm font-medium rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-accent px-4 py-2 text-sm font-medium rounded-lg"
            >
              {editing ? 'Save Changes' : 'Save Entry'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteTransaction(deleteTarget.id);
            onNotify('info', `Deleted "${deleteTarget.title}".`);
          }
        }}
        title="Delete transaction?"
        description={`This will permanently remove "${deleteTarget?.title ?? ''}" (${formatCurrency(deleteTarget?.amount ?? 0, currency)}) from your ledger.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
