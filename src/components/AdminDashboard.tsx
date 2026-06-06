import React, { useMemo, useState } from 'react';
import { Property, Tenant, Invoice, Expense } from '../types';
import DashboardWidget from './DashboardWidget';
import { 
  Building2, 
  Users, 
  DollarSign, 
  AlertCircle, 
  Clock, 
  ArrowUpRight, 
  ArrowDownRight,
  TrendingUp,
  Receipt,
  FileSpreadsheet
} from 'lucide-react';

interface AdminDashboardProps {
  properties: Property[];
  tenants: Tenant[];
  invoices: Invoice[];
  expenses: Expense[];
}

export default function AdminDashboard({
  properties,
  tenants,
  invoices,
  expenses
}: AdminDashboardProps) {

  // Live Metric Calculations
  const stats = useMemo(() => {
    const totalProps = properties.length;
    const occupiedProps = properties.filter(p => p.status === 'occupied').length;
    const occupancyRate = totalProps > 0 ? Math.round((occupiedProps / totalProps) * 100) : 0;

    // Revenue calculations
    const paidInvoices = invoices.filter(inv => inv.status === 'paid');
    const totalCollected = paidInvoices.reduce((sum, inv) => sum + inv.amount, 0);

    const overdueInvoices = invoices.filter(inv => inv.status === 'overdue');
    const totalOverdue = overdueInvoices.reduce((sum, inv) => sum + inv.amount, 0);

    // Expense calculations
    const totalExpenses = expenses.reduce((sum, exp) => sum + exp.amount, 0);

    // Open maintenance calculation
    return {
      totalProps,
      occupiedProps,
      occupancyRate,
      totalCollected,
      totalOverdue,
      totalExpenses,
      netProfit: totalCollected - totalExpenses
    };
  }, [properties, invoices, expenses]);

  // Breakdown of expenses by category for charts
  const expenseByCategory = useMemo(() => {
    const categories: Record<string, number> = {
      repairs: 0,
      insurance: 0,
      taxes: 0,
      utilities: 0,
      management: 0,
      marketing: 0,
      other: 0
    };
    expenses.forEach(exp => {
      if (categories[exp.category] !== undefined) {
        categories[exp.category] += exp.amount;
      } else {
        categories.other += exp.amount;
      }
    });
    return Object.entries(categories).map(([name, value]) => ({ name, value }));
  }, [expenses]);

  const maxExpenseVal = Math.max(...expenseByCategory.map(c => c.value), 1);

  // Month breakdown of invoices for Revenue vs Expenses SVG Chart
  // Let's group invoices and expenses for "April 2026" and "May 2026"
  const monthlyData = useMemo(() => {
    return [
      {
        month: 'April 2026',
        revenue: invoices.filter(i => i.month === 'April 2026' && i.status === 'paid').reduce((sum, i) => sum + i.amount, 0),
        expenses: expenses.filter(e => e.date.startsWith('2026-04')).reduce((sum, e) => sum + e.amount, 0)
      },
      {
        month: 'May 2026',
        revenue: invoices.filter(i => i.month === 'May 2026' && i.status === 'paid').reduce((sum, i) => sum + i.amount, 0),
        expenses: expenses.filter(e => e.date.startsWith('2026-05')).reduce((sum, e) => sum + e.amount, 0)
      }
    ];
  }, [invoices, expenses]);

  // Financial pie chart months selection YYYY-MM
  const availableMonths = useMemo(() => {
    const monthsSet = new Set<string>();
    
    // Always pre-populate common database months plus the current month:
    monthsSet.add("2026-06");
    monthsSet.add("2026-05");
    monthsSet.add("2026-04");

    expenses.forEach(exp => {
      if (exp.date && exp.date.length >= 7) {
        monthsSet.add(exp.date.substring(0, 7));
      }
    });

    return Array.from(monthsSet).sort((a, b) => b.localeCompare(a));
  }, [expenses]);

  const [selectedMonth, setSelectedMonth] = useState<string>("2026-06");
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);

  const formatMonthLabel = (monthStr: string) => {
    const [year, month] = monthStr.split('-');
    const monthNames = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
    ];
    const monthIdx = parseInt(month, 10) - 1;
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${monthNames[monthIdx]} ${year}`;
    }
    return monthStr;
  };

  const selectedMonthExpenses = useMemo(() => {
    return expenses.filter(exp => exp.date && exp.date.startsWith(selectedMonth));
  }, [expenses, selectedMonth]);

  const expenseDataForSelectedMonth = useMemo(() => {
    const categories: Record<string, number> = {
      repairs: 0,
      insurance: 0,
      taxes: 0,
      utilities: 0,
      management: 0,
      marketing: 0,
      other: 0
    };

    selectedMonthExpenses.forEach(exp => {
      if (categories[exp.category] !== undefined) {
        categories[exp.category] += exp.amount;
      } else {
        categories.other += exp.amount;
      }
    });

    const total = Object.values(categories).reduce((sum, v) => sum + v, 0);

    const colors: Record<string, string> = {
      repairs: '#5A5A40',      // Sage Olive
      insurance: '#7A7A6E',    // Muted Gray
      taxes: '#3E3E32',        // Deep Charcoal
      utilities: '#8F9477',    // Light Sage
      management: '#2D2D2A',   // Off-black
      marketing: '#C2BEAD',    // Dark Sand
      other: '#E6E2D3'         // Light Gray
    };

    const displayNames: Record<string, string> = {
      repairs: 'Maintenance & Repairs',
      insurance: 'Insurance Premiums',
      taxes: 'Property Taxes',
      utilities: 'Utilities',
      management: 'Management',
      marketing: 'Marketing',
      other: 'Other / Admin'
    };

    return Object.entries(categories)
      .map(([category, value]) => {
        const percentage = total > 0 ? (value / total) * 100 : 0;
        return {
          category,
          label: displayNames[category] || category,
          value,
          color: colors[category] || '#CCCCCC',
          percentage
        };
      })
      .filter(item => item.value > 0);
  }, [selectedMonthExpenses]);

  const slices = useMemo(() => {
    let accumulatedPercent = 0;
    
    return expenseDataForSelectedMonth.map((item) => {
      const startPercent = accumulatedPercent;
      const slicePercent = item.percentage / 100;
      accumulatedPercent += slicePercent;
      const endPercent = accumulatedPercent;

      const getCoordinatesForPercent = (percent: number) => {
        const angleRad = (percent * 2 * Math.PI) - (Math.PI / 2);
        const x = 100 + 80 * Math.cos(angleRad);
        const y = 100 + 80 * Math.sin(angleRad);
        return { x, y };
      };

      const start = getCoordinatesForPercent(startPercent);
      const end = getCoordinatesForPercent(endPercent);

      const largeArcFlag = slicePercent > 0.5 ? 1 : 0;

      const pathData = `
        M 100 100
        L ${start.x} ${start.y}
        A 80 80 0 ${largeArcFlag} 1 ${end.x} ${end.y}
        Z
      `;

      return {
        ...item,
        pathData
      };
    });
  }, [expenseDataForSelectedMonth]);

  return (
    <div className="space-y-6" id="admin-dashboard-container">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-serif font-bold tracking-tight text-[#3E3E32]" id="admin-dashboard-title">
          Dashboard Overview
        </h2>
        <p className="text-sm text-[#7A7A6E]">Live property, operational, and financial indicators.</p>
      </div>

      {/* Interactive KPI Health Radar */}
      <DashboardWidget 
        properties={properties} 
        tenants={tenants} 
        invoices={invoices} 
        expenses={expenses} 
      />

      {/* Financial Report Summary Widget */}
      <div className="bg-white p-6 rounded-3xl border border-[#E6E2D3] shadow-sm space-y-6" id="financial-report-summary">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h3 className="text-lg font-serif font-bold text-[#3E3E32]" id="financial-pie-title">
              Financial Report Summary
            </h3>
            <p className="text-xs text-[#7A7A6E]">
              Monthly breakdown of outbound operational expenses by category
            </p>
          </div>
          
          {/* Month selective capsules */}
          <div className="flex flex-wrap gap-1.5 bg-[#F5F5F0] p-1 rounded-xl border border-[#E6E2D3] self-start md:self-auto">
            {availableMonths.map((mStr) => {
              const isActive = selectedMonth === mStr;
              return (
                <button
                  key={mStr}
                  onClick={() => setSelectedMonth(mStr)}
                  className={`px-3 py-1.5 rounded-lg text-xxs font-bold uppercase transition-all tracking-wider cursor-pointer ${
                    isActive
                      ? 'bg-[#5A5A40] text-white shadow-xs'
                      : 'text-[#7A7A6E] hover:text-[#5A5A40] hover:bg-[#E6E2D3]/30'
                  }`}
                >
                  {formatMonthLabel(mStr)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Chart Content Container: Side by side layout */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          
          {/* Animated Pie Chart Column */}
          <div className="md:col-span-5 flex flex-col items-center justify-center p-4 bg-[#FBFBF9]/40 rounded-2xl border border-[#E6E2D3]/40 min-h-[240px]">
            <div className="relative w-44 h-44 flex items-center justify-center">
              {expenseDataForSelectedMonth.length === 0 ? (
                // Empty state circle
                <svg viewBox="0 0 200 200" className="w-full h-full">
                  <circle cx="100" cy="100" r="80" fill="none" stroke="#E6E2D3" strokeWidth="6" strokeDasharray="6 4" />
                  <circle cx="100" cy="100" r="48" fill="none" stroke="#E6E2D3" strokeWidth="1" />
                </svg>
              ) : expenseDataForSelectedMonth.length === 1 ? (
                // Single category case
                <svg viewBox="0 0 200 200" className="w-full h-full select-none cursor-pointer">
                  <circle 
                    cx="100" 
                    cy="100" 
                    r="80" 
                    fill={expenseDataForSelectedMonth[0].color} 
                    className="transition-all duration-300"
                    onMouseEnter={() => setHoveredCategory(expenseDataForSelectedMonth[0].category)}
                    onMouseLeave={() => setHoveredCategory(null)}
                  />
                  <circle cx="100" cy="100" r="48" fill="white" />
                </svg>
              ) : (
                // Standard modular slices
                <svg viewBox="0 0 200 200" className="w-full h-full select-none transform transition-all duration-500">
                  {slices.map((slice) => (
                    <path
                      key={slice.category}
                      d={slice.pathData}
                      fill={slice.color}
                      className={`transition-all duration-300 origin-center cursor-pointer ${
                        hoveredCategory && hoveredCategory !== slice.category ? 'opacity-30 scale-95' : 'opacity-100 scale-100'
                      }`}
                      style={{ 
                        transform: hoveredCategory === slice.category ? 'scale(1.05)' : 'scale(1.0)',
                        transformOrigin: '100px 100px' 
                      }}
                      onMouseEnter={() => setHoveredCategory(slice.category)}
                      onMouseLeave={() => setHoveredCategory(null)}
                    >
                      <title>{slice.label}: Ksh {slice.value.toLocaleString()} ({Math.round(slice.percentage)}%)</title>
                    </path>
                  ))}
                  <circle cx="100" cy="100" r="48" fill="white" className="shadow-xs" />
                </svg>
              )}

              {/* Display total inside cutout */}
              <div className="absolute flex flex-col items-center justify-center text-center pointer-events-none p-2 w-28">
                <span className="text-[9px] font-bold uppercase tracking-widest text-[#7A7A6E]">Total Outflow</span>
                <span className="text-xs font-serif font-bold text-[#3E3E32] break-all leading-tight">
                  Ksh {selectedMonthExpenses.reduce((sum, e) => sum + e.amount, 0).toLocaleString()}
                </span>
                <span className="text-[8px] font-mono font-bold text-[#5A5A40] mt-0.5 uppercase">
                  {selectedMonthExpenses.length} Records
                </span>
              </div>
            </div>
            
            {expenseDataForSelectedMonth.length > 0 && (
              <p className="text-[10px] text-[#7A7A6E] mt-3 italic text-center font-semibold">
                Hover over a segment or category row to focus details
              </p>
            )}
          </div>

          {/* Details & Interactive Legend Column */}
          <div className="md:col-span-7 space-y-3">
            {expenseDataForSelectedMonth.length === 0 ? (
              <div className="text-center py-12 px-6 rounded-2xl bg-[#F5F5F0]/30 border border-[#E6E2D3] space-y-2">
                <p className="font-serif font-bold text-sm text-[#3E3E32]">No outbound expenses found</p>
                <p className="text-xs text-[#7A7A6E] max-w-sm mx-auto">
                  No expense records are registered for <span className="font-bold underline">{formatMonthLabel(selectedMonth)}</span>. Add a maintenance job expense or utility charge for this month to see it populate.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" id="pie-interactive-legend">
                {expenseDataForSelectedMonth.map((item) => {
                  const isHovered = hoveredCategory === item.category;
                  return (
                    <div 
                      key={item.category}
                      className={`p-3 rounded-2xl border transition-all duration-200 flex flex-col justify-between select-none ${
                        isHovered 
                          ? 'border-[#5A5A40] bg-[#5A5A40]/5 translate-x-1 shadow-xs' 
                          : 'border-[#E6E2D3]/60 bg-[#FBFBF9]/40 hover:bg-[#F5F5F0]/40'
                      }`}
                      onMouseEnter={() => setHoveredCategory(item.category)}
                      onMouseLeave={() => setHoveredCategory(null)}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span 
                          className="w-2.5 h-2.5 rounded-full shrink-0" 
                          style={{ backgroundColor: item.color }} 
                        />
                        <span className="text-xs font-bold text-[#2D2D2A] truncate">
                          {item.label}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between mt-1">
                        <span className="text-xs font-serif font-bold text-[#3E3E32]">
                          Ksh {item.value.toLocaleString()}
                        </span>
                        <span className="text-[10px] font-mono text-[#7A7A6E] font-bold">
                          {Math.round(item.percentage)}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="charts-grid">
        {/* Revenue vs Expenses Chart Card */}
        <div className="bg-white p-6 rounded-3xl border border-[#E6E2D3] shadow-sm" id="chart-revenue-expenses">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h4 className="font-serif font-bold text-[#3E3E32]">Revenue vs. Expenses</h4>
              <p className="text-xs text-[#7A7A6E]">Historical performance by active tracking periods</p>
            </div>
            <span className="text-xs font-semibold text-[#7A7A6E] bg-[#F5F5F0] border border-[#E6E2D3] px-3 py-1 rounded-full flex items-center gap-1">
              <TrendingUp className="h-3 w-3" /> Historical comparison
            </span>
          </div>

          {/* Elegant SVG Chart */}
          <div className="h-64 flex flex-col justify-between" id="svg-chart-container">
            <div className="flex-1 flex items-end justify-center gap-4 sm:gap-6 md:gap-12 border-b border-[#F5F5F0] pb-2 pt-4">
              {monthlyData.map((data, index) => {
                const maxVal = Math.max(...monthlyData.map(d => Math.max(d.revenue, d.expenses)), 1000);
                const revHeight = (data.revenue / maxVal) * 140; // max height 140px
                const expHeight = (data.expenses / maxVal) * 140;

                return (
                  <div key={index} className="flex flex-col items-center gap-1">
                    <div className="flex gap-1.5 sm:gap-3 md:gap-4 items-end h-36">
                      {/* Revenue Bar */}
                      <div className="group relative flex flex-col items-center">
                        <div className="absolute -top-7 scale-0 group-hover:scale-100 transition-all bg-[#3E3E32] text-white text-[10px] px-1.5 py-0.5 rounded shadow whitespace-nowrap z-10 font-mono">
                          Rev: Ksh {data.revenue.toLocaleString()}
                        </div>
                        <div 
                          className="w-6 sm:w-8 md:w-10 bg-[#5A5A40] hover:bg-[#5A5A40]/85 rounded-t-lg transition-all duration-300 shadow-sm"
                          style={{ height: `${Math.max(revHeight, 4)}px` }}
                        />
                      </div>

                      {/* Expenses Bar */}
                      <div className="group relative flex flex-col items-center">
                        <div className="absolute -top-7 scale-0 group-hover:scale-100 transition-all bg-[#3E3E32] text-white text-[10px] px-1.5 py-0.5 rounded shadow whitespace-nowrap z-10 font-mono">
                          Exp: Ksh {data.expenses.toLocaleString()}
                        </div>
                        <div 
                          className="w-6 sm:w-8 md:w-10 bg-[#E6E2D3] hover:bg-[#E6E2D3]/85 rounded-t-lg transition-all duration-300 shadow-sm"
                          style={{ height: `${Math.max(expHeight, 4)}px` }}
                        />
                      </div>
                    </div>
                    <span className="text-xxs sm:text-xs font-semibold text-[#2D2D2A]">{data.month}</span>
                  </div>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex items-center justify-center gap-6 mt-4 text-xs font-semibold text-[#7A7A6E]">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#5A5A40] inline-block" />
                <span>Rents Collected (Revenue)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#E6E2D3] inline-block" />
                <span>Operational Expenses</span>
              </div>
            </div>
          </div>
        </div>

        {/* Expenses Allocation Card */}
        <div className="bg-white p-6 rounded-3xl border border-[#E6E2D3] shadow-sm" id="chart-expense-allocation">
          <div>
            <h4 className="font-serif font-bold text-[#3E3E32]">Expense Allocation</h4>
            <p className="text-xs text-[#7A7A6E]">Breakdown of outbound financial records by category</p>
          </div>

          <div className="mt-6 space-y-4" id="expense-progress-list">
            {expenseByCategory.map((item, idx) => {
              const percentage = stats.totalExpenses > 0 ? (item.value / stats.totalExpenses) * 100 : 0;
              const barWidth = stats.totalExpenses > 0 ? (item.value / maxExpenseVal) * 100 : 0;

              // Color mappings
              const colors: Record<string, string> = {
                repairs: 'bg-[#5A5A40]',
                insurance: 'bg-[#7A7A6E]',
                taxes: 'bg-[#3E3E32]',
                utilities: 'bg-[#8F9477]',
                management: 'bg-[#2D2D2A]',
                marketing: 'bg-[#C2BEAD]',
                other: 'bg-[#E6E2D3]'
              };

              const displayNames: Record<string, string> = {
                repairs: 'Repairs & Maintenance',
                insurance: 'Insurance Premiums',
                taxes: 'Property Taxes',
                utilities: 'Public Utilities',
                management: 'Management Fees',
                marketing: 'Marketing Costs',
                other: 'Other/Administrative'
              };

              return (
                <div key={idx} className="space-y-1 text-sm">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-[#2D2D2A] capitalize">
                      {displayNames[item.name] || item.name}
                    </span>
                    <div className="space-x-1.5 text-right font-mono text-[#7A7A6E]">
                      <span>Ksh {item.value.toLocaleString()}</span>
                      <span>({Math.round(percentage)}%)</span>
                    </div>
                  </div>
                  <div className="w-full bg-[#F5F5F0] rounded-full h-2">
                    <div 
                      className={`h-2 rounded-full ${colors[item.name] || 'bg-slate-400'} transition-all duration-500`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}

            {expenses.length === 0 && (
              <div className="text-center py-10 text-[#7A7A6E]" id="no-expenses">
                No expense entries logged. Added property expenses will compile beautifully here.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Ledger Report / Audit list */}
      <div className="bg-white rounded-3xl border border-[#E6E2D3] shadow-sm overflow-hidden" id="financial-ledger">
        <div className="p-6 border-b border-[#E6E2D3] flex items-center justify-between bg-[#FBFBF9]">
          <div>
            <h4 className="font-serif font-bold text-[#3E3E32]">YTD Complete Financial Audit Log</h4>
            <p className="text-xs text-[#7A7A6E]">Chronological registry of rent deposits and expenses.</p>
          </div>
          <button 
            onClick={() => window.print()} 
            className="flex items-center gap-1.5 px-4.5 py-2.5 bg-white border border-[#E6E2D3] hover:bg-[#F5F5F0] rounded-xl text-xs font-bold text-[#5A5A40] shadow-sm transition-all cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#5A5A40]" /> Export Ledger
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-[#2D2D2A] border-collapse">
            <thead>
              <tr className="bg-[#FBFBF9]/40 text-[#7A7A6E] font-bold text-xxs uppercase tracking-wider border-b border-[#E6E2D3]">
                <th className="py-4 px-6">ID</th>
                <th className="py-4 px-6">Date</th>
                <th className="py-4 px-6">Type</th>
                <th className="py-4 px-6">Category / Month</th>
                <th className="py-4 px-6 text-left">Description / Particulars</th>
                <th className="py-4 px-6 text-right">Inflow (Ksh)</th>
                <th className="py-4 px-6 text-right">Outflow (Ksh)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5F5F0] text-xs">
              {/* Combine paid invoices (inflows) and expenses (outflows) */}
              {(() => {
                const inflows = invoices
                  .filter(i => i.status === 'paid')
                  .map(i => ({
                    id: i.id,
                    date: i.paidAt || i.dueDate,
                    type: 'Rent Receipt' as const,
                    category: i.month,
                    details: 'Rent payment from tenant ID: ' + i.tenantId,
                    inflow: i.amount,
                    outflow: 0
                  }));

                const outflows = expenses.map(e => ({
                  id: e.id,
                  date: e.date,
                  type: 'Expense Payment' as const,
                  category: e.category,
                  details: e.description,
                  inflow: 0,
                  outflow: e.amount
                }));

                const ledger = [...inflows, ...outflows].sort((a, b) => b.date.localeCompare(a.date));

                if (ledger.length === 0) {
                  return (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-[#7A7A6E]">
                        No financial events registered in context.
                      </td>
                    </tr>
                  );
                }

                return ledger.map((row, idx) => (
                  <tr key={`${row.id}-${idx}`} className="hover:bg-[#F5F5F0]/30 transition-colors">
                    <td className="py-4 px-6 font-mono text-[#7A7A6E] text-xxs">#{row.id}</td>
                    <td className="py-4 px-6 font-semibold">{row.date}</td>
                    <td className="py-4 px-6">
                      <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                        row.type === 'Rent Receipt' ? 'bg-[#5A5A40]/10 text-[#5A5A40]' : 'bg-rose-100 text-rose-800'
                      }`}>
                        {row.type}
                      </span>
                    </td>
                    <td className="py-4 px-6 capitalize font-semibold">{row.category}</td>
                    <td className="py-4 px-6 text-[#7A7A6E] italic max-w-xs truncate">{row.details}</td>
                    <td className="py-4 px-6 text-right font-bold text-[#5A5A40] font-mono text-sm">
                      {row.inflow > 0 ? `+Ksh ${row.inflow.toLocaleString()}` : '-'}
                    </td>
                    <td className="py-4 px-6 text-right font-bold text-rose-700 font-mono text-sm">
                      {row.outflow > 0 ? `-Ksh ${row.outflow.toLocaleString()}` : '-'}
                    </td>
                  </tr>
                ));
              })()}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
