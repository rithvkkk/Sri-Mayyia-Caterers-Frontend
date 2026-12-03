import React, { useContext, useState, useMemo, useEffect } from 'react';
import { AppContext } from '../context/AppContext';
import { 
  ClipboardCopy, Package, ArrowRight, ShieldAlert, CheckCircle, CheckCircle2,
  HelpCircle, Save, MessageSquare, Tag, Sparkles, AlertCircle, 
  Search, Utensils, Award, ShieldCheck, Flame, BookOpen, Layers, Brain, Download, Printer, FileText, X, Check, Loader2,
  ArrowUp, ArrowDown, ArrowUpDown, ChevronDown, ChevronRight, GripVertical, Eye
} from 'lucide-react';
import { generateOccasionMenuPdf, downloadPdfBlob, printPdfBlob, resolveEventVenue, MENU_OCCASION_TEMPLATES } from '../utils/pdfGenerator';
import { MASTER_MENU_CATEGORIES, LIVE_STATION_CATEGORIES } from '../utils/mockData';
import { 
  getCategoryHierarchyRank, 
  sortMenuDishes, 
  getOrderedMenuSections, 
  resolveDishObjects, 
  STANDARD_CATEGORY_ORDER 
} from '../utils/menuOrdering';

const STARTER_CUISINES = ['South Indian', 'North Indian', 'Asian', 'Continental', 'Chinese', 'Vegan'];
const SOUP_CUISINES = ['Indian', 'Asian', 'Continental'];

// Enterprise Event Archetype Blueprints from Sri Mayyia Master Intelligence
const EVENT_ARCHETYPES = [
  {
    id: 'tier1_home',
    title: 'Tier 1: Micro Event',
    paxRange: '50–100 Pax',
    desc: 'Intimate family gathering, Pooja, or Gruhapravesha breakfast/high-tea (50 to 100 Pax).',
    badge: 'Micro-Scale Intimate',
    badgeColor: '#10b981',
    items: [
      'bev_hot_1', 'bev_ffj_1', 'app_str_md1', 'si_dsa_1', 'si_idl_5',
      'sw_hol_1', 'sw_hol_8', 'si_rc_1', 'si_grv_16', 'fin_tam_1'
    ]
  },
  {
    id: 'tier2_milestone',
    title: 'Tier 2: Mid-Scale Milestone / Baleyele Grand Lunch',
    paxRange: '100–350 Pax',
    desc: 'Traditional plantain-leaf ceremonial seated feast with authentic Udupi/Mysore courses.',
    badge: 'Plantain Leaf Seated',
    badgeColor: '#3b82f6',
    items: [
      'bev_hot_12', 'sw_hol_4', 'sw_hol_appi', 'sd_ply_1', 'sd_sld_1',
      'si_grv_1', 'si_grv_9', 'si_grv_8', 'si_grv_7', 'si_grv_16',
      'si_rc_2', 'si_grv_24', 'fin_tam_2'
    ]
  },
  {
    id: 'tier3_wedding',
    title: 'Tier 3: Grand Wedding & Sangeeth',
    paxRange: '400–900 Pax',
    desc: 'Multi-station live counters, Chaat street, Tandoor lounge, and artisanal ice cream parlor.',
    badge: 'Multi-Station Live',
    badgeColor: '#8b5cf6',
    items: [
      'bev_ffj_12', 'bev_mkl_1', 'app_str_sp1', 'app_str_op1', 'app_cht_1',
      'app_cht_13', 'glb_ita_1', 'ni_grv_2', 'ni_brd_chur', 'si_rc_potali',
      'sw_hol_cova', 'sw_nor_seeth', 'sw_ice_triv', 'fin_pan_4'
    ]
  },
  {
    id: 'tier4_mega',
    title: 'Tier 4: Mega Royal Reception',
    paxRange: '1,000–2,000 Pax',
    desc: 'High-throughput dual parallel buffets, royal live grilling, and bridal return gift parcels.',
    badge: 'High Throughput Mega',
    badgeColor: '#f59e0b',
    items: [
      'bev_mkl_3', 'bev_ffj_11', 'app_str_2', 'app_str_op3', 'app_str_8',
      'app_str_20', 'app_cht_9', 'ni_grv_6', 'ni_rc_makh', 'si_rc_flw',
      'sw_nor_1', 'sw_nor_chan', 'sw_ice_fig', 'fin_pan_1', 'fin_tam_3'
    ]
  }
];

// Constraint-Driven Rule Engine Directives
const OPERATIONAL_DIRECTIVES = [
  {
    id: 'jeera_rice',
    title: 'Jeera Rice Mandatory',
    shortLabel: 'Jeera Rice Rule',
    tag: '[DIRECTIVE: Mandatory Jeera Rice (Shristi Village Protocol) - All Biryani & Rice dishes must use premium Jeera Sambha Rice]',
    desc: 'Shristi Village Protocol: Substitutes all Basmati with short-grain fragrant Jeera Rice',
    color: '#000000'
  },
  {
    id: 'sattvic_brahmin',
    title: 'Sattvic Brahmin (No Onion / Garlic)',
    shortLabel: 'Sattvic Brahmin',
    tag: '[DIRECTIVE: Sattvic Brahmin Style - Pure No Onion & No Garlic + 1.5kg/100 Pax Satyanarayan Vratha Prasadam]',
    desc: 'Pure Udupi Brahmin standard. Excludes all alliums and includes sacred prasadam',
    color: '#000000',
    conflictKeywords: ['garlic', 'onion', 'pyaza', 'shawarma', 'burnt garlic', 'chilli garlic']
  },
  {
    id: 'no_soppu',
    title: 'No Soppu Rule (Zero Greens)',
    shortLabel: 'No Soppu (Greens)',
    tag: '[DIRECTIVE: Zero Leafy Greens (No Soppu) - Strictly strip Palak, Methi, Fenugreek, Spinach from all preparations]',
    desc: 'Swarga Heritage directive: Zero leafy vegetables across all gravies & fries',
    color: '#000000',
    conflictKeywords: ['palak', 'spinach', 'methi', 'menthya', 'soppu', 'gongura']
  },
  {
    id: 'foil_free',
    title: 'Silver-Foil Free Confections',
    shortLabel: 'Silver-Foil Free',
    tag: '[DIRECTIVE: Silver-Foil Free Sweets - 100% Ahimsa Pure Vegetarian standard on Kaju Katli & Barfis]',
    desc: 'Zero non-vegetarian silver vark/foil on all traditional sweets',
    color: '#000000'
  },
  {
    id: 'pomegranate_curd',
    title: 'Pomegranate Curd Rice',
    shortLabel: 'Pomegranate Curd Rice',
    tag: '[DIRECTIVE: Pure Pomegranate Curd Rice - No grapes or raisins; garnish exclusively with fresh ruby pomegranate pearls]',
    desc: 'Digestive Curd Rice standard without sweet/sour grapes',
    color: '#000000'
  },
  {
    id: 'return_parcels',
    title: 'Bride & Groom Return Parcels',
    shortLabel: 'Return Gift Parcels',
    tag: '[DIRECTIVE: Return Gift Parcels - 100-200 Packaged Boxes per side containing Peni + Ladoo + 1/4kg Mysorepak + 200g Kara Boondi]',
    desc: 'Pre-packaged bridal confectionery takeaway packages for guest departure',
    color: '#000000'
  }
];

