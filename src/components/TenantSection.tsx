import React, { useState, useEffect } from 'react';
import { Property, Tenant, LeaseAgreement, Invoice, MaintenanceRequest, ManualRentReceipt } from '../types';
import { jsPDF } from 'jspdf';
import { User } from 'firebase/auth';
import { 
  initAuth, 
  googleSignIn, 
  exportResidentStatementToGoogleSheets, 
  logout 
} from '../googleSheetsService';
import { 
  Users, 
  Plus, 
  X, 
  MapPin, 
  Mail, 
  Phone, 
  Calendar, 
  FileText, 
  Bell, 
  DollarSign,
  AlertTriangle,
  Receipt,
  FileCheck,
  Wrench,
  Download,
  Printer,
  Sparkles,
  ExternalLink,
  Save
} from 'lucide-react';

export function getLeaseExpirationStatus(leaseEndStr: string) {
  if (!leaseEndStr) return null;
  const end = new Date(leaseEndStr);
  
  // Use current system date. If system date is before 2026, fallback to 2026-06-04 as reference
  let now = new Date();
  if (now.getFullYear() < 2026) {
    now = new Date('2026-06-04');
  }

  // Calculate difference in days
  const endUTC = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  const nowUTC = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const msPerDay = 1000 * 60 * 60 * 24;
  const diffDays = Math.ceil((endUTC - nowUTC) / msPerDay);

  return {
    daysLeft: diffDays,
    isExpiringSoon: diffDays >= 0 && diffDays <= 30,
    isExpired: diffDays < 0,
  };
}

interface TenantSectionProps {
  properties: Property[];
  tenants: Tenant[];
  leases: LeaseAgreement[];
  invoices: Invoice[];
  maintenanceRequests: MaintenanceRequest[];
  manualReceipts: ManualRentReceipt[];
  onAddTenant: (tenant: Tenant, lease: LeaseAgreement) => void;
  onSendInvoice: (invoice: Invoice) => void;
  onSendRentReminder: (invoiceId: string) => void;
  onPayInvoice: (
    invoiceId: string, 
    paymentMethod: 'stripe' | 'paypal' | 'bank_transfer' | 'cash' | 'mpesa',
    paidAmount?: number,
    refCode?: string
  ) => void;
}

