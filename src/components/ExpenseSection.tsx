import React, { useState } from 'react';
import { Expense, Property } from '../types';
import { 
  Receipt, 
  Plus, 
  X, 
  Calendar, 
  DollarSign, 
  ChevronRight, 
  PiggyBank,
  ArrowDownCircle,
  Building,
  Zap,
  Download
} from 'lucide-react';

interface ExpenseSectionProps {
  expenses: Expense[];
  properties: Property[];
  onAddExpense: (expense: Expense) => void;
}

export default function ExpenseSection({
  expenses,
  properties,
  onAddExpense
}: ExpenseSectionProps) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [propertyIdFilter, setPropertyIdFilter] = useState<string>('all');

  // New Expense form states
  const [propertyId, setPropertyId] = useState('');
  const [category, setCategory] = useState<'repairs' | 'insurance' | 'taxes' | 'utilities' | 'management' | 'marketing' | 'other'>('repairs');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringDay, setRecurringDay] = useState<number>(5);

  // Quick Log modal and form states
  const [isQuickLogOpen, setIsQuickLogOpen] = useState(false);
  const [quickPropertyId, setQuickPropertyId] = useState('');
  const [quickCategory, setQuickCategory] = useState<'repairs' | 'insurance' | 'taxes' | 'utilities' | 'management' | 'marketing' | 'other'>('repairs');
  const [quickAmount, setQuickAmount] = useState('');
  const [quickDescription, setQuickDescription] = useState('');

  const openQuickLog = () => {
    if (properties.length > 0) {
      setQuickPropertyId(properties[0].id);
    } else {
      setQuickPropertyId('');
    }
    setQuickCategory('repairs');
    setQuickAmount('');
    setQuickDescription('');
    setIsQuickLogOpen(true);
  };

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPropertyId || !quickAmount || !quickDescription) {
      alert('Please fill out all the mandatory fields.');
      return;
    }

    const quickExpense: Expense = {
      id: `exp-quick-${Date.now()}`,
      propertyId: quickPropertyId,
      category: quickCategory,
      amount: parseFloat(quickAmount),
      date: new Date().toISOString().split('T')[0], // Defaults to today's date
      description: `⚡ ${quickDescription}`,
      isRecurring: false
    };

    onAddExpense(quickExpense);
    setIsQuickLogOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!propertyId || !amount || !description) {
      alert('Please fill out all mandatory fields.');
      return;
    }

    const newExpense: Expense = {
      id: `exp-${Date.now()}`,
      propertyId,
      category,
      amount: parseFloat(amount),
      date,
      description,
      isRecurring,
      recurringDay: isRecurring ? recurringDay : undefined
    };

    onAddExpense(newExpense);
    
    // Reset form
    setPropertyId('');
    setCategory('repairs');
    setAmount('');
    setDescription('');
    setIsRecurring(false);
    setRecurringDay(5);
    setIsFormOpen(false);
  };

  const filteredExpenses = expenses.filter(exp => {
    return propertyIdFilter === 'all' || exp.propertyId === propertyIdFilter;
  });

  const handleExportCSV = () => {
    try {
      const csvRows: string[][] = [];

      // Escape helper
      const escapeCSV = (val: any) => {
        if (val === undefined || val === null) return '';
        const str = String(val);
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      // Header info
      csvRows.push(['HOMESTEAD OPERATING EXPENSES LEDGER']);
      csvRows.push([`Export Timestamp:`, new Date().toLocaleString()]);
      csvRows.push([`Filter selection:`, propertyIdFilter === 'all' ? 'All Managed Properties' : properties.find(p => p.id === propertyIdFilter)?.name || 'Selected Property']);
      csvRows.push([]); // blank line

      // Table headers
      csvRows.push([
        'Expense ID',
        'Date Paid',
        'Target Property',
        'Expense Category',
        'Description Detail',
        'Type',
        'Debit Outflow Amount (Ksh)'
      ]);

      if (filteredExpenses.length === 0) {
        csvRows.push(['No logged operating expenses found matching the current criteria.']);
      } else {
        filteredExpenses.forEach(exp => {
          const prop = properties.find(p => p.id === exp.propertyId);
          const typeLabel = exp.isRecurring 
            ? 'Monthly Recurring' 
            : exp.parentRecurringId 
              ? 'Auto-Generated Repeat' 
              : 'Single Entry Outflow';

          csvRows.push([
            exp.id,
            exp.date,
            prop ? prop.name : 'Unknown Property',
            exp.category.toUpperCase(),
            exp.description,
            typeLabel,
            String(exp.amount)
          ]);
        });
      }

      csvRows.push([]); // blank line
      const totalAmountSum = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
      csvRows.push(['', '', '', '', 'Total Selected Sum', 'KSH', String(totalAmountSum)]);

      // Compile content
      const csvString = csvRows.map(row => row.map(escapeCSV).join(',')).join('\n');

      // Create download link
      const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const filenameStr = propertyIdFilter === 'all' ? 'All_Properties' : (properties.find(p => p.id === propertyIdFilter)?.name || 'Property').replace(/\s+/g, '_');
      const fileName = `Homestead_Expenses_${filenameStr}_${new Date().toISOString().split('T')[0]}.csv`;
      
      link.setAttribute('href', url);
      link.setAttribute('download', fileName);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error('Error generating Expenses CSV export:', error);
      alert('Could not export expenses CSV: ' + (error instanceof Error ? error.message : String(error)));
    }
  };

  return (
    <div className="space-y-6" id="expense-tracking-desk">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-serif font-bold tracking-tight text-[#3E3E32]">Operating Expenses</h2>
          <p className="text-sm text-[#7A7A6E]">Record, categorize, and allocate day-to-day outgoings against specific buildings.</p>
        </div>
        <button
          onClick={() => setIsFormOpen(true)}
          className="flex items-center gap-1.5 px-4.5 py-2.5 bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white rounded-xl text-sm font-bold shadow-sm transition-all self-start sm:self-auto cursor-pointer"
          id="btn-add-expense"
        >
          <Plus className="h-4 w-4" /> Log Property Expense
        </button>
      </div>

      {/* Stats summary banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4" id="expense-summands">
        <div className="bg-white p-5 rounded-3xl border border-[#E6E2D3] shadow-sm flex items-center gap-4">
          <div className="p-3 bg-rose-50 text-rose-700 rounded-xl">
            <ArrowDownCircle className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-[#7A7A6E] uppercase tracking-wider">Total Ledger Expense</p>
            <h3 className="text-2xl font-serif font-bold text-[#3E3E32]">
              Ksh {expenses.reduce((sum, e) => sum + e.amount, 0).toLocaleString()}
            </h3>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-[#E6E2D3] shadow-sm flex items-center gap-4">
          <div className="p-3 bg-[#E6E2D3]/40 text-[#5A5A40] rounded-xl">
            <Receipt className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-[#7A7A6E] uppercase tracking-wider">Average Bill Size</p>
            <h3 className="text-2xl font-serif font-bold text-[#3E3E32]">
              Ksh {expenses.length > 0 ? Math.round(expenses.reduce((sum, e) => sum + e.amount, 0) / expenses.length).toLocaleString() : 0}
            </h3>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-[#E6E2D3] shadow-sm flex items-center gap-4">
          <div className="p-3 bg-[#5A5A40]/10 text-[#5A5A40] rounded-xl">
            <Building className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-[#7A7A6E] uppercase tracking-wider">Properties Impacted</p>
            <h3 className="text-2xl font-serif font-bold text-[#3E3E32]">
              {new Set(expenses.map(e => e.propertyId)).size} units
            </h3>
          </div>
        </div>
      </div>

      {/* Filtering Toolbar */}
      <div className="bg-white p-5 rounded-3xl border border-[#E6E2D3] shadow-sm flex flex-col md:flex-row items-center justify-between gap-4" id="expense-toolbar">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-[#7A7A6E] uppercase tracking-wider">Filter Portfolio:</span>
          <select
            className="text-xs font-bold text-[#3E3E32] py-2.5 pl-3 pr-8 bg-[#F5F5F0] border border-[#E6E2D3] hover:border-[#7A7A6E] rounded-xl outline-hidden cursor-pointer capitalize"
            value={propertyIdFilter}
            onChange={(e) => setPropertyIdFilter(e.target.value)}
          >
            <option value="all">All Properties</option>
            {properties.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>

        <button
          onClick={handleExportCSV}
          className="flex items-center gap-1.5 px-4 py-2.5 bg-[#F5F5F0]/80 hover:bg-[#E6E2D3]/60 text-[#3E3E32] border border-[#E6E2D3] hover:border-[#7A7A6E]/50 rounded-xl text-xxs font-extrabold uppercase tracking-widest transition-all cursor-pointer"
          title="Export current selection as CSV format"
          id="btn-export-expenses-csv"
        >
          <Download className="h-3.5 w-3.5" /> Export as CSV
        </button>
      </div>

      {/* Ledger list */}
      <div className="bg-white rounded-3xl border border-[#E6E2D3] overflow-hidden shadow-sm animate-in fade-in" id="expense-list-log">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-[#2D2D2A] border-collapse">
            <thead>
              <tr className="bg-[#FBFBF9]/40 text-[#7A7A6E] font-bold text-xxs uppercase tracking-wider border-b border-[#E6E2D3]">
                <th className="py-4 px-6">ID Code</th>
                <th className="py-4 px-6">Date Paid</th>
                <th className="py-4 px-6">Target Property</th>
                <th className="py-4 px-6">Expense Category</th>
                <th className="py-4 px-6">Description Line</th>
                <th className="py-4 px-6 text-right">Debit Outflow</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5F5F0] text-xs">
              {filteredExpenses.map((exp) => {
                const prop = properties.find(p => p.id === exp.propertyId);

                const categoryColors: Record<string, string> = {
                  repairs: 'bg-rose-50 text-rose-700 border-rose-100',
                  insurance: 'bg-[#7A7A6E]/10 text-[#7A7A6E] border-[#7A7A6E]/20',
                  taxes: 'bg-[#3E3E32]/10 text-[#3E3E32] border-[#3E3E32]/20',
                  utilities: 'bg-[#8F9477]/10 text-[#8F9477] border-[#8F9477]/20',
                  management: 'bg-[#2D2D2A]/10 text-[#2D2D2A] border-[#2D2D2A]/20',
                  marketing: 'bg-[#C2BEAD]/25 text-[#2D2D2A] border-[#C2BEAD]/40',
                  other: 'bg-[#E6E2D3]/30 text-[#5A5A40] border-[#E6E2D3]/50'
                };

                return (
                  <tr key={exp.id} className="hover:bg-[#F5F5F0]/30 transition-colors">
                    <td className="py-4 px-6 font-mono text-[#7A7A6E] text-xxs">#{exp.id}</td>
                    <td className="py-4 px-6 font-semibold flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#5A5A40]" /> {exp.date}
                    </td>
                    <td className="py-4 px-6 font-semibold text-[#2D2D2A]">
                      {prop ? prop.name : 'Unknown Property'}
                    </td>
                    <td className="py-4 px-6">
                      <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold capitalize border ${categoryColors[exp.category] || 'bg-[#E6E2D3]/30 text-slate-700 border-[#E6E2D3]/50'}`}>
                        {exp.category}
                      </span>
                    </td>
                    <td className="py-4 px-6 max-w-xs">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[#7A7A6E] italic truncate">{exp.description}</span>
                        {exp.isRecurring && (
                          <span className="text-[9px] text-[#5A5A40] font-extrabold flex items-center gap-1 uppercase tracking-wider mt-0.5">
                            🔁 Monthly Recurring (Day {exp.recurringDay})
                          </span>
                        )}
                        {exp.parentRecurringId && (
                          <span className="text-[9px] text-[#2c5282] font-semibold flex items-center gap-1 uppercase tracking-wider mt-0.5 bg-blue-50/70 border border-blue-100 px-1 px-1.5 py-0.5 rounded max-w-fit">
                            🔄 Auto-Generated Repeat
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-6 text-right font-bold text-rose-700 font-mono text-sm">
                      -Ksh {exp.amount.toLocaleString()}
                    </td>
                  </tr>
                );
              })}

              {filteredExpenses.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-[#7A7A6E]">
                    <Receipt className="h-8 w-8 mx-auto text-[#7A7A6E] mb-2" />
                    <p className="font-serif font-bold text-sm text-[#3E3E32]">No expenses logged for selection.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Form Dialog panel overlay */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white max-w-md w-full rounded-3xl border border-[#E6E2D3] shadow-2xl overflow-hidden text-[#2D2D2A] animate-in fade-in" id="expense-modal">
            <div className="p-5 border-b border-[#E6E2D3] flex items-center justify-between bg-[#FBFBF9]">
              <div>
                <h3 className="text-base font-serif font-bold text-[#3E3E32]">Record Operational Expense</h3>
                <p className="text-xs text-[#7A7A6E]">Authorize repair, utility, tax, or premium bills.</p>
              </div>
              <button 
                onClick={() => setIsFormOpen(false)}
                className="p-1 rounded-full text-[#7A7A6E] hover:bg-[#F5F5F0] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs font-semibold text-[#2D2D2A]">
              <div className="space-y-1">
                <label className="block text-[#7A7A6E] font-bold uppercase tracking-wider text-[10px]">Target Portfolio Unit *</label>
                <select
                  required
                  className="w-full text-xs font-semibold p-3 bg-[#F5F5F0] border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden"
                  value={propertyId}
                  onChange={(e) => setPropertyId(e.target.value)}
                >
                  <option value="">Allocate property...</option>
                  {properties.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[#7A7A6E] font-bold uppercase tracking-wider text-[10px]">Expense Category</label>
                  <select
                    className="w-full text-xs font-semibold p-3 bg-[#F5F5F0] border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden capitalize"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as any)}
                  >
                    <option value="repairs">Repairs & Upkeep</option>
                    <option value="insurance">Insurance Premiums</option>
                    <option value="taxes">Property Taxes</option>
                    <option value="utilities">Public Utilities</option>
                    <option value="management">Management Fees</option>
                    <option value="marketing">Marketing & Leasing</option>
                    <option value="other">Other/Administrative</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[#7A7A6E] font-bold uppercase tracking-wider text-[10px]">Invoice Amount (Ksh) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    className="w-full text-xs font-semibold p-3 bg-[#F5F5F0] border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden font-mono"
                    placeholder="e.g. 150.50"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[#7A7A6E] font-bold uppercase tracking-wider text-[10px]">Date Paid</label>
                <input
                  type="date"
                  required
                  className="w-full text-xs font-semibold p-3 bg-[#F5F5F0] border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden font-mono"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>

              {/* Recurring configuration */}
              <div className="p-3 bg-[#FBFBF9]/90 rounded-2xl border border-[#E6E2D3] space-y-2.5" id="recurring-setup-box">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="is-recurring-expense"
                    checked={isRecurring}
                    onChange={(e) => setIsRecurring(e.target.checked)}
                    className="h-4 w-4 text-[#5A5A40] border-[#E6E2D3] rounded-md focus:ring-[#5A5A40] cursor-pointer"
                  />
                  <label htmlFor="is-recurring-expense" className="text-xs font-bold text-[#3E3E32] cursor-pointer select-none">Is Recurring Cost</label>
                </div>
                
                {isRecurring && (
                  <div className="space-y-1.5 pl-6 animate-in fade-in slide-in-from-top-1">
                    <label className="block text-[#7A7A6E] font-bold uppercase tracking-wider text-[9px]">Repeat on day of month</label>
                    <div className="flex items-center gap-2">
                      <select
                        id="recurring-day-select"
                        value={recurringDay}
                        onChange={(e) => setRecurringDay(parseInt(e.target.value, 10))}
                        className="text-xs font-bold text-[#3E3E32] py-1.5 px-2 bg-[#F5F5F0] border border-[#E6E2D3] rounded-xl outline-hidden cursor-pointer"
                      >
                        {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => {
                          let suffix = 'th';
                          if (day === 1) suffix = 'st';
                          else if (day === 2) suffix = 'nd';
                          else if (day === 3) suffix = 'rd';
                          else if (day === 21) suffix = 'st';
                          else if (day === 22) suffix = 'nd';
                          else if (day === 23) suffix = 'rd';
                          else if (day === 31) suffix = 'st';
                          return (
                            <option key={day} value={day}>
                              {day}{suffix} of every month
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-[#7A7A6E] font-bold uppercase tracking-wider text-[10px]">Debit Particulars / Description *</label>
                <input
                  type="text"
                  required
                  className="w-full text-xs font-semibold p-3 bg-[#F5F5F0] border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden"
                  placeholder="e.g. Cleared commercial boiler inspection certificate"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="pt-4 border-t border-[#E6E2D3] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4.5 py-2.5 border border-[#E6E2D3] hover:bg-[#F5F5F0] rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4.5 py-2.5 bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Confirm Expense Outflow
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Floating Action Button (FAB) for rapid on-site site-visit expense logging */}
      <div className="fixed bottom-6 right-6 z-40 print:hidden" id="floating-quick-log-badge">
        <button
          onClick={openQuickLog}
          className="flex items-center gap-2 px-5 py-4 bg-amber-500 hover:bg-amber-600 active:scale-95 text-white rounded-full font-serif font-extrabold text-sm shadow-xl hover:shadow-2xl transition-all cursor-pointer border border-amber-650/40 group animate-bounce"
          id="btn-quick-log-fab"
          title="Rapid site visit expense logging (on-the-fly)"
        >
          <div className="bg-white/20 p-1.5 rounded-full">
            <Zap className="h-4.5 w-4.5 text-white fill-white animate-pulse" />
          </div>
          <span className="font-sans font-extrabold text-xs uppercase tracking-widest">
            Quick Log
          </span>
        </button>
      </div>

      {/* Simplified 'Quick Log' Modal */}
      {isQuickLogOpen && (
        <div className="fixed inset-0 bg-[#2D2D2A]/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white max-w-sm w-full rounded-3xl border border-[#E6E2D3] shadow-2xl overflow-hidden text-[#2D2D2A] animate-in slide-in-from-bottom-5" id="quick-log-modal">
            <div className="p-5 border-b border-[#E6E2D3] flex items-center justify-between bg-amber-50/40">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-amber-100 text-amber-700 rounded-xl">
                  <Zap className="h-4 w-4 fill-amber-605" />
                </div>
                <div>
                  <h3 className="text-sm font-serif font-bold text-[#3E3E32]">⚡ On-Site Quick Log</h3>
                  <p className="text-[10px] text-[#7A7A6E]">Instant single-entry registry.</p>
                </div>
              </div>
              <button 
                onClick={() => setIsQuickLogOpen(false)}
                className="p-1.5 rounded-full text-[#7A7A6E] hover:bg-[#F5F5F0] cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <form onSubmit={handleQuickSubmit} className="p-5 space-y-4 text-xs font-semibold text-[#2D2D2A]">
              <div className="bg-amber-50/20 border border-amber-100/70 p-3 rounded-2xl text-[10px] text-[#7A7A6E] leading-relaxed">
                🕒 Defaults date of outflow to <strong className="text-[#3E3E32]">{new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</strong>. Ideal for rapid billing entries during location walkthroughs.
              </div>

              {/* Property quick picker label and pills */}
              <div className="space-y-1.5">
                <label className="block text-[#7A7A6E] font-bold uppercase tracking-wider text-[9px]">Select Property Unit *</label>
                <div className="flex flex-wrap gap-1.5 max-h-[100px] overflow-y-auto pb-1" id="quick-prop-pills">
                  {properties.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setQuickPropertyId(p.id)}
                      className={`px-3 py-1.5 rounded-xl text-xxs font-bold uppercase transition-all tracking-wider border cursor-pointer ${
                        quickPropertyId === p.id
                          ? 'bg-[#5A5A40] text-white border-[#5A5A40] shadow-2xs'
                          : 'bg-[#F5F5F0] text-[#7A7A6E] border-[#E6E2D3] hover:text-[#3E3E32]'
                      }`}
                    >
                      🏢 {p.name}
                    </button>
                  ))}
                  {properties.length === 0 && (
                    <p className="text-[10px] text-rose-600">No properties initialized yet!</p>
                  )}
                </div>
              </div>

              {/* Category Quick Select pills */}
              <div className="space-y-1.5">
                <label className="block text-[#7A7A6E] font-bold uppercase tracking-wider text-[9px]">Expense Category</label>
                <div className="grid grid-cols-2 gap-1.5" id="quick-category-pills">
                  {[
                    { val: 'repairs', lbl: '🔧 Repairs', color: 'hover:border-rose-300' },
                    { val: 'utilities', lbl: '💧 Utilities', color: 'hover:border-blue-300' },
                    { val: 'marketing', lbl: '📣 leasing/ads', color: 'hover:border-amber-300' },
                    { val: 'other', lbl: '📦 admin/other', color: 'hover:border-slate-300' }
                  ].map((item) => (
                    <button
                      key={item.val}
                      type="button"
                      onClick={() => setQuickCategory(item.val as any)}
                      className={`px-2.5 py-2 rounded-xl text-xxs font-bold uppercase transition-all tracking-wider border cursor-pointer text-left ${
                        quickCategory === item.val
                          ? 'bg-[#3E3E32] text-white border-[#3E3E32] shadow-2xs'
                          : `bg-[#F5F5F0] text-[#7A7A6E] border-[#E6E2D3] ${item.color}`
                      }`}
                    >
                      {item.lbl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Amount Quick Form */}
              <div className="space-y-1">
                <label className="block text-[#7A7A6E] font-bold uppercase tracking-wider text-[9px]">Entry Amount (Ksh) *</label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xxs text-[#7A7A6E] font-bold">KSH</span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    autoFocus
                    className="w-full text-xs font-bold pl-11 pr-3 py-3 bg-[#F5F5F0] border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden font-mono"
                    placeholder="0.00"
                    value={quickAmount}
                    onChange={(e) => setQuickAmount(e.target.value)}
                  />
                </div>
              </div>

              {/* Description Quick Form */}
              <div className="space-y-1">
                <label className="block text-[#7A7A6E] font-bold uppercase tracking-wider text-[9px]">Brief Description / Note *</label>
                <input
                  type="text"
                  required
                  className="w-full text-xs font-medium p-3 bg-[#F5F5F0] border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden"
                  placeholder="e.g. Swapped corridor bulb, taxi back, etc."
                  value={quickDescription}
                  onChange={(e) => setQuickDescription(e.target.value)}
                />
              </div>

              {/* Control Buttons */}
              <div className="pt-3 border-t border-[#E6E2D3] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsQuickLogOpen(false)}
                  className="px-4 py-2.5 border border-[#E6E2D3] hover:bg-[#F5F5F0] rounded-xl text-xxs font-bold transition-colors cursor-pointer uppercase tracking-wider"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xxs font-bold transition-all cursor-pointer flex items-center gap-1 uppercase tracking-wider shadow-xs"
                >
                  ⚡ Log Outflow
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
