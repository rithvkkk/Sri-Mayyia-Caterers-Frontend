import React, { useContext, useState, useEffect, useMemo } from 'react';
import { AppContext } from '../context/AppContext';
import { calculatePdfReport, generateSupplierPO, downloadPdfBlob, printPdfBlob } from '../utils/pdfGenerator';
import SearchableSelect from './Shared/SearchableSelect';
import { ShoppingBag, Truck, Check, Share2, ShieldAlert, FileText, Download, Eye, X, Plus, Trash2, Save, Printer, Store } from 'lucide-react';

const RawMaterials = () => {
  const {
    currentRole,
    events,
    companyProfile,
    rawMaterials,
    suppliers,
    updateEvent,
    refreshEventTotals,
    formatCurrency
  } = useContext(AppContext);

  const [selectedEventId, setSelectedEventId] = useState(events[0]?.id || '');
  const [activeCatFilter, setActiveCatFilter] = useState('All');
  const [poPreview, setPoPreview] = useState(null);
  const [processingPoId, setProcessingPoId] = useState(null);

  useEffect(() => {
    if (events && events.length > 0) {
      if (!selectedEventId || !events.some(e => e.id === selectedEventId)) {
        setSelectedEventId(events[0].id);
      }
    }
  }, [events, selectedEventId]);
  
  // State for manual material entry form
  const [newMaterial, setNewMaterial] = useState({
    rawMaterialId: '',
    requiredQty: '',
    supplierId: ''
  });
  const [saving, setSaving] = useState(false);

  const searchableSupplierOptions = useMemo(() => {
    return (suppliers || [])
      .filter(s => (s.status ? s.status !== 'Inactive' : s.active !== false))
      .map(s => {
        const sId = String(s.id || s._id || '');
        const linkedCount = (rawMaterials || []).filter(rm =>
          Array.isArray(rm.suppliers) && rm.suppliers.some(sp => String(sp.supplierId) === sId)
        ).length;
        return {
          value: sId,
          label: s.name || 'Unnamed Supplier',
          sublabel: `${s.category || 'General'}${s.phone || s.contact ? ` • ${s.phone || s.contact}` : ''}`,
          badge: linkedCount > 0 ? `${linkedCount} items` : (s.category || 'Vendor'),
          keywords: `${s.name} ${s.category || ''} ${s.subCategory || ''} ${s.phone || s.contact || ''}`,
          raw: s
        };
      });
  }, [suppliers, rawMaterials]);

  const searchableMaterialOptions = useMemo(() => {
    return (rawMaterials || []).map(rm => {
      const mId = String(rm.id || rm._id || '');
      return {
        value: mId,
        label: rm.name || 'Material',
        sublabel: `${rm.category || 'General'} • ₹${Number(rm.costPerUnit || 0).toLocaleString('en-IN')}/${rm.unit || 'kg'}`,
        badge: rm.category || 'Material',
        keywords: `${rm.name} ${rm.category || ''}`,
        raw: rm
      };
    });
  }, [rawMaterials]);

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
          Raw material distribution reports are restricted for external Agency profiles. Please log in as an Admin, HR, Accountant, or Chef.
        </p>
      </div>
    );
  }

  // Manual materials list
  const materialList = currentEvent?.manualMaterials || [];

  // Group by category
  const categories = ['All', 'Grocery', 'Dairy', 'Veg/Fruit', 'Fuel'];
  const filteredMaterials = activeCatFilter === 'All' 
    ? materialList 
    : materialList.filter(m => m.category === activeCatFilter);

  // Group costs by category
  const categoryCosts = materialList.reduce((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + item.totalCost;
    return acc;
  }, {});

  const totalRawCost = materialList.reduce((sum, item) => sum + item.totalCost, 0);

  // Extract unique suppliers — use _id (MongoDB) or fallback to name as key
  const suppliersUsed = Array.from(new Set(materialList.map(m => m.supplier?.name))).map(name => {
    if (!name) return null;
    const sup = materialList.find(m => m.supplier?.name === name)?.supplier;
    if (!sup) return null;
    return { ...sup, id: sup._id || sup.id || sup.name }; // normalise key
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
        category: sup.category
      }
    };

    const currentManuals = currentEvent?.manualMaterials || [];
    const updatedEvent = {
      ...currentEvent,
      manualMaterials: [...currentManuals, manualMat]
    };
    setNewMaterial({ rawMaterialId: '', requiredQty: '', supplierId: '' });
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
      contact: sup.contact || sup.phone || 'N/A',
      category: sup.category || '',
      _id: sup.id || sup._id || 'sup'
    };
    try {
      const result = generateSupplierPO(supplierForPDF, itemsForPO, currentEvent, companyProfile);
      if (result) {
        setPoPreview({ ...result, supplierName: supplierForPDF.name });
      }
    } catch (err) {
      console.error('Error generating Supplier PO:', err);
      alert('Failed to generate Supplier PO. Please check event and supplier details.');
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
      contact: sup.contact || sup.phone || 'N/A',
      category: sup.category || '',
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
      alert('Failed to download Supplier PO PDF.');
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
      try {
        await navigator.share({
          files: [file],
          title: `Purchase Order — ${poPreview.supplierName}`,
          text: `PO for ${currentEvent?.id}`
        });
        return;
      } catch (e) { console.warn('Share cancelled', e); }
    }
    // fallback — download
    handleDownloadPO();
    alert('Native share not available on this browser. PDF has been downloaded instead.');
  };

  const closePreview = () => {
    if (poPreview?.blobUrl) URL.revokeObjectURL(poPreview.blobUrl);
    setPoPreview(null);
  };

  // WhatsApp client-side PDF trigger
  const handleShareReport = async (lang) => {
    if (!currentEvent) return;
    const success = await calculatePdfReport(currentEvent, materialList, companyProfile, lang, 'materials');
    if (success) {
      console.log('PDF share completed');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2rem' }}>
        <div>
          <h1 className="gradient-text" style={{ fontSize: '2.2rem', marginBottom: '0.25rem' }}>Raw Material Management</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Manually allocate exact ingredient requirements for vendors.</p>
        </div>

        {currentEvent && (
          <div className="form-group" style={{ marginBottom: 0 }}>
            <select className="form-select" value={selectedEventId} onChange={e => setSelectedEventId(e.target.value)}>
              {events.map(e => (
                <option key={e.id} value={e.id}>{e.id} - {(e.customer && typeof e.customer === 'object' ? e.customer.name : e.customer) || 'Client'}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {currentEvent ? (
        <div className="responsive-grid two-cols-left-heavier">
          
          {/* Left Column: Aggregated Items & Category Filters */}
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
              {categories.map(cat => (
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
                  {filteredMaterials.map((mat, idx) => (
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
                      <td style={{ fontWeight: 600 }}>{companyProfile?.currency || '₹'} {mat.totalCost.toLocaleString('en-IN')}</td>
                      <td style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{mat.supplier?.name}</td>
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
                  {filteredMaterials.length === 0 && (
                    <tr>
                      <td colSpan={isOps ? "7" : "6"} style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-muted)' }}>
                        No raw materials manually allocated yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {isOps && (
              <div style={{
                marginTop: '1rem',
                padding: '0.9rem 1rem',
                borderRadius: '10px',
                background: 'rgba(253, 248, 237, 0.7)',
                border: '1px solid rgba(210, 180, 130, 0.5)'
              }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--color-primary)', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Plus size={14} /> Allocate Material & Search Registered Supplier
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.6rem', alignItems: 'end' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.2rem' }}>Material</label>
                    <SearchableSelect
                      options={searchableMaterialOptions}
                      value={newMaterial.rawMaterialId}
                      onChange={val => setNewMaterial(prev => ({ ...prev, rawMaterialId: val }))}
                      placeholder="-- Search Material --"
                      searchPlaceholder="Search material or category..."
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.2rem' }}>
                      Qty {newMaterial.rawMaterialId ? `(${rawMaterials.find(r => String(r.id || r._id) === String(newMaterial.rawMaterialId))?.unit || 'kg'})` : ''}
                    </label>
                    <input
                      type="number"
                      className="form-input"
                      placeholder="Qty"
                      min="0.01"
                      step="any"
                      style={{ padding: '0.45rem 0.6rem', fontSize: '0.85rem', width: '100%' }}
                      value={newMaterial.requiredQty}
                      onChange={e => setNewMaterial({ ...newMaterial, requiredQty: e.target.value })}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.2rem' }}>Registered Supplier</label>
                    <SearchableSelect
                      options={searchableSupplierOptions}
                      value={newMaterial.supplierId}
                      onChange={val => setNewMaterial(prev => ({ ...prev, supplierId: val }))}
                      placeholder="-- Search Supplier by Name --"
                      searchPlaceholder="Search vendor name, category, phone..."
                    />
                  </div>
                  <div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ width: '100%', padding: '0.48rem 0.85rem', fontSize: '0.84rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}
                      onClick={handleAddMaterial}
                    >
                      <Plus size={14} /> Allocate
                    </button>
                  </div>
                </div>
              </div>
            )}

            {newMaterial.supplierId && (() => {
              const supObj = suppliers.find(s => String(s.id || s._id) === String(newMaterial.supplierId));
              if (!supObj) return null;
              const supMats = (rawMaterials || []).filter(rm =>
                Array.isArray(rm.suppliers) && rm.suppliers.some(sp => String(sp.supplierId) === String(newMaterial.supplierId))
              );
              return (
                <div style={{ marginTop: '0.85rem', padding: '0.75rem 0.9rem', borderRadius: '8px', background: '#f8fafc', border: '1px solid #cbd5e1' }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--color-primary)', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Store size={14} />
                    <span>Items Supplied by {supObj.name} ({supMats.length} in catalog)</span>
                  </div>
                  {supMats.length > 0 ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                      {supMats.slice(0, 8).map(m => {
                        const sp = m.suppliers.find(x => String(x.supplierId) === String(newMaterial.supplierId));
                        return (
                          <span key={m.id || m._id} style={{ fontSize: '0.72rem', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '5px', padding: '0.2rem 0.45rem' }}>
                            <strong>{m.name}</strong> • ₹{sp?.price ?? m.costPerUnit}/{sp?.unit || m.unit}
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>No pre-linked catalog materials for this supplier.</span>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Right Column: Suppliers PO & Summary Details */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* Costs Breakdown */}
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

            {/* Supplier PO Dispatch panel */}
            <div className="glass-card" style={{ background: 'rgba(156, 21, 25, 0.06)' }}>
              <h3 style={{ fontSize: '1.05rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Truck size={18} style={{ color: 'var(--color-success)' }} />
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
                          title="Preview PO"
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
          <ShoppingBag size={48} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
          <p>Please configure an active booking to compute raw ingredient metrics.</p>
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
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.25rem', borderBottom: '1px solid var(--border-color)', flexShrink: 0 }}>
              <div>
                <h2 style={{ fontSize: '1.1rem', margin: 0 }}>Purchase Order Preview</h2>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0.15rem 0 0' }}>{poPreview.supplierName} · {poPreview.filename}</p>
              </div>
              <button onClick={closePreview} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center' }}>
                <X size={20} />
              </button>
            </div>

            {/* PDF View Container with direct tab opener */}
            <div style={{ flex: 1, minHeight: '520px', display: 'flex', flexDirection: 'column', background: '#fff' }}>
              <iframe
                src={poPreview.blobUrl}
                title="PO Preview"
                style={{ width: '100%', height: '520px', border: 'none' }}
              />
              <div style={{ padding: '0.4rem 1rem', background: '#f1f5f9', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>PDF preview active</span>
                <a href={poPreview.blobUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-primary)', fontWeight: 600, textDecoration: 'underline' }}>
                  Open PDF in New Window / Tab
                </a>
              </div>
            </div>

            {/* Action footer */}
            <div style={{ display: 'flex', gap: '0.75rem', padding: '0.9rem 1.25rem', borderTop: '1px solid var(--border-color)', flexShrink: 0, justifyContent: 'flex-end', background: 'var(--bg-secondary)', flexWrap: 'wrap' }}>
              <button
                className="btn btn-secondary"
                onClick={() => poPreview && printPdfBlob(poPreview.blobUrl)}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <Printer size={16} /> Print Document
              </button>
              <button
                className="btn btn-secondary"
                onClick={handleDownloadPO}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <Download size={16} /> Download PDF
              </button>
              <button
                className="btn btn-primary"
                onClick={handleSharePO}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <Share2 size={16} /> Share
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default RawMaterials;

