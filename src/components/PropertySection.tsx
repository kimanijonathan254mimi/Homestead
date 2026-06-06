import React, { useState, useRef } from 'react';
import { Property, Tenant } from '../types';
import { 
  Building2, 
  MapPin, 
  BedDouble, 
  Bath, 
  Maximize, 
  Plus, 
  Search, 
  Filter, 
  X, 
  Upload, 
  Image as ImageIcon,
  Compass,
  CheckCircle,
  Home,
  Folder,
  FileText,
  Calendar,
  Trash2,
  Eye,
  Key,
  ShieldCheck,
  Download,
  AlertTriangle,
  Clock,
  ExternalLink
} from 'lucide-react';

export const formatPropertyType = (type: string) => {
  switch (type) {
    case 'one_bedroom': return 'One Bedroom House';
    case 'two_bedrooms': return 'Two Bedrooms House';
    case 'single_room': return 'Single Room House';
    case 'wearhouse': return 'Wearhouse';
    case 'apartment': return 'Apartment';
    case 'house': return 'Single House';
    case 'office': return 'Office';
    case 'commercial': return 'Commercial';
    default: return type.replace(/_/g, ' ');
  }
};

interface PropertySectionProps {
  properties: Property[];
  tenants: Tenant[];
  onAddProperty: (property: Property) => void;
  onUpdateProperty: (id: string, updated: Partial<Property>) => void;
}

const PRESET_PHOTOS = [
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1582268611958-ebfd161ef9cf?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=800&q=80'
];