const MenuPlanning = () => {
  const {
    currentRole,
    currentUser,
    events,
    updateEvent,
    savePaxDetails,
    dishes,
    menuCategories,
    masterMenuCategories,
    liveStationCategories,
    companyProfile,
    venues,
    refreshEventTotals
  } = useContext(AppContext);

  const isSalesExec = currentRole === 'Sales Executive' || currentRole === 'Sales';
  const visibleEvents = isSalesExec
    ? events.filter(e => e.createdBy === currentUser || e.createdByName === currentUser || e.salesExecutive === currentUser)
    : events;

  // States
  const [selectedEventId, setSelectedEventId] = useState(visibleEvents[0]?.id || '');
  const [selectedSubId, setSelectedSubId] = useState('');
  const [cloneSourceId, setCloneSourceId] = useState('');

  const [draftSubFunctions, setDraftSubFunctions] = useState(null);
  const [eventMenuNotes, setEventMenuNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [savingPax, setSavingPax] = useState(false);
  const [paxSaveSuccess, setPaxSaveSuccess] = useState('');
  const [paxSaveError, setPaxSaveError] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [parentEventSearch, setParentEventSearch] = useState('');

  // Category and Dish Search Filters
  const [selectedMealCategory, setSelectedMealCategory] = useState('All');
  const [selectedCategoryTab, setSelectedCategoryTab] = useState('All');
  const [dishSearchTerm, setDishSearchTerm] = useState('');

  // Indian Occasion Menu PDF Modal State
  const [isMenuPdfModalOpen, setIsMenuPdfModalOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState('royal_cream');

  // Menu Order / Hierarchy Arrangement Modal State
  const [isReorderModalOpen, setIsReorderModalOpen] = useState(false);
  const [reorderSections, setReorderSections] = useState([]);
  const [reorderSaving, setReorderSaving] = useState(false);
  const [reorderToast, setReorderToast] = useState('');
  const [collapsedCategories, setCollapsedCategories] = useState({});
  const [reorderPreviewMode, setReorderPreviewMode] = useState(false);
  const [dragPayload, setDragPayload] = useState(null);
  const [dragOverKey, setDragOverKey] = useState('');
  const [isDefaultHierarchyReset, setIsDefaultHierarchyReset] = useState(false);

  const isEditable = currentRole === 'Admin' || currentRole === 'HR' || currentRole === 'HR Manager' || currentRole === 'Manager' || isSalesExec;
  const currentEvent = visibleEvents.find(e => e.id === selectedEventId) || visibleEvents[0];

  const filteredParentEvents = visibleEvents.filter(e => {
    if (!parentEventSearch) return true;
    const query = parentEventSearch.toLowerCase();
    return (
      e.id.toLowerCase().includes(query) ||
      (e.customer?.name || '').toLowerCase().includes(query) ||
      (e.eventType || '').toLowerCase().includes(query) ||
      (e.date || '').includes(query)
    );
  });

  const handleDownloadMenuPdf = (templateId = selectedTemplate, isAllSessions = true) => {
    if (!currentEvent) return;
    const resolvedVenue = resolveEventVenue(currentEvent, venues);
    const effectiveSubFunctions = (draftSubFunctions && draftSubFunctions.length > 0) ? draftSubFunctions : (currentEvent.subFunctions || []);
    const effectiveEvent = {
      ...currentEvent,
      venue: resolvedVenue || currentEvent.venue || '',
      venueName: resolvedVenue || currentEvent.venueName || '',
      menuNotes: eventMenuNotes !== undefined ? eventMenuNotes : (currentEvent.menuNotes || ''),
      subFunctions: effectiveSubFunctions
    };
    const activeSub = effectiveSubFunctions.find(sf => sf.id === selectedSub?.id) || selectedSub;
    const subTarget = isAllSessions ? 'all' : activeSub;
    const res = generateOccasionMenuPdf(effectiveEvent, subTarget, companyProfile, templateId, dishes);
    downloadPdfBlob(res.blob, res.filename);
  };

  const handlePrintMenuPdf = (templateId = selectedTemplate, isAllSessions = true) => {
    if (!currentEvent) return;
    const resolvedVenue = resolveEventVenue(currentEvent, venues);
    const effectiveSubFunctions = (draftSubFunctions && draftSubFunctions.length > 0) ? draftSubFunctions : (currentEvent.subFunctions || []);
    const effectiveEvent = {
      ...currentEvent,
      venue: resolvedVenue || currentEvent.venue || '',
      venueName: resolvedVenue || currentEvent.venueName || '',
      menuNotes: eventMenuNotes !== undefined ? eventMenuNotes : (currentEvent.menuNotes || ''),
      subFunctions: effectiveSubFunctions
    };
    const activeSub = effectiveSubFunctions.find(sf => sf.id === selectedSub?.id) || selectedSub;
    const subTarget = isAllSessions ? 'all' : activeSub;
    const res = generateOccasionMenuPdf(effectiveEvent, subTarget, companyProfile, templateId, dishes);
    printPdfBlob(res.blob);
  };

  // Quick Dietary & Client Request Tags
  const quickTags = [
    { label: 'Pure Jain', text: '[Pure Jain - No Onion/Garlic]' },
    { label: 'Mild Spice', text: '[Mild Spice / Less Oil]' },
    { label: 'Extra Spicy', text: '[Authentic Spicy & Tangy]' },
    { label: 'Dairy/Nut Free', text: '[Dairy & Nut Allergy Warning]' },
    { label: 'VIP Service', text: '[VIP Table Dedicated Service]' },
    { label: 'Fast Refill', text: '[High Demand - Continuous Refill]' },
    { label: 'Live Counter Hot', text: '[Serve Sizzling Hot from Live Counter]' },
    { label: 'Organic Banana Leaf', text: '[Traditional Banana Leaf Dining]' }
  ];

  // Sync draft ONLY when event ID changes (decoupled from background polling)
  React.useEffect(() => {
    const targetEvent = visibleEvents.find(e => e.id === selectedEventId) || visibleEvents[0];
    if (targetEvent) {
      setDraftSubFunctions(JSON.parse(JSON.stringify(targetEvent.subFunctions || [])));
      setEventMenuNotes(targetEvent.menuNotes || '');
      setIsDirty(false);
    } else {
      setDraftSubFunctions(null);
      setEventMenuNotes('');
      setIsDirty(false);
    }
  }, [selectedEventId]);

  // Initialize selected sub-function
  React.useEffect(() => {
    if (draftSubFunctions && draftSubFunctions.length > 0) {
      if (!draftSubFunctions.find(sf => sf.id === selectedSubId)) {
        setSelectedSubId(draftSubFunctions[0].id);
      }
    } else {
      setSelectedSubId('');
    }
  }, [draftSubFunctions]);

  const selectedSub = draftSubFunctions?.find(sf => sf.id === selectedSubId);

  // Apply Event Archetype
  const applyArchetype = (archetype) => {
    if (!isEditable || !selectedSub) return;
    
    // Resolve matching dish IDs (some archetypes use new IDs or fallback)
    const validIds = archetype.items.filter(id => dishes.some(d => d.id === id));
    
    setDraftSubFunctions(prev => {
      return prev.map(sf => {
        if (sf.id === selectedSub.id) {
          return { ...sf, menuItems: [...validIds] };
        }
        return sf;
      });
    });

    alert(`Applied ${archetype.title} (${validIds.length} authentic dishes) to ${selectedSub.name}`);
  };

  // Toggle Operational Constraint Directive
  const toggleDirective = (directive) => {
    if (!isEditable || !selectedSub) return;
    const currentNotes = selectedSub.clientNotes || '';
    const hasDirective = currentNotes.includes(directive.tag);

    let updatedNotes = '';
    if (hasDirective) {
      updatedNotes = currentNotes.replace(directive.tag, '').replace(/\s{2,}/g, ' ').trim();
    } else {
      updatedNotes = currentNotes ? `${currentNotes}\n${directive.tag}` : directive.tag;
    }

    handleUpdateSubNotes(updatedNotes);
  };

  const toggleDish = (dishId) => {
    if (!isEditable || !selectedSub) return;
    
    setDraftSubFunctions(prev => {
      return prev.map(sf => {
        if (sf.id === selectedSub.id) {
          const exists = sf.menuItems.includes(dishId);
          return {
            ...sf,
            menuItems: exists ? sf.menuItems.filter(id => id !== dishId) : [...sf.menuItems, dishId]
          };
        }
        return sf;
      });
    });
  };

  const toggleLiveStation = (stationName) => {
    if (!isEditable || !selectedSub) return;
    setDraftSubFunctions(prev => {
      return prev.map(sf => {
        if (sf.id === selectedSub.id) {
          const current = Array.isArray(sf.liveStations) ? sf.liveStations : [];
          const exists = current.includes(stationName);
          return {
            ...sf,
            liveStations: exists ? current.filter(s => s !== stationName) : [...current, stationName]
          };
        }
        return sf;
      });
    });
  };

  const handleUpdateSubNotes = (notes) => {
    if (!isEditable || !selectedSub) return;
    setDraftSubFunctions(prev => {
      return prev.map(sf => {
        if (sf.id === selectedSub.id) {
          return { ...sf, clientNotes: notes };
        }
        return sf;
      });
    });
  };

  const handleUpdateSelectedSubField = (field, value) => {
    if (!isEditable || !selectedSub) return;
    setIsDirty(true);
    setDraftSubFunctions(prev => {
      return prev.map(sf => {
        if (sf.id === selectedSub.id) {
          return { ...sf, [field]: value };
        }
        return sf;
      });
    });
  };

  const handleAddQuickTag = (tagText) => {
    if (!isEditable || !selectedSub) return;
    const currentNotes = selectedSub.clientNotes || '';
    if (currentNotes.includes(tagText)) return;
    const updated = currentNotes ? `${currentNotes} ${tagText}` : tagText;
    handleUpdateSubNotes(updated);
  };

  const handleSavePax = async () => {
    if (!isEditable || !currentEvent || !selectedSub) return;
    const paxNum = parseInt(selectedSub.guestCount, 10);
    if (isNaN(paxNum) || paxNum <= 0) {
      setPaxSaveError('Please enter a valid positive number for guest count (Pax).');
      return;
    }
    if (currentEvent.eventType === 'Micro Event' || currentEvent.eventType === 'Micro Home Event') {
      if (paxNum < 50 || paxNum > 100) {
        setPaxSaveError('Micro Event must have between 50 and 100 Pax (guests).');
        return;
      }
    }

    setSavingPax(true);
    setPaxSaveError('');
    try {
      const extraFields = {
        date: selectedSub.date || currentEvent.date || '',
        servingType: selectedSub.servingType || selectedSub.serviceStyle || 'Buffet',
        serviceStyle: selectedSub.servingType || selectedSub.serviceStyle || 'Buffet',
        startTime: selectedSub.startTime || selectedSub.time || '',
        endTime: selectedSub.endTime || ''
      };
      if (typeof savePaxDetails === 'function') {
        await savePaxDetails(currentEvent.id, selectedSub.id, paxNum, selectedSub.pricePerPlate, extraFields);
      } else {
        const updatedSf = (currentEvent.subFunctions || []).map(sf => {
          if (sf.id === selectedSub.id) {
            return {
              ...sf,
              guestCount: paxNum,
              ...(selectedSub.pricePerPlate !== undefined ? { pricePerPlate: selectedSub.pricePerPlate } : {}),
              ...extraFields
            };
          }
          return sf;
        });
        await updateEvent({
          ...currentEvent,
          subFunctions: updatedSf
        });
      }
      setTimeout(() => refreshEventTotals(selectedEventId), 50);
      setPaxSaveSuccess('Session details saved successfully');
      setTimeout(() => setPaxSaveSuccess(''), 3000);
    } catch (err) {
      setPaxSaveError(err.message || 'Failed to save session details');
    } finally {
      setSavingPax(false);
    }
  };

  const handleSaveMenu = async () => {
    if (!isEditable || !currentEvent || !draftSubFunctions) return;
    setSaving(true);
    const updatedEvent = {
      ...currentEvent,
      menuNotes: eventMenuNotes,
      subFunctions: draftSubFunctions
    };
    await updateEvent(updatedEvent);
    setTimeout(() => refreshEventTotals(selectedEventId), 50);
    setSaving(false);
    alert('Menu selections and client instructions saved successfully!');
  };

  // Menu Hierarchy and Manual Ordering Handlers
  const handleOpenReorderModal = () => {
    if (!selectedSub) return;
    const resolved = resolveDishObjects(selectedSub.menuItems || [], dishes);
    const { sections } = getOrderedMenuSections(resolved, {
      customCategoryOrder: selectedSub.categoryOrder,
      customDishOrder: selectedSub.dishOrder,
      menuHierarchy: selectedSub.menuHierarchy
    });
    setReorderSections(sections || []);
    setCollapsedCategories({});
    setReorderPreviewMode(false);
    setDragPayload(null);
    setDragOverKey('');
    setIsDefaultHierarchyReset(false);
    setIsReorderModalOpen(true);
    setReorderToast('');
  };

  const toggleCategoryCollapse = (catName) => {
    setCollapsedCategories(prev => ({ ...prev, [catName]: !prev[catName] }));
  };

  const setAllCategoriesCollapsed = (collapsed) => {
    const next = {};
    reorderSections.forEach(s => {
      next[s.category] = collapsed;
    });
    setCollapsedCategories(next);
  };

  const moveCategory = (fromIdx, toIdx) => {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= reorderSections.length) return;
    const updated = [...reorderSections];
    const [moved] = updated.splice(fromIdx, 1);
    updated.splice(toIdx, 0, moved);
    setIsDefaultHierarchyReset(false);
    setReorderSections(updated);
  };

  const moveSubcategory = (catIdx, fromSubIdx, toSubIdx) => {
    if (fromSubIdx === toSubIdx) return;
    const updated = [...reorderSections];
    const cat = { ...updated[catIdx] };
    const subcats = [...cat.subcategories];
    if (toSubIdx < 0 || toSubIdx >= subcats.length) return;
    const [moved] = subcats.splice(fromSubIdx, 1);
    subcats.splice(toSubIdx, 0, moved);
    cat.subcategories = subcats;
    cat.items = subcats.flatMap(s => s.items);
    updated[catIdx] = cat;
    setIsDefaultHierarchyReset(false);
    setReorderSections(updated);
  };

  const moveDish = (catIdx, subIdx, fromDishIdx, toDishIdx) => {
    if (fromDishIdx === toDishIdx) return;
    const updated = [...reorderSections];
    const cat = { ...updated[catIdx] };
    const subcats = [...cat.subcategories];
    const sub = { ...subcats[subIdx] };
    const items = [...sub.items];
    if (toDishIdx < 0 || toDishIdx >= items.length) return;
    const [moved] = items.splice(fromDishIdx, 1);
    items.splice(toDishIdx, 0, moved);
    sub.items = items;
    subcats[subIdx] = sub;
    cat.subcategories = subcats;
    cat.items = subcats.flatMap(s => s.items);
    updated[catIdx] = cat;
    setIsDefaultHierarchyReset(false);
    setReorderSections(updated);
  };

  // Move a dish from one category/subcategory to any target category/subcategory
  const moveDishToTarget = (fromCatIdx, fromSubIdx, fromDishIdx, toCatIdx, toSubIdx = 0, toDishIdx = null) => {
    const updated = reorderSections.map(sec => ({
      ...sec,
      subcategories: sec.subcategories.map(sc => ({ ...sc, items: [...sc.items] })),
      items: [...(sec.items || [])]
    }));

    const srcSub = updated[fromCatIdx]?.subcategories?.[fromSubIdx];
    if (!srcSub || !srcSub.items[fromDishIdx]) return;
    const [movedDish] = srcSub.items.splice(fromDishIdx, 1);

    const targetCat = updated[toCatIdx];
    if (!targetCat) return;
    if (!targetCat.subcategories || targetCat.subcategories.length === 0) {
      targetCat.subcategories = [{ title: movedDish.subCategory || 'General Items', subCategory: movedDish.subCategory || 'General Items', items: [] }];
    }
    const safeToSubIdx = Math.min(Math.max(0, toSubIdx), targetCat.subcategories.length - 1);
    const destItems = targetCat.subcategories[safeToSubIdx].items;
    const insertIdx = toDishIdx === null || toDishIdx > destItems.length ? destItems.length : Math.max(0, toDishIdx);
    destItems.splice(insertIdx, 0, movedDish);

    // Clean empty subcategories & empty categories, and recompute flat items
    const cleaned = updated
      .map(sec => {
        const nonEmptySubs = sec.subcategories.filter(sc => sc.items.length > 0);
        return {
          ...sec,
          subcategories: nonEmptySubs,
          subGroups: nonEmptySubs,
          items: nonEmptySubs.flatMap(sc => sc.items)
        };
      })
      .filter(sec => sec.items.length > 0);

    setIsDefaultHierarchyReset(false);
    setReorderSections(cleaned);
  };

  const handleReorderDrop = (target) => {
    setDragOverKey('');
    if (!dragPayload || !target) return;
    if (dragPayload.type === 'category' && target.type === 'category') {
      moveCategory(dragPayload.catIdx, target.catIdx);
    } else if (dragPayload.type === 'subcategory' && target.type === 'subcategory' && dragPayload.catIdx === target.catIdx) {
      moveSubcategory(target.catIdx, dragPayload.subIdx, target.subIdx);
    } else if (dragPayload.type === 'dish') {
      if (target.type === 'dish') {
        if (dragPayload.catIdx === target.catIdx && dragPayload.subIdx === target.subIdx) {
          moveDish(target.catIdx, target.subIdx, dragPayload.dishIdx, target.dishIdx);
        } else {
          moveDishToTarget(dragPayload.catIdx, dragPayload.subIdx, dragPayload.dishIdx, target.catIdx, target.subIdx, target.dishIdx);
        }
      } else if (target.type === 'subcategory') {
        moveDishToTarget(dragPayload.catIdx, dragPayload.subIdx, dragPayload.dishIdx, target.catIdx, target.subIdx, null);
      } else if (target.type === 'category') {
        moveDishToTarget(dragPayload.catIdx, dragPayload.subIdx, dragPayload.dishIdx, target.catIdx, 0, null);
      }
    }
    setDragPayload(null);
  };

  const handleResetToStandardHierarchy = () => {
    if (!selectedSub) return;
    const resolved = resolveDishObjects(selectedSub.menuItems || [], dishes);
    const { sections } = getOrderedMenuSections(resolved, {
      customCategoryOrder: null,
      customDishOrder: null,
      menuHierarchy: null
    });
    setReorderSections(sections || []);
    setIsDefaultHierarchyReset(true);
    setReorderToast('Restored default hierarchy. Click Save Arrangement to persist.');
    setTimeout(() => setReorderToast(''), 3500);
  };

  const handleSaveMenuOrder = async () => {
    if (!selectedSub || !currentEvent) return;
    setReorderSaving(true);
    try {
      const newCategoryOrder = reorderSections.map(s => s.category);
      const newDishOrder = [];
      const newMenuHierarchy = isDefaultHierarchyReset
        ? []
        : reorderSections.map(sec => {
            const catDishIds = [];
            const subcategories = (sec.subcategories || []).map(sub => {
              const subDishIds = [];
              (sub.items || []).forEach(dish => {
                const id = dish._id ? String(dish._id) : (dish.id ? String(dish.id) : '');
                if (id) {
                  if (!subDishIds.includes(id)) subDishIds.push(id);
                  if (!catDishIds.includes(id)) catDishIds.push(id);
                  if (!newDishOrder.includes(id)) newDishOrder.push(id);
                }
              });
              return { title: sub.title || 'General Items', dishIds: subDishIds };
            }).filter(sc => sc.dishIds.length > 0);
            return {
              category: sec.category,
              subcategories,
              dishIds: catDishIds
            };
          }).filter(cat => cat.dishIds.length > 0);

      if (isDefaultHierarchyReset) {
        reorderSections.forEach(cat => {
          (cat.subcategories || []).forEach(sub => {
            (sub.items || []).forEach(dish => {
              const id = dish._id ? String(dish._id) : (dish.id ? String(dish.id) : '');
              if (id && !newDishOrder.includes(id)) newDishOrder.push(id);
            });
          });
        });
      }

      const updatedSubFunctions = (draftSubFunctions || currentEvent.subFunctions || []).map(sf => {
        if (sf.id === selectedSub.id) {
          return {
            ...sf,
            categoryOrder: isDefaultHierarchyReset ? [] : newCategoryOrder,
            dishOrder: isDefaultHierarchyReset ? [] : newDishOrder,
            menuHierarchy: newMenuHierarchy
          };
        }
        return sf;
      });

      setDraftSubFunctions(updatedSubFunctions);
      setIsDirty(true);

      const updatedEvent = {
        ...currentEvent,
        menuNotes: eventMenuNotes !== undefined ? eventMenuNotes : currentEvent.menuNotes,
        subFunctions: updatedSubFunctions
      };
      await updateEvent(updatedEvent);
      setTimeout(() => refreshEventTotals(selectedEventId), 50);

      setReorderToast('Menu hierarchy saved to database!');
      setTimeout(() => {
        setIsReorderModalOpen(false);
        setReorderToast('');
      }, 1000);
    } catch (err) {
      console.error('Failed to save menu order:', err);
      setReorderToast('Failed to save order: ' + (err.message || 'Unknown error'));
    } finally {
      setReorderSaving(false);
    }
  };

  const handleCloneConfig = () => {
    if (!isEditable || !selectedEventId || !cloneSourceId) return;
    const sourceEvent = events.find(e => e.id === cloneSourceId);
    if (!sourceEvent) return;

    setDraftSubFunctions(prev => {
      return prev.map((sf, idx) => {
        const sourceSub = sourceEvent.subFunctions[idx] || sourceEvent.subFunctions[0];
        return {
          ...sf,
          menuItems: sourceSub ? [...sourceSub.menuItems] : [],
          clientNotes: sourceSub?.clientNotes || sf.clientNotes || ''
        };
      });
    });

    setCloneSourceId('');
    alert(`Menu configurations cloned successfully from ${sourceEvent.id}! Click "Save Menu" to commit.`);
  };

  // Check if dish has conflicts with active directives
  const getDishConflict = (dish) => {
    if (!selectedSub?.clientNotes) return null;
    const notes = selectedSub.clientNotes;
    const dishNameLower = dish.name.toLowerCase();

    for (const directive of OPERATIONAL_DIRECTIVES) {
      if (directive.conflictKeywords && notes.includes(directive.tag)) {
        const hasConflict = directive.conflictKeywords.some(kw => dishNameLower.includes(kw));
        if (hasConflict) {
          return `Violates ${directive.shortLabel}`;
        }
      }
    }
    return null;
  };

  // Historical Learned Portion Insights
  const getHistoricalPortionHint = (dish) => {
    const name = dish.name.toLowerCase();
    const cat = (dish.category || '').toLowerCase();
    if (name.includes('biryani') || name.includes('rice') || name.includes('pulav') || name.includes('bath')) {
      return '~115g/Pax';
    }
    if (name.includes('naan') || name.includes('roti') || name.includes('kulcha') || name.includes('poori')) {
      return '~1.6 pcs/Pax';
    }
    if (cat.includes('dessert') || name.includes('payasa') || name.includes('holige') || name.includes('sweet')) {
      return '~95g/Pax';
    }
    if (cat.includes('appetizer') || name.includes('bonda') || name.includes('bajji') || name.includes('tikki') || name.includes('paneer')) {
      return '~1.4 pcs/Pax';
    }
    if (cat.includes('beverage') || name.includes('juice') || name.includes('shake') || name.includes('mocktail')) {
      return '~180ml/Pax';
    }
    return null;
  };

  const matchesMealCategory = (dish, mealCat) => {
    if (!mealCat || mealCat === 'All') return true;
    if (dish.mealCategory && dish.mealCategory.toLowerCase() === mealCat.toLowerCase()) return true;
    const name = (dish.name || '').toLowerCase();
    const sub = (dish.subCategory || '').toLowerCase();
    const cat = (dish.category || '').toLowerCase();

    if (mealCat === 'Breakfast') {
      return name.includes('idli') || name.includes('dosa') || name.includes('vada') || name.includes('upma') ||
        name.includes('pongal') || name.includes('bath') || name.includes('sheera') || name.includes('coffee') ||
        name.includes('tea') || name.includes('poori') || name.includes('kesari') || name.includes('tiffin') ||
        sub.includes('breakfast') || sub.includes('tiffin');
    }
    if (mealCat === 'Lunch') {
      return name.includes('rice') || name.includes('sambar') || name.includes('rasam') || name.includes('palya') ||
        name.includes('kootu') || name.includes('majjige') || name.includes('huli') || name.includes('curd') ||
        name.includes('payasa') || name.includes('holige') || name.includes('thali') || name.includes('chitranna') ||
        name.includes('bisi bele') || cat.includes('south indian') || sub.includes('traditional');
    }
    if (mealCat === 'Dinner') {
      return name.includes('roti') || name.includes('naan') || name.includes('kulcha') || name.includes('biryani') ||
        name.includes('paneer') || name.includes('dal') || name.includes('pulao') || name.includes('paratha') ||
        name.includes('kurma') || name.includes('gravy') || cat.includes('north indian') || cat.includes('global');
    }
    if (mealCat === 'Snacks') {
      return name.includes('chaat') || name.includes('samosa') || name.includes('cutlet') || name.includes('pakoda') ||
        name.includes('bajji') || name.includes('bonda') || name.includes('kachori') || name.includes('puff') ||
        name.includes('mocktail') || name.includes('juice') || name.includes('shake') || name.includes('ice cream') ||
        cat.includes('appetizer') || cat.includes('beverage') || cat.includes('dessert');
    }
    return true;
  };

// Master Dining Course Order based on Master Menu Categories
const getDiningOrderIndex = (catName, menuCats = []) => {
  if (!catName) return 999;
  const lower = catName.toLowerCase().trim();
  // 1. Look up in dynamic menuCategories from DB
  const found = (menuCats || []).find(c => c && c.name && c.name.toLowerCase().trim() === lower);
  if (found && typeof found.displayOrder === 'number') {
    return found.displayOrder;
  }
  // 2. Look up in MASTER_MENU_CATEGORIES
  const masterIdx = MASTER_MENU_CATEGORIES.findIndex(m => m.toLowerCase().trim() === lower);
  if (masterIdx !== -1) return masterIdx + 1;

  return 500;
};

  const availableMealCategories = useMemo(() => {
    return ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
  }, []);

  const effectiveLiveStations = useMemo(() => {
    if (Array.isArray(liveStationCategories) && liveStationCategories.length > 0) {
      return liveStationCategories;
    }
    return LIVE_STATION_CATEGORIES.map((name, idx) => ({
      id: `ls_${idx + 1}`,
      name,
      type: 'LIVE_STATION',
      displayOrder: idx + 1
    }));
  }, [liveStationCategories]);

  // Available unique categories (Sorted according to dining order and standard 18-tier hierarchy)
  const dynamicCategories = useMemo(() => {
    if (!Array.isArray(dishes)) return [];
    const unique = Array.from(new Set(dishes.map(d => d.category).filter(Boolean)));
    return unique.sort((a, b) => {
      const idxA = getCategoryHierarchyRank(a, selectedSub?.categoryOrder);
      const idxB = getCategoryHierarchyRank(b, selectedSub?.categoryOrder);
      if (idxA !== idxB) return idxA - idxB;
      return a.localeCompare(b);
    });
  }, [dishes, selectedSub?.categoryOrder, menuCategories]);

  const displayedCategories = selectedCategoryTab === 'All'
    ? dynamicCategories
    : dynamicCategories.filter(cat => cat === selectedCategoryTab);

  if (currentRole === 'Accountant' || currentRole.includes('Store') || currentRole.includes('Storage')) {
    return (
      <div className="glass-card" style={{ textAlign: 'center', padding: '3rem', marginTop: '2rem' }}>
        <ShieldAlert size={64} style={{ color: 'var(--color-danger)', marginBottom: '1rem' }} />
        <h2 style={{ marginBottom: '0.5rem' }}>Access Restricted</h2>
        <p style={{ color: 'var(--text-secondary)' }}>
          Operational menu planning details are restricted for this role. Please log in as an Admin, HR, or Sales Executive.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="gradient-text" style={{ fontSize: '2.2rem', marginBottom: '0.25rem' }}>Menu Planning & Client Instructions</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Map dishes to sub-functions, apply 4 core event archetypes, and enforce strict dietary directives.</p>
        </div>
        {isEditable && currentEvent && (
          <button 
            className="btn btn-primary" 
            onClick={handleSaveMenu} 
            disabled={saving}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.25rem', fontWeight: 600 }}
          >
            <Save size={18} />
            {saving ? 'Saving Changes...' : 'Save Menu & Instructions'}
          </button>
        )}
      </div>

      <div className="responsive-grid two-cols-right-heavy">
        
        {/* Left Column: Event & Archetype Selection */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          {/* Active Event Selector */}
          <div className="glass-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1rem', margin: 0 }}>Active Parent Event</h3>
              {isDirty && (
                <span className="badge badge-warning" style={{ fontSize: '0.7rem' }}>Unsaved Changes</span>
              )}
            </div>

            {/* Parent Event Search Box */}
            <div className="form-group" style={{ marginBottom: '0.6rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'rgba(255, 255, 255, 0.65)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.35rem 0.6rem' }}>
                <Search size={14} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                <input
                  type="text"
                  placeholder="Filter parent events (ID, Client, Type, Date)..."
                  value={parentEventSearch}
                  onChange={e => setParentEventSearch(e.target.value)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: 'var(--text-primary)',
                    fontSize: '0.8rem',
                    width: '100%'
                  }}
                />
                {parentEventSearch && (
                  <button
                    type="button"
                    onClick={() => setParentEventSearch('')}
                    style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: 0 }}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Select Event ID File ({filteredParentEvents.length})</label>
              <select className="form-select" value={selectedEventId} onChange={e => setSelectedEventId(e.target.value)}>
                {filteredParentEvents.map(e => (
                  <option key={e.id} value={e.id}>{e.id} - {e.customer?.name} ({e.eventType} · {e.date})</option>
                ))}
              </select>
            </div>

            {currentEvent && (
              <div className="form-group" style={{ marginTop: '0.65rem' }}>
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 600 }}>
                  <MessageSquare size={13} style={{ color: 'var(--color-primary)' }} />
                  <span>Event-Wide Kitchen & Service Instructions</span>
                </label>
                <textarea
                  className="form-input"
                  rows={2}
                  placeholder="Directives for entire event (e.g., 'VIP guest arrival at 11 AM, no plastic bottles, ensure pure ghee sweets')..."
                  value={eventMenuNotes}
                  onChange={e => {
                    setEventMenuNotes(e.target.value);
                    setIsDirty(true);
                  }}
                  disabled={!isEditable}
                  style={{
                    fontSize: '0.82rem',
                    lineHeight: '1.4',
                    background: 'rgba(255, 255, 255, 0.75)',
                    color: '#000000',
                    fontWeight: 600,
                    border: '1px solid rgba(0,0,0,0.18)',
                    borderRadius: '8px',
                    padding: '0.5rem 0.7rem'
                  }}
                />
              </div>
            )}
            
            {currentEvent && (
              <div className="form-group" style={{ marginTop: '0.65rem' }}>
                <label className="form-label">Select Sub-Function Course Instance</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  {draftSubFunctions?.map(sf => (
                    <button
                      key={sf.id}
                      onClick={() => setSelectedSubId(sf.id)}
                      className={`btn btn-secondary ${selectedSubId === sf.id ? 'active' : ''}`}
                      style={{
                        justifyContent: 'space-between',
                        background: selectedSubId === sf.id ? 'rgba(156, 21, 25, 0.08)' : 'rgba(255,255,255,0.02)',
                        borderColor: selectedSubId === sf.id ? 'var(--color-primary)' : 'var(--border-color)',
                        color: selectedSubId === sf.id ? 'var(--color-primary)' : 'var(--text-primary)',
                        padding: '0.6rem 0.85rem'
                      }}
                    >
                      <div style={{ textAlign: 'left' }}>
                        <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{sf.name}</div>
                        {sf.clientNotes && (
                          <div style={{ fontSize: '0.72rem', color: '#000000', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                            <MessageSquare size={10} /> Has Directives / Notes
                          </div>
                        )}
                      </div>
                      <span className="badge badge-info">
                        {sf.guestCount} Pax{sf.pricePerPlate !== undefined && sf.pricePerPlate !== null && sf.pricePerPlate !== '' ? ` · ₹${sf.pricePerPlate}` : ''}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 4 Core Event Archetypes (Master Intelligence Presets) */}
          {isEditable && selectedSub && (
            <div className="glass-card" style={{ background: 'rgba(156, 21, 25, 0.06)', border: '1px solid rgba(255, 255, 255, 0.4)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <h3 style={{ fontSize: '0.95rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Award size={16} className="accent-text" />
                  <span>4 Event Archetypes (Presets)</span>
                </h3>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>K R Ananth Mayia Since 1953</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {EVENT_ARCHETYPES.map(arc => (
                  <div 
                    key={arc.id}
                    style={{
                      padding: '0.6rem 0.75rem',
                      background: 'rgba(255, 255, 255, 0.65)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.35rem'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.82rem', color: arc.badgeColor }}>
                        {arc.title}
                      </span>
                      <span style={{ fontSize: '0.68rem', padding: '0.1rem 0.4rem', borderRadius: '6px', background: `${arc.badgeColor}22`, color: arc.badgeColor, fontWeight: 600 }}>
                        {arc.paxRange}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.3 }}>
                      {arc.desc}
                    </p>
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      style={{ marginTop: '0.2rem', fontSize: '0.72rem', padding: '0.25rem 0.5rem', justifyContent: 'center' }}
                      onClick={() => applyArchetype(arc)}
                    >
                      <span>Load Archetype ({arc.items.length} Items)</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Historical Duplication Widget */}
          {isEditable && currentEvent && (
            <div className="glass-card" style={{ background: 'rgba(156, 21, 25, 0.04)', border: '1px solid rgba(156, 21, 25, 0.08)' }}>
              <h3 style={{ fontSize: '0.95rem', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <ClipboardCopy size={16} className="accent-text" />
                <span>Clone Event Menu Template</span>
              </h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
                Copy the entire menu allocation config from a past completed or active Event ID.
              </p>
              
              <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                <select className="form-select" value={cloneSourceId} onChange={e => setCloneSourceId(e.target.value)} style={{ fontSize: '0.82rem' }}>
                  <option value="">Choose past event to clone...</option>
                  {events.filter(e => e.id !== selectedEventId).map(e => (
                    <option key={e.id} value={e.id}>{e.id} - {e.customer?.name}</option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                className="btn btn-secondary btn-small"
                style={{ width: '100%', justifyContent: 'center' }}
                disabled={!cloneSourceId}
                onClick={handleCloneConfig}
              >
                <span>Duplicate Menu Plan</span>
                <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Menu Builder & Constraint Directives */}
        <div className="glass-card">
          {selectedSub ? (
            <div>
              {/* Header with Search */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <h2 style={{ fontSize: '1.25rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Utensils size={20} className="accent-text" />
                    <span>Menu Board: {selectedSub.name}</span>
                  </h2>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0 0' }}>
                    Selected dishes: <strong>{selectedSub.menuItems.length}</strong> | Headcount: <strong>{selectedSub.guestCount} Pax</strong>
                  </p>
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <div style={{ position: 'relative', width: '200px' }}>
                    <Search size={14} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Search dishes..."
                      value={dishSearchTerm}
                      onChange={e => setDishSearchTerm(e.target.value)}
                      style={{ paddingLeft: '2rem', paddingRight: dishSearchTerm ? '1.8rem' : '0.6rem', fontSize: '0.8rem', padding: '0.35rem 0.6rem 0.35rem 2rem' }}
                    />
                    {dishSearchTerm && (
                      <button
                        type="button"
                        onClick={() => setDishSearchTerm('')}
                        style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', padding: 0 }}
                        title="Clear dish search"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                  <span className="badge badge-info">{selectedSub.date || currentEvent.date}</span>
                  {selectedSub && (selectedSub.menuItems?.length || 0) > 0 && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={handleOpenReorderModal}
                      style={{
                        fontSize: '0.78rem',
                        padding: '0.35rem 0.75rem',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        backgroundColor: '#f8fafc',
                        borderColor: '#cbd5e1',
                        color: '#0f172a'
                      }}
                      title="Arrange menu categories, subcategories, and dishes order for PDFs & print"
                    >
                      <ArrowUpDown size={14} /> Arrange Menu Hierarchy ({selectedSub.menuItems?.length || 0})
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    onClick={() => setIsMenuPdfModalOpen(true)}
                    style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <Download size={14} /> Export Menu PDF
                  </button>
                </div>
              </div>

              {/* Session Independent Headcount, Timing & Rate Parameters */}
              <div style={{
                background: 'rgba(253, 248, 237, 0.95)',
                border: '1px solid rgba(210, 180, 130, 0.55)',
                borderRadius: '12px',
                padding: '0.85rem 1rem',
                marginBottom: '1rem',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.85rem',
                alignItems: 'flex-start'
              }}>
                {(() => {
                  const savedSub = currentEvent?.subFunctions?.find(sf => sf.id === selectedSub?.id);
                  const isSessionDirty = Boolean(
                    selectedSub && savedSub && (
                      Number(selectedSub.guestCount) !== Number(savedSub.guestCount) ||
                      (selectedSub.pricePerPlate !== undefined && selectedSub.pricePerPlate !== (savedSub.pricePerPlate ?? '')) ||
                      (selectedSub.date || '') !== (savedSub.date || '') ||
                      (selectedSub.servingType || selectedSub.serviceStyle || 'Buffet') !== (savedSub.servingType || savedSub.serviceStyle || 'Buffet') ||
                      (selectedSub.startTime || '') !== (savedSub.startTime || savedSub.time || '') ||
                      (selectedSub.endTime || '') !== (savedSub.endTime || '')
                    )
                  );
                  return (
                    <div style={{ flex: '1 1 280px', minWidth: '260px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                        <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-primary)', display: 'block', margin: 0 }}>
                          Session Headcount (PAX)
                        </label>
                        {isSessionDirty && (
                          <span style={{ fontSize: '0.65rem', background: '#FEF3C7', color: '#92400E', padding: '0.1rem 0.4rem', borderRadius: '4px', fontWeight: 700 }}>
                            Unsaved Changes
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                        <input
                          type="number"
                          min="1"
                          className="form-input"
                          value={selectedSub.guestCount}
                          onChange={e => handleUpdateSelectedSubField('guestCount', Math.max(1, parseInt(e.target.value, 10) || 0))}
                          disabled={!isEditable || savingPax}
                          style={{
                            fontSize: '0.85rem',
                            padding: '0.35rem 0.55rem',
                            fontWeight: 700,
                            width: '95px',
                            borderColor: isSessionDirty ? '#F59E0B' : undefined
                          }}
                        />
                        <button
                          type="button"
                          className="btn btn-primary btn-small"
                          onClick={handleSavePax}
                          disabled={!isEditable || savingPax || !isSessionDirty}
                          title="Save Pax, Rate, Date & Serving Style without submitting full menu"
                          style={{
                            padding: '0.38rem 0.65rem',
                            fontSize: '0.74rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            whiteSpace: 'nowrap',
                            background: isSessionDirty ? 'var(--color-primary)' : 'rgba(0,0,0,0.12)',
                            color: isSessionDirty ? '#fff' : 'var(--text-secondary)',
                            cursor: (!isEditable || savingPax || !isSessionDirty) ? 'not-allowed' : 'pointer',
                            flexShrink: 0
                          }}
                        >
                          {savingPax ? (
                            <>
                              <Loader2 size={13} className="spinner" />
                              <span>Saving...</span>
                            </>
                          ) : (
                            <>
                              <Save size={13} />
                              <span>Save Session Details</span>
                            </>
                          )}
                        </button>
                      </div>
                      {paxSaveSuccess && (
                        <div style={{ fontSize: '0.68rem', color: '#047857', fontWeight: 600, marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                          <CheckCircle2 size={11} /> {paxSaveSuccess}
                        </div>
                      )}
                      {paxSaveError && (
                        <div style={{ fontSize: '0.68rem', color: '#DC2626', fontWeight: 600, marginTop: '0.25rem' }}>
                          {paxSaveError}
                        </div>
                      )}
                    </div>
                  );
                })()}
                <div style={{ flex: '1 1 140px', minWidth: '130px', maxWidth: '170px' }}>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-primary)', display: 'block', marginBottom: '0.3rem' }}>
                    Session Rate (₹/plate)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="10"
                    placeholder="Enter ₹/plate"
                    className="form-input"
                    value={selectedSub.pricePerPlate !== undefined && selectedSub.pricePerPlate !== null ? selectedSub.pricePerPlate : ''}
                    onChange={e => handleUpdateSelectedSubField('pricePerPlate', e.target.value === '' ? '' : (parseFloat(e.target.value) || 0))}
                    disabled={!isEditable}
                    style={{ fontSize: '0.85rem', padding: '0.35rem 0.55rem', fontWeight: 700, width: '100%' }}
                  />
                </div>
                <div style={{ flex: '1 1 140px', minWidth: '130px', maxWidth: '170px' }}>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-primary)', display: 'block', marginBottom: '0.3rem' }}>
                    Session Date
                  </label>
                  <input
                    type="date"
                    className="form-input"
                    value={selectedSub.date || currentEvent.date || ''}
                    onChange={e => handleUpdateSelectedSubField('date', e.target.value)}
                    disabled={!isEditable}
                    style={{ fontSize: '0.82rem', padding: '0.35rem 0.55rem', width: '100%' }}
                  />
                </div>
                <div style={{ flex: '1 1 150px', minWidth: '140px', maxWidth: '180px' }}>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-primary)', display: 'block', marginBottom: '0.3rem' }}>
                    Serving Style
                  </label>
                  <select
                    className="form-input"
                    value={selectedSub.servingType || selectedSub.serviceStyle || 'Buffet'}
                    onChange={e => {
                      const val = e.target.value;
                      handleUpdateSelectedSubField('servingType', val);
                      handleUpdateSelectedSubField('serviceStyle', val);
                    }}
                    disabled={!isEditable}
                    style={{ fontSize: '0.82rem', padding: '0.35rem 0.55rem', width: '100%', fontWeight: 600 }}
                  >
                    <option value="Buffet">Buffet</option>
                    <option value="Plantain Leaf">Plantain Leaf (Planten)</option>
                    <option value="VIP Table Service">VIP Table Service</option>
                  </select>
                </div>
                <div style={{ flex: '1 1 110px', minWidth: '110px', maxWidth: '140px' }}>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-primary)', display: 'block', marginBottom: '0.3rem' }}>
                    Start Time
                  </label>
                  <input
                    type="time"
                    className="form-input"
                    value={selectedSub.startTime || selectedSub.time || ''}
                    onChange={e => {
                      handleUpdateSelectedSubField('startTime', e.target.value);
                      handleUpdateSelectedSubField('time', e.target.value);
                    }}
                    disabled={!isEditable}
                    style={{ fontSize: '0.82rem', padding: '0.35rem 0.55rem', width: '100%' }}
                  />
                </div>
                <div style={{ flex: '1 1 110px', minWidth: '110px', maxWidth: '140px' }}>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-primary)', display: 'block', marginBottom: '0.3rem' }}>
                    End Time
                  </label>
                  <input
                    type="time"
                    className="form-input"
                    value={selectedSub.endTime || ''}
                    onChange={e => handleUpdateSelectedSubField('endTime', e.target.value)}
                    disabled={!isEditable}
                    style={{ fontSize: '0.82rem', padding: '0.35rem 0.55rem', width: '100%' }}
                  />
                </div>
              </div>

              {/* Sri Mayyia Operational Directives & Rule Engine Box */}
              <div style={{
                background: 'rgba(255, 255, 255, 0.6)',
                border: '1.5px solid rgba(156, 21, 25, 0.18)',
                borderRadius: '12px',
                padding: '1rem',
                marginBottom: '1.25rem',
                boxShadow: '0 4px 12px rgba(0,0,0,0.03)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.68rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 800, color: '#000000', fontSize: '0.95rem' }}>
                    <ShieldCheck size={19} style={{ color: '#9C1519' }} />
                    <span>Operational Rules & Dietary Directives Engine</span>
                  </div>
                  <span style={{ fontSize: '0.75rem', color: '#000000', fontWeight: 600 }}>
                    1-Click K R Ananth Mayia Quality Directives & Kitchen Safeguards
                  </span>
                </div>

                {/* 6 Rapid Constraint Toggles */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.55rem', marginBottom: '0.85rem' }}>
                  {OPERATIONAL_DIRECTIVES.map(dir => {
                    const isActive = (selectedSub.clientNotes || '').includes(dir.tag);
                    return (
                      <button
                        key={dir.id}
                        type="button"
                        onClick={() => toggleDirective(dir)}
                        style={{
                          textAlign: 'left',
                          padding: '0.5rem 0.7rem',
                          borderRadius: '8px',
                          border: isActive ? '1.5px solid #9C1519' : '1px solid rgba(0,0,0,0.12)',
                          background: isActive ? 'rgba(210, 172, 103, 0.2)' : '#FFFFFF',
                          color: '#000000',
                          cursor: isEditable ? 'pointer' : 'default',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.25rem',
                          transition: 'all 0.15s ease',
                          boxShadow: isActive ? '0 2px 6px rgba(156,21,25,0.1)' : 'none'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#000000' }}>
                            {dir.title}
                          </span>
                          {isActive && (
                            <span style={{ fontSize: '0.62rem', padding: '0.1rem 0.35rem', borderRadius: '4px', background: '#9C1519', color: '#FFFFFF', fontWeight: 700 }}>
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <span style={{ fontSize: '0.72rem', color: '#000000', lineHeight: 1.25, fontWeight: 500 }}>
                          {dir.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Freeform Client Notes & Quick Tags */}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.35rem' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#000000' }}>
                      Quick Tags & Kitchen Custom Instructions:
                    </span>
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                      {quickTags.map((tag, idx) => {
                        const isTagActive = (selectedSub.clientNotes || '').includes(tag.text);
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleAddQuickTag(tag.text)}
                            style={{
                              padding: '0.2rem 0.5rem',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              borderRadius: '6px',
                              background: isTagActive ? 'rgba(156, 21, 25, 0.15)' : '#FFFFFF',
                              border: isTagActive ? '1.5px solid #9C1519' : '1px solid rgba(0,0,0,0.18)',
                              color: '#000000',
                              cursor: 'pointer'
                            }}
                          >
                            {tag.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <textarea
                    className="form-input"
                    rows={2}
                    placeholder="Type client custom instructions (e.g. 'Less spicy rasam for elders counter', '50 Pax separate Jain counter', 'Serve welcome mocktails chilled on arrival')..."
                    value={selectedSub.clientNotes || ''}
                    onChange={e => handleUpdateSubNotes(e.target.value)}
                    disabled={!isEditable}
                    style={{
                      width: '100%',
                      fontSize: '0.85rem',
                      lineHeight: '1.45',
                      background: 'rgba(255, 255, 255, 0.65)',
                      color: '#000000',
                      fontWeight: 600,
                      border: '1px solid rgba(0,0,0,0.2)',
                      borderRadius: '8px',
                      padding: '0.6rem 0.8rem'
                    }}
                  />
                </div>
              </div>

              {/* Live Station Counters Selection (46 Live Station Categories) */}
              <div style={{ marginBottom: '1rem', padding: '0.65rem 0.85rem', background: 'rgba(255, 255, 255, 0.7)', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Flame size={14} style={{ color: '#ea580c' }} />
                    <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#000000', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Live Station Counters ({effectiveLiveStations.length} Available)
                    </span>
                    {(selectedSub.liveStations || []).length > 0 && (
                      <span style={{ background: '#ea580c', color: '#fff', fontSize: '0.65rem', padding: '0.1rem 0.4rem', borderRadius: '10px', fontWeight: 700 }}>
                        {(selectedSub.liveStations || []).length} Selected
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                    Dedicated live counters &amp; interactive stalls (managed distinctly from dishes)
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', maxHeight: '110px', overflowY: 'auto', padding: '0.2rem 0' }}>
                  {effectiveLiveStations.map(station => {
                    const isSelected = (selectedSub.liveStations || []).includes(station.name);
                    return (
                      <button
                        key={station.id || station.name}
                        type="button"
                        onClick={() => toggleLiveStation(station.name)}
                        className={`btn btn-small ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                        style={{
                          fontSize: '0.72rem',
                          padding: '0.2rem 0.55rem',
                          borderRadius: '16px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          background: isSelected ? '#ea580c' : 'rgba(255,255,255,0.85)',
                          color: isSelected ? '#FFFFFF' : '#000000',
                          border: isSelected ? '1px solid #ea580c' : '1px solid var(--border-color)',
                          fontWeight: isSelected ? 700 : 500,
                          cursor: isEditable ? 'pointer' : 'default'
                        }}
                      >
                        {isSelected && <Check size={12} />}
                        <span>{station.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Meal Category Filter Pills (Breakfast, Lunch, Dinner, Snacks) */}
              <div style={{ marginBottom: '1rem', padding: '0.65rem 0.85rem', background: 'rgba(255, 255, 255, 0.7)', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.4rem' }}>
                  Meal Type Filter:
                </div>
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => setSelectedMealCategory('All')}
                    className={`btn btn-small ${selectedMealCategory === 'All' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ fontSize: '0.75rem', padding: '0.2rem 0.65rem', borderRadius: '16px' }}
                  >
                    All Meals
                  </button>
                  {availableMealCategories.map(meal => (
                    <button
                      key={meal}
                      type="button"
                      onClick={() => setSelectedMealCategory(meal)}
                      className={`btn btn-small ${selectedMealCategory === meal ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ fontSize: '0.75rem', padding: '0.2rem 0.65rem', borderRadius: '16px' }}
                    >
                      {meal}
                    </button>
                  ))}
                </div>
              </div>

              {/* 8 Food Category Filter Pills */}
              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryTab('All')}
                    className={`btn btn-small ${selectedCategoryTab === 'All' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ fontSize: '0.75rem', padding: '0.2rem 0.55rem', borderRadius: '16px' }}
                  >
                    All Categories ({dishes.length})
                  </button>
                  {dynamicCategories.map(cat => {
                    const catDishes = dishes.filter(d => (d.category || '').toLowerCase() === cat.toLowerCase() && matchesMealCategory(d, selectedMealCategory));
                    const catCount = catDishes.length;
                    const catSelectedCount = selectedSub.menuItems.filter(id => catDishes.some(d => d.id === id)).length;
                    if (catCount === 0) return null;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategoryTab(cat)}
                        className={`btn btn-small ${selectedCategoryTab === cat ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ fontSize: '0.75rem', padding: '0.2rem 0.55rem', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                      >
                        <span>{cat}</span>
                        {catSelectedCount > 0 && (
                          <span style={{ background: '#22c55e', color: '#fff', fontSize: '0.62rem', padding: '0.05rem 0.3rem', borderRadius: '8px', fontWeight: 700 }}>
                            {catSelectedCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Categorized Dishes Rendering */}
              {displayedCategories.map(cat => {
                const term = (dishSearchTerm || '').trim().toLowerCase();
                const catDishes = dishes
                  .filter(d => {
                    const matchesCat = (d.category || '').toLowerCase() === cat.toLowerCase();
                    const matchesMeal = matchesMealCategory(d, selectedMealCategory);
                    const matchesSearch = !term || 
                      d.name.toLowerCase().includes(term) || 
                      (d.dishNumber && String(d.dishNumber).toLowerCase().includes(term)) ||
                      (d.subCategory && d.subCategory.toLowerCase().includes(term)) ||
                      (d.cuisine && d.cuisine.toLowerCase().includes(term));
                    return matchesCat && matchesMeal && matchesSearch;
                  })
                  .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

                if (catDishes.length === 0) {
                  if (selectedCategoryTab === cat) {
                    return (
                      <div key={cat} style={{ marginBottom: '1.75rem' }}>
                        <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#000000', marginBottom: '0.85rem', borderBottom: '1px solid rgba(147, 197, 253, 0.15)', paddingBottom: '0.4rem' }}>
                          <span>{cat}</span>
                        </h3>
                        <div style={{ padding: '2.5rem', textAlign: 'center', background: 'rgba(255, 255, 255, 0.4)', borderRadius: '10px', border: '1px dashed var(--border-color)', margin: '1rem 0' }}>
                          <Utensils size={36} style={{ color: 'var(--text-secondary)', opacity: 0.4, marginBottom: '0.5rem' }} />
                          <div style={{ fontWeight: 600, fontSize: '0.95rem', color: '#000000', marginBottom: '0.25rem' }}>No {cat} added yet.</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            Items added to MongoDB under category "{cat}" will automatically appear here.
                          </div>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }

                const selectedInCat = selectedSub.menuItems.filter(id => catDishes.some(d => d.id === id)).length;

                // Determine sub-grouping (Cuisine for Starters/Soups, subCategory for others)
                const isStartersCat = cat.toLowerCase().includes('starter');
                const isSoupsCat = cat.toLowerCase().includes('soup');

                let subGroups = [];

                if (isStartersCat) {
                  STARTER_CUISINES.forEach(c => {
                    const cDishes = sortMenuDishes(
                      catDishes.filter(d => `${d.cuisine || ''} ${d.subCategory || ''}`.toLowerCase().includes(c.toLowerCase())),
                      { customDishOrder: selectedSub?.dishOrder }
                    );
                    if (cDishes.length > 0) subGroups.push({ title: c, items: cDishes });
                  });
                  const unmatched = sortMenuDishes(
                    catDishes.filter(d => !STARTER_CUISINES.some(c => `${d.cuisine || ''} ${d.subCategory || ''}`.toLowerCase().includes(c.toLowerCase()))),
                    { customDishOrder: selectedSub?.dishOrder }
                  );
                  if (unmatched.length > 0) subGroups.push({ title: 'Other Starters', items: unmatched });
                } else if (isSoupsCat) {
                  SOUP_CUISINES.forEach(c => {
                    const cDishes = sortMenuDishes(
                      catDishes.filter(d => `${d.cuisine || ''} ${d.subCategory || ''}`.toLowerCase().includes(c.toLowerCase())),
                      { customDishOrder: selectedSub?.dishOrder }
                    );
                    if (cDishes.length > 0) subGroups.push({ title: c, items: cDishes });
                  });
                  const unmatched = sortMenuDishes(
                    catDishes.filter(d => !SOUP_CUISINES.some(c => `${d.cuisine || ''} ${d.subCategory || ''}`.toLowerCase().includes(c.toLowerCase()))),
                    { customDishOrder: selectedSub?.dishOrder }
                  );
                  if (unmatched.length > 0) subGroups.push({ title: 'Other Soups', items: unmatched });
                } else {
                  const subCategories = Array.from(new Set(catDishes.map(d => d.cuisine || d.subCategory || 'General Items'))).sort();
                  subGroups = subCategories.map(subCat => ({
                    title: subCat,
                    items: sortMenuDishes(
                      catDishes.filter(d => (d.cuisine || d.subCategory || 'General Items') === subCat),
                      { customDishOrder: selectedSub?.dishOrder }
                    )
                  }));
                }

                return (
                  <div key={cat} style={{ marginBottom: '1.75rem' }}>
                    <h3 style={{
                      fontSize: '1rem',
                      fontWeight: 700,
                      color: '#000000',
                      marginBottom: '0.85rem',
                      borderBottom: '1px solid rgba(147, 197, 253, 0.15)',
                      paddingBottom: '0.4rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}>
                      <span>{cat}</span>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: selectedInCat > 0 ? '#22c55e' : 'var(--text-secondary)' }}>
                        {selectedInCat} / {catDishes.length} selected
                      </span>
                    </h3>

                    {/* Subgroups (Cuisines or Subcategories) */}
                    {subGroups.map(group => {
                      return (
                        <div key={group.title} style={{ marginBottom: '1rem' }}>
                          {group.title !== 'General Items' && (
                            <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <span style={{ width: '4px', height: '4px', borderRadius: '50%', background: 'var(--color-primary)' }} />
                              <span>{group.title}</span>
                            </div>
                          )}

                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.65rem' }}>
                            {group.items.map(dish => {
                              const isSelected = selectedSub.menuItems.includes(dish.id);
                              const conflictWarning = getDishConflict(dish);
                              const dishNum = dish.dishNumber || (typeof dish.id === 'string' && dish.id.startsWith('DISH-') ? dish.id : null);

                              return (
                                <div
                                  key={dish.id}
                                  style={{
                                    padding: '0.65rem 0.85rem',
                                    border: isSelected 
                                      ? '1.5px solid var(--color-primary)' 
                                      : conflictWarning 
                                        ? '1px solid rgba(0,0,0,0.1)' 
                                        : '1px solid var(--border-color)',
                                    background: isSelected 
                                      ? 'rgba(156, 21, 25, 0.08)' 
                                      : conflictWarning
                                        ? 'rgba(0,0,0,0.1)'
                                        : 'rgba(255,255,255,0.02)',
                                    borderRadius: '8px',
                                    cursor: isEditable ? 'pointer' : 'default',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: '0.5rem',
                                    transition: 'all 0.15s ease'
                                  }}
                                  onClick={() => toggleDish(dish.id)}
                                >
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ fontWeight: 700, fontSize: '0.85rem', color: isSelected ? '#000000' : 'var(--text-primary)', lineHeight: '1.3' }}>
                                      {dishNum && (
                                        <span
                                          style={{
                                            fontFamily: 'monospace',
                                            fontWeight: 800,
                                            fontSize: '0.72rem',
                                            color: isSelected ? '#9C1519' : 'var(--color-primary)',
                                            background: isSelected ? 'rgba(156, 21, 25, 0.12)' : 'rgba(156, 21, 25, 0.08)',
                                            border: '1px solid rgba(156, 21, 25, 0.25)',
                                            padding: '0.08rem 0.35rem',
                                            borderRadius: '4px',
                                            marginRight: '0.45rem',
                                            display: 'inline-block',
                                            verticalAlign: 'middle',
                                            letterSpacing: '0.3px'
                                          }}
                                        >
                                          {dishNum}
                                        </span>
                                      )}
                                      <span style={{ verticalAlign: 'middle' }}>{dish.name}</span>
                                    </div>
                                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.2rem', display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
                                      <span>{companyProfile?.currency || '₹'} {dish.price}</span>
                                      {dish.dietary && dish.dietary[0] && (
                                        <span style={{ opacity: 0.7 }}>• {dish.dietary[0]}</span>
                                      )}
                                      {getHistoricalPortionHint(dish) && (
                                        <span style={{ color: '#000000', fontWeight: 600, background: 'rgba(156, 21, 25, 0.08)', padding: '0.05rem 0.3rem', borderRadius: '4px' }}>
                                          {getHistoricalPortionHint(dish)}
                                        </span>
                                      )}
                                      {conflictWarning && (
                                        <span style={{ color: '#000000', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.15rem' }}>
                                          {conflictWarning}
                                        </span>
                                      )}
                                    </div>
                                    {dish.instructions && (
                                      <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.3rem', fontStyle: 'italic', display: 'flex', alignItems: 'flex-start', gap: '0.25rem' }}>
                                        <span style={{ fontWeight: 600, color: 'var(--color-primary)', flexShrink: 0 }}>Instructions:</span>
                                        <span>{dish.instructions}</span>
                                      </div>
                                    )}
                                  </div>
                                  {isSelected && (
                                    <span style={{ color: 'var(--color-primary)', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                                      <CheckCircle size={16} />
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {/* No dishes match search */}
              {displayedCategories.every(cat => !dishes.some(d => d.category === cat && (!dishSearchTerm.trim() || d.name.toLowerCase().includes(dishSearchTerm.trim().toLowerCase()) || (d.dishNumber && String(d.dishNumber).toLowerCase().includes(dishSearchTerm.trim().toLowerCase())) || (d.subCategory && d.subCategory.toLowerCase().includes(dishSearchTerm.trim().toLowerCase())) || (d.cuisine && d.cuisine.toLowerCase().includes(dishSearchTerm.trim().toLowerCase()))))) && (
                <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  <p style={{ margin: '0 0 0.5rem 0' }}>No dishes found matching "{dishSearchTerm.trim()}".</p>
                  {dishSearchTerm.trim() && (
                    <button className="btn btn-secondary btn-small" onClick={() => setDishSearchTerm('')}>
                      Clear Search
                    </button>
                  )}
                </div>
              )}

            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-secondary)' }}>
              <HelpCircle size={48} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
              <p>Please select an Event sub-function instance from the sidebar to plan menu courses and apply K R Ananth Mayia event archetypes & dietary directives.</p>
            </div>
          )}
        </div>

      {/* Indian Style Occasion Menu PDF Selector Modal */}
      {isMenuPdfModalOpen && (
        <div className="modal-overlay">
          <div className="glass-card modal-content" style={{ maxWidth: '620px', width: '92%', padding: '1.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Award size={22} style={{ color: 'var(--color-primary)' }} />
                <div>
                  <h2 style={{ fontSize: '1.2rem', margin: 0, fontWeight: 800 }}>Download Indian Occasion Menu PDF</h2>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0 }}>Select a traditional K R Ananth Mayia occasion design template</p>
                </div>
              </div>
              <button type="button" onClick={() => setIsMenuPdfModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.2rem' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.85rem', marginBottom: '1.5rem' }}>
              {Object.values(MENU_OCCASION_TEMPLATES).map(tpl => {
                const isSelected = selectedTemplate === tpl.id;
                return (
                  <div
                    key={tpl.id}
                    onClick={() => setSelectedTemplate(tpl.id)}
                    style={{
                      padding: '1rem',
                      borderRadius: '12px',
                      border: isSelected ? `2px solid ${tpl.color}` : '1px solid rgba(0,0,0,0.12)',
                      background: isSelected ? tpl.bgTint : 'rgba(255, 255, 255, 0.8)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      boxShadow: isSelected ? `0 4px 14px ${tpl.color}33` : 'none'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 800, color: tpl.color, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        {tpl.badge}
                      </span>
                      {isSelected && <Check size={16} style={{ color: tpl.color }} />}
                    </div>
                    <div style={{ fontSize: '0.98rem', fontWeight: 800, color: '#000000', marginBottom: '0.3rem' }}>
                      {tpl.title}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      {tpl.description}
                    </div>
                  </div>
                );
              })}
            </div>

            {selectedSub && (
              <div style={{
                background: 'rgba(253, 248, 237, 0.95)',
                border: '1px solid rgba(210, 180, 130, 0.55)',
                borderRadius: '10px',
                padding: '0.75rem 1rem',
                marginBottom: '1rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.65rem'
              }}>
                <div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--color-primary)' }}>
                    Export Current Session: {selectedSub.name || 'Session'}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                    Date: <strong>{selectedSub.date || currentEvent?.date || 'N/A'}</strong> | Serving: <strong>{selectedSub.servingType || selectedSub.serviceStyle || 'Buffet'}</strong> | Pax: <strong>{selectedSub.guestCount || 0}</strong>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    onClick={() => handlePrintMenuPdf(selectedTemplate, false)}
                    style={{ fontSize: '0.78rem', padding: '0.3rem 0.65rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                    title="Print only this selected session PDF"
                  >
                    <Printer size={13} /> Print Session
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    onClick={() => {
                      handleDownloadMenuPdf(selectedTemplate, false);
                      setIsMenuPdfModalOpen(false);
                    }}
                    style={{ fontSize: '0.78rem', padding: '0.3rem 0.75rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                    title="Download only this selected session PDF with its specific date & serving style"
                  >
                    <Download size={13} /> Download Session PDF
                  </button>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.65rem', justifyContent: 'flex-end', flexWrap: 'wrap', borderTop: '1px solid var(--border-color)', paddingTop: '1rem', alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handlePrintMenuPdf(selectedTemplate, true)}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}
                title="Print all sessions in chronological order in a single document"
              >
                <Printer size={16} /> Print Full Menu ({draftSubFunctions?.length || 1} Sessions)
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  handleDownloadMenuPdf(selectedTemplate, true);
                  setIsMenuPdfModalOpen(false);
                }}
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.88rem', fontWeight: 700, padding: '0.65rem 1.4rem' }}
                title="Download single unified PDF containing all sessions in chronological order"
              >
                <Download size={16} /> Download Full Menu PDF ({draftSubFunctions?.length || 1} Sessions in Order)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Menu Hierarchy & Manual Ordering Modal */}
      {isReorderModalOpen && (
        <div className="modal-overlay" style={{ zIndex: 1050 }}>
          <div
            className="glass-card modal-content"
            style={{
              maxWidth: '820px',
              width: '94%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              padding: '1.5rem',
              overflow: 'hidden'
            }}
          >
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <ArrowUpDown size={22} style={{ color: 'var(--color-primary)' }} />
                <div>
                  <h2 style={{ fontSize: '1.25rem', margin: 0, fontWeight: 800 }}>
                    Arrange Menu Hierarchy & Presentation Order
                  </h2>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0.15rem 0 0 0' }}>
                    Session: <strong>{selectedSub?.name}</strong> ({reorderSections.reduce((acc, cat) => acc + (cat.items?.length || 0), 0)} items) — Controls the precise sequence across all printed PDFs and displays
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsReorderModalOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.2rem', color: 'var(--text-secondary)' }}
                title="Close"
              >
                <X size={20} />
              </button>
            </div>

            {/* Quick Actions & Status Banner */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem', flexWrap: 'wrap', background: 'rgba(248, 250, 252, 0.9)', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={handleResetToStandardHierarchy}
                  style={{ fontSize: '0.75rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                  title="Restore default course hierarchy"
                >
                  <Sparkles size={13} style={{ color: '#d97706' }} /> Reset to Default
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => setAllCategoriesCollapsed(false)}
                  style={{ fontSize: '0.74rem', padding: '0.28rem 0.55rem' }}
                >
                  Expand All
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => setAllCategoriesCollapsed(true)}
                  style={{ fontSize: '0.74rem', padding: '0.28rem 0.55rem' }}
                >
                  Collapse All
                </button>
                <button
                  type="button"
                  className={`btn btn-small ${reorderPreviewMode ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setReorderPreviewMode(prev => !prev)}
                  style={{ fontSize: '0.75rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                >
                  <Eye size={13} /> {reorderPreviewMode ? 'Back to Editor' : 'Preview Arrangement'}
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {reorderToast && (
                  <span className="badge badge-success" style={{ fontSize: '0.75rem', padding: '0.25rem 0.6rem' }}>
                    {reorderToast}
                  </span>
                )}
              </div>
            </div>

            {!reorderPreviewMode && (
              <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <GripVertical size={13} />
                <span>Drag and drop Categories, Subcategories, or Dishes to reorder or move dishes across categories, or use the quick arrows &amp; category selector.</span>
              </div>
            )}

            {/* Scrollable Body: Editor Tree OR Final PDF Arrangement Preview */}
            <div style={{ flex: 1, overflowY: 'auto', paddingRight: '0.4rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {reorderSections.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
                  <Utensils size={40} style={{ opacity: 0.3, marginBottom: '0.5rem' }} />
                  <p>No dishes currently in this session. Add dishes to rearrange their hierarchy.</p>
                </div>
              ) : reorderPreviewMode ? (
                <div style={{ border: '1px solid rgba(210, 180, 130, 0.7)', borderRadius: '10px', padding: '1.15rem', background: '#fffdf7' }}>
                  <div style={{ textAlign: 'center', borderBottom: '1px solid rgba(180, 145, 85, 0.45)', paddingBottom: '0.65rem', marginBottom: '0.9rem' }}>
                    <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--color-primary)' }}>
                      FINAL PDF MENU HIERARCHY PREVIEW — {selectedSub?.name?.toUpperCase()}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      {reorderSections.length} Categories • {reorderSections.reduce((s, c) => s + (c.items?.length || 0), 0)} Dishes (Exact Print Sequence)
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {reorderSections.map((sec, catIdx) => (
                      <div key={`prev-cat-${sec.category}-${catIdx}`} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.75rem 0.9rem' }}>
                        <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--color-primary)', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.35rem', marginBottom: '0.5rem' }}>
                          {catIdx + 1}. {sec.category} ({sec.items?.length || 0})
                        </div>
                        {(sec.subcategories || []).map((subcat, subIdx) => (
                          <div key={`prev-sub-${sec.category}-${subcat.title}-${subIdx}`} style={{ marginBottom: '0.45rem', paddingLeft: '0.5rem' }}>
                            {(sec.subcategories.length > 1 || (subcat.title && subcat.title !== 'General Items')) && (
                              <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569', marginBottom: '0.2rem' }}>
                                {subcat.title}
                              </div>
                            )}
                            <ol style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.8rem', color: '#1e293b', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.25rem 1.25rem' }}>
                              {(subcat.items || []).map((d, di) => (
                                <li key={`prev-dish-${d.id || d._id || di}`} style={{ fontWeight: 600 }}>
                                  {d.name}
                                </li>
                              ))}
                            </ol>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                reorderSections.map((sec, catIdx) => {
                  const isCollapsed = Boolean(collapsedCategories[sec.category]);
                  const catDropKey = `cat-${catIdx}`;
                  return (
                    <div
                      key={`reorder-cat-${sec.category || catIdx}`}
                      draggable
                      onDragStart={(e) => {
                        e.stopPropagation();
                        setDragPayload({ type: 'category', catIdx });
                      }}
                      onDragEnd={() => { setDragPayload(null); setDragOverKey(''); }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDragOverKey(catDropKey);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleReorderDrop({ type: 'category', catIdx });
                      }}
                      style={{
                        border: dragOverKey === catDropKey ? '2px dashed var(--color-primary)' : '1px solid #cbd5e1',
                        borderRadius: '8px',
                        background: '#ffffff',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                        overflow: 'hidden'
                      }}
                    >
                      {/* Category Header */}
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        background: '#f1f5f9',
                        padding: '0.55rem 0.85rem',
                        borderBottom: isCollapsed ? 'none' : '1px solid #e2e8f0',
                        cursor: 'grab'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <GripVertical size={15} style={{ color: '#64748b' }} />
                          <button
                            type="button"
                            onClick={() => toggleCategoryCollapse(sec.category)}
                            style={{ background: 'none', border: 'none', padding: '0.1rem', cursor: 'pointer', color: '#334155', display: 'flex', alignItems: 'center' }}
                            title={isCollapsed ? 'Expand Category' : 'Collapse Category'}
                          >
                            {isCollapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                          </button>
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '22px',
                            height: '22px',
                            borderRadius: '50%',
                            background: 'var(--color-primary)',
                            color: '#ffffff',
                            fontSize: '0.72rem',
                            fontWeight: 700
                          }}>
                            {catIdx + 1}
                          </span>
                          <strong style={{ fontSize: '0.9rem', color: '#0f172a' }}>{sec.category}</strong>
                          <span className="badge badge-info" style={{ fontSize: '0.7rem' }}>
                            {sec.items?.length || 0} {sec.items?.length === 1 ? 'dish' : 'dishes'}
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: '0.3rem' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            disabled={catIdx === 0}
                            onClick={() => moveCategory(catIdx, catIdx - 1)}
                            style={{ padding: '0.2rem 0.45rem', fontSize: '0.72rem' }}
                            title="Move Category Up"
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            disabled={catIdx === reorderSections.length - 1}
                            onClick={() => moveCategory(catIdx, catIdx + 1)}
                            style={{ padding: '0.2rem 0.45rem', fontSize: '0.72rem' }}
                            title="Move Category Down"
                          >
                            <ArrowDown size={13} />
                          </button>
                        </div>
                      </div>

                      {/* Subcategories */}
                      {!isCollapsed && (
                        <div style={{ padding: '0.6rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                          {(sec.subcategories || []).map((subcat, subIdx) => {
                            const subDropKey = `sub-${catIdx}-${subIdx}`;
                            return (
                              <div
                                key={`reorder-sub-${sec.category}-${subcat.title}-${subIdx}`}
                                draggable
                                onDragStart={(e) => {
                                  e.stopPropagation();
                                  setDragPayload({ type: 'subcategory', catIdx, subIdx });
                                }}
                                onDragEnd={() => { setDragPayload(null); setDragOverKey(''); }}
                                onDragOver={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setDragOverKey(subDropKey);
                                }}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  handleReorderDrop({ type: 'subcategory', catIdx, subIdx });
                                }}
                                style={{
                                  border: dragOverKey === subDropKey ? '2px dashed #3b82f6' : '1px solid #e2e8f0',
                                  borderRadius: '6px',
                                  background: '#fafafa',
                                  padding: '0.45rem 0.6rem'
                                }}
                              >
                                {/* Subcategory Row */}
                                <div style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  marginBottom: '0.4rem',
                                  paddingBottom: '0.3rem',
                                  borderBottom: '1px dashed #e2e8f0',
                                  cursor: 'grab'
                                }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                    <GripVertical size={13} style={{ color: '#94a3b8' }} />
                                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155' }}>
                                      {subcat.title}
                                    </span>
                                    <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                                      ({subcat.items?.length || 0})
                                    </span>
                                  </div>
                                  <div style={{ display: 'flex', gap: '0.25rem' }}>
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-small"
                                      disabled={subIdx === 0}
                                      onClick={() => moveSubcategory(catIdx, subIdx, subIdx - 1)}
                                      style={{ padding: '0.15rem 0.4rem', fontSize: '0.68rem' }}
                                      title="Move Subcategory Up"
                                    >
                                      <ArrowUp size={11} />
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-small"
                                      disabled={subIdx === (sec.subcategories.length - 1)}
                                      onClick={() => moveSubcategory(catIdx, subIdx, subIdx + 1)}
                                      style={{ padding: '0.15rem 0.4rem', fontSize: '0.68rem' }}
                                      title="Move Subcategory Down"
                                    >
                                      <ArrowDown size={11} />
                                    </button>
                                  </div>
                                </div>

                                {/* Individual Dishes inside Subcategory */}
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                                  {(subcat.items || []).map((dish, dishIdx) => {
                                    const isVeg = !dish.nonVeg && (!dish.dietary || !dish.dietary.includes('Non-Veg'));
                                    const isSig = dish.isSignature || dish.signature || (dish.dietary && dish.dietary.includes('Special Signature'));
                                    const dishDropKey = `dish-${catIdx}-${subIdx}-${dishIdx}`;
                                    return (
                                      <div
                                        key={`reorder-dish-${dish.id || dish._id || dishIdx}`}
                                        draggable
                                        onDragStart={(e) => {
                                          e.stopPropagation();
                                          setDragPayload({ type: 'dish', catIdx, subIdx, dishIdx });
                                        }}
                                        onDragEnd={() => { setDragPayload(null); setDragOverKey(''); }}
                                        onDragOver={(e) => {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          setDragOverKey(dishDropKey);
                                        }}
                                        onDrop={(e) => {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          handleReorderDrop({ type: 'dish', catIdx, subIdx, dishIdx });
                                        }}
                                        style={{
                                          display: 'flex',
                                          justifyContent: 'space-between',
                                          alignItems: 'center',
                                          flexWrap: 'wrap',
                                          gap: '0.4rem',
                                          background: '#ffffff',
                                          padding: '0.35rem 0.6rem',
                                          borderRadius: '5px',
                                          border: dragOverKey === dishDropKey ? '2px dashed var(--color-primary)' : '1px solid #f1f5f9',
                                          cursor: 'grab'
                                        }}
                                      >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: '160px', flex: 1 }}>
                                          <GripVertical size={12} style={{ color: '#94a3b8', flexShrink: 0 }} />
                                          <span style={{
                                            width: '10px',
                                            height: '10px',
                                            borderRadius: '2px',
                                            display: 'inline-block',
                                            flexShrink: 0,
                                            border: isVeg ? '2px solid #16a34a' : '2px solid #dc2626',
                                            position: 'relative'
                                          }}>
                                            <span style={{
                                              width: '4px',
                                              height: '4px',
                                              borderRadius: '50%',
                                              backgroundColor: isVeg ? '#16a34a' : '#dc2626',
                                              position: 'absolute',
                                              top: '50%',
                                              left: '50%',
                                              transform: 'translate(-50%, -50%)'
                                            }} />
                                          </span>
                                          <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#1e293b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            {dish.name}
                                          </span>
                                          {isSig && (
                                            <span className="badge badge-warning" style={{ fontSize: '0.65rem', padding: '0.1rem 0.35rem' }}>
                                              ★ Signature
                                            </span>
                                          )}
                                          {dish.dishNumber && (
                                            <span style={{ fontSize: '0.68rem', color: '#94a3b8', fontFamily: 'monospace' }}>
                                              [{dish.dishNumber}]
                                            </span>
                                          )}
                                        </div>
                                        <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
                                          {reorderSections.length > 1 && (
                                            <select
                                              value={catIdx}
                                              onChange={(e) => moveDishToTarget(catIdx, subIdx, dishIdx, parseInt(e.target.value, 10), 0, null)}
                                              title="Move dish to another category"
                                              style={{
                                                fontSize: '0.68rem',
                                                padding: '0.15rem 0.35rem',
                                                borderRadius: '4px',
                                                border: '1px solid #cbd5e1',
                                                background: '#f8fafc',
                                                color: '#334155',
                                                maxWidth: '130px'
                                              }}
                                            >
                                              {reorderSections.map((targetSec, tIdx) => (
                                                <option key={`move-opt-${targetSec.category}-${tIdx}`} value={tIdx}>
                                                  {tIdx === catIdx ? `In: ${targetSec.category}` : `Move -> ${targetSec.category}`}
                                                </option>
                                              ))}
                                            </select>
                                          )}
                                          <button
                                            type="button"
                                            className="btn btn-secondary btn-small"
                                            disabled={dishIdx === 0}
                                            onClick={() => moveDish(catIdx, subIdx, dishIdx, dishIdx - 1)}
                                            style={{ padding: '0.15rem 0.35rem', fontSize: '0.68rem' }}
                                            title="Move Dish Up"
                                          >
                                            <ArrowUp size={11} />
                                          </button>
                                          <button
                                            type="button"
                                            className="btn btn-secondary btn-small"
                                            disabled={dishIdx === (subcat.items.length - 1)}
                                            onClick={() => moveDish(catIdx, subIdx, dishIdx, dishIdx + 1)}
                                            style={{ padding: '0.15rem 0.35rem', fontSize: '0.68rem' }}
                                            title="Move Dish Down"
                                          >
                                            <ArrowDown size={11} />
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsReorderModalOpen(false)}
                  disabled={reorderSaving}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleResetToStandardHierarchy}
                  disabled={reorderSaving}
                >
                  Reset to Default
                </button>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSaveMenuOrder}
                disabled={reorderSaving || reorderSections.length === 0}
                style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, padding: '0.55rem 1.3rem' }}
              >
                {reorderSaving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
                {reorderSaving ? 'Saving Arrangement...' : 'Save Arrangement'}
              </button>
            </div>
          </div>
        </div>
      )}

      </div>
    </div>
  );
};

export default MenuPlanning;
