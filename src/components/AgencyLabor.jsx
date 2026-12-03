import React, { useContext, useState } from 'react';
import { AppContext } from '../context/AppContext';
import { generateEventLaborRosterPdf, downloadPdfBlob } from '../utils/pdfGenerator';
import SearchableSelect from './Shared/SearchableSelect';
import {
  Users,
  UserCheck,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  Phone,
  IndianRupee,
  Briefcase,
  Building2,
  ShieldCheck,
  Search,
  Clock,
  Award,
  Calendar,
  CalendarDays,
  Check,
  X as LucideX,
  Filter,
  Upload,
  Download,
  FileSpreadsheet,
  AlertTriangle,
  Eye
} from 'lucide-react';

const AgencyLabor = () => {
  const {
    currentRole,
    currentUser,
    events,
    updateEvent,
    saveEventLaborAllocations,
    agencies,
    addAgency,
    updateAgency,
    deleteAgency,
    laborRates,
    setLaborRates,
    addLaborRate,
    updateLaborRate,
    deleteLaborRate,
    labourWorkers,
    addLabourWorker,
    updateLabourWorker,
    deleteLabourWorker,
    labourAttendance,
    addLabourAttendance,
    updateLabourAttendance,
    deleteLabourAttendance,
    batchAddLabourAttendance,
    refreshEventTotals,
    recordLabourAdvance,
    labourCategories = [],
    companyProfile
  } = useContext(AppContext);

  const PREDEFINED_LABOUR_CATEGORIES = [
    'Head Cook',
    'Assistant Cook',
    'Sweet Master',
    'Sweet Assistant',
    'Management',
    'Grinders',
    'Cutting and Supply',
    'Loaders',
    'Cleaners',
    'Ladies Supply',
    'Coffee Duty',
    'Rotti'
  ];

  const availableLabourCategories = React.useMemo(() => {
    const list = [...PREDEFINED_LABOUR_CATEGORIES];
    if (Array.isArray(labourCategories)) {
      labourCategories.forEach(c => {
        const name = typeof c === 'string' ? c : c?.name;
        if (name && name !== 'Manual / Custom' && !list.includes(name)) {
          list.push(name);
        }
      });
    }
    if (Array.isArray(laborRates)) {
      laborRates.forEach(r => {
        if (r?.type && !list.includes(r.type)) {
          list.push(r.type);
        }
      });
    }
    return list;
  }, [labourCategories, laborRates]);

  const availableCategoryFilterOptions = React.useMemo(() => {
    const list = [...availableLabourCategories];
    if (Array.isArray(labourWorkers)) {
      labourWorkers.forEach(w => {
        const cat = w.category || w.labourCategory;
        if (cat && cat !== 'Manual / Custom' && !list.includes(cat)) {
          list.push(cat);
        }
      });
    }
    return list;
  }, [availableLabourCategories, labourWorkers]);

  const [activeSubTab, setActiveSubTab] = useState('directory'); // 'directory' | 'attendance' | 'roster' | 'payouts' | 'agencies'
  
  // Selection states for Event Roster (Direct Worker Directory Assignment)
  const [selectedEventId, setSelectedEventId] = useState(events[0]?.id || '');
  const [rosterWorkerSearch, setRosterWorkerSearch] = useState('');
  const [rosterCategoryFilter, setRosterCategoryFilter] = useState('All');
  const [rosterAvailabilityFilter, setRosterAvailabilityFilter] = useState('All');
  const [selectedWorkerIds, setSelectedWorkerIds] = useState([]);
  const [rosterShiftDate, setRosterShiftDate] = useState(events[0]?.date || new Date().toISOString().split('T')[0]);
  const [rosterShiftName, setRosterShiftName] = useState('Full Day');
  const [rosterRoleOverride, setRosterRoleOverride] = useState('__WORKER_DEFAULT__');
  const [rosterShiftCount, setRosterShiftCount] = useState('1');
  const [rosterCustomRate, setRosterCustomRate] = useState('');
  const [rosterError, setRosterError] = useState('');
  const [rosterSuccess, setRosterSuccess] = useState('');

  // Allocation Edit & Audit View Modals
  const [editingAllocation, setEditingAllocation] = useState(null); // { index, data }
  const [viewingAllocation, setViewingAllocation] = useState(null);

  // Master Rate Card Add/Edit State
  const [newRateForm, setNewRateForm] = useState({ type: '', rate: '' });
  const [editingRateId, setEditingRateId] = useState(null);

  // Search & Filter
  const [searchWorkerTerm, setSearchWorkerTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Advance Payment Modal State
  const [isAdvanceModalOpen, setIsAdvanceModalOpen] = useState(false);
  const [selectedWorkerForAdvance, setSelectedWorkerForAdvance] = useState(null);
  const [advanceForm, setAdvanceForm] = useState({
    amount: '',
    date: new Date().toISOString().split('T')[0],
    notes: ''
  });

  // Attendance Filters & Form
  const [attendanceDateFilter, setAttendanceDateFilter] = useState('');
  const [attendanceWorkerFilter, setAttendanceWorkerFilter] = useState('All');
  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState(false);
  const [editingAttendance, setEditingAttendance] = useState(null);
  const [attendanceForm, setAttendanceForm] = useState({
    workerId: labourWorkers[0]?.id || '',
    date: new Date().toISOString().split('T')[0],
    eventId: events[0]?.id || '',
    shiftType: 'Full Day',
    shifts: 1,
    dailyRate: 900,
    status: 'Present',
    notes: ''
  });

  // Worker Modal State
  const [isWorkerModalOpen, setIsWorkerModalOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState(null);
  const [selectedCategoryDropdown, setSelectedCategoryDropdown] = useState('Head Cook');
  const [customLabourCategory, setCustomLabourCategory] = useState('');
  const [showSecondPhone, setShowSecondPhone] = useState(false);
  const [secondPhone, setSecondPhone] = useState('');
  const [workerValidationError, setWorkerValidationError] = useState('');
  const [workerForm, setWorkerForm] = useState({
    name: '',
    role: 'Waiter / Service Staff',
    category: 'Head Cook',
    phone: '',
    dailyRate: 900,
    advancePayment: 0,
    type: 'Direct',
    agencyId: 'Direct Hire',
    status: 'Active'
  });

  const handleOpenAddWorker = () => {
    setEditingWorker(null);
    setSelectedCategoryDropdown('Head Cook');
    setCustomLabourCategory('');
    setShowSecondPhone(false);
    setSecondPhone('');
    setWorkerValidationError('');
    setWorkerForm({
      name: '',
      role: 'Waiter / Service Staff',
      category: 'Head Cook',
      phone: '',
      dailyRate: 900,
      advancePayment: 0,
      type: 'Direct',
      agencyId: 'Direct Hire',
      status: 'Active'
    });
    setIsWorkerModalOpen(true);
  };

  const handleOpenEditWorker = (w) => {
    setEditingWorker(w);
    const workerCat = w.category || w.labourCategory || 'Head Cook';
    const isPredefined = availableLabourCategories.includes(workerCat);
    if (isPredefined) {
      setSelectedCategoryDropdown(workerCat);
      setCustomLabourCategory('');
    } else {
      setSelectedCategoryDropdown('Manual / Custom');
      setCustomLabourCategory(workerCat);
    }

    const secPh = w.secondaryPhone || w.secondaryPhoneNumber || '';
    if (secPh) {
      setShowSecondPhone(true);
      setSecondPhone(secPh);
    } else {
      setShowSecondPhone(false);
      setSecondPhone('');
    }

    setWorkerValidationError('');
    setWorkerForm({
      name: w.name || '',
      role: w.role || 'Waiter / Service Staff',
      category: workerCat,
      phone: w.phone || w.phoneNumber || '',
      dailyRate: w.dailyRate !== undefined ? w.dailyRate : 900,
      advancePayment: w.advancePayment || 0,
      type: w.type || 'Direct',
      agencyId: w.agencyId || 'Direct Hire',
      status: w.status || 'Active'
    });
    setIsWorkerModalOpen(true);
  };

  // Agency Modal State
  const [isAgencyModalOpen, setIsAgencyModalOpen] = useState(false);
  const [editingAgency, setEditingAgency] = useState(null);
  const [agencyForm, setAgencyForm] = useState({
    name: '',
    contact: '',
    phone: '',
    categories: ['Waiter / Service Staff', 'Captain/Supervisor']
  });

  // Bulk Attendance Upload State
  const [isBulkUploadModalOpen, setIsBulkUploadModalOpen] = useState(false);
  const [bulkCsvText, setBulkCsvText] = useState('');
  const [parsedBulkRows, setParsedBulkRows] = useState([]);
  const [isProcessingBulk, setIsProcessingBulk] = useState(false);

  const currentEvent = events.find(e => e.id === selectedEventId);
  const roleLower = (currentRole || 'admin').toLowerCase();
  const isOps = !currentRole || roleLower === 'admin' || roleLower === 'hr' || roleLower === 'hr manager' || roleLower === 'manager' || roleLower.includes('admin') || roleLower.includes('manag');
  const isFinance = roleLower === 'accountant' || roleLower === 'accounts manager' || roleLower.includes('account');
  const isAgency = roleLower === 'agency';
  const hasWriteAccess = isOps || isFinance;

  const parseBulkAttendanceCsv = (rawText) => {
    if (!rawText.trim()) {
      setParsedBulkRows([]);
      return;
    }

    const lines = rawText.trim().split(/\r?\n/).filter(line => line.trim().length > 0);
    if (lines.length === 0) {
      setParsedBulkRows([]);
      return;
    }

    const firstLine = lines[0].toLowerCase();
    const hasHeader = firstLine.includes('date') || firstLine.includes('worker') || firstLine.includes('name');
    const dataLines = hasHeader ? lines.slice(1) : lines;

    const rows = dataLines.map((line, lineIdx) => {
      const delimiter = line.includes('\t') ? '\t' : ',';
      const cols = line.split(delimiter).map(c => c.trim().replace(/^["']|["']$/g, ''));

      const dateStr = cols[0] || '';
      const workerName = cols[1] || '';
      const roleStr = cols[2] || '';
      const shiftsStr = cols[3] || '1';
      const rateStr = cols[4] || '';
      const statusStr = cols[5] || 'Present';
      const notes = cols[6] || '';

      const errors = [];

      let formattedDate = dateStr;
      if (!dateStr) {
        errors.push('Date is missing');
      } else {
        const dMatch = dateStr.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
        const dMatchSlash = dateStr.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
        if (dMatch) {
          formattedDate = `${dMatch[1]}-${dMatch[2].padStart(2, '0')}-${dMatch[3].padStart(2, '0')}`;
        } else if (dMatchSlash) {
          formattedDate = `${dMatchSlash[3]}-${dMatchSlash[2].padStart(2, '0')}-${dMatchSlash[1].padStart(2, '0')}`;
        } else {
          errors.push('Invalid Date format (use YYYY-MM-DD or DD/MM/YYYY)');
        }
      }

      if (!workerName) {
        errors.push('Worker Name is missing');
      }

      let matchedWorker = labourWorkers.find(w => w.name.toLowerCase() === workerName.toLowerCase());
      if (!matchedWorker && workerName) {
        matchedWorker = labourWorkers.find(w => w.name.toLowerCase().includes(workerName.toLowerCase()));
      }

      const shifts = parseFloat(shiftsStr);
      if (isNaN(shifts) || shifts <= 0) {
        errors.push('Shifts multiplier must be a number > 0');
      }

      const dailyRate = rateStr ? parseFloat(rateStr) : (matchedWorker ? matchedWorker.dailyRate : 900);
      if (isNaN(dailyRate) || dailyRate < 0) {
        errors.push('Daily rate must be a valid number >= 0');
      }

      const validStatuses = ['Present', 'Half Day', 'Overtime', 'Absent', 'Leave'];
      const normalizedStatus = validStatuses.find(s => s.toLowerCase() === statusStr.toLowerCase()) || (shifts < 1 && shifts > 0 ? 'Half Day' : 'Present');

      const isDuplicate = labourAttendance.some(att => 
        att.date === formattedDate && 
        ((att.workerName && att.workerName.toLowerCase() === workerName.toLowerCase()) || 
         (matchedWorker && att.workerId === matchedWorker.id))
      );
      if (isDuplicate) {
        errors.push(`Duplicate: Attendance already logged for ${workerName} on ${formattedDate}`);
      }

      const totalWage = (shifts || 1) * (dailyRate || 0);

      return {
        rowNumber: lineIdx + 1 + (hasHeader ? 1 : 0),
        date: formattedDate,
        workerName,
        matchedWorkerId: matchedWorker?.id || null,
        workerRole: roleStr || matchedWorker?.role || 'General Staff',
        shifts: shifts || 1,
        dailyRate: dailyRate || 900,
        totalWage,
        status: normalizedStatus,
        notes,
        isValid: errors.length === 0,
        errors
      };
    });

    setParsedBulkRows(rows);
  };

  const handleCommitBulkAttendance = async () => {
    const validRows = parsedBulkRows.filter(r => r.isValid);
    if (validRows.length === 0) return;

    setIsProcessingBulk(true);
    try {
      const recordsToIngest = validRows.map((row, idx) => ({
        id: `att_bulk_${Date.now()}_${idx}`,
        workerId: row.matchedWorkerId || `lw_${Date.now()}_${idx}`,
        workerName: row.workerName,
        date: row.date,
        eventId: events[0]?.id || 'In-House Central Kitchen',
        eventName: 'Bulk Attendance Ingestion',
        shiftType: row.shifts === 0.5 ? 'Half Day (Morning)' : (row.shifts > 1 ? 'Double Shift' : 'Full Day'),
        shifts: row.shifts,
        dailyRate: row.dailyRate,
        totalWage: row.totalWage,
        status: row.status,
        notes: row.notes || 'Bulk imported via CSV'
      }));

      await batchAddLabourAttendance(recordsToIngest);
      setIsBulkUploadModalOpen(false);
      setBulkCsvText('');
      setParsedBulkRows([]);
    } catch (err) {
      console.error('Bulk attendance error:', err);
    } finally {
      setIsProcessingBulk(false);
    }
  };

  const downloadSampleAttendanceCsv = () => {
    const csvContent = "Date,Worker Name,Role,Shift Hours,Daily Rate,Status,Notes\n" +
      "2026-09-05,Sunil Varma,Head Cook / Master Chef,1,1500,Present,Lead main wedding kitchen\n" +
      "2026-09-05,Prakash Rao,Tandoor Specialist,1,1200,Present,Tandoor and Roti counter\n" +
      "2026-09-05,Anand Kumar,Assistant Cook,0.5,450,Half Day,Morning breakfast setup\n" +
      "2026-09-05,Manjunath S,Service Captain,1,1000,Present,Supervised dining hall\n";
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Attendance_Upload_Template.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const formatCurrency = (amt) => `${companyProfile?.currency || '₹'} ${Number(amt || 0).toLocaleString('en-IN')}`;

  const isValidPhone = (str) => {
    if (!str) return false;
    const trimmed = String(str).trim();
    if (/[a-zA-Z]/.test(trimmed)) return false;
    const digits = trimmed.replace(/\D/g, '');
    return digits.length >= 10 && digits.length <= 15;
  };

  // Worker Submit
  const handleWorkerSubmit = (e) => {
    e.preventDefault();
    const trimmedName = (workerForm.name || '').trim();
    if (!trimmedName) {
      setWorkerValidationError("Please enter the worker's name.");
      return;
    }

    const trimmedPhone = (workerForm.phone || '').trim();
    if (!trimmedPhone) {
      setWorkerValidationError("Please enter the primary phone number.");
      return;
    }
    if (!isValidPhone(trimmedPhone)) {
      setWorkerValidationError("Please enter a valid primary phone number (at least 10 digits).");
      return;
    }

    let finalCategory = selectedCategoryDropdown;
    if (selectedCategoryDropdown === 'Manual / Custom') {
      const trimmedCustom = (customLabourCategory || '').trim();
      if (!trimmedCustom) {
        setWorkerValidationError("Please enter the labour category.");
        return;
      }
      finalCategory = trimmedCustom;
    }

    const trimmedSecondPhone = (secondPhone || '').trim();
    if (showSecondPhone && trimmedSecondPhone) {
      if (!isValidPhone(trimmedSecondPhone)) {
        setWorkerValidationError("Please enter a valid secondary phone number (at least 10 digits).");
        return;
      }
    }

    setWorkerValidationError('');

    const payload = {
      ...workerForm,
      name: trimmedName,
      category: finalCategory,
      labourCategory: finalCategory,
      phone: trimmedPhone,
      phoneNumber: trimmedPhone,
      secondaryPhone: (showSecondPhone && trimmedSecondPhone) ? trimmedSecondPhone : '',
      secondaryPhoneNumber: (showSecondPhone && trimmedSecondPhone) ? trimmedSecondPhone : '',
      dailyRate: Number(workerForm.dailyRate),
      advancePayment: Number(workerForm.advancePayment || 0),
      initialAdvancePaid: Number(workerForm.advancePayment || 0)
    };

    if (editingWorker) {
      updateLabourWorker({ ...payload, id: editingWorker.id });
    } else {
      addLabourWorker(payload);
    }

    setIsWorkerModalOpen(false);
    setEditingWorker(null);
    setCustomLabourCategory('');
    setSecondPhone('');
    setShowSecondPhone(false);
    setSelectedCategoryDropdown('Head Cook');
    setWorkerValidationError('');
    setWorkerForm({
      name: '',
      role: 'Waiter / Service Staff',
      category: 'Head Cook',
      phone: '',
      dailyRate: 900,
      advancePayment: 0,
      type: 'Direct',
      agencyId: 'Direct Hire',
      status: 'Active'
    });
  };

  // Record Advance Payment Submit
  const handleRecordAdvance = async (e) => {
    e.preventDefault();
    if (!selectedWorkerForAdvance) return;
    const amt = parseFloat(advanceForm.amount) || 0;
    if (amt <= 0) {
      alert('Please enter a valid advance amount greater than zero.');
      return;
    }
    if (recordLabourAdvance) {
      await recordLabourAdvance(selectedWorkerForAdvance.id, {
        amount: amt,
        date: advanceForm.date || new Date().toISOString().split('T')[0],
        notes: advanceForm.notes || ''
      });
    }
    setIsAdvanceModalOpen(false);
    setSelectedWorkerForAdvance(null);
    setAdvanceForm({ amount: '', date: new Date().toISOString().split('T')[0], notes: '' });
  };

  // Attendance Form Submit
  const handleAttendanceSubmit = (e) => {
    e.preventDefault();
    const worker = labourWorkers.find(w => w.id === attendanceForm.workerId);
    const matchedEvent = events.find(ev => ev.id === attendanceForm.eventId);
    const shiftsNum = parseFloat(attendanceForm.shifts) || 1;
    const rateNum = parseFloat(attendanceForm.dailyRate) || (worker ? worker.dailyRate : 900);
    const totalWage = shiftsNum * rateNum;

    const payload = {
      id: editingAttendance ? editingAttendance.id : `att_${Date.now()}`,
      workerId: attendanceForm.workerId,
      workerName: worker ? worker.name : 'Staff Member',
      date: attendanceForm.date,
      eventId: attendanceForm.eventId || 'In-House Kitchen',
      eventName: matchedEvent ? `${matchedEvent.id} - ${matchedEvent.customer?.name}` : (attendanceForm.eventId || 'In-House Duty'),
      shiftType: attendanceForm.shiftType,
      shifts: shiftsNum,
      dailyRate: rateNum,
      totalWage,
      status: attendanceForm.status,
      notes: attendanceForm.notes
    };

    if (editingAttendance) {
      updateLabourAttendance(payload);
    } else {
      addLabourAttendance(payload);
    }

    setIsAttendanceModalOpen(false);
    setEditingAttendance(null);
    setAttendanceForm({
      workerId: labourWorkers[0]?.id || '',
      date: new Date().toISOString().split('T')[0],
      eventId: events[0]?.id || '',
      shiftType: 'Full Day',
      shifts: 1,
      dailyRate: 900,
      status: 'Present',
      notes: ''
    });
  };

  const openLogAttendanceForWorker = (worker) => {
    setEditingAttendance(null);
    setAttendanceForm({
      workerId: worker.id,
      date: new Date().toISOString().split('T')[0],
      eventId: events[0]?.id || '',
      shiftType: 'Full Day',
      shifts: 1,
      dailyRate: worker.dailyRate,
      status: 'Present',
      notes: ''
    });
    setIsAttendanceModalOpen(true);
  };

  // Agency Submit
  const handleAgencySubmit = (e) => {
    e.preventDefault();
    if (editingAgency) {
      updateAgency({ ...agencyForm, id: editingAgency.id });
    } else {
      addAgency(agencyForm);
    }
    setIsAgencyModalOpen(false);
    setEditingAgency(null);
    setAgencyForm({
      name: '',
      contact: '',
      phone: '',
      categories: ['Waiter / Service Staff', 'Captain/Supervisor']
    });
  };

  // Keep rosterShiftDate aligned when selectedEventId changes
  React.useEffect(() => {
    if (currentEvent?.date) {
      setRosterShiftDate(currentEvent.date);
    }
    setSelectedWorkerIds([]);
    setRosterError('');
  }, [selectedEventId]);

  // Resolve standard rate for a worker / category from Labour Rate Master or Worker Directory
  const getRateForRoleOrWorker = (worker, overrideRole = '__WORKER_DEFAULT__') => {
    const roleName = (overrideRole && overrideRole !== '__WORKER_DEFAULT__')
      ? overrideRole
      : (worker?.category || worker?.labourCategory || worker?.role || '');
    const matchedMaster = (laborRates || []).find(
      lr => String(lr.type || '').trim().toLowerCase() === String(roleName).trim().toLowerCase()
    );
    if (overrideRole && overrideRole !== '__WORKER_DEFAULT__' && matchedMaster) {
      return Number(matchedMaster.rate) || Number(worker?.dailyRate) || 900;
    }
    if (worker && worker.dailyRate !== undefined && !isNaN(Number(worker.dailyRate))) {
      return Number(worker.dailyRate);
    }
    return matchedMaster ? Number(matchedMaster.rate) : 900;
  };

  // Count active allocations across all active events for a worker
  const getWorkerActiveAllocationCount = (workerId) => {
    if (!workerId) return 0;
    let count = 0;
    (events || []).forEach(ev => {
      if (ev.status === 'Cancelled') return;
      (ev.laborAllocations || []).forEach(a => {
        if (a && String(a.workerId || '') === String(workerId) && a.status !== 'Cancelled') {
          count += 1;
        }
      });
    });
    return count;
  };

  // Check worker availability and scheduling conflicts for a given event, date, and shift slot
  const checkWorkerAvailability = (worker, targetEventId, targetDate, targetShiftName) => {
    if (!worker) return { available: false, reason: 'Invalid worker', conflictType: 'invalid' };
    if (worker.status === 'On Leave' || worker.status === 'Inactive') {
      return { available: false, reason: worker.status, conflictType: 'status' };
    }
    const cleanTargetDate = targetDate || currentEvent?.date || '';
    const cleanTargetShift = String(targetShiftName || 'Full Day').trim().toLowerCase();

    let sameDayDifferentShiftNote = '';
    for (const ev of (events || [])) {
      if (!ev || ev.status === 'Cancelled') continue;
      for (const alloc of (ev.laborAllocations || [])) {
        if (!alloc || alloc.status === 'Cancelled' || String(alloc.workerId || '') !== String(worker.id)) continue;
        const allocDate = alloc.shiftDate || ev.date || '';
        const allocShift = String(alloc.shiftName || 'Full Day').trim().toLowerCase();

        if (String(ev.id) === String(targetEventId)) {
          if (allocDate === cleanTargetDate && allocShift === cleanTargetShift) {
            return {
              available: false,
              reason: `Already Assigned (${alloc.shiftName || 'Full Day'})`,
              conflictType: 'duplicate'
            };
          }
          if (allocDate === cleanTargetDate) {
            sameDayDifferentShiftNote = `Also on ${alloc.shiftName || 'other shift'}`;
          }
        } else if (allocDate === cleanTargetDate) {
          const isOverlapping =
            cleanTargetShift === 'full day' ||
            allocShift === 'full day' ||
            cleanTargetShift === 'double shift' ||
            allocShift === 'double shift' ||
            cleanTargetShift === allocShift;
          if (isOverlapping) {
            return {
              available: false,
              reason: `Conflict: ${ev.id} (${alloc.shiftName || 'Full Day'})`,
              conflictType: 'schedule'
            };
          }
          sameDayDifferentShiftNote = `Booked ${ev.id} (${alloc.shiftName})`;
        }
      }
    }
    return {
      available: true,
      note: sameDayDifferentShiftNote || 'Available',
      conflictType: null
    };
  };

  // Resolve live Attendance Status for an allocated row
  const getAllocationAttendanceStatus = (alloc, eventId) => {
    if (alloc?.workerId) {
      const matchedLog = (labourAttendance || []).find(log =>
        String(log.workerId) === String(alloc.workerId) &&
        String(log.eventId) === String(eventId) &&
        (!alloc.shiftDate || !log.date || log.date === alloc.shiftDate)
      );
      if (matchedLog) return matchedLog.status || 'Present';
      return alloc.attendanceStatus || 'Pending';
    }
    return alloc?.status === 'Paid' ? 'Verified (Agency)' : (alloc?.attendanceStatus || 'Agency Pool');
  };

  // Filtered Workers for Event Roster Selection
  const filteredRosterWorkers = React.useMemo(() => {
    const q = (rosterWorkerSearch || '').trim().toLowerCase();
    return (labourWorkers || []).filter(w => {
      const wCat = w.category || w.labourCategory || '';
      const wPhone = w.phone || w.phoneNumber || '';
      const wSecPhone = w.secondaryPhone || w.secondaryPhoneNumber || '';
      const matchesSearch = !q ||
        (w.name && w.name.toLowerCase().includes(q)) ||
        (w.id && String(w.id).toLowerCase().includes(q)) ||
        (wCat && wCat.toLowerCase().includes(q)) ||
        (w.role && w.role.toLowerCase().includes(q)) ||
        (wPhone && String(wPhone).toLowerCase().includes(q)) ||
        (wSecPhone && String(wSecPhone).toLowerCase().includes(q));
      const matchesCat = rosterCategoryFilter === 'All' || wCat === rosterCategoryFilter || w.role === rosterCategoryFilter;
      if (!matchesSearch || !matchesCat) return false;
      if (rosterAvailabilityFilter === 'Available') {
        return checkWorkerAvailability(w, selectedEventId, rosterShiftDate, rosterShiftName).available;
      }
      return true;
    });
  }, [labourWorkers, rosterWorkerSearch, rosterCategoryFilter, rosterAvailabilityFilter, events, selectedEventId, rosterShiftDate, rosterShiftName]);

  const toggleRosterWorkerSelection = (worker) => {
    const avail = checkWorkerAvailability(worker, selectedEventId, rosterShiftDate, rosterShiftName);
    if (!avail.available) {
      setRosterError(`Cannot select ${worker.name}: ${avail.reason}`);
      return;
    }
    setRosterError('');
    setSelectedWorkerIds(prev =>
      prev.includes(worker.id) ? prev.filter(id => id !== worker.id) : [...prev, worker.id]
    );
  };

  // Selected workers preview & live wage calculation: Number of Workers × Number of Shifts × Rate Per Shift
  const selectedRosterWorkers = React.useMemo(() => {
    const shiftsNum = Math.max(0.5, parseFloat(rosterShiftCount) || 1);
    const hasCustomRate = rosterCustomRate !== '' && !isNaN(Number(rosterCustomRate)) && Number(rosterCustomRate) >= 0;
    const customRateVal = hasCustomRate ? Number(rosterCustomRate) : null;

    return selectedWorkerIds
      .map(id => labourWorkers.find(w => w.id === id))
      .filter(Boolean)
      .map(w => {
        const defaultRate = getRateForRoleOrWorker(w, rosterRoleOverride);
        const appliedRate = customRateVal !== null ? customRateVal : defaultRate;
        const wage = Math.round((1 * shiftsNum * appliedRate) * 100) / 100;
        return {
          worker: w,
          staffingRole: rosterRoleOverride !== '__WORKER_DEFAULT__'
            ? rosterRoleOverride
            : (w.category || w.labourCategory || w.role || 'General Staff'),
          defaultRate,
          appliedRate,
          isRateEdited: customRateVal !== null && customRateVal !== defaultRate,
          shiftsNum,
          wage
        };
      });
  }, [selectedWorkerIds, labourWorkers, rosterShiftCount, rosterCustomRate, rosterRoleOverride, laborRates]);

  const totalSelectedRosterWage = selectedRosterWorkers.reduce((sum, item) => sum + item.wage, 0);

  const searchableEventOptions = React.useMemo(() => {
    return (events || []).map(ev => {
      const custName = ev.customer?.name || 'Client';
      const occasion = ev.eventType || 'Catering Event';
      const evDate = ev.date || 'Date TBD';
      const allocCount = (ev.laborAllocations || []).filter(a => a && a.status !== 'Cancelled').length;
      return {
        value: ev.id,
        label: `${ev.id} — ${custName}`,
        sublabel: `${evDate} • ${occasion}`,
        badge: allocCount > 0 ? `${allocCount} assigned` : 'Unassigned',
        keywords: `${ev.id} ${custName} ${occasion} ${evDate} ${ev.venue || ''}`,
        raw: ev
      };
    });
  }, [events]);

  // Event Roster Add (From Worker Directory)
  const handleAddLaborToEvent = async (e) => {
    e.preventDefault();
    if (!currentEvent) return;
    setRosterError('');
    setRosterSuccess('');

    if (selectedRosterWorkers.length === 0) {
      setRosterError('Please select at least one worker from the Worker Directory.');
      return;
    }

    const shifts = parseFloat(rosterShiftCount) || 0;
    if (shifts <= 0) {
      setRosterError('Number of shifts must be greater than zero.');
      return;
    }

    const shiftDate = rosterShiftDate || currentEvent.date || new Date().toISOString().split('T')[0];
    const shiftName = rosterShiftName || 'Full Day';

    // Validate availability & duplicate check right before saving
    for (const item of selectedRosterWorkers) {
      const check = checkWorkerAvailability(item.worker, currentEvent.id, shiftDate, shiftName);
      if (!check.available) {
        setRosterError(`Allocation conflict for ${item.worker.name} (${item.worker.id}): ${check.reason}`);
        return;
      }
    }

    const nowIso = new Date().toISOString();
    const actor = currentUser || currentRole || 'Admin';

    const newAllocations = selectedRosterWorkers.map(item => ({
      id: `alloc_${Date.now()}_${item.worker.id}_${Math.random().toString(36).slice(2, 6)}`,
      allocationType: 'Worker',
      workerId: item.worker.id,
      workerName: item.worker.name,
      labourCategory: item.worker.category || item.worker.labourCategory || item.worker.role || 'General Staff',
      agencyId: '',
      laborType: item.staffingRole,
      shiftDate,
      shiftName,
      count: 1,
      shifts: item.shiftsNum,
      ratePerShift: item.appliedRate,
      defaultRatePerShift: item.defaultRate,
      adjustmentAmount: 0,
      adjustmentNotes: '',
      totalPayout: item.wage,
      attendanceStatus: 'Pending',
      status: 'Pending',
      auditHistory: [
        {
          timestamp: nowIso,
          action: item.isRateEdited ? 'Allocated with Manual Rate' : 'Allocated',
          changedBy: actor,
          previousRate: item.defaultRate,
          newRate: item.appliedRate,
          previousShifts: 0,
          newShifts: item.shiftsNum,
          previousTotal: 0,
          newTotal: item.wage,
          reason: item.isRateEdited ? 'Custom rate entered during allocation' : 'Assigned from Worker Directory'
        }
      ]
    }));

    const combinedAllocations = [...(currentEvent.laborAllocations || []), ...newAllocations];

    try {
      if (typeof saveEventLaborAllocations === 'function') {
        await saveEventLaborAllocations(currentEvent.id, combinedAllocations);
      } else {
        await updateEvent({ ...currentEvent, laborAllocations: combinedAllocations });
      }
      setTimeout(() => refreshEventTotals(selectedEventId), 50);
      setRosterSuccess(`Allocated ${newAllocations.length} worker(s) to ${shiftName} (${shiftDate}) successfully.`);
      setSelectedWorkerIds([]);
      setRosterCustomRate('');
      setRosterShiftCount('1');
      setTimeout(() => setRosterSuccess(''), 4000);
    } catch (err) {
      setRosterError(err.message || 'Failed to allocate workers.');
    }
  };

  const buildEnrichedEventAllocations = () => {
    if (!currentEvent) return [];
    return (currentEvent.laborAllocations || []).map(alloc => {
      const workerObj = alloc.workerId ? labourWorkers.find(w => w.id === alloc.workerId) : null;
      const agencyObj = alloc.agencyId ? agencies.find(a => a.id === alloc.agencyId) : null;
      const countVal = Number(alloc.count) || 1;
      const shiftsVal = Number(alloc.shifts) || 1;
      const derivedRate = alloc.ratePerShift !== undefined && alloc.ratePerShift !== null && Number(alloc.ratePerShift) !== 0
        ? Number(alloc.ratePerShift)
        : Math.round(((Number(alloc.totalPayout) || 0) / Math.max(1, countVal * shiftsVal)) * 100) / 100;
      const attStatus = getAllocationAttendanceStatus(alloc, currentEvent.id);
      return {
        ...alloc,
        count: countVal,
        shifts: shiftsVal,
        ratePerShift: derivedRate,
        workerPhone: workerObj?.phone || '',
        agencyName: agencyObj?.name || 'Agency Pool',
        attStatus
      };
    });
  };

  const handleDownloadEventLabourPdf = () => {
    if (!currentEvent) return;
    const enriched = buildEnrichedEventAllocations();
    const res = generateEventLaborRosterPdf(currentEvent, enriched, companyProfile);
    if (res?.blob) {
      downloadPdfBlob(res.blob, res.filename);
    }
  };

  const handleDownloadEventLabourCsv = () => {
    if (!currentEvent) return;
    const enriched = buildEnrichedEventAllocations();
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'Event ID', 'Event Date', 'Worker / Pool Name', 'Worker ID', 'Category',
      'Contact No', 'Staffing Role', 'Shift Date', 'Shift Name', 'Headcount',
      'Shifts', 'Rate Per Shift (INR)', 'Total Wage (INR)', 'Attendance Status', 'Audit Status'
    ];
    const csvRows = [headers.map(esc).join(',')];
    enriched.forEach(row => {
      csvRows.push([
        currentEvent.id || '',
        currentEvent.date || '',
        row.workerId ? (row.workerName || 'Worker') : `${row.agencyName} (Legacy)`,
        row.workerId || 'Agency Pool',
        row.labourCategory || row.laborType || '',
        row.workerPhone || '',
        row.laborType || '',
        row.shiftDate || currentEvent.date || '',
        row.shiftName || 'Full Day',
        row.count,
        row.shifts,
        row.ratePerShift,
        Number(row.totalPayout) || 0,
        row.attStatus || 'Pending',
        row.status || 'Pending'
      ].map(esc).join(','));
    });
    const safeEventId = String(currentEvent.id || 'Event').replace(/[^a-zA-Z0-9_-]/g, '_');
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    downloadPdfBlob(blob, `Labour_Roster_${safeEventId}.csv`);
  };

  const handleSaveEditedAllocation = async (e) => {
    e.preventDefault();
    if (!editingAllocation || !currentEvent) return;
    const { index, data } = editingAllocation;
    const existing = currentEvent.laborAllocations[index];
    if (!existing) return;

    const countNum = Math.max(1, parseInt(data.count, 10) || 1);
    const shiftsNum = Math.max(0.5, parseFloat(data.shifts) || 1);
    const rateNum = Math.max(0, parseFloat(data.ratePerShift) || 0);
    const adjNum = parseFloat(data.adjustmentAmount) || 0;
    const newTotal = Math.round(((countNum * shiftsNum * rateNum) + adjNum) * 100) / 100;

    const auditEntry = {
      timestamp: new Date().toISOString(),
      action: 'Edited Allocation',
      changedBy: currentUser || currentRole || 'Admin',
      previousRate: Number(existing.ratePerShift || 0),
      newRate: rateNum,
      previousShifts: Number(existing.shifts || 1),
      newShifts: shiftsNum,
      previousTotal: Number(existing.totalPayout || 0),
      newTotal,
      reason: data.editReason || data.adjustmentNotes || 'Manual allocation / rate update'
    };

    const updatedAlloc = {
      ...existing,
      laborType: data.laborType || existing.laborType,
      shiftDate: data.shiftDate || existing.shiftDate || currentEvent.date,
      shiftName: data.shiftName || existing.shiftName || 'Full Day',
      count: countNum,
      shifts: shiftsNum,
      ratePerShift: rateNum,
      defaultRatePerShift: existing.defaultRatePerShift || Number(existing.ratePerShift || rateNum),
      adjustmentAmount: adjNum,
      adjustmentNotes: data.adjustmentNotes || '',
      totalPayout: newTotal,
      auditHistory: [...(existing.auditHistory || []), auditEntry]
    };

    const nextList = currentEvent.laborAllocations.map((alloc, i) => i === index ? updatedAlloc : alloc);
    try {
      if (typeof saveEventLaborAllocations === 'function') {
        await saveEventLaborAllocations(currentEvent.id, nextList);
      } else {
        await updateEvent({ ...currentEvent, laborAllocations: nextList });
      }
      setTimeout(() => refreshEventTotals(selectedEventId), 50);
      setEditingAllocation(null);
    } catch (err) {
      alert(err.message || 'Failed to update allocation');
    }
  };

  const handleRemoveLabor = async (index) => {
    if (!hasWriteAccess || !currentEvent) return;
    const updatedAllocations = currentEvent.laborAllocations.filter((_, idx) => idx !== index);
    if (typeof saveEventLaborAllocations === 'function') {
      await saveEventLaborAllocations(currentEvent.id, updatedAllocations);
    } else {
      await updateEvent({ ...currentEvent, laborAllocations: updatedAllocations });
    }
    setTimeout(() => refreshEventTotals(selectedEventId), 50);
  };

  const handleUpdateStatus = async (index, newStatus, targetEventObj = currentEvent) => {
    if (!hasWriteAccess || !targetEventObj) return;
    const existing = targetEventObj.laborAllocations[index];
    const updatedAllocations = targetEventObj.laborAllocations.map((alloc, idx) =>
      idx === index
        ? {
            ...alloc,
            status: newStatus,
            auditHistory: [
              ...(alloc.auditHistory || []),
              {
                timestamp: new Date().toISOString(),
                action: `Status Changed to ${newStatus}`,
                changedBy: currentUser || currentRole || 'Admin',
                previousTotal: Number(alloc.totalPayout || 0),
                newTotal: Number(alloc.totalPayout || 0),
                reason: `Audit status updated from ${alloc.status} to ${newStatus}`
              }
            ]
          }
        : alloc
    );
    if (typeof saveEventLaborAllocations === 'function') {
      await saveEventLaborAllocations(targetEventObj.id, updatedAllocations);
    } else {
      await updateEvent({ ...targetEventObj, laborAllocations: updatedAllocations });
    }
    setTimeout(() => refreshEventTotals(targetEventObj.id), 50);
  };

  // Mark attendance for all pending allocated workers in the selected event at once
  const handleMarkAllAllocatedAttendance = async () => {
    if (!hasWriteAccess || !currentEvent) return;
    const allocs = (currentEvent.laborAllocations || []).filter(a => a && a.workerId && a.status !== 'Cancelled');
    if (allocs.length === 0) return;

    const toCreate = [];
    allocs.forEach((alloc, idx) => {
      const targetDate = alloc.shiftDate || currentEvent.date || new Date().toISOString().split('T')[0];
      const alreadyLogged = (labourAttendance || []).some(log =>
        String(log.workerId) === String(alloc.workerId) &&
        String(log.eventId) === String(currentEvent.id) &&
        log.date === targetDate
      );
      if (!alreadyLogged) {
        const rateNum = Number(alloc.ratePerShift) || 900;
        const shiftsNum = Number(alloc.shifts) || 1;
        toCreate.push({
          id: `att_roster_${Date.now()}_${idx}`,
          workerId: alloc.workerId,
          workerName: alloc.workerName || 'Staff Member',
          date: targetDate,
          eventId: currentEvent.id,
          eventName: `${currentEvent.id} - ${currentEvent.customer?.name || ''}`,
          shiftType: alloc.shiftName || 'Full Day',
          shifts: shiftsNum,
          dailyRate: rateNum,
          totalWage: Math.round((shiftsNum * rateNum) * 100) / 100,
          status: 'Present',
          notes: `Logged from Event Shift Roster (${alloc.laborType})`
        });
      }
    });

    if (toCreate.length === 0) {
      setRosterSuccess('Attendance is already logged for all allocated workers on this event.');
      setTimeout(() => setRosterSuccess(''), 3000);
      return;
    }

    await batchAddLabourAttendance(toCreate);
    const nextAllocs = (currentEvent.laborAllocations || []).map(a =>
      a.workerId ? { ...a, attendanceStatus: 'Present' } : a
    );
    if (typeof saveEventLaborAllocations === 'function') {
      await saveEventLaborAllocations(currentEvent.id, nextAllocs);
    }
    setRosterSuccess(`Logged Present attendance for ${toCreate.length} allocated worker(s).`);
    setTimeout(() => setRosterSuccess(''), 3500);
  };

  // Filtered Workers (supports name, Worker ID, category, role, and phone)
  const filteredWorkers = labourWorkers.filter(w => {
    const q = (searchWorkerTerm || '').trim().toLowerCase();
    const wCat = w.category || w.labourCategory || '';
    const wPhone = w.phone || w.phoneNumber || '';
    const wSecPhone = w.secondaryPhone || w.secondaryPhoneNumber || '';
    const matchesSearch = !q ||
      (w.name && w.name.toLowerCase().includes(q)) ||
      (w.id && String(w.id).toLowerCase().includes(q)) ||
      (wPhone && String(wPhone).includes(q)) ||
      (wSecPhone && String(wSecPhone).includes(q)) ||
      (wCat && wCat.toLowerCase().includes(q)) ||
      (w.role || '').toLowerCase().includes(q);
    const matchesRole = roleFilter === 'All' || w.role === roleFilter;
    const matchesCategory = categoryFilter === 'All' || wCat === categoryFilter;
    return matchesSearch && matchesRole && matchesCategory;
  });

  // Filtered Attendance Logs
  const filteredAttendanceLogs = (labourAttendance || []).filter(log => {
    const matchesDate = !attendanceDateFilter || log.date === attendanceDateFilter;
    const matchesWorker = attendanceWorkerFilter === 'All' || log.workerId === attendanceWorkerFilter;
    return matchesDate && matchesWorker;
  });

  // Calculate Metrics
  const totalStaffCount = labourWorkers.length;
  const activeStaffCount = labourWorkers.filter(w => w.status === 'Active').length;
  
  // Total pending payouts across all events
  const totalPendingPayouts = events.reduce((sum, ev) => {
    const allocs = ev.laborAllocations || [];
    return sum + allocs.filter(a => a.status === 'Pending' || a.status === 'Verified').reduce((s, a) => s + (a.totalPayout || 0), 0);
  }, 0);

  const totalPaidPayouts = events.reduce((sum, ev) => {
    const allocs = ev.laborAllocations || [];
    return sum + allocs.filter(a => a.status === 'Paid').reduce((s, a) => s + (a.totalPayout || 0), 0);
  }, 0);

  const totalAttendanceDays = (labourAttendance || []).length;
  const totalAttendanceWages = (labourAttendance || []).reduce((s, a) => s + (Number(a.totalWage) || 0), 0);

  return (
    <div>
      {/* Top Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="gradient-text" style={{ fontSize: '2.2rem', marginBottom: '0.25rem' }}>Labour Management System</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Working days monitoring, staff roster, daily attendance verification, and agency payouts.</p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          {activeSubTab === 'attendance' && hasWriteAccess && (
            <>
              <button
                className="btn btn-secondary"
                onClick={() => setIsBulkUploadModalOpen(true)}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <Upload size={18} />
                <span>Upload Attendance Data</span>
              </button>
              <button className="btn btn-primary" onClick={() => {
                setEditingAttendance(null);
                setAttendanceForm({
                  workerId: labourWorkers[0]?.id || '',
                  date: new Date().toISOString().split('T')[0],
                  eventId: events[0]?.id || '',
                  shiftType: 'Full Day',
                  shifts: 1,
                  dailyRate: labourWorkers[0]?.dailyRate || 900,
                  status: 'Present',
                  notes: ''
                });
                setIsAttendanceModalOpen(true);
              }}>
                <CalendarDays size={18} />
                <span>Log Working Day / Shift</span>
              </button>
            </>
          )}
          {activeSubTab === 'directory' && hasWriteAccess && (
            <button className="btn btn-primary" onClick={handleOpenAddWorker}>
              <Plus size={18} />
              <span>Register Worker / Staff</span>
            </button>
          )}
          {activeSubTab === 'agencies' && hasWriteAccess && (
            <button className="btn btn-primary" onClick={() => { setEditingAgency(null); setIsAgencyModalOpen(true); }}>
              <Plus size={18} />
              <span>Add Agency Partner</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid-kpis" style={{ marginBottom: '2rem' }}>
        <div className="kpi-card">
          <div className="kpi-details">
            <h3>Registered Labour Staff</h3>
            <div className="kpi-value">{totalStaffCount} <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>active ({activeStaffCount})</span></div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
              In-house & Agency Pool
            </div>
          </div>
          <div className="kpi-icon icon-blue">
            <Users size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-details">
            <h3>Working Days Logged</h3>
            <div className="kpi-value">{totalAttendanceDays} <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>shifts</span></div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-primary)', marginTop: '0.25rem', fontWeight: 600 }}>
              {formatCurrency(totalAttendanceWages)} accumulated
            </div>
          </div>
          <div className="kpi-icon icon-purple">
            <CalendarDays size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-details">
            <h3>Contracting Agencies</h3>
            <div className="kpi-value">{agencies.length} <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>partners</span></div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
              Verified supply vendors
            </div>
          </div>
          <div className="kpi-icon icon-amber">
            <Building2 size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-details">
            <h3>Pending Shift Payouts</h3>
            <div className="kpi-value">{formatCurrency(totalPendingPayouts)}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-warning)', marginTop: '0.25rem', fontWeight: 600 }}>
              Awaiting clearance
            </div>
          </div>
          <div className="kpi-icon icon-green">
            <IndianRupee size={22} />
          </div>
        </div>
      </div>

      {/* Sub Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', flexWrap: 'wrap' }}>
        <button
          onClick={() => setActiveSubTab('directory')}
          className={`btn ${activeSubTab === 'directory' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1.1rem' }}
        >
          <Users size={17} />
          <span>Worker Directory ({labourWorkers.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('attendance')}
          className={`btn ${activeSubTab === 'attendance' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1.1rem' }}
        >
          <CalendarDays size={17} />
          <span>Working Days & Attendance Monitoring ({totalAttendanceDays})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('roster')}
          className={`btn ${activeSubTab === 'roster' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1.1rem' }}
        >
          <UserCheck size={17} />
          <span>Event Shift Allocations</span>
        </button>

        <button
          onClick={() => setActiveSubTab('payouts')}
          className={`btn ${activeSubTab === 'payouts' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1.1rem' }}
        >
          <IndianRupee size={17} />
          <span>Payouts Clearance</span>
        </button>

        <button
          onClick={() => setActiveSubTab('agencies')}
          className={`btn ${activeSubTab === 'agencies' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1.1rem' }}
        >
          <Building2 size={17} />
          <span>Agency Masters & Rates</span>
        </button>
      </div>

      {/* SUB TAB 1: WORKER DIRECTORY */}
      {activeSubTab === 'directory' && (
        <div>
          <div className="glass-card" style={{ padding: '1rem', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(255, 255, 255, 0.5)', padding: '0.5rem 0.85rem', borderRadius: '8px', flexGrow: 1, maxWidth: '400px', minWidth: '220px' }}>
              <Search size={18} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
              <input
                type="text"
                placeholder="Search by name, Worker ID, category, or phone..."
                value={searchWorkerTerm}
                onChange={(e) => setSearchWorkerTerm(e.target.value)}
                style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', color: 'var(--text-primary)', fontSize: '0.9rem' }}
              />
              {searchWorkerTerm && (
                <button
                  type="button"
                  onClick={() => setSearchWorkerTerm('')}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', padding: '0 2px' }}
                  title="Clear search"
                >
                  <LucideX size={16} />
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Category:</span>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: '0.85rem' }}
                >
                  <option value="All">All Categories</option>
                  {availableCategoryFilterOptions.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Role:</span>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: '0.85rem' }}
                >
                  <option value="All">All Roles</option>
                  <option value="Head Chef">Head Chef</option>
                  <option value="Assistant Chef">Assistant Chef</option>
                  <option value="Captain/Supervisor">Captain/Supervisor</option>
                  <option value="Waiter / Service Staff">Waiter / Service Staff</option>
                  <option value="Kitchen Helper">Kitchen Helper</option>
                  <option value="Utility Cleaner">Utility Cleaner</option>
                </select>
              </div>
            </div>
          </div>

          <div className="glass-card">
            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Worker Name</th>
                    <th>Labour Category</th>
                    <th>Role / Designation</th>
                    <th>Contact Phone</th>
                    <th>Employment Type</th>
                    <th>Daily Shift Rate</th>
                    <th>Advance Paid</th>
                    <th>Status / Availability</th>
                    {hasWriteAccess && <th style={{ textAlign: 'right' }}>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredWorkers.map(w => {
                    const allocCount = getWorkerActiveAllocationCount(w.id);
                    return (
                    <tr key={w.id}>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{w.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>ID: {w.id}</div>
                      </td>
                      <td>
                        <span className="badge badge-purple" style={{ fontWeight: 600, fontSize: '0.74rem' }}>
                          {w.category || w.labourCategory || 'General Staff'}
                        </span>
                      </td>
                      <td>
                        <span className="badge badge-info" style={{ fontWeight: 600 }}>{w.role}</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem' }}>
                            <Phone size={14} className="accent-text" />
                            <span>{w.phone || w.phoneNumber}</span>
                          </div>
                          {(w.secondaryPhone || w.secondaryPhoneNumber) && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.76rem', color: 'var(--text-secondary)' }} title="Secondary Phone Number">
                              <Phone size={12} style={{ opacity: 0.65 }} />
                              <span>{w.secondaryPhone || w.secondaryPhoneNumber}</span>
                            </div>
                          )}
                        </div>
                      </td>
                      <td>
                        {w.type === 'Direct' ? (
                          <span className="badge badge-success">Direct Hire</span>
                        ) : (
                          <span className="badge badge-purple">Agency ({agencies.find(a=>a.id===w.agencyId)?.name || 'Partner'})</span>
                        )}
                      </td>
                      <td style={{ fontWeight: 700, color: 'var(--color-primary)' }}>
                        {formatCurrency(w.dailyRate)} / shift
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, color: (w.advancePayment || 0) > 0 ? 'var(--color-danger)' : 'var(--text-secondary)' }}>
                          {formatCurrency(w.advancePayment || 0)}
                        </div>
                        {(w.advances && w.advances.length > 0) && (
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                            {w.advances.length} advance{w.advances.length > 1 ? 's' : ''}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', alignItems: 'flex-start' }}>
                          {w.status === 'Active' ? (
                            <span className="badge badge-success">Active</span>
                          ) : (
                            <span className="badge badge-warning">{w.status}</span>
                          )}
                          {w.status === 'Active' && (
                            <span
                              className={`badge ${allocCount > 0 ? 'badge-info' : 'badge-success'}`}
                              style={{ fontSize: '0.68rem', opacity: 0.9 }}
                            >
                              {allocCount > 0 ? `Allocated (${allocCount} shift${allocCount > 1 ? 's' : ''})` : 'Available'}
                            </span>
                          )}
                        </div>
                      </td>
                      {hasWriteAccess && (
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.4rem', alignItems: 'center' }}>
                            <button
                              className="btn btn-secondary btn-small"
                              onClick={() => {
                                setSelectedWorkerForAdvance(w);
                                setAdvanceForm({ amount: '', date: new Date().toISOString().split('T')[0], notes: '' });
                                setIsAdvanceModalOpen(true);
                              }}
                              title="Record Advance Payment"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', padding: '0.25rem 0.45rem', fontSize: '0.74rem', color: 'var(--color-primary)' }}
                            >
                              <IndianRupee size={12} /> Advance
                            </button>
                            <button className="btn btn-secondary btn-small" onClick={() => handleOpenEditWorker(w)} title="Edit Worker">
                              <Edit2 size={14} />
                            </button>
                            <button className="btn btn-secondary btn-small" onClick={() => deleteLabourWorker(w.id)} style={{ color: 'var(--color-danger)' }} title="Delete Worker">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                    );
                  })}
                  {filteredWorkers.length === 0 && (
                    <tr>
                      <td colSpan={hasWriteAccess ? 9 : 8} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                        No labour staff members found matching criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB TAB 2: LABOUR WORKING DAYS & ATTENDANCE MONITORING */}
      {activeSubTab === 'attendance' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          {/* Section 1: Staff Working Days & Accumulated Shifts Matrix */}
          <div className="glass-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <h2 style={{ fontSize: '1.2rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Award size={18} className="accent-text" />
                  <span>Labour Staff Working Days & Shift Summary</span>
                </h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0 0' }}>
                  Live working day accumulation, daily shift rates, and earnings breakdown per staff member.
                </p>
              </div>

              {hasWriteAccess && (
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button
                    className="btn btn-secondary btn-small"
                    onClick={() => setIsBulkUploadModalOpen(true)}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <Upload size={14} /> Upload Attendance Data
                  </button>
                  <button
                    className="btn btn-primary btn-small"
                    onClick={() => {
                      setEditingAttendance(null);
                      setAttendanceForm({
                        workerId: labourWorkers[0]?.id || '',
                        date: new Date().toISOString().split('T')[0],
                        eventId: events[0]?.id || '',
                        shiftType: 'Full Day',
                        shifts: 1,
                        dailyRate: labourWorkers[0]?.dailyRate || 900,
                        status: 'Present',
                        notes: ''
                      });
                      setIsAttendanceModalOpen(true);
                    }}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <Plus size={14} /> Log Attendance / Working Day
                  </button>
                </div>
              )}
            </div>

            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Staff Name & Role</th>
                    <th>Type</th>
                    <th>Daily Rate</th>
                    <th>Days Worked</th>
                    <th>Total Shifts Logged</th>
                    <th>Total Wage Accrued</th>
                    <th>Status</th>
                    {hasWriteAccess && <th style={{ textAlign: 'right' }}>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {labourWorkers.map(worker => {
                    const workerLogs = (labourAttendance || []).filter(a => a.workerId === worker.id);
                    const uniqueDays = new Set(workerLogs.map(a => a.date)).size;
                    const totalShifts = workerLogs.reduce((s, a) => s + (Number(a.shifts) || 0), 0);
                    const totalEarned = workerLogs.reduce((s, a) => s + (Number(a.totalWage) || 0), 0);

                    return (
                      <tr key={worker.id}>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{worker.name}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{worker.role}</div>
                        </td>
                        <td>
                          {worker.type === 'Direct' ? (
                            <span className="badge badge-success">Direct Hire</span>
                          ) : (
                            <span className="badge badge-purple">Agency</span>
                          )}
                        </td>
                        <td style={{ fontWeight: 600 }}>{formatCurrency(worker.dailyRate)} / day</td>
                        <td>
                          <span className="badge badge-info" style={{ fontSize: '0.82rem', fontWeight: 700, padding: '0.2rem 0.55rem' }}>
                            {uniqueDays} Days
                          </span>
                        </td>
                        <td style={{ fontWeight: 600 }}>{totalShifts} Shifts</td>
                        <td style={{ fontWeight: 700, color: 'var(--color-primary)' }}>{formatCurrency(totalEarned)}</td>
                        <td>
                          <span className={`badge ${worker.status === 'Active' ? 'badge-success' : 'badge-warning'}`}>
                            {worker.status}
                          </span>
                        </td>
                        {hasWriteAccess && (
                          <td style={{ textAlign: 'right' }}>
                            <button
                              className="btn btn-secondary btn-small"
                              onClick={() => openLogAttendanceForWorker(worker)}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem' }}
                            >
                              <CalendarDays size={13} /> Log Duty
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 2: Detailed Daily Attendance & Shift Logs Ledger */}
          <div className="glass-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <h2 style={{ fontSize: '1.2rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <CalendarDays size={18} className="accent-text" />
                  <span>Daily Attendance & Working Shift Logs</span>
                </h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0 0' }}>
                  Chronological records of all worker shift allocations, duty notes, and wage calculations.
                </p>
              </div>

              {/* Filters */}
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Filter Date:</span>
                  <input
                    type="date"
                    className="form-input"
                    value={attendanceDateFilter}
                    onChange={e => setAttendanceDateFilter(e.target.value)}
                    style={{ padding: '0.3rem 0.5rem', fontSize: '0.8rem' }}
                  />
                  {attendanceDateFilter && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={() => setAttendanceDateFilter('')}
                      style={{ padding: '0.25rem 0.4rem', fontSize: '0.75rem' }}
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Filter Worker:</span>
                  <select
                    className="form-select"
                    value={attendanceWorkerFilter}
                    onChange={e => setAttendanceWorkerFilter(e.target.value)}
                    style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}
                  >
                    <option value="All">All Staff Members</option>
                    {labourWorkers.map(w => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Date & Shift</th>
                    <th>Worker Name</th>
                    <th>Assigned Event / Duty</th>
                    <th>Shift & Rate</th>
                    <th>Total Wage</th>
                    <th>Status</th>
                    <th>Duty Notes</th>
                    {hasWriteAccess && <th style={{ textAlign: 'right' }}>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredAttendanceLogs.map(log => (
                    <tr key={log.id}>
                      <td>
                        <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                          <Calendar size={13} className="accent-text" />
                          <span>{log.date}</span>
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{log.shiftType}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{log.workerName}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>ID: {log.workerId}</div>
                      </td>
                      <td>
                        <span className="badge badge-info" style={{ fontWeight: 500 }}>
                          {log.eventName || log.eventId || 'In-House Duty'}
                        </span>
                      </td>
                      <td>
                        <div>{log.shifts} Shift{log.shifts > 1 ? 's' : ''}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>@ {formatCurrency(log.dailyRate)}/day</div>
                      </td>
                      <td style={{ fontWeight: 700, color: 'var(--color-primary)' }}>
                        {formatCurrency(log.totalWage)}
                      </td>
                      <td>
                        <span className={`badge ${
                          log.status === 'Present' ? 'badge-success' :
                          log.status === 'Overtime' ? 'badge-purple' :
                          log.status === 'Half-Day' ? 'badge-warning' : 'badge-danger'
                        }`}>
                          {log.status}
                        </span>
                      </td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', maxWidth: '220px' }}>
                        {log.notes || '—'}
                      </td>
                      {hasWriteAccess && (
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.3rem' }}>
                            <button
                              className="btn btn-secondary btn-small"
                              onClick={() => {
                                setEditingAttendance(log);
                                setAttendanceForm({
                                  workerId: log.workerId,
                                  date: log.date,
                                  eventId: log.eventId,
                                  shiftType: log.shiftType,
                                  shifts: log.shifts,
                                  dailyRate: log.dailyRate,
                                  status: log.status,
                                  notes: log.notes || ''
                                });
                                setIsAttendanceModalOpen(true);
                              }}
                              title="Edit Attendance Log"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              className="btn btn-secondary btn-small"
                              onClick={() => deleteLabourAttendance(log.id)}
                              style={{ color: 'var(--color-danger)' }}
                              title="Delete Attendance Log"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                  {filteredAttendanceLogs.length === 0 && (
                    <tr>
                      <td colSpan={hasWriteAccess ? 8 : 7} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                        No attendance logs found matching the selected filter. Click "Log Attendance / Working Day" to record shifts.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* SUB TAB 3: EVENT SHIFT ROSTER */}
      {activeSubTab === 'roster' && (
        <div>
          <div style={{ marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Event Shift Allocations (Worker Directory)</h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0 0' }}>
                Assign registered workers directly from Worker Directory, prevent shift conflicts, track attendance, and compute wages automatically.
              </p>
            </div>
            <div style={{ width: '100%', maxWidth: '430px', minWidth: '260px', flex: '1 1 280px' }}>
              <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                Search & Select Event ({events.length} Events)
              </label>
              <SearchableSelect
                options={searchableEventOptions}
                value={selectedEventId}
                allowClear={false}
                onChange={(val) => {
                  if (val) {
                    setSelectedEventId(val);
                    setRosterError('');
                    setRosterSuccess('');
                  }
                }}
                placeholder="Search by Event ID, Client, Occasion or Date..."
                searchPlaceholder="Type Event ID (e.g. EV-2026-014), Customer Name, Occasion or Date..."
                emptyMessage="No events match your search."
              />
            </div>
          </div>

          {currentEvent ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {/* Top Assignment Panel: Worker Directory Multi-Select + Shift Config */}
              {hasWriteAccess && (
                <div className="glass-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <h3 style={{ fontSize: '1.1rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <UserCheck size={18} className="accent-text" />
                      <span>Assign Workers from Worker Directory</span>
                    </h3>
                    <span className="badge badge-info" style={{ fontSize: '0.75rem' }}>
                      Event Date: {currentEvent.date} | Total Allocated Cost: {formatCurrency((currentEvent.laborAllocations || []).filter(a => a.status !== 'Cancelled').reduce((s, a) => s + (Number(a.totalPayout) || 0), 0))}
                    </span>
                  </div>

                  {rosterError && (
                    <div style={{ color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', padding: '0.65rem 0.9rem', borderRadius: '8px', fontSize: '0.85rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
                      <AlertTriangle size={16} />
                      <span>{rosterError}</span>
                    </div>
                  )}

                  {rosterSuccess && (
                    <div style={{ color: '#047857', background: '#ecfdf5', border: '1px solid #a7f3d0', padding: '0.65rem 0.9rem', borderRadius: '8px', fontSize: '0.85rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
                      <CheckCircle2 size={16} />
                      <span>{rosterSuccess}</span>
                    </div>
                  )}

                  <form onSubmit={handleAddLaborToEvent} className="responsive-grid two-cols" style={{ gap: '1.25rem', alignItems: 'start' }}>
                    {/* Left Column: Search & Multi-Select Worker Directory */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'rgba(255, 255, 255, 0.75)', padding: '0.4rem 0.7rem', borderRadius: '8px', border: '1px solid var(--border-color)', flex: '1 1 200px' }}>
                          <Search size={15} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                          <input
                            type="text"
                            placeholder="Search worker name, ID, category, or phone..."
                            value={rosterWorkerSearch}
                            onChange={e => setRosterWorkerSearch(e.target.value)}
                            style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '0.84rem', color: 'var(--text-primary)' }}
                          />
                          {rosterWorkerSearch && (
                            <button type="button" onClick={() => setRosterWorkerSearch('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: 0 }}>
                              <LucideX size={14} />
                            </button>
                          )}
                        </div>

                        <select
                          value={rosterCategoryFilter}
                          onChange={e => setRosterCategoryFilter(e.target.value)}
                          style={{ padding: '0.4rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', fontSize: '0.8rem' }}
                        >
                          <option value="All">All Categories</option>
                          {availableCategoryFilterOptions.map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>

                        <select
                          value={rosterAvailabilityFilter}
                          onChange={e => setRosterAvailabilityFilter(e.target.value)}
                          style={{ padding: '0.4rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', fontSize: '0.8rem' }}
                        >
                          <option value="All">All Statuses</option>
                          <option value="Available">Available Only</option>
                        </select>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                        <span>Showing <strong>{filteredRosterWorkers.length}</strong> registered workers • Selected: <strong style={{ color: 'var(--color-primary)' }}>{selectedWorkerIds.length}</strong></span>
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            onClick={() => {
                              const availIds = filteredRosterWorkers
                                .filter(w => checkWorkerAvailability(w, currentEvent.id, rosterShiftDate, rosterShiftName).available)
                                .map(w => w.id);
                              setSelectedWorkerIds(prev => Array.from(new Set([...prev, ...availIds])));
                            }}
                            style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem' }}
                          >
                            Select All Available
                          </button>
                          {selectedWorkerIds.length > 0 && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-small"
                              onClick={() => setSelectedWorkerIds([])}
                              style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem' }}
                            >
                              Clear ({selectedWorkerIds.length})
                            </button>
                          )}
                        </div>
                      </div>

                      <div style={{ maxHeight: '300px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '8px', background: 'rgba(255,255,255,0.65)', padding: '0.4rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        {filteredRosterWorkers.map(w => {
                          const avail = checkWorkerAvailability(w, currentEvent.id, rosterShiftDate, rosterShiftName);
                          const isChecked = selectedWorkerIds.includes(w.id);
                          const wCat = w.category || w.labourCategory || w.role || 'Staff';
                          const effectiveRate = getRateForRoleOrWorker(w, rosterRoleOverride);

                          return (
                            <div
                              key={w.id}
                              onClick={() => avail.available && toggleRosterWorkerSelection(w)}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '0.6rem',
                                padding: '0.5rem 0.65rem',
                                borderRadius: '6px',
                                border: isChecked ? '1.5px solid var(--color-primary)' : '1px solid rgba(0,0,0,0.08)',
                                background: !avail.available
                                  ? 'rgba(0,0,0,0.03)'
                                  : isChecked
                                  ? 'rgba(156, 21, 25, 0.06)'
                                  : '#fff',
                                cursor: avail.available ? 'pointer' : 'not-allowed',
                                opacity: avail.available ? 1 : 0.65
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  disabled={!avail.available}
                                  onChange={() => {}}
                                  style={{ width: '16px', height: '16px', accentColor: 'var(--color-primary)', cursor: avail.available ? 'pointer' : 'not-allowed' }}
                                />
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                                    <span>{w.name}</span>
                                    <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 500 }}>({w.id})</span>
                                  </div>
                                  <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.1rem' }}>
                                    <span style={{ color: '#6b21a8', fontWeight: 600 }}>{wCat}</span>
                                    <span>• {w.phone || w.phoneNumber}</span>
                                  </div>
                                </div>
                              </div>

                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.2rem', flexShrink: 0 }}>
                                <span style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--color-primary)' }}>
                                  {formatCurrency(effectiveRate)}/shift
                                </span>
                                {avail.available ? (
                                  <span className={`badge ${avail.note === 'Available' ? 'badge-success' : 'badge-info'}`} style={{ fontSize: '0.66rem', padding: '0.1rem 0.4rem' }}>
                                    {avail.note}
                                  </span>
                                ) : (
                                  <span className="badge badge-danger" style={{ fontSize: '0.66rem', padding: '0.1rem 0.4rem' }}>
                                    {avail.reason}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                        {filteredRosterWorkers.length === 0 && (
                          <div style={{ textAlign: 'center', padding: '1.5rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                            No registered workers match your search criteria.
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right Column: Shift Parameters, Selected Preview & Auto Wage Calculator */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>Shift Date</label>
                          <input
                            type="date"
                            required
                            value={rosterShiftDate}
                            onChange={e => setRosterShiftDate(e.target.value)}
                            style={{ width: '100%', padding: '0.45rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: '0.84rem' }}
                          />
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>Event Shift / Session</label>
                          <select
                            value={rosterShiftName}
                            onChange={e => setRosterShiftName(e.target.value)}
                            style={{ width: '100%', padding: '0.45rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: '0.84rem' }}
                          >
                            <option value="Full Day">Full Day</option>
                            <option value="Morning Shift">Morning Shift</option>
                            <option value="Lunch Shift">Lunch Shift</option>
                            <option value="Dinner Shift">Dinner Shift</option>
                            <option value="Double Shift">Double Shift</option>
                            {(currentEvent.subFunctions || []).map(sf => (
                              sf.name ? <option key={sf.id || sf.name} value={sf.name}>{sf.name}</option> : null
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                          Staffing Role / Labour Category
                        </label>
                        <select
                          value={rosterRoleOverride}
                          onChange={e => {
                            const val = e.target.value;
                            setRosterRoleOverride(val);
                            if (val !== '__WORKER_DEFAULT__') {
                              const matchedRate = laborRates.find(lr => String(lr.type || '').toLowerCase() === val.toLowerCase());
                              if (matchedRate) {
                                setRosterCustomRate(String(matchedRate.rate));
                              }
                            } else {
                              setRosterCustomRate('');
                            }
                          }}
                          style={{ width: '100%', padding: '0.45rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: '0.84rem' }}
                        >
                          <option value="__WORKER_DEFAULT__">Use Worker's Registered Category & Rate</option>
                          {availableLabourCategories.map(cat => {
                            const matched = laborRates.find(r => String(r.type || '').toLowerCase() === cat.toLowerCase());
                            return (
                              <option key={cat} value={cat}>
                                {cat}{matched ? ` (${formatCurrency(matched.rate)}/shift)` : ''}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>Number of Shifts</label>
                          <input
                            type="number"
                            min="0.5"
                            step="0.5"
                            required
                            value={rosterShiftCount}
                            onChange={e => setRosterShiftCount(e.target.value)}
                            style={{ width: '100%', padding: '0.45rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: '0.84rem' }}
                          />
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                            Rate Override (₹/shift) <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>(Optional)</span>
                          </label>
                          <input
                            type="number"
                            min="0"
                            placeholder="Worker default rate"
                            value={rosterCustomRate}
                            onChange={e => setRosterCustomRate(e.target.value)}
                            style={{ width: '100%', padding: '0.45rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: '0.84rem' }}
                          />
                        </div>
                      </div>

                      {/* Selected Workers Tags */}
                      {selectedRosterWorkers.length > 0 && (
                        <div style={{ padding: '0.65rem', background: 'rgba(255,255,255,0.8)', border: '1px solid var(--border-color)', borderRadius: '8px', maxHeight: '115px', overflowY: 'auto' }}>
                          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                            Selected Workers ({selectedRosterWorkers.length}):
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                            {selectedRosterWorkers.map(item => (
                              <span
                                key={item.worker.id}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  background: 'rgba(156, 21, 25, 0.08)',
                                  border: '1px solid rgba(156, 21, 25, 0.25)',
                                  padding: '0.2rem 0.5rem',
                                  borderRadius: '14px',
                                  fontSize: '0.74rem',
                                  fontWeight: 600
                                }}
                              >
                                <span>{item.worker.name} ({item.staffingRole} • {formatCurrency(item.appliedRate)})</span>
                                <button
                                  type="button"
                                  onClick={() => setSelectedWorkerIds(prev => prev.filter(id => id !== item.worker.id))}
                                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'var(--color-danger)', display: 'flex' }}
                                >
                                  <LucideX size={12} />
                                </button>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Live Wage Formula Summary Box */}
                      <div style={{ padding: '0.75rem 1rem', background: 'rgba(253, 248, 237, 0.95)', borderRadius: '8px', border: '1px solid rgba(210, 180, 130, 0.55)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                            Total Calculated Wage ({selectedRosterWorkers.length} × {parseFloat(rosterShiftCount) || 1} Shift):
                          </span>
                          <span style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-primary)' }}>
                            {formatCurrency(totalSelectedRosterWage)}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.71rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                          Formula: Workers × Number of Shifts × Rate Per Shift
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={selectedRosterWorkers.length === 0}
                        style={{ width: '100%', justifyContent: 'center' }}
                      >
                        <Plus size={16} />
                        <span>
                          {selectedRosterWorkers.length > 0
                            ? `Allocate ${selectedRosterWorkers.length} Selected Worker${selectedRosterWorkers.length > 1 ? 's' : ''} to Shift`
                            : 'Select Workers from Directory to Allocate'}
                        </span>
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Bottom Allocation Table */}
              <div className="glass-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <h3 style={{ fontSize: '1.1rem', margin: 0 }}>
                    Allocated Workers & Shift Segments for {currentEvent.id} ({(currentEvent.laborAllocations || []).length})
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {(currentEvent.laborAllocations || []).length > 0 && (
                      <>
                        <button
                          type="button"
                          className="btn btn-primary btn-small"
                          onClick={handleDownloadEventLabourPdf}
                          style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem' }}
                          title={`Download Allocated Labours PDF for ${currentEvent.id}`}
                        >
                          <Download size={14} /> Download Labours PDF
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-small"
                          onClick={handleDownloadEventLabourCsv}
                          style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem' }}
                          title={`Export Allocated Labours CSV for ${currentEvent.id}`}
                        >
                          <FileSpreadsheet size={14} /> Export CSV
                        </button>
                      </>
                    )}
                    {hasWriteAccess && (currentEvent.laborAllocations || []).some(a => a.workerId && a.status !== 'Cancelled') && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-small"
                        onClick={handleMarkAllAllocatedAttendance}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem' }}
                      >
                        <CheckCircle2 size={14} /> Log Present Attendance for Event Team
                      </button>
                    )}
                  </div>
                </div>

                <div className="table-container">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Worker / Labour Name</th>
                        <th>Worker ID</th>
                        <th>Staffing Role</th>
                        <th>Headcount</th>
                        <th>Shifts</th>
                        <th>Rate / Shift</th>
                        <th>Total Wage</th>
                        <th>Attendance Status</th>
                        <th>Audit Status</th>
                        {hasWriteAccess && <th style={{ textAlign: 'right' }}>Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {(currentEvent.laborAllocations || []).map((alloc, idx) => {
                        const agencyObj = agencies.find(a => a.id === alloc.agencyId);
                        const isDirectWorker = Boolean(alloc.workerId);
                        const countVal = Number(alloc.count) || 1;
                        const shiftsVal = Number(alloc.shifts) || 1;
                        const derivedRate = alloc.ratePerShift !== undefined && alloc.ratePerShift !== null && alloc.ratePerShift !== 0
                          ? Number(alloc.ratePerShift)
                          : Math.round(((Number(alloc.totalPayout) || 0) / Math.max(1, countVal * shiftsVal)) * 100) / 100;
                        const attStatus = getAllocationAttendanceStatus(alloc, currentEvent.id);

                        return (
                          <tr key={alloc.id || idx}>
                            <td>
                              {isDirectWorker ? (
                                <div>
                                  <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{alloc.workerName}</div>
                                  <div style={{ fontSize: '0.72rem', color: '#6b21a8', fontWeight: 600 }}>
                                    {alloc.labourCategory || alloc.laborType}
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  <div style={{ fontWeight: 600 }}>{agencyObj ? agencyObj.name : 'Direct / Agency Pool'}</div>
                                  <span className="badge badge-info" style={{ fontSize: '0.68rem' }}>Legacy Agency</span>
                                </div>
                              )}
                            </td>
                            <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                              {alloc.workerId || 'Agency Pool'}
                            </td>
                            <td>
                              <div style={{ fontWeight: 600 }}>{alloc.laborType}</div>
                              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                                {alloc.shiftDate || currentEvent.date} • {alloc.shiftName || 'Full Day'}
                              </div>
                            </td>
                            <td>{countVal} {countVal === 1 ? 'worker' : 'workers'}</td>
                            <td>{shiftsVal} shift(s)</td>
                            <td>
                              <div style={{ fontWeight: 600 }}>{formatCurrency(derivedRate)}</div>
                              {alloc.defaultRatePerShift && Number(alloc.defaultRatePerShift) !== derivedRate && (
                                <div style={{ fontSize: '0.68rem', color: '#b45309' }}>
                                  Edited (Std: {formatCurrency(alloc.defaultRatePerShift)})
                                </div>
                              )}
                            </td>
                            <td>
                              <div style={{ fontWeight: 700, color: 'var(--color-primary)' }}>{formatCurrency(alloc.totalPayout)}</div>
                              {Number(alloc.adjustmentAmount) !== 0 && !isNaN(Number(alloc.adjustmentAmount)) && (
                                <div style={{ fontSize: '0.68rem', color: Number(alloc.adjustmentAmount) > 0 ? '#047857' : '#b91c1c' }}>
                                  Adj: {Number(alloc.adjustmentAmount) > 0 ? '+' : ''}{formatCurrency(alloc.adjustmentAmount)}
                                </div>
                              )}
                            </td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                                <span className={`badge ${
                                  attStatus === 'Present' || attStatus === 'Verified (Agency)' ? 'badge-success' :
                                  attStatus === 'Overtime' ? 'badge-purple' :
                                  attStatus === 'Half-Day' ? 'badge-warning' :
                                  attStatus === 'Absent' ? 'badge-danger' : 'badge-info'
                                }`} style={{ fontSize: '0.72rem' }}>
                                  {attStatus}
                                </span>
                                {isDirectWorker && attStatus === 'Pending' && hasWriteAccess && (
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-small"
                                    onClick={() => {
                                      setEditingAttendance(null);
                                      setAttendanceForm({
                                        workerId: alloc.workerId,
                                        date: alloc.shiftDate || currentEvent.date || new Date().toISOString().split('T')[0],
                                        eventId: currentEvent.id,
                                        shiftType: alloc.shiftName || 'Full Day',
                                        shifts: shiftsVal,
                                        dailyRate: derivedRate,
                                        status: 'Present',
                                        notes: `Event Roster: ${alloc.laborType}`
                                      });
                                      setIsAttendanceModalOpen(true);
                                    }}
                                    style={{ fontSize: '0.68rem', padding: '0.15rem 0.4rem' }}
                                    title="Log Attendance for Allocated Worker"
                                  >
                                    Log
                                  </button>
                                )}
                              </div>
                            </td>
                            <td>
                              <span className={`badge ${
                                alloc.status === 'Paid' ? 'badge-success' :
                                alloc.status === 'Verified' ? 'badge-info' : 'badge-warning'
                              }`}>{alloc.status}</span>
                            </td>
                            {hasWriteAccess && (
                              <td style={{ textAlign: 'right' }}>
                                <div style={{ display: 'flex', gap: '0.25rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-small"
                                    onClick={() => setViewingAllocation({ ...alloc, eventId: currentEvent.id, derivedRate, attStatus })}
                                    title="View Details & Audit History"
                                  >
                                    <Eye size={12} />
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-small"
                                    onClick={() => setEditingAllocation({
                                      index,
                                      data: {
                                        ...alloc,
                                        laborType: alloc.laborType || '',
                                        shiftDate: alloc.shiftDate || currentEvent.date || '',
                                        shiftName: alloc.shiftName || 'Full Day',
                                        count: countVal,
                                        shifts: shiftsVal,
                                        ratePerShift: derivedRate,
                                        adjustmentAmount: alloc.adjustmentAmount || 0,
                                        adjustmentNotes: alloc.adjustmentNotes || '',
                                        editReason: ''
                                      }
                                    })}
                                    title="Edit Rate, Shifts or Adjustments"
                                  >
                                    <Edit2 size={12} />
                                  </button>
                                  {alloc.status === 'Pending' && (
                                    <button className="btn btn-secondary btn-small" onClick={() => handleUpdateStatus(idx, 'Verified')}>Verify</button>
                                  )}
                                  {alloc.status === 'Verified' && (
                                    <button className="btn btn-primary btn-small" onClick={() => handleUpdateStatus(idx, 'Paid')}>Pay</button>
                                  )}
                                  <button className="btn btn-secondary btn-small" onClick={() => handleRemoveLabor(idx)} style={{ color: 'var(--color-danger)' }} title="Remove Allocation">
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                      {(currentEvent.laborAllocations || []).length === 0 && (
                        <tr>
                          <td colSpan={hasWriteAccess ? 10 : 9} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                            No workers allocated for this event yet. Select workers from Worker Directory above to assign shifts.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="glass-card" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
              No active events found. Please create an event first.
            </div>
          )}
        </div>
      )}

      {/* SUB TAB 4: PAYOUTS & ATTENDANCE CLEARANCE */}
      {activeSubTab === 'payouts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Event-Level Payout Summary (Preserves Historical Agency Records) */}
          <div className="glass-card">
            <h2 style={{ fontSize: '1.25rem', marginBottom: '1.25rem' }}>Event Shift Attendance & Payout Summary</h2>
            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Event Ref</th>
                    <th>Client & Date</th>
                    <th>Total Staff Count</th>
                    <th>Pending Wages</th>
                    <th>Verified Wages</th>
                    <th>Paid Wages</th>
                    <th>Total Labor Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map(ev => {
                    const allocs = ev.laborAllocations || [];
                    const headCount = allocs.reduce((s, a) => s + (a.count || 0), 0);
                    const pending = allocs.filter(a => a.status === 'Pending').reduce((s, a) => s + (a.totalPayout || 0), 0);
                    const verified = allocs.filter(a => a.status === 'Verified').reduce((s, a) => s + (a.totalPayout || 0), 0);
                    const paid = allocs.filter(a => a.status === 'Paid').reduce((s, a) => s + (a.totalPayout || 0), 0);
                    const total = allocs.reduce((s, a) => s + (a.totalPayout || 0), 0);

                    return (
                      <tr key={ev.id}>
                        <td style={{ fontWeight: 700, color: 'var(--color-primary)' }}>{ev.id}</td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{ev.customer?.name}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{ev.date}</div>
                        </td>
                        <td>{headCount} workers</td>
                        <td style={{ color: 'var(--color-warning)', fontWeight: 600 }}>{formatCurrency(pending)}</td>
                        <td style={{ color: 'var(--color-info)', fontWeight: 600 }}>{formatCurrency(verified)}</td>
                        <td style={{ color: 'var(--color-success)', fontWeight: 600 }}>{formatCurrency(paid)}</td>
                        <td style={{ fontWeight: 800 }}>{formatCurrency(total)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Worker-Wise Allocated Payouts Clearance */}
          <div className="glass-card">
            <h2 style={{ fontSize: '1.2rem', marginBottom: '0.35rem' }}>Worker-Wise Allocated Payout Clearance</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
              Computes worker payout from applicable shift rate, logged attendance shifts, approved adjustments, and worker advance deductions.
            </p>
            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Worker / ID</th>
                    <th>Event & Shift</th>
                    <th>Alloc / Att. Shifts</th>
                    <th>Rate / Shift</th>
                    <th>Calculated Wage</th>
                    <th>Adjustments</th>
                    <th>Advance Balance</th>
                    <th>Audit Status</th>
                    {hasWriteAccess && <th style={{ textAlign: 'right' }}>Clearance</th>}
                  </tr>
                </thead>
                <tbody>
                  {events.flatMap(ev =>
                    (ev.laborAllocations || [])
                      .map((alloc, allocIdx) => ({ ev, alloc, allocIdx }))
                      .filter(row => Boolean(row.alloc.workerId))
                  ).map(({ ev, alloc, allocIdx }) => {
                    const workerObj = labourWorkers.find(w => w.id === alloc.workerId);
                    const matchingLogs = (labourAttendance || []).filter(log =>
                      String(log.workerId) === String(alloc.workerId) &&
                      String(log.eventId) === String(ev.id) &&
                      (!alloc.shiftDate || !log.date || log.date === alloc.shiftDate)
                    );
                    const loggedShifts = matchingLogs.reduce((s, l) => s + (Number(l.shifts) || 0), 0);
                    const effectiveShifts = loggedShifts > 0 ? loggedShifts : (Number(alloc.shifts) || 1);
                    const rate = Number(alloc.ratePerShift) || workerObj?.dailyRate || 900;
                    const adj = Number(alloc.adjustmentAmount) || 0;
                    const attendanceAwareWage = Math.round(((effectiveShifts * rate) + adj) * 100) / 100;
                    const advBal = Number(workerObj?.advancePayment || 0);

                    return (
                      <tr key={`${ev.id}_${alloc.id || allocIdx}`}>
                        <td>
                          <div style={{ fontWeight: 700 }}>{alloc.workerName}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                            {alloc.workerId} • {alloc.laborType}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--color-primary)' }}>{ev.id}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                            {alloc.shiftDate || ev.date} • {alloc.shiftName || 'Full Day'}
                          </div>
                        </td>
                        <td>
                          <div>Alloc: <strong>{alloc.shifts}</strong></div>
                          <div style={{ fontSize: '0.72rem', color: loggedShifts > 0 ? '#047857' : 'var(--text-secondary)' }}>
                            Attended: <strong>{loggedShifts > 0 ? loggedShifts : 'Pending'}</strong>
                          </div>
                        </td>
                        <td style={{ fontWeight: 600 }}>{formatCurrency(rate)}</td>
                        <td style={{ fontWeight: 700, color: 'var(--color-primary)' }}>{formatCurrency(attendanceAwareWage)}</td>
                        <td>{adj !== 0 ? `${adj > 0 ? '+' : ''}${formatCurrency(adj)}` : '—'}</td>
                        <td style={{ color: advBal > 0 ? 'var(--color-danger)' : 'var(--text-secondary)', fontWeight: 600 }}>
                          {formatCurrency(advBal)}
                        </td>
                        <td>
                          <span className={`badge ${
                            alloc.status === 'Paid' ? 'badge-success' :
                            alloc.status === 'Verified' ? 'badge-info' : 'badge-warning'
                          }`}>{alloc.status}</span>
                        </td>
                        {hasWriteAccess && (
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'flex', gap: '0.3rem', justifyContent: 'flex-end' }}>
                              {alloc.status === 'Pending' && (
                                <button className="btn btn-secondary btn-small" onClick={() => handleUpdateStatus(allocIdx, 'Verified', ev)}>Verify</button>
                              )}
                              {alloc.status === 'Verified' && (
                                <button className="btn btn-primary btn-small" onClick={() => handleUpdateStatus(allocIdx, 'Paid', ev)}>Pay</button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {events.every(ev => !(ev.laborAllocations || []).some(a => a.workerId)) && (
                    <tr>
                      <td colSpan={hasWriteAccess ? 9 : 8} style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-secondary)' }}>
                        No direct worker shift allocations recorded yet. Assign workers under Event Shift Allocations.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB TAB 5: AGENCIES & LABOUR RATE MASTER */}
      {activeSubTab === 'agencies' && (
        <div className="responsive-grid two-cols">
          {/* Agency List */}
          <div className="glass-card">
            <h2 style={{ fontSize: '1.25rem', marginBottom: '1.25rem' }}>Contracting Agencies (Historical & Supplementary)</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {agencies.map(a => (
                <div key={a.id} style={{ padding: '1rem', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.5)', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <h3 style={{ fontSize: '1rem', margin: 0, fontWeight: 700 }}>{a.name}</h3>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                      Contact: <strong>{a.contact}</strong> ({a.phone})
                    </div>
                    <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                      {(a.categories || []).map((cat, i) => (
                        <span key={i} className="badge badge-info" style={{ fontSize: '0.7rem' }}>{cat}</span>
                      ))}
                    </div>
                  </div>
                  {hasWriteAccess && (
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <button className="btn btn-secondary btn-small" onClick={() => { setEditingAgency(a); setAgencyForm(a); setIsAgencyModalOpen(true); }}>
                        <Edit2 size={14} />
                      </button>
                      <button className="btn btn-secondary btn-small" onClick={() => deleteAgency(a.id)} style={{ color: 'var(--color-danger)' }}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Labour Categories & Master Rate Cards */}
          <div className="glass-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Labour Rate Master & Categories</h2>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0 0' }}>
                  Configure standard shift rates across all labour categories.
                </p>
              </div>
            </div>

            {hasWriteAccess && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const cleanType = (newRateForm.type || '').trim();
                  const rateVal = Number(newRateForm.rate);
                  if (!cleanType || isNaN(rateVal) || rateVal < 0) return;

                  if (editingRateId) {
                    if (updateLaborRate) {
                      await updateLaborRate({ id: editingRateId, type: cleanType, rate: rateVal });
                    }
                    setEditingRateId(null);
                  } else {
                    const existingRate = laborRates.find(r => String(r.type || '').toLowerCase() === cleanType.toLowerCase());
                    if (existingRate && updateLaborRate) {
                      await updateLaborRate({ ...existingRate, type: cleanType, rate: rateVal });
                    } else if (addLaborRate) {
                      await addLaborRate({ type: cleanType, rate: rateVal });
                    }
                  }
                  setNewRateForm({ type: '', rate: '' });
                }}
                style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap', alignItems: 'flex-end', background: 'rgba(255,255,255,0.55)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}
              >
                <div style={{ flex: '1 1 180px' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.2rem' }}>Labour Category / Role</label>
                  <input
                    type="text"
                    required
                    list="labour-category-rate-suggestions"
                    placeholder="e.g. Sweet Master"
                    value={newRateForm.type}
                    onChange={e => setNewRateForm({ ...newRateForm, type: e.target.value })}
                    style={{ width: '100%', padding: '0.4rem 0.55rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', fontSize: '0.84rem' }}
                  />
                  <datalist id="labour-category-rate-suggestions">
                    {availableLabourCategories.map(c => <option key={c} value={c} />)}
                  </datalist>
                </div>
                <div style={{ width: '125px' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.2rem' }}>Rate / Shift (₹)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    placeholder="1400"
                    value={newRateForm.rate}
                    onChange={e => setNewRateForm({ ...newRateForm, rate: e.target.value })}
                    style={{ width: '100%', padding: '0.4rem 0.55rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', fontSize: '0.84rem' }}
                  />
                </div>
                <button type="submit" className="btn btn-primary btn-small" style={{ padding: '0.45rem 0.85rem' }}>
                  {editingRateId ? 'Update Rate' : 'Save Rate'}
                </button>
                {editingRateId && (
                  <button type="button" className="btn btn-secondary btn-small" onClick={() => { setEditingRateId(null); setNewRateForm({ type: '', rate: '' }); }}>
                    Cancel
                  </button>
                )}
              </form>
            )}

            <div className="table-container" style={{ maxHeight: '360px', overflowY: 'auto' }}>
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Labour Category / Role</th>
                    <th>Standard Shift Rate</th>
                    {hasWriteAccess && <th style={{ textAlign: 'right' }}>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {laborRates.map((lr, i) => (
                    <tr key={lr.id || lr._id || i}>
                      <td style={{ fontWeight: 600 }}>{lr.type}</td>
                      <td style={{ fontWeight: 700, color: 'var(--color-primary)' }}>{formatCurrency(lr.rate)} / shift</td>
                      {hasWriteAccess && (
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.3rem' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-small"
                              onClick={() => {
                                setEditingRateId(lr.id || lr._id);
                                setNewRateForm({ type: lr.type, rate: String(lr.rate) });
                              }}
                              title="Edit Shift Rate"
                            >
                              <Edit2 size={12} />
                            </button>
                            {deleteLaborRate && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-small"
                                onClick={() => deleteLaborRate(lr.id || lr._id)}
                                style={{ color: 'var(--color-danger)' }}
                                title="Delete Rate Card"
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: WORKER MODAL */}
      {isWorkerModalOpen && (
        <div className="modal-overlay">
          <div className="glass-card modal-card" style={{ maxWidth: '560px', width: '92%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h2 style={{ fontSize: '1.25rem', margin: 0, fontWeight: 700 }}>
                {editingWorker ? 'Edit Worker Profile' : 'Register New Worker'}
              </h2>
              <button
                type="button"
                onClick={() => setIsWorkerModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '0.25rem' }}
                title="Close"
              >
                <LucideX size={20} />
              </button>
            </div>

            {workerValidationError && (
              <div style={{ color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', padding: '0.6rem 0.85rem', borderRadius: '6px', fontSize: '0.85rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <AlertTriangle size={16} />
                <span>{workerValidationError}</span>
              </div>
            )}

            <form onSubmit={handleWorkerSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Worker Name <span style={{ color: 'var(--color-danger)' }}>*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rameshwar Sharma"
                  value={workerForm.name}
                  onChange={e => {
                    setWorkerForm({ ...workerForm, name: e.target.value });
                    if (workerValidationError) setWorkerValidationError('');
                  }}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', alignItems: 'flex-start' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Labour Category <span style={{ color: 'var(--color-danger)' }}>*</span>
                  </label>
                  <select
                    value={selectedCategoryDropdown}
                    onChange={e => {
                      const val = e.target.value;
                      setSelectedCategoryDropdown(val);
                      if (val !== 'Manual / Custom') {
                        setCustomLabourCategory('');
                        setWorkerForm(prev => ({ ...prev, category: val }));
                      }
                      if (workerValidationError) setWorkerValidationError('');
                    }}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  >
                    {availableLabourCategories.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                    <option value="Manual / Custom">Manual / Custom</option>
                  </select>

                  {selectedCategoryDropdown === 'Manual / Custom' && (
                    <div style={{ marginTop: '0.5rem' }}>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.25rem', color: 'var(--color-primary)' }}>
                        Custom Labour Category <span style={{ color: 'var(--color-danger)' }}>*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="Enter labour category"
                        value={customLabourCategory}
                        onChange={e => {
                          setCustomLabourCategory(e.target.value);
                          if (workerValidationError) setWorkerValidationError('');
                        }}
                        style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                        autoFocus
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Role / Skill</label>
                  <select
                    value={workerForm.role}
                    onChange={e => setWorkerForm({ ...workerForm, role: e.target.value })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  >
                    <option value="Head Chef">Head Chef</option>
                    <option value="Assistant Chef">Assistant Chef</option>
                    <option value="Captain/Supervisor">Captain/Supervisor</option>
                    <option value="Waiter / Service Staff">Waiter / Service Staff</option>
                    <option value="Kitchen Helper">Kitchen Helper</option>
                    <option value="Utility Cleaner">Utility Cleaner</option>
                    {!['Head Chef', 'Assistant Chef', 'Captain/Supervisor', 'Waiter / Service Staff', 'Kitchen Helper', 'Utility Cleaner'].includes(workerForm.role) && (
                      <option value={workerForm.role}>{workerForm.role}</option>
                    )}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', alignItems: 'flex-start' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Phone Number <span style={{ color: 'var(--color-danger)' }}>*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="e.g. 9876543210"
                    value={workerForm.phone}
                    onChange={e => {
                      setWorkerForm({ ...workerForm, phone: e.target.value });
                      if (workerValidationError) setWorkerValidationError('');
                    }}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  />

                  {!showSecondPhone ? (
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={() => setShowSecondPhone(true)}
                      style={{ marginTop: '0.45rem', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.3rem 0.55rem' }}
                    >
                      <Plus size={12} /> Add Second Phone Number
                    </button>
                  ) : (
                    <div style={{ marginTop: '0.6rem', padding: '0.5rem', border: '1px dashed var(--border-color)', borderRadius: '6px', background: 'rgba(0,0,0,0.02)' }}>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem', color: 'var(--text-secondary)' }}>
                        Second Phone Number <span style={{ fontSize: '0.74rem', fontWeight: 400, color: 'var(--text-muted)' }}>(Optional)</span>
                      </label>
                      <input
                        type="tel"
                        placeholder="e.g. 9123456780"
                        value={secondPhone}
                        onChange={e => {
                          setSecondPhone(e.target.value);
                          if (workerValidationError) setWorkerValidationError('');
                        }}
                        style={{ width: '100%', padding: '0.45rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: '0.85rem' }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setShowSecondPhone(false);
                          setSecondPhone('');
                          if (workerValidationError) setWorkerValidationError('');
                        }}
                        style={{ marginTop: '0.35rem', background: 'transparent', border: 'none', color: 'var(--color-danger)', fontSize: '0.75rem', cursor: 'pointer', padding: '0', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                      >
                        <LucideX size={12} /> Remove Second Phone Number
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Employment Type</label>
                  <select
                    value={workerForm.type}
                    onChange={e => setWorkerForm({ ...workerForm, type: e.target.value, agencyId: e.target.value === 'Direct' ? 'Direct Hire' : agencies[0]?.id })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  >
                    <option value="Direct">Direct Permanent</option>
                    <option value="Agency">Agency Contract</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Daily Rate (₹/shift)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={workerForm.dailyRate}
                    onChange={e => setWorkerForm({ ...workerForm, dailyRate: e.target.value })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Initial Advance Paid (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={workerForm.advancePayment || 0}
                    onChange={e => setWorkerForm({ ...workerForm, advancePayment: e.target.value })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  />
                </div>
              </div>

              {workerForm.type === 'Agency' && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Agency Partner</label>
                  <select
                    value={workerForm.agencyId}
                    onChange={e => setWorkerForm({ ...workerForm, agencyId: e.target.value })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  >
                    {agencies.map(a => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsWorkerModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editingWorker ? 'Update Worker' : 'Save Worker'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: AGENCY MODAL */}
      {isAgencyModalOpen && (
        <div className="modal-overlay">
          <div className="glass-card modal-card" style={{ maxWidth: '500px', width: '90%' }}>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '1.25rem' }}>
              {editingAgency ? 'Edit Agency Partner' : 'Add Agency Partner'}
            </h2>

            <form onSubmit={handleAgencySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Agency Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Royal Hospitality Services"
                  value={agencyForm.name}
                  onChange={e => setAgencyForm({ ...agencyForm, name: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Contact Person</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Harsh Vyas"
                    value={agencyForm.contact}
                    onChange={e => setAgencyForm({ ...agencyForm, contact: e.target.value })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Phone Number</label>
                  <input
                    type="text"
                    required
                    placeholder="+91 98111 22233"
                    value={agencyForm.phone}
                    onChange={e => setAgencyForm({ ...agencyForm, phone: e.target.value })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsAgencyModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editingAgency ? 'Update Agency' : 'Save Agency'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: ATTENDANCE & WORKING DAY MODAL */}
      {isAttendanceModalOpen && (
        <div className="modal-overlay">
          <div className="glass-card modal-card" style={{ maxWidth: '520px', width: '90%' }}>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <CalendarDays size={20} className="accent-text" />
              <span>{editingAttendance ? 'Edit Attendance & Shift Log' : 'Log Worker Shift & Working Day'}</span>
            </h2>

            <form onSubmit={handleAttendanceSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Select Labour Worker</label>
                {(() => {
                  const matchedEv = events.find(ev => ev.id === attendanceForm.eventId);
                  const allocatedIds = new Set((matchedEv?.laborAllocations || []).filter(a => a.workerId && a.status !== 'Cancelled').map(a => a.workerId));
                  const allocatedWorkersList = labourWorkers.filter(w => allocatedIds.has(w.id));
                  const otherWorkersList = labourWorkers.filter(w => !allocatedIds.has(w.id));

                  return (
                    <select
                      value={attendanceForm.workerId}
                      onChange={e => {
                        const wid = e.target.value;
                        const selected = labourWorkers.find(w => w.id === wid);
                        const matchedAlloc = (matchedEv?.laborAllocations || []).find(a => a.workerId === wid && a.status !== 'Cancelled');
                        setAttendanceForm({
                          ...attendanceForm,
                          workerId: wid,
                          dailyRate: matchedAlloc?.ratePerShift || (selected ? selected.dailyRate : attendanceForm.dailyRate),
                          shifts: matchedAlloc?.shifts || attendanceForm.shifts
                        });
                      }}
                      style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                      required
                    >
                      {allocatedWorkersList.length > 0 && (
                        <optgroup label={`Allocated to ${matchedEv.id} (${allocatedWorkersList.length})`}>
                          {allocatedWorkersList.map(w => {
                            const alloc = (matchedEv?.laborAllocations || []).find(a => a.workerId === w.id);
                            return (
                              <option key={`alloc_${w.id}`} value={w.id}>
                                ★ {w.name} ({alloc?.laborType || w.category || w.role} - {formatCurrency(alloc?.ratePerShift || w.dailyRate)}/shift)
                              </option>
                            );
                          })}
                        </optgroup>
                      )}
                      <optgroup label={allocatedWorkersList.length > 0 ? 'Other Registered Workers' : 'Registered Workers'}>
                        {otherWorkersList.map(w => (
                          <option key={w.id} value={w.id}>
                            {w.name} ({w.category || w.role} - {formatCurrency(w.dailyRate)}/day)
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  );
                })()}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Working Date</label>
                  <input
                    type="date"
                    required
                    value={attendanceForm.date}
                    onChange={e => setAttendanceForm({ ...attendanceForm, date: e.target.value })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Duty Status</label>
                  <select
                    value={attendanceForm.status}
                    onChange={e => setAttendanceForm({ ...attendanceForm, status: e.target.value })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  >
                    <option value="Present">Present (Full Shift)</option>
                    <option value="Overtime">Overtime (Extended)</option>
                    <option value="Half-Day">Half-Day (Partial)</option>
                    <option value="Absent">Absent</option>
                    <option value="On Leave">On Leave</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Assigned Event / Operational Venue</label>
                <select
                  value={attendanceForm.eventId}
                  onChange={e => setAttendanceForm({ ...attendanceForm, eventId: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                >
                  <option value="In-House Central Kitchen">In-House Central Kitchen Production</option>
                  <option value="Catering Warehouse Prep">Catering Warehouse & Utensils Staging</option>
                  {events.map(ev => (
                    <option key={ev.id} value={ev.id}>{ev.id} - {ev.customer?.name} ({ev.eventType})</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Shift Type</label>
                  <select
                    value={attendanceForm.shiftType}
                    onChange={e => {
                      const type = e.target.value;
                      let shiftMult = 1;
                      if (type === 'Half Day (Morning)' || type === 'Half Day (Evening)') shiftMult = 0.5;
                      else if (type === 'Double Shift') shiftMult = 2;
                      else if (type === 'Overtime') shiftMult = 1.5;
                      setAttendanceForm({ ...attendanceForm, shiftType: type, shifts: shiftMult });
                    }}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: '0.82rem' }}
                  >
                    <option value="Full Day">Full Day (1 Shift)</option>
                    <option value="Half Day (Morning)">Morning Shift (0.5)</option>
                    <option value="Half Day (Evening)">Evening Shift (0.5)</option>
                    <option value="Double Shift">Double Shift (2.0)</option>
                    <option value="Overtime">Overtime Shift (1.5)</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Shifts Multiplier</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    required
                    value={attendanceForm.shifts}
                    onChange={e => setAttendanceForm({ ...attendanceForm, shifts: e.target.value })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Daily Rate (₹)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={attendanceForm.dailyRate}
                    onChange={e => setAttendanceForm({ ...attendanceForm, dailyRate: e.target.value })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  />
                </div>
              </div>

              {/* Wage Calculation Summary */}
              <div style={{ padding: '0.75rem 1rem', background: 'rgba(156, 21, 25, 0.06)', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.4)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Calculated Total Shift Wage:</span>
                <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-primary)' }}>
                  {formatCurrency((parseFloat(attendanceForm.shifts) || 1) * (parseFloat(attendanceForm.dailyRate) || 0))}
                </span>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Duty Notes & Task Remarks</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Lead live Dosa counter, supervised morning hall setup..."
                  value={attendanceForm.notes}
                  onChange={e => setAttendanceForm({ ...attendanceForm, notes: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsAttendanceModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">
                  {editingAttendance ? 'Update Attendance Log' : 'Save Attendance Log'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: BULK ATTENDANCE UPLOAD */}
      {isBulkUploadModalOpen && (
        <div className="modal-overlay">
          <div className="glass-card modal-card" style={{ maxWidth: '820px', width: '95%', maxHeight: '90%', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <FileSpreadsheet size={22} className="accent-text" />
                <div>
                  <h2 style={{ fontSize: '1.2rem', margin: 0, fontWeight: 700 }}>Bulk Attendance & Shift Upload</h2>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0 }}>
                    Upload attendance records via CSV or paste tabular data directly
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsBulkUploadModalOpen(false);
                  setBulkCsvText('');
                  setParsedBulkRows([]);
                }}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.25rem' }}
              >
                <LucideX size={20} />
              </button>
            </div>

            {/* Instruction banner & sample download */}
            <div style={{ background: 'rgba(255, 255, 255, 0.55)', padding: '0.85rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', maxWidth: '540px' }}>
                <strong>Supported Columns:</strong> <code>Date</code>, <code>Worker Name</code>, <code>Role</code>, <code>Shift Hours</code>, <code>Daily Rate</code>, <code>Status</code>, <code>Notes</code>.
                Dates can be in <code>YYYY-MM-DD</code> or <code>DD/MM/YYYY</code> format. Existing staff names will be auto-matched.
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-small"
                onClick={downloadSampleAttendanceCsv}
                style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem' }}
              >
                <Download size={14} /> Download Sample CSV
              </button>
            </div>

            {/* File input & Textarea */}
            <div style={{ marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>Paste CSV Data or Choose File:</label>
                <input
                  type="file"
                  accept=".csv,.txt"
                  id="bulk-csv-file"
                  style={{ display: 'none' }}
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onload = evt => {
                        const content = evt.target?.result || '';
                        setBulkCsvText(content);
                        parseBulkAttendanceCsv(content);
                      };
                      reader.readAsText(file);
                    }
                  }}
                />
                <label
                  htmlFor="bulk-csv-file"
                  className="btn btn-secondary btn-small"
                  style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem' }}
                >
                  <Upload size={14} /> Browse .CSV File
                </label>
              </div>
              <textarea
                rows={5}
                className="form-input"
                placeholder="Paste CSV rows here, e.g.:
2026-09-05,Sunil Varma,Head Cook,1,1500,Present,Lead wedding kitchen
2026-09-05,Prakash Rao,Tandoor Specialist,1,1200,Present,Tandoor counter"
                value={bulkCsvText}
                onChange={e => {
                  setBulkCsvText(e.target.value);
                  parseBulkAttendanceCsv(e.target.value);
                }}
                style={{ width: '100%', fontFamily: 'monospace', fontSize: '0.8rem', padding: '0.6rem' }}
              />
            </div>

            {/* Parsed Preview Table */}
            {parsedBulkRows.length > 0 && (
              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, display: 'flex', gap: '0.5rem' }}>
                    <span>Parsed Preview ({parsedBulkRows.length} Rows)</span>
                    <span className="badge badge-success" style={{ fontSize: '0.7rem' }}>
                      {parsedBulkRows.filter(r => r.isValid).length} Valid
                    </span>
                    {parsedBulkRows.some(r => !r.isValid) && (
                      <span className="badge badge-danger" style={{ fontSize: '0.7rem' }}>
                        {parsedBulkRows.filter(r => !r.isValid).length} Invalid / Duplicate
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-primary)' }}>
                    Total Est. Wage: {formatCurrency(parsedBulkRows.filter(r => r.isValid).reduce((sum, r) => sum + r.totalWage, 0))}
                  </div>
                </div>

                <div className="table-container" style={{ maxHeight: '250px', overflowY: 'auto' }}>
                  <table className="custom-table" style={{ fontSize: '0.78rem' }}>
                    <thead>
                      <tr>
                        <th style={{ width: '40px' }}>Row</th>
                        <th>Status</th>
                        <th>Date</th>
                        <th>Worker Name</th>
                        <th>Role</th>
                        <th style={{ textAlign: 'center' }}>Shifts</th>
                        <th style={{ textAlign: 'right' }}>Daily Rate</th>
                        <th style={{ textAlign: 'right' }}>Wage</th>
                        <th>Validation Issues</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedBulkRows.map(row => (
                        <tr key={row.rowNumber} style={{ background: row.isValid ? 'transparent' : 'rgba(239, 68, 68, 0.06)' }}>
                          <td>{row.rowNumber}</td>
                          <td>
                            {row.isValid ? (
                              <span className="badge badge-success" style={{ fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                                <Check size={11} /> Valid
                              </span>
                            ) : (
                              <span className="badge badge-danger" style={{ fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                                <AlertTriangle size={11} /> Invalid
                              </span>
                            )}
                          </td>
                          <td style={{ fontWeight: 600 }}>{row.date || '—'}</td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{row.workerName || '—'}</div>
                            {row.matchedWorkerId && (
                              <span style={{ fontSize: '0.68rem', color: 'var(--color-success)', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                                <Check size={11} /> Matched in directory
                              </span>
                            )}
                          </td>
                          <td>{row.workerRole}</td>
                          <td style={{ textAlign: 'center' }}>{row.shifts}</td>
                          <td style={{ textAlign: 'right' }}>{formatCurrency(row.dailyRate)}</td>
                          <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatCurrency(row.totalWage)}</td>
                          <td>
                            {row.errors.length > 0 ? (
                              <div style={{ color: 'var(--color-danger)', fontSize: '0.72rem' }}>
                                {row.errors.join('; ')}
                              </div>
                            ) : (
                              <span style={{ color: 'var(--color-success)', fontSize: '0.72rem' }}>Ready to upload</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setIsBulkUploadModalOpen(false);
                  setBulkCsvText('');
                  setParsedBulkRows([]);
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={isProcessingBulk || parsedBulkRows.filter(r => r.isValid).length === 0}
                onClick={handleCommitBulkAttendance}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}
              >
                <Upload size={16} />
                <span>
                  {isProcessingBulk ? 'Importing Records...' : `Upload ${parsedBulkRows.filter(r => r.isValid).length} Valid Records`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: RECORD ADVANCE PAYMENT */}
      {isAdvanceModalOpen && selectedWorkerForAdvance && (
        <div className="modal-overlay">
          <div className="glass-card modal-card" style={{ maxWidth: '460px', width: '90%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
              <h2 style={{ fontSize: '1.2rem', margin: 0, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <IndianRupee size={20} className="accent-text" />
                <span>Record Advance Payment</span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  setIsAdvanceModalOpen(false);
                  setSelectedWorkerForAdvance(null);
                }}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.25rem' }}
              >
                <LucideX size={20} />
              </button>
            </div>

            <form onSubmit={handleRecordAdvance} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Worker Name</label>
                <input
                  type="text"
                  readOnly
                  value={`${selectedWorkerForAdvance.name} (${selectedWorkerForAdvance.category || selectedWorkerForAdvance.role || 'Staff'})`}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.03)', color: 'var(--text-primary)', cursor: 'not-allowed' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Current Advance Paid</label>
                  <input
                    type="text"
                    readOnly
                    value={formatCurrency(selectedWorkerForAdvance.advancePayment || 0)}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.03)', color: 'var(--text-secondary)', cursor: 'not-allowed', fontWeight: 600 }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Advance Date</label>
                  <input
                    type="date"
                    required
                    value={advanceForm.date}
                    onChange={e => setAdvanceForm({ ...advanceForm, date: e.target.value })}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Advance Amount to Pay (₹) *</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  placeholder="e.g. 2000"
                  value={advanceForm.amount}
                  onChange={e => setAdvanceForm({ ...advanceForm, amount: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: '1.05rem', fontWeight: 600 }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Notes / Reason</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Festival advance, emergency medical aid, etc."
                  value={advanceForm.notes}
                  onChange={e => setAdvanceForm({ ...advanceForm, notes: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setIsAdvanceModalOpen(false);
                    setSelectedWorkerForAdvance(null);
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 700 }}>
                  <CheckCircle2 size={16} /> Record Advance
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 6: EDIT EVENT SHIFT ALLOCATION (WITH AUDIT HISTORY) */}
      {editingAllocation && (
        <div className="modal-overlay">
          <div className="glass-card modal-card" style={{ maxWidth: '520px', width: '92%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.65rem' }}>
              <h2 style={{ fontSize: '1.15rem', margin: 0, fontWeight: 700 }}>
                Edit Allocation & Rate ({editingAllocation.data.workerName || 'Agency Segment'})
              </h2>
              <button type="button" onClick={() => setEditingAllocation(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <LucideX size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveEditedAllocation} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.25rem' }}>Staffing Role / Category</label>
                <select
                  value={editingAllocation.data.laborType}
                  onChange={e => {
                    const val = e.target.value;
                    const matchedRate = laborRates.find(lr => String(lr.type || '').toLowerCase() === val.toLowerCase());
                    setEditingAllocation(prev => ({
                      ...prev,
                      data: {
                        ...prev.data,
                        laborType: val,
                        ratePerShift: matchedRate ? matchedRate.rate : prev.data.ratePerShift
                      }
                    }));
                  }}
                  style={{ width: '100%', padding: '0.45rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)' }}
                >
                  {availableLabourCategories.map(c => <option key={c} value={c}>{c}</option>)}
                  {!availableLabourCategories.includes(editingAllocation.data.laborType) && (
                    <option value={editingAllocation.data.laborType}>{editingAllocation.data.laborType}</option>
                  )}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.25rem' }}>Shift Date</label>
                  <input
                    type="date"
                    value={editingAllocation.data.shiftDate}
                    onChange={e => setEditingAllocation(prev => ({ ...prev, data: { ...prev.data, shiftDate: e.target.value } }))}
                    style={{ width: '100%', padding: '0.45rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.25rem' }}>Shift Slot</label>
                  <select
                    value={editingAllocation.data.shiftName}
                    onChange={e => setEditingAllocation(prev => ({ ...prev, data: { ...prev.data, shiftName: e.target.value } }))}
                    style={{ width: '100%', padding: '0.45rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)' }}
                  >
                    <option value="Full Day">Full Day</option>
                    <option value="Morning Shift">Morning Shift</option>
                    <option value="Lunch Shift">Lunch Shift</option>
                    <option value="Dinner Shift">Dinner Shift</option>
                    <option value="Double Shift">Double Shift</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.65rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.25rem' }}>Shifts</label>
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    required
                    value={editingAllocation.data.shifts}
                    onChange={e => setEditingAllocation(prev => ({ ...prev, data: { ...prev.data, shifts: e.target.value } }))}
                    style={{ width: '100%', padding: '0.45rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.25rem' }}>Rate / Shift (₹)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={editingAllocation.data.ratePerShift}
                    onChange={e => setEditingAllocation(prev => ({ ...prev, data: { ...prev.data, ratePerShift: e.target.value } }))}
                    style={{ width: '100%', padding: '0.45rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.25rem' }}>Adjustment (₹)</label>
                  <input
                    type="number"
                    step="50"
                    value={editingAllocation.data.adjustmentAmount}
                    onChange={e => setEditingAllocation(prev => ({ ...prev, data: { ...prev.data, adjustmentAmount: e.target.value } }))}
                    style={{ width: '100%', padding: '0.45rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.25rem' }}>Audit Reason / Adjustment Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Approved overtime bonus or rate correction"
                  value={editingAllocation.data.editReason}
                  onChange={e => setEditingAllocation(prev => ({ ...prev, data: { ...prev.data, editReason: e.target.value, adjustmentNotes: e.target.value } }))}
                  style={{ width: '100%', padding: '0.45rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-card)' }}
                />
              </div>

              <div style={{ padding: '0.7rem', background: 'rgba(253, 248, 237, 0.95)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid rgba(210,180,130,0.55)' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Updated Total Wage:</span>
                <span style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--color-primary)' }}>
                  {formatCurrency(
                    ((Number(editingAllocation.data.count) || 1) * (parseFloat(editingAllocation.data.shifts) || 1) * (parseFloat(editingAllocation.data.ratePerShift) || 0)) +
                    (parseFloat(editingAllocation.data.adjustmentAmount) || 0)
                  )}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '0.35rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingAllocation(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Changes & Log Audit</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 7: VIEW ALLOCATION DETAILS & AUDIT HISTORY */}
      {viewingAllocation && (
        <div className="modal-overlay">
          <div className="glass-card modal-card" style={{ maxWidth: '580px', width: '92%', maxHeight: '88vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.65rem' }}>
              <h2 style={{ fontSize: '1.15rem', margin: 0, fontWeight: 700 }}>
                Allocation Details & Audit Trail
              </h2>
              <button type="button" onClick={() => setViewingAllocation(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <LucideX size={20} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.84rem', marginBottom: '1rem', background: 'rgba(255,255,255,0.65)', padding: '0.85rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              <div><strong>Worker / Pool:</strong> {viewingAllocation.workerName || viewingAllocation.agencyId || 'Agency Pool'}</div>
              <div><strong>Worker ID:</strong> {viewingAllocation.workerId || 'Legacy Agency'}</div>
              <div><strong>Staffing Role:</strong> {viewingAllocation.laborType}</div>
              <div><strong>Event & Shift:</strong> {viewingAllocation.eventId} ({viewingAllocation.shiftName || 'Full Day'})</div>
              <div><strong>Shift Date:</strong> {viewingAllocation.shiftDate || 'Event Date'}</div>
              <div><strong>Attendance:</strong> {viewingAllocation.attStatus}</div>
              <div><strong>Formula:</strong> {viewingAllocation.count || 1} × {viewingAllocation.shifts} × {formatCurrency(viewingAllocation.derivedRate)}</div>
              <div><strong>Total Wage:</strong> <strong style={{ color: 'var(--color-primary)' }}>{formatCurrency(viewingAllocation.totalPayout)}</strong></div>
            </div>

            <h3 style={{ fontSize: '0.95rem', marginBottom: '0.5rem', fontWeight: 700 }}>Audit History</h3>
            <div className="table-container">
              <table className="custom-table" style={{ fontSize: '0.78rem' }}>
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Action</th>
                    <th>Changed By</th>
                    <th>Rate Change</th>
                    <th>Total Change</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {(viewingAllocation.auditHistory || []).map((entry, idx) => (
                    <tr key={idx}>
                      <td>{entry.timestamp ? new Date(entry.timestamp).toLocaleString('en-IN') : '—'}</td>
                      <td style={{ fontWeight: 600 }}>{entry.action}</td>
                      <td>{entry.changedBy}</td>
                      <td>
                        {entry.previousRate !== undefined && entry.newRate !== undefined
                          ? `${formatCurrency(entry.previousRate)} → ${formatCurrency(entry.newRate)}`
                          : '—'}
                      </td>
                      <td>
                        {entry.previousTotal !== undefined && entry.newTotal !== undefined
                          ? `${formatCurrency(entry.previousTotal)} → ${formatCurrency(entry.newTotal)}`
                          : '—'}
                      </td>
                      <td>{entry.reason || '—'}</td>
                    </tr>
                  ))}
                  {(!viewingAllocation.auditHistory || viewingAllocation.auditHistory.length === 0) && (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-secondary)' }}>
                        Initial legacy allocation record (no edit history recorded).
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
              <button type="button" className="btn btn-primary" onClick={() => setViewingAllocation(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default AgencyLabor;