export default function PropertySection({
  properties,
  tenants,
  onAddProperty,
  onUpdateProperty
}: PropertySectionProps) {
  const [filterType, setFilterType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);

  // Document Vault State
  const [modalTab, setModalTab] = useState<'specs' | 'vault'>('specs');
  const [docSearchQuery, setDocSearchQuery] = useState('');
  const [docCategoryFilter, setDocCategoryFilter] = useState('all');
  const [isAddingDoc, setIsAddingDoc] = useState(false);

  // Form states for adding documents
  const [newDocName, setNewDocName] = useState('');
  const [newDocCategory, setNewDocCategory] = useState<'lease'|'insurance'|'title_deed'|'permit'|'tax'|'other'>('lease');
  const [newDocFileName, setNewDocFileName] = useState('');
  const [newDocFileSize, setNewDocFileSize] = useState('');
  const [newDocIssueDate, setNewDocIssueDate] = useState('');
  const [newDocExpiryDate, setNewDocExpiryDate] = useState('');
  const [newDocPolicyNumber, setNewDocPolicyNumber] = useState('');
  const [newDocNotes, setNewDocNotes] = useState('');
  const [newDocStatus, setNewDocStatus] = useState<'active'|'expired'|'pending'>('active');
  const [newDocBase64, setNewDocBase64] = useState('');

  const docFileInputRef = useRef<HTMLInputElement>(null);

  // Vault persistence state
  const [vaultDocuments, setVaultDocuments] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('hsp_vault_documents');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(e);
    }
    
    // Seed initial lease expiration / insurance policies / title deeds dynamically
    const seedDocs: any[] = [];
    properties.forEach(p => {
      seedDocs.push({
        id: `doc-${p.id}-deed`,
        propertyId: p.id,
        name: 'Municipal Title Deed & Registry Certified Copy',
        category: 'title_deed',
        fileName: `Land_Deed_Certificate_${p.id.replace('prop-', '')}.pdf`,
        fileSize: '4.8 MB',
        issueDate: '2024-02-15',
        status: 'active',
        notes: 'Certified clean ownership title deed. Registered at County Office.'
      });
      seedDocs.push({
        id: `doc-${p.id}-insurance`,
        propertyId: p.id,
        name: 'Property Protection Insurance Policy Coverage',
        category: 'insurance',
        fileName: `Omnibus_Insurance_HO4_${p.id.replace('prop-', '')}.pdf`,
        fileSize: '2.4 MB',
        issueDate: '2525-12-01',
        expiryDate: '2027-11-30',
        policyNumber: `INS-POL-88128-${p.id.substring(5).toUpperCase()}`,
        status: 'active',
        notes: 'Liability ceiling of Ksh 25,000,000. Comprehensive water, fire, & structure hazard cover.'
      });
      // Add lease document if occupied
      const t = tenants.find(ten => ten.propertyId === p.id);
      if (t) {
        seedDocs.push({
          id: `doc-${p.id}-lease`,
          propertyId: p.id,
          name: `Residential Lease Contract - ${t.name}`,
          category: 'lease',
          fileName: `Residential_Lease_Agreement_${t.name.replace(/\s+/g, '_')}.pdf`,
          fileSize: '1.2 MB',
          issueDate: t.leaseStart,
          expiryDate: t.leaseEnd,
          status: 'active',
          notes: `Tenant lease terms active. Set to expire on ${t.leaseEnd}. Lease requires 45 days prior notification.`
        });
      }
    });

    try {
      localStorage.setItem('hsp_vault_documents', JSON.stringify(seedDocs));
    } catch (e) {}
    return seedDocs;
  });

  const saveDocs = (newDocs: any[]) => {
    setVaultDocuments(newDocs);
    try {
      localStorage.setItem('hsp_vault_documents', JSON.stringify(newDocs));
    } catch (e) {}
  };

  const currentPropertyDocs = selectedProperty 
    ? vaultDocuments.filter(d => d.propertyId === selectedProperty.id) 
    : [];

  const handleOpenPropertyDetails = (prop: Property) => {
    setSelectedProperty(prop);
    setModalTab('specs');
    setDocSearchQuery('');
    setDocCategoryFilter('all');
    setIsAddingDoc(false);
    resetDocForm();
  };

  const resetDocForm = () => {
    setNewDocName('');
    setNewDocCategory('lease');
    setNewDocFileName('');
    setNewDocFileSize('');
    setNewDocIssueDate('');
    setNewDocExpiryDate('');
    setNewDocPolicyNumber('');
    setNewDocNotes('');
    setNewDocStatus('active');
    setNewDocBase64('');
  };

  const handleDocFileAttachment = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setNewDocFileName(file.name);
      
      const sizeInMB = file.size / (1024 * 1024);
      const sizeStr = sizeInMB < 0.1 
        ? `${Math.round(file.size / 1024)} KB` 
        : `${sizeInMB.toFixed(1)} MB`;
      setNewDocFileSize(sizeStr);

      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setNewDocBase64(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAddDocumentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProperty) return;
    if (!newDocName) {
      alert('Please state a valid Document Name.');
      return;
    }

    // Auto-synthesize a file representation if none uploaded
    const finalFileName = newDocFileName || `${newDocName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_executed.pdf`;
    const finalFileSize = newDocFileSize || '1.5 MB';

    const newDocObj = {
      id: `doc-${Date.now()}`,
      propertyId: selectedProperty.id,
      name: newDocName,
      category: newDocCategory,
      fileName: finalFileName,
      fileSize: finalFileSize,
      issueDate: newDocIssueDate || new Date().toISOString().split('T')[0],
      expiryDate: newDocExpiryDate || undefined,
      policyNumber: newDocPolicyNumber || undefined,
      notes: newDocNotes || '',
      status: newDocStatus,
      fileBase64: newDocBase64 || undefined
    };

    saveDocs([...vaultDocuments, newDocObj]);
    setIsAddingDoc(false);
    resetDocForm();
  };

  const handleDeleteDoc = (docId: string) => {
    if (window.confirm('Are you sure you want to permanently delete this document and remove its metadata?')) {
      saveDocs(vaultDocuments.filter(d => d.id !== docId));
    }
  };

  const handleDownloadDoc = (doc: any) => {
    try {
      let downloadUrl = '';
      let downloadName = doc.fileName;

      if (doc.fileBase64) {
        downloadUrl = doc.fileBase64;
      } else {
        // Build mock visual PDF with metadata text for seamless realism
        const metadataText = `
========================================
HOMESTEAD PROPERTY VAULT: ${selectedProperty?.name.toUpperCase()}
========================================
Document Name: ${doc.name}
Category: ${doc.category.toUpperCase()}
File System: ${doc.fileName} (${doc.fileSize})
Document Id: ${doc.id}
Property Address: ${selectedProperty?.address}

---------------- METADATA ----------------
Status: ${doc.status.toUpperCase()}
Issue Date: ${doc.issueDate || 'N/A'}
Lease/Coverage Expiration: ${doc.expiryDate || 'N/A'}
Policy/Reference Number: ${doc.policyNumber || 'N/A'}

Notes/Disclaimers:
${doc.notes || 'No notes included.'}

========================================
Vault Record Hash: SHA-256 [00x${doc.id.replace('doc-', '')}]
========================================
        `.trim();

        const blob = new Blob([metadataText], { type: 'text/plain;charset=utf-8;' });
        downloadUrl = URL.createObjectURL(blob);
        downloadName = downloadName.replace(/\.[a-zA-Z0-9]+$/, '') + '_metadata_report.txt';
      }

      const link = document.createElement('a');
      link.setAttribute('href', downloadUrl);
      link.setAttribute('download', downloadName);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error(error);
      alert('Could not download document file.');
    }
  };

  // Form states support
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [type, setType] = useState<'apartment' | 'house' | 'office' | 'commercial' | 'one_bedroom' | 'two_bedrooms' | 'single_room' | 'wearhouse'>('apartment');
  const [rentAmount, setRentAmount] = useState('');
  const [bedrooms, setBedrooms] = useState('');
  const [bathrooms, setBathrooms] = useState('');
  const [area, setArea] = useState('');
  const [description, setDescription] = useState('');
  const [amenitiesText, setAmenitiesText] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [floorPlanUrl, setFloorPlanUrl] = useState('');

  // Dropdown reference & file upload references
  const photoInputRef = useRef<HTMLInputElement>(null);
  const floorPlanInputRef = useRef<HTMLInputElement>(null);

  // File parsing simulations
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'photo' | 'floorPlan') => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          if (target === 'photo') {
            setPhotoUrl(reader.result);
          } else {
            setFloorPlanUrl(reader.result);
          }
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCreateProperty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !address || !rentAmount || !area) {
      alert('Please fill out all mandatory fields.');
      return;
    }

    const newProperty: Property = {
      id: `prop-${Date.now()}`,
      name,
      address,
      type,
      status: 'vacant', // Auto starts as vacant
      rentAmount: parseFloat(rentAmount),
      bedrooms: bedrooms ? parseInt(bedrooms) : undefined,
      bathrooms: bathrooms ? parseFloat(bathrooms) : undefined,
      area: parseInt(area),
      photoUrl: photoUrl || PRESET_PHOTOS[Math.floor(Math.random() * PRESET_PHOTOS.length)],
      floorPlanUrl: floorPlanUrl || 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=800&q=80',
      amenities: amenitiesText ? amenitiesText.split(',').map(s => s.trim()).filter(Boolean) : ['Air Conditioning', 'Modern Design'],
      description: description || 'No summary description provided.'
    };

    onAddProperty(newProperty);
    resetForm();
  };

  const resetForm = () => {
    setName('');
    setAddress('');
    setType('apartment');
    setRentAmount('');
    setBedrooms('');
    setBathrooms('');
    setArea('');
    setDescription('');
    setAmenitiesText('');
    setPhotoUrl('');
    setFloorPlanUrl('');
    setIsFormOpen(false);
  };

  // Filter logic
  const filteredProperties = properties.filter(prop => {
    const query = searchQuery.toLowerCase().trim();
    const matchesSearch = prop.name.toLowerCase().includes(query) || 
                          prop.address.toLowerCase().includes(query) ||
                          prop.status.toLowerCase().includes(query) ||
                          (query === 'occupied' && prop.status === 'occupied') ||
                          (query === 'vacant' && prop.status === 'vacant') ||
                          (query === 'maintenance' && prop.status === 'maintenance');
    const matchesType = filterType === 'all' || prop.type === filterType;
    const matchesStatus = filterStatus === 'all' || prop.status === filterStatus;
    return matchesSearch && matchesType && matchesStatus;
  });

  return (
    <div className="space-y-6" id="property-section">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-serif font-bold tracking-tight text-[#3E3E32]">Portfolio Directory</h2>
          <p className="text-sm text-[#7A7A6E]">Add, track, and update specifications of all real estate units.</p>
        </div>
        <button
          onClick={() => setIsFormOpen(true)}
          className="flex items-center gap-1.5 px-4.5 py-2.5 bg-[#5A5A40] hover:bg-[#5A5A40]/90 text-white rounded-xl text-sm font-bold shadow-sm transition-all self-start sm:self-auto cursor-pointer"
          id="btn-add-property"
        >
          <Plus className="h-4 w-4" /> Add Rental Property
        </button>
      </div>

      {/* Filter and Search controls */}
      <div className="bg-white p-5 rounded-3xl border border-[#E6E2D3] shadow-sm gap-4 flex flex-col lg:flex-row items-center justify-between" id="properties-filter">
        <div className="relative w-full lg:w-96">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
            <Search className="h-4 w-4 text-[#7A7A6E]" />
          </span>
          <input
            type="text"
            className="w-full text-xs pl-10 pr-4 py-3 bg-[#F5F5F0] hover:bg-[#F5F5F0]/85 focus:bg-white border border-[#E6E2D3] focus:border-[#5A5A40] focus:ring-1 focus:ring-[#5A5A40] rounded-xl outline-hidden font-semibold text-[#2D2D2A] transition-all placeholder:text-[#7A7A6E]/60 shadow-inner"
            placeholder="Search name, address, or status (occupied/vacant)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="w-full lg:w-auto flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 text-[#7A7A6E] text-xs font-bold uppercase tracking-wider">
            <Filter className="h-3.5 w-3.5 mt-0.5" /> Filter by:
          </div>

          <select
            className="text-xs font-bold text-[#3E3E32] py-2.5 pl-3 pr-8 bg-[#F5F5F0] border border-[#E6E2D3] hover:border-[#7A7A6E] rounded-xl outline-hidden cursor-pointer"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
          >
            <option value="all">All Architecture Types</option>
            <option value="apartment">Apartments</option>
            <option value="house">Single Houses</option>
            <option value="office">Offices</option>
            <option value="commercial">Commercial Space</option>
            <option value="one_bedroom">One Bedroom House</option>
            <option value="two_bedrooms">Two Bedrooms House</option>
            <option value="single_room">Single Room House</option>
            <option value="wearhouse">Wearhouse</option>
          </select>

          <div className="flex items-center gap-1.5 bg-[#F5F5F0] p-1 rounded-xl border border-[#E6E2D3]">
            {[
              { id: 'all', label: 'All States' },
              { id: 'occupied', label: 'Occupied' },
              { id: 'vacant', label: 'Vacant' },
              { id: 'maintenance', label: 'Maint.' }
            ].map((stateItem) => {
              const isSelected = filterStatus === stateItem.id;
              return (
                <button
                  key={stateItem.id}
                  type="button"
                  onClick={() => setFilterStatus(stateItem.id)}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all tracking-wider cursor-pointer ${
                    isSelected
                      ? 'bg-[#5A5A40] text-white shadow-xs'
                      : 'text-[#7A7A6E] hover:text-[#5A5A40] hover:bg-[#E6E2D3]/30'
                  }`}
                >
                  {stateItem.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Visual Status Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-2 text-xxs font-extrabold uppercase tracking-widest text-[#7A7A6E] border-b border-[#E6E2D3]/40 pb-4">
        <span className="text-[#3E3E32]">COLOUR-CODED STATUSES:</span>
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-emerald-500 shadow-xs block animate-pulse" />
          <span>Vacant Units (Amber-Free Green)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-rose-500 shadow-xs block" />
          <span>Occupied Units (Certified Red)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-amber-500 shadow-xs block" />
          <span>Under Maintenance (Amber)</span>
        </div>
      </div>

      {/* Grid List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" id="properties-grid-list">
        {filteredProperties.map((prop) => {
          const tenant = tenants.find(t => t.propertyId === prop.id);
          const isVacant = prop.status === 'vacant';
          const isOccupied = prop.status === 'occupied';
          
          return (
            <div 
              key={prop.id} 
              className={`rounded-3xl border-2 shadow-sm flex flex-col overflow-hidden transition-all duration-300 cursor-pointer group hover:shadow-md ${
                isVacant 
                  ? 'border-emerald-200/80 bg-emerald-50/15 hover:border-emerald-400/90' 
                  : isOccupied 
                  ? 'border-rose-200/80 bg-rose-50/15 hover:border-rose-400/90' 
                  : 'border-amber-200/70 bg-amber-50/15 hover:border-amber-400/90'
              }`}
              onClick={() => handleOpenPropertyDetails(prop)}
            >
              {/* Cover Image with Status Overlay */}
              <div className="relative h-48 w-full overflow-hidden bg-[#F5F5F0]">
                <img 
                  referrerPolicy="no-referrer"
                  src={prop.photoUrl} 
                  alt={prop.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute top-3 left-3 flex flex-col gap-1.5">
                  <span className={`px-2.5 py-1 text-2xs font-extrabold tracking-wider rounded-lg uppercase shadow-sm border ${
                    isVacant 
                      ? 'bg-emerald-600 text-white border-emerald-500' 
                      : isOccupied 
                      ? 'bg-rose-600 text-white border-rose-500' 
                      : 'bg-amber-600 text-white border-amber-500'
                  }`}>
                    ● {prop.status}
                  </span>
                  <span className="bg-[#2D2D2A]/85 text-white font-mono text-2xs px-2.5 py-0.5 rounded shadow-sm self-start capitalize">
                    {formatPropertyType(prop.type)}
                  </span>
                </div>
                <div className="absolute bottom-3 right-3 bg-[#3E3E32]/95 backdrop-blur-xs text-[#FBFBF9] text-sm font-bold px-3 py-1 rounded-xl font-serif">
                  Ksh {prop.rentAmount.toLocaleString()}/mo
                </div>
              </div>

              {/* Specs & description */}
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div className="space-y-1.5 col-span-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className={`font-serif font-bold text-lg line-clamp-1 transition-colors ${
                      isVacant 
                        ? 'text-emerald-900 group-hover:text-emerald-700' 
                        : isOccupied 
                        ? 'text-rose-900 group-hover:text-rose-700' 
                        : 'text-amber-900 group-hover:text-amber-700'
                    }`}>{prop.name}</h3>
                    <span className={`h-3 w-3 rounded-full shrink-0 shadow-sm mt-1.5 ${
                      isVacant ? 'bg-emerald-500 animate-pulse' : isOccupied ? 'bg-rose-500' : 'bg-amber-500'
                    }`} />
                  </div>
                  <p className="text-xxs text-[#7A7A6E] flex items-center gap-1 font-semibold">
                    <MapPin className="h-3.5 w-3.5 text-[#5A5A40]" /> {prop.address}
                  </p>
                  <p className="text-xs text-[#7A7A6E] line-clamp-2 mt-2">{prop.description}</p>
                </div>

                {/* Amenities & Space row */}
                <div className="mt-4 pt-3.5 border-t border-[#F5F5F0] grid grid-cols-3 text-center text-[#7A7A6E] text-xxs font-bold" id="space-specs-row">
                  <div className="flex flex-col items-center border-r border-[#F5F5F0]">
                    <BedDouble className="h-4 w-4 text-[#5A5A40] mb-1" />
                    <span>{prop.bedrooms ? `${prop.bedrooms} Bed` : 'N/A'}</span>
                  </div>
                  <div className="flex flex-col items-center border-r border-[#F5F5F0]">
                    <Bath className="h-4 w-4 text-[#5A5A40] mb-1" />
                    <span>{prop.bathrooms ? `${prop.bathrooms} Bath` : 'N/A'}</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <Maximize className="h-4 w-4 text-[#5A5A40] mb-1" />
                    <span className="font-mono">{prop.area.toLocaleString()} sq ft</span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#F5F5F0] flex items-center justify-between text-xs font-bold text-[#2D2D2A]">
                  <span className="text-[#7A7A6E]">Current Occupant:</span>
                  <span className={tenant ? "text-rose-900 bg-rose-100/60 border border-rose-200/70 px-2.5 py-1 rounded-lg" : "text-emerald-900 bg-emerald-100/60 border border-emerald-200/70 px-2.5 py-1 rounded-lg font-semibold"}>
                    {tenant ? tenant.name : 'Vacant Unit'}
                  </span>
                </div>
              </div>
            </div>
          );
        })}

        {filteredProperties.length === 0 && (
          <div className="col-span-full bg-white p-12 text-center border border-[#E6E2D3] rounded-3xl space-y-2 text-[#7A7A6E]" id="empty-properties">
            <Building2 className="h-8 w-8 mx-auto text-[#7A7A6E]" />
            <p className="font-serif text-lg font-bold text-[#3E3E32]">No units found matching selection keys.</p>
            <p className="text-xs text-[#7A7A6E]">Add property specifications or adjust global filter queries.</p>
          </div>
        )}
      </div>

      {/* Property Details Drawer */}
      {selectedProperty && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto" id="selected-property-modal">
          <div className="bg-white rounded-3xl border border-[#E6E2D3] max-w-4xl w-full text-slate-700 shadow-xl overflow-hidden flex flex-col md:flex-row max-h-[90vh]">
            
            {/* Left Column: Carousel, blueprints & quick metrics */}
            <div className="w-full md:w-5/12 bg-[#FBFBF9] border-r border-[#E6E2D3] flex flex-col h-full overflow-y-auto max-h-[90vh] md:max-h-[90vh] scrollbar-hide">
              <div className="relative h-48 md:h-56 w-full shrink-0">
                <img 
                  referrerPolicy="no-referrer"
                  src={selectedProperty.photoUrl} 
                  alt={selectedProperty.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3">
                  <span className={`px-2.5 py-1 text-2xs font-extrabold tracking-wider rounded-lg uppercase shadow-sm border ${
                    selectedProperty.status === 'vacant'
                      ? 'bg-emerald-600 text-white border-emerald-500' 
                      : selectedProperty.status === 'occupied'
                      ? 'bg-rose-600 text-white border-rose-500' 
                      : 'bg-amber-600 text-white border-amber-500'
                  }`}>
                    ● {selectedProperty.status}
                  </span>
                </div>
              </div>

              <div className="p-5 space-y-4">
                {/* Floor Plan Display */}
                {selectedProperty.floorPlanUrl && (
                  <div className="space-y-1.5">
                    <div className="text-xxs font-extrabold uppercase tracking-wider text-[#7A7A6E] flex items-center gap-1.5">
                      <Compass className="h-3.5 w-3.5 text-[#5A5A40]" /> Dynamic Floorplan Layout
                    </div>
                    <img 
                      referrerPolicy="no-referrer"
                      src={selectedProperty.floorPlanUrl} 
                      alt="Floor plan"
                      className="w-full h-32 object-contain rounded-2xl border bg-white border-[#E6E2D3] p-2 hover:scale-[1.02] transition-transform duration-300"
                    />
                  </div>
                )}

                {/* Left panel vault summary */}
                <div className="bg-white p-4 border border-[#E6E2D3] rounded-2xl space-y-3">
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-[#3E3E32] flex items-center gap-1.5 border-b border-[#F5F5F0] pb-2">
                    <Folder className="h-3.5 w-3.5 text-[#5A5A40]" /> Secure Vault Records
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-center text-xxs font-extrabold uppercase tracking-widest text-[#7A7A6E]">
                    <div className="bg-[#F5F5F0] p-2 rounded-xl">
                      <p className="text-sm font-sans font-black text-[#5A5A40]">{currentPropertyDocs.length}</p>
                      <p className="text-[8px] mt-0.5">Total Files</p>
                    </div>
                    <div className="bg-[#F5F5F0] p-2 rounded-xl">
                      <p className="text-sm font-sans font-black text-amber-600">
                        {currentPropertyDocs.filter(d => d.expiryDate && new Date(d.expiryDate) < new Date()).length}
                      </p>
                      <p className="text-[8px] mt-0.5">Expired</p>
                    </div>
                  </div>
                  <div className="space-y-1 text-center font-semibold pt-1">
                    <p className="text-[9px] text-[#7A7A6E] italic">* Stored locally for state-auditing on Homestead system.</p>
                  </div>
                </div>
              </div>
            </div>
 
            {/* Right Column: Interactive specs & Document Vault tabs */}
            <div className="flex-1 flex flex-col justify-between overflow-hidden max-h-[90vh]">
              
              {/* Drawer Header & Tabs Switching */}
              <div className="p-6 pb-3 border-b border-[#E6E2D3] bg-white shrink-0 space-y-4">
                <div className="flex justify-between items-start gap-4">
                  <div>
                    <span className="text-[10px] font-mono font-bold text-[#5A5A40] bg-[#5A5A40]/10 border border-[#5A5A40]/20 px-2.5 py-0.5 rounded-md uppercase">
                      ID: {selectedProperty.id}
                    </span>
                    <h3 className="text-lg font-serif font-bold text-[#3E3E32] mt-2.5">{selectedProperty.name}</h3>
                    <p className="text-xs text-[#7A7A6E] mt-0.5 flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#5A5A40]" /> {selectedProperty.address}
                    </p>
                  </div>
                  <button 
                    onClick={() => setSelectedProperty(null)}
                    className="p-1 px-1.5 rounded-xl text-[#7A7A6E] hover:bg-[#F5F5F0] hover:text-[#3E3E32] border border-[#E6E2D3] transition-colors cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* Sliding Category capsules tabs */}
                <div className="flex gap-2 p-1 bg-[#F5F5F0] border border-[#E6E2D3] rounded-xl self-start w-fit">
                  <button
                    onClick={() => setModalTab('specs')}
                    className={`px-4 py-2 text-xxs font-extrabold uppercase tracking-widest rounded-lg transition-all cursor-pointer ${
                      modalTab === 'specs'
                        ? 'bg-white text-[#3E3E32] shadow-sm'
                        : 'text-[#7A7A6E] hover:text-[#3E3E32]'
                    }`}
                  >
                    Specifications
                  </button>
                  <button
                    onClick={() => setModalTab('vault')}
                    className={`px-4 py-2 text-xxs font-extrabold uppercase tracking-widest rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                      modalTab === 'vault'
                        ? 'bg-white text-[#3E3E32] shadow-sm'
                        : 'text-[#7A7A6E] hover:text-[#3E3E32]'
                    }`}
                  >
                    Document Vault <span className="bg-[#5A5A40] text-white px-1.5 py-0.5 rounded-full text-[9px] font-mono">{currentPropertyDocs.length}</span>
                  </button>
                </div>
              </div>

              {/* Central Scrollable Tab content panel */}
              <div className="p-6 overflow-y-auto flex-1 bg-white min-h-[300px]">
                
                {modalTab === 'specs' ? (
                  /* TAB 1: SPECIFICATIONS TAB */
                  <div className="space-y-5">
                    <div className="space-y-1.5">
                      <h4 className="text-xxs font-extrabold uppercase tracking-widest text-[#7A7A6E]">Listing Statement</h4>
                      <p className="text-xs text-[#7A7A6E] leading-relaxed bg-[#FBFBF9] p-4 rounded-2xl border border-[#E6E2D3]/60 italic font-medium">
                        " {selectedProperty.description} "
                      </p>
                    </div>

                    {/* Quick stats metrics */}
                    <div className="grid grid-cols-3 gap-3 bg-[#FBFBF9] border border-[#E6E2D3] p-4 rounded-3xl text-center" id="modal-quick-specs">
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-wider text-[#7A7A6E]">Base Rate</p>
                        <p className="text-sm font-extrabold text-[#5A5A40] font-sans mt-0.5">Ksh {selectedProperty.rentAmount.toLocaleString()}/mo</p>
                      </div>
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-wider text-[#7A7A6E]">Total Area</p>
                        <p className="text-sm font-semibold text-[#3E3E32] font-mono mt-0.5">{selectedProperty.area.toLocaleString()} SQFT</p>
                      </div>
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-wider text-[#7A7A6E]">Listing Type</p>
                        <p className="text-sm font-bold text-[#3E3E32] capitalize mt-0.5">{formatPropertyType(selectedProperty.type)}</p>
                      </div>
                    </div>

                    {/* Operational State toggle */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-bold border-y border-[#F5F5F0] py-3.5">
                      <span className="text-[#3E3E32]">Enforce Property Operational State:</span>
                      <select 
                        value={selectedProperty.status}
                        onChange={(e) => onUpdateProperty(selectedProperty.id, { status: e.target.value as any })}
                        className="py-2.5 px-3.5 rounded-xl bg-[#F5F5F0] border border-[#E6E2D3] text-[#3E3E32] text-xs font-bold cursor-pointer hover:border-[#7A7A6E] outline-hidden outline-offset-0"
                      >
                        <option value="vacant">Vacant (Available) </option>
                        <option value="occupied">Occupied (Leased) </option>
                        <option value="maintenance">Maintenance (Offline) </option>
                      </select>
                    </div>

                    {/* Amenities Checklist Tags */}
                    <div className="space-y-2">
                      <h4 className="text-xxs font-extrabold uppercase tracking-widest text-[#7A7A6E]">Equipped Amenities</h4>
                      <div className="flex flex-wrap gap-1.5" id="modal-amenity-tags">
                        {selectedProperty.amenities.map((amen, i) => (
                          <span key={i} className="text-xxs bg-white text-[#2D2D2A] px-3 py-1.5 rounded-xl font-bold border border-[#E6E2D3]/80 shadow-2xs">
                            ✓ {amen}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* TAB 2: DOCUMENT & METADATA VAULT */
                  <div className="space-y-5">
                    
                    {/* Add Document Section Drawer trigger */}
                    <div className="flex items-center justify-between gap-4">
                      <h4 className="text-xxs font-extrabold uppercase tracking-widest text-[#7A7A6E] flex items-center gap-1">
                        <Folder className="h-3.5 w-3.5 text-[#5A5A40]" /> Associated Folder Items
                      </h4>
                      <button
                        onClick={() => setIsAddingDoc(!isAddingDoc)}
                        className={`px-3 py-1.5 rounded-xl text-xxs font-black uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer border ${
                          isAddingDoc 
                            ? 'bg-[#3E3E32] text-white border-[#3E3E32]' 
                            : 'bg-[#5A5A40]/10 border-[#5A5A40]/20 text-[#5A5A40] hover:bg-[#5A5A40]'
                        }`}
                      >
                        {isAddingDoc ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                        {isAddingDoc ? 'Cancel Form' : 'Enlist File / Policy'}
                      </button>
                    </div>

                    {/* Expandable form to register document metadata */}
                    {isAddingDoc ? (
                      <form onSubmit={handleAddDocumentSubmit} className="bg-[#F5F5F0]/60 p-4 rounded-2xl border border-[#E6E2D3] text-xs font-semibold space-y-3.5">
                        <h5 className="font-serif font-bold text-sm text-[#3E3E32]">Attach New Document Record</h5>
                        
                        <div className="space-y-1">
                          <label className="block text-xxs font-bold text-[#7A7A6E] uppercase tracking-wider">Document Name / Title *</label>
                          <input
                            type="text"
                            required
                            className="w-full text-xs font-bold p-2.5 bg-white border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden"
                            placeholder="e.g. Standard Commercial Lease, Insurance policy..."
                            value={newDocName}
                            onChange={(e) => setNewDocName(e.target.value)}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="block text-xxs font-bold text-[#7A7A6E] uppercase tracking-wider">Category Category</label>
                            <select
                              className="w-full text-xs font-bold p-2.5 bg-white border border-[#E6E2D3] rounded-xl outline-hidden cursor-pointer"
                              value={newDocCategory}
                              onChange={(e) => setNewDocCategory(e.target.value as any)}
                            >
                              <option value="lease">Lease Agreement</option>
                              <option value="insurance">Insurance Policy</option>
                              <option value="title_deed">Title Deed</option>
                              <option value="permit">Municipal Compliance Permit</option>
                              <option value="tax">Tax Audit / Valuation Ledger</option>
                              <option value="other">Other Attached Metadata</option>
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="block text-xxs font-bold text-[#7A7A6E] uppercase tracking-wider">Record Status</label>
                            <select
                              className="w-full text-xs font-bold p-2.5 bg-white border border-[#E6E2D3] rounded-xl outline-hidden cursor-pointer"
                              value={newDocStatus}
                              onChange={(e) => setNewDocStatus(e.target.value as any)}
                            >
                              <option value="active">Active State</option>
                              <option value="pending">Pending Renewal</option>
                              <option value="expired">Expired State</option>
                            </select>
                          </div>
                        </div>

                        {/* Category-specific conditional variables */}
                        {newDocCategory === 'insurance' && (
                          <div className="space-y-1">
                            <label className="block text-xxs font-bold text-[#7A7A6E] uppercase tracking-wider">Policy Number / Mutual Underwriter ID</label>
                            <input
                              type="text"
                              className="w-full text-xs font-bold p-2.5 bg-white border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden font-mono"
                              placeholder="e.g. INS-POL-881283"
                              value={newDocPolicyNumber}
                              onChange={(e) => setNewDocPolicyNumber(e.target.value)}
                            />
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="block text-xxs font-bold text-[#7A7A6E] uppercase tracking-wider">Issue/Execution Date</label>
                            <input
                              type="date"
                              className="w-full text-xs font-bold p-2.5 bg-white border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden font-mono"
                              value={newDocIssueDate}
                              onChange={(e) => setNewDocIssueDate(e.target.value)}
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-xxs font-bold text-[#7A7A6E] uppercase tracking-wider">Lease Expiration / Renewal Limit</label>
                            <input
                              type="date"
                              className="w-full text-xs font-bold p-2.5 bg-white border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden font-mono"
                              value={newDocExpiryDate}
                              onChange={(e) => setNewDocExpiryDate(e.target.value)}
                            />
                          </div>
                        </div>

                        {/* Notes / Details */}
                        <div className="space-y-1">
                          <label className="block text-xxs font-bold text-[#7A7A6E] uppercase tracking-wider">Operational Notes & Descriptions</label>
                          <textarea
                            rows={2}
                            className="w-full text-xs font-bold p-2.5 bg-white border border-[#E6E2D3] focus:border-[#5A5A40] rounded-xl outline-hidden resize-none font-medium"
                            placeholder="Add specific terms, exemptions, or contact limits..."
                            value={newDocNotes}
                            onChange={(e) => setNewDocNotes(e.target.value)}
                          />
                        </div>

                        {/* Mock Upload Attachment area with Drop support */}
                        <div className="space-y-1">
                          <label className="block text-xxs font-bold text-[#7A7A6E] uppercase tracking-wider">Attach Virtual File Asset (PNG, PDF, DOC, TXT) *</label>
                          <div 
                            onClick={() => docFileInputRef.current?.click()}
                            className="border-2 border-dashed border-[#E6E2D3] hover:border-[#5A5A40] bg-white p-4.5 rounded-xl text-center cursor-pointer space-y-1.5 flex flex-col justify-center items-center transition-all"
                          >
                            <Upload className="h-6 w-6 text-[#5A5A40]" />
                            <p className="text-[10px] font-extrabold uppercase text-[#5A5A40]">Tap to browse or upload file representation</p>
                            
                            {newDocFileName ? (
                              <p className="text-[10px] font-mono text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-100 flex items-center gap-1 mt-1">
                                <CheckCircle className="h-3.5 w-3.5 inline text-emerald-600" /> {newDocFileName} ({newDocFileSize})
                              </p>
                            ) : (
                              <p className="text-[9px] text-[#7A7A6E]/80 font-medium italic">Supports local storage caching. Autogenerates mock PDF on download if blank.</p>
                            )}

                            <input 
                              type="file" 
                              ref={docFileInputRef}
                              className="hidden"
                              onChange={handleDocFileAttachment}
                            />
                          </div>
                        </div>

                        <div className="flex gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              setIsAddingDoc(false);
                              resetDocForm();
                            }}
                            className="flex-1 py-2.5 bg-white border border-[#E6E2D3] text-[#7A7A6E] text-xxs font-extrabold uppercase tracking-wider rounded-xl hover:bg-[#F5F5F0]"
                          >
                            Discard
                          </button>
                          <button
                            type="submit"
                            className="flex-1 py-2.5 bg-[#5A5A40] hover:bg-[#5A5A40]/95 text-white text-xxs font-extrabold uppercase tracking-wider rounded-xl shadow-xs"
                          >
                            Commit Record
                          </button>
                        </div>
                      </form>
                    ) : null}

                    {/* Vault filter controls */}
                    <div className="flex flex-col sm:flex-row gap-3 bg-[#F5F5F0]/60 p-3 rounded-2xl border border-[#E6E2D3]/60 items-center justify-between text-xs">
                      <div className="relative w-full sm:w-1/2">
                        <span className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none">
                          <Search className="h-3.5 w-3.5 text-[#7A7A6E]" />
                        </span>
                        <input
                          type="text"
                          value={docSearchQuery}
                          onChange={(e) => setDocSearchQuery(e.target.value)}
                          placeholder="Search document records..."
                          className="w-full text-[10px] uppercase font-extrabold pl-8 pr-3 py-2 border border-[#E6E2D3] focus:border-[#5A5A40] bg-white rounded-xl outline-hidden tracking-wider"
                        />
                      </div>
                      <select
                        className="w-full sm:w-auto text-[10px] font-extrabold uppercase tracking-widest text-[#3E3E32] py-2 pl-2 pr-7 bg-white border border-[#E6E2D3] rounded-xl outline-hidden cursor-pointer"
                        value={docCategoryFilter}
                        onChange={(e) => setDocCategoryFilter(e.target.value)}
                      >
                        <option value="all">📁 All Document Types</option>
                        <option value="lease">📜 Residential Leases</option>
                        <option value="insurance">🛡 Insurance Contracts</option>
                        <option value="title_deed">🏡 Land Deeds / Survey maps</option>
                        <option value="permit">🏛 Codes Compliance Permits</option>
                        <option value="tax">💼 Local Taxation Audits</option>
                        <option value="other">📎 Others & Correspondents</option>
                      </select>
                    </div>

                    {/* Listing of attachments or records */}
                    <div className="space-y-3">
                      {currentPropertyDocs.filter(doc => {
                        const matchesSearch = doc.name.toLowerCase().includes(docSearchQuery.toLowerCase()) || 
                                              doc.fileName.toLowerCase().includes(docSearchQuery.toLowerCase()) ||
                                              (doc.policyNumber && doc.policyNumber.toLowerCase().includes(docSearchQuery.toLowerCase())) ||
                                              (doc.notes && doc.notes.toLowerCase().includes(docSearchQuery.toLowerCase()));
                        const matchesCategory = docCategoryFilter === 'all' || doc.category === docCategoryFilter;
                        return matchesSearch && matchesCategory;
                      }).length === 0 ? (
                        <div className="text-center py-10 px-4 border border-[#E6E2D3] rounded-2xl space-y-1.5 text-[#7A7A6E]">
                          <FileText className="h-7 w-7 mx-auto text-[#7A7A6E]/70" />
                          <p className="font-serif font-bold text-xs text-[#3E3E32]">No document entries found</p>
                          <p className="text-2xs text-[#7A7A6E] max-w-sm mx-auto">None matched the filters. Hit "Enlist File / Policy" above to create real file attachment records.</p>
                        </div>
                      ) : (
                        currentPropertyDocs.filter(doc => {
                          const matchesSearch = doc.name.toLowerCase().includes(docSearchQuery.toLowerCase()) || 
                                                doc.fileName.toLowerCase().includes(docSearchQuery.toLowerCase()) ||
                                                (doc.policyNumber && doc.policyNumber.toLowerCase().includes(docSearchQuery.toLowerCase())) ||
                                                (doc.notes && doc.notes.toLowerCase().includes(docSearchQuery.toLowerCase()));
                          const matchesCategory = docCategoryFilter === 'all' || doc.category === docCategoryFilter;
                          return matchesSearch && matchesCategory;
                        }).map((doc) => {
                          // Determine visual category details
                          const cats: any = {
                            lease: { color: 'bg-emerald-50 text-emerald-800 border-emerald-100', icon: <FileText className="h-4 w-4" /> },
                            insurance: { color: 'bg-blue-50 text-blue-800 border-blue-100', icon: <ShieldCheck className="h-4 w-4" /> },
                            title_deed: { color: 'bg-amber-50 text-amber-800 border-amber-100', icon: <Key className="h-4 w-4" /> },
                            permit: { color: 'bg-purple-50 text-purple-800 border-purple-100', icon: <Compass className="h-4 w-4" /> },
                            tax: { color: 'bg-rose-50 text-rose-800 border-rose-100', icon: <ExternalLink className="h-4 w-4" /> },
                            other: { color: 'bg-slate-50 text-slate-800 border-slate-100', icon: <Folder className="h-4 w-4" /> }
                          };

                          const cMap = cats[doc.category] || cats.other;
                          const isExpired = doc.expiryDate && new Date(doc.expiryDate) < new Date();

                          return (
                            <div 
                              key={doc.id}
                              className="bg-white border border-[#E6E2D3] rounded-2xl p-4 space-y-3 hover:border-[#7A7A6E]/50 transition-colors"
                            >
                              <div className="flex justify-between items-start gap-4">
                                <div className="flex items-start gap-2.5">
                                  <div className={`p-2 rounded-xl mt-1 shrink-0 ${cMap.color}`}>
                                    {cMap.icon}
                                  </div>
                                  <div>
                                    <h5 className="font-bold text-[#3E3E32] text-xs leading-snug">{doc.name}</h5>
                                    <p className="text-[10px] font-mono font-bold text-[#7A7A6E] mt-0.5 flex items-center gap-1.5">
                                      <FileText className="h-3 w-3 shrink-0" /> {doc.fileName} • <span className="uppercase text-[#5A5A40] text-[9px] font-black">{doc.fileSize}</span>
                                    </p>
                                  </div>
                                </div>

                                <div className="flex flex-col items-end gap-1.5 text-right font-semibold snap-x shrink-0">
                                  <span className={`px-2 py-0.5 rounded-md text-[8px] font-extrabold uppercase tracking-widest ${
                                    isExpired 
                                      ? 'bg-rose-100 text-rose-700' 
                                      : doc.status === 'active' 
                                      ? 'bg-emerald-100 text-emerald-800' 
                                      : 'bg-amber-100 text-amber-800'
                                  }`}>
                                    {isExpired ? ' expired ' : doc.status}
                                  </span>
                                  <span className="text-[8px] uppercase text-[#7A7A6E]">Category: {doc.category.replace('_', ' ')}</span>
                                </div>
                              </div>

                              {/* Policy numbers, issue/expiry metadata table */}
                              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 bg-[#FBFBF9] p-2.5 rounded-xl border border-[#E6E2D3]/40 text-[10px] font-sans font-bold">
                                <div>
                                  <span className="block text-[#7A7A6E] uppercase tracking-wider text-[8px]">Issued Date</span>
                                  <span className="text-[#3E3E32] font-mono uppercase font-black">{doc.issueDate || 'N/A'}</span>
                                </div>
                                <div>
                                  <span className="block text-[#7A7A6E] uppercase tracking-wider text-[8px] flex items-center gap-0.5">
                                    <Clock className="h-2.5 w-2.5" /> Expiration Limit
                                  </span>
                                  <span className={`font-mono font-black ${isExpired ? 'text-rose-600 underline' : 'text-[#3E3E32] uppercase'}`}>
                                    {doc.expiryDate || 'N/A'}
                                  </span>
                                </div>
                                {doc.policyNumber && (
                                  <div className="col-span-2 md:col-span-1">
                                    <span className="block text-[#7A7A6E] uppercase tracking-wider text-[8px]">Contract Number</span>
                                    <span className="text-[#3E3E32] font-mono break-all">{doc.policyNumber}</span>
                                  </div>
                                )}
                              </div>

                              {/* Document description notes context */}
                              {doc.notes && (
                                <p className="text-[10px] text-[#7A7A6E] bg-[#FBFBF9]/30 p-2 rounded-lg border border-[#E6E2D3]/20 leading-relaxed italic">
                                  <span className="font-extrabold not-italic text-[9px] uppercase tracking-wider text-[#3E3E32] block mb-0.5">Vault Notes:</span>
                                  {doc.notes}
                                </p>
                              )}

                              {/* Download & delete attachments line */}
                              <div className="flex items-center justify-between border-t border-[#F5F5F0] pt-2">
                                <span className="text-[8px] font-mono font-bold text-[#7A7A6E]">ID: {doc.id}</span>
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => handleDownloadDoc(doc)}
                                    className="p-1 px-2.5 bg-[#F5F5F0] hover:bg-[#E6E2D3] text-[#3E3E32] border border-[#E6E2D3] text-[9px] font-extrabold uppercase rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                                    title="Download system report and mock attachment contents"
                                  >
                                    <Download className="h-3 w-3" /> Get File
                                  </button>
                                  <button
                                    onClick={() => handleDeleteDoc(doc.id)}
                                    className="p-1 px-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 hover:border-rose-300 text-[9px] font-extrabold uppercase rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                                    title="Permanently erase document"
                                  >
                                    <Trash2 className="h-3 w-3" /> Expunge
                                  </button>
                                </div>
                              </div>

                            </div>
                          );
                        })
                      )}
                    </div>

                  </div>
                )}

              </div>

              {/* Drawer footer controls */}
              <div className="p-6 border-t border-[#E6E2D3] shrink-0 bg-[#FBFBF9] justify-end flex">
                <button 
                  onClick={() => setSelectedProperty(null)}
                  className="px-5 py-2.5 bg-[#3E3E32] hover:bg-[#2D2D2A] text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
                >
                  Close Document Portal
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Slide-over Registration Form */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-end z-50">
          <div className="bg-white max-w-xl w-full h-full p-6 text-slate-700 shadow-xl overflow-y-auto flex flex-col justify-between" id="add-property-drawer">
            <div className="space-y-6">
              <div className="flex justify-between items-center pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Enlist Rental Specification</h3>
                  <p className="text-xs text-slate-400">Enter architectural, space, and cost boundaries.</p>
                </div>
                <button 
                  onClick={resetForm}
                  className="p-1 rounded-full text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleCreateProperty} className="space-y-4 text-xs font-semibold text-slate-700">
                <div className="space-y-1">
                  <label className="block text-slate-500 font-bold uppercase tracking-wider text-xxs">Listing Title Name *</label>
                  <input
                    type="text"
                    required
                    className="w-full text-sm font-medium p-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 rounded-lg outline-hidden"
                    placeholder="e.g. Oakcrest Penthouse Suite"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-slate-500 font-bold uppercase tracking-wider text-xxs">Property Physical Address *</label>
                  <input
                    type="text"
                    required
                    className="w-full text-sm font-medium p-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 rounded-lg outline-hidden"
                    placeholder="e.g. 1420 Ridgecrest Blvd, Denver, CO 80204"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-slate-500 font-bold uppercase tracking-wider text-xxs">Rent Amount (Ksh / mo) *</label>
                    <input
                      type="number"
                      required
                      className="w-full text-sm font-medium p-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 rounded-lg outline-hidden font-mono"
                      placeholder="e.g. 1850"
                      value={rentAmount}
                      onChange={(e) => setRentAmount(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-slate-500 font-bold uppercase tracking-wider text-xxs">Property Space Category</label>
                    <select
                      className="w-full text-sm font-medium p-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 rounded-lg outline-hidden"
                      value={type}
                      onChange={(e) => setType(e.target.value as any)}
                    >
                      <option value="apartment">Apartment</option>
                      <option value="house">Single House</option>
                      <option value="office">Office Space</option>
                      <option value="commercial">Commercial Shop</option>
                      <option value="one_bedroom">One Bedroom House</option>
                      <option value="two_bedrooms">Two Bedrooms House</option>
                      <option value="single_room">Single Room House</option>
                      <option value="wearhouse">Wearhouse / Warehouse</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="block text-slate-500 font-bold uppercase tracking-wider text-xxs">Bedrooms Count</label>
                    <input
                      type="number"
                      className="w-full text-sm font-medium p-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 rounded-lg outline-hidden font-mono"
                      placeholder="e.g. 2"
                      value={bedrooms}
                      onChange={(e) => setBedrooms(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-slate-500 font-bold uppercase tracking-wider text-xxs">Bathrooms</label>
                    <input
                      type="number"
                      step="0.5"
                      className="w-full text-sm font-medium p-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 rounded-lg outline-hidden font-mono"
                      placeholder="e.g. 1.5"
                      value={bathrooms}
                      onChange={(e) => setBathrooms(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-slate-500 font-bold uppercase tracking-wider text-xxs">Area size (sq ft) *</label>
                    <input
                      type="number"
                      required
                      className="w-full text-sm font-medium p-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 rounded-lg outline-hidden font-mono"
                      placeholder="e.g. 1200"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-slate-500 font-bold uppercase tracking-wider text-xxs">Amenities (comma separated list)</label>
                  <input
                    type="text"
                    className="w-full text-sm font-medium p-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 rounded-lg outline-hidden"
                    placeholder="Balcony, Washer, Dedicated Parking, Pool"
                    value={amenitiesText}
                    onChange={(e) => setAmenitiesText(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-slate-500 font-bold uppercase tracking-wider text-xxs">Property Overview Description</label>
                  <textarea
                    rows={2}
                    className="w-full text-sm font-medium p-2.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 rounded-lg outline-hidden resize-none"
                    placeholder="Enter short details explaining listing specialties..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                {/* Upload Section (Photos and Blueprints) */}
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div className="border border-dashed border-slate-200 hover:border-indigo-400 p-4 text-center rounded-lg space-y-2 cursor-pointer flex flex-col justify-center items-center" onClick={() => photoInputRef.current?.click()}>
                    <Upload className="h-5 w-5 text-indigo-500" />
                    <span className="text-[10px] font-bold uppercase text-slate-500">Upload Property Photo</span>
                    {photoUrl ? (
                      <span className="text-[9px] font-medium text-emerald-600 flex items-center gap-1">
                        <CheckCircle className="h-3 w-3 inline" /> Loaded Base64
                      </span>
                    ) : (
                      <span className="text-[9px] text-slate-400 italic">PNG/JPG image</span>
                    )}
                    <input 
                      type="file" 
                      accept="image/*" 
                      className="hidden" 
                      ref={photoInputRef}
                      onChange={(e) => handlePhotoUpload(e, 'photo')}
                    />
                  </div>

                  <div className="border border-dashed border-slate-200 hover:border-indigo-400 p-4 text-center rounded-lg space-y-2 cursor-pointer flex flex-col justify-center items-center" onClick={() => floorPlanInputRef.current?.click()}>
                    <Upload className="h-5 w-5 text-indigo-500" />
                    <span className="text-[10px] font-bold uppercase text-slate-500">Upload Floor Plan</span>
                    {floorPlanUrl ? (
                      <span className="text-[9px] font-medium text-emerald-600 flex items-center gap-1">
                        <CheckCircle className="h-3 w-3 inline" /> Loaded Floorplan
                      </span>
                    ) : (
                      <span className="text-[9px] text-slate-400 italic">Blueprint image</span>
                    )}
                    <input 
                      type="file" 
                      accept="image/*" 
                      className="hidden" 
                      ref={floorPlanInputRef}
                      onChange={(e) => handlePhotoUpload(e, 'floorPlan')}
                    />
                  </div>
                </div>
              </form>
            </div>

            <div className="pt-6 border-t border-slate-100 flex items-center gap-3">
              <button 
                type="button" 
                onClick={resetForm}
                className="flex-1 py-2.5 border border-slate-200 text-slate-500 text-xs font-bold uppercase tracking-wider rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button 
                type="button"
                onClick={handleCreateProperty}
                className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold uppercase tracking-wider rounded-lg shadow-xs"
              >
                Confirm Listing
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
