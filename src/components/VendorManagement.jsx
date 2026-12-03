import React, { useContext, useState, useEffect, useMemo, useRef } from 'react';
import { AppContext } from '../context/AppContext';
import { calculatePdfReport, generateSupplierPO, printPdfBlob, downloadPdfBlob } from '../utils/pdfGenerator';
import { initialVendorCategories } from '../utils/mockData';
import SearchableSelect from './Shared/SearchableSelect';
import { Store, ShoppingBag, FileText, Download, Eye, X, Plus, Trash2, Save, Share2, Edit2, Check, ShieldAlert, Search, Printer, Tag, ChevronDown, ChevronRight, Layers, Package, IndianRupee, Camera, Image, Upload, AlertCircle, Phone, CalendarDays, CheckCircle2 } from 'lucide-react';

const compressImage = (file, maxWidth = 1280, maxHeight = 1280, quality = 0.82, maxOutputBytes = 1.6 * 1024 * 1024) => {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('No file provided'));
    const reader = new FileReader();
    reader.onerror = (err) => reject(err);
    reader.onload = (e) => {
      const rawDataUrl = e.target.result;
      if (!rawDataUrl || typeof rawDataUrl !== 'string') {
        return reject(new Error('Failed to read file as data URL'));
      }

      if (typeof window === 'undefined' || !window.Image) {
        return resolve(rawDataUrl);
      }

      const img = new window.Image();
      const timeout = setTimeout(() => {
        resolve(rawDataUrl);
      }, 10000);

      img.onload = () => {
        clearTimeout(timeout);
        try {
          const width = img.naturalWidth || img.width;
          const height = img.naturalHeight || img.height;

          if (!width || !height) {
            return resolve(rawDataUrl);
          }

          let newWidth = width;
          let newHeight = height;

          if (newWidth > maxWidth || newHeight > maxHeight) {
            if (newWidth / newHeight > maxWidth / maxHeight) {
              newHeight = Math.round((newHeight * maxWidth) / newWidth);
              newWidth = maxWidth;
            } else {
              newWidth = Math.round((newWidth * maxHeight) / newHeight);
              newHeight = maxHeight;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, newWidth);
          canvas.height = Math.max(1, newHeight);
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            return resolve(rawDataUrl);
          }

          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          let currentQuality = quality;
          let compressed = canvas.toDataURL('image/jpeg', currentQuality);

          const getByteSize = (dataUri) => {
            const base64Str = dataUri.split(',')[1] || dataUri;
            return Math.round((base64Str.length * 3) / 4);
          };

          let attempts = 0;
          while (getByteSize(compressed) > maxOutputBytes && attempts < 5) {
            attempts++;
            currentQuality = Math.max(0.45, currentQuality - 0.12);
            if (attempts >= 2) {
              newWidth = Math.round(newWidth * 0.82);
              newHeight = Math.round(newHeight * 0.82);
              canvas.width = Math.max(1, newWidth);
              canvas.height = Math.max(1, newHeight);
              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            }
            compressed = canvas.toDataURL('image/jpeg', currentQuality);
          }

          if (!compressed || compressed === 'data:,' || compressed.length < 200) {
            return resolve(rawDataUrl);
          }
          resolve(compressed);
        } catch (err) {
          resolve(rawDataUrl);
        }
      };
      img.onerror = () => {
        clearTimeout(timeout);
        resolve(rawDataUrl);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
};

const VendorManagement = () => {
  const {
    currentRole,
    events,
    companyProfile,
    rawMaterials,
    suppliers,
    addRawMaterial,
    updateRawMaterial,
    deleteRawMaterial,
    linkSupplierToMaterial,
    unlinkSupplierFromMaterial,
    addSupplier,
    updateSupplier,
    deleteSupplier,
    updateEvent,
    refreshEventTotals,
    uploadCloudImage,
    vendorCategories = [],
    addVendorCategory,
    updateVendorCategory,
    apiCall
  } = useContext(AppContext);

  const vendorCategoriesList = (vendorCategories && vendorCategories.length > 0)
    ? vendorCategories
    : initialVendorCategories;

  const [activeView, setActiveView] = useState('materials'); // 'materials' | 'suppliers' | 'allocation'
  const [selectedEventId, setSelectedEventId] = useState(events[0]?.id || '');
  const [activeCatFilter, setActiveCatFilter] = useState('All');
  const [supplierCatFilter, setSupplierCatFilter] = useState('All');
  const [supplierStatusFilter, setSupplierStatusFilter] = useState('All');
  const [poPreview, setPoPreview] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [processingPoId, setProcessingPoId] = useState(null);

  // Expandable row states
  const [expandedSupplierId, setExpandedSupplierId] = useState(null);
  const [expandedMaterialId, setExpandedMaterialId] = useState(null);

  // Link Supplier <-> Material Modal state
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [linkTarget, setLinkTarget] = useState(null); // { type: 'supplier'|'material', target }
  const [linkForm, setLinkForm] = useState({
    materialId: '',
    supplierId: '',
    price: '',
    unit: '',
    notes: ''
  });

  // Inline supplier-material price editing
  const [editingVendorPriceKey, setEditingVendorPriceKey] = useState(null); // `${matId}_${supId}`
  const [editingVendorPriceVal, setEditingVendorPriceVal] = useState('');

  // Multi-Item Supply Modal state
  const [isMultiLinkModalOpen, setIsMultiLinkModalOpen] = useState(false);
  const [multiLinkSupplier, setMultiLinkSupplier] = useState(null);
  const [multiSelectedItems, setMultiSelectedItems] = useState({}); // { [matId]: { selected, price, unit, notes, isExisting } }
  const [multiMatSearch, setMultiMatSearch] = useState('');
  const [multiMatCatFilter, setMultiMatCatFilter] = useState('All');
  const [isSavingBulk, setIsSavingBulk] = useState(false);

  // Supplier Details & Supply Tracking Modal state
  const [detailSupplier, setDetailSupplier] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailApiSummary, setDetailApiSummary] = useState(null);
  const [detailEventFilter, setDetailEventFilter] = useState('ALL');
  const [detailCatFilter, setDetailCatFilter] = useState('All');
  const [detailStartDate, setDetailStartDate] = useState('');
  const [detailEndDate, setDetailEndDate] = useState('');
  const [detailTab, setDetailTab] = useState('materials'); // 'materials' | 'events' | 'history'
  const [inspectedAllocationSupplierId, setInspectedAllocationSupplierId] = useState('');

  // Memoized Searchable Options for Registered Suppliers
  const searchableSupplierOptions = useMemo(() => {
    return (suppliers || [])
      .filter(s => (s.status ? s.status !== 'Inactive' : s.active !== false))
      .map(s => {
        const sId = String(s.id || s._id || '');
        const linkedMats = (rawMaterials || []).filter(rm =>
          Array.isArray(rm.suppliers) && rm.suppliers.some(sp => String(sp.supplierId) === sId)
        );
        const linkedNames = linkedMats.map(m => m.name).join(' ');
        const phoneStr = s.phone || s.contact || '';
        return {
          value: sId,
          label: s.name || 'Unnamed Supplier',
          sublabel: `${s.category || 'General'}${s.subCategory ? ` • ${s.subCategory}` : ''}${phoneStr ? ` • ${phoneStr}` : ''}`,
          badge: linkedMats.length > 0 ? `${linkedMats.length} items` : (s.category || 'Vendor'),
          keywords: `${s.name} ${s.category || ''} ${s.subCategory || ''} ${phoneStr} ${s.secondaryPhone || ''} ${linkedNames}`,
          raw: s
        };
      });
  }, [suppliers, rawMaterials]);

  const searchableMaterialOptions = useMemo(() => {
    return (rawMaterials || []).map(rm => {
      const mId = String(rm.id || rm._id || '');
      return {
        value: mId,
        label: rm.name || 'Unnamed Material',
        sublabel: `${rm.category || 'General'} • Base: ₹${Number(rm.costPerUnit || 0).toLocaleString('en-IN')}/${rm.unit || 'kg'}`,
        badge: rm.category || 'Material',
        keywords: `${rm.name} ${rm.category || ''} ${rm.unit || ''}`,
        raw: rm
      };
    });
  }, [rawMaterials]);

  // Compute full supplier supply analytics strictly from live DB state (suppliers, rawMaterials, events)
  const computeSupplierSupplyAnalytics = (supplierObj, filters = {}) => {
    if (!supplierObj) return null;
    const supId = String(supplierObj.id || supplierObj._id || '');
    const supNameLower = String(supplierObj.name || '').trim().toLowerCase();
    const { eventId = 'ALL', category = 'All', startDate = '', endDate = '' } = filters;

    const catalogMaterials = (rawMaterials || [])
      .filter(rm => Array.isArray(rm.suppliers) && rm.suppliers.some(sp => String(sp.supplierId) === supId))
      .map(rm => {
        const sp = rm.suppliers.find(x => String(x.supplierId) === supId);
        return {
          materialId: String(rm.id || rm._id),
          name: rm.name,
          category: rm.category || 'General',
          unit: sp?.unit || rm.unit || 'kg',
          unitPrice: sp?.price !== undefined ? Number(sp.price) : Number(rm.costPerUnit || 0),
          baseCost: Number(rm.costPerUnit || 0),
          notes: sp?.notes || ''
        };
      });

    const suppliedCategories = new Set(catalogMaterials.map(m => m.category).filter(Boolean));
    if (supplierObj.category) suppliedCategories.add(supplierObj.category);

    const supplyRecords = [];
    const eventSummaryMap = new Map();
    const materialAggMap = new Map();

    // Seed material map with catalog items so even catalog items not yet ordered are visible
    catalogMaterials.forEach(cm => {
      const key = `${cm.name}__${cm.category}__${cm.unit}`;
      materialAggMap.set(key, {
        name: cm.name,
        category: cm.category,
        unit: cm.unit,
        unitPrice: cm.unitPrice,
        inCatalog: true,
        totalQtySupplied: 0,
        totalPurchaseValue: 0,
        eventIds: new Set()
      });
    });

    (events || []).forEach(ev => {
      const evId = String(ev.id || ev._id || '');
      const evDate = ev.date || '';
      const evCustomer = ev.customer?.name || 'Client';
      const evType = ev.eventType || 'Catering';

      if (eventId && eventId !== 'ALL' && evId !== eventId) return;
      if (startDate && evDate && evDate < startDate) return;
      if (endDate && evDate && evDate > endDate) return;

      (ev.manualMaterials || []).forEach(mat => {
        const matSupId = String(mat?.supplier?._id || mat?.supplier?.id || '').trim();
        const matSupName = String(mat?.supplier?.name || '').trim().toLowerCase();
        const matchesSupplier = (supId && matSupId === supId) || (supNameLower && matSupName === supNameLower);
        if (!matchesSupplier) return;

        const matCategory = mat.category || 'General';
        if (category && category !== 'All' && matCategory !== category) return;

        const qty = Number(mat.requiredQty) || 0;
        const unitPrice = Number(mat.costPerUnit) || 0;
        const totalCost = mat.totalCost !== undefined ? Number(mat.totalCost) : Math.round(qty * unitPrice * 100) / 100;
        const paidAmount = Number(mat.paidAmount) || 0;
        const paymentStatus = mat.paymentStatus || (paidAmount >= totalCost && totalCost > 0 ? 'Paid' : paidAmount > 0 ? 'Partial' : 'Pending');
        const purchaseDate = mat.purchaseDate || evDate;

        suppliedCategories.add(matCategory);

        supplyRecords.push({
          eventId: evId,
          customerName: evCustomer,
          eventType: evType,
          eventDate: evDate,
          purchaseDate,
          materialName: mat.name,
          category: matCategory,
          unit: mat.unit || 'kg',
          requiredQty: qty,
          unitPrice,
          totalCost,
          paidAmount,
          outstandingAmount: Math.max(0, totalCost - paidAmount),
          paymentStatus
        });

        if (!eventSummaryMap.has(evId)) {
          eventSummaryMap.set(evId, {
            eventId: evId,
            customerName: evCustomer,
            eventType: evType,
            eventDate: evDate,
            itemCount: 0,
            totalQty: 0,
            totalValue: 0,
            paidAmount: 0
          });
        }
        const evAgg = eventSummaryMap.get(evId);
        evAgg.itemCount += 1;
        evAgg.totalQty += qty;
        evAgg.totalValue += totalCost;
        evAgg.paidAmount += paidAmount;

        const matKey = `${mat.name}__${matCategory}__${mat.unit || 'kg'}`;
        if (!materialAggMap.has(matKey)) {
          materialAggMap.set(matKey, {
            name: mat.name,
            category: matCategory,
            unit: mat.unit || 'kg',
            unitPrice,
            inCatalog: false,
            totalQtySupplied: 0,
            totalPurchaseValue: 0,
            eventIds: new Set()
          });
        }
        const mAgg = materialAggMap.get(matKey);
        mAgg.totalQtySupplied += qty;
        mAgg.totalPurchaseValue += totalCost;
        mAgg.eventIds.add(evId);
      });
    });

    const filteredMaterialsSummary = Array.from(materialAggMap.values())
      .filter(m => category === 'All' || m.category === category)
      .map(m => ({
        ...m,
        eventCount: m.eventIds.size,
        eventIds: Array.from(m.eventIds)
      }))
      .sort((a, b) => b.totalPurchaseValue - a.totalPurchaseValue || a.name.localeCompare(b.name));

    const totalPurchaseValue = supplyRecords.reduce((s, r) => s + r.totalCost, 0);
    const totalPaid = supplyRecords.reduce((s, r) => s + r.paidAmount, 0);
    const totalQtySupplied = supplyRecords.reduce((s, r) => s + r.requiredQty, 0);

    return {
      supplier: supplierObj,
      categoriesSupplied: Array.from(suppliedCategories).sort(),
      catalogMaterials,
      suppliedMaterialsSummary: filteredMaterialsSummary,
      eventHistory: Array.from(eventSummaryMap.values()).sort((a, b) => String(b.eventDate).localeCompare(String(a.eventDate))),
      supplyRecords: supplyRecords.sort((a, b) => String(b.purchaseDate).localeCompare(String(a.purchaseDate))),
      totals: {
        totalQtySupplied: Math.round(totalQtySupplied * 100) / 100,
        totalPurchaseValue: Math.round(totalPurchaseValue * 100) / 100,
        totalPaid: Math.round(totalPaid * 100) / 100,
        outstandingAmount: Math.round(Math.max(0, totalPurchaseValue - totalPaid) * 100) / 100,
        eventsCount: eventSummaryMap.size,
        recordsCount: supplyRecords.length
      }
    };
  };

  const openSupplierDetails = async (supOrRef) => {
    if (!supOrRef) return;
    const refId = String(supOrRef.id || supOrRef._id || '');
    const refName = String(supOrRef.name || '').trim().toLowerCase();
    const fullSup = suppliers.find(s => String(s.id || s._id) === refId || (refName && String(s.name || '').trim().toLowerCase() === refName)) || supOrRef;

    setDetailSupplier(fullSup);
    setDetailEventFilter('ALL');
    setDetailCatFilter('All');
    setDetailStartDate('');
    setDetailEndDate('');
    setDetailTab('materials');
    setDetailApiSummary(null);

    const supId = String(fullSup.id || fullSup._id || '');
    if (apiCall && supId) {
      setDetailLoading(true);
      try {
        const res = await apiCall(`/suppliers/${encodeURIComponent(supId)}/supply-history`);
        if (res && res.supplier) {
          setDetailApiSummary(res);
        }
      } catch (e) {
        // Fallback to reactive client DB state cleanly
      } finally {
        setDetailLoading(false);
      }
    }
  };

  useEffect(() => {
    if (events && events.length > 0) {
      if (!selectedEventId || !events.some(e => e.id === selectedEventId)) {
        setSelectedEventId(events[0].id);
      }
    }
  }, [events, selectedEventId]);
  
  // Inline price editing for master raw material
  const [editingPriceId, setEditingPriceId] = useState(null);
  const [editingPriceValue, setEditingPriceValue] = useState('');

  // Material form modal
  const [isMaterialModalOpen, setIsMaterialModalOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState(null);
  const [materialForm, setMaterialForm] = useState({
    name: '', category: 'Grocery', customCategory: '', unit: 'kg', costPerUnit: 0, photo: ''
  });
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [photoUploadStatus, setPhotoUploadStatus] = useState('');
  const materialFileInputRef = useRef(null);

  // Supplier form modal
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [isAddingNewCategory, setIsAddingNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [isAddingNewSubCategory, setIsAddingNewSubCategory] = useState(false);
  const [newSubCategoryName, setNewSubCategoryName] = useState('');
  const [supplierForm, setSupplierForm] = useState({
    name: '',
    category: 'Grocery',
    subCategory: 'Rice & Grains',
    phone: '',
    secondaryPhone: '',
    address: '',
    status: 'Active',
    notes: ''
  });

  // State for manual material entry form (allocation)
  const [newMaterial, setNewMaterial] = useState({
    rawMaterialId: '', requiredQty: '', supplierId: ''
  });

  const currentEvent = events.find(e => e.id === selectedEventId);
  const roleLower = (currentRole || 'admin').toLowerCase();
  const isOps = !currentRole || roleLower === 'admin' || roleLower === 'hr' || roleLower === 'hr manager' || roleLower === 'manager' || roleLower.includes('admin') || roleLower.includes('manag');
  const hasAccess = !currentRole || roleLower !== 'agency';

  if (!hasAccess) {
    return (
      <div className="glass-card" style={{ textAlign: 'center', padding: '3rem', marginTop: '2rem' }}>
        <ShieldAlert size={64} style={{ color: 'var(--color-danger)', marginBottom: '1rem' }} />
        <h2 style={{ marginBottom: '0.5rem' }}>Access Restricted</h2>
        <p style={{ color: 'var(--text-secondary)' }}>
          Vendor management is restricted for external Agency profiles. Please log in as an Admin, HR, or Accountant.
        </p>
      </div>
    );
  }

  const formatCurrency = (amount) => {
    return `${companyProfile?.currency || '₹'} ${Number(amount || 0).toLocaleString('en-IN')}`;
  };

  // === MATERIALS FUNCTIONS ===
  const allMaterialCategories = useMemo(() => {
    const base = [
      'Grocery',
      'Dairy',
      'Veg/Fruit',
      'Vegetables',
      'Fuel',
      'Spices & Condiments',
      'Ghee & Oils',
      'Dry Fruits',
      'Provisions',
      'Bakery',
      'Sweets & Snacks',
      'Beverages',
      'Disposable Items'
    ];
    const set = new Set(base);
    if (Array.isArray(vendorCategoriesList)) {
      vendorCategoriesList.forEach(vc => {
        if (vc && vc.name) set.add(vc.name);
      });
    }
    if (Array.isArray(rawMaterials)) {
      rawMaterials.forEach(rm => {
        if (rm && rm.category) set.add(rm.category);
      });
    }
    return Array.from(set).sort();
  }, [vendorCategoriesList, rawMaterials]);

  const materialCategories = useMemo(() => ['All', ...allMaterialCategories], [allMaterialCategories]);

  // === SUPPLIER & MATERIAL RELATIONSHIP HELPERS ===
  const getMaterialsForSupplier = (supplierId) => {
    const sId = String(supplierId);
    return rawMaterials.filter(rm =>
      Array.isArray(rm.suppliers) && rm.suppliers.some(sp => String(sp.supplierId) === sId)
    ).map(rm => {
      const pricing = rm.suppliers.find(sp => String(sp.supplierId) === sId);
      return {
        ...rm,
        supplierPrice: pricing?.price !== undefined ? pricing.price : rm.costPerUnit,
        supplierUnit: pricing?.unit || rm.unit,
        supplierNotes: pricing?.notes || '',
        isDefault: pricing?.isDefault || false
      };
    });
  };

  const filteredMaterials = rawMaterials.filter(m => {
    if (!m) return false;
    const term = (searchTerm || '').trim().toLowerCase();
    const matchesSearch = !term ||
      (m.name || '').toLowerCase().includes(term) ||
      (m.category || '').toLowerCase().includes(term) ||
      (m.unit || '').toLowerCase().includes(term) ||
      (Array.isArray(m.suppliers) && m.suppliers.some(s => (s.supplierName || '').toLowerCase().includes(term)));
    const matchesCat = activeCatFilter === 'All' || (m.category || '').toLowerCase() === activeCatFilter.toLowerCase();
    return matchesSearch && matchesCat;
  });

  const handlePriceEdit = (materialId, currentPrice) => {
    setEditingPriceId(materialId);
    setEditingPriceValue(currentPrice.toString());
  };

  const handlePriceSave = (material) => {
    const newPrice = parseFloat(editingPriceValue);
    if (isNaN(newPrice) || newPrice < 0) {
      alert('Please enter a valid price');
      return;
    }
    const matId = material.id || material._id;
    updateRawMaterial({ ...material, id: matId, costPerUnit: newPrice });
    setEditingPriceId(null);
    setEditingPriceValue('');
  };

  const handlePriceCancel = () => {
    setEditingPriceId(null);
    setEditingPriceValue('');
  };

  const handleMaterialPhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file (JPG, PNG, WEBP).');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      alert('Photo file size exceeds 50MB safety limit. Please choose a photo under 50MB.');
      return;
    }

    try {
      setIsUploadingPhoto(true);
      setPhotoUploadStatus('Optimizing image...');
      const dataUrl = await compressImage(file);

      setPhotoUploadStatus('Uploading to Cloud Storage...');
      const uploadRes = await uploadCloudImage(dataUrl, file.name, 'materials');

      setIsUploadingPhoto(false);
      setPhotoUploadStatus('');

      let finalPhotoUrl = dataUrl;
      if (uploadRes && uploadRes.success && uploadRes.url) {
        finalPhotoUrl = uploadRes.url;
      } else if (uploadRes && uploadRes.error) {
        alert(`Cloud Upload Notice: ${uploadRes.error}\n\nTemporary local preview retained.`);
      }

      setMaterialForm(prev => ({ ...prev, photo: finalPhotoUrl }));
    } catch (err) {
      setIsUploadingPhoto(false);
      setPhotoUploadStatus('');
      console.error('Material photo upload error:', err);
      alert('Failed to process image. Please try another photo.');
    }
  };

  const openMaterialForm = (material = null) => {
    if (material) {
      setEditingMaterial(material);
      const isKnown = allMaterialCategories.includes(material.category);
      setMaterialForm({
        name: material.name || '',
        category: isKnown ? (material.category || 'Grocery') : '__custom__',
        customCategory: isKnown ? '' : (material.category || ''),
        unit: material.unit || 'kg',
        costPerUnit: material.costPerUnit || 0,
        photo: material.photo || ''
      });
    } else {
      setEditingMaterial(null);
      setMaterialForm({ name: '', category: 'Grocery', customCategory: '', unit: 'kg', costPerUnit: 0, photo: '' });
    }
    setIsUploadingPhoto(false);
    setPhotoUploadStatus('');
    setIsMaterialModalOpen(true);
  };

  const handleMaterialSubmit = (e) => {
    e.preventDefault();
    const finalCategory = materialForm.category === '__custom__'
      ? (materialForm.customCategory || '').trim() || 'General'
      : materialForm.category;

    const payload = {
      name: (materialForm.name || '').trim(),
      category: finalCategory,
      unit: (materialForm.unit || '').trim(),
      costPerUnit: Number(materialForm.costPerUnit) || 0,
      photo: materialForm.photo || ''
    };

    if (editingMaterial) {
      const targetId = editingMaterial.id || editingMaterial._id;
      updateRawMaterial({ ...editingMaterial, ...payload, id: targetId });
    } else {
      addRawMaterial(payload);
    }
    setIsMaterialModalOpen(false);
    setEditingMaterial(null);
    setMaterialForm({ name: '', category: 'Grocery', customCategory: '', unit: 'kg', costPerUnit: 0, photo: '' });
  };

  // === SUPPLIER FUNCTIONS ===
  const selectedCatObj = vendorCategoriesList.find(c => c.name === supplierForm.category);
  const currentSubCategories = selectedCatObj?.subCategories || [];

  const handleCreateCategoryInline = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (e?.stopPropagation) e.stopPropagation();
    const trimmed = (newCategoryName || '').trim();
    if (!trimmed) {
      alert('Please enter a category name');
      return;
    }
    const existing = vendorCategoriesList.find(c => c.name.toLowerCase() === trimmed.toLowerCase());
    if (existing) {
      setSupplierForm(prev => ({
        ...prev,
        category: existing.name,
        subCategory: existing.subCategories?.[0] || ''
      }));
      setIsAddingNewCategory(false);
      setNewCategoryName('');
      return;
    }
    if (addVendorCategory) {
      await addVendorCategory({
        name: trimmed,
        parentCategory: '',
        subCategories: [],
        active: true
      });
    }
    setSupplierForm(prev => ({
      ...prev,
      category: trimmed,
      subCategory: ''
    }));
    setIsAddingNewCategory(false);
    setNewCategoryName('');
  };

  const handleCreateSubCategoryInline = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (e?.stopPropagation) e.stopPropagation();
    const trimmed = (newSubCategoryName || '').trim();
    if (!trimmed) {
      alert('Please enter a subcategory name');
      return;
    }
    if (!supplierForm.category) {
      alert('Please select a category first');
      return;
    }
    const currentCat = vendorCategoriesList.find(c => c.name === supplierForm.category);
    if (currentCat) {
      const existingSubs = Array.isArray(currentCat.subCategories) ? currentCat.subCategories : [];
      if (!existingSubs.some(s => s.toLowerCase() === trimmed.toLowerCase())) {
        const updatedSubs = [...existingSubs, trimmed];
        if (updateVendorCategory) {
          await updateVendorCategory({
            ...currentCat,
            subCategories: updatedSubs
          });
        }
      }
    } else {
      if (addVendorCategory) {
        await addVendorCategory({
          name: supplierForm.category,
          parentCategory: '',
          subCategories: [trimmed],
          active: true
        });
      }
    }
    setSupplierForm(prev => ({
      ...prev,
      subCategory: trimmed
    }));
    setIsAddingNewSubCategory(false);
    setNewSubCategoryName('');
  };

  const filteredSuppliers = suppliers.filter(s => {
    const term = (searchTerm || '').trim().toLowerCase();
    const sCat = s.category || 'Uncategorized';
    const sSub = s.subCategory || '';
    const sStatus = s.status || (s.active !== false ? 'Active' : 'Inactive');
    const sId = String(s.id || s._id);

    // Also match names of materials supplied by this vendor
    const suppliedMaterials = rawMaterials.filter(rm =>
      Array.isArray(rm.suppliers) && rm.suppliers.some(sp => String(sp.supplierId) === sId)
    );
    const suppliedMatNames = suppliedMaterials.map(rm => (rm.name || '').toLowerCase()).join(' ');

    const matchesSearch = !term ||
      (s.name && s.name.toLowerCase().includes(term)) ||
      sCat.toLowerCase().includes(term) ||
      sSub.toLowerCase().includes(term) ||
      (s.phone && s.phone.toLowerCase().includes(term)) ||
      (s.secondaryPhone && s.secondaryPhone.toLowerCase().includes(term)) ||
      (s.contact && s.contact.toLowerCase().includes(term)) ||
      (s.address && s.address.toLowerCase().includes(term)) ||
      suppliedMatNames.includes(term);

    const matchesCat = supplierCatFilter === 'All' || sCat === supplierCatFilter;
    const matchesStatus = supplierStatusFilter === 'All' || sStatus === supplierStatusFilter;

    return matchesSearch && matchesCat && matchesStatus;
  });

  const openSupplierForm = (supplier = null) => {
    setIsAddingNewCategory(false);
    setNewCategoryName('');
    setIsAddingNewSubCategory(false);
    setNewSubCategoryName('');
    if (supplier) {
      setEditingSupplier(supplier);
      setSupplierForm({
        name: supplier.name || '',
        category: supplier.category || 'Grocery',
        subCategory: supplier.subCategory || '',
        phone: supplier.phone || supplier.contact || '',
        secondaryPhone: supplier.secondaryPhone || '',
        address: supplier.address || '',
        status: supplier.status || (supplier.active !== false ? 'Active' : 'Inactive'),
        notes: supplier.notes || ''
      });
    } else {
      setEditingSupplier(null);
      const defaultCat = vendorCategoriesList[0]?.name || 'Grocery';
      const defaultCatObj = vendorCategoriesList.find(c => c.name === defaultCat);
      const defaultSub = defaultCatObj?.subCategories?.[0] || '';
      setSupplierForm({
        name: '',
        category: defaultCat,
        subCategory: defaultSub,
        phone: '',
        secondaryPhone: '',
        address: '',
        status: 'Active',
        notes: ''
      });
    }
    setIsSupplierModalOpen(true);
  };

  const handleSupplierSubmit = (e) => {
    e.preventDefault();
    if (!supplierForm.name.trim()) {
      alert('Supplier name is required');
      return;
    }
    const supPayload = {
      ...supplierForm,
      name: supplierForm.name.trim(),
      phone: (supplierForm.phone || '').trim(),
      secondaryPhone: (supplierForm.secondaryPhone || '').trim(),
      address: (supplierForm.address || '').trim(),
      category: supplierForm.category || 'Uncategorized',
      subCategory: supplierForm.subCategory || '',
      status: supplierForm.status || 'Active',
      active: supplierForm.status !== 'Inactive',
      notes: (supplierForm.notes || '').trim()
    };
    if (editingSupplier) {
      updateSupplier({ ...supPayload, id: editingSupplier.id || editingSupplier._id });
    } else {
      addSupplier(supPayload);
    }
    setIsSupplierModalOpen(false);
    setEditingSupplier(null);
  };

  // === LINKING MODAL ACTIONS ===
  const openLinkModal = (type, target) => {
    setLinkTarget({ type, target });
    if (type === 'supplier') {
      const firstMat = rawMaterials[0];
      setLinkForm({
        materialId: firstMat ? (firstMat.id || firstMat._id) : '',
        supplierId: target.id || target._id,
        price: firstMat ? (firstMat.costPerUnit || '') : '',
        unit: firstMat ? (firstMat.unit || 'kg') : 'kg',
        notes: ''
      });
    } else {
      const firstSup = suppliers[0];
      setLinkForm({
        materialId: target.id || target._id,
        supplierId: firstSup ? (firstSup.id || firstSup._id) : '',
        price: target.costPerUnit || '',
        unit: target.unit || 'kg',
        notes: ''
      });
    }
    setIsLinkModalOpen(true);
  };

  const handleLinkSubmit = async (e) => {
    e.preventDefault();
    const priceNum = parseFloat(linkForm.price);
    if (isNaN(priceNum) || priceNum < 0) {
      alert('Please enter a valid price');
      return;
    }
    const sup = suppliers.find(s => String(s.id || s._id) === String(linkForm.supplierId));
    const targetMat = rawMaterials.find(r => String(r.id || r._id) === String(linkForm.materialId));
    const supplierPricing = {
      supplierId: String(linkForm.supplierId),
      supplierName: sup?.name || 'Supplier',
      price: priceNum,
      unit: linkForm.unit || targetMat?.unit || 'kg',
      notes: (linkForm.notes || '').trim()
    };
    await linkSupplierToMaterial(linkForm.materialId, supplierPricing);
    setIsLinkModalOpen(false);
  };

  const openMultiLinkModal = (supplier) => {
    setMultiLinkSupplier(supplier);
    setMultiMatSearch('');
    setMultiMatCatFilter('All');

    const supId = String(supplier.id || supplier._id);
    const initialMap = {};
    rawMaterials.forEach(rm => {
      const matId = String(rm.id || rm._id);
      const existingLink = rm.suppliers?.find(sp => String(sp.supplierId) === supId);
      initialMap[matId] = {
        selected: !!existingLink,
        price: existingLink?.price !== undefined ? existingLink.price : (rm.costPerUnit || ''),
        unit: existingLink?.unit || rm.unit || 'kg',
        notes: existingLink?.notes || '',
        isExisting: !!existingLink
      };
    });
    setMultiSelectedItems(initialMap);
    setIsMultiLinkModalOpen(true);
  };

  const handleBulkLinkSubmit = async (e) => {
    e.preventDefault();
    if (!multiLinkSupplier) return;
    setIsSavingBulk(true);
    try {
      const supId = String(multiLinkSupplier.id || multiLinkSupplier._id);
      const supName = multiLinkSupplier.name || 'Supplier';

      let countLinked = 0;
      let countUnlinked = 0;

      for (const rm of rawMaterials) {
        const matId = String(rm.id || rm._id);
        const itemState = multiSelectedItems[matId];
        const existingLink = rm.suppliers?.find(sp => String(sp.supplierId) === supId);

        if (itemState?.selected) {
          const priceNum = parseFloat(itemState.price);
          const supplierPricing = {
            supplierId: supId,
            supplierName: supName,
            price: !isNaN(priceNum) && priceNum >= 0 ? priceNum : (rm.costPerUnit || 0),
            unit: itemState.unit || rm.unit || 'kg',
            notes: (itemState.notes || '').trim()
          };
          await linkSupplierToMaterial(matId, supplierPricing);
          countLinked++;
        } else if (existingLink) {
          await unlinkSupplierFromMaterial(matId, supId);
          countUnlinked++;
        }
      }

      setIsMultiLinkModalOpen(false);
      setMultiLinkSupplier(null);
      alert(`Supplier catalog updated for ${supName}! (${countLinked} materials supplied${countUnlinked > 0 ? `, ${countUnlinked} removed` : ''})`);
    } catch (err) {
      console.error('Error saving bulk materials:', err);
      alert('Failed to save some items. Please check network connection.');
    } finally {
      setIsSavingBulk(false);
    }
  };

  const handleUnlink = async (materialId, supplierId) => {
    if (window.confirm('Are you sure you want to remove this vendor pricing link?')) {
      await unlinkSupplierFromMaterial(materialId, supplierId);
    }
  };

  const handleSaveVendorPrice = async (materialId, supplierId, newPrice) => {
    const p = parseFloat(newPrice);
    if (isNaN(p) || p < 0) {
      alert('Please enter a valid price');
      return;
    }
    const rm = rawMaterials.find(r => (r.id || r._id) === materialId);
    const sup = suppliers.find(s => String(s.id || s._id) === String(supplierId));
    const existing = rm?.suppliers?.find(sp => String(sp.supplierId) === String(supplierId));
    await linkSupplierToMaterial(materialId, {
      supplierId: String(supplierId),
      supplierName: existing?.supplierName || sup?.name || 'Supplier',
      price: p,
      unit: existing?.unit || rm?.unit || 'kg',
      notes: existing?.notes || ''
    });
    setEditingVendorPriceKey(null);
    setEditingVendorPriceVal('');
  };

  // === ALLOCATION (Event Materials) FUNCTIONS ===
  const materialList = currentEvent?.manualMaterials || [];
  const allocationCategories = ['All', 'Grocery', 'Dairy', 'Veg/Fruit', 'Fuel'];
  const filteredAllocationMaterials = activeCatFilter === 'All'
    ? materialList
    : materialList.filter(m => m.category === activeCatFilter);

  const categoryCosts = materialList.reduce((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + item.totalCost;
    return acc;
  }, {});
  const totalRawCost = materialList.reduce((sum, item) => sum + item.totalCost, 0);

  const suppliersUsed = Array.from(new Set(materialList.map(m => m.supplier?.name))).map(name => {
    if (!name) return null;
    const sup = materialList.find(m => m.supplier?.name === name)?.supplier;
    if (!sup) return null;
    return { ...sup, id: sup._id || sup.id || sup.name };
  }).filter(Boolean);

  const handleAddMaterial = () => {
    if (!newMaterial.rawMaterialId || !newMaterial.requiredQty || !newMaterial.supplierId) {
      alert('Please fill out all fields: Material, Quantity, and Supplier.');
      return;
    }
    const rm = rawMaterials.find(r => String(r.id || r._id) === String(newMaterial.rawMaterialId));
    const sup = suppliers.find(s => String(s.id || s._id) === String(newMaterial.supplierId));
    if (!rm) {
      alert('Selected raw material could not be found.');
      return;
    }
    if (!sup) {
      alert('Selected supplier could not be found.');
      return;
    }

    const qty = parseFloat(newMaterial.requiredQty);
    if (isNaN(qty) || qty <= 0) {
      alert('Please enter a valid positive quantity.');
      return;
    }

    // Check if supplier has custom pricing for this raw material
    const supPricing = rm.suppliers?.find(sp => String(sp.supplierId) === String(sup.id || sup._id));
    const unitPrice = supPricing && Number(supPricing.price) > 0 ? Number(supPricing.price) : Number(rm.costPerUnit || 0);
    const totalCost = Math.round(qty * unitPrice * 100) / 100;

    const manualMat = {
      rawMaterialId: String(rm.id || rm._id),
      name: rm.name,
      category: rm.category,
      requiredQty: qty,
      unit: supPricing?.unit || rm.unit || 'kg',
      costPerUnit: unitPrice,
      totalCost,
      purchaseDate: currentEvent?.date || new Date().toISOString().split('T')[0],
      paymentStatus: 'Pending',
      paidAmount: 0,
      supplier: {
        _id: String(sup.id || sup._id),
        name: sup.name,
        contact: sup.phone || sup.contact || '',
        phone: sup.phone || sup.contact || '',
        secondaryPhone: sup.secondaryPhone || '',
        category: sup.category,
        subCategory: sup.subCategory || ''
      }
    };
    const currentManuals = currentEvent?.manualMaterials || [];
    const updatedEvent = { ...currentEvent, manualMaterials: [...currentManuals, manualMat] };
    
    // Clear inputs immediately while keeping vendor inspection active for visibility
    setInspectedAllocationSupplierId(String(sup.id || sup._id));
    setNewMaterial({ rawMaterialId: '', requiredQty: '', supplierId: '' });
    
    // Save to state, localStorage, and backend
    updateEvent(updatedEvent);
  };

  const handleRemoveMaterial = (indexToRemove) => {
    const updatedMaterials = materialList.filter((_, idx) => idx !== indexToRemove);
    const updatedEvent = { ...currentEvent, manualMaterials: updatedMaterials };
    updateEvent(updatedEvent);
  };

  const getSupplierItems = (sup) => {
    if (!sup) return [];
    const targetName = (sup.name || (typeof sup === 'string' ? sup : '')).trim().toLowerCase();
    const targetId = String(sup.id || sup._id || '').trim().toLowerCase();

    return materialList.filter(m => {
      if (!m) return false;
      const s = m.supplier;
      if (!s) return false;
      if (typeof s === 'string') {
        const sTrim = s.trim().toLowerCase();
        return sTrim === targetName || (targetId && sTrim === targetId);
      }
      const sName = (s.name || '').trim().toLowerCase();
      const sId = String(s.id || s._id || '').trim().toLowerCase();
      return (targetName && sName === targetName) || (targetId && sId === targetId) || (targetName && sId === targetName) || (targetId && sName === targetId);
    });
  };

  const handleSendPO = (sup) => {
    const supItems = getSupplierItems(sup);
    const itemsForPO = supItems.length > 0 ? supItems : materialList;
    if (!itemsForPO.length) { 
      alert('No materials assigned to this supplier for the selected event.'); 
      return; 
    }
    const supplierForPDF = { 
      name: sup.name || (typeof sup === 'string' ? sup : 'Supplier'), 
      contact: sup.phone || sup.contact || 'N/A', 
      phone: sup.phone || sup.contact || '',
      secondaryPhone: sup.secondaryPhone || '',
      category: sup.category || '', 
      subCategory: sup.subCategory || '',
      _id: sup.id || sup._id || 'sup'
    };
    try {
      const result = generateSupplierPO(supplierForPDF, itemsForPO, currentEvent, companyProfile);
      if (result) {
        setPoPreview({ ...result, supplierName: supplierForPDF.name });
      }
    } catch (err) {
      console.error('Error previewing Supplier PO:', err);
      alert('Could not generate PO preview: ' + (err?.message || 'Unknown error'));
    }
  };

  const handleDirectDownloadPO = (sup) => {
    const supItems = getSupplierItems(sup);
    const itemsForPO = supItems.length > 0 ? supItems : materialList;
    if (!itemsForPO.length) { 
      alert('No materials assigned to this supplier for the selected event.'); 
      return; 
    }
    const supplierForPDF = { 
      name: sup.name || (typeof sup === 'string' ? sup : 'Supplier'), 
      contact: sup.phone || sup.contact || 'N/A', 
      phone: sup.phone || sup.contact || '',
      secondaryPhone: sup.secondaryPhone || '',
      category: sup.category || '', 
      subCategory: sup.subCategory || '',
      _id: sup.id || sup._id || 'sup'
    };
    const supKey = sup.id || sup._id || sup.name;
    setProcessingPoId(supKey);
    try {
      const result = generateSupplierPO(supplierForPDF, itemsForPO, currentEvent, companyProfile);
      if (result && (result.blob || result.blobUrl)) {
        downloadPdfBlob(result.blob || result.blobUrl, result.filename);
      } else {
        alert('Could not generate Supplier PO PDF.');
      }
    } catch (err) {
      console.error('Error downloading Supplier PO:', err);
      alert('Could not download PO PDF: ' + (err?.message || 'Unknown error'));
    } finally {
      setTimeout(() => setProcessingPoId(null), 800);
    }
  };

  const handleDownloadPO = () => { 
    if (!poPreview) return; 
    downloadPdfBlob(poPreview.blob || poPreview.blobUrl, poPreview.filename); 
  };
  const handleSharePO = async () => {
    if (!poPreview) return;
    const file = new File([poPreview.blob], poPreview.filename, { type: 'application/pdf' });
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: `Purchase Order — ${poPreview.supplierName}`, text: `PO for ${currentEvent?.id}` }); return; } catch (e) { console.warn('Share cancelled', e); }
    }
    handleDownloadPO();
    alert('Native share not available on this browser. PDF has been downloaded instead.');
  };
  const closePreview = () => { if (poPreview?.blobUrl) URL.revokeObjectURL(poPreview.blobUrl); setPoPreview(null); };

  const handleShareReport = async (lang) => {
    if (!currentEvent) return;
    const success = await calculatePdfReport(currentEvent, materialList, companyProfile, lang, 'materials');
    if (success) console.log('PDF share completed');
  };

  // KPIs
  const totalMaterialItems = rawMaterials.length;
  const totalSupplierCount = suppliers.length;
  const totalMaterialValue = rawMaterials.reduce((sum, m) => sum + (Number(m.costPerUnit) || 0), 0);

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="gradient-text" style={{ fontSize: '2.2rem', marginBottom: '0.25rem' }}>Vendor Management</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Manage outsourced materials, supplier directory, and event allocations.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          {activeView === 'materials' && isOps && (
            <button className="btn btn-primary" onClick={() => openMaterialForm()}>
              <Plus size={18} /><span>Add Material</span>
            </button>
          )}
          {activeView === 'suppliers' && isOps && (
            <button className="btn btn-primary" onClick={() => openSupplierForm()}>
              <Plus size={18} /><span>Add Supplier</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid-kpis" style={{ marginBottom: '2rem' }}>
        <div className="kpi-card">
          <div className="kpi-details">
            <h3>Raw Materials</h3>
            <div className="kpi-value">{totalMaterialItems} <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>items</span></div>
          </div>
          <div className="kpi-icon icon-blue"><ShoppingBag size={22} /></div>
        </div>
        <div className="kpi-card">
          <div className="kpi-details">
            <h3>Active Suppliers</h3>
            <div className="kpi-value">{totalSupplierCount} <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>vendors</span></div>
          </div>
          <div className="kpi-icon icon-purple"><Store size={22} /></div>
        </div>
        <div className="kpi-card">
          <div className="kpi-details">
            <h3>Active Events</h3>
            <div className="kpi-value">{events.length} <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>bookings</span></div>
          </div>
          <div className="kpi-icon icon-amber"><FileText size={22} /></div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
        <button
          onClick={() => { setActiveView('materials'); setSearchTerm(''); setActiveCatFilter('All'); }}
          className={`btn ${activeView === 'materials' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1.25rem' }}
        >
          <ShoppingBag size={18} /><span>Materials Directory ({rawMaterials.length})</span>
        </button>
        <button
          onClick={() => { setActiveView('suppliers'); setSearchTerm(''); }}
          className={`btn ${activeView === 'suppliers' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1.25rem' }}
        >
          <Store size={18} /><span>Supplier Directory ({suppliers.length})</span>
        </button>
        <button
          onClick={() => { setActiveView('allocation'); setActiveCatFilter('All'); }}
          className={`btn ${activeView === 'allocation' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1.25rem' }}
        >
          <FileText size={18} /><span>Event Allocation</span>
        </button>
      </div>

      {/* Search bar for materials & suppliers view */}
      {(activeView === 'materials' || activeView === 'suppliers') && (
        <div className="glass-card" style={{ padding: '1rem', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(255, 255, 255, 0.5)', padding: '0.5rem 0.85rem', borderRadius: '8px', flexGrow: 1, maxWidth: '400px' }}>
            <Search size={18} style={{ color: 'var(--text-secondary)' }} />
            <input
              type="text"
              placeholder={`Search ${activeView}...`}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', color: 'var(--text-primary)', fontSize: '0.9rem' }}
            />
          </div>
          {activeView === 'materials' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Category:</span>
              <select
                value={activeCatFilter}
                onChange={(e) => setActiveCatFilter(e.target.value)}
                style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: '0.85rem', outline: 'none' }}
              >
                {materialCategories.map(cat => (
                  <option key={cat} value={cat}>{cat === 'All' ? 'All Categories' : cat}</option>
                ))}
              </select>
            </div>
          )}

          {activeView === 'suppliers' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Category:</span>
                <select
                  value={supplierCatFilter}
                  onChange={(e) => setSupplierCatFilter(e.target.value)}
                  style={{ padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: '0.85rem', outline: 'none' }}
                >
                  <option value="All">All Categories</option>
                  {vendorCategoriesList.map(cat => (
                    <option key={cat.id || cat.name} value={cat.name}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Status:</span>
                <select
                  value={supplierStatusFilter}
                  onChange={(e) => setSupplierStatusFilter(e.target.value)}
                  style={{ padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: '0.85rem', outline: 'none' }}
                >
                  <option value="All">All Statuses</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              {isOps && (
                <button
                  type="button"
                  className="btn btn-primary btn-small"
                  onClick={() => openSupplierForm()}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.45rem 0.85rem', fontWeight: 600, fontSize: '0.82rem' }}
                >
                  <Plus size={15} /> Add Supplier
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===== VIEW 1: MATERIALS DIRECTORY ===== */}
      {activeView === 'materials' && (
        <div className="glass-card">
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th style={{ width: '30px' }}></th>
                  <th>Material Name</th>
                  <th>Category</th>
                  <th>Unit</th>
                  <th>Master Base Cost</th>
                  <th>Linked Suppliers & Pricing</th>
                  {isOps && <th style={{ textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredMaterials.map(m => {
                  const matId = m.id || m._id;
                  const isExpanded = expandedMaterialId === matId;
                  const suppliersList = Array.isArray(m.suppliers) ? m.suppliers : [];

                  return (
                    <React.Fragment key={matId}>
                      <tr>
                        <td style={{ width: '30px', textAlign: 'center', cursor: 'pointer' }} onClick={() => setExpandedMaterialId(isExpanded ? null : matId)}>
                          {suppliersList.length > 0 ? (
                            isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>•</span>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            {m.photo ? (
                              <img
                                src={m.photo}
                                alt={m.name}
                                style={{ width: '38px', height: '38px', borderRadius: '6px', objectFit: 'cover', border: '1px solid var(--border-color)', flexShrink: 0 }}
                              />
                            ) : (
                              <div style={{ width: '38px', height: '38px', borderRadius: '6px', background: 'rgba(255, 255, 255, 0.05)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', flexShrink: 0 }}>
                                <Package size={18} opacity={0.6} />
                              </div>
                            )}
                            <div>
                              <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{m.name}</div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>ID: {matId}</div>
                            </div>
                          </div>
                        </td>
                        <td><span className="badge badge-info">{m.category}</span></td>
                        <td style={{ color: 'var(--text-secondary)' }}>{m.unit}</td>
                        <td>
                          {editingPriceId === matId ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={editingPriceValue}
                                onChange={(e) => setEditingPriceValue(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') handlePriceSave(m); if (e.key === 'Escape') handlePriceCancel(); }}
                                autoFocus
                                style={{ width: '80px', padding: '0.25rem 0.4rem', borderRadius: '4px', border: '1px solid var(--color-primary)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: '0.85rem' }}
                              />
                              <button onClick={() => handlePriceSave(m)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--color-success)', display: 'flex' }}>
                                <Check size={16} />
                              </button>
                              <button onClick={handlePriceCancel} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--color-danger)', display: 'flex' }}>
                                <X size={14} />
                              </button>
                            </div>
                          ) : (
                            <div
                              style={{ fontWeight: 600, cursor: isOps ? 'pointer' : 'default', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                              onClick={() => isOps && handlePriceEdit(matId, m.costPerUnit)}
                              title={isOps ? 'Click to edit base price' : ''}
                            >
                              {formatCurrency(m.costPerUnit)} / {m.unit}
                              {isOps && <Edit2 size={12} style={{ opacity: 0.4 }} />}
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
                            {suppliersList.map(sp => (
                              <span
                                key={sp.supplierId}
                                className="badge"
                                style={{
                                  background: 'rgba(156, 21, 25, 0.08)',
                                  border: '1px solid rgba(156, 21, 25, 0.25)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.75rem',
                                  padding: '0.2rem 0.5rem',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.3rem'
                                }}
                              >
                                <strong>{sp.supplierName}:</strong> {formatCurrency(sp.price)}/{sp.unit || m.unit}
                              </span>
                            ))}
                            {suppliersList.length === 0 && (
                              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                                Master catalog price only
                              </span>
                            )}
                            {isOps && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-small"
                                onClick={() => openLinkModal('material', m)}
                                style={{ padding: '0.15rem 0.4rem', fontSize: '0.72rem', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                                title="Link a supplier with vendor-specific price"
                              >
                                <Plus size={12} /> Link Vendor
                              </button>
                            )}
                          </div>
                        </td>
                        {isOps && (
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.4rem' }}>
                              <button className="btn btn-secondary btn-small" onClick={() => openMaterialForm(m)} title="Edit Material">
                                <Edit2 size={14} />
                              </button>
                              <button className="btn btn-secondary btn-small" onClick={() => deleteRawMaterial(matId)} style={{ color: 'var(--color-danger)' }} title="Delete Material">
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>

                      {/* Expandable details of all suppliers providing this material */}
                      {isExpanded && suppliersList.length > 0 && (
                        <tr style={{ background: 'rgba(255, 255, 255, 0.45)' }}>
                          <td colSpan={isOps ? 7 : 6} style={{ padding: '0.75rem 1.25rem' }}>
                            <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0.75rem', background: 'var(--bg-card)' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--color-primary)' }}>
                                  Suppliers Providing {m.name} ({suppliersList.length} vendors)
                                </span>
                                {isOps && (
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-small"
                                    onClick={() => openLinkModal('material', m)}
                                    style={{ fontSize: '0.72rem', padding: '0.25rem 0.5rem' }}
                                  >
                                    <Plus size={12} /> Link Another Vendor
                                  </button>
                                )}
                              </div>
                              <table className="custom-table" style={{ fontSize: '0.82rem' }}>
                                <thead>
                                  <tr>
                                    <th>Supplier Name</th>
                                    <th>Vendor Price</th>
                                    <th>Base Catalog Price</th>
                                    <th>Price Variance</th>
                                    <th>Notes / Terms</th>
                                    {isOps && <th style={{ textAlign: 'right', width: '90px' }}>Actions</th>}
                                  </tr>
                                </thead>
                                <tbody>
                                  {suppliersList.map(sp => {
                                    const editKey = `${matId}_${sp.supplierId}`;
                                    const isEditingPrice = editingVendorPriceKey === editKey;
                                    const diff = Number(sp.price) - Number(m.costPerUnit);

                                    return (
                                      <tr key={sp.supplierId}>
                                        <td style={{ fontWeight: 600 }}>{sp.supplierName}</td>
                                        <td>
                                          {isEditingPrice ? (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                              <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={editingVendorPriceVal}
                                                onChange={(e) => setEditingVendorPriceVal(e.target.value)}
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter') handleSaveVendorPrice(matId, sp.supplierId, editingVendorPriceVal);
                                                  if (e.key === 'Escape') setEditingVendorPriceKey(null);
                                                }}
                                                autoFocus
                                                style={{ width: '75px', padding: '0.2rem 0.35rem', fontSize: '0.8rem' }}
                                              />
                                              <button onClick={() => handleSaveVendorPrice(matId, sp.supplierId, editingVendorPriceVal)} style={{ background: 'none', border: 'none', color: 'var(--color-success)', cursor: 'pointer' }}>
                                                <Check size={14} />
                                              </button>
                                              <button onClick={() => setEditingVendorPriceKey(null)} style={{ background: 'none', border: 'none', color: 'var(--color-danger)', cursor: 'pointer' }}>
                                                <X size={14} />
                                              </button>
                                            </div>
                                          ) : (
                                            <div
                                              style={{ cursor: isOps ? 'pointer' : 'default', fontWeight: 700 }}
                                              onClick={() => {
                                                if (isOps) {
                                                  setEditingVendorPriceKey(editKey);
                                                  setEditingVendorPriceVal(String(sp.price));
                                                }
                                              }}
                                              title={isOps ? 'Click to edit vendor price' : ''}
                                            >
                                              {formatCurrency(sp.price)} / {sp.unit || m.unit}
                                            </div>
                                          )}
                                        </td>
                                        <td style={{ color: 'var(--text-secondary)' }}>{formatCurrency(m.costPerUnit)} / {m.unit}</td>
                                        <td>
                                          {diff === 0 ? (
                                            <span style={{ color: 'var(--text-muted)' }}>Same as Master</span>
                                          ) : diff > 0 ? (
                                            <span style={{ color: 'var(--color-danger)', fontWeight: 600 }}>+{formatCurrency(diff)}</span>
                                          ) : (
                                            <span style={{ color: 'var(--color-success)', fontWeight: 600 }}>-{formatCurrency(Math.abs(diff))}</span>
                                          )}
                                        </td>
                                        <td style={{ color: 'var(--text-secondary)' }}>{sp.notes || '—'}</td>
                                        {isOps && (
                                          <td style={{ textAlign: 'right' }}>
                                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.3rem' }}>
                                              <button
                                                className="btn btn-secondary btn-small"
                                                onClick={() => { setEditingVendorPriceKey(editKey); setEditingVendorPriceVal(String(sp.price)); }}
                                                title="Edit Price"
                                                style={{ padding: '0.2rem' }}
                                              >
                                                <Edit2 size={12} />
                                              </button>
                                              <button
                                                className="btn btn-secondary btn-small"
                                                onClick={() => handleUnlink(matId, sp.supplierId)}
                                                title="Unlink Supplier"
                                                style={{ padding: '0.2rem', color: 'var(--color-danger)' }}
                                              >
                                                <Trash2 size={12} />
                                              </button>
                                            </div>
                                          </td>
                                        )}
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
                {filteredMaterials.length === 0 && (
                  <tr>
                    <td colSpan={isOps ? "7" : "6"} style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-secondary)' }}>
                      <p style={{ margin: '0 0 0.5rem 0' }}>
                        {searchTerm ? `No materials found matching "${searchTerm.trim()}".` : 'No materials found matching filters.'}
                      </p>
                      {searchTerm && (
                        <button className="btn btn-secondary btn-small" onClick={() => setSearchTerm('')}>
                          Clear Search
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===== VIEW 2: SUPPLIER DIRECTORY ===== */}
      {activeView === 'suppliers' && (
        <div className="glass-card">
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th style={{ width: '30px' }}></th>
                  <th>Supplier Name</th>
                  <th>Category</th>
                  <th>Subcategory</th>
                  <th>Phone / Contact</th>
                  <th>Address</th>
                  <th>Supplied Materials</th>
                  <th>Status</th>
                  {isOps && <th style={{ textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredSuppliers.map(s => {
                  const supId = s.id || s._id;
                  const sCategory = s.category || 'Uncategorized';
                  const sSubCategory = s.subCategory || '—';
                  const isActive = s.status ? s.status === 'Active' : s.active !== false;
                  const isExpanded = expandedSupplierId === supId;
                  const suppliedMaterials = getMaterialsForSupplier(supId);

                  // Group materials by category
                  const groupedMaterials = suppliedMaterials.reduce((acc, rm) => {
                    const cat = rm.category || 'General';
                    if (!acc[cat]) acc[cat] = [];
                    acc[cat].push(rm);
                    return acc;
                  }, {});

                  return (
                    <React.Fragment key={supId}>
                      <tr>
                        <td style={{ width: '30px', textAlign: 'center', cursor: 'pointer' }} onClick={() => setExpandedSupplierId(isExpanded ? null : supId)}>
                          {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                        </td>
                        <td>
                          <div
                            style={{ fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer' }}
                            onClick={() => setExpandedSupplierId(isExpanded ? null : supId)}
                          >
                            {s.name}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>ID: {supId}</div>
                        </td>
                        <td>
                          <span className="badge badge-info" style={{ fontWeight: 600 }}>{sCategory}</span>
                        </td>
                        <td>
                          <span style={{ fontSize: '0.82rem', fontWeight: 500, color: sSubCategory === '—' ? 'var(--text-muted)' : 'var(--text-primary)' }}>
                            {sSubCategory}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-primary)', fontWeight: 500, fontSize: '0.84rem' }}>
                              <Phone size={13} style={{ color: 'var(--color-primary)', flexShrink: 0 }} />
                              <span>{s.phone || s.contact || 'N/A'}</span>
                            </div>
                            {s.secondaryPhone ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
                                <span className="badge badge-secondary" style={{ fontSize: '0.62rem', padding: '0.1rem 0.3rem', lineHeight: 1 }}>Alt</span>
                                <span>{s.secondaryPhone}</span>
                              </div>
                            ) : null}
                          </div>
                        </td>
                        <td style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{s.address || '—'}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            onClick={() => setExpandedSupplierId(isExpanded ? null : supId)}
                            style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                          >
                            <Package size={13} />
                            <span>{suppliedMaterials.length} materials</span>
                          </button>
                        </td>
                        <td>
                          <span className={`badge ${isActive ? 'badge-success' : 'badge-danger'}`} style={{ fontSize: '0.72rem' }}>
                            {isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        {isOps && (
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.35rem', flexWrap: 'nowrap' }}>
                              <button
                                className="btn btn-secondary btn-small"
                                onClick={() => openSupplierDetails(s)}
                                title="View Supplier Details, Supplied Materials & Purchase History"
                                style={{ padding: '0.3rem 0.5rem', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                              >
                                <Eye size={13} /> Details
                              </button>
                              <button
                                className="btn btn-primary btn-small"
                                onClick={() => openMultiLinkModal(s)}
                                title="Supply Multiple Materials under this Vendor (Bulk Assign)"
                                style={{ padding: '0.3rem 0.55rem', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem', fontWeight: 700 }}
                              >
                                <Layers size={13} /> Supply Items
                              </button>
                              <button
                                className="btn btn-secondary btn-small"
                                onClick={() => openLinkModal('supplier', s)}
                                title="Add Single Material & Pricing"
                                style={{ padding: '0.3rem 0.4rem', fontSize: '0.75rem' }}
                              >
                                <Plus size={13} />
                              </button>
                              <button className="btn btn-secondary btn-small" onClick={() => openSupplierForm(s)} title="Edit Supplier">
                                <Edit2 size={14} />
                              </button>
                              <button className="btn btn-secondary btn-small" onClick={() => deleteSupplier(supId)} style={{ color: 'var(--color-danger)' }} title="Delete Supplier">
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>

                      {/* Expandable Vendor Materials Drawer grouped by Category */}
                      {isExpanded && (
                        <tr style={{ background: 'rgba(255, 255, 255, 0.45)' }}>
                          <td colSpan={isOps ? 9 : 8} style={{ padding: '1rem 1.25rem' }}>
                            <div style={{ border: '1px solid var(--border-color)', borderRadius: '10px', padding: '1rem', background: 'var(--bg-card)' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                                <div>
                                  <h3 style={{ fontSize: '1rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--color-primary)' }}>
                                    <Layers size={16} />
                                    <span>Materials & Pricing Provided by {s.name} ({suppliedMaterials.length} items)</span>
                                  </h3>
                                  <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0.15rem 0 0 0' }}>
                                    Configured unit prices and terms stored in database for {s.name}.
                                  </p>
                                </div>
                                {isOps && (
                                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                                    <button
                                      type="button"
                                      className="btn btn-primary btn-small"
                                      onClick={() => openMultiLinkModal(s)}
                                      style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', padding: '0.35rem 0.75rem', fontWeight: 700 }}
                                      title="Select multiple materials to assign to this vendor at once"
                                    >
                                      <Layers size={14} /> Supply Multiple Items
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-small"
                                      onClick={() => openLinkModal('supplier', s)}
                                      style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', padding: '0.35rem 0.65rem' }}
                                    >
                                      <Plus size={14} /> Single Item
                                    </button>
                                  </div>
                                )}
                              </div>

                              {/* Supplier Overview Meta Strip */}
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', padding: '0.55rem 0.85rem', background: 'rgba(0,0,0,0.02)', borderRadius: '6px', marginBottom: '0.85rem', fontSize: '0.82rem', alignItems: 'center' }}>
                                <div><strong style={{ color: 'var(--text-secondary)' }}>Category:</strong> <span className="badge badge-info" style={{ marginLeft: '0.35rem' }}>{sCategory}</span></div>
                                <div><strong style={{ color: 'var(--text-secondary)' }}>Subcategory:</strong> <span style={{ marginLeft: '0.35rem', color: 'var(--text-primary)', fontWeight: 500 }}>{sSubCategory}</span></div>
                                <div><strong style={{ color: 'var(--text-secondary)' }}>Primary Phone:</strong> <span style={{ marginLeft: '0.35rem', color: 'var(--text-primary)' }}>{s.phone || s.contact || '—'}</span></div>
                                {s.secondaryPhone ? (
                                  <div><strong style={{ color: 'var(--text-secondary)' }}>Secondary Phone:</strong> <span style={{ marginLeft: '0.35rem', color: 'var(--text-primary)' }}>{s.secondaryPhone}</span></div>
                                ) : null}
                                {s.address ? (
                                  <div><strong style={{ color: 'var(--text-secondary)' }}>Address:</strong> <span style={{ marginLeft: '0.35rem', color: 'var(--text-secondary)' }}>{s.address}</span></div>
                                ) : null}
                              </div>

                              {suppliedMaterials.length === 0 ? (
                                <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)', background: 'rgba(0,0,0,0.02)', borderRadius: '8px' }}>
                                  <Package size={32} style={{ opacity: 0.3, marginBottom: '0.5rem' }} />
                                  <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem' }}>No materials are linked to this vendor yet.</p>
                                  {isOps && (
                                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                                      <button className="btn btn-primary btn-small" onClick={() => openMultiLinkModal(s)} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700 }}>
                                        <Layers size={13} /> Supply Multiple Items
                                      </button>
                                      <button className="btn btn-secondary btn-small" onClick={() => openLinkModal('supplier', s)} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                        <Plus size={13} /> Link Single Material
                                      </button>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                  {Object.keys(groupedMaterials).sort().map(categoryName => {
                                    const items = groupedMaterials[categoryName];
                                    return (
                                      <div key={categoryName} style={{ border: '1px solid var(--border-color)', borderRadius: '8px', overflow: 'hidden' }}>
                                        <div style={{ background: 'rgba(156, 21, 25, 0.05)', padding: '0.45rem 0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)' }}>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                            <Tag size={14} style={{ color: 'var(--color-primary)' }} />
                                            <span style={{ fontWeight: 700, fontSize: '0.85rem' }}>{categoryName}</span>
                                          </div>
                                          <span className="badge badge-info" style={{ fontSize: '0.7rem' }}>{items.length} items</span>
                                        </div>

                                        <table className="custom-table" style={{ fontSize: '0.82rem', margin: 0 }}>
                                          <thead>
                                            <tr>
                                              <th>Material Name</th>
                                              <th>Unit</th>
                                              <th>Vendor Price</th>
                                              <th>Base Catalog Cost</th>
                                              <th>Variance</th>
                                              <th>Notes / Grade</th>
                                              {isOps && <th style={{ textAlign: 'right', width: '90px' }}>Actions</th>}
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {items.map(rm => {
                                              const matId = rm.id || rm._id;
                                              const editKey = `${matId}_${supId}`;
                                              const isEditingPrice = editingVendorPriceKey === editKey;
                                              const diff = Number(rm.supplierPrice) - Number(rm.costPerUnit);

                                              return (
                                                <tr key={matId}>
                                                  <td style={{ fontWeight: 600 }}>{rm.name}</td>
                                                  <td style={{ color: 'var(--text-secondary)' }}>{rm.supplierUnit || rm.unit}</td>
                                                  <td>
                                                    {isEditingPrice ? (
                                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                                        <input
                                                          type="number"
                                                          min="0"
                                                          step="0.01"
                                                          value={editingVendorPriceVal}
                                                          onChange={(e) => setEditingVendorPriceVal(e.target.value)}
                                                          onKeyDown={(e) => {
                                                            if (e.key === 'Enter') handleSaveVendorPrice(matId, supId, editingVendorPriceVal);
                                                            if (e.key === 'Escape') setEditingVendorPriceKey(null);
                                                          }}
                                                          autoFocus
                                                          style={{ width: '75px', padding: '0.2rem 0.35rem', fontSize: '0.8rem' }}
                                                        />
                                                        <button onClick={() => handleSaveVendorPrice(matId, supId, editingVendorPriceVal)} style={{ background: 'none', border: 'none', color: 'var(--color-success)', cursor: 'pointer' }}>
                                                          <Check size={14} />
                                                        </button>
                                                        <button onClick={() => setEditingVendorPriceKey(null)} style={{ background: 'none', border: 'none', color: 'var(--color-danger)', cursor: 'pointer' }}>
                                                          <X size={14} />
                                                        </button>
                                                      </div>
                                                    ) : (
                                                      <div
                                                        style={{ cursor: isOps ? 'pointer' : 'default', fontWeight: 700, color: 'var(--color-primary)' }}
                                                        onClick={() => {
                                                          if (isOps) {
                                                            setEditingVendorPriceKey(editKey);
                                                            setEditingVendorPriceVal(String(rm.supplierPrice));
                                                          }
                                                        }}
                                                        title={isOps ? 'Click to edit vendor price' : ''}
                                                      >
                                                        {formatCurrency(rm.supplierPrice)} / {rm.supplierUnit || rm.unit}
                                                        {isOps && <Edit2 size={11} style={{ opacity: 0.35, marginLeft: '0.25rem' }} />}
                                                      </div>
                                                    )}
                                                  </td>
                                                  <td style={{ color: 'var(--text-secondary)' }}>{formatCurrency(rm.costPerUnit)} / {rm.unit}</td>
                                                  <td>
                                                    {diff === 0 ? (
                                                      <span style={{ color: 'var(--text-muted)' }}>Match</span>
                                                    ) : diff > 0 ? (
                                                      <span style={{ color: 'var(--color-danger)', fontWeight: 600 }}>+{formatCurrency(diff)}</span>
                                                    ) : (
                                                      <span style={{ color: 'var(--color-success)', fontWeight: 600 }}>-{formatCurrency(Math.abs(diff))}</span>
                                                    )}
                                                  </td>
                                                  <td style={{ color: 'var(--text-secondary)' }}>{rm.supplierNotes || '—'}</td>
                                                  {isOps && (
                                                    <td style={{ textAlign: 'right' }}>
                                                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.3rem' }}>
                                                        <button
                                                          className="btn btn-secondary btn-small"
                                                          onClick={() => { setEditingVendorPriceKey(editKey); setEditingVendorPriceVal(String(rm.supplierPrice)); }}
                                                          title="Edit Price"
                                                          style={{ padding: '0.2rem' }}
                                                        >
                                                          <Edit2 size={12} />
                                                        </button>
                                                        <button
                                                          className="btn btn-secondary btn-small"
                                                          onClick={() => handleUnlink(matId, supId)}
                                                          title="Remove Material from Vendor"
                                                          style={{ padding: '0.2rem', color: 'var(--color-danger)' }}
                                                        >
                                                          <Trash2 size={12} />
                                                        </button>
                                                      </div>
                                                    </td>
                                                  )}
                                                </tr>
                                              );
                                            })}
                                          </tbody>
                                        </table>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
                {filteredSuppliers.length === 0 && (
                  <tr>
                    <td colSpan={isOps ? "9" : "8"} style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-secondary)' }}>
                      <p style={{ margin: '0 0 0.5rem 0' }}>
                        {searchTerm ? `No suppliers found matching "${searchTerm.trim()}".` : 'No suppliers found matching the selected filters.'}
                      </p>
                      {searchTerm && (
                        <button className="btn btn-secondary btn-small" onClick={() => setSearchTerm('')}>
                          Clear Search
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===== VIEW 3: EVENT ALLOCATION ===== */}
      {activeView === 'allocation' && (
        <>
          <div style={{ marginBottom: '1.5rem' }}>
            {currentEvent && (
              <div className="form-group" style={{ marginBottom: 0, maxWidth: '400px' }}>
                <select className="form-select" value={selectedEventId} onChange={e => setSelectedEventId(e.target.value)}>
                  {events.map(e => (
                    <option key={e.id} value={e.id}>{e.id} - {e.customer.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {currentEvent ? (
            <div className="responsive-grid two-cols-left-heavier">
              {/* Left Column: Allocated Requirements */}
              <div className="glass-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div>
                    <h2 style={{ fontSize: '1.25rem' }}>Allocated Requirements Log</h2>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Event ID: {currentEvent.id} | Total Items: {materialList.length}</p>
                  </div>
                  <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                    <button className="btn btn-secondary btn-small" style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }} onClick={() => handleShareReport('EN')}>
                      <Share2 size={13} /> Export PDF Report
                    </button>
                  </div>
                </div>

                {/* Category tabs */}
                <div className="tabs-header" style={{ marginBottom: '1rem', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                  {allocationCategories.map(cat => (
                    <button
                      key={cat}
                      className={`tab-btn ${activeCatFilter === cat ? 'active' : ''}`}
                      style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}
                      onClick={() => setActiveCatFilter(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="table-container">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Ingredient Name</th>
                        <th>Storage Category</th>
                        <th>Required Qty</th>
                        <th>Unit Cost</th>
                        <th>Est. Total Cost</th>
                        <th>Assigned Supplier</th>
                        {isOps && <th style={{ width: '40px' }}></th>}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAllocationMaterials.map((mat, idx) => (
                        <tr key={idx}>
                          <td style={{ fontWeight: 600 }}>{mat.name}</td>
                          <td>
                            <span className={`badge ${
                              mat.category === 'Grocery' ? 'badge-info' :
                              mat.category === 'Dairy' ? 'badge-success' :
                              mat.category === 'Veg/Fruit' ? 'badge-warning' : 'badge-purple'
                            }`} style={{ fontSize: '0.7rem' }}>{mat.category}</span>
                          </td>
                          <td style={{ fontWeight: 500, color: 'var(--color-primary)' }}>{mat.requiredQty} {mat.unit}</td>
                          <td style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{companyProfile?.currency || '₹'} {mat.costPerUnit}</td>
                          <td style={{ fontWeight: 600 }}>{companyProfile?.currency || '₹'} {Number(mat.totalCost || 0).toLocaleString('en-IN')}</td>
                          <td style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                            {mat.supplier?.name ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const sId = String(mat.supplier?._id || mat.supplier?.id || '');
                                  if (sId) setInspectedAllocationSupplierId(sId);
                                  openSupplierDetails(mat.supplier);
                                }}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  padding: 0,
                                  color: 'var(--color-primary)',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  textDecoration: 'underline',
                                  textUnderlineOffset: '2px'
                                }}
                                title="View items supplied & purchase history for this supplier"
                              >
                                <span>{mat.supplier.name}</span>
                                <Eye size={12} />
                              </button>
                            ) : '—'}
                          </td>
                          {isOps && (
                            <td>
                              <button
                                className="btn btn-secondary btn-small"
                                style={{ padding: '0.2rem', color: 'var(--color-danger)', background: 'transparent', border: 'none' }}
                                onClick={() => handleRemoveMaterial(materialList.indexOf(mat))}
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                      {filteredAllocationMaterials.length === 0 && (
                        <tr>
                          <td colSpan={isOps ? "7" : "6"} style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-muted)' }}>
                            No materials allocated yet for this event.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Overflow-safe Searchable Assignment Bar */}
                {isOps && (
                  <div style={{
                    marginTop: '1rem',
                    padding: '0.95rem 1rem',
                    borderRadius: '10px',
                    background: 'rgba(253, 248, 237, 0.7)',
                    border: '1px solid rgba(210, 180, 130, 0.5)'
                  }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--color-primary)', marginBottom: '0.65rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <Plus size={14} />
                      <span>Assign Material & Search Registered Supplier</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.65rem', alignItems: 'end' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                          Material
                        </label>
                        <SearchableSelect
                          options={searchableMaterialOptions}
                          value={newMaterial.rawMaterialId}
                          onChange={(val) => setNewMaterial(prev => ({ ...prev, rawMaterialId: val }))}
                          placeholder="-- Search Material --"
                          searchPlaceholder="Type material name or category..."
                          emptyMessage="No registered raw materials match."
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                          Required Quantity {newMaterial.rawMaterialId ? `(${rawMaterials.find(r => String(r.id || r._id) === String(newMaterial.rawMaterialId))?.unit || 'kg'})` : ''}
                        </label>
                        <input
                          type="number"
                          className="form-input"
                          placeholder="Enter Qty"
                          min="0.01"
                          step="any"
                          style={{ padding: '0.45rem 0.65rem', fontSize: '0.85rem', width: '100%' }}
                          value={newMaterial.requiredQty}
                          onChange={e => setNewMaterial({ ...newMaterial, requiredQty: e.target.value })}
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                          Assign Registered Supplier
                        </label>
                        <SearchableSelect
                          options={searchableSupplierOptions}
                          value={newMaterial.supplierId}
                          onChange={(val) => {
                            setNewMaterial(prev => ({ ...prev, supplierId: val }));
                            if (val) setInspectedAllocationSupplierId(val);
                          }}
                          placeholder="-- Search Supplier by Name --"
                          searchPlaceholder="Search vendor name, category, phone..."
                          emptyMessage="No matching registered suppliers found."
                        />
                      </div>

                      <div>
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ width: '100%', padding: '0.48rem 0.85rem', fontSize: '0.84rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}
                          onClick={handleAddMaterial}
                        >
                          <Plus size={15} /> Allocate Item
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Inline Selected Vendor Supply Visibility Card */}
                {(() => {
                  const activeSupId = newMaterial.supplierId || inspectedAllocationSupplierId;
                  if (!activeSupId) return null;
                  const supObj = suppliers.find(s => String(s.id || s._id) === String(activeSupId));
                  if (!supObj) return null;
                  const analytics = computeSupplierSupplyAnalytics(supObj);
                  if (!analytics) return null;
                  return (
                    <div style={{
                      marginTop: '1rem',
                      padding: '0.9rem 1rem',
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                      background: '#f8fafc'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.65rem' }}>
                        <div>
                          <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--color-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <Store size={15} />
                            <span>Supplier Overview: {supObj.name}</span>
                            <span className="badge badge-info" style={{ fontSize: '0.68rem' }}>{supObj.category || 'General'}</span>
                          </div>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                            Contact: {supObj.phone || supObj.contact || 'N/A'} | Events Supplied: <strong>{analytics.totals.eventsCount}</strong> | Total Qty: <strong>{analytics.totals.totalQtySupplied}</strong> | Total Value: <strong>{formatCurrency(analytics.totals.totalPurchaseValue)}</strong>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            onClick={() => openSupplierDetails(supObj)}
                            style={{ fontSize: '0.74rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                          >
                            <Eye size={13} /> Full Supply History
                          </button>
                          <button
                            type="button"
                            onClick={() => setInspectedAllocationSupplierId('')}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '0.2rem' }}
                            title="Dismiss panel"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      </div>

                      {analytics.suppliedMaterialsSummary.length > 0 ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                          {analytics.suppliedMaterialsSummary.slice(0, 8).map((item, idx) => (
                            <span
                              key={`${item.name}-${idx}`}
                              style={{
                                fontSize: '0.73rem',
                                background: '#ffffff',
                                border: '1px solid #e2e8f0',
                                borderRadius: '6px',
                                padding: '0.28rem 0.55rem',
                                color: '#0f172a'
                              }}
                            >
                              <strong>{item.name}</strong> ({item.category}) • ₹{item.unitPrice}/{item.unit}
                              {item.totalQtySupplied > 0 && ` • Supplied: ${item.totalQtySupplied} ${item.unit}`}
                            </span>
                          ))}
                          {analytics.suppliedMaterialsSummary.length > 8 && (
                            <span style={{ fontSize: '0.73rem', color: 'var(--color-primary)', alignSelf: 'center', fontWeight: 600 }}>
                              +{analytics.suppliedMaterialsSummary.length - 8} more...
                            </span>
                          )}
                        </div>
                      ) : (
                        <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', margin: 0 }}>
                          No materials linked or previously supplied by {supObj.name} yet.
                        </p>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Right Column: Cost Summary & Supplier PO */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                <div className="glass-card">
                  <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <ShoppingBag size={18} className="accent-text" />
                    <span>Materials Budget Summary</span>
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.9rem' }}>
                    {Object.keys(categoryCosts).map(cat => (
                      <div key={cat} style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.5rem', borderBottom: '1px solid var(--border-color)' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>{cat} Total:</span>
                        <span style={{ fontWeight: 600 }}>{companyProfile?.currency || '₹'} {categoryCosts[cat].toLocaleString('en-IN')}</span>
                      </div>
                    ))}
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', marginTop: '0.25rem' }}>
                      <span style={{ fontWeight: 600 }}>Total Materials Budget:</span>
                      <span style={{ fontWeight: 800, fontSize: '1.2rem', color: 'var(--color-primary)' }}>
                        {companyProfile?.currency || '₹'} {totalRawCost.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="glass-card" style={{ background: 'rgba(156, 21, 25, 0.06)' }}>
                  <h3 style={{ fontSize: '1.05rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Store size={18} style={{ color: 'var(--color-success)' }} />
                    <span>Supplier PO Allocations</span>
                  </h3>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                    Dispatch calculated requirements directly as procurement orders.
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1rem' }}>
                    {suppliersUsed.map(sup => {
                      const supItems = getSupplierItems(sup);
                      const supTotal = supItems.reduce((s, m) => s + (m.totalCost || 0), 0);
                      const supKey = sup.id || sup._id || sup.name;
                      const isBusy = processingPoId === supKey;
                      return (
                        <div key={supKey} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.75rem', border: '1px solid var(--border-color)', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.55)' }}>
                          <div>
                            <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>{sup.name}</div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{sup.contact} | {sup.category}</div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--color-primary)', marginTop: '0.15rem' }}>{supItems.length} items · {companyProfile?.currency || '₹'} {supTotal.toLocaleString('en-IN')}</div>
                          </div>
                          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-small"
                              onClick={() => handleDirectDownloadPO(sup)}
                              disabled={isBusy}
                              title="Download Purchase Order PDF"
                              style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', padding: '0.35rem 0.65rem', fontSize: '0.72rem', fontWeight: 700 }}
                            >
                              <Download size={13} /> {isBusy ? 'Preparing...' : 'Download PO PDF'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-small"
                              onClick={() => handleSendPO(sup)}
                              disabled={isBusy}
                              title="Preview / Share PO"
                              style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', padding: '0.35rem 0.5rem', fontSize: '0.72rem' }}
                            >
                              <Eye size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="glass-card" style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-secondary)' }}>
              <Store size={48} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
              <p>Please configure an active booking to compute material allocations.</p>
            </div>
          )}
        </>
      )}

      {/* Material Form Modal */}
      {isMaterialModalOpen && (
        <div className="modal-overlay">
          <div className="glass-card modal-card" style={{ maxWidth: '550px', width: '90%' }}>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '1.25rem' }}>
              {editingMaterial ? 'Edit Raw Material' : 'Add New Raw Material'}
            </h2>
            <form onSubmit={handleMaterialSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Material Name</label>
                <input type="text" required placeholder="e.g. Basmati Rice" value={materialForm.name} onChange={(e) => setMaterialForm({ ...materialForm, name: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Category</label>
                  <select
                    value={materialForm.category}
                    onChange={(e) => setMaterialForm({ ...materialForm, category: e.target.value })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  >
                    {allMaterialCategories.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                    <option value="__custom__">+ Add Custom Category...</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Unit of Measure</label>
                  <input type="text" required placeholder="kg, ltr, bag" value={materialForm.unit} onChange={(e) => setMaterialForm({ ...materialForm, unit: e.target.value })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }} />
                </div>
              </div>

              {materialForm.category === '__custom__' && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Custom Category Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Organic Produce"
                    value={materialForm.customCategory}
                    onChange={(e) => setMaterialForm({ ...materialForm, customCategory: e.target.value })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  />
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Cost / Unit ({companyProfile?.currency || '₹'})</label>
                <input type="number" min="0" step="0.01" required value={materialForm.costPerUnit} onChange={(e) => setMaterialForm({ ...materialForm, costPerUnit: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }} />
              </div>

              {/* Item Photo (Cloudinary) */}
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Item Photo (Cloud Storage)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', background: 'var(--bg-card)', padding: '0.75rem', borderRadius: '8px', border: '1px dashed var(--border-color)' }}>
                  {materialForm.photo ? (
                    <div style={{ position: 'relative', width: '64px', height: '64px', borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--border-color)', flexShrink: 0 }}>
                      <img src={materialForm.photo} alt="Item Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                  ) : (
                    <div style={{ width: '64px', height: '64px', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', flexShrink: 0 }}>
                      <Camera size={24} opacity={0.6} />
                    </div>
                  )}

                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-small"
                        onClick={() => materialFileInputRef.current?.click()}
                        disabled={isUploadingPhoto}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}
                      >
                        <Upload size={14} /> {isUploadingPhoto ? 'Uploading...' : (materialForm.photo ? 'Change Photo' : 'Upload Photo')}
                      </button>
                      {materialForm.photo && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-small"
                          onClick={() => setMaterialForm(prev => ({ ...prev, photo: '' }))}
                          disabled={isUploadingPhoto}
                          style={{ color: 'var(--color-danger)', fontSize: '0.8rem', padding: '0.35rem 0.65rem' }}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <input
                      ref={materialFileInputRef}
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={handleMaterialPhotoUpload}
                    />
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.35rem' }}>
                      {photoUploadStatus || 'Uploads directly to Cloudinary cloud.'}
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => { setIsMaterialModalOpen(false); setEditingMaterial(null); }}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editingMaterial ? 'Update Material' : 'Save Material'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supplier Form Modal */}
      {isSupplierModalOpen && (
        <div className="modal-overlay">
          <div className="glass-card modal-card" style={{ maxWidth: '560px', width: '90%' }}>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '1.25rem' }}>
              {editingSupplier ? 'Edit Supplier Profile' : 'Add New Supplier'}
            </h2>
            <form onSubmit={handleSupplierSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Supplier Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kaveri Coconut Farms"
                  value={supplierForm.name}
                  onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                    <label style={{ fontSize: '0.85rem', fontWeight: 600, margin: 0 }}>Category (Parent) *</label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingNewCategory(!isAddingNewCategory);
                        setNewCategoryName('');
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--color-primary)',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        padding: 0,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.2rem'
                      }}
                    >
                      <Plus size={13} /> {isAddingNewCategory ? 'Choose Existing' : 'Add Category'}
                    </button>
                  </div>

                  {isAddingNewCategory ? (
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      <input
                        type="text"
                        placeholder="New category name"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleCreateCategoryInline();
                          }
                        }}
                        autoFocus
                        style={{ flex: 1, padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: '0.85rem' }}
                      />
                      <button
                        type="button"
                        className="btn btn-primary btn-small"
                        onClick={handleCreateCategoryInline}
                        style={{ padding: '0.4rem 0.65rem' }}
                      >
                        Add
                      </button>
                    </div>
                  ) : (
                    <select
                      value={supplierForm.category}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__ADD_NEW__') {
                          setIsAddingNewCategory(true);
                          return;
                        }
                        const foundCat = vendorCategoriesList.find(c => c.name === val);
                        const firstSub = foundCat?.subCategories?.[0] || '';
                        setSupplierForm({ ...supplierForm, category: val, subCategory: firstSub });
                      }}
                      style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                    >
                      {vendorCategoriesList.map(cat => (
                        <option key={cat.id || cat._id || cat.name} value={cat.name}>{cat.name}</option>
                      ))}
                      <option value="__ADD_NEW__">+ Add New Category...</option>
                    </select>
                  )}
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                    <label style={{ fontSize: '0.85rem', fontWeight: 600, margin: 0 }}>Subcategory</label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingNewSubCategory(!isAddingNewSubCategory);
                        setNewSubCategoryName('');
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--color-primary)',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        padding: 0,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.2rem'
                      }}
                    >
                      <Plus size={13} /> {isAddingNewSubCategory ? 'Choose Existing' : 'Add Subcategory'}
                    </button>
                  </div>

                  {isAddingNewSubCategory ? (
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      <input
                        type="text"
                        placeholder={`New subcategory for ${supplierForm.category || 'Category'}`}
                        value={newSubCategoryName}
                        onChange={(e) => setNewSubCategoryName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleCreateSubCategoryInline();
                          }
                        }}
                        autoFocus
                        style={{ flex: 1, padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: '0.85rem' }}
                      />
                      <button
                        type="button"
                        className="btn btn-primary btn-small"
                        onClick={handleCreateSubCategoryInline}
                        style={{ padding: '0.4rem 0.65rem' }}
                      >
                        Add
                      </button>
                    </div>
                  ) : currentSubCategories.length > 0 ? (
                    <select
                      value={supplierForm.subCategory}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__ADD_NEW__') {
                          setIsAddingNewSubCategory(true);
                          return;
                        }
                        setSupplierForm({ ...supplierForm, subCategory: val });
                      }}
                      style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                    >
                      <option value="">-- Select Subcategory --</option>
                      {currentSubCategories.map(sub => (
                        <option key={sub} value={sub}>{sub}</option>
                      ))}
                      <option value="__ADD_NEW__">+ Add New Subcategory...</option>
                    </select>
                  ) : (
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      <input
                        type="text"
                        placeholder="e.g. Regular, Tender, etc."
                        value={supplierForm.subCategory}
                        onChange={(e) => setSupplierForm({ ...supplierForm, subCategory: e.target.value })}
                        style={{ flex: 1, padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                      />
                      {supplierForm.subCategory.trim() && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-small"
                          onClick={() => {
                            setNewSubCategoryName(supplierForm.subCategory.trim());
                            handleCreateSubCategoryInline();
                          }}
                          title="Save as permanent subcategory for this category"
                          style={{ padding: '0.4rem 0.65rem', fontSize: '0.78rem' }}
                        >
                          Save
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Phone Numbers: Primary Phone and Secondary Phone */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Primary Phone Number *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="+91 98765 43210"
                    value={supplierForm.phone}
                    onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Secondary Phone / Alternate Contact (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. +91 98250 12345 (Optional)"
                    value={supplierForm.secondaryPhone}
                    onChange={(e) => setSupplierForm({ ...supplierForm, secondaryPhone: e.target.value })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Supplier Status</label>
                <select
                  value={supplierForm.status || 'Active'}
                  onChange={(e) => setSupplierForm({ ...supplierForm, status: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Address</label>
                <input
                  type="text"
                  placeholder="Market Road, City"
                  value={supplierForm.address}
                  onChange={(e) => setSupplierForm({ ...supplierForm, address: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Notes / Specialization</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Regular coconut supplies, delivers before 5:00 AM"
                  value={supplierForm.notes || ''}
                  onChange={(e) => setSupplierForm({ ...supplierForm, notes: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsSupplierModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editingSupplier ? 'Update Supplier' : 'Save Supplier'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PO Preview Modal */}
      {poPreview && (
        <div className="modal-overlay" onClick={closePreview}>
          <div
            className="modal-content"
            style={{ maxWidth: '780px', maxHeight: '92%', display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden' }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.25rem', borderBottom: '1px solid var(--border-color)', flexShrink: 0 }}>
              <div>
                <h2 style={{ fontSize: '1.1rem', margin: 0 }}>Purchase Order Preview</h2>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0.15rem 0 0' }}>{poPreview.supplierName} · {poPreview.filename}</p>
              </div>
              <button onClick={closePreview} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center' }}>
                <X size={20} />
              </button>
            </div>
            <div style={{ flex: 1, minHeight: '520px', display: 'flex', flexDirection: 'column', background: '#fff' }}>
              <iframe src={poPreview.blobUrl} title="PO Preview" style={{ width: '100%', height: '520px', border: 'none' }} />
              <div style={{ padding: '0.4rem 1rem', background: '#f1f5f9', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>PDF preview active</span>
                <a href={poPreview.blobUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-primary)', fontWeight: 600, textDecoration: 'underline' }}>
                  Open PDF in New Window / Tab
                </a>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', padding: '0.9rem 1.25rem', borderTop: '1px solid var(--border-color)', flexShrink: 0, justifyContent: 'flex-end', background: 'var(--bg-secondary)', flexWrap: 'wrap' }}>
              <button className="btn btn-secondary" onClick={() => poPreview && printPdfBlob(poPreview.blobUrl)} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Printer size={16} /> Print Document
              </button>
              <button className="btn btn-secondary" onClick={handleDownloadPO} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Download size={16} /> Download PDF
              </button>
              <button className="btn btn-primary" onClick={handleSharePO} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Share2 size={16} /> Share
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Link Supplier <-> Material Modal */}
      {isLinkModalOpen && (
        <div className="modal-overlay">
          <div className="glass-card modal-card" style={{ maxWidth: '540px', width: '90%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h2 style={{ fontSize: '1.25rem', margin: 0 }}>
                {linkTarget?.type === 'supplier'
                  ? `Add Material to ${linkTarget?.target?.name}`
                  : `Link Supplier to ${linkTarget?.target?.name}`}
              </h2>
              <button
                type="button"
                onClick={() => setIsLinkModalOpen(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
              >
                <X size={20} />
              </button>
            </div>

            {linkTarget?.type === 'supplier' && (
              <div style={{ marginBottom: '0.5rem', padding: '0.65rem 0.85rem', background: 'rgba(156, 21, 25, 0.05)', borderRadius: '8px', border: '1px solid rgba(156, 21, 25, 0.15)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Want to link multiple catalog items to this vendor at once?</span>
                <button
                  type="button"
                  className="btn btn-primary btn-small"
                  onClick={() => {
                    const sup = linkTarget.target;
                    setIsLinkModalOpen(false);
                    openMultiLinkModal(sup);
                  }}
                  style={{ fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 700 }}
                >
                  <Layers size={13} /> Supply Multiple Items
                </button>
              </div>
            )}

            <form onSubmit={handleLinkSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {linkTarget?.type === 'supplier' ? (
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Select Raw Material *
                  </label>
                  <select
                    className="form-select"
                    value={linkForm.materialId}
                    onChange={(e) => {
                      const matId = e.target.value;
                      const mat = rawMaterials.find(r => (r.id || r._id) === matId);
                      setLinkForm({
                        ...linkForm,
                        materialId: matId,
                        price: mat?.costPerUnit !== undefined ? mat.costPerUnit : linkForm.price,
                        unit: mat?.unit || linkForm.unit
                      });
                    }}
                    required
                  >
                    <option value="">-- Choose Material from Catalog --</option>
                    {rawMaterials.map(rm => (
                      <option key={rm.id || rm._id} value={rm.id || rm._id}>
                        {rm.name} ({rm.category}) — Base: {formatCurrency(rm.costPerUnit)}/{rm.unit}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Select Supplier / Vendor *
                  </label>
                  <select
                    className="form-select"
                    value={linkForm.supplierId}
                    onChange={(e) => setLinkForm({ ...linkForm, supplierId: e.target.value })}
                    required
                  >
                    <option value="">-- Choose Supplier from Directory --</option>
                    {suppliers.map(s => (
                      <option key={s.id || s._id} value={s.id || s._id}>
                        {s.name} ({s.category || 'Uncategorized'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Vendor Price ({companyProfile?.currency || '₹'}) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={linkForm.price}
                    onChange={(e) => setLinkForm({ ...linkForm, price: e.target.value })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Unit of Measure *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="kg, ltr, bag, packet"
                    value={linkForm.unit}
                    onChange={(e) => setLinkForm({ ...linkForm, unit: e.target.value })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Terms / Notes / Quality Specification
                </label>
                <input
                  type="text"
                  placeholder="e.g. Bulk discount 50kg+, First-grade export quality"
                  value={linkForm.notes}
                  onChange={(e) => setLinkForm({ ...linkForm, notes: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsLinkModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Vendor Pricing
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Multi-Item Supply (Bulk Link) Modal */}
      {isMultiLinkModalOpen && multiLinkSupplier && (
        <div className="modal-overlay">
          <div className="glass-card modal-card" style={{ maxWidth: '880px', width: '95%', maxHeight: '90vh', display: 'flex', flexDirection: 'column', padding: '1.5rem' }}>
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(156, 21, 25, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary)' }}>
                  <Layers size={22} />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.25rem', margin: 0, fontWeight: 800 }}>Supply Multiple Items (Bulk Assign)</h2>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.15rem 0 0 0' }}>
                    Configure multiple materials & supply rates for vendor: <strong>{multiLinkSupplier.name}</strong> ({multiLinkSupplier.category || 'General'})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMultiLinkModalOpen(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: '0.25rem' }}
              >
                <X size={22} />
              </button>
            </div>

            {/* Filter & Search Bar */}
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', flexShrink: 0 }}>
              <div style={{ flex: 1, minWidth: '220px', position: 'relative' }}>
                <Search size={15} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                <input
                  type="text"
                  className="form-input"
                  placeholder="Search catalog materials..."
                  value={multiMatSearch}
                  onChange={(e) => setMultiMatSearch(e.target.value)}
                  style={{ width: '100%', paddingLeft: '2.2rem', fontSize: '0.85rem' }}
                />
              </div>

              {/* Category Filter Pills */}
              <div style={{ display: 'flex', gap: '0.35rem', overflowX: 'auto', paddingBottom: '0.2rem', maxWidth: '100%' }}>
                {['All', ...Array.from(new Set(rawMaterials.map(m => m.category || 'General')))].map(cat => (
                  <button
                    key={cat}
                    type="button"
                    className={`btn btn-small ${multiMatCatFilter === cat ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ fontSize: '0.75rem', padding: '0.25rem 0.65rem', whiteSpace: 'nowrap' }}
                    onClick={() => setMultiMatCatFilter(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Selection Status & Quick Toggles */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(0,0,0,0.02)', padding: '0.5rem 0.75rem', borderRadius: '8px', marginBottom: '0.75rem', fontSize: '0.82rem', flexShrink: 0 }}>
              <div>
                <span>Selected: <strong style={{ color: 'var(--color-primary)' }}>{Object.values(multiSelectedItems).filter(i => i.selected).length}</strong> of {rawMaterials.length} materials</span>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  style={{ fontSize: '0.72rem', padding: '0.2rem 0.55rem' }}
                  onClick={() => {
                    const filtered = rawMaterials.filter(rm => {
                      const matchSearch = !multiMatSearch || rm.name.toLowerCase().includes(multiMatSearch.toLowerCase()) || (rm.category && rm.category.toLowerCase().includes(multiMatSearch.toLowerCase()));
                      const matchCat = multiMatCatFilter === 'All' || rm.category === multiMatCatFilter;
                      return matchSearch && matchCat;
                    });
                    setMultiSelectedItems(prev => {
                      const next = { ...prev };
                      filtered.forEach(rm => {
                        const matId = String(rm.id || rm._id);
                        next[matId] = {
                          ...(next[matId] || {}),
                          selected: true,
                          price: next[matId]?.price !== undefined && next[matId]?.price !== '' ? next[matId].price : (rm.costPerUnit || ''),
                          unit: next[matId]?.unit || rm.unit || 'kg',
                          notes: next[matId]?.notes || ''
                        };
                      });
                      return next;
                    });
                  }}
                >
                  Select All Filtered
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  style={{ fontSize: '0.72rem', padding: '0.2rem 0.55rem' }}
                  onClick={() => {
                    const filtered = rawMaterials.filter(rm => {
                      const matchSearch = !multiMatSearch || rm.name.toLowerCase().includes(multiMatSearch.toLowerCase()) || (rm.category && rm.category.toLowerCase().includes(multiMatSearch.toLowerCase()));
                      const matchCat = multiMatCatFilter === 'All' || rm.category === multiMatCatFilter;
                      return matchSearch && matchCat;
                    });
                    setMultiSelectedItems(prev => {
                      const next = { ...prev };
                      filtered.forEach(rm => {
                        const matId = String(rm.id || rm._id);
                        if (next[matId]) {
                          next[matId] = { ...next[matId], selected: false };
                        }
                      });
                      return next;
                    });
                  }}
                >
                  Clear Filtered
                </button>
              </div>
            </div>

            {/* Scrollable Materials List */}
            <div style={{ flex: 1, overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '8px', marginBottom: '1rem', minHeight: '260px', maxHeight: '420px' }}>
              <table className="custom-table" style={{ margin: 0 }}>
                <thead>
                  <tr style={{ position: 'sticky', top: 0, zIndex: 2, background: 'var(--bg-card)' }}>
                    <th style={{ width: '45px', textAlign: 'center' }}>Supply?</th>
                    <th>Material Name</th>
                    <th>Category</th>
                    <th style={{ width: '130px' }}>Catalog Base</th>
                    <th style={{ width: '170px' }}>Vendor Price ({companyProfile?.currency || '₹'})</th>
                    <th>Terms / Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {rawMaterials
                    .filter(rm => {
                      const matchSearch = !multiMatSearch || rm.name.toLowerCase().includes(multiMatSearch.toLowerCase()) || (rm.category && rm.category.toLowerCase().includes(multiMatSearch.toLowerCase()));
                      const matchCat = multiMatCatFilter === 'All' || rm.category === multiMatCatFilter;
                      return matchSearch && matchCat;
                    })
                    .map(rm => {
                      const matId = String(rm.id || rm._id);
                      const state = multiSelectedItems[matId] || { selected: false, price: rm.costPerUnit || '', unit: rm.unit || 'kg', notes: '' };
                      const isChecked = !!state.selected;

                      return (
                        <tr key={matId} style={{ background: isChecked ? 'rgba(156, 21, 25, 0.04)' : 'transparent' }}>
                          <td style={{ textAlign: 'center' }}>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                const val = e.target.checked;
                                setMultiSelectedItems(prev => ({
                                  ...prev,
                                  [matId]: {
                                    ...state,
                                    selected: val,
                                    price: state.price !== '' ? state.price : (rm.costPerUnit || '')
                                  }
                                }));
                              }}
                              style={{ width: '17px', height: '17px', cursor: 'pointer' }}
                            />
                          </td>
                          <td>
                            <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{rm.name}</div>
                            {state.isExisting && (
                              <span style={{ fontSize: '0.7rem', color: 'var(--color-success)', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                                <Check size={11} /> Currently supplied
                              </span>
                            )}
                          </td>
                          <td>
                            <span className="badge badge-info" style={{ fontSize: '0.7rem' }}>
                              {rm.category || 'General'}
                            </span>
                          </td>
                          <td style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                            {formatCurrency(rm.costPerUnit)} / {rm.unit || 'kg'}
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder={String(rm.costPerUnit || '0.00')}
                                value={state.price}
                                disabled={!isChecked}
                                onChange={(e) => {
                                  const p = e.target.value;
                                  setMultiSelectedItems(prev => ({
                                    ...prev,
                                    [matId]: {
                                      ...state,
                                      price: p
                                    }
                                  }));
                                }}
                                style={{ width: '90px', padding: '0.3rem 0.45rem', fontSize: '0.82rem', borderRadius: '4px', border: '1px solid var(--border-color)', opacity: isChecked ? 1 : 0.5 }}
                              />
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>/{rm.unit || 'kg'}</span>
                            </div>
                          </td>
                          <td>
                            <input
                              type="text"
                              placeholder="e.g. Bulk 50kg discount, Grade A"
                              value={state.notes || ''}
                              disabled={!isChecked}
                              onChange={(e) => {
                                const n = e.target.value;
                                setMultiSelectedItems(prev => ({
                                  ...prev,
                                  [matId]: {
                                    ...state,
                                    notes: n
                                  }
                                }));
                              }}
                              style={{ width: '100%', padding: '0.3rem 0.45rem', fontSize: '0.8rem', borderRadius: '4px', border: '1px solid var(--border-color)', opacity: isChecked ? 1 : 0.5 }}
                            />
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>

            {/* Modal Footer */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '0.85rem', flexShrink: 0 }}>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                <strong>{Object.values(multiSelectedItems).filter(i => i.selected).length}</strong> materials configured for {multiLinkSupplier.name}
              </div>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsMultiLinkModalOpen(false)}
                  disabled={isSavingBulk}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleBulkLinkSubmit}
                  disabled={isSavingBulk}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}
                >
                  <Save size={15} />
                  {isSavingBulk ? 'Updating Vendor Catalog...' : `Save & Supply ${Object.values(multiSelectedItems).filter(i => i.selected).length} Items`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: SUPPLIER DETAILS & SUPPLY TRACKING (STRICTLY DB-DRIVEN) */}
      {detailSupplier && (() => {
        const analytics = computeSupplierSupplyAnalytics(detailSupplier, {
          eventId: detailEventFilter,
          category: detailCatFilter,
          startDate: detailStartDate,
          endDate: detailEndDate
        }) || {
          supplier: detailSupplier,
          categoriesSupplied: [],
          catalogMaterials: [],
          suppliedMaterialsSummary: [],
          eventHistory: [],
          supplyRecords: [],
          totals: { totalQtySupplied: 0, totalPurchaseValue: 0, totalPaid: 0, outstandingAmount: 0, eventsCount: 0, recordsCount: 0 }
        };

        const supMeta = detailApiSummary?.supplier || detailSupplier;
        const supPhone = supMeta.phone || supMeta.contact || 'N/A';
        const supCategories = analytics.categoriesSupplied;

        return (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.65)', zIndex: 1300, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
            <div className="glass-card" style={{ maxWidth: '1040px', width: '100%', maxHeight: '92vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: 'var(--bg-card)' }}>
              {/* Modal Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.85rem', marginBottom: '0.9rem', gap: '0.75rem' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <Store size={20} className="accent-text" />
                    <h2 style={{ fontSize: '1.25rem', margin: 0 }}>{supMeta.name || 'Supplier Details'}</h2>
                    <span className={`badge ${(supMeta.status ? supMeta.status === 'Active' : supMeta.active !== false) ? 'badge-success' : 'badge-danger'}`}>
                      {supMeta.status || (supMeta.active !== false ? 'Active' : 'Inactive')}
                    </span>
                    {detailLoading && <span className="badge badge-info">Syncing DB records...</span>}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.35rem', display: 'flex', flexWrap: 'wrap', gap: '0.9rem' }}>
                    <span><strong>Phone:</strong> {supPhone}{supMeta.secondaryPhone ? ` / ${supMeta.secondaryPhone}` : ''}</span>
                    {supMeta.email && <span><strong>Email:</strong> {supMeta.email}</span>}
                    {supMeta.address && <span><strong>Address:</strong> {supMeta.address}</span>}
                    <span><strong>Primary Category:</strong> {supMeta.category || 'General'}{supMeta.subCategory ? ` (${supMeta.subCategory})` : ''}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailSupplier(null)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: '0.2rem' }}
                  title="Close"
                >
                  <X size={20} />
                </button>
              </div>

              {/* KPI Strip */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.65rem', marginBottom: '0.9rem', flexShrink: 0 }}>
                <div style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Materials Supplied</div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    {analytics.suppliedMaterialsSummary.length}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                    Categories: {supCategories.length > 0 ? supCategories.join(', ') : '—'}
                  </div>
                </div>
                <div style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Total Qty Supplied</div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-primary)' }}>
                    {analytics.totals.totalQtySupplied.toLocaleString('en-IN')}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                    Across {analytics.totals.eventsCount} Event(s)
                  </div>
                </div>
                <div style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
                  <div style={{ fontSize: '0.7rem', color: '#065f46', fontWeight: 600 }}>Total Purchase Value</div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#047857' }}>
                    {formatCurrency(analytics.totals.totalPurchaseValue)}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: '#065f46' }}>
                    {analytics.totals.recordsCount} Purchase Record(s)
                  </div>
                </div>
                <div style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fde68a' }}>
                  <div style={{ fontSize: '0.7rem', color: '#92400e', fontWeight: 600 }}>Outstanding Payment</div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#b45309' }}>
                    {formatCurrency(analytics.totals.outstandingAmount)}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: '#92400e' }}>
                    Paid: {formatCurrency(analytics.totals.totalPaid)}
                  </div>
                </div>
              </div>

              {/* Filter Bar: Event, Date Range, Category */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center', marginBottom: '0.85rem', padding: '0.65rem 0.75rem', borderRadius: '8px', background: 'rgba(0,0,0,0.02)', border: '1px solid var(--border-color)', flexShrink: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                  <Search size={14} /> Filters:
                </div>
                <select
                  className="form-input"
                  style={{ width: 'auto', minWidth: '180px', padding: '0.32rem 0.55rem', fontSize: '0.78rem' }}
                  value={detailEventFilter}
                  onChange={e => setDetailEventFilter(e.target.value)}
                >
                  <option value="ALL">All Events ({events.length})</option>
                  {events.map(ev => (
                    <option key={ev.id} value={ev.id}>{ev.id} - {ev.customer?.name || 'Client'} ({ev.date})</option>
                  ))}
                </select>
                <select
                  className="form-input"
                  style={{ width: 'auto', minWidth: '140px', padding: '0.32rem 0.55rem', fontSize: '0.78rem' }}
                  value={detailCatFilter}
                  onChange={e => setDetailCatFilter(e.target.value)}
                >
                  <option value="All">All Categories</option>
                  {supCategories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem' }}>
                  <span>From:</span>
                  <input
                    type="date"
                    className="form-input"
                    style={{ width: 'auto', padding: '0.28rem 0.45rem', fontSize: '0.76rem' }}
                    value={detailStartDate}
                    onChange={e => setDetailStartDate(e.target.value)}
                  />
                  <span>To:</span>
                  <input
                    type="date"
                    className="form-input"
                    style={{ width: 'auto', padding: '0.28rem 0.45rem', fontSize: '0.76rem' }}
                    value={detailEndDate}
                    onChange={e => setDetailEndDate(e.target.value)}
                  />
                </div>
                {(detailEventFilter !== 'ALL' || detailCatFilter !== 'All' || detailStartDate || detailEndDate) && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    style={{ fontSize: '0.72rem', padding: '0.28rem 0.5rem' }}
                    onClick={() => {
                      setDetailEventFilter('ALL');
                      setDetailCatFilter('All');
                      setDetailStartDate('');
                      setDetailEndDate('');
                    }}
                  >
                    Reset Filters
                  </button>
                )}
              </div>

              {/* Sub-Navigation Tabs */}
              <div className="tabs-header" style={{ marginBottom: '0.75rem', flexShrink: 0 }}>
                <button
                  type="button"
                  className={`tab-btn ${detailTab === 'materials' ? 'active' : ''}`}
                  onClick={() => setDetailTab('materials')}
                >
                  Supplied Materials ({analytics.suppliedMaterialsSummary.length})
                </button>
                <button
                  type="button"
                  className={`tab-btn ${detailTab === 'events' ? 'active' : ''}`}
                  onClick={() => setDetailTab('events')}
                >
                  Event-Wise Supplies ({analytics.eventHistory.length})
                </button>
                <button
                  type="button"
                  className={`tab-btn ${detailTab === 'history' ? 'active' : ''}`}
                  onClick={() => setDetailTab('history')}
                >
                  Purchase Log ({analytics.supplyRecords.length})
                </button>
              </div>

              {/* Scrollable Content */}
              <div style={{ flex: 1, overflowY: 'auto' }}>
                {detailTab === 'materials' && (
                  <table className="custom-table" style={{ fontSize: '0.82rem' }}>
                    <thead>
                      <tr>
                        <th>Material Name</th>
                        <th>Category</th>
                        <th>Unit</th>
                        <th>Unit Price</th>
                        <th>Total Qty Supplied</th>
                        <th>Events Supplied</th>
                        <th>Total Purchase Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.suppliedMaterialsSummary.map((item, idx) => (
                        <tr key={`${item.name}-${idx}`}>
                          <td style={{ fontWeight: 700 }}>{item.name}</td>
                          <td><span className="badge badge-info" style={{ fontSize: '0.7rem' }}>{item.category}</span></td>
                          <td>{item.unit}</td>
                          <td style={{ fontWeight: 600 }}>{formatCurrency(item.unitPrice)} / {item.unit}</td>
                          <td style={{ fontWeight: 600, color: 'var(--color-primary)' }}>
                            {item.totalQtySupplied > 0 ? `${item.totalQtySupplied} ${item.unit}` : 'Catalog Only (0)'}
                          </td>
                          <td>
                            {item.eventIds.length > 0 ? (
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                {item.eventIds.join(', ')}
                              </span>
                            ) : (
                              <span style={{ color: 'var(--text-muted)' }}>No event orders yet</span>
                            )}
                          </td>
                          <td style={{ fontWeight: 700, color: '#047857' }}>{formatCurrency(item.totalPurchaseValue)}</td>
                        </tr>
                      ))}
                      {analytics.suppliedMaterialsSummary.length === 0 && (
                        <tr>
                          <td colSpan="7" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                            No supplied materials match the selected filters.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                )}

                {detailTab === 'events' && (
                  <table className="custom-table" style={{ fontSize: '0.82rem' }}>
                    <thead>
                      <tr>
                        <th>Event ID & Customer</th>
                        <th>Occasion</th>
                        <th>Event Date</th>
                        <th>Items Supplied</th>
                        <th>Total Qty</th>
                        <th>Total Purchase</th>
                        <th>Paid / Outstanding</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.eventHistory.map(evRow => (
                        <tr key={evRow.eventId}>
                          <td>
                            <div style={{ fontWeight: 700 }}>{evRow.eventId}</div>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>{evRow.customerName}</div>
                          </td>
                          <td>{evRow.eventType}</td>
                          <td>{evRow.eventDate || '—'}</td>
                          <td>{evRow.itemCount} item(s)</td>
                          <td style={{ fontWeight: 600 }}>{evRow.totalQty}</td>
                          <td style={{ fontWeight: 700, color: 'var(--color-primary)' }}>{formatCurrency(evRow.totalValue)}</td>
                          <td>
                            <div style={{ fontSize: '0.75rem', color: '#047857' }}>Paid: {formatCurrency(evRow.paidAmount)}</div>
                            <div style={{ fontSize: '0.75rem', color: '#b45309', fontWeight: 600 }}>
                              Due: {formatCurrency(Math.max(0, evRow.totalValue - evRow.paidAmount))}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {analytics.eventHistory.length === 0 && (
                        <tr>
                          <td colSpan="7" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                            No event supply records found for this supplier under the selected filters.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                )}

                {detailTab === 'history' && (
                  <table className="custom-table" style={{ fontSize: '0.82rem' }}>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Event ID & Customer</th>
                        <th>Material</th>
                        <th>Category</th>
                        <th>Qty</th>
                        <th>Unit Cost</th>
                        <th>Total Value</th>
                        <th>Payment</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.supplyRecords.map((rec, idx) => (
                        <tr key={`${rec.eventId}-${rec.materialName}-${idx}`}>
                          <td>{rec.purchaseDate || rec.eventDate || '—'}</td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{rec.eventId}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{rec.customerName}</div>
                          </td>
                          <td style={{ fontWeight: 600 }}>{rec.materialName}</td>
                          <td><span className="badge badge-info" style={{ fontSize: '0.68rem' }}>{rec.category}</span></td>
                          <td>{rec.requiredQty} {rec.unit}</td>
                          <td>{formatCurrency(rec.unitPrice)}</td>
                          <td style={{ fontWeight: 700 }}>{formatCurrency(rec.totalCost)}</td>
                          <td>
                            <span className={`badge ${
                              rec.paymentStatus === 'Paid' ? 'badge-success' :
                              rec.paymentStatus === 'Partial' ? 'badge-warning' : 'badge-info'
                            }`} style={{ fontSize: '0.68rem' }}>
                              {rec.paymentStatus}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {analytics.supplyRecords.length === 0 && (
                        <tr>
                          <td colSpan="8" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                            No historical purchase allocations recorded yet for this supplier.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.85rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem', flexShrink: 0 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setDetailSupplier(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default VendorManagement;
