/**
 * Database-driven Financial & Expense Ledger Engine
 * Separates Material Expenses and Labour Expenses cleanly,
 * prevents duplicate counting across worker allocations & attendance logs,
 * and handles missing/incomplete expense data safely.
 */

export const computeEventRevenue = (event) => {
  if (!event) return { guestCount: 0, revenue: 0 };

  const guestCount = Array.isArray(event.subFunctions) && event.subFunctions.length > 0
    ? event.subFunctions.reduce((sum, sf) => sum + (parseInt(sf?.guestCount, 10) || 0), 0)
    : (parseInt(event.guestCount, 10) || 0);

  if (event.billing?.totalAmount !== undefined && event.billing?.totalAmount !== null && !isNaN(Number(event.billing.totalAmount)) && Number(event.billing.totalAmount) > 0) {
    return {
      guestCount,
      revenue: Math.round(Number(event.billing.totalAmount) * 100) / 100
    };
  }

  let computedSubtotal = 0;
  const fallbackRate = Number(event.billing?.pricePerPlate) || 800;

  if (Array.isArray(event.subFunctions) && event.subFunctions.length > 0) {
    computedSubtotal = event.subFunctions.reduce((sum, sf) => {
      const pax = parseInt(sf?.guestCount, 10) || 0;
      const rate = (sf?.pricePerPlate !== undefined && sf?.pricePerPlate !== null && sf?.pricePerPlate !== '' && !isNaN(Number(sf.pricePerPlate)))
        ? Number(sf.pricePerPlate)
        : fallbackRate;
      return sum + (pax * rate);
    }, 0);
  } else if (guestCount > 0) {
    computedSubtotal = guestCount * fallbackRate;
  } else {
    computedSubtotal = Number(event.billing?.subtotal) || 0;
  }

  if (Array.isArray(event.addons) && event.addons.length > 0) {
    const addonsTotal = event.addons.reduce((sum, ad) => {
      const qty = Number(ad.quantity !== undefined ? ad.quantity : ad.pax) || 0;
      const rate = Number(ad.rate || ad.price || 0);
      const rowTotal = (qty > 0 && rate > 0) ? (qty * rate) : (Number(ad.price || ad.rate) || 0);
      return sum + rowTotal;
    }, 0);
    computedSubtotal += addonsTotal;
  }

  const taxRate = event.billing?.taxType === 'NON_GST' ? 0 : (Number(event.billing?.taxRate) || 0);
  const taxAmt = (computedSubtotal * taxRate) / 100;

  return {
    guestCount,
    revenue: Math.round((computedSubtotal + taxAmt) * 100) / 100
  };
};

export const computeMaterialExpensesForEvent = (event) => {
  if (!event) {
    return { total: 0, hasData: false, items: [], source: 'none' };
  }

  const manualMaterials = Array.isArray(event.manualMaterials) ? event.manualMaterials : [];
  const recordedRawCost = Number(event.execution?.costs?.rawMaterialsCost) || 0;
  const recordedOtherMatCost = Number(event.execution?.costs?.otherExpenses) || 0;

  const items = [];
  const seenKeys = new Set();

  if (manualMaterials.length > 0) {
    manualMaterials.forEach((m, idx) => {
      if (!m) return;
      const qty = Number(m.requiredQty) || 0;
      const unitCost = Number(m.costPerUnit) || 0;
      const rowTotal = m.totalCost !== undefined && !isNaN(Number(m.totalCost))
        ? Number(m.totalCost)
        : Math.round(qty * unitCost * 100) / 100;
      const supName = m.supplier?.name || (typeof m.supplier === 'string' ? m.supplier : 'Local / Direct Purchase');
      const purchaseDate = m.purchaseDate || event.date || '';

      // Prevent accidental duplicate rows only if an explicit purchase/line id repeats
      const explicitId = m.id || m._id;
      if (explicitId) {
        const key = `${event.id}_${explicitId}`;
        if (seenKeys.has(key)) return;
        seenKeys.add(key);
      }

      items.push({
        id: explicitId || `mat_${idx}`,
        materialName: m.name || 'Unnamed Material',
        category: m.category || 'Grocery',
        supplierName: supName,
        quantity: qty,
        unit: m.unit || 'kg',
        unitCost: Math.round(unitCost * 100) / 100,
        totalCost: Math.round(rowTotal * 100) / 100,
        purchaseDate,
        paymentStatus: m.paymentStatus || 'Pending'
      });
    });
  } else if (recordedRawCost > 0) {
    items.push({
      id: `legacy_rm_${event.id}`,
      materialName: 'Recorded Event Materials & Provisions (Summary)',
      category: 'Materials Summary',
      supplierName: 'Consolidated Event Spend',
      quantity: 1,
      unit: 'lot',
      unitCost: recordedRawCost,
      totalCost: Math.round(recordedRawCost * 100) / 100,
      purchaseDate: event.date || '',
      paymentStatus: 'Recorded'
    });
  }

  if (recordedOtherMatCost > 0) {
    items.push({
      id: `other_mat_${event.id}`,
      materialName: 'Other Ingredient / Operational Material Expenses',
      category: 'Other Materials',
      supplierName: 'Direct Expense',
      quantity: 1,
      unit: 'lot',
      unitCost: recordedOtherMatCost,
      totalCost: Math.round(recordedOtherMatCost * 100) / 100,
      purchaseDate: event.date || '',
      paymentStatus: 'Recorded'
    });
  }

  const total = Math.round(items.reduce((sum, item) => sum + (Number(item.totalCost) || 0), 0) * 100) / 100;
  const hasData = items.length > 0 || manualMaterials.length > 0 || recordedRawCost > 0;

  return {
    total,
    hasData,
    items,
    source: manualMaterials.length > 0 ? 'manualMaterials' : (recordedRawCost > 0 ? 'executionSummary' : 'none')
  };
};

