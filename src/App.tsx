import React, { useState, useEffect } from 'react';
import { 
  INITIAL_PROPERTIES, 
  INITIAL_TENANTS, 
  INITIAL_LEASES, 
  INITIAL_INVOICES, 
  INITIAL_MAINTENANCE, 
  INITIAL_EXPENSES 
} from './mockData';
import { 
  Property, 
  Tenant, 
  LeaseAgreement, 
  Invoice, 
  MaintenanceRequest, 
  Expense, 
  UserRole,
  ManualRentReceipt 
} from './types';

// Importing Custom Subsegments
import AdminDashboard from './components/AdminDashboard';
import PropertySection from './components/PropertySection';
import TenantSection from './components/TenantSection';
import MaintenanceSection from './components/MaintenanceSection';
import ExpenseSection from './components/ExpenseSection';
import TenantPortal from './components/TenantPortal';
import RentTrackerSection from './components/RentTrackerSection';
import ManualRentSection from './components/ManualRentSection';

// Lucide Icons
import { 
  Building2, 
  Users, 
  Wrench, 
  DollarSign, 
  FileText, 
  PieChart, 
  UserSquare2, 
  Receipt,
  LogOut,
  AppWindow,
  TrendingUp,
  Settings,
  Clock,
  Download,
  Laptop,
  Terminal,
  ArrowRight,
  Chrome,
  Compass,
  HelpCircle,
  CheckCircle,
  DownloadCloud,
  ExternalLink
} from 'lucide-react';

