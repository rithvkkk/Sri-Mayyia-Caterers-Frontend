import React, { useContext, useState } from 'react';
import { AppContext } from '../context/AppContext';
import {
  Calendar, Phone, Mail, MapPin, Users, User, Plus, PlusCircle, Trash2,
  ShieldAlert, CheckCircle, Clipboard, Search, Save, ArrowUpDown,
  Filter, Bell, Clock, AlertCircle, Check, CalendarDays, Edit2, X as LucideX
} from 'lucide-react';

const X = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const EventBooking = () => {
  const {
    currentRole,
    currentUser,
    users = [],
    events,
    createEvent,
    updateEvent,
    deleteEvent,
    deduplicateEvents,
    venues,
    companyProfile,
    dishes = []
  } = useContext(AppContext);

  const PREDEFINED_ADDON_CATEGORIES = [
    'Breakfast',
    'Welcome Drinks & Starters',
    'Lunch',
    'Evening Snacks',
    "Welcome Drink & Bit's",
    'Chats',
    'Mexican Items',
    'Dinner',
    'Cut Fruits',
    'Ice Cream',
    'Pan',
    'Water Bottle',
    'Tambula'
  ];
  const ADDON_CATEGORIES = [...PREDEFINED_ADDON_CATEGORIES, 'Manual / Custom'];

  // Modal & Selection States
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [editDraft, setEditDraft] = useState(null); // null = view mode
  const [saving, setSaving] = useState(false);

  // Sorting & Filtering States
  const [dateSort, setDateSort] = useState('asc'); // 'asc' (earliest/upcoming), 'desc' (furthest/latest), 'none'
  const [statusSort, setStatusSort] = useState('none'); // 'none', 'inquiry-first', 'confirmed-first', 'completed-first'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all', 'Inquiry', 'Confirmed', 'Completed'
  const [selectedMonth, setSelectedMonth] = useState('all'); // 'all', '0'...'11'
  const [selectedYear, setSelectedYear] = useState('all'); // 'all', '2026', '2027'...
  const [selectedSalesExec, setSelectedSalesExec] = useState('all'); // 'all', or specific sales executive name
  const [groupByMonth, setGroupByMonth] = useState(true);

  // Form states for creation
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [eventType, setEventType] = useState('');
  const [venueId, setVenueId] = useState('');
  const [venueSearchInput, setVenueSearchInput] = useState('');
  const [primaryDate, setPrimaryDate] = useState('');
  const [additionalDates, setAdditionalDates] = useState([]);
  const [newDateInput, setNewDateInput] = useState('');
  const [pricePerPlate, setPricePerPlate] = useState('');
  const [commissionRate, setCommissionRate] = useState('');
  const [eventInstructions, setEventInstructions] = useState('');
  
  // Subfunctions builder in form
  const [subFunctionsList, setSubFunctionsList] = useState([
    { name: '', date: '', startTime: '', endTime: '', guestCount: '', pricePerPlate: '', servingType: 'Buffet', serviceStyle: 'Buffet', menuItems: [], clientNotes: '' }
  ]);
  const [addonsList, setAddonsList] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reminder form states (for active event)
  const [reminderNote, setReminderNote] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [reminderTime, setReminderTime] = useState('10:00');
  const [reminderPriority, setReminderPriority] = useState('High'); // High, Medium, Low
  const [showReminderForm, setShowReminderForm] = useState(false);

  const isSalesExec = currentRole === 'Sales Executive' || currentRole === 'Sales';
  const isEditable = currentRole === 'Admin' || currentRole === 'HR' || currentRole === 'HR Manager' || currentRole === 'Manager' || isSalesExec;

  // Available years dynamically computed
  const availableYears = React.useMemo(() => {
    const years = new Set();
    events.forEach(e => {
      const allD = [e.date, ...(e.dates || [])].filter(Boolean);
      allD.forEach(d => {
        const yr = new Date(d).getFullYear();
        if (!isNaN(yr)) years.add(yr);
      });
    });
    years.add(new Date().getFullYear());
    return Array.from(years).sort((a, b) => b - a);
  }, [events]);

  // Available sales executives dynamically computed
  const availableSalesExecs = React.useMemo(() => {
    const execs = new Set();
    // Include registered Sales Executives
    (users || []).filter(u => u && (u.role === 'Sales Executive' || u.role === 'Sales')).forEach(u => {
      if (u.name && u.name.trim()) execs.add(u.name.trim());
      else if (u.id && u.id.trim()) execs.add(u.id.trim());
    });
    // Include creators from bookings
    events.forEach(e => {
      const name = e.createdByName || e.salesExecutive || e.createdBy;
      if (name && typeof name === 'string' && name.trim()) {
        execs.add(name.trim());
      }
    });
    return Array.from(execs).sort((a, b) => a.localeCompare(b));
  }, [events, users]);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Filter visible events for Sales Executives so they only see sales assigned/created by them
  const baseVisibleEvents = isSalesExec
    ? events.filter(e => !e.createdBy || e.createdBy === currentUser || e.createdByName === currentUser || e.salesExecutive === currentUser || (currentUser && e.createdBy && e.createdBy.toLowerCase() === currentUser.toLowerCase()))
    : events;

  // Apply Search, Month/Year Filtering, Sales Executive Filtering, Status Filtering, and Multi-criteria Sorting
  const processedEvents = [...baseVisibleEvents]
    // 1. Year Filter
    .filter(e => {
      if (selectedYear === 'all') return true;
      const allD = [e.date, ...(e.dates || [])].filter(Boolean);
      return allD.some(d => new Date(d).getFullYear().toString() === selectedYear.toString());
    })
    // 2. Month Filter
    .filter(e => {
      if (selectedMonth === 'all') return true;
      const allD = [e.date, ...(e.dates || [])].filter(Boolean);
      return allD.some(d => new Date(d).getMonth().toString() === selectedMonth.toString());
    })
    // 3. Sales Executive Filter
    .filter(e => {
      if (selectedSalesExec === 'all') return true;
      const exec = (e.createdByName || e.salesExecutive || e.createdBy || '').toLowerCase();
      return exec === selectedSalesExec.toLowerCase();
    })
    // 4. Search Query Filter
    .filter(e => {
      const q = (searchQuery || '').trim().toLowerCase();
      if (!q) return true;
      return (
        (e.customer?.name || '').toLowerCase().includes(q) ||
        (e.customer?.phone || '').includes(q) ||
        (e.id || '').toLowerCase().includes(q) ||
        (e.eventType || '').toLowerCase().includes(q)
      );
    })
    // 5. Status Pill Filter
    .filter(e => {
      if (statusFilter === 'all') return true;
      return e.status === statusFilter;
    })
    // 6. Sorting (Date + Status)
    .sort((a, b) => {
      // Primary Sort: Status Priority if active
      if (statusSort === 'inquiry-first') {
        const priority = { 'Inquiry': 1, 'Confirmed': 2, 'Completed': 3, 'Cancelled': 4 };
        const diff = (priority[a.status] || 99) - (priority[b.status] || 99);
        if (diff !== 0) return diff;
      } else if (statusSort === 'confirmed-first') {
        const priority = { 'Confirmed': 1, 'Inquiry': 2, 'Completed': 3, 'Cancelled': 4 };
        const diff = (priority[a.status] || 99) - (priority[b.status] || 99);
        if (diff !== 0) return diff;
      } else if (statusSort === 'completed-first') {
        const priority = { 'Completed': 1, 'Confirmed': 2, 'Inquiry': 3, 'Cancelled': 4 };
        const diff = (priority[a.status] || 99) - (priority[b.status] || 99);
        if (diff !== 0) return diff;
      }

      // Secondary/Standard Sort: Date
      const dateA = new Date(a.date || (a.dates && a.dates[0]) || '1970-01-01').getTime();
      const dateB = new Date(b.date || (b.dates && b.dates[0]) || '1970-01-01').getTime();

      if (dateSort === 'asc') {
        return dateA - dateB; // Earliest first
      } else if (dateSort === 'desc') {
        return dateB - dateA; // Furthest/Newest first
      }
      return 0;
    });

  // Group events by Month-Year chronologically
  const groupedEvents = React.useMemo(() => {
    if (!groupByMonth) return null;
    const groups = {};
    processedEvents.forEach(e => {
      const dStr = e.date || (e.dates && e.dates[0]) || '1970-01-01';
      const d = new Date(dStr);
      const groupKey = isNaN(d.getTime()) ? 'Unscheduled' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const groupLabel = isNaN(d.getTime()) ? 'Unscheduled / Other Dates' : d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      if (!groups[groupKey]) {
        groups[groupKey] = { key: groupKey, label: groupLabel, events: [] };
      }
      groups[groupKey].events.push(e);
    });

    const keys = Object.keys(groups).sort((a, b) => {
      if (a === 'Unscheduled') return 1;
      if (b === 'Unscheduled') return -1;
      return dateSort === 'desc' ? b.localeCompare(a) : a.localeCompare(b);
    });

    return keys.map(k => groups[k]);
  }, [processedEvents, groupByMonth, dateSort]);

  const selectedEvent = processedEvents.find(e => (e.id || e._id) === selectedEventId) || processedEvents[0] || events[0];

  const hasDuplicates = React.useMemo(() => {
    const seen = new Set();
    for (const e of events) {
      const key = `${(e.customer?.name || '').trim().toLowerCase()}|${(e.customer?.phone || '').trim()}|${(e.date || '').trim()}|${(e.eventType || '').trim().toLowerCase()}`;
      if (key && key !== '|||' && seen.has(key)) return true;
      seen.add(key);
    }
    return false;
  }, [events]);

  // When selected event changes, exit edit mode and close reminder form
  React.useEffect(() => {
    setEditDraft(null);
    setShowReminderForm(false);
  }, [selectedEventId]);

  // Edit Mode Initializer
  const startEdit = () => {
    if (!selectedEvent) return;
    const allDates = selectedEvent.dates && selectedEvent.dates.length > 0
      ? selectedEvent.dates
      : [selectedEvent.date || ''];

    const currentVenueObj = venues.find(v => v.id === selectedEvent.venueId);
    const resolvedVenueName = currentVenueObj ? currentVenueObj.name : (selectedEvent.venueName || selectedEvent.venue || selectedEvent.venueId || '');

    setEditDraft({
      name: selectedEvent.customer.name,
      phone: selectedEvent.customer.phone || '',
      email: selectedEvent.customer.email || '',
      eventType: selectedEvent.eventType || '',
      venueId: selectedEvent.venueId || '',
      venueName: selectedEvent.venueId ? resolvedVenueName : '',
      instructions: selectedEvent.instructions || selectedEvent.billing?.instructions || '',
      date: selectedEvent.date || allDates[0] || '',
      dates: allDates,
      newDateToAdd: '',
      status: selectedEvent.status || 'Inquiry',
      subFunctions: JSON.parse(JSON.stringify(selectedEvent.subFunctions || [])),
      addons: (selectedEvent.addons || []).map(ad => {
        const isCustom = !PREDEFINED_ADDON_CATEGORIES.includes(ad.category) || ad.category === 'Manual / Custom';
        return {
          ...ad,
          category: isCustom ? 'Manual / Custom' : (ad.category || 'Welcome Drinks & Starters'),
          customCategory: isCustom ? (ad.customCategory || ad.category || '') : '',
          quantity: ad.quantity !== undefined ? ad.quantity : (ad.pax || 0),
          pax: ad.pax !== undefined ? ad.pax : (ad.quantity || 0),
          rate: ad.rate !== undefined ? ad.rate : (ad.price || 0),
          price: ad.price !== undefined ? ad.price : (ad.rate || 0)
        };
      })
    });
  };

  const handleSaveEvent = async () => {
    if (!editDraft || !selectedEvent) return;
    setSaving(true);
    const cleanedDates = (editDraft.dates || []).filter(Boolean);
    const finalDate = editDraft.date || cleanedDates[0] || selectedEvent.date;

    const isMicro = (editDraft.eventType || '').trim().toLowerCase() === 'micro event';
    if (isMicro) {
      const totalGuests = (editDraft.subFunctions && editDraft.subFunctions.length > 0)
        ? editDraft.subFunctions.reduce((acc, sf) => acc + (parseInt(sf.guestCount, 10) || 0), 0)
        : ((selectedEvent.subFunctions && selectedEvent.subFunctions.length > 0)
          ? selectedEvent.subFunctions.reduce((acc, sf) => acc + (parseInt(sf.guestCount, 10) || 0), 0)
          : (parseInt(selectedEvent.guestCount, 10) || 0));
      if (totalGuests < 50 || totalGuests > 100) {
        alert(`Micro Event must have between 50 and 100 Pax (guests). Current: ${totalGuests} Pax.`);
        setSaving(false);
        return;
      }
    }

    // Validate that Manual / Custom add-on categories have custom names provided
    for (let i = 0; i < (editDraft.addons || []).length; i++) {
      const ad = editDraft.addons[i];
      if (ad.category === 'Manual / Custom' && !(ad.customCategory || '').trim()) {
        alert(`Please specify the custom category name for add-on #${i + 1}`);
        setSaving(false);
        return;
      }
    }

    const matchedVenue = venues.find(v => v.id === editDraft.venueId || (v.name && v.name.toLowerCase() === (editDraft.venueName || '').toLowerCase()));
    const chosenVenueName = matchedVenue ? matchedVenue.name : (editDraft.venueName && editDraft.venueName.trim() ? editDraft.venueName.trim() : '');
    const finalVenueId = editDraft.venueId ? (matchedVenue ? matchedVenue.id : editDraft.venueId) : '';
    const finalVenueStr = finalVenueId ? chosenVenueName : '';

    const updated = {
      ...selectedEvent,
      customer: { ...selectedEvent.customer, name: editDraft.name, phone: editDraft.phone, email: editDraft.email },
      eventType: editDraft.eventType,
      venueId: finalVenueId,
      venueName: finalVenueStr,
      venue: finalVenueStr,
      instructions: editDraft.instructions !== undefined ? editDraft.instructions : (selectedEvent.instructions || ''),
      billing: {
        ...(selectedEvent.billing || {}),
        instructions: editDraft.instructions !== undefined ? editDraft.instructions : (selectedEvent.billing?.instructions || selectedEvent.instructions || '')
      },
      date: finalDate,
      dates: cleanedDates.length > 0 ? cleanedDates : [finalDate],
      status: editDraft.status,
      subFunctions: (editDraft.subFunctions || []).map((sf, idx) => ({
        ...sf,
        id: sf.id || `sf-${Date.now()}-${idx}`,
        name: (sf.name && sf.name.trim()) ? sf.name.trim() : `${editDraft.eventType || 'Meal'} Session`,
        date: sf.date || finalDate,
        startTime: sf.startTime || sf.time || '',
        endTime: sf.endTime || '',
        time: sf.time || sf.startTime || '',
        guestCount: Math.max(1, parseInt(sf.guestCount, 10) || 100),
        pricePerPlate: (sf.pricePerPlate !== undefined && sf.pricePerPlate !== null && sf.pricePerPlate !== '') ? parseFloat(sf.pricePerPlate) : (parseFloat(selectedEvent.billing?.pricePerPlate || selectedEvent.pricePerPlate) || 800),
        instructions: sf.instructions || sf.clientNotes || '',
        clientNotes: sf.clientNotes || sf.instructions || ''
      })),
      addons: (editDraft.addons || []).map((ad, idx) => {
        const isCustom = ad.category === 'Manual / Custom' || !PREDEFINED_ADDON_CATEGORIES.includes(ad.category);
        const resolvedCategory = isCustom ? (ad.customCategory || ad.category || 'Custom').trim() : ad.category;
        const qty = Number(ad.quantity !== undefined ? ad.quantity : (ad.pax || 0));
        const rate = Number(ad.rate !== undefined ? ad.rate : (ad.price || 0));
        return {
          id: ad.id || `addon-${Date.now()}-${idx}`,
          category: resolvedCategory,
          customCategory: isCustom ? resolvedCategory : '',
          name: (ad.item || ad.name || '').trim(),
          item: (ad.item || ad.name || '').trim(),
          quantity: qty,
          pax: qty,
          useEventPax: !!ad.useEventPax,
          appliesTo: ad.appliesTo || 'All Event',
          subFunctionName: ad.subFunctionName || ad.appliesTo || 'All Event',
          rate: rate,
          price: rate,
          total: qty * rate,
          notes: (ad.notes || '').trim()
        };
      })
    };
    await updateEvent(updated);
    setSaving(false);
    setEditDraft(null);
  };

  // Date handlers in Create Modal
  const handleAddDateToCreation = () => {
    if (!newDateInput) return;
    if (!additionalDates.includes(newDateInput) && newDateInput !== primaryDate) {
      setAdditionalDates([...additionalDates, newDateInput].sort());
    }
    setNewDateInput('');
  };

  const handleRemoveAdditionalDate = (dateToRemove) => {
    setAdditionalDates(additionalDates.filter(d => d !== dateToRemove));
  };

  // Date handlers in Edit Draft
  const handleAddDateToEditDraft = () => {
    if (!editDraft.newDateToAdd) return;
    if (!editDraft.dates.includes(editDraft.newDateToAdd)) {
      setEditDraft({
        ...editDraft,
        dates: [...editDraft.dates, editDraft.newDateToAdd].sort(),
        newDateToAdd: ''
      });
    } else {
      setEditDraft({ ...editDraft, newDateToAdd: '' });
    }
  };

  const handleRemoveDateFromEditDraft = (dateToRemove) => {
    if (editDraft.dates.length <= 1) {
      alert('At least one event date is required.');
      return;
    }
    const filtered = editDraft.dates.filter(d => d !== dateToRemove);
    setEditDraft({
      ...editDraft,
      dates: filtered,
      date: editDraft.date === dateToRemove ? filtered[0] : editDraft.date
    });
  };

  // Form submit handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!clientName.trim() || !primaryDate) {
      alert('Client Name and at least one Event Date are required!');
      return;
    }

    const isMicro = (eventType || '').trim().toLowerCase() === 'micro event';
    if (isMicro) {
      const totalGuests = subFunctionsList.reduce((acc, sf) => acc + (parseInt(sf.guestCount, 10) || 0), 0);
      if (totalGuests < 50 || totalGuests > 100) {
        alert(`Micro Event must have between 50 and 100 Pax (guests). Current: ${totalGuests} Pax.`);
        return;
      }
    }

    // Validate custom add-on categories
    for (let i = 0; i < addonsList.length; i++) {
      const ad = addonsList[i];
      if (ad.category === 'Manual / Custom' && !(ad.customCategory || '').trim()) {
        alert(`Please specify the custom category name for add-on #${i + 1}`);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const allDates = Array.from(new Set([primaryDate, ...additionalDates])).filter(Boolean).sort();
      const matchedVenue = venues.find(v => v.id === venueId || (v.name && v.name.toLowerCase() === (venueSearchInput || '').toLowerCase()));
      const chosenVenueName = matchedVenue ? matchedVenue.name : (venueSearchInput && venueSearchInput.trim() ? venueSearchInput.trim() : '');
      const finalVenueId = venueId ? (matchedVenue ? matchedVenue.id : venueId) : (chosenVenueName ? chosenVenueName : '');
      const finalVenueStr = finalVenueId ? chosenVenueName : '';

      const payload = {
        customer: { name: clientName.trim(), phone: clientPhone.trim(), email: clientEmail.trim() },
        eventType: eventType || 'Wedding Reception',
        venueId: finalVenueId,
        venueName: finalVenueStr,
        venue: finalVenueStr,
        instructions: eventInstructions.trim(),
        date: primaryDate,
        dates: allDates,
        pricePerPlate: parseFloat(pricePerPlate) || 800,
        billing: {
          pricePerPlate: parseFloat(pricePerPlate) || 800,
          commissionRate: Math.max(0, Math.min(100, parseFloat(commissionRate) || 0)),
          commissionAmount: 0,
          instructions: eventInstructions.trim()
        },
        reminders: [],
        subFunctions: subFunctionsList.map((sf, idx) => ({
          id: sf.id || `sf-${Date.now()}-${idx}`,
          name: (sf.name && sf.name.trim()) ? sf.name.trim() : `${eventType || 'Main'} Function`,
          date: sf.date || primaryDate,
          startTime: sf.startTime || sf.time || '',
          endTime: sf.endTime || '',
          time: sf.time || sf.startTime || '',
          guestCount: Math.max(1, parseInt(sf.guestCount, 10) || 100),
          pricePerPlate: (sf.pricePerPlate !== undefined && sf.pricePerPlate !== null && sf.pricePerPlate !== '') ? parseFloat(sf.pricePerPlate) : (parseFloat(pricePerPlate) || 800),
          menuItems: sf.menuItems || [],
          clientNotes: sf.clientNotes || '',
          instructions: sf.instructions || sf.clientNotes || ''
        })),
        addons: addonsList.map((ad, idx) => {
          const isCustom = ad.category === 'Manual / Custom' || !PREDEFINED_ADDON_CATEGORIES.includes(ad.category);
          const resolvedCategory = isCustom ? (ad.customCategory || ad.category || 'Custom').trim() : ad.category;
          const qty = Number(ad.quantity !== undefined ? ad.quantity : (ad.pax || 0));
          const rate = Number(ad.rate !== undefined ? ad.rate : (ad.price || 0));
          return {
            id: ad.id || `addon-${Date.now()}-${idx}`,
            category: resolvedCategory,
            customCategory: isCustom ? resolvedCategory : '',
            name: (ad.item || ad.name || '').trim(),
            item: (ad.item || ad.name || '').trim(),
            quantity: qty,
            pax: qty,
            useEventPax: !!ad.useEventPax,
            appliesTo: ad.appliesTo || 'All Event',
            subFunctionName: ad.subFunctionName || ad.appliesTo || 'All Event',
            rate: rate,
            price: rate,
            total: qty * rate,
            notes: (ad.notes || '').trim()
          };
        })
      };

      const newId = await createEvent(payload);
      
      // Reset form
      setClientName('');
      setClientPhone('');
      setClientEmail('');
      setEventType('');
      setVenueId('');
      setVenueSearchInput('');
      setEventInstructions('');
      setPrimaryDate('');
      setAdditionalDates([]);
      setNewDateInput('');
      setPricePerPlate('');
      setCommissionRate('');
      setSubFunctionsList([{ name: '', date: '', guestCount: '', menuItems: [], clientNotes: '' }]);
      setAddonsList([]);
      setShowCreateModal(false);
      // Reset list filters to immediately reveal new booking without manual refresh
      setSearchQuery('');
      setSelectedYear('all');
      setSelectedMonth('all');
      setSelectedSalesExec('all');
      setStatusFilter('all');
      if (newId) setSelectedEventId(newId);
    } catch (err) {
      console.error('Event creation error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const addSubFunctionRow = () => {
    setSubFunctionsList([...subFunctionsList, { name: '', date: primaryDate || '', guestCount: '', servingType: 'Buffet', serviceStyle: 'Buffet', menuItems: [], clientNotes: '' }]);
  };

  const removeSubFunctionRow = (index) => {
    if (subFunctionsList.length === 1) return;
    setSubFunctionsList(subFunctionsList.filter((_, idx) => idx !== index));
  };

  const updateSubFunctionRow = (index, field, value) => {
    setSubFunctionsList(subFunctionsList.map((sf, idx) => 
      idx === index ? { ...sf, [field]: value } : sf
    ));
  };

  // Add-ons helpers in Create Modal
  const handleAddAddonToCreation = () => {
    const totalEventPax = subFunctionsList.reduce((acc, sf) => acc + (parseInt(sf.guestCount, 10) || 0), 0) || 100;
    const newAddon = {
      id: `addon-${Date.now()}-${addonsList.length}`,
      category: 'Welcome Drinks & Starters',
      customCategory: '',
      item: '',
      quantity: totalEventPax,
      pax: totalEventPax,
      useEventPax: false,
      appliesTo: 'All Event',
      subFunctionName: 'All Event',
      rate: 0,
      price: 0,
      notes: ''
    };
    setAddonsList(prev => [...prev, newAddon]);
  };

  const removeCreationAddon = (index) => {
    setAddonsList(prev => prev.filter((_, idx) => idx !== index));
  };

  const updateCreationAddon = (index, field, value) => {
    setAddonsList(prev => prev.map((item, idx) => {
      if (idx !== index) return item;
      if (field === 'useEventPax') {
        const totalEventPax = subFunctionsList.reduce((acc, sf) => acc + (parseInt(sf.guestCount, 10) || 0), 0) || 100;
        return {
          ...item,
          useEventPax: value,
          quantity: value ? totalEventPax : item.quantity,
          pax: value ? totalEventPax : item.pax
        };
      }
      if (field === 'quantity') {
        const numVal = parseInt(value, 10) || 0;
        return {
          ...item,
          quantity: numVal,
          pax: numVal,
          useEventPax: false
        };
      }
      if (field === 'rate') {
        const numRate = parseFloat(value) || 0;
        return {
          ...item,
          rate: numRate,
          price: numRate
        };
      }
      if (field === 'category') {
        return {
          ...item,
          category: value,
          customCategory: value === 'Manual / Custom' ? (item.customCategory || '') : ''
        };
      }
      if (field === 'appliesTo') {
        return {
          ...item,
          appliesTo: value,
          subFunctionName: value
        };
      }
      return { ...item, [field]: value };
    }));
  };

  // Reminder Actions for Selected Event
  const handleAddReminder = async (e) => {
    e.preventDefault();
    if (!selectedEvent || !reminderNote || !reminderDate) {
      alert('Reminder note and date are required!');
      return;
    }

    const newReminder = {
      id: `rem-${Date.now()}`,
      date: reminderDate,
      time: reminderTime || '10:00',
      note: reminderNote,
      priority: reminderPriority,
      completed: false,
      createdAt: new Date().toISOString()
    };

    const updatedEvent = {
      ...selectedEvent,
      reminders: [...(selectedEvent.reminders || []), newReminder]
    };

    await updateEvent(updatedEvent);
    setReminderNote('');
    setReminderDate('');
    setShowReminderForm(false);
  };

  const handleToggleReminderStatus = async (reminderId) => {
    if (!selectedEvent) return;
    const updatedReminders = (selectedEvent.reminders || []).map(rem =>
      rem.id === reminderId ? { ...rem, completed: !rem.completed } : rem
    );
    await updateEvent({ ...selectedEvent, reminders: updatedReminders });
  };

  const handleSnoozeReminder = async (reminderId, days = 2) => {
    if (!selectedEvent) return;
    const updatedReminders = (selectedEvent.reminders || []).map(rem => {
      if (rem.id === reminderId) {
        const currentDate = new Date(rem.date);
        currentDate.setDate(currentDate.getDate() + days);
        const snoozedDate = currentDate.toISOString().split('T')[0];
        return { ...rem, date: snoozedDate, completed: false };
      }
      return rem;
    });
    await updateEvent({ ...selectedEvent, reminders: updatedReminders });
  };

  const handleDeleteReminder = async (reminderId) => {
    if (!selectedEvent) return;
    const updatedReminders = (selectedEvent.reminders || []).filter(rem => rem.id !== reminderId);
    await updateEvent({ ...selectedEvent, reminders: updatedReminders });
  };

  const handleQuickPresetDate = (daysAhead) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    setReminderDate(d.toISOString().split('T')[0]);
  };

  // Count pending inquiry reminders across visible events for top notification
  const totalPendingInquiryReminders = baseVisibleEvents
    .filter(e => e.status === 'Inquiry')
    .reduce((count, e) => count + (e.reminders || []).filter(r => !r.completed).length, 0);

  const renderEventCard = (e) => {
    const venue = venues.find(v => v.id === e.venueId);
    const eventId = e.id || e._id;
    const isSelected = (selectedEvent?.id || selectedEvent?._id) === eventId;
    const totalGuests = (e.subFunctions || []).reduce((sum, sf) => sum + (parseInt(sf.guestCount, 10) || 0), 0);
    const eventDatesList = e.dates && e.dates.length > 0 ? e.dates : [e.date];
    const pendingReminders = (e.reminders || []).filter(r => !r.completed);

    return (
      <div
        key={eventId}
        className="event-card"
        style={{
          border: isSelected ? '1px solid var(--color-primary)' : '1px solid var(--border-color)',
          background: isSelected ? 'rgba(156, 21, 25, 0.04)' : 'var(--bg-card)',
          cursor: 'pointer',
          transition: 'all 0.2s',
          padding: '1rem',
          borderRadius: '10px'
        }}
        onClick={() => setSelectedEventId(eventId)}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-primary)' }}>{eventId}</span>
            {pendingReminders.length > 0 && (
              <span className="badge badge-warning" style={{ fontSize: '0.7rem', padding: '0.15rem 0.4rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                <Bell size={10} /> {pendingReminders.length} reminder{pendingReminders.length > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <span className={`badge ${
            e.status === 'Completed' ? 'badge-success' : 
            e.status === 'Confirmed' ? 'badge-info' : 'badge-warning'
          }`}>{e.status}</span>
        </div>

        <div>
          <h3 style={{ fontSize: '0.98rem', fontWeight: 600, marginBottom: '0.35rem' }}>
            {e.customer?.name} - <span style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>{e.eventType}</span>
          </h3>

          {/* Multi-Date Badges */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.5rem' }}>
            {eventDatesList.map((dt, idx) => (
              <span
                key={idx}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  fontSize: '0.75rem',
                  background: 'rgba(156, 21, 25, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.4)',
                  color: '#000000',
                  padding: '0.15rem 0.45rem',
                  borderRadius: '4px'
                }}
              >
                <Calendar size={11} />
                <span>{dt}</span>
              </span>
            ))}
            {eventDatesList.length > 1 && (
              <span className="badge badge-purple" style={{ fontSize: '0.68rem', padding: '0.15rem 0.35rem' }}>
                {eventDatesList.length} Days Multi-Date
              </span>
            )}
          </div>

          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <MapPin size={13} />
              <span>{venue ? venue.name : 'TBD Venue'}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <Users size={13} />
              <span>{totalGuests} Total Pax</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <User size={13} />
              <span>Booked by: <strong style={{ color: 'var(--text-primary)' }}>{e.createdByName || e.salesExecutive || e.createdBy || 'Direct'}</strong></span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div>
      {/* Header Banner */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="gradient-text" style={{ fontSize: '2.2rem', marginBottom: '0.25rem' }}>Event Bookings & Master Files</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Multi-date scheduling, chronological and status sorting, and enquired order reminder tracking.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          {totalPendingInquiryReminders > 0 && (
            <div className="badge badge-warning" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.8rem', fontSize: '0.82rem' }}>
              <Bell size={14} className="pulse-animation" />
              <span><strong>{totalPendingInquiryReminders}</strong> Inquiry Follow-up{totalPendingInquiryReminders > 1 ? 's' : ''} Pending</span>
            </div>
          )}
          <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
            <PlusCircle size={18} />
            <span>Create New Booking</span>
          </button>
        </div>
      </div>

      {/* Sorting & Filter Control Toolbar */}
      <div className="glass-card" style={{ padding: '0.85rem 1.25rem', marginBottom: '1.5rem', display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between' }}>
        
        {/* Status Filter Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            <Filter size={14} /> Filter Status:
          </span>
          {['all', 'Inquiry', 'Confirmed', 'Completed'].map(st => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className="btn btn-small"
              style={{
                background: statusFilter === st ? 'var(--primary-grad)' : 'rgba(255,255,255,0.04)',
                border: statusFilter === st ? 'none' : '1px solid var(--border-color)',
                color: statusFilter === st ? '#fff' : 'var(--text-secondary)',
                padding: '0.3rem 0.75rem',
                fontSize: '0.78rem',
                fontWeight: 600,
                textTransform: 'capitalize'
              }}
            >
              {st === 'all' ? 'All Bookings' : st}
              <span style={{ marginLeft: '0.35rem', opacity: 0.8, fontSize: '0.72rem' }}>
                ({st === 'all' ? baseVisibleEvents.length : baseVisibleEvents.filter(e => e.status === st).length})
              </span>
            </button>
          ))}
        </div>

        {/* Month, Year & Sort Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {/* Month Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Calendar size={14} style={{ color: 'var(--text-secondary)' }} />
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Month:</span>
            <select
              className="form-select"
              value={selectedMonth}
              onChange={e => setSelectedMonth(e.target.value)}
              style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', minWidth: '130px', background: 'var(--bg-card)' }}
            >
              <option value="all">All Months</option>
              {monthNames.map((m, i) => (
                <option key={i} value={i}>{m}</option>
              ))}
            </select>
          </div>

          {/* Year Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Year:</span>
            <select
              className="form-select"
              value={selectedYear}
              onChange={e => setSelectedYear(e.target.value)}
              style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', minWidth: '105px', background: 'var(--bg-card)' }}
            >
              <option value="all">All Years</option>
              {availableYears.map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          {/* Sales Executive Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <User size={14} style={{ color: 'var(--text-secondary)' }} />
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Booked By:</span>
            <select
              className="form-select"
              value={selectedSalesExec}
              onChange={e => setSelectedSalesExec(e.target.value)}
              style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', minWidth: '130px', background: 'var(--bg-card)' }}
            >
              <option value="all">All Executives</option>
              {availableSalesExecs.map(exec => (
                <option key={exec} value={exec}>{exec}</option>
              ))}
            </select>
          </div>

          {/* Sort Date */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <CalendarDays size={14} style={{ color: 'var(--text-secondary)' }} />
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Sort Date:</span>
            <select
              className="form-select"
              value={dateSort}
              onChange={e => setDateSort(e.target.value)}
              style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', minWidth: '140px', background: 'var(--bg-card)' }}
            >
              <option value="asc">Earliest / Upcoming</option>
              <option value="desc">Furthest / Newest</option>
              <option value="none">Default Order</option>
            </select>
          </div>

          {/* Sort Status */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <ArrowUpDown size={14} style={{ color: 'var(--text-secondary)' }} />
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Sort Status:</span>
            <select
              className="form-select"
              value={statusSort}
              onChange={e => setStatusSort(e.target.value)}
              style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', minWidth: '140px', background: 'var(--bg-card)' }}
            >
              <option value="none">Standard Sequence</option>
              <option value="inquiry-first">Inquiry First (Follow-ups)</option>
              <option value="confirmed-first">Confirmed First (Operations)</option>
              <option value="completed-first">Completed First</option>
            </select>
          </div>

          {/* Group View Toggle */}
          <button
            type="button"
            className={`btn btn-small ${groupByMonth ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setGroupByMonth(g => !g)}
            style={{ padding: '0.35rem 0.65rem', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
          >
            <Calendar size={13} />
            <span>{groupByMonth ? 'Grouped by Month' : 'Flat List'}</span>
          </button>
        </div>

      </div>

      <div className="responsive-grid two-cols-left-heavy">
        
        {/* Left Column: Events List */}
        <div className="glass-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: '1.2rem', margin: 0 }}>
                Parental Event Records ({processedEvents.length})
              </h2>
              {hasDuplicates && isEditable && (
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={async () => {
                    if (window.confirm('Clean up duplicate event copies? This keeps the primary copy and safely removes redundant duplicates.')) {
                      await deduplicateEvents();
                    }
                  }}
                  style={{ fontSize: '0.74rem', padding: '0.25rem 0.55rem', color: 'var(--color-primary)' }}
                  title="Remove duplicate events"
                >
                  Clean Duplicates
                </button>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(255, 255, 255, 0.65)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0.4rem 0.75rem', minWidth: '220px', flex: '1', maxWidth: '300px' }}>
              <Search size={15} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
              <input
                type="text"
                placeholder="Search name, phone, ID…"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: 'var(--text-primary)',
                  fontSize: '0.85rem',
                  width: '100%'
                }}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: 0, display: 'flex', alignItems: 'center' }}
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', maxHeight: '720px', overflowY: 'auto' }}>
            {groupByMonth && groupedEvents ? (
              groupedEvents.map(group => (
                <div key={group.key} style={{ marginBottom: '1rem' }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.45rem 0.85rem',
                    background: 'rgba(156, 21, 25, 0.08)',
                    borderRadius: '8px',
                    borderLeft: '4px solid var(--color-primary)',
                    marginBottom: '0.65rem'
                  }}>
                    <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--color-primary)' }}>
                      📅 {group.label}
                    </span>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      {group.events.length} Event{group.events.length > 1 ? 's' : ''}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {group.events.map(e => renderEventCard(e))}
                  </div>
                </div>
              ))
            ) : (
              processedEvents.map(e => renderEventCard(e))
            )}

            {processedEvents.length === 0 && (
              <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                No events match your current filter or search criteria.
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Selected Detail Registry & Follow-up Engine */}
        <div>
          {selectedEvent ? (
            <div className="glass-card" style={{ border: '1px solid var(--color-primary)' }}>
              {/* Header row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', marginBottom: '1.25rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                <div>
                  <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Booking File: {selectedEvent.id}</h2>
                  <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap', marginTop: '0.2rem' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      Occasion: <strong>{selectedEvent.eventType}</strong>
                    </span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--color-primary)', fontWeight: 600 }}>
                      Booked by: {selectedEvent.createdByName || selectedEvent.salesExecutive || selectedEvent.createdBy || 'Direct'}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {isEditable && !editDraft && (
                    <button className="btn btn-secondary btn-small" onClick={startEdit} style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <Edit2 size={13} />
                      <span>Edit</span>
                    </button>
                  )}
                  {editDraft && (
                    <>
                      <button className="btn btn-secondary btn-small" onClick={() => setEditDraft(null)}>Cancel</button>
                      <button
                        className="btn btn-primary btn-small"
                        onClick={handleSaveEvent}
                        disabled={saving}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                      >
                        <Save size={14} /> {saving ? 'Saving…' : 'Save Changes'}
                      </button>
                    </>
                  )}
                  {isEditable && !editDraft && (
                    <button className="btn btn-danger btn-small" onClick={async () => {
                      const targetId = selectedEvent?.id || selectedEvent?._id;
                      if (!targetId) return;
                      const clientName = selectedEvent.customer?.name || 'Client';
                      if (window.confirm(`Delete Event ${targetId} (${clientName})? This will permanently remove the booking.`)) {
                        setSelectedEventId(null);
                        await deleteEvent(targetId);
                      }
                    }}>
                      <Trash2 size={14} /> Delete
                    </button>
                  )}
                </div>
              </div>

              {/* Customer Profile */}
              <div style={{ padding: '1rem', background: 'rgba(255, 255, 255, 0.65)', borderRadius: '10px', marginBottom: '1.25rem' }}>
                <h3 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Customer Profile
                </h3>
                {editDraft ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Full Name</label>
                      <input className="form-input" value={editDraft.name} onChange={e => setEditDraft(d => ({ ...d, name: e.target.value }))} />
                    </div>
                    <div className="responsive-grid two-cols" style={{ gap: '0.5rem' }}>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label">Phone</label>
                        <input className="form-input" value={editDraft.phone} onChange={e => setEditDraft(d => ({ ...d, phone: e.target.value }))} />
                      </div>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label">Email</label>
                        <input className="form-input" type="email" value={editDraft.email} onChange={e => setEditDraft(d => ({ ...d, email: e.target.value }))} />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.9rem' }}>
                    <div style={{ fontWeight: 600, fontSize: '1rem' }}>{selectedEvent.customer?.name}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                      <Phone size={14} /> <span>{selectedEvent.customer?.phone || 'No phone recorded'}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                      <Mail size={14} /> <span>{selectedEvent.customer?.email || 'No email recorded'}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Multi-Date Schedule & Venue — View or Edit */}
              <div style={{ padding: '1rem', background: 'rgba(255, 255, 255, 0.65)', borderRadius: '10px', marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                  <h3 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Event Execution Dates & Venue
                  </h3>
                  {editDraft && (
                    <span style={{ fontSize: '0.75rem', color: 'var(--color-primary)' }}>Multi-date editor</span>
                  )}
                </div>

                {editDraft ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Occasion Type</label>
                      <input list="edit-event-type-opts" className="form-input" value={editDraft.eventType} onChange={e => setEditDraft(d => ({ ...d, eventType: e.target.value }))} />
                      <datalist id="edit-event-type-opts">
                        {['Micro Event','Wedding Reception','Engagement Ceremony','Corporate Dinner','Birthday Party','Anniversary Celebration','Baby Shower','Farewell Party','Conference Lunch'].map(t => <option key={t} value={t} />)}
                      </datalist>
                    </div>

                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Execution Venue</label>
                      <input
                        list="edit-venue-opts"
                        className="form-input"
                        placeholder="Type custom location or select venue…"
                        value={editDraft.venueName !== undefined ? editDraft.venueName : (venues.find(v => v.id === editDraft.venueId)?.name || editDraft.venueId || '')}
                        onChange={e => {
                          const val = e.target.value;
                          const matched = venues.find(v => v.name.toLowerCase() === val.toLowerCase());
                          setEditDraft(d => ({
                            ...d,
                            venueName: val,
                            venueId: matched ? matched.id : (val ? val : '')
                          }));
                        }}
                      />
                      <datalist id="edit-venue-opts">
                        {venues.map(v => (
                          <option key={v.id} value={v.name}>{v.name} (Max {v.capacity} Pax · ₹{v.price.toLocaleString('en-IN')})</option>
                        ))}
                      </datalist>
                    </div>

                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Special Instructions & Client Directives</label>
                      <textarea
                        className="form-input"
                        rows={2}
                        placeholder="Quotation notes, client directives, special requirements..."
                        value={editDraft.instructions !== undefined ? editDraft.instructions : ''}
                        onChange={e => setEditDraft(d => ({ ...d, instructions: e.target.value }))}
                        style={{ fontSize: '0.82rem', resize: 'vertical' }}
                      />
                    </div>

                    {/* Multi-Date Manager in Edit Mode */}
                    <div style={{ border: '1px dashed var(--border-color)', padding: '0.75rem', borderRadius: '8px' }}>
                      <label className="form-label" style={{ marginBottom: '0.4rem' }}>Scheduled Event Dates:</label>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.6rem' }}>
                        {(editDraft.dates || []).map((dt, idx) => (
                          <span
                            key={idx}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              background: 'rgba(156, 21, 25, 0.06)',
                              border: '1px solid var(--color-primary)',
                              color: '#fff',
                              padding: '0.2rem 0.5rem',
                              borderRadius: '4px',
                              fontSize: '0.8rem'
                            }}
                          >
                            <Calendar size={12} />
                            <span>{dt}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveDateFromEditDraft(dt)}
                              style={{ background: 'none', border: 'none', color: '#000000', cursor: 'pointer', padding: 0, display: 'flex' }}
                            >
                              <LucideX size={13} />
                            </button>
                          </span>
                        ))}
                      </div>

                      <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                        <input
                          type="date"
                          className="form-input"
                          value={editDraft.newDateToAdd || ''}
                          onChange={e => setEditDraft({ ...editDraft, newDateToAdd: e.target.value })}
                          style={{ padding: '0.3rem 0.5rem', fontSize: '0.8rem' }}
                        />
                        <button
                          type="button"
                          className="btn btn-secondary btn-small"
                          onClick={handleAddDateToEditDraft}
                          style={{ whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                        >
                          <Plus size={13} /> Add Date
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.6rem' }}>
                      {(selectedEvent.dates && selectedEvent.dates.length > 0 ? selectedEvent.dates : [selectedEvent.date]).map((dt, idx) => (
                        <span
                          key={idx}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            fontSize: '0.85rem',
                            background: 'rgba(156, 21, 25, 0.06)',
                            border: '1px solid rgba(255, 255, 255, 0.4)',
                            color: '#000000',
                            padding: '0.25rem 0.6rem',
                            borderRadius: '6px',
                            fontWeight: 600
                          }}
                        >
                          <Calendar size={13} />
                          <span>Day {idx + 1}: {dt}</span>
                        </span>
                      ))}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                      <MapPin size={14} />
                      <span>{selectedEvent.venueName || selectedEvent.venue || venues.find(v => v.id === selectedEvent.venueId)?.name || 'No venue selected'}</span>
                    </div>
                    {(selectedEvent.instructions || selectedEvent.billing?.instructions) && (
                      <div style={{ marginTop: '0.6rem', padding: '0.5rem 0.75rem', background: 'rgba(253, 248, 237, 0.7)', borderRadius: '6px', border: '1px solid rgba(210, 180, 130, 0.4)', fontSize: '0.8rem' }}>
                        <span style={{ fontWeight: 700, color: 'var(--color-primary)' }}>Instructions: </span>
                        <span>{selectedEvent.instructions || selectedEvent.billing?.instructions}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Financial & Commission Summary */}
              {selectedEvent && (
                <div style={{ padding: '0.85rem 1rem', background: 'rgba(255, 255, 255, 0.55)', border: '1px solid var(--border-color)', borderRadius: '10px', marginBottom: '1.25rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--color-primary)' }}>Financial & Billing Overview</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      ₹{selectedEvent.billing?.pricePerPlate || selectedEvent.pricePerPlate || 800}/plate base
                    </span>
                  </div>
                  {(() => {
                    const guestsCount = (selectedEvent.subFunctions && selectedEvent.subFunctions.length > 0)
                      ? selectedEvent.subFunctions.reduce((acc, sf) => acc + (parseInt(sf.guestCount, 10) || 0), 0)
                      : (parseInt(selectedEvent.guestCount, 10) || 0);
                    const platePrice = selectedEvent.billing?.pricePerPlate || selectedEvent.pricePerPlate || 800;
                    const mealsCost = (selectedEvent.subFunctions && selectedEvent.subFunctions.length > 0)
                      ? selectedEvent.subFunctions.reduce((sum, sf) => sum + ((parseInt(sf.guestCount, 10) || 0) * (sf.pricePerPlate !== undefined && sf.pricePerPlate !== '' ? parseFloat(sf.pricePerPlate) : platePrice)), 0)
                      : guestsCount * platePrice;
                    const addonsCost = (selectedEvent.addons || []).reduce((sum, ad) => sum + ((Number(ad.quantity !== undefined ? ad.quantity : ad.pax) || 0) * (Number(ad.rate !== undefined ? ad.rate : ad.price) || 0)), 0);
                    const subtotal = (selectedEvent.billing?.subtotal !== undefined && selectedEvent.billing?.subtotal > 0)
                      ? selectedEvent.billing.subtotal
                      : (mealsCost + addonsCost);
                    const commRate = selectedEvent.billing?.commissionRate || 0;
                    const commAmt = selectedEvent.billing?.commissionAmount !== undefined
                      ? selectedEvent.billing.commissionAmount
                      : ((subtotal * commRate) / 100);

                    return (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(105px, 1fr))', gap: '0.5rem', fontSize: '0.8rem' }}>
                        <div>
                          <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.7rem' }}>Total Guests</span>
                          <strong>{guestsCount} Pax</strong>
                        </div>
                        <div>
                          <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.7rem' }}>Meals Cost</span>
                          <strong>₹{Math.round(mealsCost).toLocaleString('en-IN')}</strong>
                        </div>
                        {addonsCost > 0 && (
                          <div>
                            <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.7rem' }}>Add-ons Total</span>
                            <strong style={{ color: '#8b5cf6' }}>₹{Math.round(addonsCost).toLocaleString('en-IN')}</strong>
                          </div>
                        )}
                        <div>
                          <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.7rem' }}>Est. Subtotal</span>
                          <strong>₹{Math.round(subtotal).toLocaleString('en-IN')}</strong>
                        </div>
                        <div>
                          <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.7rem' }}>Commission</span>
                          <strong>
                            {commRate}%
                            {commRate > 0 ? ` (₹${Number(commAmt).toLocaleString('en-IN')})` : ''}
                          </strong>
                        </div>
                        <div>
                          <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.7rem' }}>Advance Paid</span>
                          <strong style={{ color: 'var(--color-success)' }}>₹{(selectedEvent.billing?.advancePaid || 0).toLocaleString('en-IN')}</strong>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Sub-functions */}
              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <h3 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Configured Meal Sessions ({editDraft ? editDraft.subFunctions?.length || 0 : selectedEvent.subFunctions?.length || 0})
                  </h3>
                  {editDraft && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={() => {
                        const newSf = {
                          id: `sf-${Date.now()}-${(editDraft.subFunctions || []).length}`,
                          name: '',
                          date: editDraft.date || (editDraft.dates && editDraft.dates[0]) || selectedEvent.date,
                          startTime: '',
                          endTime: '',
                          guestCount: 100,
                          pricePerPlate: selectedEvent.billing?.pricePerPlate || selectedEvent.pricePerPlate || 800,
                          servingType: 'Buffet',
                          serviceStyle: 'Buffet',
                          menuItems: [],
                          clientNotes: ''
                        };
                        setEditDraft(d => ({ ...d, subFunctions: [...(d.subFunctions || []), newSf] }));
                      }}
                      style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                    >
                      <Plus size={12} /> Add Session
                    </button>
                  )}
                </div>

                {editDraft ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    {(editDraft.subFunctions || []).map((sf, idx) => (
                      <div key={sf.id || idx} style={{ padding: '0.75rem', border: '1px solid var(--border-color)', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.75)', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                          <input
                            className="form-input"
                            placeholder="Session Name (e.g. Breakfast, Lunch)"
                            value={sf.name}
                            onChange={e => {
                              const val = e.target.value;
                              setEditDraft(d => ({
                                ...d,
                                subFunctions: d.subFunctions.map((item, i) => i === idx ? { ...item, name: val } : item)
                              }));
                            }}
                            style={{ fontWeight: 600, fontSize: '0.85rem', padding: '0.3rem 0.5rem' }}
                          />
                          <button
                            type="button"
                            className="btn btn-danger btn-small"
                            onClick={() => {
                              if (editDraft.subFunctions.length <= 1) {
                                alert('An event must have at least one meal session.');
                                return;
                              }
                              setEditDraft(d => ({
                                ...d,
                                subFunctions: d.subFunctions.filter((_, i) => i !== idx)
                              }));
                            }}
                            style={{ padding: '0.25rem 0.4rem' }}
                            title="Remove Session"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: '0.4rem' }}>
                          <div>
                            <label style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.15rem' }}>Date</label>
                            <input
                              type="date"
                              className="form-input"
                              value={sf.date || editDraft.date}
                              onChange={e => {
                                const val = e.target.value;
                                setEditDraft(d => ({
                                  ...d,
                                  subFunctions: d.subFunctions.map((item, i) => i === idx ? { ...item, date: val } : item)
                                }));
                              }}
                              style={{ fontSize: '0.78rem', padding: '0.25rem 0.4rem' }}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.15rem' }}>Start Time</label>
                            <input
                              type="time"
                              className="form-input"
                              value={sf.startTime || sf.time || ''}
                              onChange={e => {
                                const val = e.target.value;
                                setEditDraft(d => ({
                                  ...d,
                                  subFunctions: d.subFunctions.map((item, i) => i === idx ? { ...item, startTime: val, time: val } : item)
                                }));
                              }}
                              style={{ fontSize: '0.78rem', padding: '0.25rem 0.4rem' }}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.15rem' }}>End Time</label>
                            <input
                              type="time"
                              className="form-input"
                              value={sf.endTime || ''}
                              onChange={e => {
                                const val = e.target.value;
                                setEditDraft(d => ({
                                  ...d,
                                  subFunctions: d.subFunctions.map((item, i) => i === idx ? { ...item, endTime: val } : item)
                                }));
                              }}
                              style={{ fontSize: '0.78rem', padding: '0.25rem 0.4rem' }}
                            />
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.1fr', gap: '0.4rem' }}>
                          <div>
                            <label style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.15rem' }}>Headcount (PAX)</label>
                            <input
                              type="number"
                              min="1"
                              className="form-input"
                              placeholder="PAX count"
                              value={sf.guestCount}
                              onChange={e => {
                                const val = Math.max(1, parseInt(e.target.value, 10) || 0);
                                setEditDraft(d => ({
                                  ...d,
                                  subFunctions: d.subFunctions.map((item, i) => i === idx ? { ...item, guestCount: val } : item)
                                }));
                              }}
                              style={{ fontSize: '0.78rem', padding: '0.25rem 0.4rem' }}
                              required
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.15rem' }}>Plate Rate (₹)</label>
                            <input
                              type="number"
                              min="0"
                              step="10"
                              className="form-input"
                              placeholder="Price per plate"
                              value={sf.pricePerPlate !== undefined ? sf.pricePerPlate : (selectedEvent.billing?.pricePerPlate || selectedEvent.pricePerPlate || 800)}
                              onChange={e => {
                                const val = parseFloat(e.target.value) || 0;
                                setEditDraft(d => ({
                                  ...d,
                                  subFunctions: d.subFunctions.map((item, i) => i === idx ? { ...item, pricePerPlate: val } : item)
                                }));
                              }}
                              style={{ fontSize: '0.78rem', padding: '0.25rem 0.4rem' }}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.15rem' }}>Serving Style</label>
                            <select
                              className="form-input"
                              value={sf.servingType || sf.serviceStyle || 'Buffet'}
                              onChange={e => {
                                const val = e.target.value;
                                setEditDraft(d => ({
                                  ...d,
                                  subFunctions: d.subFunctions.map((item, i) => i === idx ? { ...item, servingType: val, serviceStyle: val } : item)
                                }));
                              }}
                              style={{ fontSize: '0.78rem', padding: '0.25rem 0.4rem' }}
                            >
                              <option value="Buffet">Buffet</option>
                              <option value="Plantain Leaf">Plantain Leaf</option>
                              <option value="VIP Table Service">VIP Table Service</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {(selectedEvent.subFunctions || []).map(sf => (
                      <div key={sf.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem', border: '1px solid var(--border-color)', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.55)' }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{sf.name}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', gap: '0.75rem', marginTop: '0.15rem', flexWrap: 'wrap', alignItems: 'center' }}>
                            <span>{sf.date || selectedEvent.date}</span>
                            <span className="badge badge-info" style={{ fontSize: '0.68rem', padding: '0.1rem 0.4rem' }}>{sf.servingType || sf.serviceStyle || 'Buffet'}</span>
                            {(sf.startTime || sf.time) && <span>🕒 {sf.startTime || sf.time}{sf.endTime ? ` - ${sf.endTime}` : ''}</span>}
                            <span>Rate: ₹{sf.pricePerPlate || selectedEvent.billing?.pricePerPlate || selectedEvent.pricePerPlate || 800}/plate</span>
                            <span>{(sf.menuItems || []).length} Dishes</span>
                          </div>
                          {sf.clientNotes && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.35rem', fontStyle: 'italic', background: 'rgba(156,21,25,0.04)', padding: '0.25rem 0.5rem', borderRadius: '4px', borderLeft: '2px solid var(--color-primary)' }}>
                              <strong style={{ color: 'var(--color-primary)' }}>Instructions:</strong> {sf.clientNotes}
                            </div>
                          )}
                        </div>
                        <span className="badge badge-info">{sf.guestCount} Pax</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Add-ons Section */}
              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <div>
                    <h3 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Configured Add-ons ({editDraft ? editDraft.addons?.length || 0 : selectedEvent.addons?.length || 0})
                    </h3>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Additional offerings, services, and live counters</div>
                  </div>
                  {editDraft && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={() => {
                        const totalPax = (editDraft.subFunctions || []).reduce((acc, sf) => acc + (parseInt(sf.guestCount, 10) || 0), 0) || 100;
                        const newAddon = {
                          id: `addon-${Date.now()}-${(editDraft.addons || []).length}`,
                          category: 'Welcome Drinks & Starters',
                          item: '',
                          quantity: totalPax,
                          pax: totalPax,
                          useEventPax: false,
                          appliesTo: 'All Event',
                          subFunctionName: 'All Event',
                          rate: 0,
                          price: 0,
                          notes: ''
                        };
                        setEditDraft(d => ({ ...d, addons: [...(d.addons || []), newAddon] }));
                      }}
                      style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                    >
                      <Plus size={12} /> Add Add-on
                    </button>
                  )}
                </div>

                {editDraft ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    {(editDraft.addons || []).map((addon, idx) => {
                      const totalPax = (editDraft.subFunctions || []).reduce((acc, sf) => acc + (parseInt(sf.guestCount, 10) || 0), 0) || 100;
                      const isCustom = addon.category === 'Manual / Custom' || !PREDEFINED_ADDON_CATEGORIES.includes(addon.category);
                      const qty = Number(addon.quantity !== undefined ? addon.quantity : (addon.pax || 0));
                      const rate = Number(addon.rate !== undefined ? addon.rate : (addon.price || 0));
                      const lineTotal = qty * rate;

                      return (
                        <div key={addon.id || idx} style={{ padding: '0.75rem', border: '1px solid var(--border-color)', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.75)', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.5fr auto', gap: '0.4rem', alignItems: 'center' }}>
                            <select
                              className="form-input"
                              value={isCustom ? 'Manual / Custom' : addon.category}
                              onChange={e => {
                                const val = e.target.value;
                                setEditDraft(d => ({
                                  ...d,
                                  addons: d.addons.map((item, i) => i === idx ? {
                                    ...item,
                                    category: val,
                                    customCategory: val === 'Manual / Custom' ? (item.customCategory || item.category || '') : ''
                                  } : item)
                                }));
                              }}
                              style={{ fontSize: '0.82rem', padding: '0.3rem 0.5rem' }}
                            >
                              {ADDON_CATEGORIES.map(cat => (
                                <option key={cat} value={cat}>{cat}</option>
                              ))}
                            </select>

                            <input
                              className="form-input"
                              placeholder="Item / Details (e.g. Vanilla Ice Cream)"
                              list="dishes-datalist"
                              value={addon.item || addon.name || ''}
                              onChange={e => {
                                const val = e.target.value;
                                setEditDraft(d => ({
                                  ...d,
                                  addons: d.addons.map((item, i) => i === idx ? { ...item, item: val, name: val } : item)
                                }));
                              }}
                              style={{ fontSize: '0.82rem', padding: '0.3rem 0.5rem' }}
                            />

                            <button
                              type="button"
                              className="btn btn-danger btn-small"
                              onClick={() => {
                                setEditDraft(d => ({
                                  ...d,
                                  addons: d.addons.filter((_, i) => i !== idx)
                                }));
                              }}
                              style={{ padding: '0.25rem 0.4rem' }}
                              title="Remove Add-on"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>

                          {isCustom && (
                            <div>
                              <input
                                type="text"
                                className="form-input"
                                placeholder="Enter custom category name (e.g. Live Mocktails, Paan Counter)"
                                value={addon.customCategory !== undefined ? addon.customCategory : (addon.category !== 'Manual / Custom' ? addon.category : '')}
                                onChange={e => {
                                  const val = e.target.value;
                                  setEditDraft(d => ({
                                    ...d,
                                    addons: d.addons.map((item, i) => i === idx ? { ...item, customCategory: val } : item)
                                  }));
                                }}
                                required
                                style={{ fontSize: '0.78rem', padding: '0.25rem 0.45rem', borderColor: !(addon.customCategory || (addon.category !== 'Manual / Custom' ? addon.category : '')) ? '#ef4444' : undefined }}
                              />
                            </div>
                          )}

                          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.9fr 0.9fr auto', gap: '0.4rem', alignItems: 'center' }}>
                            <div>
                              <label style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.15rem' }}>Applies to</label>
                              <select
                                className="form-input"
                                value={addon.appliesTo || 'All Event'}
                                onChange={e => {
                                  const val = e.target.value;
                                  setEditDraft(d => ({
                                    ...d,
                                    addons: d.addons.map((item, i) => i === idx ? { ...item, appliesTo: val, subFunctionName: val } : item)
                                  }));
                                }}
                                style={{ fontSize: '0.78rem', padding: '0.25rem 0.4rem' }}
                              >
                                <option value="All Event">All Event (Overall Event)</option>
                                {(editDraft.subFunctions || []).map((sf, sfIdx) => (
                                  <option key={sf.id || sfIdx} value={sf.name || `Session ${sfIdx + 1}`}>
                                    {sf.name || `Session ${sfIdx + 1}`} ({sf.guestCount || 0} Pax)
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.15rem' }}>Quantity / PAX</label>
                              <input
                                type="number"
                                min="0"
                                className="form-input"
                                placeholder="Quantity / PAX"
                                value={addon.quantity !== undefined ? addon.quantity : addon.pax}
                                onChange={e => {
                                  const numVal = parseInt(e.target.value, 10) || 0;
                                  setEditDraft(d => ({
                                    ...d,
                                    addons: d.addons.map((item, i) => i === idx ? { ...item, quantity: numVal, pax: numVal, useEventPax: false } : item)
                                  }));
                                }}
                                style={{ fontSize: '0.78rem', padding: '0.25rem 0.4rem' }}
                              />
                            </div>

                            <div>
                              <label style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.15rem' }}>Rate (₹)</label>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                className="form-input"
                                placeholder="Rate ₹"
                                value={addon.rate !== undefined ? addon.rate : (addon.price || '')}
                                onChange={e => {
                                  const numVal = parseFloat(e.target.value) || 0;
                                  setEditDraft(d => ({
                                    ...d,
                                    addons: d.addons.map((item, i) => i === idx ? { ...item, rate: numVal, price: numVal } : item)
                                  }));
                                }}
                                style={{ fontSize: '0.78rem', padding: '0.25rem 0.4rem' }}
                              />
                            </div>

                            <div style={{ paddingTop: '1.1rem' }}>
                              <button
                                type="button"
                                className={`btn btn-small ${addon.useEventPax ? 'btn-primary' : 'btn-secondary'}`}
                                onClick={() => {
                                  const nextVal = !addon.useEventPax;
                                  setEditDraft(d => ({
                                    ...d,
                                    addons: d.addons.map((item, i) => i === idx ? {
                                      ...item,
                                      useEventPax: nextVal,
                                      quantity: nextVal ? totalPax : item.quantity,
                                      pax: nextVal ? totalPax : item.pax
                                    } : item)
                                  }));
                                }}
                                title={`Set to Total Event Headcount (${totalPax})`}
                                style={{ fontSize: '0.72rem', padding: '0.25rem 0.5rem', whiteSpace: 'nowrap' }}
                              >
                                {addon.useEventPax ? '✓ PAX' : 'PAX'}
                              </button>
                            </div>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', fontSize: '0.74rem', color: 'var(--text-secondary)', paddingTop: '0.15rem' }}>
                            <span>Line Total: <strong style={{ color: 'var(--text-primary)' }}>₹{lineTotal.toLocaleString('en-IN')}</strong></span>
                          </div>
                        </div>
                      );
                    })}

                    {editDraft.addons && editDraft.addons.length > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0.75rem', background: 'rgba(139, 92, 246, 0.08)', borderRadius: '6px', border: '1px solid rgba(139, 92, 246, 0.25)', fontSize: '0.8rem' }}>
                        <span style={{ fontWeight: 600, color: 'var(--color-primary)' }}>Total Add-ons Subtotal:</span>
                        <strong style={{ fontSize: '0.9rem', color: 'var(--color-primary)' }}>
                          ₹{editDraft.addons.reduce((sum, ad) => sum + ((Number(ad.quantity !== undefined ? ad.quantity : ad.pax) || 0) * (Number(ad.rate !== undefined ? ad.rate : ad.price) || 0)), 0).toLocaleString('en-IN')}
                        </strong>
                      </div>
                    )}

                    {(!editDraft.addons || editDraft.addons.length === 0) && (
                      <div style={{ textAlign: 'center', padding: '1rem', fontSize: '0.8rem', color: 'var(--text-muted)', background: 'rgba(0,0,0,0.02)', borderRadius: '6px', fontStyle: 'italic' }}>
                        No add-ons attached yet. Click "+ Add Add-on" to add water bottles, ice creams, chats, welcome drinks, etc.
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {(selectedEvent.addons && selectedEvent.addons.length > 0) ? (
                      <>
                        {selectedEvent.addons.map((ad, adIdx) => {
                          const qty = Number(ad.quantity !== undefined ? ad.quantity : (ad.pax || 0));
                          const rate = Number(ad.rate !== undefined ? ad.rate : (ad.price || 0));
                          const lineTotal = Number(ad.total !== undefined && ad.total !== null ? ad.total : (qty * rate));
                          const uom = ad.category === 'Water Bottle' ? 'Units' : 'Pax';
                          return (
                            <div key={ad.id || adIdx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.65rem 0.75rem', border: '1px solid var(--border-color)', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.55)' }}>
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                  <span className="badge badge-purple" style={{ fontWeight: 600, fontSize: '0.72rem' }}>{ad.category}</span>
                                  <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{ad.item || ad.name || 'Unnamed Add-on'}</span>
                                </div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', gap: '0.75rem', marginTop: '0.2rem', flexWrap: 'wrap' }}>
                                  <span>Applies to: <strong>{ad.appliesTo || 'All Event'}</strong></span>
                                  <span>Qty: <strong>{qty} {uom}</strong></span>
                                  {rate > 0 && <span>Rate: <strong>₹{rate} / {uom}</strong></span>}
                                </div>
                              </div>
                              <div style={{ textAlign: 'right' }}>
                                <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                                  ₹{lineTotal.toLocaleString('en-IN')}
                                </div>
                                <span className="badge badge-info" style={{ fontSize: '0.68rem' }}>{qty} {uom}</span>
                              </div>
                            </div>
                          );
                        })}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0.75rem', background: 'rgba(139, 92, 246, 0.08)', borderRadius: '6px', border: '1px solid rgba(139, 92, 246, 0.25)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                          <span style={{ fontWeight: 600, color: 'var(--color-primary)' }}>Total Add-ons:</span>
                          <strong style={{ fontSize: '0.9rem', color: 'var(--color-primary)' }}>
                            ₹{selectedEvent.addons.reduce((sum, ad) => sum + ((Number(ad.quantity !== undefined ? ad.quantity : ad.pax) || 0) * (Number(ad.rate !== undefined ? ad.rate : ad.price) || 0)), 0).toLocaleString('en-IN')}
                          </strong>
                        </div>
                      </>
                    ) : (
                      <div style={{ textAlign: 'center', padding: '0.75rem', fontSize: '0.8rem', color: 'var(--text-muted)', background: 'rgba(0,0,0,0.02)', borderRadius: '6px', fontStyle: 'italic' }}>
                        No add-ons configured for this event.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Reminders & Follow-up Section (Enquiry and Booking Reminders) */}
              <div style={{ padding: '1rem', background: selectedEvent.status === 'Inquiry' ? 'rgba(245, 158, 11, 0.05)' : 'rgba(255,255,255,0.02)', border: selectedEvent.status === 'Inquiry' ? '1px solid rgba(245, 158, 11, 0.25)' : '1px solid var(--border-color)', borderRadius: '10px', marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Bell size={16} style={{ color: selectedEvent.status === 'Inquiry' ? 'var(--color-warning)' : 'var(--color-primary)' }} />
                    <h3 style={{ fontSize: '0.9rem', margin: 0, fontWeight: 700 }}>
                      Follow-up Reminders {selectedEvent.status === 'Inquiry' && <span className="badge badge-warning" style={{ fontSize: '0.7rem', marginLeft: '0.3rem' }}>Enquiry Follow-up</span>}
                    </h3>
                  </div>
                  <button
                    className={`btn ${(selectedEvent?.reminders || []).filter(r => !r.completed).length > 0 ? 'btn-primary' : 'btn-secondary'} btn-small`}
                    onClick={() => setShowReminderForm(!showReminderForm)}
                    style={{ fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <Plus size={13} />
                    <span>{showReminderForm ? 'Cancel Reminder' : 'Add Follow-up'}</span>
                    {(selectedEvent?.reminders || []).filter(r => !r.completed).length > 0 && (
                      <span style={{ background: 'rgba(255,255,255,0.9)', color: 'var(--color-primary)', borderRadius: '10px', padding: '0.1rem 0.45rem', fontSize: '0.68rem', fontWeight: 800, marginLeft: '0.2rem' }}>
                        {(selectedEvent?.reminders || []).filter(r => !r.completed).length} Pending
                      </span>
                    )}
                  </button>
                </div>

                {/* Reminder Add Form */}
                {showReminderForm && (
                  <form onSubmit={handleAddReminder} style={{ background: 'rgba(255, 255, 255, 0.5)', padding: '0.85rem', borderRadius: '8px', marginBottom: '0.85rem', border: '1px solid var(--border-color)' }}>
                    <div style={{ marginBottom: '0.5rem' }}>
                      <label className="form-label" style={{ fontSize: '0.75rem' }}>Reminder Task / Follow-up Action</label>
                      <input
                        className="form-input"
                        placeholder="e.g. Call client for menu confirmation & 20% token deposit"
                        value={reminderNote}
                        onChange={e => setReminderNote(e.target.value)}
                        required
                        style={{ fontSize: '0.85rem' }}
                      />
                    </div>

                    <div className="responsive-grid three-cols" style={{ gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <div>
                        <label className="form-label" style={{ fontSize: '0.75rem' }}>Reminder Date</label>
                        <input
                          type="date"
                          className="form-input"
                          value={reminderDate}
                          onChange={e => setReminderDate(e.target.value)}
                          required
                          style={{ fontSize: '0.82rem' }}
                        />
                      </div>
                      <div>
                        <label className="form-label" style={{ fontSize: '0.75rem' }}>Target Time</label>
                        <input
                          type="time"
                          className="form-input"
                          value={reminderTime}
                          onChange={e => setReminderTime(e.target.value)}
                          style={{ fontSize: '0.82rem' }}
                        />
                      </div>
                      <div>
                        <label className="form-label" style={{ fontSize: '0.75rem' }}>Priority</label>
                        <select
                          className="form-select"
                          value={reminderPriority}
                          onChange={e => setReminderPriority(e.target.value)}
                          style={{ fontSize: '0.82rem' }}
                        >
                          <option value="High">High Priority</option>
                          <option value="Medium">Medium Priority</option>
                          <option value="Low">Low Priority</option>
                        </select>
                      </div>
                    </div>

                    {/* Quick Presets */}
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '0.6rem' }}>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Quick Presets:</span>
                      <button type="button" className="btn btn-secondary btn-small" style={{ fontSize: '0.7rem', padding: '0.15rem 0.4rem' }} onClick={() => handleQuickPresetDate(1)}>+ Tomorrow</button>
                      <button type="button" className="btn btn-secondary btn-small" style={{ fontSize: '0.7rem', padding: '0.15rem 0.4rem' }} onClick={() => handleQuickPresetDate(3)}>+ 3 Days</button>
                      <button type="button" className="btn btn-secondary btn-small" style={{ fontSize: '0.7rem', padding: '0.15rem 0.4rem' }} onClick={() => handleQuickPresetDate(7)}>+ 1 Week</button>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.4rem' }}>
                      <button type="button" className="btn btn-secondary btn-small" onClick={() => setShowReminderForm(false)}>Cancel</button>
                      <button type="submit" className="btn btn-primary btn-small">Save Reminder</button>
                    </div>
                  </form>
                )}

                {/* Reminders List */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  {(selectedEvent.reminders || []).length > 0 ? (
                    selectedEvent.reminders.map(rem => (
                      <div
                        key={rem.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '0.5rem 0.75rem',
                          background: rem.completed ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.03)',
                          border: rem.completed ? '1px solid rgba(255,255,255,0.05)' : '1px solid var(--border-color)',
                          borderRadius: '6px',
                          opacity: rem.completed ? 0.65 : 1
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1 }}>
                          <button
                            type="button"
                            onClick={() => handleToggleReminderStatus(rem.id)}
                            style={{
                              background: rem.completed ? 'var(--color-success)' : 'transparent',
                              border: rem.completed ? 'none' : '1px solid var(--border-color)',
                              borderRadius: '50%',
                              width: '18px',
                              height: '18px',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: 0,
                              color: '#fff'
                            }}
                          >
                            {rem.completed && <Check size={12} />}
                          </button>
                          <div>
                            <div style={{ fontSize: '0.85rem', textDecoration: rem.completed ? 'line-through' : 'none', fontWeight: rem.completed ? 400 : 600 }}>
                              {rem.note}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                              <span>{rem.date} at {rem.time || '10:00'}</span>
                              <span style={{
                                color: rem.priority === 'High' ? '#ef4444' : rem.priority === 'Medium' ? '#f59e0b' : '#10b981',
                                fontWeight: 600
                              }}>
                                {rem.priority} Priority
                              </span>
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '0.25rem' }}>
                          {!rem.completed && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-small"
                              onClick={() => handleSnoozeReminder(rem.id, 2)}
                              title="Snooze 2 Days"
                              style={{ fontSize: '0.68rem', padding: '0.15rem 0.35rem' }}
                            >
                              +2d Snooze
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-danger btn-small"
                            onClick={() => handleDeleteReminder(rem.id)}
                            style={{ padding: '0.15rem 0.35rem' }}
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontStyle: 'italic', padding: '0.3rem 0' }}>
                      No follow-up reminders scheduled for this booking file.
                    </div>
                  )}
                </div>
              </div>

              {/* Status Adjuster */}
              <div>
                <h3 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Booking Lifecycle Status
                </h3>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {['Inquiry', 'Confirmed', 'Completed'].map(status => {
                    const isActive = (editDraft ? editDraft.status : selectedEvent.status) === status;
                    return (
                      <button
                        key={status}
                        onClick={() => editDraft ? setEditDraft(d => ({ ...d, status })) : updateEvent({ ...selectedEvent, status })}
                        className="btn btn-small"
                        style={{
                          flexGrow: 1,
                          background: isActive ? 'var(--primary-grad)' : 'rgba(255,255,255,0.03)',
                          border: isActive ? 'none' : '1px solid var(--border-color)',
                          color: isActive ? '#fff' : 'var(--text-secondary)',
                          cursor: 'pointer',
                          padding: '0.45rem',
                          fontWeight: 600
                        }}
                      >
                        {status}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Booking & Sales Audit Trail */}
              <div style={{ marginTop: '1.25rem', padding: '0.9rem 1rem', background: 'rgba(255, 255, 255, 0.65)', border: '1px solid var(--border-color)', borderRadius: '10px' }}>
                <h3 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <User size={14} style={{ color: 'var(--color-primary)' }} />
                  Booking & Sales Audit Trail
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: '0.6rem', fontSize: '0.78rem' }}>
                  <div>
                    <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.7rem' }}>Sales Executive / Booked By</span>
                    <strong style={{ color: 'var(--text-primary)' }}>
                      {selectedEvent.salesExecutive || selectedEvent.createdByName || selectedEvent.createdBy || 'Direct Booking'}
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.7rem' }}>Creator Account ID</span>
                    <strong style={{ color: 'var(--text-primary)' }}>
                      {selectedEvent.createdBy || 'Legacy System'}
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.7rem' }}>Booking Created On</span>
                    <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                      {selectedEvent.createdAt
                        ? (isNaN(new Date(selectedEvent.createdAt).getTime()) ? selectedEvent.createdAt : new Date(selectedEvent.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }))
                        : (selectedEvent.date || 'Pre-existing record')}
                    </span>
                  </div>
                  {(selectedEvent.updatedBy || selectedEvent.updatedByName || selectedEvent.updatedAt) && (
                    <>
                      <div>
                        <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.7rem' }}>Last Modified By</span>
                        <strong style={{ color: 'var(--text-primary)' }}>
                          {selectedEvent.updatedByName || selectedEvent.updatedBy || '—'}
                        </strong>
                      </div>
                      <div>
                        <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.7rem' }}>Last Modified On</span>
                        <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                          {selectedEvent.updatedAt
                            ? (isNaN(new Date(selectedEvent.updatedAt).getTime()) ? selectedEvent.updatedAt : new Date(selectedEvent.updatedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }))
                            : '—'}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>

            </div>
          ) : (
            <div className="glass-card" style={{ background: 'rgba(255, 255, 255, 0.65)', borderStyle: 'dashed', textAlign: 'center', padding: '3.5rem', color: 'var(--text-secondary)' }}>
              <Clipboard size={48} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
              <p>Select a parent Event ID file from the records list to access customer contact details, multi-dates, and follow-up reminders.</p>
            </div>
          )}
        </div>

      </div>

      {/* Creation Modal with Multi-Date Support */}
      {showCreateModal && (
        <div className="modal-overlay">
          <form className="modal-content" onSubmit={handleSubmit} style={{ maxWidth: '640px' }}>
            <div className="modal-header">
              <h2 style={{ fontSize: '1.2rem' }}>Initiate Booking & Event ID File</h2>
              <button type="button" className="btn btn-secondary btn-small" onClick={() => setShowCreateModal(false)}><X size={14} /></button>
            </div>
            
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: '75%', overflowY: 'auto' }}>
              <div className="form-group">
                <label className="form-label">Client Full Name</label>
                <input className="form-input" placeholder="e.g. Anil Patel" value={clientName} onChange={e => setClientName(e.target.value)} required />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Client Mobile No</label>
                  <input className="form-input" placeholder="+91" value={clientPhone} onChange={e => setClientPhone(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Client Email Address</label>
                  <input className="form-input" type="email" placeholder="client@domain.com" value={clientEmail} onChange={e => setClientEmail(e.target.value)} />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Event Occasion Type</label>
                  <input
                    list="event-type-options"
                    className="form-input"
                    placeholder="Type or select occasion…"
                    value={eventType}
                    onChange={e => setEventType(e.target.value)}
                  />
                  <datalist id="event-type-options">
                    <option value="Micro Event" />
                    <option value="Wedding Reception" />
                    <option value="Engagement Ceremony" />
                    <option value="Corporate Dinner" />
                    <option value="Birthday Party" />
                    <option value="Anniversary Celebration" />
                    <option value="Baby Shower" />
                    <option value="Farewell Party" />
                    <option value="Conference Lunch" />
                  </datalist>
                </div>
                <div className="form-group">
                  <label className="form-label">Execution Venue</label>
                  <input
                    list="venue-options"
                    className="form-input"
                    placeholder="Type custom location or select venue…"
                    value={venueSearchInput}
                    onChange={e => {
                      const val = e.target.value;
                      setVenueSearchInput(val);
                      const matched = venues.find(v => v.name.toLowerCase() === val.toLowerCase());
                      setVenueId(matched ? matched.id : val);
                    }}
                  />
                  <datalist id="venue-options">
                    {venues.map(v => (
                      <option key={v.id} value={v.name}>{v.name} (Max {v.capacity} Pax · ₹{v.price.toLocaleString('en-IN')})</option>
                    ))}
                  </datalist>
                </div>
              </div>

              {/* Multi-Date Selector Box */}
              <div style={{ background: 'rgba(255, 255, 255, 0.5)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                <label className="form-label" style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <CalendarDays size={16} className="accent-text" />
                  Event Execution Dates (Primary & Multi-Date Support)
                </label>

                <div className="form-row" style={{ marginBottom: '0.5rem' }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Primary / Commencement Date</label>
                    <input className="form-input" type="date" value={primaryDate} onChange={e => setPrimaryDate(e.target.value)} required />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Billing Price per Plate ({companyProfile?.currency || '₹'})</label>
                    <input className="form-input" type="number" placeholder="800" value={pricePerPlate} onChange={e => setPricePerPlate(e.target.value)} />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Agency Commission (%)</label>
                    <input className="form-input" type="number" min="0" max="100" step="0.1" placeholder="0" value={commissionRate} onChange={e => setCommissionRate(e.target.value)} />
                  </div>
                </div>

                {/* Additional Dates Chips & Adder */}
                <div style={{ marginTop: '0.6rem' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Additional Execution Dates:</span>
                  
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.35rem', marginBottom: '0.5rem' }}>
                    {additionalDates.map((dt, idx) => (
                      <span
                        key={idx}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          background: 'rgba(156, 21, 25, 0.06)',
                          border: '1px solid var(--color-primary)',
                          color: '#fff',
                          padding: '0.15rem 0.45rem',
                          borderRadius: '4px',
                          fontSize: '0.75rem'
                        }}
                      >
                        <Calendar size={11} />
                        <span>{dt}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveAdditionalDate(dt)}
                          style={{ background: 'none', border: 'none', color: '#000000', cursor: 'pointer', padding: 0, display: 'flex' }}
                        >
                          <LucideX size={12} />
                        </button>
                      </span>
                    ))}
                    {additionalDates.length === 0 && (
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>No additional dates added (single-day event)</span>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                    <input
                      type="date"
                      className="form-input"
                      value={newDateInput}
                      onChange={e => setNewDateInput(e.target.value)}
                      style={{ padding: '0.3rem 0.5rem', fontSize: '0.8rem', maxWidth: '200px' }}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={handleAddDateToCreation}
                      style={{ fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                    >
                      <Plus size={12} /> + Add Another Date
                    </button>
                  </div>
                </div>
              </div>

              {/* Sub-functions builder */}
              <div style={{ background: 'rgba(255, 255, 255, 0.5)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <h4 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0 }}>Event Sub-functions & Headcounts</h4>
                  <button type="button" className="btn btn-secondary btn-small" onClick={addSubFunctionRow}>
                    <Plus size={12} /> Add Sub-function
                  </button>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '160px', overflowY: 'auto' }}>
                  {subFunctionsList.map((sf, index) => (
                    <div key={index} style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                      <input
                        className="form-input"
                        placeholder="e.g. Wedding Lunch"
                        value={sf.name}
                        onChange={e => updateSubFunctionRow(index, 'name', e.target.value)}
                        style={{ flexGrow: 2, fontSize: '0.82rem' }}
                        required
                      />
                      <input
                        type="date"
                        className="form-input"
                        value={sf.date || primaryDate}
                        onChange={e => updateSubFunctionRow(index, 'date', e.target.value)}
                        style={{ width: '135px', fontSize: '0.82rem' }}
                        title="Subfunction execution date"
                      />
                      <select
                        className="form-input"
                        value={sf.servingType || sf.serviceStyle || 'Buffet'}
                        onChange={e => {
                          updateSubFunctionRow(index, 'servingType', e.target.value);
                          updateSubFunctionRow(index, 'serviceStyle', e.target.value);
                        }}
                        style={{ width: '130px', fontSize: '0.82rem' }}
                        title="Serving Style"
                      >
                        <option value="Buffet">Buffet</option>
                        <option value="Plantain Leaf">Plantain Leaf</option>
                        <option value="VIP Table Service">VIP Table Service</option>
                      </select>
                      <input
                        className="form-input"
                        type="number"
                        placeholder="Pax"
                        value={sf.guestCount}
                        onChange={e => updateSubFunctionRow(index, 'guestCount', parseInt(e.target.value, 10))}
                        style={{ width: '75px', fontSize: '0.82rem' }}
                        required
                      />
                      <button
                        type="button"
                        className="btn btn-danger btn-small"
                        onClick={() => removeSubFunctionRow(index)}
                        disabled={subFunctionsList.length === 1}
                        style={{ padding: '0.35rem' }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Add-ons builder */}
              <div style={{ background: 'rgba(255, 255, 255, 0.5)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-color)', marginTop: '0.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <div>
                    <h4 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Add-ons ({addonsList.length})
                    </h4>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Additional offerings, services, and live counters</div>
                  </div>
                  <button type="button" className="btn btn-secondary btn-small" onClick={handleAddAddonToCreation} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem' }}>
                    <Plus size={12} /> + Add Add-on
                  </button>
                </div>

                {addonsList.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '0.85rem', fontSize: '0.78rem', color: 'var(--text-muted)', background: 'rgba(0,0,0,0.02)', borderRadius: '6px', fontStyle: 'italic' }}>
                    No add-ons added yet. Click "+ Add Add-on" to configure welcome drinks, ice creams, chats, water bottles, etc.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', maxHeight: '180px', overflowY: 'auto' }}>
                    {addonsList.map((addon, index) => {
                      const totalEventPax = subFunctionsList.reduce((acc, sf) => acc + (parseInt(sf.guestCount, 10) || 0), 0) || 100;
                      const isCustom = addon.category === 'Manual / Custom' || !PREDEFINED_ADDON_CATEGORIES.includes(addon.category);
                      const qty = Number(addon.quantity !== undefined ? addon.quantity : (addon.pax || 0));
                      const rate = Number(addon.rate !== undefined ? addon.rate : (addon.price || 0));
                      const lineTotal = qty * rate;

                      return (
                        <div key={addon.id || index} style={{ padding: '0.65rem', border: '1px solid var(--border-color)', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.85)', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.5fr auto', gap: '0.4rem', alignItems: 'center' }}>
                            <select
                              className="form-input"
                              value={isCustom ? 'Manual / Custom' : addon.category}
                              onChange={e => updateCreationAddon(index, 'category', e.target.value)}
                              style={{ fontSize: '0.8rem', padding: '0.3rem 0.5rem' }}
                            >
                              {ADDON_CATEGORIES.map(cat => (
                                <option key={cat} value={cat}>{cat}</option>
                              ))}
                            </select>

                            <input
                              className="form-input"
                              placeholder="Item / Details (e.g. Fresh Lime Juice)"
                              list="dishes-datalist"
                              value={addon.item || addon.name || ''}
                              onChange={e => updateCreationAddon(index, 'item', e.target.value)}
                              style={{ fontSize: '0.8rem', padding: '0.3rem 0.5rem' }}
                            />

                            <button
                              type="button"
                              className="btn btn-danger btn-small"
                              onClick={() => removeCreationAddon(index)}
                              style={{ padding: '0.3rem 0.45rem' }}
                              title="Remove Add-on"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>

                          {isCustom && (
                            <div>
                              <input
                                type="text"
                                className="form-input"
                                placeholder="Enter custom category name (e.g. Live Mocktails, Paan Counter)"
                                value={addon.customCategory || ''}
                                onChange={e => updateCreationAddon(index, 'customCategory', e.target.value)}
                                required
                                style={{ fontSize: '0.78rem', padding: '0.25rem 0.45rem', borderColor: !addon.customCategory ? '#ef4444' : undefined }}
                              />
                            </div>
                          )}

                          <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 0.9fr 0.9fr auto', gap: '0.4rem', alignItems: 'center' }}>
                            <div>
                              <label style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.1rem' }}>Applies to</label>
                              <select
                                className="form-input"
                                value={addon.appliesTo || 'All Event'}
                                onChange={e => updateCreationAddon(index, 'appliesTo', e.target.value)}
                                style={{ fontSize: '0.78rem', padding: '0.25rem 0.4rem' }}
                              >
                                <option value="All Event">All Event (Overall Event)</option>
                                {subFunctionsList.map((sf, sfIdx) => (
                                  <option key={sf.id || sfIdx} value={sf.name || `Session ${sfIdx + 1}`}>
                                    {sf.name || `Session ${sfIdx + 1}`} ({sf.guestCount || 0} Pax)
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.1rem' }}>Qty / PAX</label>
                              <input
                                type="number"
                                min="0"
                                className="form-input"
                                placeholder="Quantity / PAX"
                                value={addon.quantity !== undefined ? addon.quantity : addon.pax}
                                onChange={e => updateCreationAddon(index, 'quantity', e.target.value)}
                                style={{ fontSize: '0.78rem', padding: '0.25rem 0.4rem' }}
                              />
                            </div>

                            <div>
                              <label style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.1rem' }}>Rate (₹)</label>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                className="form-input"
                                placeholder="Rate ₹"
                                value={addon.rate !== undefined ? addon.rate : (addon.price || '')}
                                onChange={e => updateCreationAddon(index, 'rate', e.target.value)}
                                style={{ fontSize: '0.78rem', padding: '0.25rem 0.4rem' }}
                              />
                            </div>

                            <div style={{ paddingTop: '1rem' }}>
                              <button
                                type="button"
                                className={`btn btn-small ${addon.useEventPax ? 'btn-primary' : 'btn-secondary'}`}
                                onClick={() => updateCreationAddon(index, 'useEventPax', !addon.useEventPax)}
                                title={`Sync with Event PAX (${totalEventPax})`}
                                style={{ fontSize: '0.72rem', padding: '0.25rem 0.5rem', whiteSpace: 'nowrap' }}
                              >
                                {addon.useEventPax ? '✓ PAX' : 'PAX'}
                              </button>
                            </div>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', fontSize: '0.74rem', color: 'var(--text-secondary)', paddingTop: '0.15rem' }}>
                            <span>Line Total: <strong style={{ color: 'var(--text-primary)' }}>₹{lineTotal.toLocaleString('en-IN')}</strong></span>
                          </div>
                        </div>
                      );
                    })}

                    {addonsList.length > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.45rem 0.65rem', background: 'rgba(139, 92, 246, 0.08)', borderRadius: '6px', border: '1px solid rgba(139, 92, 246, 0.25)', fontSize: '0.78rem', marginTop: '0.2rem' }}>
                        <span style={{ fontWeight: 600, color: 'var(--color-primary)' }}>Total Add-ons Subtotal:</span>
                        <strong style={{ fontSize: '0.85rem', color: 'var(--color-primary)' }}>
                          ₹{addonsList.reduce((sum, ad) => sum + ((Number(ad.quantity !== undefined ? ad.quantity : ad.pax) || 0) * (Number(ad.rate !== undefined ? ad.rate : ad.price) || 0)), 0).toLocaleString('en-IN')}
                        </strong>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Event Instructions / Directives */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontWeight: 600 }}>Special Event Instructions & Directives</label>
                <textarea
                  className="form-input"
                  rows={2}
                  value={eventInstructions}
                  onChange={e => setEventInstructions(e.target.value)}
                  placeholder="Special dietary guidelines, delivery timings, VIP requirements, payment directives..."
                  style={{ fontSize: '0.82rem', resize: 'vertical' }}
                />
              </div>

            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                {isSubmitting ? 'Creating Event...' : 'Generate Event Master File'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Database-driven dishes auto-complete datalist */}
      <datalist id="dishes-datalist">
        {(dishes || []).map((d, i) => (
          <option key={d.id || d._id || i} value={d.name}>
            {d.dishNumber ? `[${d.dishNumber}] ` : ''}{d.category ? `[${d.category}] ` : ''}{d.name}
          </option>
        ))}
      </datalist>

    </div>
  );
};

export default EventBooking;