export const computeLabourExpensesForEvent = (event, { labourAttendance = [], labourWorkers = [] } = {}) => {
  if (!event) {
    return { total: 0, hasData: false, items: [], source: 'none' };
  }

  const eventId = String(event.id || event._id || '');
  const allocations = Array.isArray(event.laborAllocations) ? event.laborAllocations : [];
  const attendanceForEvent = (Array.isArray(labourAttendance) ? labourAttendance : []).filter(
    att => att && String(att.eventId || '') === eventId
  );

  const workerMap = new Map();
  (Array.isArray(labourWorkers) ? labourWorkers : []).forEach(w => {
    if (w && (w.id || w._id)) {
      workerMap.set(String(w.id || w._id), w);
    }
  });

  // Track worker-shift keys so allocations & attendance records never double-count the same worker shift
  const seenWorkerShiftKeys = new Set();
  const matchedAttendanceIds = new Set();
  const items = [];

  allocations.forEach((alloc, idx) => {
    if (!alloc || alloc.status === 'Cancelled') return;

    const workerId = alloc.workerId ? String(alloc.workerId) : '';
    const shiftDate = alloc.shiftDate || event.date || '';
    const shiftName = String(alloc.shiftName || 'Full Day').trim();
    const shiftKey = workerId
      ? `${workerId}__${shiftDate}__${shiftName.toLowerCase()}`
      : `agency_${alloc.agencyId || 'pool'}_${alloc.laborType || 'staff'}_${shiftDate}_${shiftName.toLowerCase()}_${idx}`;

    if (workerId && seenWorkerShiftKeys.has(shiftKey)) {
      return; // Skip duplicate allocation
    }
    seenWorkerShiftKeys.add(shiftKey);

    // Find matching attendance record for this worker on this event/shift
    let matchedAtt = null;
    if (workerId) {
      matchedAtt = attendanceForEvent.find(att => {
        const aId = String(att.id || att._id || '');
        if (matchedAttendanceIds.has(aId)) return false;
        if (String(att.workerId || '') !== workerId) return false;
        const attShift = String(att.shiftType || 'Full Day').trim().toLowerCase();
        const attDate = att.date || '';
        return (attShift === shiftName.toLowerCase() && (!shiftDate || !attDate || attDate === shiftDate))
          || (!attDate || attDate === shiftDate);
      });
      if (matchedAtt) {
        matchedAttendanceIds.add(String(matchedAtt.id || matchedAtt._id || ''));
      }
    }

    const workerObj = workerId ? workerMap.get(workerId) : null;
    const count = Number(alloc.count) || 1;
    const shifts = Number(alloc.shifts || matchedAtt?.shifts || 1);
    const wageRate = Number(alloc.ratePerShift || matchedAtt?.dailyRate) ||
      Math.round(((Number(alloc.totalPayout) || 0) / Math.max(1, count * shifts)) * 100) / 100;

    // Prefer attendance-adjusted pay if attendance has explicit totalPay > 0 and allocation didn't override payout manually
    const baseTotalWages = Number(alloc.totalPayout) > 0
      ? Number(alloc.totalPayout)
      : (matchedAtt && Number(matchedAtt.totalPay) > 0 ? Number(matchedAtt.totalPay) : Math.round(count * shifts * wageRate * 100) / 100);

    // Track advances linked to this event/worker
    const advanceFromWorker = Array.isArray(workerObj?.advanceHistory)
      ? workerObj.advanceHistory
          .filter(adv => String(adv.eventId || '') === eventId)
          .reduce((s, adv) => s + (Number(adv.amount) || 0), 0)
      : 0;
    const advancePaid = Number(alloc.advancePaid) || advanceFromWorker || 0;
    const totalWages = Math.round(baseTotalWages * 100) / 100;
    const finalPayable = Math.max(0, Math.round((totalWages - advancePaid) * 100) / 100);

    items.push({
      id: alloc.id || `alloc_row_${idx}`,
      workerId: workerId || 'Agency',
      workerName: alloc.workerName || (alloc.agencyId ? `Agency Staff (${alloc.laborType})` : alloc.laborType || 'Worker'),
      category: alloc.labourCategory || workerObj?.category || alloc.laborType || 'Staff',
      assignedShift: `${shiftDate || 'Event Date'} • ${shiftName} (${count} × ${shifts} shift)`,
      attendance: matchedAtt?.status || alloc.attendanceStatus || 'Pending',
      wageRate: Math.round(wageRate * 100) / 100,
      totalWages,
      advancePaid: Math.round(advancePaid * 100) / 100,
      finalPayable,
      auditStatus: alloc.status || 'Pending',
      source: 'allocation'
    });
  });

  // Include any standalone attendance records for this event not represented in laborAllocations
  attendanceForEvent.forEach((att, idx) => {
    const aId = String(att.id || att._id || `att_${idx}`);
    if (matchedAttendanceIds.has(aId)) return;

    const workerId = att.workerId ? String(att.workerId) : '';
    const shiftDate = att.date || event.date || '';
    const shiftName = String(att.shiftType || 'Full Day').trim();
    const shiftKey = workerId
      ? `${workerId}__${shiftDate}__${shiftName.toLowerCase()}`
      : `att_only_${aId}`;

    if (workerId && seenWorkerShiftKeys.has(shiftKey)) return;
    seenWorkerShiftKeys.add(shiftKey);

    const workerObj = workerId ? workerMap.get(workerId) : null;
    const shifts = Number(att.shifts) || 1;
    const wageRate = Number(att.dailyRate) || 0;
    const totalWages = Number(att.totalPay) > 0 ? Number(att.totalPay) : Math.round(shifts * wageRate * 100) / 100;
    const advancePaid = Number(att.advancePaid) || 0;
    const finalPayable = Math.max(0, Math.round((totalWages - advancePaid) * 100) / 100);

    items.push({
      id: aId,
      workerId: workerId || 'Att-Log',
      workerName: att.workerName || workerObj?.name || 'Worker',
      category: workerObj?.category || att.role || 'Staff',
      assignedShift: `${shiftDate} • ${shiftName} (${shifts} shift)`,
      attendance: att.status || 'Present',
      wageRate: Math.round(wageRate * 100) / 100,
      totalWages: Math.round(totalWages * 100) / 100,
      advancePaid: Math.round(advancePaid * 100) / 100,
      finalPayable,
      auditStatus: 'Attendance Logged',
      source: 'attendance'
    });
  });

  const recordedLaborCost = Number(event.execution?.costs?.laborCost) || 0;
  if (items.length === 0 && recordedLaborCost > 0) {
    items.push({
      id: `legacy_lb_${eventId}`,
      workerId: 'Summary',
      workerName: 'Recorded Event Workforce Wages (Summary)',
      category: 'Workforce Summary',
      assignedShift: event.date || 'Event Day',
      attendance: 'Recorded',
      wageRate: recordedLaborCost,
      totalWages: Math.round(recordedLaborCost * 100) / 100,
      advancePaid: 0,
      finalPayable: Math.round(recordedLaborCost * 100) / 100,
      auditStatus: 'Recorded',
      source: 'executionSummary'
    });
  }

  const total = Math.round(items.reduce((sum, item) => sum + (Number(item.totalWages) || 0), 0) * 100) / 100;
  const hasData = items.length > 0 || recordedLaborCost > 0;

  return {
    total,
    hasData,
    items,
    source: allocations.length > 0 ? 'allocations' : (attendanceForEvent.length > 0 ? 'attendance' : (recordedLaborCost > 0 ? 'executionSummary' : 'none'))
  };
};