export default function App() {
  // PWA Install prompt and local computer hosting states
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallModal, setShowInstallModal] = useState<boolean>(false);
  const [isAppInstalled, setIsAppInstalled] = useState<boolean>(false);
  const [activeInstallTab, setActiveInstallTab] = useState<'pwa' | 'local'>('pwa');

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: any) => {
      // Prevent browser default installation banner prompt
      e.preventDefault();
      // Keep reference to trigger programmatically by clicks
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Detect if app is launched in dedicated standalone browser view
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
    setIsAppInstalled(isStandalone);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleTriggerNativeInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      console.log(`[PWA] Install prompt outcome: ${outcome}`);
      setDeferredPrompt(null);
    } else {
      // Fallback
      alert('PWA installation prompt is waiting for user environment authorization. Refer to the manual instructions in the panel.');
    }
  };

  // 1. Core database local states
  const [properties, setProperties] = useState<Property[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [leases, setLeases] = useState<LeaseAgreement[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [maintenanceRequests, setMaintenanceRequests] = useState<MaintenanceRequest[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [manualReceipts, setManualReceipts] = useState<ManualRentReceipt[]>([]);

  // 2. Active Roles Perspective and managers tab
  const [activeRole, setActiveRole] = useState<UserRole>('manager');
  const [managerTab, setManagerTab] = useState<'kpi' | 'properties' | 'tenants' | 'maintenance' | 'expenses' | 'rent-tracker' | 'manual-tracker'>('kpi');

  // Authentication & Session management
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    return localStorage.getItem('hsp_logged_in') === 'true';
  });
  const [currentUserRole, setCurrentUserRole] = useState<'admin' | 'property_manager' | 'tenant'>(() => {
    return (localStorage.getItem('hsp_user_role') as 'admin' | 'property_manager' | 'tenant') || 'admin';
  });
  const [sessionSelectedTenantId, setSessionSelectedTenantId] = useState<string>(() => {
    return localStorage.getItem('hsp_selected_tenant_id') || '';
  });

  // Login Intermediate Form States
  const [loginRole, setLoginRole] = useState<'admin' | 'property_manager' | 'tenant'>('admin');
  const [passcode, setPasscode] = useState('');
  const [loginError, setLoginError] = useState('');
  const [tempTenantId, setTempTenantId] = useState('');

  // Handle Login submission logic
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');

    if (loginRole === 'admin') {
      if (passcode.trim() === 'admin123' || passcode.trim() === 'admin') {
        setIsLoggedIn(true);
        setCurrentUserRole('admin');
        setActiveRole('manager');
        localStorage.setItem('hsp_logged_in', 'true');
        localStorage.setItem('hsp_user_role', 'admin');
        setManagerTab('kpi');
      } else {
        setLoginError('Incorrect Administrator passcode. (Hint: click Suggested Passcode to autofill)');
      }
    } else if (loginRole === 'property_manager') {
      if (passcode.trim() === 'manager123' || passcode.trim() === 'manager') {
        setIsLoggedIn(true);
        setCurrentUserRole('property_manager');
        setActiveRole('manager');
        localStorage.setItem('hsp_logged_in', 'true');
        localStorage.setItem('hsp_user_role', 'property_manager');
        setManagerTab('manual-tracker'); // defaults directly to Manual Rent Receipts tab!
      } else {
        setLoginError('Incorrect Property Manager passcode. (Hint: click Suggested Passcode to autofill)');
      }
    } else if (loginRole === 'tenant') {
      const selectedId = tempTenantId || (tenants[0]?.id || '');
      if (!selectedId) {
        setLoginError('No Tenant accounts available. Create a lease first or check systems.');
        return;
      }
      setIsLoggedIn(true);
      setCurrentUserRole('tenant');
      setActiveRole('tenant');
      setSessionSelectedTenantId(selectedId);
      localStorage.setItem('hsp_logged_in', 'true');
      localStorage.setItem('hsp_user_role', 'tenant');
      localStorage.setItem('hsp_selected_tenant_id', selectedId);
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    localStorage.removeItem('hsp_logged_in');
    localStorage.removeItem('hsp_user_role');
    localStorage.removeItem('hsp_selected_tenant_id');
    setPasscode('');
    setLoginError('');
  };

  // Synchronize first tenant ID for selector when loaded
  useEffect(() => {
    if (tenants.length > 0 && !tempTenantId) {
      setTempTenantId(tenants[0].id);
    }
  }, [tenants]);

  // Load state from localStorage or initialize with MockData
  useEffect(() => {
    const localProperties = localStorage.getItem('hsp_properties');
    const localTenants = localStorage.getItem('hsp_tenants');
    const localLeases = localStorage.getItem('hsp_leases');
    const localInvoices = localStorage.getItem('hsp_invoices');
    const localMaintenance = localStorage.getItem('hsp_maintenance');
    const localExpenses = localStorage.getItem('hsp_expenses');
    const localManualReceipts = localStorage.getItem('hsp_manual_receipts');

    if (localProperties) {
      setProperties(JSON.parse(localProperties));
    } else {
      setProperties(INITIAL_PROPERTIES);
      localStorage.setItem('hsp_properties', JSON.stringify(INITIAL_PROPERTIES));
    }

    if (localTenants) {
      setTenants(JSON.parse(localTenants));
    } else {
      setTenants(INITIAL_TENANTS);
      localStorage.setItem('hsp_tenants', JSON.stringify(INITIAL_TENANTS));
    }

    if (localLeases) {
      setLeases(JSON.parse(localLeases));
    } else {
      setLeases(INITIAL_LEASES);
      localStorage.setItem('hsp_leases', JSON.stringify(INITIAL_LEASES));
    }

    if (localInvoices) {
      setInvoices(JSON.parse(localInvoices));
    } else {
      setInvoices(INITIAL_INVOICES);
      localStorage.setItem('hsp_invoices', JSON.stringify(INITIAL_INVOICES));
    }

    if (localMaintenance) {
      setMaintenanceRequests(JSON.parse(localMaintenance));
    } else {
      setMaintenanceRequests(INITIAL_MAINTENANCE);
      localStorage.setItem('hsp_maintenance', JSON.stringify(INITIAL_MAINTENANCE));
    }

    if (localExpenses) {
      setExpenses(JSON.parse(localExpenses));
    } else {
      setExpenses(INITIAL_EXPENSES);
      localStorage.setItem('hsp_expenses', JSON.stringify(INITIAL_EXPENSES));
    }

    if (localManualReceipts) {
      setManualReceipts(JSON.parse(localManualReceipts));
    } else {
      setManualReceipts([]);
      localStorage.setItem('hsp_manual_receipts', JSON.stringify([]));
    }
  }, []);

  // System State Sync Helper
  const syncState = (key: string, data: any) => {
    localStorage.setItem(key, JSON.stringify(data));
  };

  // Automatic Repeat Logging Engine for Utilities & Services
  useEffect(() => {
    if (expenses.length === 0 || invoices.length === 0) return;

    const monthNameToNum: Record<string, string> = {
      january: '01', february: '02', march: '03', april: '04', may: '05', june: '06',
      july: '07', august: '08', september: '09', october: '10', november: '11', december: '12'
    };

    // Construct array of months to repeat for
    const systemMonths = Array.from(new Set([
      ...invoices.map(inv => inv.month).filter(Boolean),
      'April 2026',
      'May 2026',
      'June 2026'
    ]));

    const newRepeats: Expense[] = [];

    // Filter to find actual templates that are designed to repeat
    const templates = expenses.filter(exp => exp.isRecurring === true && exp.recurringDay !== undefined);

    templates.forEach(tmpl => {
      const baseDateParts = tmpl.date.split('-');
      if (baseDateParts.length !== 3) return;
      const baseYear = parseInt(baseDateParts[0], 10);
      const baseMonth = parseInt(baseDateParts[1], 10);

      systemMonths.forEach(mLabel => {
        const parts = mLabel.split(' ');
        if (parts.length !== 2) return;
        const mName = parts[0].toLowerCase();
        const yearStr = parts[1];
        const mNumStr = monthNameToNum[mName];
        if (!mNumStr) return;

        const targetYear = parseInt(yearStr, 10);
        const targetMonth = parseInt(mNumStr, 10);

        // Allow logging on other months starting from the base template month
        const isAfterOrEqual = (targetYear > baseYear) || (targetYear === baseYear && targetMonth >= baseMonth);
        if (!isAfterOrEqual) return;

        const targetDate = `${yearStr}-${mNumStr}-${String(tmpl.recurringDay).padStart(2, '0')}`;
        // Skip base expense date to prevent double-inserting on same start day
        if (targetDate === tmpl.date) return;

        // Is there already an auto-generated expense logged for this template inside destination targetDate?
        const alreadyExistsInCurrent = expenses.some(exp => 
          (exp.parentRecurringId === tmpl.id && exp.date === targetDate) ||
          (exp.propertyId === tmpl.propertyId && exp.category === tmpl.category && exp.date === targetDate)
        );

        const alreadyExistsInNewRepeats = newRepeats.some(exp => 
          (exp.parentRecurringId === tmpl.id && exp.date === targetDate) ||
          (exp.propertyId === tmpl.propertyId && exp.category === tmpl.category && exp.date === targetDate)
        );

        if (!alreadyExistsInCurrent && !alreadyExistsInNewRepeats) {
          newRepeats.push({
            id: `exp-auto-${tmpl.id}-${targetYear}-${mNumStr}`,
            propertyId: tmpl.propertyId,
            category: tmpl.category,
            amount: tmpl.amount,
            date: targetDate,
            description: `${tmpl.description}`,
            parentRecurringId: tmpl.id
          });
        }
      });
    });

    if (newRepeats.length > 0) {
      const updated = [...expenses, ...newRepeats];
      setExpenses(updated);
      syncState('hsp_expenses', updated);
    }
  }, [expenses, invoices]);

  // State Updaters & Helpers
  const handleAddProperty = (newProperty: Property) => {
    const updated = [newProperty, ...properties];
    setProperties(updated);
    syncState('hsp_properties', updated);
  };

  const handleUpdateProperty = (id: string, updatedFields: Partial<Property>) => {
    const updated = properties.map(p => p.id === id ? { ...p, ...updatedFields } : p);
    setProperties(updated);
    syncState('hsp_properties', updated);
  };

  const handleAddTenant = (newTenant: Tenant, newLease: LeaseAgreement) => {
    const updatedTenants = [newTenant, ...tenants];
    const updatedLeases = [newLease, ...leases];
    // Set property status to occupied
    const updatedProperties = properties.map(p => p.id === newTenant.propertyId ? { ...p, status: 'occupied' as const } : p);

    setTenants(updatedTenants);
    setLeases(updatedLeases);
    setProperties(updatedProperties);

    syncState('hsp_tenants', updatedTenants);
    syncState('hsp_leases', updatedLeases);
    syncState('hsp_properties', updatedProperties);
  };

  const handleSendInvoice = (newInvoice: Invoice) => {
    const updated = [newInvoice, ...invoices];
    setInvoices(updated);
    syncState('hsp_invoices', updated);
  };

  const handleSendRentReminder = (invoiceId: string) => {
    // Flag invoice overdue logic if manager reminders are sent
    const updated = invoices.map(inv => inv.id === invoiceId ? { ...inv, status: 'overdue' as const } : inv);
    setInvoices(updated);
    syncState('hsp_invoices', updated);
  };

  const handlePayInvoice = (
    invoiceId: string, 
    paymentMethod: 'stripe' | 'paypal' | 'bank_transfer' | 'cash' | 'mpesa',
    paidAmount?: number,
    refCode?: string
  ) => {
    const paidInvoice = invoices.find(inv => inv.id === invoiceId);
    if (!paidInvoice) return;

    // 1. Set Invoice state as Paid
    const updatedInvoices = invoices.map(inv => 
      inv.id === invoiceId 
        ? { 
            ...inv, 
            status: 'paid' as const, 
            paymentMethod, 
            paidAt: new Date().toISOString().split('T')[0],
            paidAmount: paidAmount || inv.amount,
            paymentReference: refCode
          } 
        : inv
    );

    // 2. Set Tenant payment indicator to paid
    const updatedTenants = tenants.map(t => 
      t.id === paidInvoice.tenantId ? { ...t, rentStatus: 'paid' as const } : t
    );

    setInvoices(updatedInvoices);
    setTenants(updatedTenants);

    syncState('hsp_invoices', updatedInvoices);
    syncState('hsp_tenants', updatedTenants);
  };

  const handleAddMaintenanceRequest = (newRequest: MaintenanceRequest) => {
    const updated = [newRequest, ...maintenanceRequests];
    setMaintenanceRequests(updated);
    syncState('hsp_maintenance', updated);
  };

  const handleAssignMaintenance = (ticketId: string, staffName: string) => {
    const updated = maintenanceRequests.map(req => 
      req.id === ticketId ? { ...req, assignedTo: staffName, status: 'in_progress' as const } : req
    );
    setMaintenanceRequests(updated);
    syncState('hsp_maintenance', updated);
  };

  const handleUpdateMaintenanceStatus = (ticketId: string, status: 'open' | 'in_progress' | 'closed') => {
    const updated = maintenanceRequests.map(req => 
      req.id === ticketId ? { ...req, status } : req
    );
    setMaintenanceRequests(updated);
    syncState('hsp_maintenance', updated);
  };

  const handleUpdateMaintenanceImages = (ticketId: string, imageUrls: string[]) => {
    const updated = maintenanceRequests.map(req => 
      req.id === ticketId ? { ...req, imageUrls } : req
    );
    setMaintenanceRequests(updated);
    syncState('hsp_maintenance', updated);
  };

  const handleAddExpense = (newExpense: Expense) => {
    const updated = [newExpense, ...expenses];
    setExpenses(updated);
    syncState('hsp_expenses', updated);
  };

  const handleAddManualReceipt = (newReceipt: ManualRentReceipt) => {
    const updated = [newReceipt, ...manualReceipts];
    setManualReceipts(updated);
    syncState('hsp_manual_receipts', updated);
  };

  const handleDeleteManualReceipt = (id: string) => {
    const updated = manualReceipts.filter(rcpt => rcpt.id !== id);
    setManualReceipts(updated);
    syncState('hsp_manual_receipts', updated);
  };

  const handlePostManualInvoicePayment = (
    tenantId: string,
    amount: number,
    paymentMethod: 'mpesa' | 'cash' | 'bank_transfer',
    comment: string
  ) => {
    const pendingInvoice = invoices.find(inv => inv.tenantId === tenantId && inv.status !== 'paid');
    if (pendingInvoice) {
      handlePayInvoice(pendingInvoice.id, paymentMethod, amount, comment || 'Manual Collection Sync');
    } else {
      const tenant = tenants.find(t => t.id === tenantId);
      const newInvoiceId = `inv-manual-${Date.now()}`;
      const newInvoice: Invoice = {
        id: newInvoiceId,
        tenantId,
        propertyId: tenant?.propertyId || '',
        amount: amount,
        dueDate: new Date().toISOString().split('T')[0],
        status: 'paid',
        month: 'May 2026',
        paymentMethod: paymentMethod,
        paidAt: new Date().toISOString().split('T')[0],
        paymentReference: comment || 'Manual Entry Walk-in Sync',
        paidAmount: amount
      };

      const updatedInvoices = [newInvoice, ...invoices];
      const updatedTenants = tenants.map(t => 
        t.id === tenantId ? { ...t, rentStatus: 'paid' as const } : t
      );

      setInvoices(updatedInvoices);
      setTenants(updatedTenants);
      syncState('hsp_invoices', updatedInvoices);
      syncState('hsp_tenants', updatedTenants);
    }
  };

  // Check login gate
  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-[#FBFBF9] text-[#2D2D2A] flex flex-col font-sans justify-center items-center p-4 sm:p-6" id="login-gate">
        <div className="max-w-4xl w-full bg-white rounded-3xl border border-[#E6E2D3] shadow-lg overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[550px]">
          {/* Left Column: branding & info */}
          <div className="md:col-span-5 bg-[#5A5A40] text-[#FBFBF9] p-8 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="p-3 bg-white/10 rounded-2xl w-max">
                <Building2 className="h-8 w-8 text-white" />
              </div>
              <h2 className="text-2xl font-serif font-bold tracking-tight">Homestead Pro</h2>
              <p className="text-xs text-white/80 leading-relaxed font-semibold">
                Decentralized operations platform for modern estates, automated collection ledgering, and transparent tenant relationship workspaces.
              </p>
            </div>

            <div className="space-y-2.5 pt-6 border-t border-white/10 text-xxs font-bold uppercase tracking-wider text-white/60">
              <p className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-white block" /> Clean design language</p>
              <p className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-white block" /> Real-time invoice books</p>
              <p className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-white block" /> Certified digital entries</p>
            </div>
          </div>

          {/* Right Column: Interactive Login controls */}
          <form onSubmit={handleLoginSubmit} className="md:col-span-7 p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div>
                <span className="text-xxs font-extrabold uppercase tracking-widest text-[#7A7A6E]">SECURE ACCESS CONTROL</span>
                <h3 className="text-lg font-serif font-bold text-[#3E3E32] mt-0.5">Workspace Sign-In</h3>
              </div>

              {/* Sub-role selector tabs inside Login Form */}
              <div className="grid grid-cols-3 gap-1 bg-[#F5F5F0] p-1 rounded-xl border border-[#E6E2D3]">
                <button
                  type="button"
                  onClick={() => {
                    setLoginRole('admin');
                    setLoginError('');
                  }}
                  className={`py-2 px-1 text-[10px] font-extrabold tracking-wide uppercase rounded-lg transition-all cursor-pointer ${
                    loginRole === 'admin' 
                      ? 'bg-[#5A5A40] text-white shadow-xs' 
                      : 'text-[#7A7A6E] hover:text-[#3E3E32]'
                  }`}
                >
                  ⚙️ Admin
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginRole('property_manager');
                    setLoginError('');
                  }}
                  className={`py-2 px-1 text-[10px] font-extrabold tracking-wide uppercase rounded-lg transition-all cursor-pointer ${
                    loginRole === 'property_manager' 
                      ? 'bg-[#5A5A40] text-white shadow-xs' 
                      : 'text-[#7A7A6E] hover:text-[#3E3E32]'
                  }`}
                >
                  🔑 Manager
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginRole('tenant');
                    setLoginError('');
                  }}
                  className={`py-2 px-1 text-[10px] font-extrabold tracking-wide uppercase rounded-lg transition-all cursor-pointer ${
                    loginRole === 'tenant' 
                      ? 'bg-[#5A5A40] text-white shadow-xs' 
                      : 'text-[#7A7A6E] hover:text-[#3E3E32]'
                  }`}
                >
                  👥 Tenant
                </button>
              </div>

              {/* Description of current selected role */}
              <div className="bg-[#F5F5F0] p-3 rounded-xl text-xxs font-medium text-[#7A7A6E] leading-relaxed border border-[#E6E2D3]">
                {loginRole === 'admin' && (
                  <p>🔒 <strong>Administrator:</strong> Master credentials override. Grants unrestricted permissions to financial dashboard metrics, property portfolios, resident logs, and expense journals.</p>
                )}
                {loginRole === 'property_manager' && (
                  <p>📋 <strong>Property Manager (Restricted):</strong> Operational support credentials. Restricted exclusively to logging and managing <strong>Manual Rent Receipts</strong> with book and page audits.</p>
                )}
                {loginRole === 'tenant' && (
                  <p>👤 <strong>Resident Tenant Portal:</strong> Safe individual ledger portal. Lets the tenant inspect billing logs, review payments history, and create maintenance orders.</p>
                )}
              </div>

              {/* Controls */}
              {loginRole !== 'tenant' ? (
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-extrabold text-[#7A7A6E] uppercase tracking-wider">
                    Passcode Authorization
                  </label>
                  <input
                    type="password"
                    required
                    placeholder={loginRole === 'admin' ? "Enter 'admin123' or 'admin'" : "Enter 'manager123' or 'manager'"}
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    className="w-full text-xs font-semibold text-[#2D2D2A] p-3.5 bg-[#FBFBF9] border border-[#E6E2D3] rounded-xl outline-hidden focus:border-[#7A7A6E] transition-colors"
                  />
                  
                  {/* Helper Autofill Badges */}
                  <div className="flex gap-1.5 pt-1 items-center">
                    <span className="text-[9px] font-bold text-[#7A7A6E]">Suggested Passcode:</span>
                    <button
                      type="button"
                      onClick={() => setPasscode(loginRole === 'admin' ? 'admin123' : 'manager123')}
                      className="text-[9px] bg-[#5A5A40]/5 hover:bg-[#5A5A40]/10 border border-[#5A5A40]/10 text-[#5A5A40] hover:text-[#3E3E32] font-mono font-extrabold px-2 py-0.5 rounded cursor-pointer transition-colors"
                    >
                      {loginRole === 'admin' ? 'admin123' : 'manager123'} (Click to Autofill)
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-extrabold text-[#7A7A6E] uppercase tracking-wider">
                    Select Resident Account
                  </label>
                  <select
                    value={tempTenantId}
                    onChange={(e) => setTempTenantId(e.target.value)}
                    className="w-full text-xs font-semibold text-[#2D2D2A] p-3.5 bg-[#FBFBF9] border border-[#E6E2D3] rounded-xl outline-hidden focus:border-[#7A7A6E] transition-colors font-semibold"
                  >
                    {tenants.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.name} (Unit: {properties.find(p => p.id === t.propertyId)?.name || 'N/A'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {loginError && (
                <p className="text-rose-700 text-xxs font-bold bg-rose-50 border border-rose-100 p-2.5 rounded-xl">
                  ⚠️ {loginError}
                </p>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full py-3.5 bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white font-extrabold uppercase tracking-wider rounded-xl text-center cursor-pointer transition-all border border-[#5A5A40]/10 text-xs shadow-sm"
              >
                Verify Credentials & Enter Workspace →
              </button>
            </div>
          </form>
        </div>

        <div className="text-[10px] text-[#7A7A6E] mt-4 font-semibold italic text-center">
          This is a high-fidelity mock authorization gateway. All configuration states are persisted locally.
        </div>
      </div>
    );
  }

  const activeManagerTab = currentUserRole === 'property_manager' ? 'manual-tracker' : managerTab;

  return (
    <div className="min-h-screen bg-[#FBFBF9] text-[#2D2D2A] flex flex-col font-sans" id="applet-viewport">
      {/* Primary Dashboard Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-[#E6E2D3] sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#5A5A40] text-[#FBFBF9] rounded-xl shadow-sm">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-serif font-bold text-[#3E3E32] tracking-tight flex items-center gap-1.5 leading-none">
                Homestead Pro <span className="text-[10px] bg-[#F5F5F0] border border-[#E6E2D3] font-semibold px-2 py-0.5 rounded text-[#5A5A40]">v2.1</span>
              </h1>
              <p className="text-[11px] text-[#7A7A6E] mt-1 font-semibold">Decentralized Management Suite & Tenant Hub</p>
            </div>
          </div>

          {/* Quick Role Toggle Bar / Signed-In Banner */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3 py-1.5 rounded-xl border border-[#E6E2D3] bg-[#F5F5F0] text-xxs font-extrabold tracking-wide uppercase text-[#5A5A40] flex items-center gap-1.5 shadow-inner">
              {currentUserRole === 'admin' ? (
                <>🔒 SYSTEM ADMIN <span className="text-[9px] text-[#7A7A6E] font-mono normal-case font-semibold">(Master Access)</span></>
              ) : currentUserRole === 'property_manager' ? (
                <>🔑 PROPERTY MANAGER <span className="text-[9px] text-[#7A7A6E] font-mono normal-case font-semibold">(Manual Rent Only)</span></>
              ) : (
                <>👥 RESIDENT CLIENT <span className="text-[9px] text-[#7A7A6E] font-mono normal-case font-semibold">({tenants.find(t => t.id === sessionSelectedTenantId)?.name || 'Tenant'})</span></>
              )}
            </div>

            {currentUserRole === 'admin' && (
              <div className="flex bg-[#F5F5F0] p-1 rounded-xl items-center border border-[#E6E2D3] text-xxs font-bold">
                <button
                  onClick={() => {
                    setActiveRole('owner');
                    setManagerTab('kpi');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[9px] font-extrabold tracking-wider uppercase transition-all duration-150 cursor-pointer ${
                    activeRole === 'owner' 
                      ? 'bg-[#5A5A40] text-white shadow-xs' 
                      : 'text-[#7A7A6E] hover:text-[#3E3E32]'
                  }`}
                >
                  ⚜️ Owner view
                </button>
                <button
                  onClick={() => {
                    setActiveRole('manager');
                    setManagerTab('kpi');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[9px] font-extrabold tracking-wider uppercase transition-all duration-150 cursor-pointer ${
                    activeRole === 'manager' 
                      ? 'bg-[#5A5A40] text-white shadow-xs' 
                      : 'text-[#7A7A6E] hover:text-[#3E3E32]'
                  }`}
                >
                  ⚙️ Admin view
                </button>
                <button
                  onClick={() => {
                    setActiveRole('tenant');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[9px] font-extrabold tracking-wider uppercase transition-all duration-150 cursor-pointer ${
                    activeRole === 'tenant' 
                      ? 'bg-[#5A5A40] text-white shadow-xs' 
                      : 'text-[#7A7A6E] hover:text-[#3E3E32]'
                  }`}
                >
                  👥 Tenant view
                </button>
              </div>
            )}

            <button
              onClick={() => setShowInstallModal(true)}
              className="flex items-center gap-1.5 py-1.5 px-3 rounded-xl border border-[#5A5A40]/15 bg-[#5A5A40]/10 hover:bg-[#5A5A40]/25 text-[#5A5A40] text-xxs font-extrabold tracking-wider uppercase transition-all cursor-pointer shadow-xs"
              title="Install Homestead Pro onto your Computer as a native application"
            >
              <Laptop className="h-3.5 w-3.5 shrink-0 animate-pulse text-[#5A5A40]" /> 
              {isAppInstalled ? 'PWA Running' : (deferredPrompt ? 'Quick Install' : 'Install App')}
            </button>

            <button
              onClick={handleLogout}
              className="flex items-center gap-1 py-1.5 px-3 rounded-xl border border-rose-100 bg-rose-50/50 text-rose-700 hover:bg-rose-50 text-xxs font-extrabold tracking-wider uppercase transition-all cursor-pointer shadow-xs"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" /> Log Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* RENDER FOR WORKPLACE ROLE: TENANT PORTAL */}
        {currentUserRole === 'tenant' ? (
          <div id="tenant-perspective">
            <TenantPortal 
              properties={properties}
              activeTenants={tenants}
              leases={leases}
              invoices={invoices}
              maintenanceRequests={maintenanceRequests}
              initialTenantId={sessionSelectedTenantId}
              onPayInvoice={handlePayInvoice}
              onSubmitMaintenance={handleAddMaintenanceRequest}
            />
          </div>
        ) : (
          <>
            {/* RENDER FOR WORKPLACE ROLE: OWNER */}
            {activeRole === 'owner' && (
              <div className="space-y-6" id="owner-perspective">
                <AdminDashboard 
                  properties={properties}
                  tenants={tenants}
                  invoices={invoices}
                  expenses={expenses}
                />
              </div>
            )}

            {/* RENDER FOR WORKPLACE ROLE: MANAGER / ADMINISTRATOR */}
            {activeRole === 'manager' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8" id="manager-perspective">
                {/* Sidebar Controller (3 Columns wide) */}
                <nav className="lg:col-span-3 flex flex-col gap-2 bg-[#F5F5F0] border border-[#E6E2D3] p-5 rounded-3xl h-max shadow-sm">
                  <div className="pb-3 border-b border-[#E6E2D3] flex items-center gap-2">
                    <Settings className="h-4 w-4 text-[#7A7A6E]" />
                    <span className="text-xxs font-extrabold text-[#7A7A6E] uppercase tracking-widest leading-none">
                      {currentUserRole === 'property_manager' ? 'Manager Submenus' : 'Administration Submenus'}
                    </span>
                  </div>

                  {[
                    { key: 'kpi', label: 'Dashboard Statistics', icon: PieChart, roles: ['admin'] },
                    { key: 'properties', label: 'Properties Catalog', icon: Building2, roles: ['admin'] },
                    { key: 'tenants', label: 'Resident Leases', icon: Users, roles: ['admin'] },
                    { key: 'rent-tracker', label: 'Rent Status Tracker', icon: Clock, roles: ['admin'] },
                    { key: 'manual-tracker', label: 'Manual Rent Receipts', icon: FileText, roles: ['admin', 'property_manager'] },
                    { key: 'maintenance', label: 'Maintenance Tickets', icon: Wrench, roles: ['admin'] },
                    { key: 'expenses', label: 'Log Expenses', icon: Receipt, roles: ['admin'] }
                  ]
                  .filter(item => item.roles.includes(currentUserRole))
                  .map(item => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.key}
                        onClick={() => setManagerTab(item.key as any)}
                        className={`flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                          activeManagerTab === item.key 
                            ? 'bg-[#E6E2D3] text-[#5A5A40] shadow-sm font-bold' 
                            : 'text-[#7A7A6E] hover:bg-[#E6E2D3]/50 hover:text-[#3E3E32]'
                        }`}
                      >
                        <Icon className="h-4.5 w-4.5 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>

                {/* Display Body (9 Columns wide) */}
                <div className="lg:col-span-9" id="manager-tab-content">
                  {activeManagerTab === 'kpi' && (
                    <AdminDashboard 
                      properties={properties}
                      tenants={tenants}
                      invoices={invoices}
                      expenses={expenses}
                    />
                  )}

                  {activeManagerTab === 'properties' && (
                    <PropertySection 
                      properties={properties}
                      tenants={tenants}
                      onAddProperty={handleAddProperty}
                      onUpdateProperty={handleUpdateProperty}
                    />
                  )}

                  {activeManagerTab === 'tenants' && (
                    <TenantSection 
                      properties={properties}
                      tenants={tenants}
                      leases={leases}
                      invoices={invoices}
                      maintenanceRequests={maintenanceRequests}
                      manualReceipts={manualReceipts}
                      onAddTenant={handleAddTenant}
                      onSendInvoice={handleSendInvoice}
                      onSendRentReminder={handleSendRentReminder}
                      onPayInvoice={handlePayInvoice}
                    />
                  )}

                  {activeManagerTab === 'rent-tracker' && (
                    <RentTrackerSection 
                      properties={properties}
                      tenants={tenants}
                      invoices={invoices}
                      leases={leases}
                      expenses={expenses}
                      onSendRentReminder={handleSendRentReminder}
                      onPayInvoice={handlePayInvoice}
                    />
                  )}

                  {activeManagerTab === 'maintenance' && (
                    <MaintenanceSection 
                      requests={maintenanceRequests}
                      properties={properties}
                      tenants={tenants}
                      onAssignRequest={handleAssignMaintenance}
                      onUpdateStatus={handleUpdateMaintenanceStatus}
                      onAddRequest={handleAddMaintenanceRequest}
                      onUpdateImages={handleUpdateMaintenanceImages}
                    />
                  )}

                  {activeManagerTab === 'expenses' && (
                    <ExpenseSection 
                      expenses={expenses}
                      properties={properties}
                      onAddExpense={handleAddExpense}
                    />
                  )}

                  {activeManagerTab === 'manual-tracker' && (
                    <ManualRentSection 
                      tenants={tenants}
                      properties={properties}
                      manualReceipts={manualReceipts}
                      onAddReceipt={handleAddManualReceipt}
                      onDeleteReceipt={handleDeleteManualReceipt}
                      onPostAsInvoicePaid={handlePostManualInvoicePayment}
                    />
                  )}
                </div>
              </div>
            )}

            {/* RENDER FOR WORKPLACE ROLE: TENANT PORTAL IF VIEWING VIA ADMIN SWITCHER */}
            {activeRole === 'tenant' && (
              <div id="tenant-perspective">
                <TenantPortal 
                  properties={properties}
                  activeTenants={tenants}
                  leases={leases}
                  invoices={invoices}
                  maintenanceRequests={maintenanceRequests}
                  onPayInvoice={handlePayInvoice}
                  onSubmitMaintenance={handleAddMaintenanceRequest}
                />
              </div>
            )}
          </>
        )}

      </main>

      {/* Persistent platform footer */}
      <footer className="bg-[#F5F5F0] border-t border-[#E6E2D3] mt-auto text-xxs py-5 text-[#7A7A6E]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center sm:text-left flex flex-col sm:flex-row justify-between items-center gap-3 font-semibold">
          <p>© 2026 Homestead Pro Solutions. Dedicated property operations platform.</p>
          <div className="flex gap-4">
            <span className="flex items-center gap-1"><TrendingUp className="h-3 w-3 text-[#5A5A40]" /> Operational status: Nominal</span>
            <span>Privacy & Compliance</span>
          </div>
        </div>
      </footer>

      {/* PWA & Local Computer Installation Modal Overlay */}
      {showInstallModal && (
        <div className="fixed inset-0 z-50 bg-[#2D2D2A]/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E6E2D3] shadow-2xl max-w-xl w-full overflow-hidden flex flex-col font-sans animate-in fade-in duration-200">
            {/* Modal Header */}
            <div className="bg-[#5A5A40] text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-1.5 bg-white/10 rounded-lg">
                  <Laptop className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-sm leading-tight">Install Workspace to Computer</h3>
                  <p className="text-[10px] text-white/70 font-sans font-medium mt-0.5">Access Homestead Pro directly on your hard drive / OS shell</p>
                </div>
              </div>
              <button 
                onClick={() => setShowInstallModal(false)}
                className="text-white/80 hover:text-white transition-colors cursor-pointer p-1 rounded-full hover:bg-white/10"
              >
                <Settings className="h-4.5 w-4.5 rotate-90" />
              </button>
            </div>

            {/* Selector tabs */}
            <div className="flex border-b border-[#E6E2D3] bg-[#F5F5F0] p-1 gap-1">
              <button
                onClick={() => setActiveInstallTab('pwa')}
                className={`flex-1 py-2.5 text-center text-xxs font-extrabold tracking-wider uppercase rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  activeInstallTab === 'pwa'
                    ? 'bg-white text-[#5A5A40] shadow-xs border border-[#E6E2D3]/60'
                    : 'text-[#7A7A6E] hover:text-[#3E3E32]'
                }`}
              >
                <Chrome className="h-3.5 w-3.5" /> 1-Click Instant App (PWA)
              </button>
              <button
                onClick={() => setActiveInstallTab('local')}
                className={`flex-1 py-2.5 text-center text-xxs font-extrabold tracking-wider uppercase rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  activeInstallTab === 'local'
                    ? 'bg-white text-[#5A5A40] shadow-xs border border-[#E6E2D3]/60'
                    : 'text-[#7A7A6E] hover:text-[#3E3E32]'
                }`}
              >
                <Terminal className="h-3.5 w-3.5" /> Run Code Personally (Terminal)
              </button>
            </div>

            <div className="p-5 flex-1 overflow-y-auto max-h-[70vh] space-y-4 text-xs text-[#3E3E32]">
              {activeInstallTab === 'pwa' ? (
                /* TAB 1: PWA METHOD */
                <div className="space-y-4 font-sans">
                  <div className="bg-[#5A5A40]/5 p-3.5 rounded-2xl border border-[#5A5A40]/10 flex gap-3">
                    <CheckCircle className="h-5 w-5 text-[#5A5A40] shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-bold text-xxs text-[#5A5A40] uppercase tracking-wide">Web App Setup Benefits</h4>
                      <p className="text-[11px] text-[#7A7A6E] font-medium leading-relaxed mt-1">
                        Installs a dedicated launcher shortcut directly onto your Windows Desktop, Mac Dock, Android Drawer, or iPhone HomeScreen. Operates in a secure, frameless native window window, launches significantly faster, and bypasses standard URL borders!
                      </p>
                    </div>
                  </div>

                  {deferredPrompt ? (
                    <div className="text-center p-4 bg-[#F5F5F0] border border-[#E6E2D3] rounded-2xl space-y-3">
                      <p className="text-xxs font-mono text-[#5A5A40] uppercase tracking-widest font-extrabold">Instant Installer Available!</p>
                      <button
                        onClick={handleTriggerNativeInstall}
                        className="w-full py-3 bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white rounded-xl text-xs font-bold transition-all uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md"
                      >
                        <DownloadCloud className="h-4.5 w-4.5" /> Trigger Live System Install
                      </button>
                      <p className="text-[10px] text-[#7A7A6E] font-medium">Click above and confirm the browser security dialog to register our custom launcher icon.</p>
                    </div>
                  ) : (
                    <div className="space-y-3 font-sans">
                      <h4 className="font-bold text-[10px] text-[#7A7A6E] uppercase tracking-wider">Browser specific instructions</h4>
                      
                      {/* Chrome / Edge */}
                      <div className="flex items-start gap-2.5 p-2 px-3 border border-[#E6E2D3] bg-white rounded-xl">
                        <span className="p-1.5 bg-[#F5F5F0] rounded text-[#5A5A40] font-mono text-[10px] font-bold">A</span>
                        <div className="text-[11px]">
                          <strong className="font-bold text-[#3E3E32]">Google Chrome & Microsoft Edge</strong>
                          <p className="text-[#7A7A6E] mt-0.5">Click the small <strong className="font-extrabold text-[#5A5A40] font-mono">[⊞] Install App</strong> or <strong className="font-bold text-[#5A5A40] font-mono">[+]</strong> icon in the address bar adjacent to the URL, then verify.</p>
                        </div>
                      </div>

                      {/* Safari Mac / iOS */}
                      <div className="flex items-start gap-2.5 p-2 px-3 border border-[#E6E2D3] bg-white rounded-xl">
                        <span className="p-1.5 bg-[#F5F5F0] rounded text-[#5A5A40] font-mono text-[10px] font-bold">B</span>
                        <div className="text-[11px]">
                          <strong className="font-bold text-[#3E3E32]">Apple Safari (iOS / macOS)</strong>
                          <p className="text-[#7A7A6E] mt-0.5">Tap the <strong className="font-bold">Share</strong> button on the browser taskbar, seek down and tap <strong className="font-bold text-[#5A5A40]">"Add to Home Screen"</strong> directly.</p>
                        </div>
                      </div>

                      {/* Firefox */}
                      <div className="flex items-start gap-2.5 p-2 px-3 border border-[#E6E2D3] bg-white rounded-xl">
                        <span className="p-1.5 bg-[#F5F5F0] rounded text-[#5A5A40] font-mono text-[10px] font-bold">C</span>
                        <div className="text-[11px]">
                          <strong className="font-bold text-[#3E3E32]">Mobile Devices (Android / Tablet)</strong>
                          <p className="text-[#7A7A6E] mt-0.5">Open browser options, and choose <strong className="font-bold text-[#5A5A40]">“Install App“</strong> or “Add to HomeScreen” directly from the custom overflow list.</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* TAB 2: TERMINAL DEV METHOD */
                <div className="space-y-3.5 font-sans">
                  <p className="text-[11px] text-[#7A7A6E] leading-relaxed font-semibold">
                    To execute the platform directly in your computer's personal developer configuration, follow this terminal bootstrap workflow:
                  </p>

                  <div className="space-y-2.5 font-sans">
                    {/* Step 1 */}
                    <div className="p-3 bg-[#F5F5F0] border border-[#E6E2D3] rounded-2xl flex items-start gap-3">
                      <div className="bg-[#5A5A40]/10 text-[#5A5A40] font-mono text-xs font-black p-1 px-2.5 rounded-lg shrink-0">1</div>
                      <div className="text-[11px]">
                        <span className="font-bold text-[#3E3E32] block">Export Codebase Archive</span>
                        <span className="text-[#7A7A6E] font-medium leading-relaxed mt-0.5 block">
                          Click the <strong className="font-extrabold text-[#5A5A40]">Export / settings</strong> panel in the bottom visual app bar (or top-right corner gear option in the AI Studio environment). Click **Export to ZIP** or link to a personal Github repository to save the codebase on your machine.
                        </span>
                      </div>
                    </div>

                    {/* Step 2 */}
                    <div className="p-3 bg-[#F5F5F0] border border-[#E6E2D3] rounded-2xl flex items-start gap-3">
                      <div className="bg-[#5A5A40]/10 text-[#5A5A40] font-mono text-xs font-black p-1 px-2.5 rounded-lg shrink-0">2</div>
                      <div className="text-[11px]">
                        <span className="font-bold text-[#3E3E32] block">Verify Node.js Runtime</span>
                        <span className="text-[#7A7A6E] font-medium leading-relaxed mt-0.5 block">
                          Ensure Node.js is installed on your physical laptop/PC (v18.0.0 or higher is required). You can download it for free at <a href="https://nodejs.org/" target="_blank" rel="noreferrer" className="text-[#5A5A40] font-bold underline flex inline-items items-center gap-0.5">nodejs.org <ExternalLink className="h-3 w-3 inline" /></a>
                        </span>
                      </div>
                    </div>

                    {/* Step 3 */}
                    <div className="p-3 bg-[#F5F5F0] border border-[#E6E2D3] rounded-2xl flex items-start gap-3">
                      <div className="bg-[#5A5A40]/10 text-[#5A5A40] font-mono text-xs font-black p-1 px-2.5 rounded-lg shrink-0">3</div>
                      <div className="text-[11px] w-full">
                        <span className="font-bold text-[#3E3E32] block">Install Packages Dependencies</span>
                        <span className="text-[#7A7A6E] font-medium leading-relaxed mt-0.5 block">
                          Decompress the zip, load your shell/terminal inside the root project directory and run the initialization build sequence:
                        </span>
                        <div className="mt-1.5 p-2 bg-neutral-900 border border-neutral-800 rounded-lg text-emerald-400 font-mono text-[10px] w-full overflow-x-auto block">
                          # Install Vite, React and all modules<br />
                          npm install
                        </div>
                      </div>
                    </div>

                    {/* Step 4 */}
                    <div className="p-3 bg-[#F5F5F0] border border-[#E6E2D3] rounded-2xl flex items-start gap-3">
                      <div className="bg-[#5A5A40]/10 text-[#5A5A40] font-mono text-xs font-black p-1 px-2.5 rounded-lg shrink-0">4</div>
                      <div className="text-[11px] w-full">
                        <span className="font-bold text-[#3E3E32] block">Launch Local Dev Server</span>
                        <span className="text-[#7A7A6E] font-medium leading-relaxed mt-0.5 block">
                          Boot up the local container dev server on your personal shell directly:
                        </span>
                        <div className="mt-1.5 p-2 bg-neutral-900 border border-neutral-800 rounded-lg text-emerald-400 font-mono text-[10px] w-full overflow-x-auto block">
                          # Boot development environment<br />
                          npm run dev
                        </div>
                        <span className="text-[#7A7A6E] block mt-1">Open <strong className="text-[#5A5A40] font-mono font-extrabold">http://localhost:3000</strong> in your browser of choice. Enjoy offline coding with hot-reloading!</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="p-4 bg-[#F5F5F0] border-t border-[#E6E2D3] flex items-center justify-end gap-3 font-sans">
              <button
                onClick={() => setShowInstallModal(false)}
                className="px-4.5 py-2 bg-[#E6E2D3] text-[#3E3E32] hover:bg-[#E6E2D3]/80 rounded-xl text-xxs font-extrabold uppercase transition-all tracking-wider cursor-pointer"
              >
                Close Portal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
