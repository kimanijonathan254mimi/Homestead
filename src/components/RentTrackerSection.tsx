import React, { useState, useMemo, useEffect } from 'react';
import { Property, Tenant, Invoice, LeaseAgreement, Expense } from '../types';
import { jsPDF } from 'jspdf';
import { User } from 'firebase/auth';
import { 
  initAuth, 
  googleSignIn, 
  exportToGoogleSheets, 
  logout 
} from '../googleSheetsService';
import { 
  Building2, 
  Users, 
  DollarSign, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  Search, 
  Send, 
  Check, 
  TrendingUp, 
  CalendarDays, 
  ArrowRight,
  Filter,
  CreditCard,
  UserSquare2,
  Printer,
  Download,
  FileSpreadsheet
} from 'lucide-react';

// Helper to extract day of month from a YYYY-MM-DD string or Date string
function getDayFromDateString(dateStr: string | undefined): number | null {
  if (!dateStr) return null;
  const match = dateStr.match(/^\d{4}-\d{2}-(\d{2})/);
  if (match) {
    return parseInt(match[1], 10);
  }
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) {
    return d.getDate();
  }
  return null;
}

// Helper to parse target billing month label like "May 2026" to its start and end YYYY-MM-DD strings
function getMonthDateRange(monthLabel: string) {
  const parts = monthLabel.split(' ');
  if (parts.length === 2) {
    const monthNames = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
    const mIndex = monthNames.indexOf(parts[0].toLowerCase());
    if (mIndex !== -1) {
      const year = parts[1];
      const monthNumber = String(mIndex + 1).padStart(2, '0');
      
      const y = parseInt(year, 10);
      const m = mIndex + 1;
      const lastDay = new Date(y, m, 0).getDate();
      const lastDayStr = String(lastDay).padStart(2, '0');

      return {
        start: `${year}-${monthNumber}-01`,
        end: `${year}-${monthNumber}-${lastDayStr}`
      };
    }
  }
  return { start: '2026-05-01', end: '2026-05-31' };
}

// Helper to resolve the standard due date of an invoice/tenant as a full 'YYYY-MM-DD' string
function getDueDateString(invoice: Invoice | undefined, tenant: Tenant, selectedMonth: string): string {
  if (invoice?.dueDate) return invoice.dueDate;
  
  const parts = selectedMonth.split(' ');
  if (parts.length === 2) {
    const monthNames = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
    const mIndex = monthNames.indexOf(parts[0].toLowerCase());
    if (mIndex !== -1) {
      const year = parts[1];
      const monthNumber = String(mIndex + 1).padStart(2, '0');
      const dayStr = String(tenant.rentDueDate || '05').padStart(2, '0');
      return `${year}-${monthNumber}-${dayStr}`;
    }
  }
  return `2026-05-05`;
}

interface RentTrackerSectionProps {
  properties: Property[];
  tenants: Tenant[];
  invoices: Invoice[];
  leases: LeaseAgreement[];
  expenses: Expense[];
  onSendRentReminder: (invoiceId: string) => void;
  onPayInvoice: (
    invoiceId: string, 
    paymentMethod: 'stripe' | 'paypal' | 'bank_transfer' | 'cash' | 'mpesa',
    paidAmount?: number,
    refCode?: string
  ) => void;
}

