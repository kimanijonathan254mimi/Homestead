import React, { useState, useMemo, useEffect } from 'react';
import { Tenant, Property, ManualRentReceipt } from '../types';
import { 
  Receipt, 
  Plus, 
  X, 
  Calendar, 
  DollarSign, 
  Check, 
  Clock, 
  Trash2,
  FileText,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Printer,
  Download,
  FileSpreadsheet,
  LogOut,
  FileDown
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { initAuth, googleSignIn, exportManualReceiptsToGoogleSheets, logout } from '../googleSheetsService';
import { User } from 'firebase/auth';

interface ManualRentSectionProps {
  tenants: Tenant[];
  properties: Property[];
  manualReceipts: ManualRentReceipt[];
  onAddReceipt: (receipt: ManualRentReceipt) => void;
  onDeleteReceipt: (id: string) => void;
  onPostAsInvoicePaid?: (tenantId: string, amount: number, paymentMethod: 'mpesa' | 'cash' | 'bank_transfer', comment: string) => void;
}

export default function ManualRentSection({
  tenants,
  properties,
  manualReceipts,
  onAddReceipt,
  onDeleteReceipt,
  onPostAsInvoicePaid
}: ManualRentSectionProps) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');

  // Form States
  const [selectedTenantId, setSelectedTenantId] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [receivedDate, setReceivedDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState<'mpesa' | 'cash' | 'bank_transfer'>('mpesa');
  const [receiptBookNumber, setReceiptBookNumber] = useState('');
  const [receiptPageNumber, setReceiptPageNumber] = useState('');
  const [comment, setComment] = useState('');
  const [alsoUpdateTenantStatus, setAlsoUpdateTenantStatus] = useState(true);

  // Google Sheets integration state
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [isExportingSheets, setIsExportingSheets] = useState(false);
  const [authStatusText, setAuthStatusText] = useState('');
  const [exportUrl, setExportUrl] = useState<string | null>(null);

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
    return () => unsubscribe();
  }, []);

  const handleGoogleSheetsExport = async () => {
    try {
      const confirmed = window.confirm(
        `Export entire manual receipts roster to Google Sheets?\n\nThis will compile ${filteredReceipts.length} matching manual payment receipts into a new Google Spreadsheet on your Google Drive account.`
      );
      if (!confirmed) return;

      let activeToken = googleToken;
      let activeUser = googleUser;

      if (!activeToken || !activeUser) {
        setAuthStatusText('Launching authorization popup...');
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
      setAuthStatusText('Generating Spreadsheet...');

      const sheetUrl = await exportManualReceiptsToGoogleSheets({
        receipts: filteredReceipts,
        tenants,
        properties,
        accessToken: activeToken,
      });

      setIsExportingSheets(false);
      setAuthStatusText('');
      setExportUrl(sheetUrl);

      alert(`Manual Rent Receipts Spreadsheet generated successfully on Google Drive!\nLoaded ${filteredReceipts.length} successful items.`);
      window.open(sheetUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      console.error('Failed to export ledger to sheets:', err);
      alert(`Google Sheets export failed: ${err.message || err}`);
      setIsExportingSheets(false);
      setAuthStatusText('');
    }
  };

  const handleSheetsLogout = async () => {
    if (confirm('Sign out of Google Sheets integration?')) {
      await logout();
      setGoogleUser(null);
      setGoogleToken(null);
      setExportUrl(null);
    }
  };

  const handleExportListPDF = () => {
    try {
      if (filteredReceipts.length === 0) {
        alert('No manual receipts available matching current query.');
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
      let currentY = 20;
      let pageNum = 1;

      const drawHeader = (pNum: number) => {
        doc.setFillColor(90, 90, 64);
        doc.rect(0, 0, pageWidth, 5, 'F');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(122, 122, 110);
        doc.text('HOMESTEAD PRO LANDLORD SUITE', margin, 12);
        doc.setFont('helvetica', 'normal');
        doc.text('MANUAL RENT RECEIPTS ARCHIVE LEDGER', pageWidth - margin - 72, 12);

        doc.setDrawColor(230, 226, 211);
        doc.setLineWidth(0.3);
        doc.line(margin, 15, pageWidth - margin, 15);

        // Footer block
        doc.setFontSize(7.5);
        doc.setTextColor(150, 150, 140);
        doc.text(
          `Generated: ${new Date().toLocaleDateString()} | Total Ledger Log: Ksh ${totalReceived.toLocaleString()}`,
          margin,
          pageHeight - 10
        );
        doc.text(`Page ${pNum}`, pageWidth - margin - 15, pageHeight - 10);
      };

      drawHeader(pageNum);
      currentY = 25;

      doc.setFont('times', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(45, 45, 42);
      doc.text('MANUAL RENT RECEIPT ROSTER DIRECTORY', margin, currentY);
      currentY += 6;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(120, 120, 110);
      doc.text(`Query Filter Mode: [${paymentFilter.toUpperCase()}] | Search Term: "${searchQuery || 'None'}"`, margin, currentY);
      currentY += 5;

      doc.text(`Records Exported: ${filteredReceipts.length} | Combined Sum: Ksh ${filteredReceipts.reduce((sum, r) => sum + r.amount, 0).toLocaleString()}`, margin, currentY);
      currentY += 8;

      // Table Header Block
      doc.setFillColor(245, 245, 240);
      doc.rect(margin, currentY, pageWidth - (margin * 2), 8, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(45, 45, 42);
      doc.text('ID / CREATED', margin + 2, currentY + 5.5);
      doc.text('RESIDENT CLIENT', margin + 30, currentY + 5.5);
      doc.text('UNIT ESTATE', margin + 68, currentY + 5.5);
      doc.text('AMOUNT TENDERED', margin + 98, currentY + 5.5);
      doc.text('DATE PAID', margin + 128, currentY + 5.5);
      doc.text('MODE', margin + 158, currentY + 5.5);
      currentY += 8;

      doc.setDrawColor(200, 200, 190);
      doc.line(margin, currentY, pageWidth - margin, currentY);

      filteredReceipts.forEach((rcpt) => {
        if (currentY > pageHeight - 25) {
          doc.addPage();
          pageNum++;
          drawHeader(pageNum);
          currentY = 25;

          // Redraw Table Header on new page
          doc.setFillColor(245, 245, 240);
          doc.rect(margin, currentY, pageWidth - (margin * 2), 8, 'F');

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.setTextColor(45, 45, 42);
          doc.text('ID / CREATED', margin + 2, currentY + 5.5);
          doc.text('RESIDENT CLIENT', margin + 30, currentY + 5.5);
          doc.text('UNIT ESTATE', margin + 68, currentY + 5.5);
          doc.text('AMOUNT TENDERED', margin + 98, currentY + 5.5);
          doc.text('DATE PAID', margin + 128, currentY + 5.5);
          doc.text('MODE', margin + 158, currentY + 5.5);
          currentY += 8;

          doc.line(margin, currentY, pageWidth - margin, currentY);
        }

        const tenant = tenants.find(t => t.id === rcpt.tenantId);
        const prop = properties.find(p => p.id === rcpt.propertyId);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(45, 45, 42);

        doc.text(rcpt.id.toUpperCase(), margin + 2, currentY + 4.5);
        doc.setFontSize(6.5);
        doc.setTextColor(130, 130, 120);
        doc.text(rcpt.createdAt ? new Date(rcpt.createdAt).toLocaleDateString() : '--', margin + 2, currentY + 8);
        doc.setFontSize(7.5);
        doc.setTextColor(45, 45, 42);

        doc.text(tenant?.name || 'N/A', margin + 30, currentY + 5.5);
        doc.text(prop?.name || 'All Estates', margin + 68, currentY + 5.5);

        doc.setFont('helvetica', 'bold');
        doc.text(`Ksh ${rcpt.amount.toLocaleString()}`, margin + 98, currentY + 5.5);
        doc.setFont('helvetica', 'normal');

        doc.text(rcpt.receivedDate, margin + 128, currentY + 5.5);
        doc.text((rcpt.paymentMethod || 'mpesa').toUpperCase(), margin + 158, currentY + 5.5);

        if (rcpt.receiptBookNumber || rcpt.receiptPageNumber) {
          doc.setFontSize(6.5);
          doc.setTextColor(90, 90, 64);
          doc.text(`Book ${rcpt.receiptBookNumber || '-'} | Page ${rcpt.receiptPageNumber || '-'}`, margin + 30, currentY + 9.5);
          currentY += 3.5;
        }

        currentY += 8.5;
        doc.setDrawColor(240, 240, 235);
        doc.line(margin, currentY, pageWidth - margin, currentY);
      });

      doc.save(`Homestead_Receipts_Roster_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (e: any) {
      console.error('Failed to export lists PDF:', e);
      alert(`Receipt list PDF export action failed: ${e.message || e}`);
    }
  };

  const handleDownloadIndividualReceiptPDF = (rcpt: ManualRentReceipt) => {
    try {
      const tenant = tenants.find(t => t.id === rcpt.tenantId);
      const prop = properties.find(p => p.id === rcpt.propertyId);

      const doc = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a5',
      });

      const pageWidth = 148;
      const pageHeight = 210;
      const margin = 12;

      doc.setFillColor(90, 90, 64);
      doc.rect(0, 0, pageWidth, 26, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('times', 'bold');
      doc.setFontSize(13);
      doc.text('HOMESTEAD PRO LANDLORD SUITE', margin, 11);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text('Integrated Property Assets & Finance Verification Registry', margin, 17);
      doc.text(`ID: ${rcpt.id.toUpperCase()}`, pageWidth - margin - 32, 11);
      doc.text(`Date: ${new Date(rcpt.createdAt).toLocaleDateString()}`, pageWidth - margin - 32, 17);

      doc.setFont('times', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(45, 45, 42);
      doc.text('MANUAL RENT PAYMENT RECEIPT', margin, 40);

      doc.setLineDashPattern([1.5, 1], 0);
      doc.setDrawColor(180, 180, 170);
      doc.line(margin, 43, pageWidth - margin, 43);
      doc.setLineDashPattern([], 0);

      let rY = 52;
      const addRow = (lbl: string, val: string) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.text(lbl, margin, rY);
        doc.setFont('helvetica', 'normal');
        doc.text(val, margin + 42, rY);
        rY += 8;
      };

      addRow('Received From (Resident):', tenant?.name || 'N/A');
      addRow('Assigned Unit / Address:', prop ? `${prop.name} (${prop.address})` : 'Unassigned Unit');
      addRow('Receipt Payment Mode:', (rcpt.paymentMethod || 'mpesa').toUpperCase());

      if (rcpt.receiptBookNumber || rcpt.receiptPageNumber) {
        addRow('Assigned Book / Page Info:', `Book ${rcpt.receiptBookNumber || '-'} | Page ${rcpt.receiptPageNumber || '-'}`);
      }

      addRow('Date Fully Tendered:', rcpt.receivedDate);

      if (rcpt.comment) {
        addRow('Internal References Comment:', rcpt.comment);
      }

      rY += 3;
      doc.setFillColor(245, 245, 240);
      doc.rect(margin, rY, pageWidth - (margin * 2), 14, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(90, 90, 64);
      doc.text('AMOUNT RECEIVED IN FULL:', margin + 5, rY + 8.5);

      doc.setFont('times', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(45, 45, 42);
      doc.text(`Ksh ${rcpt.amount.toLocaleString()}/=`, margin + 62, rY + 8.5);

      rY += 26;
      doc.setFont('times', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(110, 110, 100);
      doc.text('This receipt acts as validated proof of payment in Homestead Pro bookkeeping directories.', margin, rY);

      doc.setDrawColor(200, 200, 190);
      doc.line(pageWidth - margin - 38, rY, pageWidth - margin, rY);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.text('Representative Signature', pageWidth - margin - 34, rY + 4);

      doc.setDrawColor(90, 90, 64);
      doc.circle(pageWidth - margin - 18, rY - 14, 7);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(4.5);
      doc.text('APPROVED', pageWidth - margin - 24.5, rY - 14.5);
      doc.text('HOMESTEAD', pageWidth - margin - 25.5, rY - 11.5);

      doc.save(`Receipt_Voucher_${rcpt.id}.pdf`);
    } catch (e: any) {
      console.error('Failed to download manual receipt voucher:', e);
      alert(`Receipt download action failed: ${e.message || e}`);
    }
  };

  const handlePrintRoster = () => {
    window.print();
  };

  // Auto-fill rent when tenant is selected
  const handleTenantChange = (tenantId: string) => {
    setSelectedTenantId(tenantId);
    if (!tenantId) {
      setAmountInput('');
      return;
    }
    const tenant = tenants.find(t => t.id === tenantId);
    if (tenant) {
      const prop = properties.find(p => p.id === tenant.propertyId);
      if (prop) {
        setAmountInput(prop.rentAmount.toString());
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenantId || !amountInput || !receivedDate) {
      alert('Please fill out all required fields: Tenant, Rent Amount, and Date Received.');
      return;
    }

    const tenant = tenants.find(t => t.id === selectedTenantId);
    const amount = parseFloat(amountInput);
    if (isNaN(amount) || amount <= 0) {
      alert('Please enter a valid positive rent amount.');
      return;
    }

    const newReceipt: ManualRentReceipt = {
      id: `rcpt-${Date.now()}`,
      tenantId: selectedTenantId,
      propertyId: tenant ? tenant.propertyId : '',
      amount: amount,
      receivedDate: receivedDate,
      paymentMethod: paymentMethod,
      comment: comment,
      createdAt: new Date().toISOString(),
      receiptBookNumber: receiptBookNumber.trim() || undefined,
      receiptPageNumber: receiptPageNumber.trim() || undefined
    };

    onAddReceipt(newReceipt);

    // Coordinate with invoices if chosen
    if (alsoUpdateTenantStatus && tenant && onPostAsInvoicePaid) {
      const fullCommentWithBookPage = [
        comment,
        receiptBookNumber ? `Book: ${receiptBookNumber}` : '',
        receiptPageNumber ? `Page: ${receiptPageNumber}` : ''
      ].filter(Boolean).join(' | ');
      onPostAsInvoicePaid(selectedTenantId, amount, paymentMethod, fullCommentWithBookPage);
    }

    // Reset Form
    setSelectedTenantId('');
    setAmountInput('');
    setReceivedDate(new Date().toISOString().split('T')[0]);
    setPaymentMethod('mpesa');
    setReceiptBookNumber('');
    setReceiptPageNumber('');
    setComment('');
    setAlsoUpdateTenantStatus(true);
    setIsFormOpen(false);

    alert('Manual rent payment logged successfully and synced with ledger accounts!');
  };

  // Memoized stats
  const totalReceived = useMemo(() => {
    return manualReceipts.reduce((sum, r) => sum + r.amount, 0);
  }, [manualReceipts]);

  const mpesaTotal = useMemo(() => {
    return manualReceipts.filter(r => r.paymentMethod === 'mpesa').reduce((sum, r) => sum + r.amount, 0);
  }, [manualReceipts]);

  const cashTotal = useMemo(() => {
    return manualReceipts.filter(r => r.paymentMethod === 'cash').reduce((sum, r) => sum + r.amount, 0);
  }, [manualReceipts]);

  const bankTotal = useMemo(() => {
    return manualReceipts.filter(r => r.paymentMethod === 'bank_transfer').reduce((sum, r) => sum + r.amount, 0);
  }, [manualReceipts]);

  // Filtered receipts list
  const filteredReceipts = useMemo(() => {
    return manualReceipts.filter(r => {
      const matchesSearch = searchQuery === '' || (() => {
        const tenant = tenants.find(t => t.id === r.tenantId);
        const prop = properties.find(p => p.id === r.propertyId);
        const tenantName = tenant?.name?.toLowerCase() || '';
        const propName = prop?.name?.toLowerCase() || '';
        const commentText = r.comment?.toLowerCase() || '';
        const searchLower = searchQuery.toLowerCase();
        return tenantName.includes(searchLower) || propName.includes(searchLower) || commentText.includes(searchLower);
      })();

      const matchesPayment = paymentFilter === 'all' || r.paymentMethod === paymentFilter;

      return matchesSearch && matchesPayment;
    });
  }, [manualReceipts, searchQuery, paymentFilter, tenants, properties]);

  return (
    <div className="space-y-6" id="manual-rent-section-desk">
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-serif font-bold tracking-tight text-[#3E3E32]">Manual Rent Receipts List</h2>
          <p className="text-sm text-[#7A7A6E]">Record physical cash, check, bank transfers, or walk-in M-Pesa payments from residents.</p>
        </div>
        <button
          onClick={() => setIsFormOpen(true)}
          className="flex items-center gap-1.5 px-4.5 py-2.5 bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white rounded-xl text-sm font-bold shadow-sm transition-all self-start sm:self-auto cursor-pointer"
          id="btn-trigger-manual-form"
        >
          <Plus className="h-4 w-4" /> Logger Rent Collection
        </button>
      </div>

      {/* Aggregated Statistical Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="manual-receipts-dashboard-kpis">
        <div className="bg-white p-5 rounded-3xl border border-[#E6E2D3] shadow-sm">
          <p className="text-[10px] font-bold text-[#7A7A6E] uppercase tracking-wider">Total Manual Entries</p>
          <h3 className="text-2xl font-serif font-bold text-[#3E3E32] mt-1">
            Ksh {totalReceived.toLocaleString()}
          </h3>
          <span className="text-[10px] font-semibold text-[#5A5A40] block mt-0.5">{manualReceipts.length} successful receipts</span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-[#E6E2D3] shadow-sm flex items-start justify-between">
          <div>
            <p className="text-[10px] font-bold text-[#7A7A6E] uppercase tracking-wider">M-PESA WALLET</p>
            <h4 className="text-xl font-serif font-bold text-[#34a853] mt-1">
              Ksh {mpesaTotal.toLocaleString()}
            </h4>
            <span className="text-[9px] text-[#7A7A6E] font-medium block mt-0.5">
              {manualReceipts.filter(r => r.paymentMethod === 'mpesa').length} logs
            </span>
          </div>
          <span className="h-2 w-2 rounded-full bg-[#34a853] mt-1.5" />
        </div>

        <div className="bg-white p-5 rounded-3xl border border-[#E6E2D3] shadow-sm flex items-start justify-between">
          <div>
            <p className="text-[10px] font-bold text-[#7A7A6E] uppercase tracking-wider">PHYSICAL CASH</p>
            <h4 className="text-xl font-serif font-bold text-[#e67e22] mt-1">
              Ksh {cashTotal.toLocaleString()}
            </h4>
            <span className="text-[9px] text-[#7A7A6E] font-medium block mt-0.5">
              {manualReceipts.filter(r => r.paymentMethod === 'cash').length} logs
            </span>
          </div>
          <span className="h-2 w-2 rounded-full bg-[#e67e22] mt-1.5" />
        </div>

        <div className="bg-white p-5 rounded-3xl border border-[#E6E2D3] shadow-sm flex items-start justify-between">
          <div>
            <p className="text-[10px] font-bold text-[#7A7A6E] uppercase tracking-wider">BANK TRANSFER</p>
            <h4 className="text-xl font-serif font-bold text-[#1a73e8] mt-1">
              Ksh {bankTotal.toLocaleString()}
            </h4>
            <span className="text-[9px] text-[#7A7A6E] font-medium block mt-0.5">
              {manualReceipts.filter(r => r.paymentMethod === 'bank_transfer').length} logs
            </span>
          </div>
          <span className="h-2 w-2 rounded-full bg-[#1a73e8] mt-1.5" />
        </div>
      </div>

      {/* Dynamic Action & Export Panel */}
      <div className="bg-[#FBFBF9] border border-[#E6E2D3] p-4.5 rounded-3xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-3xs print:hidden" id="manual-receipts-actions-deck">
        <div className="space-y-0.5">
          <h4 className="text-xs font-serif font-bold text-[#3E3E32] uppercase tracking-wide">Export & Action Desk</h4>
          <p className="text-xxs text-[#7A7A6E]">Download the filtered list, generate a spreadsheet dynamically, or format the page for a physical printout.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Print button */}
          <button
            onClick={handlePrintRoster}
            className="flex items-center gap-1.5 px-3.5 py-2.5 bg-white border border-[#E6E2D3] hover:border-[#7A7A6E] hover:bg-[#F5F5F0] text-[#3E3E32] rounded-xl text-xs font-bold transition-all cursor-pointer"
            id="btn-print-manual-receipts"
            title="Open standard browser printer layouts"
          >
            <Printer className="h-4 w-4 text-[#5A5A40]" />
            Print List
          </button>

          {/* Download PDF button */}
          <button
            onClick={handleExportListPDF}
            className="flex items-center gap-1.5 px-3.5 py-2.5 bg-white border border-[#E6E2D3] hover:border-[#7A7A6E] hover:bg-[#F5F5F0] text-[#3E3E32] rounded-xl text-xs font-bold transition-all cursor-pointer"
            id="btn-pdf-manual-receipts"
            title="Download the current filtered list as a styled PDF file"
          >
            <Download className="h-4 w-4 text-[#5A5A40]" />
            Download PDF
          </button>

          {/* Google Sheets button */}
          <div className="flex items-center gap-1">
            <button
              onClick={handleGoogleSheetsExport}
              disabled={isExportingSheets}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer ${
                isExportingSheets 
                  ? 'bg-emerald-600/60 cursor-not-allowed' 
                  : 'bg-emerald-600 hover:bg-emerald-600/90'
              }`}
              id="export-manual-sheets-btn"
              title="Compile and upload this receipts ledger to your Google Drive Google Sheets account"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {isExportingSheets ? 'Generating Grid...' : 'Export Google Sheets'}
            </button>

            {googleUser && (
              <button
                onClick={handleSheetsLogout}
                className="p-2 text-[#7A7A6E] hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                title={`Logged in as ${googleUser.email}. Click to sign out.`}
                id="btn-sheets-logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Auth status notification text */}
        {(authStatusText || exportUrl) && (
          <div className="w-full border-t border-[#E6E2D3]/60 pt-3 mt-1 flex flex-wrap items-center justify-between text-xxs font-medium text-[#7A7A6E] gap-2">
            <div className="flex items-center gap-1.5">
              {isExportingSheets ? (
                <span className="animate-pulse text-[#5A5A40] flex items-center gap-1">
                  ⏳ {authStatusText}
                </span>
              ) : (
                <span>🟢 Connected to Google Drive</span>
              )}
            </div>

            {exportUrl && (
              <a
                href={exportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-700 hover:underline font-bold"
                id="view-manual-sheets-url"
              >
                View Live Spreadsheet on Drive ↗
              </a>
            )}
          </div>
        )}
      </div>

      {/* Manual Entry Form Panel - Inside Modal drawer for high-fidelity space management */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl border border-[#E6E2D3] p-6 max-w-lg w-full shadow-2xl relative animate-in zoom-in-95 duration-200" id="manual-rent-entry-creation-modal">
            <button
              onClick={() => setIsFormOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-[#F5F5F0] text-[#7A7A6E] hover:text-[#3E3E32]"
              title="Close Panel"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 mb-4">
              <Receipt className="h-5 w-5 text-[#5A5A40]" />
              <h3 className="font-serif font-bold text-lg text-[#3E3E32]">Record Manual Rent Payment</h3>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Resident Selection */}
              <div>
                <label className="block text-[11px] font-bold text-[#7A7A6E] uppercase tracking-wide mb-1">
                  Resident/Unit *
                </label>
                <select
                  required
                  value={selectedTenantId}
                  onChange={(e) => handleTenantChange(e.target.value)}
                  className="w-full text-xs font-medium text-[#2D2D2A] p-3 bg-[#FBFBF9] border border-[#E6E2D3] rounded-xl outline-hidden focus:border-[#7A7A6E] transition-all cursor-pointer capitalize"
                >
                  <option value="">-- Choose Occupying Tenant --</option>
                  {tenants.map(t => {
                    const prop = properties.find(p => p.id === t.propertyId);
                    return (
                      <option key={t.id} value={t.id}>
                        {t.name} - Unit: {prop ? prop.name : 'Unassigned'} (Due date: Day {t.rentDueDate})
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Amount and Date Received rows */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-[#7A7A6E] uppercase tracking-wide mb-1">
                    Rent Amount Paid (Ksh) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-3 text-[#7A7A6E] font-medium text-xs font-mono">Ksh</span>
                    <input
                      type="number"
                      required
                      placeholder="e.g. 45000"
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      className="w-full text-xs font-medium text-[#2D2D2A] pl-10 pr-3 py-3 bg-[#FBFBF9] border border-[#E6E2D3] rounded-xl outline-hidden focus:border-[#7A7A6E] transition-all font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#7A7A6E] uppercase tracking-wide mb-1">
                    Date Received *
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      required
                      value={receivedDate}
                      onChange={(e) => setReceivedDate(e.target.value)}
                      className="w-full text-xs font-medium text-[#2D2D2A] p-2.5 bg-[#FBFBF9] border border-[#E6E2D3] rounded-xl outline-hidden focus:border-[#7A7A6E] transition-all cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Ticking boxes for payment style received (M-Pesa, Cash, Bank Transfer) */}
              <div>
                <label className="block text-[11px] font-bold text-[#7A7A6E] uppercase tracking-wide mb-1.5">
                  Payment Mode *
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {/* MPESA */}
                  <label 
                    onClick={() => setPaymentMethod('mpesa')}
                    className={`flex items-center gap-2 border p-3 rounded-xl cursor-pointer transition-all select-none justify-between ${
                      paymentMethod === 'mpesa' 
                        ? 'border-[#34a853] bg-[#34a853]/5 ring-1 ring-[#34a853]' 
                        : 'border-[#E6E2D3] bg-[#FBFBF9] hover:bg-[#F5F5F0]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <input 
                        type="radio" 
                        name="payment_opt" 
                        checked={paymentMethod === 'mpesa'}
                        onChange={() => setPaymentMethod('mpesa')}
                        className="sr-only"
                      />
                      <span className="text-[11px] font-bold text-[#3E3E32]">M-Pesa</span>
                    </div>
                    <span className={`h-4 w-4 rounded-full flex items-center justify-center transition-all border ${
                      paymentMethod === 'mpesa' ? 'border-[#34a853] bg-[#34a853]' : 'border-[#E6E2D3]'
                    }`}>
                      {paymentMethod === 'mpesa' && <Check className="h-3 w-3 text-white stroke-[4]" />}
                    </span>
                  </label>

                  {/* CASH */}
                  <label 
                    onClick={() => setPaymentMethod('cash')}
                    className={`flex items-center gap-2 border p-3 rounded-xl cursor-pointer transition-all select-none justify-between ${
                      paymentMethod === 'cash' 
                        ? 'border-[#e67e22] bg-[#e67e22]/5 ring-1 ring-[#e67e22]' 
                        : 'border-[#E6E2D3] bg-[#FBFBF9] hover:bg-[#F5F5F0]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <input 
                        type="radio" 
                        name="payment_opt" 
                        checked={paymentMethod === 'cash'}
                        onChange={() => setPaymentMethod('cash')}
                        className="sr-only"
                      />
                      <span className="text-[11px] font-bold text-[#3E3E32]">Cash</span>
                    </div>
                    <span className={`h-4 w-4 rounded-full flex items-center justify-center transition-all border ${
                      paymentMethod === 'cash' ? 'border-[#e67e22] bg-[#e67e22]' : 'border-[#E6E2D3]'
                    }`}>
                      {paymentMethod === 'cash' && <Check className="h-3 w-3 text-white stroke-[4]" />}
                    </span>
                  </label>

                  {/* BANK TRANSFER */}
                  <label 
                    onClick={() => setPaymentMethod('bank_transfer')}
                    className={`flex items-center gap-2 border p-3 rounded-xl cursor-pointer transition-all select-none justify-between ${
                      paymentMethod === 'bank_transfer' 
                        ? 'border-[#1a73e8] bg-[#1a73e8]/5 ring-1 ring-[#1a73e8]' 
                        : 'border-[#E6E2D3] bg-[#FBFBF9] hover:bg-[#F5F5F0]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <input 
                        type="radio" 
                        name="payment_opt" 
                        checked={paymentMethod === 'bank_transfer'}
                        onChange={() => setPaymentMethod('bank_transfer')}
                        className="sr-only"
                      />
                      <span className="text-[11px] font-bold text-[#3E3E32]">Bank</span>
                    </div>
                    <span className={`h-4 w-4 rounded-full flex items-center justify-center transition-all border ${
                      paymentMethod === 'bank_transfer' ? 'border-[#1a73e8] bg-[#1a73e8]' : 'border-[#E6E2D3]'
                    }`}>
                      {paymentMethod === 'bank_transfer' && <Check className="h-3 w-3 text-white stroke-[4]" />}
                    </span>
                  </label>
                </div>
              </div>

              {/* Receipt Book & Page Numbers */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-[#7A7A6E] uppercase tracking-wide mb-1">
                    Receipt Book Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. BK-04"
                    value={receiptBookNumber}
                    onChange={(e) => setReceiptBookNumber(e.target.value)}
                    className="w-full text-xs font-medium text-[#2D2D2A] p-3 bg-[#FBFBF9] border border-[#E6E2D3] rounded-xl outline-hidden focus:border-[#7A7A6E] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#7A7A6E] uppercase tracking-wide mb-1">
                    Receipt Page Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. PG-124"
                    value={receiptPageNumber}
                    onChange={(e) => setReceiptPageNumber(e.target.value)}
                    className="w-full text-xs font-medium text-[#2D2D2A] p-3 bg-[#FBFBF9] border border-[#E6E2D3] rounded-xl outline-hidden focus:border-[#7A7A6E] transition-all"
                  />
                </div>
              </div>

              {/* Comment Section */}
              <div>
                <label className="block text-[11px] font-bold text-[#7A7A6E] uppercase tracking-wide mb-1">
                  Comment / Reference text
                </label>
                <textarea
                  placeholder="e.g. Cleared fully May 2026 rent, receipt printed and handed over."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={3}
                  className="w-full text-xs font-medium text-[#2D2D2A] p-3 bg-[#FBFBF9] border border-[#E6E2D3] rounded-xl outline-hidden focus:border-[#7A7A6E] transition-all resize-none"
                />
              </div>

              {/* Coordination checkbox */}
              <div className="bg-[#5A5A40]/5 border border-[#5A5A40]/10 p-3 rounded-2xl flex items-start gap-2.5">
                <input
                  type="checkbox"
                  id="coordinator-indicator"
                  checked={alsoUpdateTenantStatus}
                  onChange={(e) => setAlsoUpdateTenantStatus(e.target.checked)}
                  className="mt-0.5 rounded-sm border-[#E6E2D3] text-[#5A5A40] focus:ring-[#5A5A40] h-4 w-4 cursor-pointer accent-[#5A5A40]"
                />
                <label htmlFor="coordinator-indicator" className="text-[10.5px] text-[#5A5A40] font-semibold cursor-pointer leading-tight select-none">
                  Sync with Tenant Status & Active Invoices (Instantly markings current months cycle invoice as Paid)
                </label>
              </div>

              {/* Add and Cancel Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="flex-1 py-3 text-xs font-bold text-[#7A7A6E] hover:text-[#3E3E32] bg-[#F5F5F0] border border-[#E6E2D3] rounded-xl cursor-pointer hover:bg-[#E6E2D3]/40 transition-all text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 text-xs font-bold bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white rounded-xl cursor-pointer shadow-sm transition-all text-center"
                >
                  Record Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* List Search and Filters Panel */}
      <div className="bg-[#FBFBF9] border border-[#E6E2D3] p-4 rounded-3xl flex flex-col md:flex-row items-center gap-4 shadow-3xs" id="manual-receipts-filters">
        {/* Search input to search text comments or resident names */}
        <div className="relative w-full md:w-96">
          <span className="absolute left-3.5 top-3 text-[#7A7A6E]">
            <Search className="h-4 w-4" />
          </span>
          <input
            type="text"
            placeholder="Search matching receipts by tenant, building, comment..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs font-medium text-[#2D2D2A] pl-10 pr-4 py-2.5 bg-white border border-[#E6E2D3] rounded-2xl outline-hidden focus:border-[#7A7A6E] transition-all"
          />
        </div>

        {/* Payment Filter dropdown selection */}
        <div className="flex items-center gap-2.5 w-full md:w-auto md:ml-auto.5">
          <Filter className="h-3.5 w-3.5 text-[#5A5A40]" />
          <span className="text-xxs font-bold text-[#7A7A6E] uppercase tracking-wider">Payment Mode:</span>
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="text-xs font-bold text-[#3E3E32] py-2 pl-3 pr-8 bg-white border border-[#E6E2D3] hover:border-[#7A7A6E] rounded-xl outline-hidden cursor-pointer"
          >
            <option value="all">All Modes</option>
            <option value="mpesa">💎 M-Pesa</option>
            <option value="cash">💵 Cash</option>
            <option value="bank_transfer">🏦 Bank Transfer</option>
          </select>
        </div>
      </div>

      {/* Main List Table form layout */}
      <div className="bg-white rounded-3xl border border-[#E6E2D3] overflow-hidden shadow-sm" id="manual-receipts-table-pane">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F5F5F0] border-b border-[#E6E2D3] text-xxs font-extrabold uppercase tracking-wider text-[#7A7A6E]">
                <th className="py-4 px-6">Receipt ID / Created</th>
                <th className="py-4 px-6">Resident Client</th>
                <th className="py-4 px-6">Allocated Estate</th>
                <th className="py-4 px-6">Amount Collected</th>
                <th className="py-4 px-6">Date Received</th>
                <th className="py-4 px-6">Payment Mode</th>
                <th className="py-4 px-6">Internal Comment / Notes</th>
                <th className="py-4 px-6 text-right print:hidden">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E2D3]/40 text-xs text-[#2D2D2A]">
              {filteredReceipts.map((rcpt) => {
                const tenant = tenants.find(t => t.id === rcpt.tenantId);
                const prop = properties.find(p => p.id === rcpt.propertyId);

                return (
                  <tr key={rcpt.id} className="hover:bg-[#FBFBF9]/40 transition-colors">
                    {/* ID Column */}
                    <td className="py-4.5 px-6 font-mono text-[10px] leading-tight flex-col">
                      <strong className="text-[#3E3E32] block uppercase">{rcpt.id}</strong>
                      <span className="text-[9px] text-[#7A7A6E] block">{new Date(rcpt.createdAt).toLocaleDateString()}</span>
                      {(rcpt.receiptBookNumber || rcpt.receiptPageNumber) && (
                        <div className="mt-1">
                          <span className="text-[9px] font-sans font-extrabold text-[#5A5A40] bg-[#5A5A40]/5 px-2 py-0.5 rounded-md border border-[#5A5A40]/20">
                            📖 Book {rcpt.receiptBookNumber || '-'} | Pg {rcpt.receiptPageNumber || '-'}
                          </span>
                        </div>
                      )}
                    </td>

                    {/* Tenant Column */}
                    <td className="py-4.5 px-6 font-serif font-bold text-[#3E3E32]">
                      {tenant?.name || 'N/A'}
                    </td>

                    {/* Property scope */}
                    <td className="py-4.5 px-6">
                      <div className="space-y-0.5">
                        <span className="font-semibold text-[#3E3E32] block">{prop?.name || 'All Estates'}</span>
                        <span className="text-[10px] text-[#7A7A6E] block truncate max-w-[150px]">{prop?.address || 'N/A'}</span>
                      </div>
                    </td>

                    {/* Amount */}
                    <td className="py-4.5 px-6">
                      <strong className="font-mono text-sm text-[#3E3E32]">
                        Ksh {rcpt.amount.toLocaleString()}
                      </strong>
                    </td>

                    {/* Date received */}
                    <td className="py-4.5 px-6 font-medium text-[#5A5A40]">
                      {rcpt.receivedDate}
                    </td>

                    {/* Payment Mode */}
                    <td className="py-4.5 px-6">
                      {rcpt.paymentMethod === 'mpesa' && (
                        <span className="px-2 py-1 rounded-md text-[9px] font-extrabold uppercase bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono">
                          M-Pesa
                        </span>
                      )}
                      {rcpt.paymentMethod === 'cash' && (
                        <span className="px-2 py-1 rounded-md text-[9px] font-extrabold uppercase bg-amber-50 border border-amber-200 text-amber-800 font-mono">
                          Cash
                        </span>
                      )}
                      {rcpt.paymentMethod === 'bank_transfer' && (
                        <span className="px-2 py-1 rounded-md text-[9px] font-extrabold uppercase bg-blue-50 border border-blue-200 text-blue-800 font-mono">
                          Bank
                        </span>
                      )}
                    </td>

                    {/* Comments */}
                    <td className="py-4.5 px-6 font-sans text-xxs text-[#7A7A6E] max-w-xs break-words italic leading-relaxed">
                      {rcpt.comment || '-- no comment logged --'}
                    </td>

                    {/* Actions Column */}
                    <td className="py-4.5 px-6 text-right print:hidden">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Download receipt voucher */}
                        <button
                          onClick={() => handleDownloadIndividualReceiptPDF(rcpt)}
                          className="p-1.5 rounded-lg hover:bg-[#5A5A40]/10 text-[#5A5A40] border border-transparent hover:border-[#5A5A40]/20 transition-all cursor-pointer"
                          title="Download individual receipt PDF voucher"
                        >
                          <FileDown className="h-4 w-4" />
                        </button>

                        {/* Delete receipt */}
                        <button
                          onClick={() => {
                            if (confirm('Are you sure you want to delete this manual receipt ledger entry? This action is irreversible.')) {
                              onDeleteReceipt(rcpt.id);
                            }
                          }}
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 border border-transparent hover:border-rose-100 transition-all cursor-pointer"
                          title="Delete receipt record"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredReceipts.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-20 text-center text-[#7A7A6E]">
                    <div className="max-w-md mx-auto space-y-2">
                      <CheckCircle2 className="h-8 w-8 text-[#5A5A40]/40 mx-auto" />
                      <h4 className="font-serif font-bold text-[#3E3E32] text-sm">No Manual Receipts Registered</h4>
                      <p className="text-[10px] leading-relaxed">
                        There are no matching manual payment logs. Click "Logger Rent Collection" above to post walk-in payments.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
