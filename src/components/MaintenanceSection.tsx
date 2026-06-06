import React, { useState, useRef, useEffect } from 'react';
import { MaintenanceRequest, Property, Tenant } from '../types';
import { 
  Wrench, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  MapPin, 
  User, 
  Hammer, 
  Search, 
  Check, 
  Tag, 
  Users2, 
  Image as ImageIcon, 
  ChevronLeft, 
  ChevronRight, 
  Maximize2, 
  X, 
  Eye,
  Archive,
  FolderOpen,
  Camera,
  Video,
  VideoOff,
  RotateCw,
  Plus,
  Trash2,
  Folder
} from 'lucide-react';

interface MaintenanceSectionProps {
  requests: MaintenanceRequest[];
  properties: Property[];
  tenants: Tenant[];
  onAssignRequest: (id: string, staffName: string) => void;
  onUpdateStatus: (id: string, status: 'open' | 'in_progress' | 'closed') => void;
  onAddRequest?: (request: MaintenanceRequest) => void;
  onUpdateImages?: (id: string, imageUrls: string[]) => void;
}

export default function MaintenanceSection({
  requests,
  properties,
  tenants,
  onAssignRequest,
  onUpdateStatus,
  onAddRequest,
  onUpdateImages
}: MaintenanceSectionProps) {
  const [selectedTicket, setSelectedTicket] = useState<MaintenanceRequest | null>(null);
  const [assignee, setAssignee] = useState('');
  const [ticketStatusFilter, setTicketStatusFilter] = useState<string>('all');
  const [ticketQuery, setTicketQuery] = useState('');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // --- Create Request States ---
  const [isCreatingRequest, setIsCreatingRequest] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newPropertyId, setNewPropertyId] = useState('');
  const [newTenantId, setNewTenantId] = useState('');
  const [newCategory, setNewCategory] = useState<'plumbing'|'electrical'|'hvac'|'appliance'|'structural'|'pest_control'|'other'>('plumbing');
  const [newPriority, setNewPriority] = useState<'low'|'medium'|'high'|'urgent'>('medium');
  const [newImages, setNewImages] = useState<string[]>([]);

  // --- Camera States ---
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [availableCameras, setAvailableCameras] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [cameraContext, setCameraContext] = useState<'new_ticket' | 'existing_ticket' | null>(null);
  const [cameraError, setCameraError] = useState<string>('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Stop camera tracks helper
  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setIsCameraActive(false);
    setCameraContext(null);
    setCameraError('');
  };

  // Start camera helper
  const startCamera = async (context: 'new_ticket' | 'existing_ticket') => {
    setCameraError('');
    setCameraContext(context);
    setIsCameraActive(true);

    try {
      const initialConstraints: MediaStreamConstraints = {
        video: true
      };
      
      const stream = await navigator.mediaDevices.getUserMedia(initialConstraints);
      setCameraStream(stream);
      
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(device => device.kind === 'videoinput');
      setAvailableCameras(videoDevices);
      
      if (videoDevices.length > 0 && !selectedCameraId) {
        setSelectedCameraId(videoDevices[0].deviceId);
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      console.error('Camera access failed:', err);
      setCameraError(err.message || 'Could not access standard camera devices. Please check permission settings.');
    }
  };

  // Switch camera support
  const handleCameraChange = async (deviceId: string) => {
    setSelectedCameraId(deviceId);
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
    }

    try {
      const constraints: MediaStreamConstraints = {
        video: { deviceId: { exact: deviceId } }
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      console.error('Switch camera failed:', err);
      setCameraError('Failed to switch to selected camera node.');
    }
  };

  // Capture frame process
  const captureSnap = () => {
    if (!videoRef.current || !canvasRef.current) return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    
    if (context) {
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      
      if (cameraContext === 'new_ticket') {
        setNewImages(prev => [...prev, dataUrl]);
      } else if (cameraContext === 'existing_ticket' && selectedTicket) {
        const ticketPhotos = selectedTicket.imageUrls && selectedTicket.imageUrls.length > 0
          ? selectedTicket.imageUrls
          : (selectedTicket.imageUrl ? [selectedTicket.imageUrl] : []);
        
        const nextPhotos = [...ticketPhotos, dataUrl];
        
        setSelectedTicket({
          ...selectedTicket,
          imageUrls: nextPhotos
        });

        if (onUpdateImages) {
          onUpdateImages(selectedTicket.id, nextPhotos);
        }
      }

      stopCamera();
    }
  };

  // Mock snap generator fallback
  const handleGenerateMockSnap = () => {
    const colors = ['#C2BEAD', '#8F9477', '#5A5A40', '#3E3E32', '#7A7A6E'];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];
    const dateStr = new Date().toLocaleString();
    const mockSvgStr = `
      <svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
        <rect width="600" height="400" fill="${randomColor}" opacity="0.15"/>
        <line x1="50" y1="50" x2="550" y2="350" stroke="${randomColor}" stroke-width="4" stroke-dasharray="10, 5"/>
        <line x1="550" y1="50" x2="50" y2="350" stroke="${randomColor}" stroke-width="4" stroke-dasharray="10, 5"/>
        <circle cx="300" cy="200" r="80" fill="none" stroke="${randomColor}" stroke-width="6"/>
        <text x="300" y="150" font-family="'Courier New', monospace" font-size="16" font-weight="bold" fill="#3D3D3D" text-anchor="middle">HOMESTEAD SYSTEM FIELD CAMERA</text>
        <text x="300" y="205" font-family="sans-serif" font-size="20" font-weight="900" fill="${randomColor}" text-anchor="middle">INSPECTION SURVEY CAPTURED</text>
        <text x="300" y="270" font-family="'Courier New', monospace" font-size="11" fill="#777" text-anchor="middle">UTC Log: ${dateStr}</text>
        <text x="300" y="290" font-family="'Courier New', monospace" font-size="11" fill="#777" text-anchor="middle">Property: ${properties[0]?.name || 'Inspected Area'}</text>
      </svg>
    `.trim();
    const dataUrl = 'data:image/svg+xml;base64,' + btoa(mockSvgStr);

    if (cameraContext === 'new_ticket') {
      setNewImages(prev => [...prev, dataUrl]);
    } else if (cameraContext === 'existing_ticket' && selectedTicket) {
      const ticketPhotos = selectedTicket.imageUrls && selectedTicket.imageUrls.length > 0
        ? selectedTicket.imageUrls
        : (selectedTicket.imageUrl ? [selectedTicket.imageUrl] : []);
      
      const nextPhotos = [...ticketPhotos, dataUrl];
      
      setSelectedTicket({
        ...selectedTicket,
        imageUrls: nextPhotos
      });

      if (onUpdateImages) {
        onUpdateImages(selectedTicket.id, nextPhotos);
      }
    }
    stopCamera();
    alert('Inspection photo simulated successfully! Added base64 image representation.');
  };

  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [cameraStream]);

  // Handle New Ticket Submit
  const handleAddNewTicketSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDescription.trim() || !newPropertyId) {
      alert('Please fill out Title, Description and select a Property.');
      return;
    }

    const compiled: MaintenanceRequest = {
      id: `m-req-${Date.now()}`,
      propertyId: newPropertyId,
      tenantId: newTenantId || (tenants.find(t => t.propertyId === newPropertyId)?.id || 'general-resident'),
      title: newTitle.trim(),
      description: newDescription.trim(),
      category: newCategory,
      priority: newPriority,
      status: 'open',
      createdAt: new Date().toISOString().split('T')[0],
      imageUrls: newImages
    };

    if (onAddRequest) {
      onAddRequest(compiled);
      alert('Maintenance Inspection ticket logged successfully!');
      setNewTitle('');
      setNewDescription('');
      setNewPropertyId('');
      setNewTenantId('');
      setNewCategory('plumbing');
      setNewPriority('medium');
      setNewImages([]);
      setIsCreatingRequest(false);
    } else {
      alert('Error: Adding tickets is currently offline.');
    }
  };

  // Archive persistence states
  const [archivedIds, setArchivedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('hsp_archived_tickets');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [showArchived, setShowArchived] = useState<boolean>(false);

  const archiveTickets = (idsToArchive: string[]) => {
    const next = Array.from(new Set([...archivedIds, ...idsToArchive]));
    setArchivedIds(next);
    localStorage.setItem('hsp_archived_tickets', JSON.stringify(next));
  };

  const unarchiveTicket = (id: string) => {
    const next = archivedIds.filter(x => x !== id);
    setArchivedIds(next);
    localStorage.setItem('hsp_archived_tickets', JSON.stringify(next));
  };

  const handleBulkArchive = () => {
    const unarchivedClosedTickets = requests.filter(
      r => r.status === 'closed' && !archivedIds.includes(r.id)
    );
    if (unarchivedClosedTickets.length === 0) return;
    const idsToArchive = unarchivedClosedTickets.map(r => r.id);
    archiveTickets(idsToArchive);
    alert(`Successfully archived ${idsToArchive.length} closed ticket(s).`);
  };

  // Contractor recommendations
  const SPECIALISTS = [
    'Robert & Sons Plumbing',
    'Dave\'s Appliance Repair',
    'Apex Electrics',
    'Elite HVAC Solutions',
    'City Handyman Services',
    'BugBuster Pest Control'
  ];

  const handleAssign = (ticketId: string) => {
    if (!assignee) {
      alert('Please select or specify a maintenance technician.');
      return;
    }
    onAssignRequest(ticketId, assignee);
    onUpdateStatus(ticketId, 'in_progress'); // Auto-sets to 'in_progress' when assigned
    if (selectedTicket) {
      setSelectedTicket({
        ...selectedTicket,
        assignedTo: assignee,
        status: 'in_progress'
      });
    }
    setAssignee('');
  };

  // Archivable tickets are closed tickets that are not currently archived
  const archivableTicketsCount = requests.filter(
    r => r.status === 'closed' && !archivedIds.includes(r.id)
  ).length;

  const filteredTickets = requests.filter(ticket => {
    const property = properties.find(p => p.id === ticket.propertyId);
    const tenant = tenants.find(t => t.id === ticket.tenantId);
    const matchesSearch = ticket.title.toLowerCase().includes(ticketQuery.toLowerCase()) || 
                          (property?.name || '').toLowerCase().includes(ticketQuery.toLowerCase()) ||
                          (tenant?.name || '').toLowerCase().includes(ticketQuery.toLowerCase());
    
    const matchesStatus = ticketStatusFilter === 'all' || ticket.status === ticketStatusFilter;
    
    // Clean-view rules: show archived tickets ONLY when showArchived is checked.
    const isArchived = archivedIds.includes(ticket.id);
    const matchesArchive = showArchived ? isArchived : !isArchived;

    return matchesSearch && matchesStatus && matchesArchive;
  });

  return (
    <div className="space-y-6" id="maintenance-panel">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-serif font-bold tracking-tight text-[#3E3E32]">Maintenance Dispatch</h2>
          <p className="text-sm text-[#7A7A6E]">Coordinate and delegate incoming repair requests to staff technicians.</p>
        </div>
        <button
          onClick={() => {
            setIsCreatingRequest(!isCreatingRequest);
            setSelectedTicket(null); // Close active selected view to focus on form
          }}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs border ${
            isCreatingRequest 
              ? 'bg-[#3E3E32] text-white border-[#3E3E32]' 
              : 'bg-[#5A5A40] text-white border-[#5A5A40] hover:bg-[#5A5A40]/90'
          }`}
        >
          {isCreatingRequest ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {isCreatingRequest ? 'Cancel Log' : 'Create Trouble Ticket'}
        </button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-4" id="maint-stats">
        <div className="bg-white p-5 rounded-3xl border border-[#E6E2D3] shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#7A7A6E]">Total Requests</p>
          <p className="text-2xl font-serif font-bold text-[#3E3E32] mt-1">{requests.length}</p>
          {archivedIds.length > 0 && (
            <p className="text-[9px] text-[#7A7A6E] mt-1 font-semibold font-mono">({archivedIds.length} archived)</p>
          )}
        </div>
        <div className="bg-white p-5 rounded-3xl border border-[#E6E2D3] shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-600">Active / Open</p>
          <p className="text-2xl font-serif font-bold text-amber-600 mt-1">
            {requests.filter(r => r.status === 'open' || r.status === 'in_progress').length}
          </p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-[#E6E2D3] shadow-sm flex flex-col justify-between min-h-[96px]">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A5A40]">Closed / Resolved</p>
            <p className="text-2xl font-serif font-bold text-[#5A5A40] mt-1">
              {requests.filter(r => r.status === 'closed').length}
            </p>
          </div>
          {archivableTicketsCount > 0 && (
            <button
              onClick={handleBulkArchive}
              className="mt-2 text-[9px] bg-[#5A5A40]/10 hover:bg-[#5A5A40] text-[#5A5A40] hover:text-white border border-[#5A5A40]/20 font-extrabold uppercase px-2 py-1 rounded-lg transition-colors font-sans cursor-pointer flex items-center justify-center gap-1 shrink-0 self-start"
              title="Archive all closed cases off primary view"
            >
              <Archive className="h-3 w-3" /> Clean Closed ({archivableTicketsCount})
            </button>
          )}
        </div>
      </div>

      {/* Toolbar filters */}
      <div className="bg-white p-4 rounded-3xl border border-[#E6E2D3] shadow-sm flex flex-col md:flex-row items-center justify-between gap-4" id="maint-toolbar">
        <div className="relative w-full md:w-80">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
            <Search className="h-4 w-4 text-[#7A7A6E]" />
          </span>
          <input
            type="text"
            className="w-full text-xs pl-9 pr-4 py-3 bg-[#F5F5F0] hover:bg-[#F5F5F0]/85 border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden font-semibold text-[#2D2D2A]"
            placeholder="Search keys, builders or details..."
            value={ticketQuery}
            onChange={(e) => setTicketQuery(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start md:self-auto w-full md:w-auto">
          <div className="flex gap-2 scrollbar-hide overflow-x-auto">
            {['all', 'open', 'in_progress', 'closed'].map(st => (
              <button
                key={st}
                onClick={() => setTicketStatusFilter(st)}
                className={`px-3.5 py-2.5 rounded-xl text-xs font-bold capitalize transition-all cursor-pointer ${
                  ticketStatusFilter === st 
                    ? 'bg-[#5A5A40] text-white shadow-xs' 
                    : 'bg-[#F5F5F0] hover:bg-[#F5F5F0]/80 text-[#7A7A6E] border border-[#E6E2D3]'
                }`}
              >
                {st === 'all' ? 'All Tickets' : st.replace('_', ' ')}
              </button>
            ))}
          </div>

          <div className="h-6 w-px bg-[#E6E2D3] hidden sm:block mx-1"></div>

          {/* View Archived checkbox toggle */}
          <label className={`flex items-center gap-2 text-xxs font-extrabold px-3.5 py-2.5 rounded-xl cursor-pointer transition-all border uppercase tracking-wider select-none ${
            showArchived 
              ? 'bg-[#5A5A40]/10 border-[#5A5A40]/30 text-[#3E3E32]' 
              : 'bg-[#F5F5F0] hover:bg-[#E6E2D3]/50 border-[#E6E2D3] text-[#7A7A6E]'
          }`}>
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="accent-[#5A5A40] h-3.5 w-3.5 cursor-pointer rounded-xs"
            />
            <span className="flex items-center gap-1">
              <Archive className="h-3 w-3 text-current" /> Archived ({archivedIds.length})
            </span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="maint-split-pane">
        {/* Tickets List */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E6E2D3] shadow-sm overflow-hidden">
          <div className="divide-y divide-[#F5F5F0]" id="maintenance-tickets">
            {filteredTickets.map((t) => {
              const property = properties.find(p => p.id === t.propertyId);
              const tenant = tenants.find(ten => ten.id === t.tenantId);

              // Category icon helper
              const priorityColors = {
                low: 'bg-[#FBFBF9] text-[#7A7A6E] border-[#E6E2D3]',
                medium: 'bg-[#E6E2D3]/40 text-[#5A5A40] border-[#E6E2D3]/80',
                high: 'bg-[#C2BEAD]/30 text-[#3E3E32] border-[#C2BEAD]/70',
                urgent: 'bg-rose-50 text-rose-700 border-rose-100 border'
              };

              const isTicketArchived = archivedIds.includes(t.id);

              return (
                <div 
                  key={t.id}
                  className={`p-5 hover:bg-[#F5F5F0]/30 cursor-pointer flex justify-between gap-4 transition-all ${
                    selectedTicket?.id === t.id ? 'bg-[#E6E2D3]/30 pl-4 border-l-4 border-[#5A5A40]' : ''
                  }`}
                  onClick={() => setSelectedTicket(t)}
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2.5 py-1 rounded-md text-[9px] font-bold uppercase border ${priorityColors[t.priority] || 'bg-slate-100 text-slate-600'}`}>
                        {t.priority}
                      </span>
                      <span className="text-[10px] font-mono text-[#7A7A6E]">#{t.id}</span>
                      <span className={`px-2.5 py-1 rounded-md text-[9px] font-bold uppercase ${
                        t.status === 'open' 
                          ? 'bg-[#E6E2D3] text-[#5A5A40] border border-[#5A5A40]/10' 
                          : t.status === 'in_progress' 
                          ? 'bg-amber-100 text-amber-805' 
                          : 'bg-[#5A5A40]/10 text-[#5A5A40]'
                      }`}>
                        {t.status}
                      </span>
                      {isTicketArchived && (
                        <span className="px-2.5 py-1 rounded-md text-[9px] font-bold uppercase bg-slate-100 text-slate-500 border border-slate-200/80 flex items-center gap-0.5">
                          <Archive className="h-2.5 w-2.5" /> Archived
                        </span>
                      )}
                    </div>

                    <h4 className="font-bold text-[#3E3E32] text-sm line-clamp-1">{t.title}</h4>

                    <div className="text-xxs text-[#7A7A6E] font-semibold space-y-1">
                      <div className="flex items-center gap-1 font-bold text-[#2D2D2A]">
                        <MapPin className="h-3.5 w-3.5 text-[#5A5A40]" /> {property ? property.name : 'Unknown Property'}
                      </div>
                      <div className="flex items-center gap-1">
                        <User className="h-3.5 w-3.5 text-[#7A7A6E]" /> Reported by: {tenant ? tenant.name : 'Resident'}
                      </div>
                    </div>
                  </div>

                  <div className="text-right space-y-1 min-w-[120px] shrink-0">
                    <span className="text-xxs font-mono text-[#7A7A6E] block">{t.createdAt}</span>
                    <span className="text-xxs text-[#5A5A40] capitalize bg-[#F5F5F0] border border-[#E6E2D3] px-2.5 py-0.5 rounded-md font-bold inline-block">
                      Category: {t.category}
                    </span>
                    {t.assignedTo && (
                      <div className="text-[10px] font-bold text-[#5A5A40] mt-1 flex items-center justify-end gap-1">
                        <Hammer className="h-3 w-3 shrink-0 text-[#5A5A40]" /> {t.assignedTo}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {filteredTickets.length === 0 && (
              <div className="p-16 text-center text-[#7A7A6E] space-y-2" id="empty-maint">
                <Wrench className="h-8 w-8 mx-auto text-[#7A7A6E]" />
                <p className="font-serif text-base font-bold text-[#3E3E32]">All clear! No open maintenance tickets found.</p>
                <p className="text-xs">Incoming resident trouble files will prompt workflow queues here.</p>
              </div>
            )}
          </div>
        </div>

        {/* Ticket Actions & Assignment Detail Panel (Right) */}
        <div className="lg:col-span-5">
          {isCreatingRequest ? (
            /* NEW TICKET FORM */
            <div className="bg-white rounded-3xl border border-[#E6E2D3] shadow-sm p-5 space-y-4 font-sans" id="maintenance-create-form">
              <div className="flex items-center justify-between border-b border-[#F5F5F0] pb-3">
                <div>
                  <span className="text-xxs font-bold uppercase tracking-wider text-[#5A5A40] flex items-center gap-1 font-mono">
                    <Wrench className="h-3 w-3" /> Inspection Logger
                  </span>
                  <h3 className="font-serif font-bold text-[#3E3E32] text-sm">Add Trouble Ticket</h3>
                </div>
                <button 
                  onClick={() => setIsCreatingRequest(false)}
                  className="text-[#7A7A6E] hover:text-[#5A5A40] text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <form onSubmit={handleAddNewTicketSubmit} className="space-y-4 text-xs font-sans">
                {/* Property selector */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase text-[#7A7A6E] tracking-wider">Property *</label>
                  <select
                    required
                    value={newPropertyId}
                    onChange={(e) => {
                      setNewPropertyId(e.target.value);
                      setNewTenantId('');
                    }}
                    className="w-full py-2.5 px-3 bg-[#F5F5F0] border border-[#E6E2D3] rounded-xl font-semibold text-[#2D2D2A] cursor-pointer"
                  >
                    <option value="">Choose property...</option>
                    {properties.map(p => (
                      <option key={p.id} value={p.id}>{p.name} - {p.address}</option>
                    ))}
                  </select>
                </div>

                {/* Tenant selector */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase text-[#7A7A6E] tracking-wider">Reported By</label>
                  <select
                    value={newTenantId}
                    onChange={(e) => setNewTenantId(e.target.value)}
                    className="w-full py-2.5 px-3 bg-[#F5F5F0] border border-[#E6E2D3] rounded-xl font-semibold text-[#2D2D2A] cursor-pointer"
                  >
                    <option value="">General Landlord / Guest Inspection</option>
                    {tenants
                      .filter(t => !newPropertyId || t.propertyId === newPropertyId)
                      .map(t => (
                        <option key={t.id} value={t.id}>{t.name} (Unit Resident)</option>
                    ))}
                  </select>
                </div>

                {/* Title */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase text-[#7A7A6E] tracking-wider">Issue Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Broken corridor drywall"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full py-2.5 px-3 bg-[#F5F5F0] border border-[#E6E2D3] rounded-xl font-semibold text-[#2D2D2A] placeholder:text-[#7A7A6E]/50"
                  />
                </div>

                {/* Categories & Urgency */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase text-[#7A7A6E] tracking-wider">Category</label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as any)}
                      className="w-full py-2.5 px-3 bg-[#F5F5F0] border border-[#E6E2D3] rounded-xl font-semibold text-[#2D2D2A] cursor-pointer"
                    >
                      <option value="plumbing">Plumbing</option>
                      <option value="electrical">Electrical</option>
                      <option value="hvac">HVAC System</option>
                      <option value="appliance">Appliance</option>
                      <option value="structural">Structural</option>
                      <option value="pest_control">Pest Control</option>
                      <option value="other">Other Damage</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase text-[#7A7A6E] tracking-wider">Priority</label>
                    <select
                      value={newPriority}
                      onChange={(e) => setNewPriority(e.target.value as any)}
                      className="w-full py-2.5 px-3 bg-[#F5F5F0] border border-[#E6E2D3] rounded-xl font-bold text-[#2D2D2A] cursor-pointer"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                </div>

                {/* Description */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase text-[#7A7A6E] tracking-wider">Detailed Defect Log *</label>
                  <textarea
                    required
                    rows={2}
                    placeholder="Provide notes from the physical inspection..."
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    className="w-full py-2 px-3 bg-[#F5F5F0] border border-[#E6E2D3] rounded-xl font-semibold text-[#2D2D2A] placeholder:text-[#7A7A6E]/50"
                  />
                </div>

                {/* Snapped pics */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-[10px] font-bold uppercase text-[#7A7A6E] tracking-wider flex items-center gap-1 font-sans">
                      <ImageIcon className="h-3.5 w-3.5 text-[#5A5A40]" /> Snapped Photos
                    </label>
                    <button
                      type="button"
                      onClick={() => startCamera('new_ticket')}
                      className="px-2.5 py-1 bg-[#5A5A40]/10 hover:bg-[#5A5A40]/25 text-[#5A5A40] text-[9px] font-extrabold uppercase rounded-lg tracking-wider flex items-center gap-1 transition-all cursor-pointer border border-[#5A5A40]/20"
                    >
                      <Camera className="h-3 w-3" /> Capture
                    </button>
                  </div>

                  {newImages.length > 0 ? (
                    <div className="grid grid-cols-4 gap-1.5 p-2 bg-[#F5F5F0] border border-[#E6E2D3] rounded-xl max-h-24 overflow-y-auto">
                      {newImages.map((img, i) => (
                        <div key={i} className="relative group rounded-lg h-12 overflow-hidden border border-[#E6E2D3]">
                          <img referrerPolicy="no-referrer" src={img} className="w-full h-full object-cover" alt="" />
                          <button
                            type="button"
                            onClick={() => setNewImages(prev => prev.filter((_, idx) => idx !== i))}
                            className="absolute inset-0 bg-red-600/70 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer font-sans"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="border border-dashed border-[#E6E2D3] rounded-xl p-3 text-center text-[10px] text-[#7A7A6E] font-sans">
                      No inspection snaps attached yet. Turn on live camera to document evidence.
                    </div>
                  )}
                </div>

                {/* Save button */}
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white rounded-xl text-xs font-bold transition-all uppercase tracking-wider shadow-xs cursor-pointer flex items-center justify-center gap-2 font-sans"
                >
                  <CheckCircle2 className="h-4 w-4" /> Save Trouble Ticket
                </button>
              </form>
            </div>
          ) : selectedTicket ? (() => {
            const property = properties.find(p => p.id === selectedTicket.propertyId);
            const tenant = tenants.find(ten => ten.id === selectedTicket.tenantId);

            return (
              <div className="bg-white rounded-3xl border border-[#E6E2D3] shadow-sm p-5 space-y-5" id="maintenance-drilldown">
                <div className="flex items-center justify-between border-b border-[#F5F5F0] pb-3">
                  <div>
                    <span className="text-xxs font-bold uppercase tracking-wider text-[#7A7A6E]">Active Trouble File</span>
                    <h3 className="font-serif font-bold text-[#3E3E32] text-sm">{selectedTicket.title}</h3>
                  </div>
                  <button 
                    onClick={() => setSelectedTicket(null)}
                    className="text-[#7A7A6E] hover:text-[#5A5A40] text-xs font-bold cursor-pointer"
                  >
                    Deselect
                  </button>
                </div>

                <div className="text-xs text-[#2D2D2A] leading-relaxed space-y-3">
                  <p className="bg-[#F5F5F0]/50 p-3.5 rounded-xl text-[#7A7A6E] border border-[#E6E2D3] italic font-semibold">
                    "{selectedTicket.description}"
                  </p>

                  <div className="grid grid-cols-2 gap-2 text-[10px] font-mono font-semibold" id="maint-panel-grid">
                    <div className="bg-[#F5F5F0] p-2.5 rounded-xl border border-[#E6E2D3]/60">
                      <p className="text-[#7A7A6E] font-bold">URGENCY RADAR</p>
                      <p className="text-[#3E3E32] capitalize mt-0.5">{selectedTicket.priority} Priority</p>
                    </div>
                    <div className="bg-[#F5F5F0] p-2.5 rounded-xl border border-[#E6E2D3]/60">
                      <p className="text-[#7A7A6E] font-bold">LOG DATE</p>
                      <p className="text-[#3E3E32] mt-0.5">{selectedTicket.createdAt}</p>
                    </div>
                  </div>
                </div>

                {/* Simulated file photo upload link */}
                <div className="space-y-2 text-xs">
                  {(() => {
                    const ticketPhotos = selectedTicket.imageUrls && selectedTicket.imageUrls.length > 0
                      ? selectedTicket.imageUrls
                      : (selectedTicket.imageUrl ? [selectedTicket.imageUrl] : []);

                    return (
                      <>
                        <h4 className="font-bold text-[#7A7A6E] uppercase tracking-wider text-[10px] flex items-center justify-between font-sans text-xxs">
                          <span className="flex items-center gap-1">
                            <ImageIcon className="h-3.5 w-3.5 text-[#5A5A40]" /> Reference Attachment Gallery
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startCamera('existing_ticket')}
                              className="px-2 py-1 bg-[#5A5A40]/10 hover:bg-[#5A5A40]/25 text-[#5A5A40] rounded font-bold uppercase tracking-wider text-[9px] flex items-center gap-1 transition-all cursor-pointer border border-[#5A5A40]/20"
                            >
                              <Camera className="h-3 w-3" /> Capture & Attach
                            </button>
                            {ticketPhotos.length > 0 && (
                              <span className="text-[9px] bg-[#5A5A40]/10 text-[#5A5A40] px-2 py-0.5 rounded-full font-mono font-bold">
                                {ticketPhotos.length}
                              </span>
                            )}
                          </div>
                        </h4>
                        
                        {ticketPhotos.length > 0 ? (
                          <div className="grid grid-cols-3 gap-2" id="ticket-photo-grid">
                            {ticketPhotos.map((photoUrl, idx) => (
                              <div
                                key={idx}
                                onClick={() => setLightboxIndex(idx)}
                                className="group relative bg-[#FBFBF9] border border-[#E6E2D3] rounded-xl h-20 overflow-hidden cursor-pointer hover:border-[#5A5A40] transition-all hover:shadow-xs"
                              >
                                <img 
                                  referrerPolicy="no-referrer"
                                  src={photoUrl} 
                                  alt={`Defect photo ${idx + 1}`}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                                  <Eye className="h-4 w-4" />
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="bg-[#FBFBF9] border border-[#E6E2D3] rounded-2xl h-36 flex items-center justify-center overflow-hidden">
                            <div className="text-center text-[#7A7A6E] space-y-1 p-4">
                              <ImageIcon className="h-6 w-6 text-[#7A7A6E]/70 mx-auto" />
                              <p className="text-[10px] font-semibold text-[#7A7A6E]">No Defect snap Present</p>
                              <p className="text-[9px] text-[#7A7A6E]/80">Tenant filed request without photo uploads.</p>
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>

                {/* Set status controls */}
                <div className="space-y-3 pt-3 border-t border-[#F5F5F0] text-xs">
                  <h4 className="font-bold text-[#7A7A6E] uppercase tracking-wider text-[10px]">Workflow Status Action</h4>
                  <div className="grid grid-cols-3 gap-2">
                    {['open', 'in_progress', 'closed'].map((st) => (
                      <button
                        key={st}
                        onClick={() => onUpdateStatus(selectedTicket.id, st as any)}
                        className={`py-2 border font-bold text-[10px] uppercase rounded-xl cursor-pointer transition-all ${
                          selectedTicket.status === st 
                            ? 'bg-[#3E3E32] border-[#3E3E32] text-white' 
                            : 'bg-white hover:bg-[#F5F5F0] text-[#7A7A6E] border-[#E6E2D3]'
                        }`}
                      >
                        {st.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Archive controls */}
                <div className="space-y-3 pt-3 border-t border-[#F5F5F0] text-xs">
                  <h4 className="font-bold text-[#7A7A6E] uppercase tracking-wider text-[10px] flex items-center gap-1">
                    <Archive className="h-3.5 w-3.5 text-[#5A5A40]" /> Clean-view Archive Tool
                  </h4>
                  {archivedIds.includes(selectedTicket.id) ? (
                    <button
                      onClick={() => unarchiveTicket(selectedTicket.id)}
                      className="w-full py-2.5 bg-[#F5F5F0] hover:bg-[#E6E2D3]/60 text-[#3E3E32] border border-[#E6E2D3] font-bold uppercase text-[10px] rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <FolderOpen className="h-3.5 w-3.5 text-[#5D5D42]" /> Restore to Active View
                    </button>
                  ) : (
                    <button
                      onClick={() => archiveTickets([selectedTicket.id])}
                      disabled={selectedTicket.status !== 'closed'}
                      className={`w-full py-2.5 font-bold uppercase text-[10px] rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                        selectedTicket.status === 'closed'
                          ? 'bg-[#5A5A40]/10 hover:bg-[#5A5A40]/25 text-[#5A5A40] border border-[#5A5A40]/20 cursor-pointer'
                          : 'bg-slate-50 text-slate-400 border border-slate-200 cursor-not-allowed opacity-50'
                      }`}
                      title={selectedTicket.status !== 'closed' ? "Only closed tickets can be archived" : "Archive ticket"}
                    >
                      <Archive className="h-3.5 w-3.5" /> Archive Closed Ticket
                    </button>
                  )}
                  {selectedTicket.status !== 'closed' && (
                    <p className="text-[9px] text-[#7A7A6E] italic text-center">
                      * Only closed tickets can be archived to keep active lists clean.
                    </p>
                  )}
                </div>

                {/* Team Assign controls */}
                <div className="space-y-3 pt-3 border-t border-[#F5F5F0] text-xs font-bold">
                  <h4 className="font-bold text-[#7A7A6E] uppercase tracking-wider text-[10px] flex items-center gap-1">
                    <Users2 className="h-3.5 w-3.5 text-[#5A5A40]" /> Assign Specialist / Contractor
                  </h4>
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <select
                        value={assignee}
                        onChange={(e) => setAssignee(e.target.value)}
                        className="flex-1 py-3 pl-3 bg-[#F5F5F0] border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl text-xs font-semibold cursor-pointer"
                      >
                        <option value="">Choose technician...</option>
                        {SPECIALISTS.map((spec, i) => (
                          <option key={i} value={spec}>{spec}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => handleAssign(selectedTicket.id)}
                        className="px-4.5 py-3 bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
                      >
                        Set Assignee
                      </button>
                    </div>

                    {selectedTicket.assignedTo ? (
                      <p className="text-[10px] text-[#5A5A40] font-bold flex items-center gap-1 bg-[#E1E1D1]/40 border border-[#E6E2D3] p-2 rounded-xl">
                        <Check className="h-4 w-4 text-[#5A5A40]" /> Currently dispatched to: {selectedTicket.assignedTo}
                      </p>
                    ) : (
                      <p className="text-[10px] text-[#7A7A6E] italic bg-[#F5F5F0] border border-[#E6E2D3] p-2.5 rounded-xl">
                        Unallocated ticket. Choose a contractor group to assign service routing.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })() : (
            <div className="bg-[#F5F5F0]/40 border border-dashed border-[#E6E2D3] rounded-3xl p-8 py-16 text-center text-[#7A7A6E] h-full flex flex-col justify-center items-center space-y-3" id="select-maint-prompt">
              <Hammer className="h-8 w-8 text-[#7A7A6E]" />
              <h4 className="font-serif font-bold text-[#3E3E32] text-sm">No Task Highlighted</h4>
              <p className="text-xs max-w-[240px] mx-auto text-[#7A7A6E]">
                Click any maintenance request ticket to view full resident reports, inspect uploaded damage photos, adjust status tracking, or deploy independent contractor teams.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Dynamic Fullscreen Lightbox Modal */}
      {(() => {
        if (selectedTicket && lightboxIndex !== null) {
          const ticketPhotos = selectedTicket.imageUrls && selectedTicket.imageUrls.length > 0
            ? selectedTicket.imageUrls
            : (selectedTicket.imageUrl ? [selectedTicket.imageUrl] : []);
          
          if (ticketPhotos.length === 0 || lightboxIndex < 0 || lightboxIndex >= ticketPhotos.length) {
            return null;
          }

          const currentPhoto = ticketPhotos[lightboxIndex];

          const handlePrev = (e: React.MouseEvent) => {
            e.stopPropagation();
            setLightboxIndex(prev => (prev !== null && prev > 0 ? prev - 1 : ticketPhotos.length - 1));
          };

          const handleNext = (e: React.MouseEvent) => {
            e.stopPropagation();
            setLightboxIndex(prev => (prev !== null && prev < ticketPhotos.length - 1 ? prev + 1 : 0));
          };

          return (
            <div 
              className="fixed inset-0 z-55 bg-[#2D2D2A]/95 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 select-none"
              onClick={() => setLightboxIndex(null)}
              id="maint-lightbox-modal"
            >
              {/* Header */}
              <div className="flex items-center justify-between text-white w-full max-w-5xl mx-auto border-b border-white/10 pb-4">
                <div>
                  <span className="text-[9px] font-mono font-bold uppercase tracking-widest text-[#C2BEAD]">
                    Maintenance Support Attachment Gallery
                  </span>
                  <h4 className="text-sm font-serif font-bold text-white line-clamp-1">{selectedTicket.title}</h4>
                </div>
                
                <div className="flex items-center gap-4">
                  <span className="text-xxs font-mono bg-white/10 px-3 py-1 rounded-full font-bold">
                    {lightboxIndex + 1} / {ticketPhotos.length}
                  </span>
                  <button
                    onClick={() => setLightboxIndex(null)}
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
                    alt={`Attachment preview ${lightboxIndex + 1}`}
                    className="max-h-[65vh] max-w-full object-contain rounded-2xl shadow-2xl border border-white/10 select-none"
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
                    onClick={() => setLightboxIndex(i)}
                    className={`relative w-14 h-11 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                      lightboxIndex === i 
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
      {/* Real-time HTML5 Camera Modal Overlay */}
      {isCameraActive && (
        <div className="fixed inset-0 z-50 bg-[#2D2D2A]/90 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E6E2D3] shadow-2xl max-w-xl w-full overflow-hidden flex flex-col font-sans">
            <div className="bg-[#5A5A40] text-white p-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Camera className="h-5 w-5 animate-pulse" />
                <span className="font-serif font-bold text-sm tracking-tight">Active Inspection Lens</span>
              </div>
              <button 
                onClick={stopCamera}
                className="text-white hover:text-white/80 transition-colors cursor-pointer p-1 rounded-full hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 flex-1 flex flex-col space-y-4">
              {/* Camera view screen */}
              <div className="relative bg-[#1A1A17] rounded-2xl aspect-video overflow-hidden border border-[#E6E2D3] flex items-center justify-center">
                {cameraError ? (
                  <div className="text-center p-6 space-y-3 max-w-xs font-sans">
                    <VideoOff className="h-8 w-8 text-rose-400 mx-auto" />
                    <p className="text-xxs font-mono text-rose-300 uppercase tracking-widest font-bold">Hardware Blocked</p>
                    <p className="text-[11px] text-[#C2BEAD]">
                      {cameraError}
                    </p>
                    <button
                      onClick={handleGenerateMockSnap}
                      className="px-3.5 py-1.5 bg-[#5A5A40] text-white rounded-lg text-xxs font-extrabold uppercase hover:bg-[#5A5A40]/90 transition-all cursor-pointer font-sans"
                    >
                      Bypass & Generate Mock Snap
                    </button>
                  </div>
                ) : (
                  <>
                    <video 
                      ref={videoRef} 
                      autoPlay 
                      playsInline 
                      muted 
                      className="w-full h-full object-cover"
                    />
                    {/* Reticle / Framing target locator overlay */}
                    <div className="absolute inset-x-8 inset-y-6 border border-white/20 rounded-lg pointer-events-none flex items-center justify-center">
                      <div className="w-12 h-12 border-t-2 border-l-2 border-[#8F9477] absolute top-0 left-0"></div>
                      <div className="w-12 h-12 border-t-2 border-r-2 border-[#8F9477] absolute top-0 right-0"></div>
                      <div className="w-12 h-12 border-b-2 border-l-2 border-[#8F9477] absolute bottom-0 left-0"></div>
                      <div className="w-12 h-12 border-b-2 border-r-2 border-[#8F9477] absolute bottom-0 right-0"></div>
                      
                      <div className="w-2 h-2 bg-[#8F9477]/65 rounded-full"></div>
                    </div>
                  </>
                )}
              </div>

              {/* Source selections */}
              {!cameraError && availableCameras.length > 1 && (
                <div className="flex items-center gap-2 text-xxs bg-[#F5F5F0] p-2.5 rounded-xl border border-[#E6E2D3]/60 font-sans">
                  <span className="font-bold text-[#7A7A6E] uppercase">Select source:</span>
                  <select
                    value={selectedCameraId}
                    onChange={(e) => handleCameraChange(e.target.value)}
                    className="flex-1 bg-white border border-[#E6E2D3] py-1 px-2 rounded-lg font-semibold text-[#2D2D2A] outline-none text-xxs cursor-pointer"
                  >
                    {availableCameras.map((cam, idx) => (
                      <option key={cam.deviceId} value={cam.deviceId}>
                        {cam.label || `Camera Node ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Action layout bar */}
              <div className="flex items-center justify-between gap-3 pt-2 font-sans">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-[#3E3E32] rounded-xl text-xxs font-bold uppercase transition-all cursor-pointer"
                >
                  Close Lens
                </button>
                
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleGenerateMockSnap}
                    className="px-4 py-2 bg-[#F5F5F0] hover:bg-[#E6E2D3]/60 text-[#5A5A40] border border-[#E6E2D3] rounded-xl text-xxs font-bold uppercase transition-all cursor-pointer font-sans"
                  >
                    Simulate Device Capture
                  </button>

                  {!cameraError && (
                    <button
                      type="button"
                      onClick={captureSnap}
                      className="px-5 py-2.5 bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white rounded-xl text-xxs font-bold uppercase transition-all cursor-pointer flex items-center gap-1.5 shadow-sm font-sans"
                    >
                      <Camera className="h-4 w-4" /> Take Snap
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
          {/* Hidden Canvas rendering node */}
          <canvas ref={canvasRef} className="hidden" />
        </div>
      )}
    </div>
  );
}
