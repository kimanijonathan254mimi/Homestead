import React, { useState, useRef, useEffect } from 'react';
import { Property, Tenant, LeaseAgreement, Invoice, MaintenanceRequest } from '../types';
import { jsPDF } from 'jspdf';
import { 
  CreditCard, 
  Wrench, 
  FileText, 
  CheckCircle, 
  AlertCircle, 
  Coins, 
  HelpCircle, 
  MapPin, 
  Activity, 
  Printer, 
  DollarSign, 
  X, 
  Upload, 
  Image as ImageIcon,
  Check,
  Send,
  Building,
  ChevronLeft,
  ChevronRight,
  Download
} from 'lucide-react';

interface TenantPortalProps {
  properties: Property[];
  activeTenants: Tenant[];
  leases: LeaseAgreement[];
  invoices: Invoice[];
  maintenanceRequests: MaintenanceRequest[];
  initialTenantId?: string;
  onPayInvoice: (
    invoiceId: string, 
    paymentMethod: 'stripe' | 'paypal' | 'bank_transfer' | 'cash' | 'mpesa',
    paidAmount?: number,
    refCode?: string
  ) => void;
  onSubmitMaintenance: (request: MaintenanceRequest) => void;
}

export default function TenantPortal({
  properties,
  activeTenants,
  leases,
  invoices,
  maintenanceRequests,
  initialTenantId,
  onPayInvoice,
  onSubmitMaintenance
}: TenantPortalProps) {
  // Allow switching which tenant profile is viewing the portal to show multiple states
  const [selectedTenantId, setSelectedTenantId] = useState<string>(initialTenantId || activeTenants[0]?.id || '');

  // Synchronize initialTenantId prop with local state state
  useEffect(() => {
    if (initialTenantId) {
      setSelectedTenantId(initialTenantId);
    }
  }, [initialTenantId]);

  // Active view states: 'dashboard' | 'payments' | 'maintenance' | 'lease'
  const [activeTab, setActiveTab] = useState<'dashboard' | 'payments' | 'maintenance' | 'lease'>('dashboard');

  // Interactive Payment Tray
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'stripe' | 'paypal' | 'bank_transfer' | 'cash' | 'mpesa'>('stripe');
  const [tenantRefCode, setTenantRefCode] = useState('');
  const [tenantPaidAmount, setTenantPaidAmount] = useState('');
  
  // Credit Card Form simulator states
  const [ccNumber, setCcNumber] = useState('4111 2222 3333 4444');
  const [ccExpiry, setCcExpiry] = useState('09/29');
  const [ccCvv, setCcCvv] = useState('321');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentDone, setPaymentDone] = useState(false);

  // New Maintenance Ticket
  const [maintTitle, setMaintTitle] = useState('');
  const [maintDesc, setMaintDesc] = useState('');
  const [maintCategory, setMaintCategory] = useState<'plumbing' | 'electrical' | 'hvac' | 'appliance' | 'structural' | 'pest_control' | 'other'>('plumbing');
  const [maintPriority, setMaintPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium');
  const [maintPhotoUrls, setMaintPhotoUrls] = useState<string[]>([]);
  const maintPhotoInputRef = useRef<HTMLInputElement>(null);

  // Tenant Lightbox viewer states
  const [tenantLightboxTicketId, setTenantLightboxTicketId] = useState<string | null>(null);
  const [tenantLightboxPhotoIndex, setTenantLightboxPhotoIndex] = useState<number>(0);

  const activeTenant = activeTenants.find(t => t.id === selectedTenantId) || activeTenants[0];
  const activeProperty = properties.find(p => p.id === activeTenant?.propertyId);
  const activeLease = leases.find(l => l.tenantId === activeTenant?.id);
  const tenantInvoices = invoices.filter(i => i.tenantId === activeTenant?.id);
  const tenantTickets = maintenanceRequests.filter(m => m.tenantId === activeTenant?.id);

  // Parse tenant custom uploaded photos helper for maintenance tickets
  const handleMaintPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const pendingLoads = Array.from(files) as File[];
      const loadedUrls: string[] = [];

      let processedCount = 0;
      pendingLoads.forEach(file => {
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            loadedUrls.push(reader.result);
          }
          processedCount++;
          if (processedCount === pendingLoads.length) {
            setMaintPhotoUrls(prev => [...prev, ...loadedUrls]);
          }
        };
        reader.readAsDataURL(file);
      });
    }
  };

  const removeUploadedMaintPhoto = (indexToRemove: number) => {
    setMaintPhotoUrls(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const submitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!maintTitle || !maintDesc) {
      alert('Please fill out all mandatory fields.');
      return;
    }

    const newTicket: MaintenanceRequest = {
      id: `maint-${Date.now()}`,
      propertyId: activeTenant.propertyId,
      tenantId: activeTenant.id,
      title: maintTitle,
      description: maintDesc,
      category: maintCategory,
      priority: maintPriority,
      status: 'open',
      createdAt: new Date().toISOString().split('T')[0],
      imageUrl: maintPhotoUrls[0] || undefined,
      imageUrls: maintPhotoUrls
    };

    onSubmitMaintenance(newTicket);
    setMaintTitle('');
    setMaintDesc('');
    setMaintPhotoUrls([]);
    alert('Your maintenance ticket has been registered! A Property Manager will update its schedule status shortly.');
  };

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInvoice) return;

    setIsProcessingPayment(true);
    setTimeout(() => {
      const customAmount = tenantPaidAmount ? parseFloat(tenantPaidAmount) : payingInvoice.amount;
      onPayInvoice(
        payingInvoice.id, 
        paymentMethod, 
        customAmount, 
        tenantRefCode.trim() || undefined
      );
      setIsProcessingPayment(false);
      setPaymentDone(true);
      setTimeout(() => {
        setPaymentDone(false);
        setPayingInvoice(null);
        setTenantPaidAmount('');
        setTenantRefCode('');
      }, 2000);
    }, 1500);
  };

  const handleDownloadPDF = () => {
    if (!activeLease || !activeTenant) return;

    try {
      const doc = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 20;
      const maxLineWidth = pageWidth - (margin * 2);

      let currentY = 25;

      const drawPageDecorations = (pageNum: number) => {
        // Top signature color bar
        doc.setFillColor(90, 90, 64); // #5A5A40 (dark sage)
        doc.rect(0, 0, pageWidth, 4, 'F');

        // Header brand text
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(122, 122, 110); // #7A7A6E
        doc.text('HOMESTEAD PRO LANDLORD PORTAL', margin, 12);
        
        doc.setFont('helvetica', 'normal');
        doc.text('OFFICIAL LEASE REGISTRY COVENANT', pageWidth - margin - 58, 12);

        // Thin separator line
        doc.setDrawColor(230, 226, 211); // #E6E2D3
        doc.setLineWidth(0.5);
        doc.line(margin, 15, pageWidth - margin, 15);

        // Footer
        doc.setFontSize(7.5);
        doc.setTextColor(150, 150, 140);
        doc.text(
          `Generated on ${new Date().toLocaleDateString('en-GB')} | Reference Code: #${activeLease.id}`,
          margin,
          pageHeight - 12
        );
        doc.text(`Page ${pageNum}`, pageWidth - margin - 15, pageHeight - 12);
      };

      // Draw page 1 decorations
      drawPageDecorations(1);
      currentY = 26;

      // Document Title
      doc.setFont('times', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(45, 45, 42); // #2D2D2A
      doc.text('RESIDENTIAL LEASE AGREEMENT', margin, currentY);
      currentY += 6;

      // Subtitle / reference block
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(90, 90, 64);
      doc.text(`LEASE REGISTRATION ID: #${activeLease.id}`, margin, currentY);
      currentY += 10;

      // Details Box Table
      doc.setFillColor(251, 251, 249); // #FBFBF9
      doc.setDrawColor(230, 226, 211); // #E6E2D3
      doc.setLineWidth(0.5);
      doc.rect(margin, currentY, maxLineWidth, 48, 'FD');

      // Key metrics inside Details Box
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(90, 90, 64);
      
      const col1_label_x = margin + 5;
      const col1_val_x = col1_label_x + 35;
      const col2_label_x = margin + 95;
      const col2_val_x = col2_label_x + 30;

      // Row 1
      doc.text('LANDLORD REPRESENTATIVE:', col1_label_x, currentY + 8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(45, 45, 42);
      doc.text('Homestead Pro Property Services Inc.', col1_val_x, currentY + 8);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(90, 90, 64);
      doc.text('RESIDENT NAME:', col2_label_x, currentY + 8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(45, 45, 42);
      doc.text(activeTenant.name || 'N/A', col2_val_x, currentY + 8);

      // Row 2
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(90, 90, 64);
      doc.text('EMAIL ADDRESS:', col1_label_x, currentY + 18);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(45, 45, 42);
      doc.text(activeTenant.email || 'N/A', col1_val_x, currentY + 18);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(90, 90, 64);
      doc.text('CONTACT NO:', col2_label_x, currentY + 18);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(45, 45, 42);
      doc.text(activeTenant.phone || 'N/A', col2_val_x, currentY + 18);

      // Row 3
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(90, 90, 64);
      doc.text('PREMISES UNIT:', col1_label_x, currentY + 28);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(45, 45, 42);
      const propertyName = activeProperty ? activeProperty.name : 'N/A';
      doc.text(propertyName, col1_val_x, currentY + 28);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(90, 90, 64);
      doc.text('PREMISES ADDR:', col2_label_x, currentY + 28);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(45, 45, 42);
      const propertyAddress = activeProperty ? activeProperty.address : 'N/A';
      const shortAddr = propertyAddress.length > 25 ? propertyAddress.substring(0, 22) + '...' : propertyAddress;
      doc.text(shortAddr, col2_val_x, currentY + 28);

      // Row 4
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(90, 90, 64);
      doc.text('MONTHLY RENT:', col1_label_x, currentY + 38);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(45, 45, 42);
      doc.text(`Ksh ${(activeLease.rentAmount || activeProperty?.rentAmount || 0).toLocaleString()}`, col1_val_x, currentY + 38);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(90, 90, 64);
      doc.text('HOLDING DEPOSIT:', col2_label_x, currentY + 38);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(45, 45, 42);
      doc.text(`Ksh ${(activeLease.depositAmount || 0).toLocaleString()}`, col2_val_x, currentY + 38);

      currentY += 56;

      // SECTION 2: TERMS AND COVENANTS
      doc.setFont('times', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(45, 45, 42);
      doc.text('LEASE TERMS, RULES & MUTUAL COVENANTS', margin, currentY);
      currentY += 4;

      doc.setDrawColor(200, 196, 180);
      doc.setLineWidth(0.3);
      doc.line(margin, currentY, pageWidth - margin, currentY);
      currentY += 8;

      // Document terms
      doc.setFont('times', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(70, 70, 65);

      const paragraphs = activeLease.terms.split('\n');
      let pageNumber = 1;

      paragraphs.forEach((para) => {
        if (!para.trim()) {
          currentY += 3;
          return;
        }

        const lines = doc.splitTextToSize(para, maxLineWidth) as string[];
        
        lines.forEach((line) => {
          if (currentY > pageHeight - 25) {
            doc.addPage();
            pageNumber++;
            drawPageDecorations(pageNumber);
            currentY = 25;
            doc.setFont('times', 'normal');
            doc.setFontSize(9.5);
            doc.setTextColor(70, 70, 65);
          }
          doc.text(line, margin, currentY);
          currentY += 5; // spacing between lines
        });
        currentY += 3; // spacing between paragraphs
      });

      // Signature block setup
      if (currentY > pageHeight - 55) {
        doc.addPage();
        pageNumber++;
        drawPageDecorations(pageNumber);
        currentY = 25;
      }

      currentY += 8;
      doc.setFont('times', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(45, 45, 42);
      doc.text('EXECUTED AS A BINDING COVENANT', margin, currentY);
      currentY += 6;

      const sigBoxWidth = (maxLineWidth / 2) - 4;
      const sigY = currentY;

      // Landlord box
      doc.setDrawColor(210, 206, 191);
      doc.setFillColor(248, 248, 245);
      doc.rect(margin, sigY, sigBoxWidth, 24, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(122, 122, 110);
      doc.text('LANDLORD REPRESENTATIVE', margin + 4, sigY + 5);

      doc.setFont('times', 'italic');
      doc.setFontSize(11);
      doc.setTextColor(45, 45, 42);
      doc.text('Homestead Pro Executive', margin + 4, sigY + 13);

      doc.setDrawColor(90, 90, 64);
      doc.setLineWidth(0.4);
      doc.line(margin + 4, sigY + 15, margin + sigBoxWidth - 4, sigY + 15);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(130, 130, 120);
      doc.text('Authorized Digital Ledger Seal', margin + 4, sigY + 20);

      // Resident tenant box
      const r_x = margin + sigBoxWidth + 8;
      doc.setDrawColor(210, 206, 191);
      doc.rect(r_x, sigY, sigBoxWidth, 24, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(122, 122, 110);
      doc.text('REGISTERED OCCUPYING RESIDENT', r_x + 4, sigY + 5);

      doc.setFont('times', 'italic');
      doc.setFontSize(11);
      doc.setTextColor(45, 45, 42);
      doc.text(activeTenant.name || 'N/A', r_x + 4, sigY + 13);

      doc.line(r_x + 4, sigY + 15, r_x + sigBoxWidth - 4, sigY + 15);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(130, 130, 120);
      doc.text('Resident Consent Signature', r_x + 4, sigY + 20);

      const sanitizedName = activeTenant.name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      doc.save(`homestead_lease_${activeLease.id}_${sanitizedName}.pdf`);

    } catch (err) {
      console.error('Error generating lease PDF:', err);
      alert('Could not export PDF: ' + (err instanceof Error ? err.message : String(err)));
    }
  };

  if (!activeTenant) {
    return (
      <div className="bg-white p-12 text-center rounded-3xl border border-[#E6E2D3]">
        <p className="text-[#7A7A6E] font-serif font-bold text-sm">No tenants registered on system. Please onboard tenants in the Manager Panel to activate Portal access.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6" id="tenant-portal">
      {/* Selector banner representing occupant switching */}
      <div className="bg-[#3E3E32] p-5 rounded-3xl text-white flex flex-col md:flex-row justify-between items-center gap-4 border border-[#2D2D2A] shadow-sm" id="tenant-selector-panel">
        <div>
          <span className="text-[10px] font-bold tracking-wider bg-[#5A5A40] text-[#FBFBF9] px-2.5 py-1 rounded-md uppercase">
            Tenant Self-Service Portal
          </span>
          <h2 className="text-xl font-serif font-bold mt-2">Welcome back, {activeTenant.name}!</h2>
          <p className="text-xxs text-[#C2BEAD] mt-1 flex items-center gap-1 font-semibold">
            <MapPin className="h-3.5 w-3.5 text-[#C2BEAD]" /> Linked Unit: {activeProperty ? activeProperty.name : 'Apt Room'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] text-[#C2BEAD] font-bold uppercase tracking-wider">Viewing as resident:</span>
          <select
            className="text-xs font-bold text-[#2D2D2A] bg-white border border-[#5A5A40] rounded-xl py-2 pl-3 pr-8 outline-hidden cursor-pointer shadow-sm"
            value={selectedTenantId}
            onChange={(e) => {
              setSelectedTenantId(e.target.value);
              setActiveTab('dashboard'); // reset tab on layout swap
            }}
          >
            {activeTenants.map(t => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Tab navigators */}
      <div className="flex gap-1.5 border-b border-[#E6E2D3] pb-px" id="tenant-tabs">
        {[
          { key: 'dashboard', label: 'Dashboard', icon: Building },
          { key: 'payments', label: 'Rent Payments', icon: CreditCard },
          { key: 'maintenance', label: 'Submit Repairs', icon: Wrench },
          { key: 'lease', label: 'Lease Contract', icon: FileText }
        ].map(tb => {
          const Icon = tb.icon;
          return (
            <button
              key={tb.key}
              onClick={() => setActiveTab(tb.key as any)}
              className={`flex items-center gap-2 px-4.5 py-3 rounded-t-2xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === tb.key 
                  ? 'bg-white text-[#5A5A40] border-t border-x border-[#E6E2D3] border-b-white translate-y-px z-10' 
                  : 'text-[#7A7A6E] hover:text-[#3E3E32] bg-[#F5F5F0]/60 hover:bg-[#F5F5F0]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tb.label}</span>
            </button>
          );
        })}
      </div>

      {/* RENDER ACTIVE GRAPHIC TAB */}
      <div id="tenant-core-view">
        {/* TAB 1: DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6" id="tenant-tab-dashboard">
            {/* Short specs card */}
            <div className="bg-white rounded-3xl border border-[#E6E2D3] shadow-sm overflow-hidden flex flex-col justify-between">
              <div>
                <div className="relative h-40 w-full overflow-hidden bg-[#FBFBF9]">
                  {activeProperty && (
                    <img 
                      referrerPolicy="no-referrer"
                      src={activeProperty.photoUrl} 
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  )}
                  <span className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-md font-mono text-[9px] font-bold text-white bg-[#3E3E32]/90 uppercase">
                    Occupied Unit
                  </span>
                </div>
                <div className="p-5 space-y-1">
                  <h3 className="font-serif font-bold text-[#3E3E32] text-sm">{activeProperty?.name}</h3>
                  <p className="text-xxs text-[#7A7A6E] font-semibold">Address: {activeProperty?.address}</p>
                  <p className="text-xs text-[#2D2D2A] mt-2.5 line-clamp-2">{activeProperty?.description}</p>
                </div>
              </div>

              <div className="p-5 pt-0 border-t border-[#F5F5F0] mt-4 flex justify-between items-center text-xs font-bold">
                <span className="text-[#7A7A6E]">Monthly Rent Fee:</span>
                <span className="font-sans font-bold text-[#5A5A40] text-sm">Ksh {activeProperty?.rentAmount}</span>
              </div>
            </div>

            {/* Inflow Bills due status */}
            <div className="bg-white rounded-3xl border border-[#E6E2D3] shadow-sm p-5 flex flex-col justify-between">
              <div>
                <h3 className="font-serif font-bold text-[#3E3E32] text-sm mb-3">Finance & Payment Due Dates</h3>
                
                {/* Find first outstanding bill */}
                {(() => {
                  const bill = tenantInvoices.find(b => b.status !== 'paid');
                  if (bill) {
                    return (
                      <div className="bg-amber-50/55 border border-amber-200/50 p-4 rounded-2xl space-y-2 text-xs">
                        <div className="flex gap-2 items-start text-amber-950">
                          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-amber-700" />
                          <div>
                            <p className="font-bold text-[#2D2D2A]">Next Rent Bill Due!</p>
                            <p className="text-xxs mt-1 font-semibold font-mono text-[#7A7A6E]">Amount: Ksh {bill.amount}</p>
                            <p className="text-xxs mt-0.5 font-semibold font-mono text-[#7A7A6E]">Pay before: {bill.dueDate}</p>
                          </div>
                        </div>

                        {bill.status === 'overdue' && (
                          <span className="inline-block px-2 py-0.5 rounded text-[10px] bg-rose-100 text-rose-700 animate-pulse font-extrabold uppercase border border-rose-200">
                            OVERDUE
                          </span>
                        )}

                        <button
                          onClick={() => {
                            setPayingInvoice(bill);
                            setActiveTab('payments');
                          }}
                          className="w-full mt-4 py-2.5 bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white rounded-xl text-xxs font-extrabold uppercase tracking-wider cursor-pointer"
                        >
                          Express Pay with Stripe
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div className="bg-[#8F9477]/10 border border-[#8F9477]/30 p-4 rounded-xl text-center space-y-2 text-xs text-[#3E3E32] font-semibold" id="all-billed-ok">
                      <CheckCircle className="h-6 w-6 text-[#5A5A40] mx-auto" />
                      <p className="font-bold text-sm text-[#3E3E32]">Account fully current!</p>
                      <p className="text-xxs text-[#7A7A6E] font-semibold">All generated rent statements are settled of credit balance. Thanks!</p>
                    </div>
                  );
                })()}
              </div>

              <div className="text-[10px] text-[#7A7A6E] text-center italic mt-4 font-bold">
                Automatic scheduled payments run every {activeTenant.rentDueDate}th of month.
              </div>
            </div>

            {/* Active tracking ticket panel */}
            <div className="bg-white rounded-3xl border border-[#E6E2D3] shadow-sm p-5 flex flex-col justify-between">
              <div>
                <h3 className="font-serif font-bold text-[#3E3E32] text-sm mb-3">Your Support Tickets ({tenantTickets.length})</h3>
                <div className="space-y-2 max-h-48 overflow-y-auto" id="tenant-mini-tickets">
                  {tenantTickets.map(t => (
                    <div key={t.id} className="bg-[#F5F5F0]/70 p-3.5 rounded-xl border border-[#E6E2D3]/60 flex items-center justify-between transition-all hover:bg-[#F5F5F0] text-xs">
                      <div>
                        <p className="font-bold text-[#3E3E32] line-clamp-1">{t.title}</p>
                        <p className="text-[10px] text-[#5A5A40] mt-1 font-extrabold bg-[#E6E2D3]/40 border border-[#E6E2D3] rounded-md px-1.5 w-max capitalize">Status: {t.status}</p>
                      </div>
                      <span className={`h-2.5 w-2.5 rounded-full ${
                        t.status === 'open' ? 'bg-amber-500' : t.status === 'in_progress' ? 'bg-blue-500' : 'bg-[#5A5A40]'
                      }`} />
                    </div>
                  ))}

                  {tenantTickets.length === 0 && (
                    <div className="text-center py-6 text-[#7A7A6E] text-[11px] space-y-2">
                      <Wrench className="h-5 w-5 text-[#7A7A6E]/70 mx-auto" />
                      <p className="font-bold text-[#3E3E32] font-serif">No support requests lodged.</p>
                      <p className="text-xxs text-[#7A7A6E]">Everything looks fine with your property!</p>
                    </div>
                  )}
                </div>
              </div>

              <button
                onClick={() => setActiveTab('maintenance')}
                className="w-full py-2.5 bg-[#F5F5F0] border border-[#E6E2D3] text-[#5A5A40] hover:bg-[#E6E2D3]/40 font-bold text-xxs uppercase tracking-wider rounded-xl text-center shadow-sm mt-4 cursor-pointer"
              >
                File Support Ticket
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: INVOICES & PAYMENTS */}
        {activeTab === 'payments' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="tenant-tab-payments">
            <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E6E2D3] shadow-sm p-6 space-y-4">
              <div>
                <h3 className="font-serif font-bold text-[#3E3E32] text-sm">Rent Billing Statements</h3>
                <p className="text-xs text-[#7A7A6E]">Track current and historic property rent invoices.</p>
              </div>

              <div className="space-y-3" id="tenant-invoice-ledger">
                {tenantInvoices.map(inv => (
                  <div key={inv.id} className="bg-[#F5F5F0]/60 rounded-2xl p-4 border border-[#E6E2D3]/50 flex items-center justify-between text-xs hover:bg-[#F5F5F0]/90 transition-colors">
                    <div className="space-y-1">
                      <p className="font-bold text-[#2D2D2A]">{inv.month} Rent invoice</p>
                      <p className="text-[10px] text-[#7A7A6E] font-mono">Invoice reference: #{inv.id}</p>
                      <p className="text-[10px] text-[#7A7A6E] font-mono">Due settlement: {inv.dueDate}</p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="font-bold text-[#3E3E32] text-sm font-mono font-bold">Ksh {inv.amount}</p>
                        <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase mt-1 inline-block border ${
                          inv.status === 'paid' 
                            ? 'bg-[#8F9477]/10 text-[#5A5A40] border-[#8F9477]/35' 
                            : inv.status === 'overdue' 
                            ? 'bg-rose-50 text-rose-700 animate-pulse font-extrabold border border-rose-250' 
                            : 'bg-amber-50 text-amber-700 font-bold border border-amber-250'
                        }`}>
                          {inv.status}
                        </span>
                      </div>

                      {inv.status !== 'paid' && (
                        <button
                          onClick={() => {
                            setPayingInvoice(inv);
                            setPaymentDone(false);
                          }}
                          className="px-3.5 py-1.5 bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white text-xxs font-extrabold uppercase tracking-wider rounded-lg shadow-xxs transition-all cursor-pointer"
                        >
                          Pay Bill
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {tenantInvoices.length === 0 && (
                  <div className="text-center py-10 text-slate-405" id="payments-null">
                    No active invoice directories configured.
                  </div>
                )}
              </div>
            </div>

            {/* Interactive Payment Drawer (Right) */}
            <div className="lg:col-span-5">
              {payingInvoice ? (
                <div className="bg-white rounded-3xl border border-[#E6E2D3] p-5 space-y-4" id="simulated-stripe-bank-checkout">
                  <div className="flex justify-between items-center border-b border-[#F5F5F0] pb-3">
                    <div>
                      <span className="text-xxs font-bold text-[#5A5A40] bg-[#E6E2D3]/40 px-2.5 py-0.5 rounded uppercase">
                        Secure Sandbox Checkout
                      </span>
                      <h3 className="font-serif font-bold text-[#3E3E32] text-sm mt-1">{payingInvoice.month} Rent</h3>
                    </div>
                    <button onClick={() => setPayingInvoice(null)} className="text-[#7A7A6E] hover:text-[#5A5A40] cursor-pointer">
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  {paymentDone ? (
                    <div className="bg-[#8F9477]/10 border border-[#8F9477]/30 p-6 text-center rounded-xl space-y-2 text-[#3E3E32]" id="payment-success-splash">
                      <CheckCircle className="h-10 w-10 text-[#5A5A40] mx-auto animate-bounce" />
                      <p className="font-serif font-bold text-sm">Receipt Issued & Settled</p>
                      <p className="text-xxs">Your payment of <strong>Ksh {(tenantPaidAmount ? parseFloat(tenantPaidAmount) : payingInvoice.amount).toLocaleString()}</strong> was approved & posted via {paymentMethod}!</p>
                    </div>
                  ) : (
                    <form onSubmit={handlePay} className="space-y-4 text-xs font-semibold text-[#2D2D2A]">
                      {/* Cost items */}
                      <div className="p-3 bg-slate-50 border border-[#E6E2D3] rounded-lg flex items-center justify-between text-[#2D2D2A]" id="checkout-amount">
                        <span className="font-bold">Total Rent Due:</span>
                        <div className="text-right font-mono font-bold text-[#5A5A40] text-sm">
                          Ksh {payingInvoice.amount.toLocaleString()}
                        </div>
                      </div>

                      {/* Payment processors toggler */}
                      <div className="space-y-1">
                        <label className="block text-[#7A7A6E] font-bold uppercase tracking-wider text-xxs">Choose Gateway or Manual Method</label>
                        <div className="grid grid-cols-2 gap-2 text-[10px] font-bold uppercase select-none">
                          {[
                            { key: 'stripe', label: '💳 Stripe API' },
                            { key: 'paypal', label: '📱 PayPal' },
                            { key: 'bank_transfer', label: '🏦 Bank wire' },
                            { key: 'mpesa', label: '📲 M-Pesa Mobile' },
                            { key: 'cash', label: '💵 Offline/Cash' }
                          ].map(gateway => (
                            <div
                              key={gateway.key}
                              type="button"
                              onClick={() => setPaymentMethod(gateway.key as any)}
                              className={`py-2 text-center rounded-lg border hover:bg-[#F5F5F0] cursor-pointer col-span-1 leading-normal ${
                                paymentMethod === gateway.key 
                                  ? 'bg-[#3E3E32] text-white border-[#3E3E32]' 
                                  : 'bg-white border-[#E6E2D3] text-[#7A7A6E]'
                              }`}
                            >
                              {gateway.label}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Strype Simulator Card inputs */}
                      {paymentMethod === 'stripe' && (
                        <div className="space-y-3 bg-[#FBFBF9] p-4 border border-[#E6E2D3] rounded-xl" id="gateway-stripe-form">
                          <p className="text-xxs text-[#7A7A6E] font-medium uppercase tracking-wider flex items-center gap-1">
                            <CreditCard className="h-3.5 w-3.5 text-[#5A5A40]" /> Stripe Credit card particulars
                          </p>
                          <div className="space-y-1">
                            <label className="text-[10px] uppercase text-[#7A7A6E] font-bold">Mock Card Number</label>
                            <input
                              type="text"
                              required
                              className="w-full text-xs font-medium p-2 bg-white border border-[#E6E2D3] focus:border-[#5A5A40] rounded font-mono"
                              value={ccNumber}
                              onChange={(e) => setCcNumber(e.target.value)}
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[10px] uppercase text-[#7A7A6E] font-bold">Expiration Date</label>
                              <input
                                type="text"
                                required
                                className="w-full text-xs font-medium p-2 bg-white border border-[#E6E2D3] focus:border-[#5A5A40] rounded font-mono"
                                value={ccExpiry}
                                onChange={(e) => setCcExpiry(e.target.value)}
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] uppercase text-[#7A7A6E] font-bold">CVV Code</label>
                              <input
                                type="password"
                                required
                                className="w-full text-xs font-medium p-2 bg-white border border-[#E6E2D3] focus:border-[#5A5A40] rounded font-mono"
                                value={ccCvv}
                                onChange={(e) => setCcCvv(e.target.value)}
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      {paymentMethod === 'paypal' && (
                        <div className="bg-amber-50/50 p-4 rounded-xl border border-amber-100 text-center text-[#2D2D2A] space-y-1" id="gateway-paypal-form">
                          <p className="font-bold text-amber-700">Simulate PayPal Checkout Redirect</p>
                          <p className="text-[10px] text-slate-500 font-semibold">Will authenticate via temporary OAuth frame sandbox upon prompt confirmation.</p>
                        </div>
                      )}

                      {paymentMethod === 'bank_transfer' && (
                        <div className="bg-[#F5F5F0] p-4 rounded-xl border border-[#E6E2D3] space-y-2 text-[#2D2D2A]" id="gateway-ach-form">
                          <p className="font-bold text-[#3E3E32] text-xxs uppercase tracking-wider">ACH Direct Deposit</p>
                          <p className="text-[10px] leading-relaxed">Routing Number: <strong>021000021</strong><br />Checking Account number: <strong>*****8824</strong></p>
                        </div>
                      )}

                      {/* Manual Mobile Payment / M-Pesa Verification */}
                      {paymentMethod === 'mpesa' && (
                        <div className="space-y-3 bg-emerald-50/65 p-4 border border-emerald-200/50 rounded-xl" id="gateway-mpesa-form">
                          <p className="text-xxs text-emerald-800 font-bold uppercase tracking-wider flex items-center gap-1">
                            📲 LIPA NA M-PESA PAYBILL VERIFICATION
                          </p>
                          <p className="text-[10px] text-emerald-900 leading-normal font-semibold">
                            Paybill Number: <strong className="text-emerald-950">882441</strong><br />
                            Account Number: <strong className="text-emerald-950">{payingInvoice.id}</strong>
                          </p>
                          
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[10px] uppercase text-[#7A7A6E] font-bold">M-Pesa Ref Code *</label>
                              <input
                                type="text"
                                required
                                placeholder="e.g. SGR9XM924L"
                                className="w-full text-xs font-bold p-2 bg-white border border-[#E6E2D3] focus:border-[#5A5A40] rounded font-mono uppercase"
                                value={tenantRefCode}
                                onChange={(e) => setTenantRefCode(e.target.value)}
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] uppercase text-[#7A7A6E] font-bold">Amount Paid (Ksh) *</label>
                              <input
                                type="number"
                                required
                                placeholder={payingInvoice.amount.toString()}
                                className="w-full text-xs font-bold p-2 bg-white border border-[#E6E2D3] focus:border-[#5A5A40] rounded font-mono"
                                value={tenantPaidAmount}
                                onChange={(e) => setTenantPaidAmount(e.target.value)}
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Manual Cash Submission */}
                      {paymentMethod === 'cash' && (
                        <div className="space-y-3 bg-amber-50/50 p-4 border border-amber-200/50 rounded-xl" id="gateway-cash-form">
                          <p className="text-xxs text-amber-800 font-bold uppercase tracking-wider flex items-center gap-1">
                            💵 MANUAL CASH RECEIPT DEPOSIT
                          </p>
                          <p className="text-[10px] text-amber-900 leading-normal font-semibold">
                            Deliver cash to the Property Manager's desk or schedule an agent pickup. Enter confirmation code below.
                          </p>
                          
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[10px] uppercase text-[#7A7A6E] font-bold">Manager Memo *</label>
                              <input
                                type="text"
                                required
                                placeholder="e.g. Cash handed to desk"
                                className="w-full text-xs font-medium p-2 bg-white border border-[#E6E2D3] focus:border-[#5A5A40] rounded"
                                value={tenantRefCode}
                                onChange={(e) => setTenantRefCode(e.target.value)}
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] uppercase text-[#7A7A6E] font-bold">Amount Paid (Ksh) *</label>
                              <input
                                type="number"
                                required
                                placeholder={payingInvoice.amount.toString()}
                                className="w-full text-xs font-bold p-2 bg-white border border-[#E6E2D3] focus:border-[#5A5A40] rounded font-mono"
                                value={tenantPaidAmount}
                                onChange={(e) => setTenantPaidAmount(e.target.value)}
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={isProcessingPayment}
                        className="w-full py-2.5 bg-[#5A5A40] hover:bg-[#5A5A40]/90 disabled:bg-slate-200 text-white rounded-lg text-xs font-extrabold uppercase tracking-wider cursor-pointer"
                      >
                        {isProcessingPayment 
                          ? 'Settling payment with Homestead systems...' 
                          : paymentMethod === 'mpesa' || paymentMethod === 'cash' 
                          ? 'Submit Manual Payment Receipt' 
                          : 'Authorize Sandbox Payment Gateway'}
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                <div className="bg-[#F5F5F0]/30 border border-dashed border-[#E6E2D3] rounded-3xl p-8 py-16 text-center text-[#7A7A6E] font-semibold h-full flex flex-col justify-center items-center space-y-2" id="unselected-checkout-bill">
                  <Coins className="h-6 w-6 text-[#7A7A6E]/80" />
                  <p className="text-sm font-serif font-bold text-[#3E3E32]">Select an Outstanding Bill</p>
                  <p className="text-xxs font-semibold text-[#7A7A6E] max-w-[200px] mx-auto">Click pay on any due statement to test our simulated interactive credit card processing flows.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: MAINTENANCE REQUEST SUBMISSION */}
        {activeTab === 'maintenance' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="tenant-tab-maintenance">
            {/* Form */}
            <div className="lg:col-span-6 bg-white p-6 rounded-3xl border border-[#E6E2D3] shadow-sm space-y-5">
              <div>
                <h3 className="font-serif font-bold text-[#3E3E32] text-sm">Submit Maintenance Request</h3>
                <p className="text-xs text-[#7A7A6E]">Report physical defect items to management immediately.</p>
              </div>

              <form onSubmit={submitTicket} className="space-y-4 text-xs font-semibold text-[#2D2D2A]">
                <div className="space-y-1">
                  <label className="block text-[#7A7A6E] uppercase tracking-wide text-[10px] font-bold">Trouble Ticket Title *</label>
                  <input
                    type="text"
                    required
                    className="w-full text-xs font-medium p-2.5 bg-[#F5F5F0] border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden"
                    placeholder="e.g. Sinky water leaking onto floor"
                    value={maintTitle}
                    onChange={(e) => setMaintTitle(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-[#7A7A6E] uppercase tracking-wide text-[10px] font-bold">Category Scope</label>
                    <select
                      className="w-full text-xs font-medium p-2.5 bg-[#F5F5F0] border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden cursor-pointer"
                      value={maintCategory}
                      onChange={(e) => setMaintCategory(e.target.value as any)}
                    >
                      <option value="plumbing">Plumbing / Pipe systems</option>
                      <option value="electrical">Electrical Grid / Outlets</option>
                      <option value="hvac">HVAC Heat & Coolers</option>
                      <option value="appliance">Appliance repair</option>
                      <option value="structural">Structural walls / Windows</option>
                      <option value="pest_control">Pest Exterminator</option>
                      <option value="other">Other Outlets</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[#7A7A6E] uppercase tracking-wide text-[10px] font-bold">Priority Urgency</label>
                    <select
                      className="w-full text-xs font-medium p-2.5 bg-[#F5F5F0] border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden cursor-pointer"
                      value={maintPriority}
                      onChange={(e) => setMaintPriority(e.target.value as any)}
                    >
                      <option value="low">Low Support</option>
                      <option value="medium">Medium schedule</option>
                      <option value="high">High emergency</option>
                      <option value="urgent">Urgent Fire / Flood danger</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[#7A7A6E] uppercase tracking-wide text-[10px] font-bold">Breakdown Description *</label>
                  <textarea
                    rows={4}
                    required
                    className="w-full text-xs font-medium p-2.5 bg-[#F5F5F0] border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden resize-none"
                    placeholder="Details including timing, area name, and sounds help engineers resolve issues faster..."
                    value={maintDesc}
                    onChange={(e) => setMaintDesc(e.target.value)}
                  />
                </div>

                {/* Tenant photo upload support simulation */}
                <div className="space-y-2">
                  <label className="block text-[#7A7A6E] uppercase tracking-wide text-[10px] font-bold">
                    Attach Snapshots (Add multiple)
                  </label>
                  <div 
                    className="border border-dashed border-[#E6E2D3] hover:border-[#5A5A40] p-4 text-center rounded-xl bg-[#FBFBF9] space-y-2 cursor-pointer flex flex-col items-center justify-center transition-all animate-fadeIn"
                    onClick={() => maintPhotoInputRef.current?.click()}
                  >
                    <Upload className="h-5 w-5 text-[#5A5A40]" />
                    <span className="text-[10px] font-bold uppercase text-[#7A7A6E]">Provide Defect Snapshots</span>
                    <span className="text-[9px] text-[#7A7A6E] italic">
                      Choose one or more photos of the issue to attach.
                    </span>
                    <input 
                      type="file" 
                      accept="image/*" 
                      multiple
                      className="hidden" 
                      ref={maintPhotoInputRef}
                      onChange={handleMaintPhotoUpload}
                    />
                  </div>

                  {/* List of currently chosen files with remove action */}
                  {maintPhotoUrls.length > 0 && (
                    <div className="space-y-1.5" id="tenant-upload-attachments-list">
                      <p className="text-[9px] font-extrabold uppercase text-[#5A5A40] flex items-center gap-1">
                        📎 Loaded Attachments ({maintPhotoUrls.length})
                      </p>
                      <div className="grid grid-cols-4 gap-2">
                        {maintPhotoUrls.map((photo, i) => (
                          <div 
                            key={i} 
                            className="relative group bg-[#F5F5F0] border border-[#E6E2D3] rounded-lg h-14 overflow-hidden shadow-2xs"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <img 
                              referrerPolicy="no-referrer"
                              src={photo} 
                              alt={`Loaded snapshot ${i + 1}`} 
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => removeUploadedMaintPhoto(i)}
                              className="absolute top-1 right-1 p-0.5 bg-black/60 text-white hover:bg-rose-600 rounded-full cursor-pointer transition-colors flex items-center justify-center"
                              title="Delete snapshot"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1"
                >
                  <Send className="h-4 w-4" /> Transit support Ticket
                </button>
              </form>
            </div>

            {/* Existing tracking lists */}
            <div className="lg:col-span-6 bg-white p-6 rounded-3xl border border-[#E6E2D3] shadow-sm space-y-5">
              <div>
                <h3 className="font-serif font-bold text-[#3E3E32] text-sm">Logged Technical History</h3>
                <p className="text-xs text-[#7A7A6E]">Monitor the live dispatch status of reported issues.</p>
              </div>

              <div className="space-y-3 max-h-[500px] overflow-y-auto" id="tenant-current-tickets">
                {tenantTickets.map(ticket => (
                  <div key={ticket.id} className="bg-[#F5F5F0]/50 p-4.5 border border-[#E6E2D3]/60 rounded-2xl space-y-2 text-xs">
                    <div className="flex justify-between items-start">
                      <span className="text-xxs font-mono text-[#7A7A6E]">Ticket ID: #{ticket.id}</span>
                      <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                        ticket.status === 'open' 
                          ? 'bg-amber-50 text-amber-700 border-amber-200' 
                          : ticket.status === 'in_progress' 
                          ? 'bg-blue-50 text-blue-700 border-blue-200 animate-pulse' 
                          : 'bg-[#8F9477]/10 text-[#5A5A40] border-[#8F9477]/35'
                      }`}>
                        {ticket.status}
                      </span>
                    </div>

                    <h4 className="font-serif font-bold text-[#3E3E32] text-sm">{ticket.title}</h4>
                    <p className="text-[#2D2D2A] leading-relaxed font-semibold italic">"{ticket.description}"</p>

                    <div className="pt-2 border-t border-[#E6E2D3]/40 flex flex-col sm:flex-row sm:items-center sm:justify-between text-xxs font-medium text-[#7A7A6E] gap-1">
                      <span>Date logged: {ticket.createdAt}</span>
                      <span>Category: {ticket.category}</span>
                      <span>Priority: {ticket.priority}</span>
                    </div>

                    {ticket.assignedTo && (
                      <p className="text-xxs font-bold text-[#5A5A40] bg-[#E6E2D3]/40 p-2.5 border border-[#E6E2D3]/55 rounded-xl flex items-center gap-1">
                        <Wrench className="h-3.5 w-3.5" /> Dispatched to contractor: {ticket.assignedTo}
                      </p>
                    )}

                    {/* Miniature support attachment preview */}
                    {(() => {
                      const photos = ticket.imageUrls && ticket.imageUrls.length > 0
                        ? ticket.imageUrls
                        : (ticket.imageUrl ? [ticket.imageUrl] : []);
                      
                      if (photos.length === 0) return null;

                      return (
                        <div className="pt-2 border-t border-[#E6E2D3]/40 space-y-1">
                          <p className="text-[10px] font-bold text-[#7A7A6E] uppercase flex items-center gap-1">
                            <ImageIcon className="h-3 w-3 text-[#5A5A40]" /> Attached Snaps ({photos.length})
                          </p>
                          <div className="flex gap-1.5 overflow-x-auto py-1 scrollbar-hide">
                            {photos.map((photo, pIdx) => (
                              <div
                                key={pIdx}
                                onClick={() => {
                                  setTenantLightboxTicketId(ticket.id);
                                  setTenantLightboxPhotoIndex(pIdx);
                                }}
                                className="relative h-11 w-14 rounded-md overflow-hidden bg-slate-100 border border-[#E6E2D3] cursor-pointer shrink-0 hover:border-[#5A5A40] transition-colors"
                              >
                                <img
                                  referrerPolicy="no-referrer"
                                  src={photo}
                                  alt="ticket upload"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                ))}

                {tenantTickets.length === 0 && (
                  <div className="text-center py-16 text-[#7A7A6E] space-y-2">
                    <Wrench className="h-8 w-8 mx-auto text-[#7A7A6E]/70" />
                    <p className="font-serif font-bold text-sm text-[#3E3E32]">No maintenance requests found.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: LEASE DISPLAY */}
        {activeTab === 'lease' && (
          <div className="bg-white rounded-3xl border border-[#E6E2D3] p-6 space-y-6 shadow-sm max-w-3xl mx-auto" id="tenant-tab-lease">
            <div className="flex items-center justify-between border-b border-[#E6E2D3]/40 pb-4">
              <div>
                <h3 className="font-serif font-bold text-[#3E3E32] text-base">Active Rental Lease Covenant</h3>
                <p className="text-xs text-[#7A7A6E] font-semibold font-mono">Lease Reference Code: #{activeLease?.id || 'LE-UNKNOWN'}</p>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3.5 py-2 hover:bg-[#F5F5F0] bg-white border border-[#E6E2D3] rounded-xl text-xs font-bold text-[#5A5A40] shadow-sm transition-colors cursor-pointer"
                  id="btn-print-lease"
                >
                  <Printer className="h-3.5 w-3.5 text-[#5A5A40]" /> Print Agreement
                </button>
                <button 
                  onClick={handleDownloadPDF}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white border border-transparent rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer"
                  id="btn-download-lease"
                >
                  <Download className="h-3.5 w-3.5" /> Download Lease (PDF)
                </button>
              </div>
            </div>

            {activeLease ? (
              <div className="space-y-6">
                {/* Agreement letter box mockup */}
                <div className="bg-[#FBFBF9] border border-[#E6E2D3] p-8 rounded-2xl font-serif text-sm leading-relaxed text-[#2D2D2A] font-medium tracking-wide whitespace-pre-wrap max-h-[50vh] overflow-y-auto shadow-inner">
                  {activeLease.terms}
                </div>

                <div className="grid grid-cols-2 gap-4 border-t border-[#E6E2D3]/40 pt-5 text-xs text-[#7A7A6E]" id="lease-signature-blocks">
                  <div className="space-y-2 p-3.5 bg-[#F5F5F0] border border-[#E6E2D3]/40 rounded-xl">
                    <p className="text-[#7A7A6E] uppercase tracking-wider text-[10px] font-bold">Authorized Landlord representative</p>
                    <p className="font-bold text-[#3E3E32]">Homestead Pro Property Services Inc.</p>
                    <div className="h-10 flex items-end">
                      <span className="font-serif italic border-b border-[#2D2D2A] w-40 text-sm font-bold text-[#2D2D2A] pb-1">Homestead Pro Executive</span>
                    </div>
                  </div>

                  <div className="space-y-2 p-3.5 bg-[#F5F5F0] border border-[#E6E2D3]/40 rounded-xl">
                    <p className="text-[#7A7A6E] uppercase tracking-wider text-[10px] font-bold">Registered occupying Resident</p>
                    <p className="font-bold text-[#3E3E32]">{activeTenant.name}</p>
                    <div className="h-10 flex items-end">
                      <span className="font-serif italic border-b border-[#2D2D2A] w-40 text-sm font-bold text-[#2D2D2A] pb-1">{activeTenant.name}</span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-center italic py-8 text-[#7A7A6E] font-serif font-bold text-sm">Lease document is missing or expired.</p>
            )}
          </div>
        )}
      </div>

      {/* Dynamic Fullscreen Lightbox Modal for Tenant views */}
      {(() => {
        if (tenantLightboxTicketId !== null) {
          const currentTicket = maintenanceRequests.find(t => t.id === tenantLightboxTicketId);
          if (!currentTicket) return null;

          const ticketPhotos = currentTicket.imageUrls && currentTicket.imageUrls.length > 0
            ? currentTicket.imageUrls
            : (currentTicket.imageUrl ? [currentTicket.imageUrl] : []);

          if (ticketPhotos.length === 0 || tenantLightboxPhotoIndex < 0 || tenantLightboxPhotoIndex >= ticketPhotos.length) {
            return null;
          }

          const currentPhoto = ticketPhotos[tenantLightboxPhotoIndex];

          const handlePrev = (e: React.MouseEvent) => {
            e.stopPropagation();
            setTenantLightboxPhotoIndex(prev => (prev > 0 ? prev - 1 : ticketPhotos.length - 1));
          };

          const handleNext = (e: React.MouseEvent) => {
            e.stopPropagation();
            setTenantLightboxPhotoIndex(prev => (prev < ticketPhotos.length - 1 ? prev + 1 : 0));
          };

          return (
            <div 
              className="fixed inset-0 z-55 bg-[#2D2D2A]/95 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 select-none"
              onClick={() => setTenantLightboxTicketId(null)}
              id="tenant-lightbox-modal"
            >
              {/* Header */}
              <div className="flex items-center justify-between text-white w-full max-w-5xl mx-auto border-b border-white/10 pb-4">
                <div>
                  <span className="text-[9px] font-mono font-bold uppercase tracking-widest text-[#C2BEAD]">
                    Resident Attachment Preview
                  </span>
                  <h4 className="text-sm font-serif font-bold text-white line-clamp-1">{currentTicket.title}</h4>
                </div>
                
                <div className="flex items-center gap-4">
                  <span className="text-xxs font-mono bg-white/10 px-3 py-1 rounded-full font-bold">
                    {tenantLightboxPhotoIndex + 1} / {ticketPhotos.length}
                  </span>
                  <button
                    onClick={() => setTenantLightboxTicketId(null)}
                    className="p-2 hover:bg-white/15 bg-white/5 border border-white/10 text-white rounded-full transition-colors cursor-pointer"
                    title="Close gallery viewer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Main slide arena */}
              <div className="flex-1 flex items-center justify-between w-full max-w-5xl mx-auto py-4 relative">
                {/* Left arrow controls */}
                <button
                  type="button"
                  onClick={handlePrev}
                  className="p-3 sm:p-4 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-white transition-all cursor-pointer backdrop-blur-xs hover:scale-105 active:scale-95 shrink-0"
                  aria-label="Previous image"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>

                {/* Picture layout card */}
                <div className="flex-1 flex items-center justify-center h-full px-4" onClick={(e) => e.stopPropagation()}>
                  <img
                    referrerPolicy="no-referrer"
                    src={currentPhoto}
                    alt={`Attachment preview ${tenantLightboxPhotoIndex + 1}`}
                    className="max-h-[65vh] max-w-full object-contain rounded-2xl shadow-2xl border border-white/10 select-none animate-scaleIn"
                  />
                </div>

                {/* Right arrow controls */}
                <button
                  type="button"
                  onClick={handleNext}
                  className="p-3 sm:p-4 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-white transition-all cursor-pointer backdrop-blur-xs hover:scale-105 active:scale-95 shrink-0"
                  aria-label="Next image"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              </div>

              {/* Navigation timeline carousel at bottom */}
              <div 
                className="w-full max-w-2xl mx-auto bg-black/30 border border-white/5 p-3 rounded-2xl backdrop-blur-md flex items-center justify-center gap-2 select-none overflow-x-auto scrollbar-hide"
                onClick={(e) => e.stopPropagation()}
              >
                {ticketPhotos.map((photo, i) => (
                  <button
                    key={i}
                    onClick={() => setTenantLightboxPhotoIndex(i)}
                    className={`relative w-14 h-11 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                      tenantLightboxPhotoIndex === i 
                        ? 'border-[#8F9477] scale-110 shadow-lg' 
                        : 'border-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img 
                      referrerPolicy="no-referrer"
                      src={photo} 
                      alt={`Mini preview ${i + 1}`} 
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          );
        }
        return null;
      })()}
    </div>
  );
}