export default function TenantSection({
  properties,
  tenants,
  leases,
  invoices,
  maintenanceRequests,
  manualReceipts,
  onAddTenant,
  onSendInvoice,
  onSendRentReminder,
  onPayInvoice
}: TenantSectionProps) {
  const [isCheckinOpen, setIsCheckinOpen] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null);
  const [notification, setNotification] = useState<string | null>(null);
  const [tenantSearchQuery, setTenantSearchQuery] = useState('');

  // Filter tenants in real-time by resident name or unit number (property name)
  const filteredTenants = React.useMemo(() => {
    if (!tenantSearchQuery.trim()) return tenants;
    const searchLower = tenantSearchQuery.toLowerCase().trim();
    return tenants.filter(ten => {
      const prop = properties.find(p => p.id === ten.propertyId);
      const matchesName = ten.name.toLowerCase().includes(searchLower);
      const matchesUnit = prop ? prop.name.toLowerCase().includes(searchLower) : false;
      return matchesName || matchesUnit;
    });
  }, [tenants, properties, tenantSearchQuery]);

  // Google Sheets integration state management
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [isExportingSheets, setIsExportingSheets] = useState(false);
  const [statementSheetUrl, setStatementSheetUrl] = useState<string | null>(null);
  const [sheetsFeedbackText, setSheetsFeedbackText] = useState('');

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

  // Form states for checking in a tenant
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [propertyId, setPropertyId] = useState('');
  const [leaseStart, setLeaseStart] = useState('2026-06-01');
  const [leaseEnd, setLeaseEnd] = useState('2027-05-31');
  const [depositAmount, setDepositAmount] = useState('');
  const [rentDueDate, setRentDueDate] = useState('01');

  // Manual payment state handles
  const [manualInvoiceId, setManualInvoiceId] = useState('');
  const [manualAmount, setManualAmount] = useState('');
  const [manualMethod, setManualMethod] = useState<'cash' | 'mpesa' | 'bank_transfer'>('cash');
  const [manualRefCode, setManualRefCode] = useState('');

  // Filter vacant properties for the onboarding select input
  const vacantProperties = properties.filter(p => p.status === 'vacant');

  const handleCheckin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !phone || !propertyId || !depositAmount) {
      alert('Please fill out all check-in criteria.');
      return;
    }

    const linkedProperty = properties.find(p => p.id === propertyId);
    if (!linkedProperty) return;

    const tenantId = `tenant-${Date.now()}`;
    const leaseId = `lease-${Date.now()}`;

    // 1. Create Tenant Record
    const newTenant: Tenant = {
      id: tenantId,
      name,
      email,
      phone,
      propertyId,
      leaseStart,
      leaseEnd,
      rentDueDate: rentDueDate.padStart(2, '0'),
      rentStatus: 'unpaid'
    };

    // 2. Generate and store structured Lease Agreement
    const mockAgreementText = `RESIDENTIAL BUILDING LEASE CONTRACT\n\nThis binding agreement established on this day, governs the lease of the premises listed matching: ${linkedProperty.name} (${linkedProperty.address}).\n\nLANDLORD / PROPERTY MANAGER: Homestead Pro Ltd.\nTENANT: ${name} (${email})\n\n1. RENT AMOUNT: Ksh ${linkedProperty.rentAmount} payable on/before the ${rentDueDate} of each month.\n2. HOLDING DEPOSIT: A deposit of Ksh ${depositAmount} was validated.\n3. TERM: Formally running from ${leaseStart} up to termination date: ${leaseEnd}.\n\nExecuted by initial authorization upon user onboarding inside state systems.`;

    const newLease: LeaseAgreement = {
      id: leaseId,
      propertyId,
      tenantId,
      leaseStart,
      leaseEnd,
      rentAmount: linkedProperty.rentAmount,
      depositAmount: parseFloat(depositAmount),
      terms: mockAgreementText,
      status: 'active',
      createdAt: new Date().toISOString().split('T')[0]
    };

    onAddTenant(newTenant, newLease);

    // Auto-create initial invoice for the tenant for June 2026
    const initialInvoice: Invoice = {
      id: `inv-init-${Date.now()}`,
      tenantId,
      propertyId,
      amount: linkedProperty.rentAmount,
      dueDate: `2026-06-${rentDueDate.padStart(2, '0')}`,
      status: 'unpaid',
      month: 'June 2026'
    };
    onSendInvoice(initialInvoice);

    // Clean up
    setName('');
    setEmail('');
    setPhone('');
    setPropertyId('');
    setDepositAmount('');
    setIsCheckinOpen(false);

    triggerNotification(`Tenant Checked In Successfully! A rent invoice of Ksh ${linkedProperty.rentAmount} and customized Lease Agreement have been auto-generated.`);
  };

  const triggerNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 7000);
  };

  const [tenantSubTab, setTenantSubTab] = useState<'lease' | 'statement'>('lease');

  // Compute expiring/expired lease listings in real-time
  const expiringSoonTenants = React.useMemo(() => {
    return tenants.filter(t => {
      const status = getLeaseExpirationStatus(t.leaseEnd);
      return status?.isExpiringSoon;
    });
  }, [tenants]);

  const expiredLeasesCount = React.useMemo(() => {
    return tenants.filter(t => {
      const status = getLeaseExpirationStatus(t.leaseEnd);
      return status?.isExpired;
    }).length;
  }, [tenants]);

  const handleDownloadResidentPDF = (tenant: Tenant, payments: any[], repairs: any[]) => {
    try {
      const doc = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a4'
      });

      // Colors
      const primaryColor = [90, 90, 64]; // #5A5A40 (Homestead Brand Sage/Deep Gray)
      const textColorCheck = [45, 45, 42]; // #2D2D2A

      // Title & Header branding
      doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.rect(0, 0, 210, 40, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(18);
      doc.text("HOMESTEAD PRO LANDLORD SUITE", 15, 18);
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(10);
      doc.text("Official Resident Account Statement & Historic Activity Ledger", 15, 26);
      doc.text(`Generated: ${new Date().toLocaleDateString()}`, 160, 18);

      // Section: Resident Profile
      doc.setTextColor(textColorCheck[0], textColorCheck[1], textColorCheck[2]);
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(12);
      doc.text("RESIDENT PROFILE DETAILS", 15, 52);
      
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(`Tenant Name: ${tenant.name}`, 15, 60);
      doc.text(`Email Address: ${tenant.email}`, 15, 66);
      doc.text(`Phone Contact: ${tenant.phone}`, 15, 72);
      doc.text(`Lease Period: ${tenant.leaseStart} to ${tenant.leaseEnd}`, 15, 78);

      const prop = properties.find(p => p.id === tenant.propertyId);
      if (prop) {
        doc.text(`Estate Unit: ${prop.name}`, 110, 60);
        doc.text(`Unit Address: ${prop.address}`, 110, 66);
        doc.text(`Asset Class: ${prop.type.toUpperCase()}`, 110, 72);
        doc.text(`Base Rent rate: Ksh ${prop.rentAmount.toLocaleString()} per Month`, 110, 78);
      }

      // Drawing a solid gray rule separator
      doc.setDrawColor(230, 226, 211);
      doc.setLineWidth(0.5);
      doc.line(15, 84, 195, 84);

      // Section: Payments Record Table
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(12);
      doc.text("HISTORIC RENT PAYMENTS RECORD", 15, 94);

      doc.setFontSize(8.5);
      let verticalY = 102;

      // Table Header row
      doc.setFillColor(245, 245, 240);
      doc.rect(15, verticalY - 4, 180, 7, 'F');
      doc.setFont('Helvetica', 'bold');
      doc.text("Date Paid", 18, verticalY);
      doc.text("Amount Paid", 42, verticalY);
      doc.text("Method Status", 70, verticalY);
      doc.text("Book/Page No", 100, verticalY);
      doc.text("Verification Reference Notes", 132, verticalY);

      doc.setFont('Helvetica', 'normal');
      doc.setLineWidth(0.2);

      payments.forEach((pay) => {
        verticalY += 7;
        // Draw thin bottom divider
        doc.line(15, verticalY + 1.5, 195, verticalY + 1.5);
        doc.text(pay.date, 18, verticalY);
        doc.text(`Ksh ${pay.amount.toLocaleString()}`, 42, verticalY);
        doc.text(pay.method.toUpperCase(), 70, verticalY);
        
        const bp = [pay.receiptBookNumber, pay.receiptPageNumber].filter(Boolean).join('/');
        doc.text(bp || '--', 100, verticalY);
        
        const snippetRef = pay.reference.substring(0, 32);
        doc.text(snippetRef, 132, verticalY);
      });

      if (payments.length === 0) {
        verticalY += 7;
        doc.text("No rent payments recorded under this client profile.", 18, verticalY);
      }

      // Section: Maintenance Tasks Separator
      verticalY += 15;
      if (verticalY > 260) {
        doc.addPage();
        verticalY = 20;
      }

      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(12);
      doc.text("MAINTENANCE TICKETS & COMPLETED UNIT REPAIRS", 15, verticalY);

      verticalY += 8;
      doc.setFillColor(245, 245, 240);
      doc.rect(15, verticalY - 4, 180, 7, 'F');
      doc.setFont('Helvetica', 'bold');
      doc.text("Date Requested", 18, verticalY);
      doc.text("Issue Title / Repair Target", 45, verticalY);
      doc.text("Priority Status", 112, verticalY);
      doc.text("Task Status", 145, verticalY);
      doc.text("Assignee Contractor", 170, verticalY);

      doc.setFont('Helvetica', 'normal');
      repairs.forEach((rep) => {
        verticalY += 7;
        if (verticalY > 275) {
          doc.addPage();
          verticalY = 20;
        }
        doc.line(15, verticalY + 1.5, 195, verticalY + 1.5);
        
        // Date formatting shorthand string
        const dateStr = rep.createdAt.split('T')[0] || rep.createdAt;
        doc.text(dateStr, 18, verticalY);
        doc.text(rep.title.substring(0, 32), 45, verticalY);
        doc.text(rep.priority.toUpperCase(), 112, verticalY);
        doc.text(rep.status.toUpperCase(), 145, verticalY);
        doc.text((rep.assignedTo || 'Unassigned contractor').substring(0, 15), 170, verticalY);
      });

      if (repairs.length === 0) {
        verticalY += 7;
        doc.text("No unit repair tickets or maintenance logged during this tenant's tenancy.", 18, verticalY);
      }

      // Footer notice
      doc.setFont('Helvetica', 'italic');
      doc.setFontSize(8);
      doc.setTextColor(120, 120, 110);
      doc.text("This report constitutes an official transactional record from the database ledger.", 15, 285);

      doc.save(`Homestead_Pro_Tenant_Statement_${tenant.name.replace(/\s+/g, '_')}.pdf`);
      alert("A4 PDF Ledger Statement generated and downloaded successfully!");
    } catch (err: any) {
      console.error(err);
      alert(`PDF compilation failed: ${err.message || err}`);
    }
  };

  const handleExportResidentSheets = async (tenant: Tenant, payments: any[], repairs: any[]) => {
    try {
      const activeSelections = ['Overview Summary', 'Payments Ledger', 'Repairs & Maintenance Logs'];

      const confirmed = window.confirm(
        `Export resident account statement to Google Sheets?\n\nThis will compile the following sheets directly on your Google Drive workspace:\n- ${activeSelections.join('\n- ')}\n\nWould you like to proceed?`
      );
      if (!confirmed) return;

      let activeToken = googleToken;
      let activeUser = googleUser;

      if (!activeToken || !activeUser) {
        setSheetsFeedbackText('Sign-in required. Launching Google login flow...');
        const result = await googleSignIn();
        if (result) {
          activeUser = result.user;
          activeToken = result.accessToken;
          setGoogleUser(result.user);
          setGoogleToken(result.accessToken);
        } else {
          setSheetsFeedbackText('Google authorization canceled.');
          return;
        }
      }

      setIsExportingSheets(true);
      setSheetsFeedbackText('Provisioning statement spreadsheet on Google Sheets...');

      const prop = properties.find(p => p.id === tenant.propertyId);

      const sheetUrl = await exportResidentStatementToGoogleSheets({
        tenant,
        property: prop,
        payments,
        repairs,
        accessToken: activeToken,
      });

      setIsExportingSheets(false);
      setSheetsFeedbackText('');
      setStatementSheetUrl(sheetUrl);

      alert(`Excel Account Statement spreadsheet generated successfully on your Google Drive for ${tenant.name}!\nStored 3 interactive tabs dynamically.`);
      
      window.open(sheetUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      console.error('Failed to export statement:', err);
      alert(`Google Sheets Export failed: ${err.message || err}`);
      setIsExportingSheets(false);
      setSheetsFeedbackText('');
    }
  };

  const handlePrintResidentStatement = (tenant: Tenant, payments: any[], repairs: any[]) => {
    const prop = properties.find(p => p.id === tenant.propertyId);
    
    // Create print layout html window
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert("Popup blocker prevented opening clean print tab. Please allow popups for Homestead Pro.");
      return;
    }

    const htmlContent = `
      <html>
        <head>
          <title>Resident Statement - ${tenant.name}</title>
          <style>
            body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #2D2D2A; padding: 40px; margin: 0; line-height: 1.5; }
            .header-panel { background: #5A5A40; color: white; padding: 30px; border-radius: 12px; margin-bottom: 30px; }
            .header-panel h1 { margin: 0 0 10px 0; font-family: Georgia, Garamond, serif; font-size: 26px; }
            .header-panel p { margin: 0; font-size: 13px; opacity: 0.9; }
            .grid-parent { display: grid; grid-template-cols: 1fr 1fr; gap: 24px; margin-bottom: 30px; border-bottom: 2px solid #E6E2D3; padding-bottom: 20px; }
            .profile-box h3 { margin-top: 0; font-size: 14px; text-transform: uppercase; color: #7A7A6E; letter-spacing: 0.05em; }
            .profile-box p { margin: 8px 0; font-size: 13px; }
            .section-title { font-family: Georgia, serif; font-size: 18px; color: #3E3E32; border-bottom: 1.5px solid #5A5A40; padding-bottom: 6px; margin-top: 40px; margin-bottom: 15px; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 30px; text-align: left; }
            th { background: #F5F5F0; font-weight: bold; text-transform: uppercase; font-size: 9px; tracking: 0.05em; color: #7A7A6E; padding: 12px; border-bottom: 2.5px solid #E6E2D3; }
            td { padding: 12px; border-bottom: 1px solid #E6E2D3; }
            .badge { display: inline-block; padding: 3px 6px; border-radius: 4px; font-size: 9px; font-weight: bold; background: #E6E2D3; color: #5A5A40; text-transform: uppercase; font-family: monospace; }
            .comment-italic { font-style: italic; color: #7A7A6E; font-size: 11px; }
            @media print {
              body { padding: 10px; }
              button { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="header-panel">
            <h1>HOMESTEAD PRO LANDLORD SUITE</h1>
            <p>Official Resident Account Statement & Lease Ledger history overview.</p>
            <p style="margin-top: 8px; font-size: 11px;">Generated on: ${new Date().toUTCString()}</p>
          </div>

          <div class="grid-parent">
            <div class="profile-box">
              <h3>Resident Client Info</h3>
              <p><strong>Name:</strong> ${tenant.name}</p>
              <p><strong>Phone:</strong> ${tenant.phone}</p>
              <p><strong>Email:</strong> ${tenant.email}</p>
              <p><strong>Lease Term:</strong> ${tenant.leaseStart} to ${tenant.leaseEnd}</p>
            </div>
            <div class="profile-box">
              <h3>Allocated Unit Details</h3>
              <p><strong>Estate Name:</strong> ${prop ? prop.name : 'Unassigned Unit'}</p>
              <p><strong>Address:</strong> ${prop ? prop.address : 'N/A'}</p>
              <p><strong>Baseline Rent:</strong> Ksh ${prop ? prop.rentAmount.toLocaleString() : 'N/A'} per month</p>
              <p><strong>Financial Status:</strong> Rent status is ${tenant.rentStatus.toUpperCase()}</p>
            </div>
          </div>

          <div class="section-title">Rent Payment Collection Records</div>
          <table>
            <thead>
              <tr>
                <th>Receipt ID</th>
                <th>Payment Type</th>
                <th>Date Paid</th>
                <th>Amount Collected</th>
                <th>Payment Mode</th>
                <th>Book & Page Number</th>
                <th>Reference Notes</th>
              </tr>
            </thead>
            <tbody>
              ${payments.map(pay => `
                <tr>
                  <td style="font-family: monospace; font-size: 10px; font-weight: bold;">${pay.id}</td>
                  <td>${pay.type}</td>
                  <td>${pay.date}</td>
                  <td><strong>Ksh ${pay.amount.toLocaleString()}</strong></td>
                  <td><span class="badge">${pay.method}</span></td>
                  <td>${[pay.receiptBookNumber, pay.receiptPageNumber].filter(Boolean).join(' / ') || '--'}</td>
                  <td class="comment-italic">${pay.reference}</td>
                </tr>
              `).join('')}
              ${payments.length === 0 ? '<tr><td colspan="7" style="text-align: center; color: #7A7A6E;">No rent payment ledger records were written for this profile.</td></tr>' : ''}
            </tbody>
          </table>

          <div class="section-title">Logged Unit Repairs & Work Orders</div>
          <table>
            <thead>
              <tr>
                <th>Work Order ID</th>
                <th>Repair Title</th>
                <th>Technical Description</th>
                <th>Priority</th>
                <th>Task Status</th>
                <th>Assigned Field Contractor</th>
              </tr>
            </thead>
            <tbody>
              ${repairs.map(rep => `
                <tr>
                  <td style="font-family: monospace; font-size: 10px;">${rep.id}</td>
                  <td><strong>${rep.title}</strong></td>
                  <td class="comment-italic">${rep.description}</td>
                  <td><span class="badge" style="background:#fff2e6; color:#e67e22;">${rep.priority}</span></td>
                  <td><span class="badge">${rep.status}</span></td>
                  <td>${rep.assignedTo || '--'}</td>
                </tr>
              `).join('')}
              ${repairs.length === 0 ? '<tr><td colspan="6" style="text-align: center; color: #7A7A6E;">No repair tickets logged for this unit during tenancy period.</td></tr>' : ''}
            </tbody>
          </table>

          <div style="margin-top: 50px; border-top: 1px dotted #7A7A6E; padding-top: 15px; text-align: center; font-size: 11px; color: #7A7A6E; font-style: italic;">
            This document constitutes an official report of physical collections and building maintenance registries.
          </div>

          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  const handleIssueInvoice = (tenantId: string) => {
    const tenant = tenants.find(t => t.id === tenantId);
    const prop = properties.find(p => p.id === tenant?.propertyId);
    if (!tenant || !prop) return;

    const newInvoice: Invoice = {
      id: `inv-new-${Date.now()}`,
      tenantId: tenant.id,
      propertyId: prop.id,
      amount: prop.rentAmount,
      dueDate: `2026-06-${tenant.rentDueDate}`,
      status: 'unpaid',
      month: 'June 2026'
    };

    onSendInvoice(newInvoice);
    triggerNotification(`Rent invoice of Ksh ${prop.rentAmount} issued to ${tenant.name} for June 2026!`);
  };

  const handleReminder = (invoiceId: string, tenantName: string) => {
    onSendRentReminder(invoiceId);
    triggerNotification(`Reminded ${tenantName} to pay overdue rent. Notification ping registered!`);
  };

  return (
    <div className="space-y-6" id="tenant-section">
      {/* Visual notice */}
      {notification && (
        <div className="bg-[#5A5A40] border border-[#E6E2D3] text-white p-4.5 rounded-xl shadow-md text-xs font-bold flex items-center justify-between" id="tenant-toast">
          <span>{notification}</span>
          <button onClick={() => setNotification(null)} className="hover:text-[#E6E2D3] cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-serif font-bold tracking-tight text-[#3E3E32]">Leases & Tenant Desk</h2>
          <p className="text-sm text-[#7A7A6E]">Track check-ins, generate legal contracts, and send automated billing invoices.</p>
        </div>
        <button
          onClick={() => setIsCheckinOpen(true)}
          className="flex items-center gap-1.5 px-4.5 py-2.5 bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white rounded-xl text-sm font-bold shadow-sm transition-all self-start sm:self-auto cursor-pointer"
          id="btn-checkin-tenant"
        >
          <Plus className="h-4 w-4" /> Move-In Tenant (Check-in)
        </button>
      </div>

      {/* Real-time Expiring Leases Alert Notification Banner */}
      {expiringSoonTenants.length > 0 && (
        <div className="bg-amber-50/70 border-2 border-amber-200/60 p-4.5 rounded-3xl flex flex-col md:flex-row items-start justify-between gap-4 animate-fade-in print:hidden shadow-3xs" id="expiring-leases-alert-panel">
          <div className="flex gap-3">
            <div className="h-10 w-10 rounded-2xl bg-amber-100/80 flex items-center justify-center text-amber-700 shrink-0 border border-amber-200 animate-pulse">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <h4 className="font-serif font-bold text-amber-900 text-sm">Leases Expiring Within 30 Days</h4>
              <p className="text-xxs sm:text-xs text-[#7A7A6E] font-semibold mt-0.5 leading-relaxed">
                We have detected <strong className="text-amber-850 font-extrabold">{expiringSoonTenants.length} lease agreement(s)</strong> reaching their term expiration. Managers can click on individual residents to view contract sheets or trigger renewal.
              </p>
              <div className="flex flex-wrap gap-2 mt-2.5">
                {expiringSoonTenants.map(t => {
                  const status = getLeaseExpirationStatus(t.leaseEnd);
                  return (
                    <button
                      key={t.id}
                      onClick={() => setSelectedTenant(t)}
                      className={`px-3 py-1 bg-white hover:bg-amber-100/50 text-[#3E3E32] border border-amber-200 hover:border-amber-300 rounded-xl text-xxs font-bold transition-all flex items-center gap-1.5 cursor-pointer uppercase tracking-wider ${
                        selectedTenant?.id === t.id ? 'ring-2 ring-amber-500 bg-amber-50' : ''
                      }`}
                    >
                      👤 {t.name} <span className="text-[10px] text-amber-700 font-extrabold font-mono">({status?.daysLeft} days left)</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main split: left is tenant roster, right is tenant card selection / agreement lookup */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="tenants-split-view">
        {/* Tenants list (Left) */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E6E2D3] shadow-sm overflow-hidden" id="tenant-list-panel">
          <div className="p-4 border-b border-[#E6E2D3] bg-[#F5F5F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="font-serif font-bold text-[#3E3E32] text-sm">
              Active Onboarded Tenants ({filteredTenants.length !== tenants.length ? `${filteredTenants.length} of ${tenants.length}` : tenants.length})
            </h3>
            <span className="text-[10px] font-extrabold text-[#5A5A40] bg-[#E6E2D3] px-2.5 py-0.5 rounded-full border border-[#5A5A40]/10">ADMINISTRATOR VIEW</span>
          </div>

          {/* Real-time Search Input Bar */}
          <div className="p-3 border-b border-[#F5F5F0] bg-[#FAFAF8] flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Search residents by name or unit number..."
                value={tenantSearchQuery}
                onChange={(e) => setTenantSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-1.5 text-xs font-semibold text-[#3E3E32] placeholder-[#7A7A6E] bg-white border border-[#E6E2D3] rounded-xl focus:outline-hidden focus:border-[#5A5A40] focus:ring-1 focus:ring-[#5A5A40] transition-colors"
                id="resident-search-bar"
              />
              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7A7A6E]">
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
                </svg>
              </div>
              {tenantSearchQuery && (
                <button
                  onClick={() => setTenantSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7A7A6E] hover:text-[#3E3E32] text-[10px] font-extrabold font-mono bg-[#F5F5F0] hover:bg-[#E6E2D3] px-1.5 py-0.5 rounded-md cursor-pointer"
                  title="Clear search"
                  type="button"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="divide-y divide-[#F5F5F0]" id="tenant-list">
            {filteredTenants.map((ten) => {
              const prop = properties.find(p => p.id === ten.propertyId);
              // Get outstanding invoices for this tenant
              const tenantInvoices = invoices.filter(inv => inv.tenantId === ten.id);
              const overdueCount = tenantInvoices.filter(i => i.status === 'overdue').length;

              return (
                <div 
                  key={ten.id} 
                  className={`p-4 hover:bg-[#F5F5F0]/40 cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-all ${
                    selectedTenant?.id === ten.id ? 'bg-[#E6E2D3]/30 border-l-4 border-[#5A5A40] pl-3' : ''
                  }`}
                  onClick={() => setSelectedTenant(ten)}
                >
                  <div className="flex gap-3">
                    <div className="h-10 w-10 shrink-0 rounded-full bg-[#F5F5F0] flex items-center justify-center text-[#5A5A40] font-bold uppercase text-sm border border-[#E6E2D3]">
                      {ten.name.charAt(0)}
                    </div>
                    <div>
                      <h4 className="font-bold text-[#2D2D2A] text-sm">{ten.name}</h4>
                      <div className="text-xxs text-[#7A7A6E] font-semibold space-x-2 mt-0.5 flex flex-wrap items-center gap-y-1">
                        <span className="font-bold text-[#3E3E32]">{prop ? prop.name : 'Unknown Property'}</span>
                        <span>•</span>
                        <span className="font-mono">Lease Ends: {ten.leaseEnd}</span>
                        {(() => {
                          const expStatus = getLeaseExpirationStatus(ten.leaseEnd);
                          if (!expStatus) return null;
                          if (expStatus.isExpiringSoon) {
                            return (
                              <span className="ml-1 px-1.5 py-0.5 bg-amber-100 border border-amber-200 text-amber-800 text-[9px] font-extrabold rounded-md flex items-center gap-0.5 animate-pulse uppercase tracking-wider">
                                ⚠️ Expiring Soon ({expStatus.daysLeft}d)
                              </span>
                            );
                          }
                          if (expStatus.isExpired) {
                            return (
                              <span className="ml-1 px-1.5 py-0.5 bg-rose-100 border border-rose-200 text-rose-800 text-[9px] font-extrabold rounded-md flex items-center gap-0.5 uppercase tracking-wider">
                                🚨 Lease Expired ({Math.abs(expStatus.daysLeft)}d ago)
                              </span>
                            );
                          }
                          return null;
                        })()}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 self-end sm:self-auto">
                    {/* Status badges */}
                    <div className="text-right">
                      <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                        ten.rentStatus === 'paid' 
                          ? 'bg-[#5A5A40]/10 text-[#5A5A40]' 
                          : ten.rentStatus === 'overdue' 
                          ? 'bg-rose-100 text-rose-700 animate-pulse' 
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        Rent: {ten.rentStatus}
                      </span>
                      {overdueCount > 0 && (
                        <div className="text-[10px] text-rose-600 font-bold mt-1 flex items-center gap-0.5">
                          <AlertTriangle className="h-3 w-3 inline" /> {overdueCount} Overdue Bills
                        </div>
                      )}
                    </div>

                    <button 
                      onClick={(e) => { 
                        e.stopPropagation(); 
                        handleIssueInvoice(ten.id); 
                      }} 
                      title="Issue June Invoice"
                      className="px-3 py-1.5 bg-white font-bold text-xxs text-[#5A5A40] border hover:bg-[#F5F5F0] border-[#E6E2D3] outline-hidden rounded-lg shadow-xs cursor-pointer"
                    >
                      Issue Rent Fee
                    </button>
                  </div>
                </div>
              );
            })}

            {tenants.length > 0 && filteredTenants.length === 0 && (
              <div className="p-12 text-center text-[#7A7A6E] space-y-2">
                <Users className="h-8 w-8 mx-auto text-[#7A7A6E]" />
                <p className="font-serif text-base font-bold text-[#3E3E32]">No matching residents found</p>
                <p className="text-xs">No onboarded tenant matches your search query. Try typing another name or unit/property number.</p>
                <div className="pt-2">
                  <button
                    onClick={() => setTenantSearchQuery('')}
                    className="px-3 py-1.5 bg-[#F5F5F0] hover:bg-[#E6E2D3] border border-[#E6E2D3] text-[#5A5A40] text-xs font-bold rounded-lg cursor-pointer transition-all uppercase tracking-wider"
                    type="button"
                  >
                    Reset Search
                  </button>
                </div>
              </div>
            )}

            {tenants.length === 0 && (
              <div className="p-12 text-center text-[#7A7A6E] space-y-2">
                <Users className="h-8 w-8 mx-auto text-[#7A7A6E]" />
                <p className="font-serif text-base font-bold text-[#3E3E32]">No tenants registered yet.</p>
                <p className="text-xs">Click "Move-In Tenant" to check-in custom residents and sign agreements.</p>
              </div>
            )}
          </div>
        </div>

        {/* Tenant Lease Viewer (Right) */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {selectedTenant ? (() => {
            const prop = properties.find(p => p.id === selectedTenant.propertyId);
            const lease = leases.find(l => l.tenantId === selectedTenant.id);
            const tenantInvoices = invoices.filter(inv => inv.tenantId === selectedTenant.id);

            return (
              <div className="bg-white rounded-3xl border border-[#E6E2D3] shadow-sm p-6 space-y-5" id="tenant-lease-card">
                <div className="flex items-center justify-between border-b border-[#F5F5F0] pb-3">
                  <div>
                    <span className="text-xxs font-bold uppercase tracking-wider text-[#7A7A6E]">Lease & Account Center</span>
                    <h3 className="font-serif font-bold text-[#3E3E32] text-sm">{selectedTenant.name}</h3>
                  </div>
                  <button 
                    onClick={() => {
                      setSelectedTenant(null);
                      setTenantSubTab('lease');
                    }}
                    className="text-[#7A7A6E] hover:text-[#5A5A40] text-xs font-bold cursor-pointer"
                  >
                    Deselect
                  </button>
                </div>

                {/* Sub Tab selection switcher */}
                <div className="grid grid-cols-2 gap-1 bg-[#F5F5F0] p-1 rounded-xl border border-[#E6E2D3]">
                  <button
                    onClick={() => setTenantSubTab('lease')}
                    className={`py-2 text-xxs font-bold rounded-lg transition-all cursor-pointer ${
                      tenantSubTab === 'lease' 
                        ? 'bg-white text-[#5A5A40] shadow-xs' 
                        : 'text-[#7A7A6E] hover:text-[#3E3E32]'
                    }`}
                  >
                    📃 Lease Specs
                  </button>
                  <button
                    onClick={() => setTenantSubTab('statement')}
                    className={`py-2 text-xxs font-bold rounded-lg transition-all cursor-pointer ${
                      tenantSubTab === 'statement' 
                        ? 'bg-white text-[#5A5A40] shadow-xs' 
                        : 'text-[#7A7A6E] hover:text-[#3E3E32]'
                    }`}
                  >
                    📰 Account Statement
                  </button>
                </div>

                {tenantSubTab === 'statement' ? (() => {
                  // Reconciled Payments: invoices that are paid + manual direct receipts
                  const payments = [
                    ...invoices
                      .filter(inv => inv.tenantId === selectedTenant.id && inv.status === 'paid')
                      .map(inv => ({
                        id: inv.id,
                        type: 'Invoice payment',
                        date: inv.paidAt || inv.dueDate,
                        amount: inv.paidAmount || inv.amount,
                        method: inv.paymentMethod || 'mpesa',
                        reference: inv.paymentReference || 'Completed cycle dues',
                        receiptBookNumber: '',
                        receiptPageNumber: ''
                      })),
                    ...manualReceipts
                      .filter(rcpt => rcpt.tenantId === selectedTenant.id)
                      .map(rcpt => ({
                        id: rcpt.id,
                        type: 'Manual receipt book',
                        date: rcpt.receivedDate,
                        amount: rcpt.amount,
                        method: rcpt.paymentMethod,
                        reference: rcpt.comment || 'Handed cash / bank details',
                        receiptBookNumber: rcpt.receiptBookNumber || '',
                        receiptPageNumber: rcpt.receiptPageNumber || ''
                      }))
                  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

                  // Filter unit maintenance history
                  const repairs = maintenanceRequests
                    .filter(req => req.tenantId === selectedTenant.id || req.propertyId === selectedTenant.propertyId)
                    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

                  const totalPaymentsVal = payments.reduce((sum, p) => sum + p.amount, 0);

                  return (
                    <div className="space-y-4" id="tenant-statement-subview">
                      {/* Statement Action Ribbon */}
                      <div className="bg-[#5A5A40]/10 p-3 rounded-2xl border border-[#5A5A40]/10 space-y-2 text-xxs font-bold text-[#5A5A40]">
                        <div className="flex justify-between items-center text-[10px] uppercase font-bold text-[#3E3E32]">
                          <span>Ledger Statement Tools</span>
                          <span className="font-mono bg-[#E6E2D3] text-[#5A5A40] px-2.5 py-0.5 rounded-full text-[9px]">
                            {payments.length} Payments • {repairs.length} Repairs
                          </span>
                        </div>
                        <p className="font-normal text-[10.5px] text-[#7A7A6E] leading-relaxed">
                          Export account summary statements instantly as a printable page, download an A4 PDF statement ledger, or publish details into your Google Drive sheets dynamically.
                        </p>
                        
                        <div className="grid grid-cols-3 gap-1.5 pt-1">
                          <button
                            onClick={() => handlePrintResidentStatement(selectedTenant, payments, repairs)}
                            className="flex items-center justify-center gap-1 py-2 px-1 rounded-lg bg-white border border-[#E6E2D3] text-[#3E3E32] hover:bg-slate-50 transition-colors cursor-pointer text-[10px]"
                          >
                            <Printer className="h-3.5 w-3.5 text-[#5A5A40]" /> Print
                          </button>
                          
                          <button
                            onClick={() => handleDownloadResidentPDF(selectedTenant, payments, repairs)}
                            className="flex items-center justify-center gap-1 py-2 px-1 rounded-lg bg-white border border-[#E6E2D3] text-[#3E3E32] hover:bg-slate-50 transition-colors cursor-pointer text-[10px]"
                          >
                            <Download className="h-3.5 w-3.5 text-[#5A5A40]" /> PDF File
                          </button>

                          <button
                            disabled={isExportingSheets}
                            onClick={() => handleExportResidentSheets(selectedTenant, payments, repairs)}
                            className={`flex items-center justify-center gap-1 py-2 px-1 rounded-lg transition-colors cursor-pointer text-[10px] ${
                              isExportingSheets 
                                ? 'bg-amber-100 text-amber-700' 
                                : 'bg-[#5A5A40] text-white hover:bg-[#5A5A40]/90'
                            }`}
                          >
                            <Save className="h-3.5 w-3.5" />
                            {isExportingSheets ? 'Exporting...' : 'Google Sheets'}
                          </button>
                        </div>

                        {sheetsFeedbackText && (
                          <div className="text-[10px] text-amber-800 text-center italic font-semibold pt-1">
                            {sheetsFeedbackText}
                          </div>
                        )}
                        {statementSheetUrl && (
                          <div className="text-[10px] text-center pt-1 block">
                            <a 
                              href={statementSheetUrl} 
                              target="_blank" 
                              rel="noreferrer" 
                              className="text-emerald-700 underline font-extrabold inline-flex items-center gap-0.5"
                            >
                              Open Exported Statement <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        )}
                      </div>

                      {/* Section: Payments */}
                      <div className="space-y-2">
                        <h4 className="text-[11px] font-extrabold uppercase tracking-wide text-[#7A7A6E] flex items-center gap-1">
                          💵 Rent Receipts Paid (Ksh {totalPaymentsVal.toLocaleString()})
                        </h4>
                        <div className="space-y-1.5 max-h-48 overflow-y-auto" id="statement-payments-list">
                          {payments.map(pay => (
                            <div key={pay.id} className="bg-[#F5F5F0]/60 p-2.5 rounded-xl border border-[#E6E2D3] text-xxs flex items-start justify-between gap-1">
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-[#3E3E32]">{pay.type}</span>
                                  {pay.method && (
                                    <span className="bg-[#5A5A40]/10 text-[#5A5A40] text-[9px] px-1.5 py-0.2 rounded font-mono font-bold uppercase">{pay.method}</span>
                                  )}
                                </div>
                                <p className="text-[9.5px] text-[#7A7A6E]">Date Paid: <strong className="font-mono text-[#3E3E32]">{pay.date}</strong></p>
                                {(pay.receiptBookNumber || pay.receiptPageNumber) && (
                                  <p className="text-[9.5px] text-[#5A5A40] font-bold">📖 Book: {pay.receiptBookNumber || '-'} | Page: {pay.receiptPageNumber || '-'}</p>
                                )}
                                <p className="text-[9.5px] text-[#7A7A6E] italic max-w-[200px] truncate">Note: {pay.reference}</p>
                              </div>
                              <div className="text-right shrink-0">
                                <span className="font-mono font-extrabold text-xs text-[#2D2D2A]">Ksh {pay.amount.toLocaleString()}</span>
                                <span className="block text-[8px] text-[#5A5A40] font-bold font-mono">PAID</span>
                              </div>
                            </div>
                          ))}
                          {payments.length === 0 && (
                            <p className="text-center italic text-xxs text-[#7A7A6E] py-4 bg-[#FBFBF9] rounded-xl border border-dashed border-[#E6E2D3]">No payments written or recorded yet.</p>
                          )}
                        </div>
                      </div>

                      {/* Section: Repairs */}
                      <div className="space-y-2 pt-2 border-t border-[#F5F5F0]">
                        <h4 className="text-[11px] font-extrabold uppercase tracking-wide text-[#7A7A6E] flex items-center gap-1">
                          🔧 Unit Repairs & Maintenances ({repairs.length})
                        </h4>
                        <div className="space-y-1.5 max-h-48 overflow-y-auto" id="statement-repairs-list">
                          {repairs.map(rep => (
                            <div key={rep.id} className="bg-amber-50/10 p-2.5 rounded-xl border border-[#E6E2D3] text-xxs space-y-1">
                              <div className="flex justify-between items-start">
                                <p className="font-bold text-[#3E3E32]">{rep.title}</p>
                                <span className={`px-2 py-0.5 rounded text-[8px] font-extrabold uppercase ${
                                  rep.status === 'closed' 
                                    ? 'bg-[#5A5A40]/10 text-[#5A5A40]' 
                                    : 'bg-rose-100 text-rose-700 animate-pulse'
                                }`}>
                                  {rep.status}
                                </span>
                              </div>
                              <p className="text-[9.5px] text-[#7A7A6E] leading-snug">{rep.description}</p>
                              <div className="flex justify-between text-[9px] text-[#7A7A6E] font-semibold pt-0.5">
                                <span>Priority: {rep.priority.toUpperCase()}</span>
                                <span>Tech: {rep.assignedTo || 'Unassigned'}</span>
                              </div>
                            </div>
                          ))}
                          {repairs.length === 0 && (
                            <p className="text-center italic text-xxs text-[#7A7A6E] py-4 bg-[#FBFBF9] rounded-xl border border-dashed border-[#E6E2D3]">No unit repair tickets logged during tenancy.</p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })() : (
                  <>
                    {/* Property short description */}
                    {prop && (
                      <div className="bg-[#F5F5F0] p-3 rounded-xl flex items-center gap-3 border border-[#E6E2D3]">
                        <img 
                          referrerPolicy="no-referrer"
                          src={prop.photoUrl} 
                          alt="" 
                          className="h-10 w-10 rounded-lg object-cover border border-[#E6E2D3]"
                        />
                        <div className="text-xs">
                          <p className="font-serif font-bold text-[#3E3E32] line-clamp-1">{prop.name}</p>
                          <p className="text-xxs text-[#7A7A6E] flex items-center gap-0.5 mt-0.5 font-semibold">
                            <MapPin className="h-3 w-3 text-[#5A5A40]" /> {prop.address}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Contacts details */}
                    <div className="space-y-2.5 text-xs text-slate-600 font-semibold" id="tenant-contact">
                      <div className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-slate-400 shrink-0" />
                        <span>{selectedTenant.email}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone className="h-4 w-4 text-slate-400 shrink-0" />
                        <span>{selectedTenant.phone}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="font-mono">Lease Start: {selectedTenant.leaseStart}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="font-mono">Lease Expiry: {selectedTenant.leaseEnd}</span>
                        {(() => {
                          const expStatus = getLeaseExpirationStatus(selectedTenant.leaseEnd);
                          if (!expStatus) return null;
                          if (expStatus.isExpiringSoon) {
                            return (
                              <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 text-[9px] font-extrabold rounded-md flex items-center gap-0.5 animate-pulse uppercase tracking-wider">
                                ⚠️ Expiring Soon ({expStatus.daysLeft} days)
                              </span>
                            );
                          }
                          if (expStatus.isExpired) {
                            return (
                              <span className="px-1.5 py-0.5 bg-rose-100 text-rose-800 text-[9px] font-extrabold rounded-md flex items-center gap-0.5 uppercase tracking-wider">
                                🚨 Expired
                              </span>
                            );
                          }
                          return null;
                        })()}
                      </div>
                    </div>

                    {/* Lease renewal callout banner inside Tenant specs panel */}
                    {(() => {
                      const expStatus = getLeaseExpirationStatus(selectedTenant.leaseEnd);
                      if (expStatus && (expStatus.isExpiringSoon || expStatus.isExpired)) {
                        return (
                          <div className={`p-4.5 rounded-2xl border text-xs leading-normal font-semibold ${
                            expStatus.isExpiringSoon 
                              ? 'bg-amber-50/70 border-amber-200 text-amber-900' 
                              : 'bg-rose-50 border-rose-200 text-rose-950'
                          }`}>
                            <div className="flex items-center gap-1.5 font-bold mb-1 uppercase tracking-wider text-[10px]">
                              <AlertTriangle className="h-4 w-4 shrink-0 text-current animate-bounce" />
                              <span>{expStatus.isExpiringSoon ? 'Renewal Handshake Advised' : 'Lease Expiration Registered'}</span>
                            </div>
                            <p className="text-[#7A7A6E] font-medium text-xxs">
                              {expStatus.isExpiringSoon 
                                ? `The resident's lease terms are expiring on ${selectedTenant.leaseEnd} (${expStatus.daysLeft} days remaining). Reach out proactively to negotiate rent changes and extend the tenure.`
                                : `The residency duration has expired as of ${selectedTenant.leaseEnd} (${Math.abs(expStatus.daysLeft)} days overdue). Immediate contract execution or move-out auditing is required.`
                              }
                            </p>
                          </div>
                        );
                      }
                      return null;
                    })()}

                    {/* Registered Lease Contract Text */}
                    {lease && (
                      <div className="space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#7A7A6E] flex items-center gap-1">
                          <FileCheck className="h-4 w-4 text-[#5A5A40]" /> Stored Lease Agreement
                        </h4>
                        <div className="bg-[#F5F5F0] border border-[#E6E2D3] rounded-xl p-3.5 max-h-36 overflow-y-auto text-[#2D2D2A] font-mono text-[10px] leading-relaxed whitespace-pre-wrap">
                          {lease.terms}
                        </div>
                        <div className="flex justify-between items-center text-xxs font-bold text-[#7A7A6E] pt-1">
                          <span>Rent: Ksh {lease.rentAmount}/mo</span>
                          <span>Deposit Check: Ksh {lease.depositAmount}</span>
                        </div>
                      </div>
                    )}

                    {/* Invoices sub-history */}
                    <div className="space-y-3 pt-3 border-t border-[#F5F5F0]">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#7A7A6E] flex items-center gap-1">
                        <Receipt className="h-4 w-4 text-[#5A5A40]" /> Payment & Invoice Tracker
                      </h4>
                      <div className="space-y-2 max-h-44 overflow-y-auto" id="tenant-invoice-tracker">
                        {tenantInvoices.map(inv => (
                          <div key={inv.id} className="bg-[#F5F5F0]/50 hover:bg-[#F5F5F0] p-2.5 rounded-xl border border-[#E6E2D3] flex items-center justify-between text-xs transition-colors">
                            <div>
                              <p className="font-semibold text-[#2D2D2A]">{inv.month} Rent Fee</p>
                              <p className="text-[10px] text-[#7A7A6E] font-mono mt-0.5">Due: {inv.dueDate}</p>
                              {inv.paymentMethod && (
                                <p className="text-[9px] text-[#5A5A40] font-bold mt-0.5 uppercase">Paid via {inv.paymentMethod} {inv.paymentReference ? `(#${inv.paymentReference})` : ''}</p>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-[#2D2D2A] font-mono">Ksh {inv.amount}</span>
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                inv.status === 'paid' 
                                  ? 'bg-[#5A5A40]/10 text-[#5A5A40]' 
                                  : inv.status === 'overdue' 
                                  ? 'bg-rose-100 text-rose-800' 
                                  : 'bg-amber-100 text-amber-800'
                              }`}>
                                {inv.status}
                              </span>

                              {inv.status === 'overdue' && (
                                <button
                                  onClick={() => handleReminder(inv.id, selectedTenant.name)}
                                  title="Send Automatic Reminder"
                                  className="p-1 rounded bg-rose-50 hover:bg-rose-100/80 text-rose-600 border border-rose-100 cursor-pointer"
                                >
                                  <Bell className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                        {tenantInvoices.length === 0 && (
                          <p className="text-center italic text-xxs py-2 text-[#7A7A6E]">No rent invoices generated.</p>
                        )}
                      </div>

                      {/* Manual payment logging form inside the selected tenant's invoice list */}
                      {(() => {
                        const unpaidInvoices = tenantInvoices.filter(i => i.status !== 'paid');
                        if (unpaidInvoices.length === 0) return null;

                        const handleLogManualPayment = (e: React.FormEvent) => {
                          e.preventDefault();
                          const invId = manualInvoiceId || unpaidInvoices[0]?.id;
                          if (!invId) return;

                          const targetInvoice = unpaidInvoices.find(i => i.id === invId) || unpaidInvoices[0];
                          if (!targetInvoice) return;

                          const amountNum = manualAmount ? parseFloat(manualAmount) : targetInvoice.amount;

                          onPayInvoice(
                            targetInvoice.id, 
                            manualMethod, 
                            amountNum, 
                            manualRefCode.trim() || undefined
                          );

                          triggerNotification(`Manual payment of Ksh ${amountNum.toLocaleString()} logged successfully for ${selectedTenant.name}!`);
                          setManualInvoiceId('');
                          setManualAmount('');
                          setManualRefCode('');
                        };

                        return (
                          <div className="border-t border-[#F5F5F0] pt-3 bg-[#FBFBF9] p-3 rounded-2xl border border-[#E6E2D3] space-y-2">
                            <h5 className="text-[10px] font-extrabold uppercase tracking-wide text-[#5A5A40] flex items-center gap-1">
                              💼 Record Manual / Cash Receipt
                            </h5>
                            <p className="text-[10px] text-[#7A7A6E] leading-relaxed">
                              Record rent received manually in cash, bank transfer, or M-Pesa.
                            </p>
                            <form onSubmit={handleLogManualPayment} className="space-y-2 text-[10px] font-semibold text-[#2D2D2A]">
                              <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-0.5">
                                  <label className="block text-[9px] uppercase text-[#7A7A6E] font-bold">Select Month</label>
                                  <select
                                    className="w-full p-2 bg-white border border-[#E6E2D3] rounded-lg text-xxs outline-hidden font-bold"
                                    value={manualInvoiceId}
                                    onChange={(e) => {
                                      setManualInvoiceId(e.target.value);
                                      const target = unpaidInvoices.find(i => i.id === e.target.value);
                                      if (target) setManualAmount(target.amount.toString());
                                    }}
                                  >
                                    {unpaidInvoices.map(ui => (
                                      <option key={ui.id} value={ui.id}>{ui.month} ({ui.amount} Ksh)</option>
                                    ))}
                                  </select>
                                </div>

                                <div className="space-y-0.5">
                                  <label className="block text-[9px] uppercase text-[#7A7A6E] font-bold">Amount Paid (Ksh)</label>
                                  <input
                                    type="number"
                                    step="1"
                                    placeholder={unpaidInvoices[0]?.amount.toString()}
                                    value={manualAmount}
                                    onChange={(e) => setManualAmount(e.target.value)}
                                    className="w-full p-2 bg-white border border-[#E6E2D3] rounded-lg text-xxs font-mono font-bold"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-0.5">
                                  <label className="block text-[9px] uppercase text-[#7A7A6E] font-bold">Method</label>
                                  <select
                                    className="w-full p-2 bg-white border border-[#E6E2D3] rounded-lg text-xxs outline-hidden font-bold"
                                    value={manualMethod}
                                    onChange={(e) => setManualMethod(e.target.value as any)}
                                  >
                                    <option value="cash">💵 Hard Cash</option>
                                    <option value="mpesa">📱 M-Pesa Paybill</option>
                                    <option value="bank_transfer">🏦 Bank Deposit</option>
                                  </select>
                                </div>

                                <div className="space-y-0.5">
                                  <label className="block text-[9px] uppercase text-[#7A7A6E] font-bold">Ref / Receipt Code</label>
                                  <input
                                    type="text"
                                    placeholder="e.g. SGR8WN290"
                                    value={manualRefCode}
                                    onChange={(e) => setManualRefCode(e.target.value)}
                                    className="w-full p-2 bg-white border border-[#E6E2D3] rounded-lg text-xxs font-mono uppercase"
                                  />
                                </div>
                              </div>

                              <button
                                type="submit"
                                className="w-full py-2 bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white font-extrabold uppercase tracking-wide rounded-xl text-center cursor-pointer transition-all border border-[#5A5A40]/10 text-[10px]"
                              >
                                ✔ Post Manual Ledger Entry
                              </button>
                            </form>
                          </div>
                        );
                      })()}
                    </div>
                  </>
                )}
              </div>
            );
          })() : (
            <div className="bg-[#F5F5F0]/40 border border-dashed border-[#E6E2D3] rounded-3xl p-8 py-16 text-center text-[#7A7A6E] h-full flex flex-col justify-center items-center space-y-3" id="select-tenant-prompt">
              <FileText className="h-8 w-8 text-[#7A7A6E]" />
              <h4 className="font-serif font-bold text-[#3E3E32] text-sm">No Resident Selected</h4>
              <p className="text-xs max-w-[240px] mx-auto text-[#7A7A6E]">
                Click any tenant record on the list to inspect active leasing covenants, view contracts, print agreements, and track monthly bills.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Tenant Move-In Checkin Modal overlay */}
      {isCheckinOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white max-w-xl w-full rounded-3xl border border-[#E6E2D3] shadow-2xl overflow-hidden text-[#2D2D2A]" id="move-in-modal">
            <div className="p-5 border-b border-[#E6E2D3] flex items-center justify-between bg-[#FBFBF9]">
              <div>
                <h3 className="text-base font-serif font-bold text-[#3E3E32]">Sign Lease & Check-In Resident</h3>
                <p className="text-xs text-[#7A7A6E]">Record a new tenant and auto-authorise a corporate property contract.</p>
              </div>
              <button 
                onClick={() => setIsCheckinOpen(false)}
                className="p-1 rounded-full text-[#7A7A6E] hover:bg-[#F5F5F0] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCheckin} className="p-6 space-y-4 text-xs font-semibold text-[#2D2D2A]">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[#7A7A6E] font-bold uppercase tracking-wider text-[10px]">Full Name *</label>
                  <input
                    type="text"
                    required
                    className="w-full text-xs font-semibold p-3 bg-[#F5F5F0] border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden"
                    placeholder="e.g. Eleanor Vance"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[#7A7A6E] font-bold uppercase tracking-wider text-[10px]">Email Address *</label>
                  <input
                    type="email"
                    required
                    className="w-full text-xs font-semibold p-3 bg-[#F5F5F0] border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden"
                    placeholder="e.g. eleanor.vance@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[#7A7A6E] font-bold uppercase tracking-wider text-[10px]">Phone Number *</label>
                  <input
                    type="tel"
                    required
                    className="w-full text-xs font-semibold p-3 bg-[#F5F5F0] border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden font-mono"
                    placeholder="e.g. (512) 555-0199"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[#7A7A6E] font-bold uppercase tracking-wider text-[10px]">Allocate Vacant Property *</label>
                  <select
                    required
                    className="w-full text-sm font-medium p-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 rounded-lg outline-hidden capitalize"
                    value={propertyId}
                    onChange={(e) => setPropertyId(e.target.value)}
                  >
                    <option value="">Select available unit...</option>
                    {vacantProperties.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} - Ksh {p.rentAmount}/mo
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-slate-400 font-bold uppercase tracking-wider text-xxs">Lease Commences *</label>
                  <input
                    type="date"
                    required
                    className="w-full text-sm font-medium p-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 rounded-lg outline-hidden font-mono"
                    value={leaseStart}
                    onChange={(e) => setLeaseStart(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-slate-400 font-bold uppercase tracking-wider text-xxs">Lease Termination Date *</label>
                  <input
                    type="date"
                    required
                    className="w-full text-sm font-medium p-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 rounded-lg outline-hidden font-mono"
                    value={leaseEnd}
                    onChange={(e) => setLeaseEnd(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-slate-400 font-bold uppercase tracking-wider text-xxs">Security Deposit Amount (Ksh) *</label>
                  <input
                    type="number"
                    required
                    className="w-full text-sm font-medium p-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 rounded-lg outline-hidden font-mono"
                    placeholder="e.g. 1500"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-slate-400 font-bold uppercase tracking-wider text-xxs">Recurring Payment Due Date</label>
                  <select
                    className="w-full text-sm font-medium p-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 rounded-lg outline-hidden"
                    value={rentDueDate}
                    onChange={(e) => setRentDueDate(e.target.value)}
                  >
                    <option value="01">1st of the calendar month</option>
                    <option value="05">5th of the calendar month</option>
                    <option value="10">10th of the calendar month</option>
                    <option value="15">15th of the calendar month</option>
                  </select>
                </div>
              </div>

              <div className="bg-indigo-50/50 p-3.5 border border-indigo-100 rounded-lg text-[11px] text-indigo-800 leading-relaxed">
                By clicking Confirm, the system will mark the designated vacant property as <strong>occupied</strong>, generate the official lease covenant, and write the billing details into the ledger.
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsCheckinOpen(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold"
                >
                  Sign Lease & Onboard
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