export const computeEventFinancialBreakdown = (event, { labourAttendance = [], labourWorkers = [] } = {}) => {
  const { guestCount, revenue } = computeEventRevenue(event);
  const material = computeMaterialExpensesForEvent(event);
  const labour = computeLabourExpensesForEvent(event, { labourAttendance, labourWorkers });

  const commRate = Number(event?.billing?.commissionRate) || 0;
  const commissionPaid = event?.execution?.costs?.commissionCost !== undefined
    ? Number(event.execution.costs.commissionCost)
    : (event?.billing?.commissionAmount !== undefined && event?.billing?.commissionAmount !== null
      ? Number(event.billing.commissionAmount)
      : Math.round(((revenue * commRate) / 100) * 100) / 100);

  const totalExpenses = Math.round((material.total + labour.total) * 100) / 100;
  const netProfit = Math.round((revenue - material.total - labour.total - commissionPaid) * 100) / 100;
  const profitMargin = revenue > 0 ? Math.round(((netProfit / revenue) * 100) * 10) / 10 : 0;

  // Auxiliary transport / venue telemetry (preserved so overview analytics keep complete figures)
  const transportCost = Number(event?.transport?.totalTransportCost) || Number(event?.execution?.costs?.transportCost) || 0;
  const venueRent = Number(event?.execution?.costs?.venueRent) || 0;

  return {
    eventId: event?.id || '',
    guestCount,
    revenue,
    materialExpenses: material.total,
    materialBreakdown: material.items,
    hasMaterialData: material.hasData,
    labourExpenses: labour.total,
    labourBreakdown: labour.items,
    hasLabourData: labour.hasData,
    totalExpenses,
    commissionRate: commRate,
    commissionPaid: Math.round(commissionPaid * 100) / 100,
    netProfit,
    profitMargin,
    isIncomplete: !material.hasData || !labour.hasData,
    transportCost,
    venueRent
  };
};
