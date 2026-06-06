import React, { useMemo, useState } from 'react';
import { Property, Tenant, Invoice, Expense } from '../types';
import { 
  Building2, 
  Users, 
  DollarSign, 
  AlertCircle, 
  TrendingUp, 
  ArrowUpRight, 
  ArrowDownRight,
  ChevronDown,
  ChevronUp,
  Coins,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';

interface DashboardWidgetProps {
  properties: Property[];
  tenants: Tenant[];
  invoices: Invoice[];
  expenses: Expense[];
}

export default function DashboardWidget({
  properties,
  tenants,
  invoices,
  expenses
}: DashboardWidgetProps) {
  // State for active expanded panel to show quick drills
  const [activeDrillDown, setActiveDrillDown] = useState<'occupancy' | 'revenue' | 'overdue' | 'net' | null>(null);

  // Compute stats in real-time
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
    const netProfit = totalCollected - totalExpenses;

    return {
      totalProps,
      occupiedProps,
      occupancyRate,
      totalCollected,
      totalOverdue,
      totalExpenses,
      netProfit,
      overdueCount: overdueInvoices.length,
      paidCount: paidInvoices.length
    };
  }, [properties, invoices, expenses]);

  const toggleDrill = (section: 'occupancy' | 'revenue' | 'overdue' | 'net') => {
    setActiveDrillDown(prev => prev === section ? null : section);
  };

  return (
    <div className="space-y-4" id="dashboard-widget-deck">
      {/* Visual Header Banner */}
      <div className="bg-[#5A5A40] text-white p-5 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#5A5A40]/80 shadow-md">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-widest bg-white/20 text-white/95 px-2.5 py-1 rounded-full border border-white/10">
            SYSTEM HEALTH RADAR
          </span>
          <h3 className="font-serif font-bold text-lg text-white mt-2">Executive Portfolio Health Deck</h3>
          <p className="text-[#E6E2D3] text-xxs sm:text-xs">
            Quick indicators with expandable query matrices. Tap on any metric card to load dynamic sub-registers.
          </p>
        </div>
        
        <div className="flex gap-2 text-xxs font-mono font-bold text-white/95">
          <div className="bg-white/15 px-3 py-2 rounded-xl flex items-center gap-1.5 border border-white/5">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping"></span>
            <span>CATALOG: {stats.totalProps} UNIT(S)</span>
          </div>
          <div className="bg-white/15 px-3 py-2 rounded-xl flex items-center gap-1.5 border border-white/5">
            <span>COLLECTED: KPI OVERVIEW</span>
          </div>
        </div>
      </div>

      {/* Grid of the 4 Health Indicator Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="kpi-radar-deck">
        
        {/* KPI: Occupancy Rate */}
        <div 
          onClick={() => toggleDrill('occupancy')}
          className={`bg-white p-5 rounded-3xl border transition-all cursor-pointer select-none group relative overflow-hidden ${
            activeDrillDown === 'occupancy' 
              ? 'border-[#5A5A40] ring-2 ring-[#5A5A40]/10 shadow-md transform scale-[1.01]' 
              : 'border-[#E6E2D3] hover:border-[#5A5A40]/40 shadow-xs hover:shadow-md'
          }`}
          id="quick-kpi-occupancy"
        >
          {/* Subtle indicator bar */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#F5F5F0]">
            <div className={`h-full bg-[#5A5A40] transition-all duration-700`} style={{ width: `${stats.occupancyRate}%` }} />
          </div>

          <div className="flex items-start justify-between mt-1">
            <div className="space-y-1">
              <p className="text-[#7A7A6E] text-[10px] uppercase font-bold tracking-widest">Occupancy Rate</p>
              <h4 className="text-2xl font-serif font-bold text-[#3E3E32]">
                {stats.occupancyRate}%
              </h4>
              <p className="text-xxs text-[#7A7A6E] font-semibold">
                {stats.occupiedProps} of {stats.totalProps} unit(s) active
              </p>
            </div>
            <div className={`p-3 rounded-2xl transition-colors ${
              activeDrillDown === 'occupancy' ? 'bg-[#5A5A40] text-white' : 'bg-[#F5F5F0] text-[#5A5A40] group-hover:bg-[#E6E2D3]/60'
            }`}>
              <Building2 className="h-5 w-5" />
            </div>
          </div>
          
          <div className="mt-3.5 pt-2.5 border-t border-[#F5F5F0] flex items-center justify-between text-xxs font-extrabold text-[#5A5A40] uppercase tracking-wider">
            <span>UNIT DISPERSAL</span>
            <div className="flex items-center gap-0.5 text-slate-400 group-hover:text-[#5A5A40]">
              <span className="font-sans normal-case text-[#7A7A6E] font-medium mr-1">
                {activeDrillDown === 'occupancy' ? 'Hide Details' : 'View Drilldown'}
              </span>
              {activeDrillDown === 'occupancy' ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </div>
          </div>
        </div>

        {/* KPI: Total Collected Revenue */}
        <div 
          onClick={() => toggleDrill('revenue')}
          className={`bg-white p-5 rounded-3xl border transition-all cursor-pointer select-none group relative overflow-hidden ${
            activeDrillDown === 'revenue' 
              ? 'border-[#5A5A40] ring-2 ring-[#5A5A40]/10 shadow-md transform scale-[1.01]' 
              : 'border-[#E6E2D3] hover:border-[#5A5A40]/40 shadow-xs hover:shadow-md'
          }`}
          id="quick-kpi-revenue"
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-100">
            <div className="h-full bg-emerald-500 w-full" />
          </div>

          <div className="flex items-start justify-between mt-1">
            <div className="space-y-1">
              <p className="text-[#7A7A6E] text-[10px] uppercase font-bold tracking-widest">Revenue Collected</p>
              <h4 className="text-2xl font-serif font-bold text-emerald-800">
                Ksh {stats.totalCollected.toLocaleString()}
              </h4>
              <p className="text-xxs text-emerald-600 font-extrabold flex items-center gap-0.5 uppercase tracking-wide">
                <TrendingUp className="h-3 w-3" /> {stats.paidCount} Receipts Verified
              </p>
            </div>
            <div className={`p-3 rounded-2xl transition-colors ${
              activeDrillDown === 'revenue' ? 'bg-emerald-600 text-white' : 'bg-[#F5F5F0] text-emerald-800 group-hover:bg-[#E6E2D3]/60'
            }`}>
              <DollarSign className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-3.5 pt-2.5 border-t border-[#F5F5F0] flex items-center justify-between text-xxs font-extrabold text-[#5A5A40] uppercase tracking-wider">
            <span>INFLOW SUMMARIES</span>
            <div className="flex items-center gap-0.5 text-slate-400 group-hover:text-[#5A5A40]">
              <span className="font-sans normal-case text-[#7A7A6E] font-medium mr-1">
                {activeDrillDown === 'revenue' ? 'Hide Details' : 'View Drilldown'}
              </span>
              {activeDrillDown === 'revenue' ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </div>
          </div>
        </div>

        {/* KPI: Outstanding Overdue Balances */}
        <div 
          onClick={() => toggleDrill('overdue')}
          className={`bg-white p-5 rounded-3xl border transition-all cursor-pointer select-none group relative overflow-hidden ${
            activeDrillDown === 'overdue' 
              ? 'border-amber-500 ring-2 ring-amber-500/10 shadow-md transform scale-[1.01]' 
              : 'border-[#E6E2D3] hover:border-amber-400 shadow-xs hover:shadow-md'
          }`}
          id="quick-kpi-overdue"
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-amber-100">
            <div className={`h-full bg-amber-500 ${stats.totalOverdue > 0 ? 'w-full' : 'w-0'}`} />
          </div>

          <div className="flex items-start justify-between mt-1">
            <div className="space-y-1">
              <p className="text-[#7A7A6E] text-[10px] uppercase font-bold tracking-widest">Overdue Payments</p>
              <h4 className={`text-2xl font-serif font-bold ${stats.totalOverdue > 0 ? 'text-amber-800' : 'text-[#3E3E32]'}`}>
                Ksh {stats.totalOverdue.toLocaleString()}
              </h4>
              <p className="text-xxs font-semibold text-amber-700">
                {stats.overdueCount > 0 ? `${stats.overdueCount} unit invoice(s) pending` : 'All accounts fully current'}
              </p>
            </div>
            <div className={`p-3 rounded-2xl transition-colors ${
              activeDrillDown === 'overdue' 
                ? 'bg-amber-500 text-white' 
                : stats.totalOverdue > 0 
                  ? 'bg-amber-100/70 text-amber-900 group-hover:bg-amber-200' 
                  : 'bg-[#F5F5F0] text-[#7A7A6E] group-hover:bg-[#E6E2D3]/60'
            }`}>
              <AlertCircle className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-3.5 pt-2.5 border-t border-[#F5F5F0] flex items-center justify-between text-xxs font-extrabold text-[#5A5A40] uppercase tracking-wider">
            <span>PENDING BALANCES</span>
            <div className="flex items-center gap-0.5 text-slate-400 group-hover:text-amber-600">
              <span className="font-sans normal-case text-[#7A7A6E] font-medium mr-1">
                {activeDrillDown === 'overdue' ? 'Hide Details' : 'View Drilldown'}
              </span>
              {activeDrillDown === 'overdue' ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </div>
          </div>
        </div>

        {/* KPI: Net Operational Cashflow */}
        <div 
          onClick={() => toggleDrill('net')}
          className={`bg-white p-5 rounded-3xl border transition-all cursor-pointer select-none group relative overflow-hidden ${
            activeDrillDown === 'net' 
              ? 'border-[#5A5A40] ring-2 ring-[#5A5A40]/10 shadow-md transform scale-[1.01]' 
              : 'border-[#E6E2D3] hover:border-[#5A5A40]/40 shadow-xs hover:shadow-md'
          }`}
          id="quick-kpi-net"
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-blue-100">
            <div className="h-full bg-blue-500 w-full" />
          </div>

          <div className="flex items-start justify-between mt-1">
            <div className="space-y-1">
              <p className="text-[#7A7A6E] text-[10px] uppercase font-bold tracking-widest">Net Cashflow Yield</p>
              <h4 className={`text-2xl font-serif font-bold ${stats.netProfit >= 0 ? 'text-[#5A5A40]' : 'text-rose-700'}`}>
                Ksh {stats.netProfit.toLocaleString()}
              </h4>
              <p className="text-xxs text-[#7A7A6E] font-semibold flex items-center gap-1">
                {stats.netProfit >= 0 ? (
                  <span className="text-emerald-700 font-bold flex items-center gap-0.5">
                    <ArrowUpRight className="h-3.5 w-3.5" /> Profitable
                  </span>
                ) : (
                  <span className="text-rose-600 font-bold flex items-center gap-0.5">
                    <ArrowDownRight className="h-3.5 w-3.5" /> Deficit Period
                  </span>
                )}
              </p>
            </div>
            <div className={`p-3 rounded-2xl transition-colors ${
              activeDrillDown === 'net' ? 'bg-[#5A5A40] text-white' : 'bg-[#F5F5F0] text-[#5A5A40] group-hover:bg-[#E6E2D3]/60'
            }`}>
              {stats.netProfit >= 0 ? <TrendingUp className="h-5 w-5" /> : <ArrowDownRight className="h-5 w-5" />}
            </div>
          </div>

          <div className="mt-3.5 pt-2.5 border-t border-[#F5F5F0] flex items-center justify-between text-xxs font-extrabold text-[#5A5A40] uppercase tracking-wider">
            <span>EXPENSE BIAS</span>
            <div className="flex items-center gap-0.5 text-slate-400 group-hover:text-[#5A5A40]">
              <span className="font-sans normal-case text-[#7A7A6E] font-medium mr-1">
                {activeDrillDown === 'net' ? 'Hide Details' : 'View Drilldown'}
              </span>
              {activeDrillDown === 'net' ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </div>
          </div>
        </div>

      </div>

      {/* Dynamic Drill Down Drawer Panels */}
      {activeDrillDown && (
        <div className="bg-[#FAFAF7] border border-[#E6E2D3] rounded-3xl p-5 shadow-xs animate-in slide-in-from-top-1.5 duration-200" id="drilldown-display-sheet">
          
          {/* Section: Occupancy drill down */}
          {activeDrillDown === 'occupancy' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E6E2D3] pb-3">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-[#5A5A40]" />
                  <div>
                    <h4 className="font-serif font-bold text-[#3E3E32] text-sm">Unit Occupancy Matrix</h4>
                    <p className="text-xxs text-[#7A7A6E]">Listing all active property units and their status.</p>
                  </div>
                </div>
                <button 
                  onClick={() => setActiveDrillDown(null)}
                  className="text-xxs font-extrabold text-[#7A7A6E] hover:text-[#3E3E32] px-2.5 py-1 bg-white border border-[#E6E2D3] rounded-full cursor-pointer transition-colors"
                >
                  ✕ Close panel
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {properties.map(p => (
                  <div key={p.id} className="bg-white p-3.5 rounded-2xl border border-[#E6E2D3]/70 flex items-center justify-between text-xs font-semibold">
                    <div className="space-y-0.5">
                      <p className="text-[#3E3E32] font-bold">🏢 {p.name}</p>
                      <p className="text-xxs text-[#7A7A6E]">Base Rent: Ksh {p.rentAmount.toLocaleString()}</p>
                    </div>
                    <div>
                      {p.status === 'occupied' ? (
                        <span className="bg-emerald-100/80 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 uppercase tracking-wider">
                          <CheckCircle2 className="h-3 w-3 shrink-0" /> Leased
                        </span>
                      ) : (
                        <span className="bg-amber-100 text-[#5A5A40] text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 uppercase tracking-wider border border-amber-200">
                          Empty Unit
                        </span>
                      )}
                    </div>
                  </div>
                ))}
                {properties.length === 0 && (
                  <p className="text-[#7A7A6E] italic text-xxs col-span-3">No properties detected.</p>
                )}
              </div>
            </div>
          )}

          {/* Section: Revenue drill down */}
          {activeDrillDown === 'revenue' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E6E2D3] pb-3">
                <div className="flex items-center gap-2">
                  <Coins className="h-5 w-5 text-emerald-800" />
                  <div>
                    <h4 className="font-serif font-bold text-emerald-900 text-sm">Rents Inflow Register</h4>
                    <p className="text-xxs text-[#7A7A6E]">Showing verified collected payments.</p>
                  </div>
                </div>
                <button 
                  onClick={() => setActiveDrillDown(null)}
                  className="text-xxs font-extrabold text-[#7A7A6E] hover:text-[#3E3E32] px-2.5 py-1 bg-white border border-[#E6E2D3] rounded-full cursor-pointer transition-colors"
                >
                  ✕ Close panel
                </button>
              </div>

              <div className="max-h-60 overflow-y-auto space-y-2 pr-1.5 scrollbar-thin">
                {invoices.filter(i => i.status === 'paid').map(i => {
                  const t = tenants.find(ten => ten.id === i.tenantId);
                  return (
                    <div key={i.id} className="bg-white p-3 rounded-2xl border border-[#E6E2D3]/60 flex items-center justify-between text-xs font-semibold">
                      <div className="space-y-0.5">
                        <p className="text-[#3E3E32] font-bold">👤 {t ? t.name : 'Unknown Tenant'}</p>
                        <p className="text-xxs text-[#7A7A6E]">Billing Month: <span className="text-[#3E3E32] font-semibold">{i.month}</span> • Paid at: {i.paidAt || 'System Approved'}</p>
                      </div>
                      <div className="text-right">
                        <span className="text-emerald-700 font-mono font-extrabold text-sm">+Ksh {i.amount.toLocaleString()}</span>
                        <div className="text-[9px] font-mono font-bold text-slate-400">ID: {i.id}</div>
                      </div>
                    </div>
                  );
                })}
                {invoices.filter(i => i.status === 'paid').length === 0 && (
                  <p className="text-[#7A7A6E] italic text-xxs py-4 text-center">No paid clearances detected yet.</p>
                )}
              </div>
            </div>
          )}

          {/* Section: Overdue drill down */}
          {activeDrillDown === 'overdue' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E6E2D3] pb-3">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-amber-700 animate-pulse" />
                  <div>
                    <h4 className="font-serif font-bold text-amber-900 text-sm">Outstanding Overdue Ledger</h4>
                    <p className="text-xxs text-[#7A7A6E]">Unpaid balances tagged past grace period.</p>
                  </div>
                </div>
                <button 
                  onClick={() => setActiveDrillDown(null)}
                  className="text-xxs font-extrabold text-[#7A7A6E] hover:text-[#3E3E32] px-2.5 py-1 bg-white border border-[#E6E2D3] rounded-full cursor-pointer transition-colors"
                >
                  ✕ Close panel
                </button>
              </div>

              <div className="max-h-60 overflow-y-auto space-y-2 pr-1.5 scrollbar-thin">
                {invoices.filter(i => i.status === 'overdue').map(i => {
                  const t = tenants.find(ten => ten.id === i.tenantId);
                  return (
                    <div key={i.id} className="bg-white p-3.5 rounded-2xl border-2 border-amber-100 flex items-center justify-between text-xs font-semibold">
                      <div className="space-y-0.5">
                        <p className="text-amber-900 font-bold">👤 {t ? t.name : 'Unknown Resident'}</p>
                        <p className="text-xxs text-[#7A7A6E]">Due: <strong className="text-orange-850 font-extrabold">{i.dueDate}</strong> • Month: {i.month}</p>
                      </div>
                      <div className="text-right">
                        <span className="text-amber-700 font-mono font-extrabold text-sm">Ksh {i.amount.toLocaleString()}</span>
                        <div className="text-[9px] font-bold text-amber-600 uppercase tracking-widest mt-0.5 bg-amber-50 px-1.5 py-0.5 border border-amber-200 rounded self-end max-w-fit ml-auto">Overdue</div>
                      </div>
                    </div>
                  );
                })}
                {invoices.filter(i => i.status === 'overdue').length === 0 && (
                  <div className="bg-emerald-50 border border-emerald-200/60 p-4 rounded-2xl flex items-center gap-2 text-emerald-800">
                    <ShieldCheck className="h-5 w-5 text-emerald-600" />
                    <div>
                      <p className="font-bold text-xxs sm:text-xs">Perfect Accounting Roster detected!</p>
                      <p className="text-[10px] text-emerald-650/80">Every single invoice in this context is completely caught-up and approved.</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Section: Net Profit drill down */}
          {activeDrillDown === 'net' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E6E2D3] pb-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-[#5A5A40]" />
                  <div>
                    <h4 className="font-serif font-bold text-[#3E3E32] text-sm">Net Operational Cashflow Variance</h4>
                    <p className="text-xxs text-[#7A7A6E]">Detailed break-down of compiled financial indicators.</p>
                  </div>
                </div>
                <button 
                  onClick={() => setActiveDrillDown(null)}
                  className="text-xxs font-extrabold text-[#7A7A6E] hover:text-[#3E3E32] px-2.5 py-1 bg-white border border-[#E6E2D3] rounded-full cursor-pointer transition-colors"
                >
                  ✕ Close panel
                </button>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-[#E6E2D3] text-xs font-semibold text-[#2D2D2A] space-y-3">
                <div className="flex justify-between items-center pb-2 border-b border-[#F5F5F0]">
                  <span className="text-[#7A7A6E]">Total Verified Income Received</span>
                  <span className="font-mono text-emerald-700 font-extrabold">+Ksh {stats.totalCollected.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-[#F5F5F0]">
                  <span className="text-[#7A7A6E]">Total Outbound Ledger Expenses</span>
                  <span className="font-mono text-rose-700 font-bold">-Ksh {stats.totalExpenses.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center pt-1 font-bold">
                  <span className="text-[#3E3E32] font-serif">Net Income (Inflow minus Outflow)</span>
                  <span className={`font-mono text-base ${stats.netProfit >= 0 ? 'text-[#5A5A40]' : 'text-rose-750'}`}>
                    Ksh {stats.netProfit.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          )}

        </div>
      )}
    </div>
  );
}