export default function RentTrackerSection({
  properties,
  tenants,
  invoices,
  leases,
  expenses,
  onSendRentReminder,
  onPayInvoice
}: RentTrackerSectionProps) {
  // 1. Selector for Target Property (Defaults to first property or "all")
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>('all');
  
  // 2. Selector for Billing Month (Defaults to "May 2026")
  const [selectedMonth, setSelectedMonth] = useState<string>('May 2026');

  // 2b. Start and End Date range for filtering records within the selected month
  const [startDate, setStartDate] = useState<string>('2026-05-01');
  const [endDate, setEndDate] = useState<string>('2026-05-31');

  // Keep date range inputs synchronized when changing the active billing cycle month
  useEffect(() => {
    const { start, end } = getMonthDateRange(selectedMonth);
    setStartDate(start);
    setEndDate(end);
  }, [selectedMonth]);

  // 3. Search and text filter
  const [searchQuery, setSearchQuery] = useState<string>('');

  // 4. State flags for selecting which sections to view, print, or download
  const [includeIncome, setIncludeIncome] = useState<boolean>(true);
  const [includeUnpaid, setIncludeUnpaid] = useState<boolean>(true);
  const [includeExpenses, setIncludeExpenses] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<'list' | 'cards'>('list');
  const [rosterLayoutMode, setRosterLayoutMode] = useState<'grid' | 'tabs'>('grid');
  const [activeRosterTab, setActiveRosterTab] = useState<'unpaid' | 'paid' | 'expenses'>('unpaid');

  // 4b. Google Sheets Auth and Export state
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [isExportingSheets, setIsExportingSheets] = useState<boolean>(false);
  const [exportUrl, setExportUrl] = useState<string | null>(null);
  const [authStatusText, setAuthStatusText] = useState<string>('');

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleToken(token);
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
      }
    );
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  // 5. Modal/Form state for manual rent payment logger
  const [recordingPaymentInvoiceId, setRecordingPaymentInvoiceId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'stripe' | 'paypal' | 'bank_transfer' | 'cash' | 'mpesa'>('mpesa');
  const [refCode, setRefCode] = useState<string>('');
  const [customAmount, setCustomAmount] = useState<string>('');

  // List of available months based on invoices in system
  const availableMonths = useMemo(() => {
    const list = new Set<string>();
    invoices.forEach(inv => {
      if (inv.month) list.add(inv.month);
    });
    // Ensure we have at least April 2026 and May 2026
    list.add('May 2026');
    list.add('April 2026');
    return Array.from(list).sort((a, b) => b.localeCompare(a));
  }, [invoices]);

  // Selected property model
  const selectedProperty = useMemo(() => {
    return properties.find(p => p.id === selectedPropertyId);
  }, [properties, selectedPropertyId]);

  // Aggregate metrics and categorised list for paid vs not paid
  const comparisonData = useMemo(() => {
    // 1. Filter tenants belonging to target property
    let filteredTenants = tenants;
    if (selectedPropertyId !== 'all') {
      filteredTenants = tenants.filter(t => t.propertyId === selectedPropertyId);
    }

    // Apply search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      filteredTenants = filteredTenants.filter(t => 
        t.name.toLowerCase().includes(q) || 
        t.email.toLowerCase().includes(q) || 
        t.phone.includes(q)
      );
    }

    // 2. For each tenant, find their invoice for this specific month
    const list = filteredTenants.map(tenant => {
      const prop = properties.find(p => p.id === tenant.propertyId);
      const invoice = invoices.find(inv => 
        inv.tenantId === tenant.id && 
        inv.propertyId === tenant.propertyId && 
        inv.month === selectedMonth
      );
      
      const lease = leases.find(l => l.tenantId === tenant.id && l.propertyId === tenant.propertyId);

      // Determine rent status for this specific billing month
      // if invoice is 'paid', they paid. Otherwise unpaid or overdue.
      let rentPaidStatus: 'paid' | 'unpaid' | 'overdue' = 'unpaid';
      if (invoice) {
        rentPaidStatus = invoice.status;
      } else {
        // Fallback to legacy fallback status if no invoice generated yet
        rentPaidStatus = tenant.rentStatus || 'unpaid';
      }

      return {
        tenant,
        property: prop,
        invoice,
        lease,
        rentPaidStatus
      };
    });

    let paidRecords = list.filter(item => item.rentPaidStatus === 'paid');
    let unpaidRecords = list.filter(item => item.rentPaidStatus === 'unpaid' || item.rentPaidStatus === 'overdue');

    // Apply start and end date range filtering to paid (compliant) and unpaid (roster) records
    if (startDate || endDate) {
      paidRecords = paidRecords.filter(item => {
        const paidAtStr = item.invoice?.paidAt || getDueDateString(item.invoice, item.tenant, selectedMonth);
        if (startDate && paidAtStr < startDate) return false;
        if (endDate && paidAtStr > endDate) return false;
        return true;
      });

      unpaidRecords = unpaidRecords.filter(item => {
        const dueDateStr = getDueDateString(item.invoice, item.tenant, selectedMonth);
        if (startDate && dueDateStr < startDate) return false;
        if (endDate && dueDateStr > endDate) return false;
        return true;
      });
    }

    // Calculations
    const paidCount = paidRecords.length;
    const unpaidCount = unpaidRecords.length;
    const totalTenantsCount = paidCount + unpaidCount;
    
    const expectedRevenue = [...paidRecords, ...unpaidRecords].reduce((sum, item) => {
      // Use rent from invoice or lease or property
      const amt = item.invoice?.amount || item.lease?.rentAmount || item.property?.rentAmount || 0;
      return sum + amt;
    }, 0);

    const collectedRevenue = paidRecords.reduce((sum, item) => {
      const amt = item.invoice?.paidAmount || item.invoice?.amount || item.lease?.rentAmount || item.property?.rentAmount || 0;
      return sum + amt;
    }, 0);

    const collectionProgress = expectedRevenue > 0 ? Math.round((collectedRevenue / expectedRevenue) * 100) : 0;

    return {
      allRecords: list,
      paidRecords,
      unpaidRecords,
      totalTenantsCount,
      paidCount,
      unpaidCount,
      expectedRevenue,
      collectedRevenue,
      collectionProgress
    };
  }, [tenants, invoices, leases, properties, selectedPropertyId, selectedMonth, searchQuery, startDate, endDate]);

  // Record manual rent status flow
  const handleOpenPaymentLogger = (invoiceId: string, defaultAmount: number) => {
    setRecordingPaymentInvoiceId(invoiceId);
    setCustomAmount(defaultAmount.toString());
    setRefCode('TXN-' + Math.random().toString(36).substr(2, 9).toUpperCase());
  };

  const handleSavePaymentLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordingPaymentInvoiceId) return;

    const parsedAmount = parseFloat(customAmount) || 0;
    onPayInvoice(recordingPaymentInvoiceId, paymentMethod, parsedAmount, refCode);
    
    // Reset states
    setRecordingPaymentInvoiceId(null);
    setRefCode('');
    setCustomAmount('');
    alert('Payment reported successfully! Resident ledger balances reconciled in real-time.');
  };

  // Helper to match expense dates to selected report cycle (e.g., "May 2026")
  const matchMonthString = (dateStr: string, targetMonthLabel: string) => {
    const parts = targetMonthLabel.split(' ');
    if (parts.length === 2) {
      const monthNames = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
      const mIndex = monthNames.indexOf(parts[0].toLowerCase());
      if (mIndex !== -1) {
        const year = parts[1];
        const monthNumber = String(mIndex + 1).padStart(2, '0');
        return dateStr.startsWith(`${year}-${monthNumber}`);
      }
    }
    return false;
  };

  // Memoized operating expenses matched to selected scope
  const filteredExpenses = useMemo(() => {
    let list = expenses || [];
    if (selectedPropertyId !== 'all') {
      list = list.filter(exp => exp.propertyId === selectedPropertyId);
    }
    list = list.filter(exp => matchMonthString(exp.date, selectedMonth));

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(exp => 
        exp.description.toLowerCase().includes(q) || 
        exp.category.toLowerCase().includes(q)
      );
    }

    // Apply date range filter to expenses
    if (startDate || endDate) {
      list = list.filter(exp => {
        const dateStr = exp.date;
        if (startDate && dateStr < startDate) return false;
        if (endDate && dateStr > endDate) return false;
        return true;
      });
    }

    return list;
  }, [expenses, selectedPropertyId, selectedMonth, searchQuery, startDate, endDate]);

  const handleExportGoogleSheets = async () => {
    try {
      // Validate that at least one section is checked
      if (!includeIncome && !includeUnpaid && !includeExpenses) {
        alert('Please select at least one ledger report section (Income, Late Rent, or Expenses) to export to Google Sheets.');
        return;
      }

      const activeSelections = [];
      if (includeIncome) activeSelections.push('Rent Income (Paid)');
      if (includeUnpaid) activeSelections.push('Unpaid/Late Rent');
      if (includeExpenses) activeSelections.push('Expenses');

      const confirmed = window.confirm(
        `Export ledger to Google Sheets?\n\nThis will compile the following active sections into a newly generated Google Sheet spreadsheet on your Google Drive account:\n- ${activeSelections.join('\n- ')}\n\nWould you like to proceed?`
      );
      if (!confirmed) return;

      let activeToken = googleToken;
      let activeUser = googleUser;

      // If not matching credentials, trigger login flow
      if (!activeToken || !activeUser) {
        setAuthStatusText('Sign-in required. Launching Google authorization window...');
        const result = await googleSignIn();
        if (result) {
          activeUser = result.user;
          activeToken = result.accessToken;
          setGoogleUser(result.user);
          setGoogleToken(result.accessToken);
        } else {
          setAuthStatusText('Google authorization canceled.');
          return;
        }
      }

      setIsExportingSheets(true);
      setAuthStatusText('Provisioning dynamic spreadsheet on Google Sheets...');

      const propertyLabel = selectedPropertyId === 'all'
        ? 'All Managed Estates'
        : selectedProperty 
          ? `${selectedProperty.name} (${selectedProperty.address})`
          : 'All Managed Estates';

      const sheetUrl = await exportToGoogleSheets({
        selectedMonth,
        selectedPropertyLabel: propertyLabel,
        includeIncome,
        includeUnpaid,
        includeExpenses,
        incomeRecords: comparisonData.paidRecords,
        unpaidRecords: comparisonData.unpaidRecords,
        expenseRecords: filteredExpenses,
        properties,
        accessToken: activeToken,
      });

      setIsExportingSheets(false);
      setAuthStatusText('');
      setExportUrl(sheetUrl);

      alert(`Excel Ledger spreadsheet generated successfully on your Google Drive!\nLoaded sheets dynamically for your selection:\n${activeSelections.map(s => `✓ ${s}`).join('\n')}`);
      
      // Attempt to open the link in a new tab safely
      window.open(sheetUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      console.error('Failed to export ledger to Sheets:', err);
      alert(`Google Sheets Export failed: ${err.message || err}`);
      setIsExportingSheets(false);
      setAuthStatusText('');
    }
  };

  const handleDownloadPDF = () => {
    try {
      // Validate that at least one section is selected for printing
      if (!includeIncome && !includeUnpaid && !includeExpenses) {
        alert('Please select at least one ledger report section (Income, Late Rent, or Expenses) to generate a PDF.');
        return;
      }

      const doc = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 15;
      const maxLineWidth = pageWidth - (margin * 2);

      let currentY = 20;
      let pageNumber = 1;

      // Header Brand
      const drawHeader = (pageNum: number) => {
        // Colored header band (Sage green #5A5A40)
        doc.setFillColor(90, 90, 64);
        doc.rect(0, 0, pageWidth, 5, 'F');

        // Text branding
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(122, 122, 110);
        doc.text('HOMESTEAD PRO LANDLORD SUITE', margin, 12);
        
        doc.setFont('helvetica', 'normal');
        doc.text('INTEGRATED FINANCES & REAL ESTATE LEDGER', pageWidth - margin - 68, 12);

        // Separator
        doc.setDrawColor(230, 226, 211);
        doc.setLineWidth(0.3);
        doc.line(margin, 15, pageWidth - margin, 15);

        // Footer block
        doc.setFontSize(7.5);
        doc.setTextColor(150, 150, 140);
        
        const enabledScopesStr = [
          includeIncome ? 'Income' : '',
          includeUnpaid ? 'Late Rents' : '',
          includeExpenses ? 'Expenses' : ''
        ].filter(Boolean).join(' + ') || 'None';

        doc.text(
          `Report Period: ${selectedMonth} | Included: ${enabledScopesStr} | Focus: ${selectedProperty ? selectedProperty.name : 'All Catalog'}`,
          margin,
          pageHeight - 10
        );
        doc.text(`Page ${pageNum}`, pageWidth - margin - 15, pageHeight - 10);
      };

      // Set Page 1 Header
      drawHeader(pageNumber);
      currentY = 24;

      // Document Title
      doc.setFont('times', 'bold');
      doc.setFontSize(15);
      doc.setTextColor(45, 45, 42);
      doc.text('FINANCIAL AUDIT & COMPLIANCE LEDGER', margin, currentY);
      currentY += 6;

      // Report Params Detail
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(122, 122, 110);
      const propertyFilterLabel = selectedProperty ? `${selectedProperty.name} (${selectedProperty.address})` : 'All Managed Estates';
      doc.text(`Billing Cycle: ${selectedMonth}  |  Property Focus: ${propertyFilterLabel}`, margin, currentY);
      currentY += 10;

      // SUMMARY STATS GRID (Drawn via nested cells/boxes)
      const colWidth = 42;
      const cellGap = 4;
      const startX = margin;
      const rowHeight = 22;

      // Sum of expenses for selected period
      const totalExpensesAmount = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);

      const stats = [
        { label: 'ACTIVE LEASES', val: `${comparisonData.totalTenantsCount}`, color: [44, 62, 80] },
        { label: 'COMPLIANT (INFLOW)', val: `Ksh ${comparisonData.collectedRevenue.toLocaleString()}`, color: [16, 124, 65] },
        { label: 'UNPAID (LATE)', val: `Ksh ${(comparisonData.expectedRevenue - comparisonData.collectedRevenue).toLocaleString()}`, color: [190, 24, 74] },
        { label: 'OUTFLOW EXPENSE', val: `Ksh ${totalExpensesAmount.toLocaleString()}`, color: [180, 83, 9] }
      ];

      doc.setLineWidth(0.3);
      doc.setDrawColor(230, 226, 211);

      stats.forEach((stat, i) => {
        const x = startX + i * (colWidth + cellGap);
        // Draw card background
        doc.setFillColor(251, 251, 249);
        doc.rect(x, currentY, colWidth, rowHeight, 'FD');

        // Draw label
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(122, 122, 110);
        doc.text(stat.label, x + 3, currentY + 6);

        // Draw value
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(stat.color[0], stat.color[1], stat.color[2]);
        doc.text(stat.val, x + 3, currentY + 15);
      });

      currentY += rowHeight + 8;

      // Financial Cashflow yield summary row
      doc.setFillColor(245, 245, 240);
      doc.rect(margin, currentY, maxLineWidth, 12, 'F');
      
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(90, 90, 64);
      doc.text('NET OPERATING BALANCE SUMMARY:', margin + 4, currentY + 7.5);
      
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(45, 45, 42);
      const surplusYield = comparisonData.collectedRevenue - totalExpensesAmount;
      doc.text(
        `Rent Inflow: Ksh ${comparisonData.collectedRevenue.toLocaleString()}   |   Outflows: Ksh ${totalExpensesAmount.toLocaleString()}   |   Balance Surplus: Ksh ${surplusYield.toLocaleString()}`, 
        margin + 58, 
        currentY + 7.5
      );

      currentY += 18;

      // ----------------------------------------------------
      // PRINT REGISTRY SECTION 1: LATE RENTS / UNPAID
      // ----------------------------------------------------
      if (includeUnpaid) {
        if (currentY > pageHeight - 35) {
          doc.addPage();
          pageNumber++;
          drawHeader(pageNumber);
          currentY = 24;
        }

        doc.setFont('times', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(190, 24, 74);
        doc.text('OUTSTANDING & LATE RENTAL COVENANTS (UNPAID)', margin, currentY);
        currentY += 4;

        doc.setLineWidth(0.4);
        doc.setDrawColor(190, 24, 74);
        doc.line(margin, currentY, pageWidth - margin, currentY);
        currentY += 6;

        // Table Header
        doc.setFillColor(254, 242, 242);
        doc.rect(margin, currentY, maxLineWidth, 8, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(153, 27, 27);
        
        doc.text('RESIDENT NAME', margin + 3, currentY + 5.5);
        doc.text('UNIT / PROPERTY ADDRESS', margin + 42, currentY + 5.5);
        doc.text('COMPLIANCE STATUS', margin + 84, currentY + 5.5);
        doc.text('RENT DUE', margin + 115, currentY + 5.5);
        doc.text('DEADLINE / CONTACT INFO', margin + 138, currentY + 5.5);

        currentY += 8.3;

        // Rows
        if (comparisonData.unpaidRecords.length === 0) {
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(8);
          doc.setTextColor(110, 110, 110);
          doc.text('✓ 100% rental clearance! No outstanding pending rent items for selected monthly scale.', margin + 3, currentY + 6);
          currentY += 12;
        } else {
          comparisonData.unpaidRecords.forEach(({ tenant, property, invoice, lease, rentPaidStatus }) => {
            const isOverdue = rentPaidStatus === 'overdue' || (invoice && invoice.status === 'overdue');
            
            if (currentY > pageHeight - 22) {
              doc.addPage();
              pageNumber++;
              drawHeader(pageNumber);
              currentY = 24;

              // Reprint Table header
              doc.setFillColor(254, 242, 242);
              doc.rect(margin, currentY, maxLineWidth, 8, 'F');
              doc.setFont('helvetica', 'bold');
              doc.setFontSize(7.5);
              doc.setTextColor(153, 27, 27);
              doc.text('RESIDENT NAME', margin + 3, currentY + 5.5);
              doc.text('UNIT / PROPERTY ADDRESS', margin + 42, currentY + 5.5);
              doc.text('COMPLIANCE STATUS', margin + 84, currentY + 5.5);
              doc.text('RENT DUE', margin + 115, currentY + 5.5);
              doc.text('DEADLINE / CONTACT INFO', margin + 138, currentY + 5.5);
              currentY += 8.3;
            }

            doc.setFillColor(255, 255, 255);
            doc.rect(margin, currentY, maxLineWidth, 9, 'F');

            doc.setLineWidth(0.15);
            doc.setDrawColor(245, 240, 240);
            doc.line(margin, currentY + 9, pageWidth - margin, currentY + 9);

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7.5);
            doc.setTextColor(45, 45, 42);
            const truncatedName = tenant.name && tenant.name.length > 20 ? tenant.name.substring(0, 18) + '...' : tenant.name;
            doc.text(truncatedName, margin + 3, currentY + 5.8);

            doc.setFont('helvetica', 'normal');
            const truncatedProp = property?.name && property.name.length > 22 ? property.name.substring(0, 20) + '...' : (property?.name || 'Unassigned');
            doc.text(truncatedProp, margin + 42, currentY + 5.8);

            doc.setFont('helvetica', 'bold');
            doc.setTextColor(isOverdue ? 190 : 180, isOverdue ? 24 : 83, isOverdue ? 74 : 9);
            doc.text(isOverdue ? 'LATE / OVERDUE' : 'PENDING DEPOSIT', margin + 84, currentY + 5.8);

            doc.setFont('helvetica', 'normal');
            doc.setTextColor(45, 45, 42);
            const owedAmount = invoice?.amount || lease?.rentAmount || property?.rentAmount || 0;
            doc.text(`Ksh ${owedAmount.toLocaleString()}`, margin + 115, currentY + 5.8);

            doc.setTextColor(122, 122, 110);
            doc.setFontSize(7);
            doc.text(`Due: ${invoice?.dueDate || `Day ${tenant.rentDueDate}`} | tel: ${tenant.phone}`, margin + 138, currentY + 5.8);

            currentY += 9;
          });
          currentY += 5;
        }
      }

      // ----------------------------------------------------
      // PRINT REGISTRY SECTION 2: SECURED RENT INCOME (PAID)
      // ----------------------------------------------------
      if (includeIncome) {
        if (currentY > pageHeight - 35) {
          doc.addPage();
          pageNumber++;
          drawHeader(pageNumber);
          currentY = 24;
        }

        doc.setFont('times', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(16, 124, 65);
        doc.text('SECURED RENT INCOME (REVENUE COMPLIANCE)', margin, currentY);
        currentY += 4;

        doc.setLineWidth(0.4);
        doc.setDrawColor(16, 124, 65);
        doc.line(margin, currentY, pageWidth - margin, currentY);
        currentY += 6;

        // Table Header
        doc.setFillColor(240, 253, 244);
        doc.rect(margin, currentY, maxLineWidth, 8, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(21, 128, 61);
        
        doc.text('RESIDENT NAME', margin + 3, currentY + 5.5);
        doc.text('UNIT / PROPERTY ADDRESS', margin + 42, currentY + 5.5);
        doc.text('STATUS', margin + 84, currentY + 5.5);
        doc.text('AMOUNT DEPOSITED', margin + 115, currentY + 5.5);
        doc.text('VERIFICATION / PAY CHANNEL DETAILS', margin + 138, currentY + 5.5);

        currentY += 8.3;

        // Rows
        if (comparisonData.paidRecords.length === 0) {
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(8);
          doc.setTextColor(110, 110, 110);
          doc.text('No compliant rent deposits verified/logged for selected parameters.', margin + 3, currentY + 6);
          currentY += 12;
        } else {
          comparisonData.paidRecords.forEach(({ tenant, property, invoice, lease }) => {
            if (currentY > pageHeight - 22) {
              doc.addPage();
              pageNumber++;
              drawHeader(pageNumber);
              currentY = 24;

              // Reprint Table header
              doc.setFillColor(240, 253, 244);
              doc.rect(margin, currentY, maxLineWidth, 8, 'F');
              doc.setFont('helvetica', 'bold');
              doc.setFontSize(7.5);
              doc.setTextColor(21, 128, 61);
              doc.text('RESIDENT NAME', margin + 3, currentY + 5.5);
              doc.text('UNIT / PROPERTY ADDRESS', margin + 42, currentY + 5.5);
              doc.text('STATUS', margin + 84, currentY + 5.5);
              doc.text('AMOUNT DEPOSITED', margin + 115, currentY + 5.5);
              doc.text('VERIFICATION / PAY CHANNEL DETAILS', margin + 138, currentY + 5.5);
              currentY += 8.3;
            }

            doc.setFillColor(255, 255, 255);
            doc.rect(margin, currentY, maxLineWidth, 9, 'F');

            doc.setLineWidth(0.15);
            doc.setDrawColor(240, 245, 240);
            doc.line(margin, currentY + 9, pageWidth - margin, currentY + 9);

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7.5);
            doc.setTextColor(45, 45, 42);
            const truncatedName = tenant.name && tenant.name.length > 20 ? tenant.name.substring(0, 18) + '...' : tenant.name;
            doc.text(truncatedName, margin + 3, currentY + 5.8);

            doc.setFont('helvetica', 'normal');
            const truncatedProp = property?.name && property.name.length > 22 ? property.name.substring(0, 20) + '...' : (property?.name || 'Unassigned');
            doc.text(truncatedProp, margin + 42, currentY + 5.8);

            doc.setFont('helvetica', 'bold');
            doc.setTextColor(16, 124, 65);
            doc.text('COMPLIANT / PAID', margin + 84, currentY + 5.8);

            doc.setFont('helvetica', 'normal');
            doc.setTextColor(45, 45, 42);
            const depositAmt = invoice?.paidAmount || invoice?.amount || lease?.rentAmount || property?.rentAmount || 0;
            doc.text(`Ksh ${depositAmt.toLocaleString()}`, margin + 115, currentY + 5.8);

            doc.setTextColor(122, 122, 110);
            doc.setFontSize(7);
            const detailText = `${(invoice?.paymentMethod || 'mpesa').toUpperCase()} | Ref: ${invoice?.paymentReference || 'VERIFIED'} | ${invoice?.paidAt || 'System'}`;
            doc.text(detailText.length > 34 ? detailText.substring(0, 32) + '...' : detailText, margin + 138, currentY + 5.8);

            currentY += 9;
          });
          currentY += 5;
        }
      }

      // ----------------------------------------------------
      // PRINT REGISTRY SECTION 3: EXPENSES OUTFLOW
      // ----------------------------------------------------
      if (includeExpenses) {
        if (currentY > pageHeight - 35) {
          doc.addPage();
          pageNumber++;
          drawHeader(pageNumber);
          currentY = 24;
        }

        doc.setFont('times', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(180, 83, 9);
        doc.text('OPERATIONAL PROPERTY OUTFLOW DISBURSEMENTS', margin, currentY);
        currentY += 4;

        doc.setLineWidth(0.4);
        doc.setDrawColor(180, 83, 9);
        doc.line(margin, currentY, pageWidth - margin, currentY);
        currentY += 6;

        // Table Header
        doc.setFillColor(254, 243, 199);
        doc.rect(margin, currentY, maxLineWidth, 8, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(146, 64, 14);
        
        doc.text('EXPENSE CATEGORY', margin + 3, currentY + 5.5);
        doc.text('ALLOCATED UNIT / PROPERTY', margin + 42, currentY + 5.5);
        doc.text('DATE LOGGED', margin + 84, currentY + 5.5);
        doc.text('AMOUNT DISBURSED', margin + 115, currentY + 5.5);
        doc.text('PURPOSE / DISBURSE TRANSACTION ID', margin + 138, currentY + 5.5);

        currentY += 8.3;

        // Rows
        if (filteredExpenses.length === 0) {
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(8);
          doc.setTextColor(110, 110, 110);
          doc.text('No operational expenses logged for selected parameters.', margin + 3, currentY + 6);
          currentY += 12;
        } else {
          filteredExpenses.forEach((exp) => {
            const prop = properties.find(p => p.id === exp.propertyId);
            
            if (currentY > pageHeight - 22) {
              doc.addPage();
              pageNumber++;
              drawHeader(pageNumber);
              currentY = 24;

              // Reprint Table header
              doc.setFillColor(254, 243, 199);
              doc.rect(margin, currentY, maxLineWidth, 8, 'F');
              doc.setFont('helvetica', 'bold');
              doc.setFontSize(7.5);
              doc.setTextColor(146, 64, 14);
              doc.text('EXPENSE CATEGORY', margin + 3, currentY + 5.5);
              doc.text('ALLOCATED UNIT / PROPERTY', margin + 42, currentY + 5.5);
              doc.text('DATE LOGGED', margin + 84, currentY + 5.5);
              doc.text('AMOUNT DISBURSED', margin + 115, currentY + 5.5);
              doc.text('PURPOSE / DISBURSE TRANSACTION ID', margin + 138, currentY + 5.5);
              currentY += 8.3;
            }

            doc.setFillColor(255, 255, 255);
            doc.rect(margin, currentY, maxLineWidth, 9, 'F');

            doc.setLineWidth(0.15);
            doc.setDrawColor(245, 245, 240);
            doc.line(margin, currentY + 9, pageWidth - margin, currentY + 9);

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7.5);
            doc.setTextColor(45, 45, 42);
            doc.text(exp.category.toUpperCase(), margin + 3, currentY + 5.8);

            doc.setFont('helvetica', 'normal');
            const truncatedProp = prop?.name && prop.name.length > 22 ? prop.name.substring(0, 20) + '...' : (prop?.name || 'All Estates');
            doc.text(truncatedProp, margin + 42, currentY + 5.8);

            doc.text(exp.date, margin + 84, currentY + 5.8);

            doc.setFont('helvetica', 'bold');
            doc.setTextColor(180, 83, 9);
            doc.text(`- Ksh ${exp.amount.toLocaleString()}`, margin + 115, currentY + 5.8);

            doc.setFont('helvetica', 'normal');
            doc.setTextColor(122, 122, 110);
            doc.setFontSize(7);
            const expPurpose = `${exp.description} [EXP-${exp.id.toUpperCase()}]`;
            doc.text(expPurpose.length > 34 ? expPurpose.substring(0, 32) + '...' : expPurpose, margin + 138, currentY + 5.8);

            currentY += 9;
          });
          currentY += 5;
        }
      }

      // Authorization signature area
      if (currentY > pageHeight - 35) {
        doc.addPage();
        pageNumber++;
        drawHeader(pageNumber);
        currentY = 24;
      }

      currentY += 10;
      doc.setDrawColor(230, 226, 211);
      doc.setLineWidth(0.4);
      doc.line(margin, currentY, pageWidth - margin, currentY);
      currentY += 5;

      doc.setFont('times', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(120, 120, 110);
      doc.text('Approved and certified by Homestead Pro Finance Operations Ledger, on behalf of managing property directors.', margin + 3, currentY);

      doc.setFont('helvetica', 'normal');
      doc.text(`Export Timestamp: ${new Date().toLocaleString()}`, pageWidth - margin - 60, currentY);

      // Save the generated document
      doc.save(`homestead_rent_tracker_${selectedMonth.replace(/\s+/g, '_').toLowerCase()}.pdf`);

    } catch (error) {
      console.error('Error compiling rent status report:', error);
      alert('Could not export report PDF: ' + (error instanceof Error ? error.message : String(error)));
    }
  };

  const handleDownloadCSV = () => {
    try {
      if (!includeIncome && !includeUnpaid && !includeExpenses) {
        alert('Please select at least one ledger report section (Income, Late Rent, or Expenses) to export to CSV.');
        return;
      }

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

      const propertyLabel = selectedPropertyId === 'all' ? 'All Managed Properties' : selectedProperty?.name || 'Selected Property';
      
      csvRows.push(['HOMESTEAD FINANCIAL LEDGER REPORT']);
      csvRows.push([`Month/Cycle:`, selectedMonth]);
      csvRows.push([`Date Range:`, `${startDate} to ${endDate}`]);
      csvRows.push([`Property Focus:`, propertyLabel]);
      csvRows.push([]); // blank line

      // Section 1: Rent Roster (Unpaid & Late Accounts)
      if (includeUnpaid) {
        csvRows.push(['--- RENT ROSTER (UNPAID & LATE ACCOUNTS) ---']);
        csvRows.push([
          'Tenant Name',
          'Email',
          'Phone',
          'Property',
          'Rent Due Date',
          'Month',
          'Expected Amount (Ksh)',
          'Status'
        ]);
        
        if (comparisonData.unpaidRecords.length === 0) {
          csvRows.push(['No pending rent records found in this range or property']);
        } else {
          comparisonData.unpaidRecords.forEach(({ tenant, property: prop, invoice, lease, rentPaidStatus }) => {
            const dueDaysStr = invoice?.dueDate || (tenant.rentDueDate ? `Day ${tenant.rentDueDate}` : '05');
            const amount = invoice?.amount || lease?.rentAmount || prop?.rentAmount || 0;
            csvRows.push([
              tenant.name,
              tenant.email,
              tenant.phone,
              prop?.name || 'N/A',
              dueDaysStr,
              invoice?.month || selectedMonth,
              String(amount),
              rentPaidStatus.toUpperCase()
            ]);
          });
        }
        csvRows.push([]); // blank line
      }

      // Section 2: Compliant List (Rent Paid Receiver)
      if (includeIncome) {
        csvRows.push(['--- COMPLIANT LIST (RENT PAID RECEIVER) ---']);
        csvRows.push([
          'Tenant Name',
          'Email',
          'Phone',
          'Property',
          'Verified/Paid Date',
          'Payment Method',
          'Payment Reference',
          'Paid Amount (Ksh)'
        ]);
        
        if (comparisonData.paidRecords.length === 0) {
          csvRows.push(['No received rent records found in this range or property']);
        } else {
          comparisonData.paidRecords.forEach(({ tenant, property: prop, invoice, lease }) => {
            const paidDate = invoice?.paidAt || 'System Verified';
            const pm = (invoice?.paymentMethod || 'mpesa').toUpperCase();
            const ref = invoice?.paymentReference || 'VERIFIED_AUTO';
            const amount = invoice?.paidAmount || invoice?.amount || lease?.rentAmount || prop?.rentAmount || 0;
            csvRows.push([
              tenant.name,
              tenant.email,
              tenant.phone,
              prop?.name || 'N/A',
              paidDate,
              pm,
              ref,
              String(amount)
            ]);
          });
        }
        csvRows.push([]); // blank line
      }

      // Section 3: Operating Expenses
      if (includeExpenses) {
        csvRows.push(['--- OPERATIONAL MAINTENANCE EXPENSES ---']);
        csvRows.push([
          'Date',
          'Category',
          'Property',
          'Description',
          'Outflow Amount (Ksh)'
        ]);
        
        if (filteredExpenses.length === 0) {
          csvRows.push(['No operational expenses found in this range or property']);
        } else {
          filteredExpenses.forEach(exp => {
            const propObject = properties.find(p => p.id === exp.propertyId);
            csvRows.push([
              exp.date,
              exp.category.toUpperCase(),
              propObject?.name || 'All/General Portfolio',
              exp.description,
              String(exp.amount)
            ]);
          });
        }
        csvRows.push([]); // blank line
      }

      // Section 4: Summary Stats
      csvRows.push(['--- ACCUMULATED LEDGER SUMMARY ---']);
      csvRows.push(['Total Active Leases Checked', String(comparisonData.totalTenantsCount)]);
      csvRows.push(['Compliant (Income Collected) (Ksh)', String(comparisonData.collectedRevenue)]);
      const pendingAmount = comparisonData.expectedRevenue - comparisonData.collectedRevenue;
      csvRows.push(['Pending Review (Unpaid) (Ksh)', String(pendingAmount)]);

      const totalOutflow = filteredExpenses.reduce((sum, exp) => sum + exp.amount, 0);
      csvRows.push(['Total Operating Outflows (Ksh)', String(totalOutflow)]);
      csvRows.push(['Remaining Ledger Balance (Ksh)', String(comparisonData.collectedRevenue - totalOutflow)]);

      // Compile content
      const csvString = csvRows.map(row => row.map(escapeCSV).join(',')).join('\n');

      // Create download link
      const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const fileName = `Homestead_Financials_${selectedMonth.replace(/\s+/g, '_')}_${startDate}_to_${endDate}.csv`;
      link.setAttribute('href', url);
      link.setAttribute('download', fileName);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error('Error generating CSV export:', error);
      alert('Could not export report CSV: ' + (error instanceof Error ? error.message : String(error)));
    }
  };

  const isCustomDateRangeActive = useMemo(() => {
    const defaultRange = getMonthDateRange(selectedMonth);
    return startDate !== defaultRange.start || endDate !== defaultRange.end;
  }, [startDate, endDate, selectedMonth]);

  return (
    <div className="space-y-6" id="rent-tracker-viewport">
      {/* Header and description banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-serif font-bold tracking-tight text-[#3E3E32]" id="rent-tracker-title">
            Rent Payment Status Tracker
          </h2>
          <p className="text-sm text-[#7A7A6E]">
            Check compliance and dispatch invoices, record manual collections, or send payment reminders.
          </p>
        </div>

        {/* Global Controls Grid */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Target Property Select Option */}
          <div className="flex items-center gap-2 bg-white px-3.5 py-1.5 rounded-xl border border-[#E6E2D3] shadow-xs">
            <Building2 className="h-4 w-4 text-[#5A5A40]" />
            <select
              value={selectedPropertyId}
              onChange={(e) => setSelectedPropertyId(e.target.value)}
              className="text-xs font-bold text-[#3E3E32] focus:outline-hidden bg-transparent border-none py-1 cursor-pointer"
              id="rent-tracker-property-select"
            >
              <option value="all">🏢 All Properties Catalog</option>
              {properties.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name.length > 32 ? p.name.substring(0, 30) + '...' : p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Target Month Select Option */}
          <div className="flex items-center gap-2 bg-white px-3.5 py-1.5 rounded-xl border border-[#E6E2D3] shadow-xs hover:border-[#5A5A40]/40 transition-colors">
            <CalendarDays className="h-4 w-4 text-[#5A5A40]" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="text-xs font-bold text-[#3E3E32] focus:outline-hidden bg-transparent border-none py-1 cursor-pointer"
              id="rent-tracker-month-select"
            >
              {availableMonths.map(m => (
                <option key={m} value={m}>🗓️ {m}</option>
              ))}
            </select>
          </div>

          {/* Custom Date Range Picker Component */}
          <div className="flex flex-wrap items-center gap-2.5 bg-white px-3.5 py-1.5 rounded-xl border border-[#E6E2D3] shadow-xs hover:border-[#5A5A40]/40 transition-colors" id="rent-tracker-date-range-container">
            <Clock className="h-4 w-4 text-[#5A5A40]" />
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-extrabold text-[#7A7A6E] uppercase tracking-wider">From:</span>
              <input
                type="date"
                value={startDate}
                min={getMonthDateRange(selectedMonth).start}
                max={getMonthDateRange(selectedMonth).end}
                onChange={(e) => {
                  const val = e.target.value;
                  setStartDate(val);
                  if (val > endDate) {
                    setEndDate(val);
                  }
                }}
                className="text-xs font-bold text-[#3E3E32] focus:outline-hidden bg-transparent border-none py-0.5 cursor-pointer max-w-[110px]"
                id="rent-tracker-start-date"
                title="Filter records starting from this date of the month"
              />
            </div>

            <div className="h-3 w-[1px] bg-[#E6E2D3]"></div>

            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-extrabold text-[#7A7A6E] uppercase tracking-wider">To:</span>
              <input
                type="date"
                value={endDate}
                min={getMonthDateRange(selectedMonth).start}
                max={getMonthDateRange(selectedMonth).end}
                onChange={(e) => {
                  const val = e.target.value;
                  setEndDate(val);
                  if (val < startDate) {
                    setStartDate(val);
                  }
                }}
                className="text-xs font-bold text-[#3E3E32] focus:outline-hidden bg-transparent border-none py-0.5 cursor-pointer max-w-[110px]"
                id="rent-tracker-end-date"
                title="Filter records up to this date of the month"
              />
            </div>
          </div>

          {/* Report Actions Group */}
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {exportUrl && (
              <a 
                href={exportUrl} 
                target="_blank" 
                rel="noopener noreferrer" 
                className="text-[11px] font-bold text-[#15803d] bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl hover:bg-emerald-100/50 transition-all flex items-center gap-1.5"
                title="View your recently created spreadsheet on Google Drive"
                id="view-sheets-report-link"
              >
                <span>🟢 Spreadsheet Ready</span>
              </a>
            )}

            {googleUser && (
              <button
                type="button"
                onClick={async () => {
                  if (confirm('Disconnect Google Sheets authentication?')) {
                    await logout();
                    setGoogleUser(null);
                    setGoogleToken(null);
                    setExportUrl(null);
                  }
                }}
                className="text-[10px] font-medium text-[#7A7A6E] hover:text-red-600 bg-transparent border-b border-dashed border-[#E6E2D3] cursor-pointer"
                title={`Logged in as ${googleUser.email}. Click to sign out.`}
                id="google-sheets-logout-btn"
              >
                Logout ({googleUser.email?.split('@')[0]})
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-white hover:bg-[#F5F5F0] border border-[#E6E2D3] rounded-xl text-xs font-bold text-[#5A5A40] shadow-2xs transition-all cursor-pointer"
              title="Print standard window report ledger"
              id="print-ledger-btn"
            >
              <Printer className="h-3.5 w-3.5" /> Print Report
            </button>
            <button
              type="button"
              onClick={handleDownloadPDF}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white rounded-xl text-xs font-bold shadow-2xs transition-all cursor-pointer"
              title="Generate and download customized lease accounting ledger report PDF"
              id="download-ledger-pdf-btn"
            >
              <Download className="h-3.5 w-3.5" /> Download PDF
            </button>

            <button
              type="button"
              onClick={handleDownloadCSV}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#475569] hover:bg-[#334155] text-white rounded-xl text-xs font-bold shadow-2xs transition-all cursor-pointer"
              title="Generate and download customized CSV spreadsheet of the filtered Rent Roster, Compliant List, and Operating Expenses"
              id="download-ledger-csv-btn"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Export CSV
            </button>

            <button
              type="button"
              onClick={handleExportGoogleSheets}
              disabled={isExportingSheets}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-2xs transition-all cursor-pointer ${
                isExportingSheets 
                  ? 'bg-emerald-800/60 text-emerald-200 cursor-not-allowed' 
                  : 'bg-[#107C41] hover:bg-[#0E6C38] text-white'
              }`}
              title="Export the filtered ledger sections directly to a beautiful live Google Spreadsheet"
              id="export-ledger-sheets-btn"
            >
              <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-2 10H7v-2h10v2zm0-4H7V7h10v2zm0 8H7v-2h10v2z"/>
              </svg>
              <span>{isExportingSheets ? (authStatusText || 'Exporting...') : 'Export to Sheets'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Target Property Context details bar (Only visible if specific property is chosen) */}
      {selectedProperty && (
        <div className="bg-[#FBFBF9] border border-[#E6E2D3] rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4 shadow-3xs transition-all animate-fadeIn" id="property-target-details-card">
          <img 
            referrerPolicy="no-referrer"
            src={selectedProperty.photoUrl} 
            alt="Property target context" 
            className="w-full sm:w-28 h-20 object-cover rounded-2xl border border-[#E6E2D3]"
          />
          <div className="flex-1 space-y-1 text-center sm:text-left">
            <span className="text-[9px] font-extrabold uppercase font-mono tracking-widest bg-[#5A5A40]/10 text-[#5A5A40] px-2.5 py-0.5 rounded-full">
              Active Focus Target
            </span>
            <h4 className="font-serif font-bold text-[#3E3E32] text-sm sm:text-base leading-tight">
              {selectedProperty.name}
            </h4>
            <p className="text-xxs font-semibold text-[#7A7A6E] font-mono leading-none">
              {selectedProperty.address}
            </p>
            <p className="text-xs text-[#7A7A6E] pt-1">
              Standard Expected Rent Rate: <strong className="text-[#3E3E32]">Ksh {selectedProperty.rentAmount.toLocaleString()}</strong>
            </p>
          </div>
          <div className="bg-white border border-[#E6E2D3] rounded-2xl px-5 py-3 text-center sm:text-right shrink-0">
            <span className="text-[9px] font-bold text-[#7A7A6E] uppercase tracking-wider block">Property Status</span>
            <span className={`text-xs font-bold uppercase tracking-wider ${
              selectedProperty.status === 'occupied' ? 'text-emerald-700' : 'text-amber-700'
            }`}>
              🏠 {selectedProperty.status}
            </span>
          </div>
        </div>
      )}

      {/* Rent Metric Overview Cards based on selection filter */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="rent-metrics-grid">
        {/* Total Tenants */}
        <div className="bg-white border border-[#E6E2D3] p-5 rounded-3xl shadow-xs space-y-2">
          <p className="text-[10px] font-bold text-[#7A7A6E] uppercase tracking-widest">Active Accounts</p>
          <div className="flex items-center justify-between">
            <h3 className="text-xl sm:text-2xl md:text-3xl font-serif font-bold text-[#3E3E32]">{comparisonData.totalTenantsCount}</h3>
            <div className="p-2.5 bg-[#F5F5F0] rounded-xl text-[#5A5A40]">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="text-xxs text-[#7A7A6E] font-medium">Matching criteria in selected month</p>
        </div>

        {/* Paid Rents */}
        <div className="bg-white border border-[#E6E2D3] p-5 rounded-3xl shadow-xs space-y-2">
          <p className="text-[10px] font-bold text-[#7A7A6E] uppercase tracking-widest text-[#5A5A40]">Paid Compliant</p>
          <div className="flex items-center justify-between">
            <h3 className="text-xl sm:text-2xl md:text-3xl font-serif font-bold text-emerald-700">{comparisonData.paidCount}</h3>
            <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <p className="text-xxs text-emerald-700 font-bold block">
            {comparisonData.totalTenantsCount > 0 
              ? `${Math.round((comparisonData.paidCount / comparisonData.totalTenantsCount) * 100)}% of matching accounts`
              : '0% compliance rating'}
          </p>
        </div>

        {/* Unpaid Overdue */}
        <div className="bg-white border border-[#E6E2D3] p-5 rounded-3xl shadow-xs space-y-2">
          <p className="text-[10px] font-bold text-[#7A7A6E] uppercase tracking-widest">Unpaid / Outstanding</p>
          <div className="flex items-center justify-between">
            <h3 className="text-xl sm:text-2xl md:text-3xl font-serif font-bold text-amber-700">{comparisonData.unpaidCount}</h3>
            <div className="p-2.5 bg-amber-50 text-amber-600 rounded-xl">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <p className="text-xxs text-amber-600 font-bold">
            {comparisonData.totalTenantsCount > 0 
              ? `${Math.round((comparisonData.unpaidCount / comparisonData.totalTenantsCount) * 100)}% pending review`
              : 'No pending accounts'}
          </p>
        </div>

        {/* Expected vs Collected Progress */}
        <div className="bg-white border border-[#E6E2D3] p-5 rounded-3xl shadow-xs space-y-2">
          <p className="text-[10px] font-bold text-[#7A7A6E] uppercase tracking-widest">Collection Yield</p>
          <div className="flex items-center justify-between">
            <h3 className="text-lg sm:text-xl font-mono font-bold text-[#5A5A40]">
              {comparisonData.collectionProgress}%
            </h3>
            <div className="p-2.5 bg-[#F5F5F0] rounded-xl text-[#3E3E32]">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
          
          <div className="space-y-1">
            <div className="flex justify-between text-[9px] text-[#7A7A6E] font-semibold">
              <span>Collected: Ksh {comparisonData.collectedRevenue.toLocaleString()}</span>
              <span>Goal: Ksh {comparisonData.expectedRevenue.toLocaleString()}</span>
            </div>
            {/* Visual Progress Bar */}
            <div className="w-full bg-[#F5F5F0] rounded-full h-1.5 overflow-hidden">
              <div 
                className="bg-[#5A5A40] h-1.5 rounded-full transition-all duration-500" 
                style={{ width: `${comparisonData.collectionProgress}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Dynamic View Multi-Toggle control deck */}
      <div className="bg-white border border-[#E6E2D3] p-5 rounded-3xl shadow-xs space-y-4 print:hidden" id="dynamic-roster-switcher">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div>
            <h4 className="text-xs font-bold text-[#3E3E32] uppercase tracking-wider flex items-center gap-1.5 font-sans">
              <Filter className="h-3.5 w-3.5 text-[#5A5A40]" /> Dynamic Ledger Stream Switcher
            </h4>
            <p className="text-[10px] text-[#7A7A6E] mt-0.5 font-semibold">
              Toggle any stream to instantly overlay or focus on specific lists. Choose dynamic side-by-side Columns Grid or single-focus Tabbed layout.
            </p>
          </div>
          {/* Quick preset states */}
          <div className="flex flex-wrap items-center gap-2.5 self-start xl:self-center">
            {/* Roster Layout Mode Selector */}
            <div className="flex items-center gap-0.5 bg-[#F5F5F0] p-1 rounded-xl border border-[#E6E2D3]">
              <button
                type="button"
                onClick={() => setRosterLayoutMode('grid')}
                className={`px-3 py-1.5 rounded-lg text-xxs font-extrabold tracking-wider uppercase transition-all duration-150 cursor-pointer ${
                  rosterLayoutMode === 'grid' 
                    ? 'bg-[#5A5A40] text-white shadow-xs' 
                    : 'text-[#7A7A6E] hover:text-[#3E3E32]'
                }`}
              >
                🔲 Columns
              </button>
              <button
                type="button"
                onClick={() => setRosterLayoutMode('tabs')}
                className={`px-3 py-1.5 rounded-lg text-xxs font-extrabold tracking-wider uppercase transition-all duration-150 cursor-pointer ${
                  rosterLayoutMode === 'tabs' 
                    ? 'bg-[#5A5A40] text-white shadow-xs' 
                    : 'text-[#7A7A6E] hover:text-[#3E3E32]'
                }`}
              >
                🗂️ Tabs
              </button>
            </div>

            {/* View Mode Toggle Switch */}
            <div className="flex items-center gap-0.5 bg-[#F5F5F0] p-1 rounded-xl border border-[#E6E2D3] mr-2">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-3 py-1.5 rounded-lg text-xxs font-extrabold tracking-wider uppercase transition-all duration-150 cursor-pointer ${
                  viewMode === 'list' 
                    ? 'bg-[#5A5A40] text-white shadow-xs' 
                    : 'text-[#7A7A6E] hover:text-[#3E3E32]'
                }`}
              >
                📋 List View
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`px-3 py-1.5 rounded-lg text-xxs font-extrabold tracking-wider uppercase transition-all duration-150 cursor-pointer ${
                  viewMode === 'cards' 
                    ? 'bg-[#5A5A40] text-white shadow-xs' 
                    : 'text-[#7A7A6E] hover:text-[#3E3E32]'
                }`}
              >
                🎴 Cards View
              </button>
            </div>

            <button
              onClick={() => {
                setIncludeUnpaid(true);
                setIncludeIncome(true);
                setIncludeExpenses(true);
              }}
              className="text-[10px] uppercase tracking-wider font-extrabold px-2.5 py-1.5 rounded-lg border border-[#E6E2D3] bg-[#F5F5F0] text-[#5A5A40] hover:bg-[#E6E2D3] transition-all cursor-pointer"
            >
              Show All List
            </button>
            <button
              onClick={() => {
                setIncludeUnpaid(false);
                setIncludeIncome(false);
                setIncludeExpenses(false);
              }}
              className="text-[10px] uppercase tracking-wider font-extrabold px-2.5 py-1.5 rounded-lg border border-rose-100 bg-rose-50/45 text-rose-700 hover:bg-rose-50 hover:text-rose-950 transition-all cursor-pointer"
            >
              Clear Stream
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Toggle Unpaid */}
          <button
            type="button"
            onClick={() => {
              if (rosterLayoutMode === 'tabs') {
                setActiveRosterTab('unpaid');
              } else {
                setIncludeUnpaid(!includeUnpaid);
              }
            }}
            className={`flex items-center justify-between p-4 rounded-2xl border-2 transition-all cursor-pointer text-left ${
              rosterLayoutMode === 'tabs'
                ? activeRosterTab === 'unpaid'
                  ? 'border-amber-400 bg-amber-50/20 shadow-2xs translate-y-[-1px]'
                  : 'border-[#E6E2D3] bg-white opacity-60 text-[#7A7A6E] hover:opacity-100 hover:border-amber-300'
                : includeUnpaid 
                  ? 'border-amber-300 bg-amber-50/15 shadow-2xs hover:border-amber-400' 
                  : 'border-[#E6E2D3] bg-white opacity-60 text-[#7A7A6E] hover:opacity-100 hover:border-[#5A5A40]/40'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl transition-colors ${
                rosterLayoutMode === 'tabs'
                  ? activeRosterTab === 'unpaid' ? 'bg-amber-100/70 text-amber-800' : 'bg-[#F5F5F0] text-[#7A7A6E]'
                  : includeUnpaid ? 'bg-amber-100/70 text-amber-800' : 'bg-[#F5F5F0] text-[#7A7A6E]'
              }`}>
                <AlertTriangle className="h-5 w-5 shrink-0" />
              </div>
              <div className="space-y-0.5">
                <span className={`text-xs font-bold block uppercase tracking-wide ${
                  rosterLayoutMode === 'tabs'
                    ? activeRosterTab === 'unpaid' ? 'text-amber-900' : 'text-[#7A7A6E]'
                    : includeUnpaid ? 'text-amber-900' : 'text-[#7A7A6E]'
                }`}>
                  Unpaid & Late Rent
                </span>
                <span className="text-[10px] text-[#7A7A6E] font-semibold">Covenants Roster</span>
              </div>
            </div>
            <div className="text-right flex flex-col items-end">
              <span className={`text-xs font-mono font-bold px-2.5 py-1 rounded-full ${
                rosterLayoutMode === 'tabs'
                  ? activeRosterTab === 'unpaid' ? 'bg-amber-100 text-amber-800' : 'bg-[#F5F5F0] text-[#7A7A6E]'
                  : includeUnpaid ? 'bg-amber-100/90 text-amber-800' : 'bg-[#F5F5F0] text-[#7A7A6E]'
              }`}>
                {comparisonData.unpaidCount}
              </span>
              <span className="text-[8px] font-bold uppercase tracking-wider text-[#7A7A6E] mt-1">{
                rosterLayoutMode === 'tabs'
                  ? activeRosterTab === 'unpaid' ? 'ACTIVE TAB' : 'CLICK TO VIEW'
                  : includeUnpaid ? 'ACTIVE' : 'MUTED'
              }</span>
            </div>
          </button>

          {/* Toggle Paid Compliance */}
          <button
            type="button"
            onClick={() => {
              if (rosterLayoutMode === 'tabs') {
                setActiveRosterTab('paid');
              } else {
                setIncludeIncome(!includeIncome);
              }
            }}
            className={`flex items-center justify-between p-4 rounded-2xl border-2 transition-all cursor-pointer text-left ${
              rosterLayoutMode === 'tabs'
                ? activeRosterTab === 'paid'
                  ? 'border-emerald-400 bg-emerald-50/20 shadow-2xs translate-y-[-1px]'
                  : 'border-[#E6E2D3] bg-white opacity-60 text-[#7A7A6E] hover:opacity-100 hover:border-emerald-300'
                : includeIncome 
                  ? 'border-emerald-300 bg-emerald-50/15 shadow-2xs hover:border-emerald-400' 
                  : 'border-[#E6E2D3] bg-white opacity-60 text-[#7A7A6E] hover:opacity-100 hover:border-[#5A5A40]/40'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl transition-colors ${
                rosterLayoutMode === 'tabs'
                  ? activeRosterTab === 'paid' ? 'bg-emerald-100/70 text-emerald-800' : 'bg-[#F5F5F0] text-[#7A7A6E]'
                  : includeIncome ? 'bg-emerald-100/70 text-emerald-800' : 'bg-[#F5F5F0] text-[#7A7A6E]'
              }`}>
                <CheckCircle2 className="h-5 w-5 shrink-0" />
              </div>
              <div className="space-y-0.5">
                <span className={`text-xs font-bold block uppercase tracking-wide ${
                  rosterLayoutMode === 'tabs'
                    ? activeRosterTab === 'paid' ? 'text-emerald-900 font-bold' : 'text-[#7A7A6E]'
                    : includeIncome ? 'text-emerald-900 font-bold' : 'text-[#7A7A6E]'
                }`}>
                  Paid Rent Compliant
                </span>
                <span className="text-[10px] text-[#7A7A6E] font-semibold">Inflow Ledger</span>
              </div>
            </div>
            <div className="text-right flex flex-col items-end">
              <span className={`text-xs font-mono font-bold px-2.5 py-1 rounded-full ${
                rosterLayoutMode === 'tabs'
                  ? activeRosterTab === 'paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-[#F5F5F0] text-[#7A7A6E]'
                  : includeIncome ? 'bg-emerald-100/90 text-emerald-800' : 'bg-[#F5F5F0] text-[#7A7A6E]'
              }`}>
                {comparisonData.paidCount}
              </span>
              <span className="text-[8px] font-bold uppercase tracking-wider text-[#7A7A6E] mt-1">{
                rosterLayoutMode === 'tabs'
                  ? activeRosterTab === 'paid' ? 'ACTIVE TAB' : 'CLICK TO VIEW'
                  : includeIncome ? 'ACTIVE' : 'MUTED'
              }</span>
            </div>
          </button>

          {/* Toggle Operating Expenses */}
          <button
            type="button"
            onClick={() => {
              if (rosterLayoutMode === 'tabs') {
                setActiveRosterTab('expenses');
              } else {
                setIncludeExpenses(!includeExpenses);
              }
            }}
            className={`flex items-center justify-between p-4 rounded-2xl border-2 transition-all cursor-pointer text-left ${
              rosterLayoutMode === 'tabs'
                ? activeRosterTab === 'expenses'
                  ? 'border-rose-300 bg-rose-50/20 shadow-2xs translate-y-[-1px]'
                  : 'border-[#E6E2D3] bg-white opacity-60 text-[#7A7A6E] hover:opacity-100'
                : includeExpenses 
                  ? 'border-rose-200 bg-rose-50/15 shadow-2xs hover:border-rose-300' 
                  : 'border-[#E6E2D3] bg-white opacity-60 text-[#7A7A6E] hover:opacity-100 hover:border-[#5A5A40]/40'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl transition-colors ${
                rosterLayoutMode === 'tabs'
                  ? activeRosterTab === 'expenses' ? 'bg-rose-100 text-rose-800' : 'bg-[#F5F5F0] text-[#7A7A6E]'
                  : includeExpenses ? 'bg-rose-100/70 text-rose-800' : 'bg-[#F5F5F0] text-[#7A7A6E]'
              }`}>
                <DollarSign className="h-5 w-5 shrink-0" />
              </div>
              <div className="space-y-0.5">
                <span className={`text-xs font-bold block uppercase tracking-wide ${
                  rosterLayoutMode === 'tabs'
                    ? activeRosterTab === 'expenses' ? 'text-rose-900 font-bold' : 'text-[#7A7A6E]'
                    : includeExpenses ? 'text-rose-900 font-bold' : 'text-[#7A7A6E]'
                }`}>
                  Operating Expenses
                </span>
                <span className="text-[10px] text-[#7A7A6E] font-semibold">Outflow Logs</span>
              </div>
            </div>
            <div className="text-right flex flex-col items-end">
              <span className={`text-xs font-mono font-bold px-2.5 py-1 rounded-full ${
                rosterLayoutMode === 'tabs'
                  ? activeRosterTab === 'expenses' ? 'bg-rose-100 text-rose-800' : 'bg-[#F5F5F0] text-[#7A7A6E]'
                  : includeExpenses ? 'bg-rose-100/95 text-rose-800' : 'bg-[#F5F5F0] text-[#7A7A6E]'
              }`}>
                {filteredExpenses.length}
              </span>
              <span className="text-[8px] font-bold uppercase tracking-wider text-[#7A7A6E] mt-1">{
                rosterLayoutMode === 'tabs'
                  ? activeRosterTab === 'expenses' ? 'ACTIVE TAB' : 'CLICK TO VIEW'
                  : includeExpenses ? 'ACTIVE' : 'MUTED'
              }</span>
            </div>
          </button>
        </div>
      </div>

      {isCustomDateRangeActive && (
        <div className="bg-amber-50/45 border-2 border-amber-200/50 p-4 rounded-3xl flex flex-col sm:flex-row items-center justify-between text-xs font-bold text-amber-800 gap-3 animate-fade-in print:hidden" id="active-day-filter-badge">
          <div className="flex items-center gap-2">
            <span className="text-base">🕒</span>
            <div>
              <p className="text-xs font-serif font-extrabold text-amber-900 uppercase tracking-wide">Dynamic Date Range Filter Active</p>
              <p className="text-[10px] text-[#7A7A6E] font-medium leading-normal mt-0.5">Showing records between <strong>{startDate}</strong> and <strong>{endDate}</strong> of <strong>{selectedMonth}</strong>.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const { start, end } = getMonthDateRange(selectedMonth);
              setStartDate(start);
              setEndDate(end);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-[10px] font-extrabold rounded-xl transition-all cursor-pointer uppercase tracking-wider shadow-3xs"
          >
            ❌ Show Full Month
          </button>
        </div>
      )}

      {/* Search Input Filter Panel */}
      <div className="bg-[#FBFBF9] border border-[#E6E2D3] p-4 rounded-3xl flex flex-col sm:flex-row items-center gap-3 print:hidden">
        <label className="text-xs font-bold text-[#7A7A6E] uppercase tracking-wider shrink-0 flex items-center gap-1">
          <Filter className="h-3.5 w-3.5 text-[#5A5A40]" /> Filter Records:
        </label>
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-[#7A7A6E]" />
          <input
            type="text"
            placeholder="Search matching residents by name, phone or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-[#E6E2D3] rounded-xl pl-10 pr-4 py-2 text-xs text-[#2D2D2A] focus:outline-hidden focus:border-[#5A5A40] transition-colors shadow-2xs"
          />
        </div>
      </div>

      {/* Main Split Interface Area */}
      <div 
        className={`grid grid-cols-1 ${
          rosterLayoutMode === 'tabs'
            ? 'lg:grid-cols-1'
            : ((includeIncome ? 1 : 0) + (includeUnpaid ? 1 : 0) + (includeExpenses ? 1 : 0) === 2 ? 'lg:grid-cols-2' : 
               (includeIncome ? 1 : 0) + (includeUnpaid ? 1 : 0) + (includeExpenses ? 1 : 0) >= 3 ? 'lg:grid-cols-3' : '')
        } gap-6`} 
        id="unpaid-vs-paid-split-areas"
      >
        
        {/* LEFT COLUMN: UNPAID & OVERDUE COVENANTS */}
        {(rosterLayoutMode === 'tabs' ? activeRosterTab === 'unpaid' : includeUnpaid) && (
          <div className="bg-white border border-[#E6E2D3] rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm" id="unpaid-tracker-cabinet">
          <div className="flex items-center justify-between border-b border-[#E6E2D3]/40 pb-3">
            <div className="flex items-center gap-2">
              <span className="p-1 px-2.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-50 text-amber-700 font-mono">
                PENDING
              </span>
              <h3 className="font-serif font-bold text-[#3E3E32] text-base">
                Unpaid & Late Rent Roster
              </h3>
            </div>
            <span className="text-xxs font-mono bg-[#F5F5F0] border border-[#E6E2D3] text-[#7A7A6E] px-2.5 py-1 rounded-full font-bold">
              {comparisonData.unpaidCount} unresolved
            </span>
          </div>

          <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
            {viewMode === 'list' ? (
              <div className="divide-y divide-[#E6E2D3]/40 bg-[#FBFBF9]/25 rounded-2xl border border-[#E6E2D3] p-1.5 shadow-2xs space-y-1">
                {comparisonData.unpaidRecords.map(({ tenant, property, invoice, lease, rentPaidStatus }) => {
                  const overdue = rentPaidStatus === 'overdue' || (invoice && invoice.status === 'overdue');
                  return (
                    <div 
                      key={tenant.id} 
                      className={`p-3 flex flex-col sm:flex-row sm:items-center justify-between text-xs hover:bg-[#F5F5F0]/50 rounded-xl transition-all ${
                        overdue ? 'bg-amber-50/15' : ''
                      }`}
                    >
                      <div className="space-y-1 min-w-0 pr-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-[#3E3E32] text-sm truncate">{tenant.name}</span>
                          <span className={`text-[8px] tracking-wider uppercase font-extrabold px-1.5 py-0.5 rounded-md font-mono ${overdue ? 'bg-rose-100 text-rose-800 animate-pulse' : 'bg-amber-100 text-amber-800'}`}>
                            {overdue ? 'Overdue' : 'Pending'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#7A7A6E] font-medium leading-none">
                          <span className="bg-[#E6E2D3]/40 px-2 py-0.5 rounded text-[#5A5A40] uppercase tracking-wide text-[9px] font-semibold">
                            Unit {property?.name || 'Unassigned'}
                          </span>
                          <span>•</span>
                          <span>Due: {invoice?.dueDate || `Every ${tenant.rentDueDate}th`}</span>
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 mt-2 sm:mt-0 pt-2 sm:pt-0 border-t sm:border-0 border-[#E6E2D3]/30">
                        <div className="text-left sm:text-right">
                          <span className="text-[9px] text-[#7A7A6E] uppercase block font-bold leading-none mb-0.5">Rent Balance</span>
                          <span className="font-mono font-bold text-sm text-[#2D2D2A]">
                            Ksh {(invoice?.amount || lease?.rentAmount || property?.rentAmount || 0).toLocaleString()}
                          </span>
                        </div>
                        <div className="flex gap-1.5 print:hidden">
                          {invoice && (
                            <button
                              type="button"
                              onClick={() => onSendRentReminder(invoice.id)}
                              className="p-2 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 transition-colors cursor-pointer"
                              title="Send Reminder Notice"
                            >
                              <Send className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {invoice && (
                            <button
                              type="button"
                              onClick={() => handleOpenPaymentLogger(invoice.id, invoice.amount)}
                              className="p-2 rounded-xl bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white transition-colors cursor-pointer"
                              title="Record Payment"
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {comparisonData.unpaidRecords.length === 0 && (
                  <div className="text-center py-10 text-[#7A7A6E]">
                    <CheckCircle2 className="h-6 w-6 text-emerald-600 mx-auto opacity-70 mb-1" />
                    <p className="font-serif font-bold text-xs text-[#3E3E32]">100% rent payment clearance!</p>
                  </div>
                )}
              </div>
            ) : (
              <>
                {comparisonData.unpaidRecords.map(({ tenant, property, invoice, lease, rentPaidStatus }) => {
                  const overdue = rentPaidStatus === 'overdue' || (invoice && invoice.status === 'overdue');

                  return (
                    <div 
                      key={tenant.id} 
                      className={`border p-4 rounded-2xl space-y-3 transition-all hover:shadow-xs hover:border-[#5A5A40]/40 ${
                        overdue ? 'bg-amber-50/10 border-amber-200/60' : 'bg-[#FBFBF9]/30 border-[#E6E2D3]'
                      }`}
                    >
                      {/* Tenant Basic Context Card */}
                      <div className="flex items-start justify-between">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <h4 className="font-serif font-bold text-[#3E3E32] text-sm">{tenant.name}</h4>
                            {overdue ? (
                              <span className="text-[8px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 font-mono animate-pulse">
                                🚨 Overdue
                              </span>
                            ) : (
                              <span className="text-[8px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-mono">
                                Pending
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-[#7A7A6E] font-medium">
                            Unit: <strong className="text-[#3E3E32]">{property?.name || 'Unassigned'}</strong>
                          </p>
                          <p className="text-[10px] text-[#7A7A6E] leading-tight">
                            Email: {tenant.email} | Tel: {tenant.phone}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-[9px] text-[#7A7A6E] uppercase block font-bold font-sans">Required Rent</span>
                          <strong className="text-sm font-mono text-[#2D2D2A]">
                            Ksh {(invoice?.amount || lease?.rentAmount || property?.rentAmount || 0).toLocaleString()}
                          </strong>
                        </div>
                      </div>

                      {/* Period specifics and info */}
                      <div className="bg-white/80 border border-[#E6E2D3]/40 rounded-xl p-2.5 text-xxs text-[#7A7A6E] grid grid-cols-2 gap-2" id={`unpaid-lease-summary-${tenant.id}`}>
                        <div>
                          <span className="font-bold block text-[9px] uppercase tracking-wider text-[#5A5A40]">Lease Agreement</span>
                          <span>Ends: {tenant.leaseEnd}</span>
                        </div>
                        <div>
                          <span className="font-bold block text-[9px] uppercase tracking-wider text-[#5A5A40]">Invoice Profile</span>
                          <span>Due Date: {invoice?.dueDate || `Every ${tenant.rentDueDate}th`}</span>
                        </div>
                      </div>

                      {/* Actions area inside card */}
                      <div className="pt-2 border-t border-[#E6E2D3]/40 flex items-center justify-between gap-2 print:hidden">
                        {invoice ? (
                          <button
                            type="button"
                            onClick={() => onSendRentReminder(invoice.id)}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-[10px] font-bold text-amber-800 transition-colors cursor-pointer"
                            title="Flag outstanding status and alert tenant via email"
                          >
                            <Send className="h-3 w-3" /> Send Reminder Notice
                          </button>
                        ) : (
                          <span className="text-[9px] text-amber-600 italic">No bill invoice created yet for tracking.</span>
                        )}

                        {invoice && (
                          <button
                            type="button"
                            onClick={() => handleOpenPaymentLogger(invoice.id, invoice.amount)}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white text-[10px] font-bold shadow-3xs transition-colors cursor-pointer"
                          >
                            <CreditCard className="h-3 w-3" /> Record Payment
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {comparisonData.unpaidRecords.length === 0 && (
                  <div className="text-center py-16 border border-dashed border-[#E6E2D3] rounded-2xl bg-[#FBFBF9]/30 text-[#7A7A6E] space-y-2">
                    <CheckCircle2 className="h-8 w-8 text-[#5A5A40] mx-auto opacity-70" />
                    <p className="font-serif font-bold text-sm text-[#3E3E32]">100% rent payment clearance!</p>
                    <p className="text-[10px] max-w-xs mx-auto">
                      All active residents for this target selection have completed their rent deposits.
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        )}

        {/* RIGHT COLUMN: PAID & COMPLIANT ACCOUNTS */}
        {(rosterLayoutMode === 'tabs' ? activeRosterTab === 'paid' : includeIncome) && (
          <div className="bg-white border border-[#E6E2D3] rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm" id="paid-tracker-cabinet">
          <div className="flex items-center justify-between border-b border-[#E6E2D3]/40 pb-3">
            <div className="flex items-center gap-2">
              <span className="p-1 px-2.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-50 text-emerald-700 font-mono">
                SOLVED
              </span>
              <h3 className="font-serif font-bold text-[#3E3E32] text-base">
                Paid Rent Compliant List
              </h3>
            </div>
            <span className="text-xxs font-mono bg-[#F5F5F0] border border-[#E6E2D3] text-[#7A7A6E] px-2.5 py-1 rounded-full font-bold">
              {comparisonData.paidCount} resolved
            </span>
          </div>

          <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
            {viewMode === 'list' ? (
              <div className="divide-y divide-[#E6E2D3]/40 bg-[#FBFBF9]/25 rounded-2xl border border-[#E6E2D3] p-1.5 shadow-2xs space-y-1">
                {comparisonData.paidRecords.map(({ tenant, property, invoice, lease }) => {
                  return (
                    <div 
                      key={tenant.id} 
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between text-xs hover:bg-[#F5F5F0]/50 rounded-xl transition-all"
                    >
                      <div className="space-y-1 min-w-0 pr-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-[#3E3E32] text-sm truncate">{tenant.name}</span>
                          <span className="text-[8px] tracking-wider uppercase font-extrabold px-1.5 py-0.5 rounded-md font-mono bg-emerald-100 text-emerald-800">
                            ✓ Paid
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#7A7A6E] font-medium leading-none">
                          <span className="bg-[#E6E2D3]/40 px-2 py-0.5 rounded text-[#5A5A40] uppercase tracking-wide text-[9px] font-semibold">
                            Unit {property?.name || 'Unassigned'}
                          </span>
                          <span>•</span>
                          <span>Verified: {invoice?.paidAt || 'Approved'} ({invoice?.paymentMethod || 'manual'})</span>
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 mt-2 sm:mt-0 pt-2 sm:pt-0 border-t sm:border-0 border-[#E6E2D3]/30">
                        <div className="text-left sm:text-right">
                          <span className="text-[9px] text-[#7A7A6E] uppercase block font-bold leading-none mb-0.5">Rent Cleared</span>
                          <span className="font-mono font-bold text-sm text-emerald-700">
                            Ksh {(invoice?.paidAmount || invoice?.amount || lease?.rentAmount || property?.rentAmount || 0).toLocaleString()}
                          </span>
                        </div>
                        {invoice?.paymentReference && (
                          <div className="text-right text-[9px] text-[#7A7A6E] font-mono leading-none bg-[#F5F5F0] border border-[#E6E2D3]/40 px-1.5 py-1 rounded">
                            Tx: {invoice.paymentReference}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                {comparisonData.paidRecords.length === 0 && (
                  <div className="text-center py-10 text-[#7A7A6E]">
                    <Clock className="h-6 w-6 text-[#7A7A6E]/50 mx-auto mb-1" />
                    <p className="font-serif font-bold text-xs text-[#3E3E32]">No paid rentals found</p>
                  </div>
                )}
              </div>
            ) : (
              <>
                {comparisonData.paidRecords.map(({ tenant, property, invoice, lease }) => {
                  return (
                    <div 
                      key={tenant.id} 
                      className="border border-[#E6E2D3] p-4 rounded-2xl space-y-3 bg-[#FBFBF9]/30 transition-all hover:shadow-xs"
                    >
                      {/* Basic Tenant context header */}
                      <div className="flex items-start justify-between">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <h4 className="font-serif font-bold text-[#3E3E32] text-sm">{tenant.name}</h4>
                            <span className="text-[8px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-mono">
                              ✓ Paid
                            </span>
                          </div>
                          <p className="text-[10px] text-[#7A7A6E] font-medium">
                            Unit: <strong className="text-[#3E3E32]">{property?.name || 'Unassigned'}</strong>
                          </p>
                          <p className="text-[10px] text-[#7A7A6E] leading-tight">
                            Email: {tenant.email} | Tel: {tenant.phone}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-[9px] text-[#7A7A6E] uppercase block font-bold font-sans">Settled Deposit</span>
                          <strong className="text-sm font-mono text-emerald-700">
                            Ksh {(invoice?.paidAmount || invoice?.amount || lease?.rentAmount || property?.rentAmount || 0).toLocaleString()}
                          </strong>
                        </div>
                      </div>

                      {/* Detailed receipt data box */}
                      <div className="bg-white/80 border border-emerald-100/50 rounded-xl p-2.5 text-xxs text-[#7A7A6E] space-y-1" id={`paid-context-${tenant.id}`}>
                        <div className="flex justify-between items-center text-[9px] font-extrabold uppercase text-[#5A5A40] tracking-wide border-b border-[#F5F5F0] pb-1">
                          <span>Receipt Metadata Record</span>
                          <span>Verified</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 pt-0.5 leading-relaxed">
                          <div>
                            <p>Payment Channel: <strong className="text-[#3E3E32] uppercase">{invoice?.paymentMethod || 'mpesa'}</strong></p>
                            <p>Date Verified: <strong className="text-[#2D2D2A]">{invoice?.paidAt || 'System Verified'}</strong></p>
                          </div>
                          <div className="text-right sm:text-left">
                            <p>Billing Month: <strong className="text-[#3E3E32]">{invoice?.month || selectedMonth}</strong></p>
                            <p className="text-xxs">Txn ID: <span className="font-mono bg-[#F5F5F0] px-1 text-xs select-all text-[#3E3E32]">{invoice?.paymentReference || 'PROYCD-2847'}</span></p>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {comparisonData.paidRecords.length === 0 && (
                  <div className="text-center py-16 border border-dashed border-[#E6E2D3] rounded-2xl bg-[#FBFBF9]/30 text-[#7A7A6E]">
                    <Clock className="h-8 w-8 text-[#7A7A6E]/50 mx-auto mb-2" />
                    <p className="font-serif font-bold text-sm text-[#3E3E32]">No paid rentals found</p>
                    <p className="text-[10px] max-w-xs mx-auto mt-1">
                      Active filter has not matching compliant rent deposits registered for this target parameter.
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        )}

        {/* NEW THIRD COLUMN: OPERATIONAL MAINTENANCE EXPENSES */}
        {(rosterLayoutMode === 'tabs' ? activeRosterTab === 'expenses' : includeExpenses) && (
          <div className="bg-white border border-[#E6E2D3] rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm" id="expenses-tracker-cabinet">
            <div className="flex items-center justify-between border-b border-[#E6E2D3]/40 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-1 px-2.5 rounded-full text-[10px] font-extrabold uppercase bg-rose-50 text-rose-700 font-mono">
                  EXPENSES
                </span>
                <h3 className="font-serif font-bold text-[#3E3E32] text-base">
                  Operating Expenses Log
                </h3>
              </div>
              <span className="text-xxs font-mono bg-[#F5F5F0] border border-[#E6E2D3] text-[#7A7A6E] px-2.5 py-1 rounded-full font-bold">
                {filteredExpenses.length} items
              </span>
            </div>

            <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
              {viewMode === 'list' ? (
                <div className="divide-y divide-[#E6E2D3]/40 bg-[#FBFBF9]/25 rounded-2xl border border-[#E6E2D3] p-1.5 shadow-2xs space-y-1">
                  {filteredExpenses.map((exp) => {
                    const prop = properties.find(p => p.id === exp.propertyId);
                    return (
                      <div 
                        key={exp.id} 
                        className="p-3 flex flex-col sm:flex-row sm:items-center justify-between text-xs hover:bg-[#F5F5F0]/50 rounded-xl transition-all"
                      >
                        <div className="space-y-1 min-w-0 pr-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-[#3E3E32] text-sm uppercase tracking-wide truncate">{exp.category}</span>
                            <span className="text-[8px] tracking-wider uppercase font-extrabold px-1.5 py-0.5 rounded-md font-mono bg-rose-100 text-rose-800">
                              Exp
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#7A7A6E] font-medium leading-none">
                            <span className="bg-[#E6E2D3]/40 px-2 py-0.5 rounded text-[#5A5A40] uppercase tracking-wide text-[9px] font-semibold">
                              {prop?.name || 'All Estates'}
                            </span>
                            <span>•</span>
                            <span className="truncate max-w-[120px] sm:max-w-[160px]">{exp.description}</span>
                            {exp.isRecurring && (
                              <span className="bg-[#5A5A40]/10 text-[#5A5A40] text-[8px] font-extrabold px-1.5 py-0.5 rounded">
                                🔁 RECURRING (DAY {exp.recurringDay})
                              </span>
                            )}
                            {exp.parentRecurringId && (
                              <span className="bg-blue-50 text-[#2c5282] border border-blue-100 text-[8px] font-bold px-1.5 py-0.5 rounded">
                                🔄 AUTO-REPEAT
                              </span>
                            )}
                          </div>
                        </div>
                        
                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 mt-2 sm:mt-0 pt-2 sm:pt-0 border-t sm:border-0 border-[#E6E2D3]/30">
                          <div className="text-left sm:text-right">
                            <span className="text-[9px] text-[#7A7A6E] uppercase block font-bold leading-none mb-0.5">{exp.date}</span>
                            <span className="font-mono font-bold text-sm text-rose-700">
                              - Ksh {exp.amount.toLocaleString()}
                            </span>
                          </div>
                          <div className="text-right text-[9px] text-[#7A7A6E] font-mono leading-none bg-[#F5F5F0] border border-[#E6E2D3]/40 px-1.5 py-1 rounded">
                            Ref: {exp.id.toUpperCase()}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {filteredExpenses.length === 0 && (
                    <div className="text-center py-10 text-[#7A7A6E]">
                      <DollarSign className="h-6 w-6 text-[#7A7A6E]/50 mx-auto mb-1 opacity-70" />
                      <p className="font-serif font-bold text-xs text-[#3E3E32]">No expenses logged</p>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {filteredExpenses.map((exp) => {
                    const prop = properties.find(p => p.id === exp.propertyId);
                    return (
                      <div 
                        key={exp.id} 
                        className="border border-[#E6E2D3] p-4 rounded-2xl space-y-3 bg-[#FBFBF9]/30 transition-all hover:shadow-xs"
                      >
                        <div className="flex items-start justify-between">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <h4 className="font-serif font-bold text-[#3E3E32] text-sm uppercase tracking-wide">{exp.category}</h4>
                              <span className="text-[8px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 font-mono">
                                Outflow
                              </span>
                            </div>
                            <p className="text-[10px] text-[#7A7A6E] font-medium">
                              Unit: <strong className="text-[#3E3E32]">{prop?.name || 'All Estates'}</strong>
                            </p>
                            <p className="text-[10px] text-[#7A7A6E] leading-tight flex-wrap break-words">
                              Desc: {exp.description}
                            </p>
                            {exp.isRecurring && (
                              <div className="mt-1">
                                <span className="bg-[#5A5A40]/10 text-[#5A5A40] text-[8px] font-extrabold px-1.5 py-0.5 rounded inline-block">
                                  🔁 RECURRING (DAY {exp.recurringDay})
                                </span>
                              </div>
                            )}
                            {exp.parentRecurringId && (
                              <div className="mt-1">
                                <span className="bg-blue-50 text-[#2c5282] border border-blue-100 text-[8px] font-bold px-1.5 py-0.5 rounded inline-block">
                                  🔄 AUTO-REPEAT
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="text-right shrink-0">
                            <span className="text-[9px] text-[#7A7A6E] uppercase block font-bold font-sans">Disbursed Amount</span>
                            <strong className="text-sm font-mono text-rose-700">
                              - Ksh {exp.amount.toLocaleString()}
                            </strong>
                          </div>
                        </div>

                        <div className="bg-white/80 border border-rose-100/50 rounded-xl p-2.5 text-xxs text-[#7A7A6E] space-y-1">
                          <div className="grid grid-cols-2 gap-2 pt-0.5 leading-relaxed">
                            <div>
                              <p>Transaction Date: <strong className="text-[#3E3E32]">{exp.date}</strong></p>
                            </div>
                            <div className="text-right font-mono">
                              <p>Ref: <strong className="text-[#3E3E32]">EXP-{exp.id.toUpperCase()}</strong></p>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {filteredExpenses.length === 0 && (
                    <div className="text-center py-16 border border-dashed border-[#E6E2D3] rounded-2xl bg-[#FBFBF9]/30 text-[#7A7A6E]">
                      <DollarSign className="h-8 w-8 text-[#7A7A6E]/50 mx-auto mb-2" />
                      <p className="font-serif font-bold text-sm text-[#3E3E32]">No expenses logged</p>
                      <p className="text-[10px] max-w-xs mx-auto mt-1">
                        No operating expenses logged under matches for this target period and criteria.
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {rosterLayoutMode === 'grid' && !includeIncome && !includeUnpaid && !includeExpenses && (
          <div className="col-span-full text-center py-20 bg-white border border-[#E6E2D3] rounded-3xl shadow-sm text-[#7A7A6E] space-y-3">
            <Filter className="h-10 w-10 mx-auto text-[#5A5A40]/40" />
            <h3 className="font-serif font-bold text-base text-[#3E3E32]">No active sections selected</h3>
            <p className="text-xs max-w-md mx-auto">
              Please check at least one of the Section checkmarks (Rent Income, Unpaid Rents, or Expenses) in the panel above to view, filter, or export the ledger.
            </p>
          </div>
        )}

      </div>

      {/* Manual payment logger dynamic modal dialogue (Portal simulation) */}
      {recordingPaymentInvoiceId && (
        <div className="fixed inset-0 bg-[#2D2D2A]/80 backdrop-blur-xs flex items-center justify-center p-4 z-54 select-none animate-fadeIn" id="manual-rent-pay-modal">
          <div className="bg-white border border-[#E6E2D3] rounded-3xl p-6 w-full max-w-md shadow-2xl relative space-y-5" onClick={(e) => e.stopPropagation()}>
            {/* Modal Heading */}
            <div className="space-y-1 border-b border-[#E6E2D3]/40 pb-3">
              <span className="text-[9px] font-mono font-bold uppercase tracking-widest text-[#5A5A40]">
                Ledger Operations Desk
              </span>
              <h3 className="text-lg font-serif font-bold text-[#3E3E32]">
                Log Manual Rent Collection
              </h3>
              <p className="text-xxs text-[#7A7A6E]">
                Reconcile physical check, cash payments or fast M-Pesa receipts.
              </p>
            </div>

            {/* Quick Logging Form */}
            <form onSubmit={handleSavePaymentLog} className="space-y-4">
              {/* Payment Amount */}
              <div className="space-y-1">
                <label className="block text-[#7A7A6E] uppercase tracking-wide text-[10px] font-bold">
                  Received Amount (Ksh)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-[#7A7A6E] text-xs font-bold font-mono">Ksh</span>
                  <input 
                    type="number"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    required
                    className="w-full bg-[#F5F5F0]/50 border border-[#E6E2D3] focus:border-[#5A5A40] focus:outline-hidden py-2 pl-11 pr-4 rounded-xl text-xs font-bold text-[#3E3E32] font-mono"
                  />
                </div>
              </div>

              {/* Payment Method Option Selector */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1 col-span-2">
                  <label className="block text-[#7A7A6E] uppercase tracking-wide text-[10px] font-bold">
                    Payment channel channel
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className="w-full bg-[#F5F5F0]/50 border border-[#E6E2D3] focus:border-[#5A5A40] focus:outline-hidden py-2 px-3 rounded-xl text-xs font-bold text-[#3E3E32]"
                  >
                    <option value="mpesa">📲 M-Pesa Mobile Money</option>
                    <option value="bank_transfer">🏦 Direct Commercial Bank Transfer</option>
                    <option value="cash">💵 Manual Cash Handover</option>
                    <option value="stripe">💳 Stripe Online Gateway</option>
                    <option value="paypal">💳 PayPal Account Transfer</option>
                  </select>
                </div>
              </div>

              {/* Reference Check */}
              <div className="space-y-1">
                <label className="block text-[#7A7A6E] uppercase tracking-wide text-[10px] font-bold">
                  External Receipt Reference / Slip ID
                </label>
                <input 
                  type="text"
                  placeholder="e.g. QFR89DSKJ2 or Check #104"
                  value={refCode}
                  onChange={(e) => setRefCode(e.target.value)}
                  required
                  className="w-full bg-[#F5F5F0]/50 border border-[#E6E2D3] focus:border-[#5A5A40] focus:outline-hidden py-2 px-3.5 rounded-xl text-xs font-bold text-[#3E3E32] font-mono uppercase"
                />
              </div>

              {/* Controls */}
              <div className="pt-2 flex items-center justify-end gap-3 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setRecordingPaymentInvoiceId(null)}
                  className="px-4 py-2 bg-white border border-[#E6E2D3] text-[#7A7A6E] hover:bg-[#F5F5F0] rounded-xl transition-colors cursor-pointer"
                >
                  Discard
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4_5 py-2.5 bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white rounded-xl shadow-xs transition-colors cursor-pointer text-xs"
                >
                  <Check className="h-4 w-4" /> Finalize Collection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
