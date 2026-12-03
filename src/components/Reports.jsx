import React, { useContext, useState, useMemo } from 'react';
import { AppContext } from '../context/AppContext';
import { computeEventFinancialBreakdown } from '../utils/profitabilityLedger';
import SearchableSelect from './Shared/SearchableSelect';
import { 
  TrendingUp, Users, CalendarDays, IndianRupee, Lock, Award, 
  Download, Printer, Filter, PieChart as PieChartIcon, BarChart3, 
  DollarSign, Percent, ArrowUpRight, ArrowDownRight, Layers, Store, 
  ShoppingBag, Truck, UserCheck, Building, Tag, FileText, ChevronDown,
  X, Eye, Search, AlertTriangle
} from 'lucide-react';
import { 
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, Legend 
} from 'recharts';

const CATEGORY_COLORS = {
  'Raw Materials': '#D2AC67',
  'Staffing & Labor': '#3B82F6',
  'Transport & Porters': '#F59E0B',
  'Venue Rentals': '#8B5CF6',
  'Agency Commission': '#EC4899',
  'Miscellaneous Overheads': '#64748B'
};

const PIE_PALETTE = ['#D2AC67', '#3B82F6', '#F59E0B', '#8B5CF6', '#EC4899', '#64748B', '#10B981', '#06B6D4'];

const Reports = () => {
  const {
    events = [],
    rawMaterials = [],
    suppliers = [],
    labourAttendance = [],
    labourWorkers = [],
    companyProfile,
    currentRole
  } = useContext(AppContext);

  const [activeTab, setActiveTab] = useState('expenses'); // 'expenses' | 'overview'
  const [dateFilterPreset, setDateFilterPreset] = useState('ALL'); // 'ALL' | 'THIS_MONTH' | 'LAST_MONTH' | 'THIS_QUARTER' | 'THIS_YEAR' | 'CUSTOM'
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [selectedEventType, setSelectedEventType] = useState('ALL');
  const [selectedVendorFilter, setSelectedVendorFilter] = useState('ALL');

  // Event-Wise Profitability Ledger specific filters & drilldown state
  const [ledgerEventFilter, setLedgerEventFilter] = useState('');
  const [ledgerCustomerSearch, setLedgerCustomerSearch] = useState('');
  const [ledgerProfitabilityFilter, setLedgerProfitabilityFilter] = useState('ALL');
  const [expenseDrilldown, setExpenseDrilldown] = useState(null); // { type: 'material' | 'labour', event, financial }

  const roleLower = (currentRole || 'admin').toLowerCase();
  const isAdminOrFinance = !currentRole || roleLower === 'admin' || roleLower === 'hr' || roleLower === 'hr manager' || roleLower === 'accountant' || roleLower.includes('admin') || roleLower.includes('account');

  const currencySymbol = companyProfile?.currency || '₹';
  const formatCurrency = (amount) => `${currencySymbol} ${Number(amount || 0).toLocaleString('en-IN')}`;

  // Unique Event Types for filter dropdown
  const uniqueEventTypes = useMemo(() => {
    const types = new Set();
    events.forEach(e => {
      if (e.eventType) types.add(e.eventType);
    });
    return Array.from(types).sort();
  }, [events]);

  // Unique Vendors for filter dropdown
  const uniqueSuppliers = useMemo(() => {
    const sups = new Set();
    suppliers.forEach(s => {
      if (s.name) sups.add(s.name);
    });
    events.forEach(e => {
      (e.manualMaterials || []).forEach(m => {
        if (m.supplier?.name) sups.add(m.supplier.name);
      });
    });
    return Array.from(sups).sort();
  }, [suppliers, events]);

  // Date filtering logic
  const filteredEvents = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    return events.filter(e => {
      // Event Type filter
      if (selectedEventType !== 'ALL' && e.eventType !== selectedEventType) {
        return false;
      }

      // Vendor filter: check if event has materials from this vendor
      if (selectedVendorFilter !== 'ALL') {
        const hasVendor = (e.manualMaterials || []).some(m => 
          m.supplier?.name === selectedVendorFilter || String(m.supplier?._id) === selectedVendorFilter
        );
        if (!hasVendor) return false;
      }

      // Date Presets filter
      if (!e.date) return true;
      const eventDate = new Date(e.date);
      if (isNaN(eventDate.getTime())) return true;

      if (dateFilterPreset === 'THIS_MONTH') {
        return eventDate.getFullYear() === currentYear && eventDate.getMonth() === currentMonth;
      } else if (dateFilterPreset === 'LAST_MONTH') {
        const lastMonth = currentMonth === 0 ? 11 : currentMonth - 1;
        const lastMonthYear = currentMonth === 0 ? currentYear - 1 : currentYear;
        return eventDate.getFullYear() === lastMonthYear && eventDate.getMonth() === lastMonth;
      } else if (dateFilterPreset === 'THIS_QUARTER') {
        const currentQuarter = Math.floor(currentMonth / 3);
        const eventQuarter = Math.floor(eventDate.getMonth() / 3);
        return eventDate.getFullYear() === currentYear && eventQuarter === currentQuarter;
      } else if (dateFilterPreset === 'THIS_YEAR') {
        return eventDate.getFullYear() === currentYear;
      } else if (dateFilterPreset === 'CUSTOM') {
        if (customStartDate && new Date(e.date) < new Date(customStartDate)) return false;
        if (customEndDate && new Date(e.date) > new Date(customEndDate)) return false;
        return true;
      }
      return true;
    });
  }, [events, dateFilterPreset, customStartDate, customEndDate, selectedEventType, selectedVendorFilter]);

  // Compute per-event financial breakdown map using database records cleanly
  const eventFinancialMap = useMemo(() => {
    const map = new Map();
    events.forEach(e => {
      if (e && e.id) {
        map.set(e.id, computeEventFinancialBreakdown(e, { labourAttendance, labourWorkers }));
      }
    });
    return map;
  }, [events, labourAttendance, labourWorkers]);

  const ledgerEventOptions = useMemo(() => {
    return events.map(e => ({
      value: e.id,
      label: `${e.id} - ${e.customer?.name || 'Customer'}`,
      sublabel: `${e.eventType || 'Catering'} • ${e.date || 'No Date'}`,
      keywords: `${e.id} ${e.customer?.name || ''} ${e.eventType || ''} ${e.date || ''}`
    }));
  }, [events]);

  // Ledger-specific filtered rows (respecting global filters + Event, Customer & Profitability filters)
  const ledgerRows = useMemo(() => {
    const custQ = (ledgerCustomerSearch || '').trim().toLowerCase();
    return filteredEvents
      .map(e => ({
        event: e,
        financial: eventFinancialMap.get(e.id) || computeEventFinancialBreakdown(e, { labourAttendance, labourWorkers })
      }))
      .filter(({ event: e, financial: fin }) => {
        if (ledgerEventFilter && e.id !== ledgerEventFilter) return false;
        if (custQ) {
          const haystack = `${e.id || ''} ${e.customer?.name || ''} ${e.customer?.phone || ''} ${e.eventType || ''}`.toLowerCase();
          if (!haystack.includes(custQ)) return false;
        }
        if (ledgerProfitabilityFilter === 'HIGH_MARGIN' && fin.profitMargin < 20) return false;
        if (ledgerProfitabilityFilter === 'LOW_MARGIN' && (fin.profitMargin < 0 || fin.profitMargin >= 20)) return false;
        if (ledgerProfitabilityFilter === 'LOSS_MAKING' && fin.netProfit >= 0) return false;
        if (ledgerProfitabilityFilter === 'INCOMPLETE' && !fin.isIncomplete) return false;
        return true;
      });
  }, [filteredEvents, eventFinancialMap, ledgerEventFilter, ledgerCustomerSearch, ledgerProfitabilityFilter, labourAttendance, labourWorkers]);

  // === COMPREHENSIVE FINANCIAL AGGREGATION ===
  const financialTelemetry = useMemo(() => {
    let totalRevenue = 0;
    let totalRawMaterialsCost = 0;
    let totalLaborCost = 0;
    let totalTransportCost = 0;
    let totalVenueRent = 0;
    let totalCommissionCost = 0;
    let totalOtherExpenses = 0;
    let totalGuests = 0;

    const vendorSpendMap = {};
    const materialCostMap = {};
    const monthlyLedger = {};

    filteredEvents.forEach(e => {
      const fin = eventFinancialMap.get(e.id) || computeEventFinancialBreakdown(e, { labourAttendance, labourWorkers });
      totalGuests += fin.guestCount;
      totalRevenue += fin.revenue;

      const rmCost = fin.materialExpenses;
      const lbCost = fin.labourExpenses;
      const trCost = fin.transportCost;
      const vnCost = fin.venueRent;
      const ovCost = 0; // included in materialExpenses/other overhead without double-counting
      const cmCost = fin.commissionPaid;

      totalRawMaterialsCost += rmCost;
      totalLaborCost += lbCost;
      totalTransportCost += trCost;
      totalVenueRent += vnCost;
      totalCommissionCost += cmCost;

      const eventTotalExpense = fin.totalExpenses + trCost + vnCost + cmCost;

      // Track Vendor Spending from manualMaterials
      (e.manualMaterials || []).forEach(m => {
        const vendorName = m.supplier?.name || 'Local / Unassigned';
        const cost = Number(m.totalCost) || 0;
        if (!vendorSpendMap[vendorName]) {
          vendorSpendMap[vendorName] = {
            name: vendorName,
            category: m.supplier?.category || m.category || 'General',
            contact: m.supplier?.contact || m.supplier?.phone || '',
            totalCost: 0,
            items: new Set()
          };
        }
        vendorSpendMap[vendorName].totalCost += cost;
        if (m.name) vendorSpendMap[vendorName].items.add(m.name);
      });

      // Track Material / Ingredient Costs
      (e.manualMaterials || []).forEach(m => {
        const matName = m.name || 'Unspecified Item';
        if (!materialCostMap[matName]) {
          materialCostMap[matName] = {
            name: matName,
            category: m.category || 'Grocery',
            unit: m.unit || 'kg',
            totalQty: 0,
            totalCost: 0
          };
        }
        materialCostMap[matName].totalQty += (Number(m.requiredQty) || 0);
        materialCostMap[matName].totalCost += (Number(m.totalCost) || 0);
      });

      // Monthly Trend Aggregation
      if (e.date) {
        const d = new Date(e.date);
        if (!isNaN(d.getTime())) {
          const key = d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
          if (!monthlyLedger[key]) {
            monthlyLedger[key] = {
              name: key,
              dateObj: d,
              revenue: 0,
              expenses: 0,
              profit: 0
            };
          }
          monthlyLedger[key].revenue += fin.revenue;
          monthlyLedger[key].expenses += fin.totalExpenses;
          monthlyLedger[key].profit += fin.netProfit;
        }
      }
    });

    const totalExpenses = totalRawMaterialsCost + totalLaborCost + totalTransportCost + totalVenueRent + totalCommissionCost + totalOtherExpenses;
    const netProfit = totalRevenue - totalExpenses;
    const profitMargin = totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(1) : '0.0';
    const expenseRatio = totalRevenue > 0 ? ((totalExpenses / totalRevenue) * 100).toFixed(1) : '0.0';

    // Category Breakdown Array for Charts & Tables
    const categoryBreakdown = [
      { name: 'Raw Materials', amount: totalRawMaterialsCost, color: CATEGORY_COLORS['Raw Materials'], icon: ShoppingBag },
      { name: 'Staffing & Labor', amount: totalLaborCost, color: CATEGORY_COLORS['Staffing & Labor'], icon: UserCheck },
      { name: 'Transport & Porters', amount: totalTransportCost, color: CATEGORY_COLORS['Transport & Porters'], icon: Truck },
      { name: 'Venue Rentals', amount: totalVenueRent, color: CATEGORY_COLORS['Venue Rentals'], icon: Building },
      { name: 'Agency Commission', amount: totalCommissionCost, color: CATEGORY_COLORS['Agency Commission'], icon: DollarSign },
      { name: 'Miscellaneous Overheads', amount: totalOtherExpenses, color: CATEGORY_COLORS['Miscellaneous Overheads'], icon: Tag }
    ].map(cat => ({
      ...cat,
      percentage: totalExpenses > 0 ? ((cat.amount / totalExpenses) * 100).toFixed(1) : '0.0'
    })).sort((a, b) => b.amount - a.amount);

    const largestExpenseCat = categoryBreakdown[0] || { name: 'None', amount: 0, percentage: '0' };

    // Vendor Spend List
    const vendorSpendList = Object.values(vendorSpendMap).map(v => ({
      ...v,
      itemCount: v.items.size,
      itemsList: Array.from(v.items).slice(0, 4).join(', ') + (v.items.size > 4 ? ` +${v.items.size - 4} more` : ''),
      percentage: totalRawMaterialsCost > 0 ? ((v.totalCost / totalRawMaterialsCost) * 100).toFixed(1) : '0.0'
    })).sort((a, b) => b.totalCost - a.totalCost);

    // Material Cost List
    const materialCostList = Object.values(materialCostMap).map(m => ({
      ...m,
      percentage: totalRawMaterialsCost > 0 ? ((m.totalCost / totalRawMaterialsCost) * 100).toFixed(1) : '0.0'
    })).sort((a, b) => b.totalCost - a.totalCost);

    const largestSingleMaterial = materialCostList[0] || { name: 'None', totalCost: 0 };

    // Monthly Trend sorted chronologically
    const monthlyTrendData = Object.values(monthlyLedger).sort((a, b) => a.dateObj - b.dateObj);

    return {
      totalRevenue,
      totalExpenses,
      netProfit,
      profitMargin,
      expenseRatio,
      totalGuests,
      totalRawMaterialsCost,
      totalLaborCost,
      totalTransportCost,
      totalVenueRent,
      totalCommissionCost,
      totalOtherExpenses,
      categoryBreakdown,
      largestExpenseCat,
      vendorSpendList,
      materialCostList,
      largestSingleMaterial,
      monthlyTrendData
    };
  }, [filteredEvents, eventFinancialMap, labourAttendance, labourWorkers]);

  // Export to CSV
  const handleExportCSV = () => {
    const headers = [
      'Report Section,Item Name,Category,Quantity / Detail,Total Amount (INR),Percentage of Total'
    ];

    const rows = [];

    // Summary
    rows.push(`Summary,Total Expected Revenue,Financials,-,${financialTelemetry.totalRevenue},100%`);
    rows.push(`Summary,Material Expenses,Financials,-,${financialTelemetry.totalRawMaterialsCost},-`);
    rows.push(`Summary,Labour Expenses,Financials,-,${financialTelemetry.totalLaborCost},-`);
    rows.push(`Summary,Net Operating Profit,Financials,-,${financialTelemetry.netProfit},${financialTelemetry.profitMargin}%`);
    rows.push(`Summary,Total Agency Commission,Expense,-,${financialTelemetry.totalCommissionCost},-`);

    // Category Breakdown
    financialTelemetry.categoryBreakdown.forEach(cat => {
      rows.push(`Category Breakdown,${cat.name},Operational Expense,-,${cat.amount},${cat.percentage}%`);
    });

    // Vendor Spend
    financialTelemetry.vendorSpendList.forEach(v => {
      rows.push(`Vendor Spend,"${v.name}",${v.category},"${v.itemsList}",${v.totalCost},${v.percentage}%`);
    });

    // Materials
    financialTelemetry.materialCostList.forEach(m => {
      rows.push(`Material Consumption,"${m.name}",${m.category},${m.totalQty} ${m.unit},${m.totalCost},${m.percentage}%`);
    });

    // Events Ledger (Separated Material & Labour Expenses)
    ledgerRows.forEach(({ event: e, financial: fin }) => {
      rows.push(
        `Events Ledger,"${e.id} - ${e.customer?.name || 'Customer'}",${e.eventType || 'Event'},${e.date || '-'} (${fin.guestCount} Pax),Rev: ${fin.revenue} | Material: ${fin.materialExpenses} | Labour: ${fin.labourExpenses} | Total Exp: ${fin.totalExpenses} | Comm: ${fin.commissionPaid} | Profit: ${fin.netProfit},${fin.profitMargin}%`
      );
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join('\n'), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Mayyias_Expense_Analysis_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="gradient-text" style={{ fontSize: '2.2rem', marginBottom: '0.25rem' }}>Reports & Expense Analytics</h1>
          <p style={{ color: 'var(--text-secondary)' }}>
            Comprehensive expense audit, category breakdown, vendor spend analysis, and operational margins.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleExportCSV}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}
          >
            <Download size={16} /> Export CSV
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handlePrint}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}
          >
            <Printer size={16} /> Print Report
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
        <button
          onClick={() => setActiveTab('expenses')}
          className={`btn ${activeTab === 'expenses' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1.25rem' }}
        >
          <PieChartIcon size={18} /><span>Complete Expense Analysis</span>
        </button>
        <button
          onClick={() => setActiveTab('overview')}
          className={`btn ${activeTab === 'overview' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1.25rem' }}
        >
          <BarChart3 size={18} /><span>Executive Revenue Overview</span>
        </button>
      </div>

      {/* Dynamic Filter Controls Bar */}
      <div className="glass-card" style={{ padding: '1rem', marginBottom: '1.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Filter size={16} style={{ color: 'var(--color-primary)' }} />
            <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Date Range:</span>
            <select
              value={dateFilterPreset}
              onChange={(e) => setDateFilterPreset(e.target.value)}
              className="form-select"
              style={{ width: 'auto', padding: '0.4rem 0.6rem', fontSize: '0.82rem' }}
            >
              <option value="ALL">All Time ({events.length} Events)</option>
              <option value="THIS_MONTH">This Month</option>
              <option value="LAST_MONTH">Last Month</option>
              <option value="THIS_QUARTER">This Quarter</option>
              <option value="THIS_YEAR">This Year</option>
              <option value="CUSTOM">Custom Range...</option>
            </select>
          </div>

          {dateFilterPreset === 'CUSTOM' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="form-input"
                style={{ width: 'auto', padding: '0.35rem 0.5rem', fontSize: '0.8rem' }}
              />
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>to</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="form-input"
                style={{ width: 'auto', padding: '0.35rem 0.5rem', fontSize: '0.8rem' }}
              />
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Occasion:</span>
            <select
              value={selectedEventType}
              onChange={(e) => setSelectedEventType(e.target.value)}
              className="form-select"
              style={{ width: 'auto', padding: '0.4rem 0.6rem', fontSize: '0.82rem' }}
            >
              <option value="ALL">All Occasions</option>
              {uniqueEventTypes.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Vendor:</span>
            <select
              value={selectedVendorFilter}
              onChange={(e) => setSelectedVendorFilter(e.target.value)}
              className="form-select"
              style={{ width: 'auto', padding: '0.4rem 0.6rem', fontSize: '0.82rem' }}
            >
              <option value="ALL">All Vendors</option>
              {uniqueSuppliers.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
          Showing <strong>{filteredEvents.length}</strong> of {events.length} events
        </div>
      </div>

      {/* ===== TAB 1: COMPLETE EXPENSE ANALYSIS ===== */}
      {activeTab === 'expenses' && (
        <>
          {/* Key Financial KPIs Strip */}
          <div className="grid-kpis" style={{ marginBottom: '1.75rem' }}>
            <div className="kpi-card">
              <div className="kpi-details">
                <h3>Total Operational Expenses</h3>
                <div className="kpi-value" style={{ color: 'var(--color-danger)' }}>
                  {formatCurrency(financialTelemetry.totalExpenses)}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                  {financialTelemetry.expenseRatio}% of total revenue
                </div>
              </div>
              <div className="kpi-icon icon-amber">
                <ArrowDownRight size={22} />
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-details">
                <h3>Total Billed Revenue</h3>
                <div className="kpi-value" style={{ color: 'var(--color-success)' }}>
                  {formatCurrency(financialTelemetry.totalRevenue)}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                  Across {filteredEvents.length} events ({financialTelemetry.totalGuests.toLocaleString('en-IN')} Pax)
                </div>
              </div>
              <div className="kpi-icon icon-green">
                <IndianRupee size={22} />
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-details">
                <h3>Net Operating Profit</h3>
                {isAdminOrFinance ? (
                  <div>
                    <div className="kpi-value" style={{ color: financialTelemetry.netProfit >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                      {formatCurrency(financialTelemetry.netProfit)}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                      Operating Margin: <strong>{financialTelemetry.profitMargin}%</strong>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="kpi-value" style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Lock size={15} /> Restricted
                    </div>
                  </div>
                )}
              </div>
              <div className="kpi-icon icon-purple">
                {isAdminOrFinance ? <Percent size={22} /> : <Lock size={22} />}
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-details">
                <h3>Total Agency Commissions</h3>
                <div className="kpi-value" style={{ color: 'var(--color-primary)' }}>
                  {formatCurrency(financialTelemetry.totalCommissionCost)}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                  Top Cost: <strong>{financialTelemetry.largestExpenseCat.name}</strong> ({financialTelemetry.largestExpenseCat.percentage}%)
                </div>
              </div>
              <div className="kpi-icon icon-blue">
                <DollarSign size={22} />
              </div>
            </div>
          </div>

          {/* Visualizations Row: Category Donut & Monthly Trend */}
          <div className="responsive-grid two-cols" style={{ gap: '1.5rem', marginBottom: '2rem' }}>
            
            {/* Chart 1: Category Expense Breakdown */}
            <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', height: '390px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.05rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <PieChartIcon size={18} className="accent-text" />
                  <span>Expense Breakdown by Category</span>
                </h3>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                  {formatCurrency(financialTelemetry.totalExpenses)} Total
                </span>
              </div>

              {financialTelemetry.totalExpenses > 0 ? (
                <div style={{ flex: 1, minHeight: 0 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={financialTelemetry.categoryBreakdown.filter(c => c.amount > 0)}
                        cx="50%"
                        cy="48%"
                        innerRadius={60}
                        outerRadius={95}
                        paddingAngle={3}
                        dataKey="amount"
                      >
                        {financialTelemetry.categoryBreakdown.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color || PIE_PALETTE[index % PIE_PALETTE.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value, name) => [formatCurrency(value), name]}
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: 'var(--shadow-md)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                      />
                      <Legend 
                        layout="horizontal" 
                        verticalAlign="bottom" 
                        align="center"
                        iconType="circle"
                        wrapperStyle={{ fontSize: '0.75rem', paddingTop: '0.5rem' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
                  No expense records found for the selected filter criteria.
                </div>
              )}
            </div>

            {/* Chart 2: Revenue vs Expenses Monthly Trend */}
            <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', height: '390px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.05rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <BarChart3 size={18} style={{ color: 'var(--color-primary)' }} />
                  <span>Monthly Revenue vs. Operational Expenses</span>
                </h3>
                <div style={{ display: 'flex', gap: '0.75rem', fontSize: '0.75rem' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--color-success)' }} />
                    <span>Revenue</span>
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--color-danger)' }} />
                    <span>Expenses</span>
                  </span>
                </div>
              </div>

              {financialTelemetry.monthlyTrendData.length > 0 ? (
                <div style={{ flex: 1, minHeight: 0 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={financialTelemetry.monthlyTrendData} margin={{ top: 10, right: 20, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.05)" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
                        tickFormatter={(value) => `${value >= 1000 ? (value / 1000).toFixed(0) + 'k' : value}`}
                      />
                      <Tooltip
                        formatter={(value, name) => [formatCurrency(value), name === 'revenue' ? 'Revenue' : 'Expenses']}
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: 'var(--shadow-md)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                      />
                      <Bar dataKey="revenue" fill="#10B981" radius={[4, 4, 0, 0]} maxBarSize={36} />
                      <Bar dataKey="expenses" fill="#EF4444" radius={[4, 4, 0, 0]} maxBarSize={36} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
                  No chronological monthly data available.
                </div>
              )}
            </div>

          </div>

          {/* Section 1: Detailed Category Expense Breakdown */}
          <div className="glass-card" style={{ marginBottom: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', margin: 0 }}>Category Expense Breakdown</h3>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0' }}>
                  Audited operational expenses grouped by department and procurement category.
                </p>
              </div>
              <span className="badge badge-info" style={{ fontWeight: 700 }}>
                {categoryBreakdownCount(financialTelemetry.categoryBreakdown)} Active Categories
              </span>
            </div>

            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Expense Category</th>
                    <th>Share of Budget</th>
                    <th>Total Incurred Cost</th>
                    <th>% of Total Expenses</th>
                    <th>Key Allocation Drivers</th>
                  </tr>
                </thead>
                <tbody>
                  {financialTelemetry.categoryBreakdown.map(cat => {
                    const IconComponent = cat.icon;
                    return (
                      <tr key={cat.name}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                            <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: `${cat.color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: cat.color }}>
                              <IconComponent size={16} />
                            </div>
                            <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{cat.name}</span>
                          </div>
                        </td>
                        <td style={{ minWidth: '140px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <div style={{ flex: 1, height: '6px', background: 'rgba(0,0,0,0.06)', borderRadius: '3px', overflow: 'hidden' }}>
                              <div style={{ width: `${cat.percentage}%`, height: '100%', background: cat.color, borderRadius: '3px' }} />
                            </div>
                            <span style={{ fontSize: '0.78rem', fontWeight: 600, width: '38px', textAlign: 'right' }}>{cat.percentage}%</span>
                          </div>
                        </td>
                        <td style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                          {formatCurrency(cat.amount)}
                        </td>
                        <td>
                          <span className="badge" style={{ background: `${cat.color}15`, color: cat.color, fontWeight: 700 }}>
                            {cat.percentage}% of Spend
                          </span>
                        </td>
                        <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                          {cat.name === 'Raw Materials' && `Groceries, Dairy, Veg, Fuel (${financialTelemetry.materialCostList.length} items)`}
                          {cat.name === 'Staffing & Labor' && `Chefs, Waiters, Helpers & Agency Teams`}
                          {cat.name === 'Transport & Porters' && `Delivery Trucks, Fuel Odometer Trips & Event Site Porters`}
                          {cat.name === 'Venue Rentals' && `Hall & Convention Center booking fees`}
                          {cat.name === 'Agency Commission' && `Booking agent, venue promoter & planner commissions`}
                          {cat.name === 'Miscellaneous Overheads' && `Generator fuel, consumables, sanitization, site permits`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 2: Vendor & Supplier Spending Breakdown */}
          <div className="glass-card" style={{ marginBottom: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Store size={18} className="accent-text" />
                  <span>Vendor & Supplier Spend Analysis</span>
                </h3>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0' }}>
                  Which third-party vendors and suppliers are receiving the largest procurement disbursements?
                </p>
              </div>
              <span className="badge badge-info" style={{ fontWeight: 700 }}>
                {financialTelemetry.vendorSpendList.length} Vendors Recorded
              </span>
            </div>

            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Vendor Name</th>
                    <th>Category</th>
                    <th>Items Supplied</th>
                    <th>Total Spend</th>
                    <th>% of Materials Budget</th>
                  </tr>
                </thead>
                <tbody>
                  {financialTelemetry.vendorSpendList.map(v => (
                    <tr key={v.name}>
                      <td>
                        <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{v.name}</div>
                        {v.contact && <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{v.contact}</div>}
                      </td>
                      <td>
                        <span className="badge badge-info">{v.category}</span>
                      </td>
                      <td>
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-primary)' }}>{v.itemsList}</div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{v.itemCount} unique items</div>
                      </td>
                      <td style={{ fontWeight: 800, fontSize: '0.95rem' }}>
                        {formatCurrency(v.totalCost)}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <div style={{ width: '80px', height: '6px', background: 'rgba(0,0,0,0.06)', borderRadius: '3px', overflow: 'hidden' }}>
                            <div style={{ width: `${v.percentage}%`, height: '100%', background: 'var(--color-primary)', borderRadius: '3px' }} />
                          </div>
                          <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{v.percentage}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {financialTelemetry.vendorSpendList.length === 0 && (
                    <tr>
                      <td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                        No supplier allocations recorded for the selected events.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 3: High-Cost Materials Consumption Analysis */}
          <div className="glass-card" style={{ marginBottom: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <ShoppingBag size={18} className="accent-text" />
                  <span>High-Cost Ingredients & Material Consumption</span>
                </h3>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0' }}>
                  Individual materials and provisions sorted by total financial consumption.
                </p>
              </div>
              <span className="badge badge-info" style={{ fontWeight: 700 }}>
                {financialTelemetry.materialCostList.length} Items Consumed
              </span>
            </div>

            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Ingredient / Material Name</th>
                    <th>Category</th>
                    <th>Total Qty Consumed</th>
                    <th>Total Expenditure</th>
                    <th>% of Food Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {financialTelemetry.materialCostList.slice(0, 15).map(m => (
                    <tr key={m.name}>
                      <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{m.name}</td>
                      <td>
                        <span className="badge badge-info">{m.category}</span>
                      </td>
                      <td style={{ fontWeight: 600, color: 'var(--color-primary)' }}>
                        {m.totalQty.toLocaleString('en-IN')} {m.unit}
                      </td>
                      <td style={{ fontWeight: 800, fontSize: '0.95rem' }}>
                        {formatCurrency(m.totalCost)}
                      </td>
                      <td>
                        <span className="badge badge-warning" style={{ fontSize: '0.75rem', fontWeight: 700 }}>
                          {m.percentage}%
                        </span>
                      </td>
                    </tr>
                  ))}
                  {financialTelemetry.materialCostList.length === 0 && (
                    <tr>
                      <td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                        No material consumption logged yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 4: Event-Wise Profitability & Commission Ledger */}
          <div className="glass-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <FileText size={18} className="accent-text" />
                  <span>Event-Wise Cost & Profitability Ledger</span>
                </h3>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0' }}>
                  Click Material Expenses or Labour Expenses on any event to inspect line-item database breakdowns.
                </p>
              </div>
              <span className="badge badge-success" style={{ fontWeight: 700 }}>
                {ledgerRows.length} Events Audited
              </span>
            </div>

            {/* Ledger Filters: Event, Customer Search & Profitability Tier */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
              gap: '0.65rem',
              marginBottom: '1rem',
              padding: '0.75rem',
              borderRadius: '8px',
              background: 'rgba(0,0,0,0.02)',
              border: '1px solid var(--border-color)',
              alignItems: 'center'
            }}>
              <div>
                <SearchableSelect
                  options={ledgerEventOptions}
                  value={ledgerEventFilter}
                  onChange={val => setLedgerEventFilter(val || '')}
                  placeholder="Filter by Event ID..."
                  searchPlaceholder="Search Event ID or Client..."
                />
              </div>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                <input
                  type="text"
                  className="form-input"
                  placeholder="Search Customer or Occasion..."
                  value={ledgerCustomerSearch}
                  onChange={e => setLedgerCustomerSearch(e.target.value)}
                  style={{ paddingLeft: '2rem', paddingRight: ledgerCustomerSearch ? '1.8rem' : '0.6rem', fontSize: '0.82rem', minHeight: '36px' }}
                />
                {ledgerCustomerSearch && (
                  <button
                    type="button"
                    onClick={() => setLedgerCustomerSearch('')}
                    style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex' }}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                <select
                  className="form-input"
                  value={ledgerProfitabilityFilter}
                  onChange={e => setLedgerProfitabilityFilter(e.target.value)}
                  style={{ fontSize: '0.82rem', minHeight: '36px', flex: 1 }}
                >
                  <option value="ALL">All Profitability Tiers</option>
                  <option value="HIGH_MARGIN">High Margin (&gt;= 20%)</option>
                  <option value="LOW_MARGIN">Modest Margin (0% – 20%)</option>
                  <option value="LOSS_MAKING">Loss Making (&lt; 0%)</option>
                  <option value="INCOMPLETE">Incomplete Expense Data</option>
                </select>
                {(ledgerEventFilter || ledgerCustomerSearch || ledgerProfitabilityFilter !== 'ALL') && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    onClick={() => {
                      setLedgerEventFilter('');
                      setLedgerCustomerSearch('');
                      setLedgerProfitabilityFilter('ALL');
                    }}
                    style={{ fontSize: '0.75rem', padding: '0.35rem 0.6rem', whiteSpace: 'nowrap' }}
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Event ID & Customer</th>
                    <th>Date & Occasion</th>
                    <th>Guests (Pax)</th>
                    <th>Revenue</th>
                    <th>Material Expenses</th>
                    <th>Labour Expenses</th>
                    <th>Total Expenses</th>
                    <th>Commission Paid</th>
                    <th>Net Profit</th>
                    <th>Profit Margin</th>
                  </tr>
                </thead>
                <tbody>
                  {ledgerRows.map(({ event: e, financial: fin }) => {
                    const evMarginStr = fin.revenue > 0 ? fin.profitMargin.toFixed(1) : '0.0';
                    return (
                      <tr key={e.id}>
                        <td>
                          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{e.customer?.name || 'Customer'}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>ID: {e.id}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{e.date || '—'}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{e.eventType || 'Catering'}</div>
                        </td>
                        <td style={{ fontWeight: 600 }}>{fin.guestCount} Pax</td>
                        <td style={{ fontWeight: 700, color: 'var(--color-success)' }}>{formatCurrency(fin.revenue)}</td>
                        <td>
                          <button
                            type="button"
                            onClick={() => setExpenseDrilldown({ type: 'material', event: e, financial: fin })}
                            style={{
                              background: fin.hasMaterialData ? 'rgba(210, 172, 103, 0.14)' : 'rgba(245, 158, 11, 0.12)',
                              border: `1px solid ${fin.hasMaterialData ? 'rgba(180, 140, 70, 0.45)' : 'rgba(245, 158, 11, 0.4)'}`,
                              borderRadius: '6px',
                              padding: '0.28rem 0.55rem',
                              cursor: 'pointer',
                              textAlign: 'left',
                              display: 'inline-flex',
                              flexDirection: 'column',
                              gap: '0.1rem'
                            }}
                            title="Click to view Material Expense Breakdown"
                          >
                            <span style={{ fontWeight: 700, fontSize: '0.84rem', color: fin.hasMaterialData ? '#92400e' : '#b45309', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                              {fin.hasMaterialData ? formatCurrency(fin.materialExpenses) : 'Not Recorded'}
                              <Eye size={12} />
                            </span>
                            <span style={{ fontSize: '0.67rem', color: 'var(--text-secondary)' }}>
                              {fin.materialBreakdown.length > 0 ? `${fin.materialBreakdown.length} item(s)` : 'Missing data'}
                            </span>
                          </button>
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => setExpenseDrilldown({ type: 'labour', event: e, financial: fin })}
                            style={{
                              background: fin.hasLabourData ? 'rgba(59, 130, 246, 0.1)' : 'rgba(245, 158, 11, 0.12)',
                              border: `1px solid ${fin.hasLabourData ? 'rgba(59, 130, 246, 0.35)' : 'rgba(245, 158, 11, 0.4)'}`,
                              borderRadius: '6px',
                              padding: '0.28rem 0.55rem',
                              cursor: 'pointer',
                              textAlign: 'left',
                              display: 'inline-flex',
                              flexDirection: 'column',
                              gap: '0.1rem'
                            }}
                            title="Click to view Labour Expense Breakdown"
                          >
                            <span style={{ fontWeight: 700, fontSize: '0.84rem', color: fin.hasLabourData ? '#1d4ed8' : '#b45309', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                              {fin.hasLabourData ? formatCurrency(fin.labourExpenses) : 'Not Recorded'}
                              <Eye size={12} />
                            </span>
                            <span style={{ fontSize: '0.67rem', color: 'var(--text-secondary)' }}>
                              {fin.labourBreakdown.length > 0 ? `${fin.labourBreakdown.length} shift(s)` : 'Missing data'}
                            </span>
                          </button>
                        </td>
                        <td style={{ fontWeight: 700, color: 'var(--color-danger)' }}>
                          <div>{formatCurrency(fin.totalExpenses)}</div>
                          {fin.isIncomplete && (
                            <span style={{ fontSize: '0.66rem', color: '#b45309', fontWeight: 600 }}>Partial Data</span>
                          )}
                        </td>
                        <td>
                          {fin.commissionPaid > 0 ? (
                            <span style={{ fontWeight: 600, color: 'var(--color-primary)' }}>
                              {formatCurrency(fin.commissionPaid)} ({fin.commissionRate}%)
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>—</span>
                          )}
                        </td>
                        <td style={{ fontWeight: 800, color: fin.netProfit >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                          {formatCurrency(fin.netProfit)}
                        </td>
                        <td>
                          <span
                            className={`badge ${fin.revenue === 0 ? 'badge-info' : fin.profitMargin >= 20 ? 'badge-success' : fin.profitMargin >= 10 ? 'badge-warning' : 'badge-danger'}`}
                            style={{ fontWeight: 700 }}
                          >
                            {fin.revenue > 0 ? `${evMarginStr}%` : 'N/A'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {ledgerRows.length === 0 && (
                    <tr>
                      <td colSpan="10" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                        No events match current filter criteria.
                      </td>
                    </tr>
                  )}
                  {ledgerRows.length > 0 && (() => {
                    const totPax = ledgerRows.reduce((s, r) => s + r.financial.guestCount, 0);
                    const totRev = ledgerRows.reduce((s, r) => s + r.financial.revenue, 0);
                    const totMat = ledgerRows.reduce((s, r) => s + r.financial.materialExpenses, 0);
                    const totLab = ledgerRows.reduce((s, r) => s + r.financial.labourExpenses, 0);
                    const totExp = ledgerRows.reduce((s, r) => s + r.financial.totalExpenses, 0);
                    const totComm = ledgerRows.reduce((s, r) => s + r.financial.commissionPaid, 0);
                    const totProf = ledgerRows.reduce((s, r) => s + r.financial.netProfit, 0);
                    const totMargin = totRev > 0 ? ((totProf / totRev) * 100).toFixed(1) : '0.0';
                    return (
                      <tr style={{ background: 'rgba(156, 21, 25, 0.05)', fontWeight: 800 }}>
                        <td colSpan="2">LEDGER TOTAL ({ledgerRows.length} Events)</td>
                        <td>{totPax.toLocaleString('en-IN')} Pax</td>
                        <td style={{ color: 'var(--color-success)' }}>{formatCurrency(totRev)}</td>
                        <td style={{ color: '#92400e' }}>{formatCurrency(totMat)}</td>
                        <td style={{ color: '#1d4ed8' }}>{formatCurrency(totLab)}</td>
                        <td style={{ color: 'var(--color-danger)' }}>{formatCurrency(totExp)}</td>
                        <td style={{ color: 'var(--color-primary)' }}>{formatCurrency(totComm)}</td>
                        <td style={{ color: totProf >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>{formatCurrency(totProf)}</td>
                        <td><span className="badge badge-info">{totMargin}%</span></td>
                      </tr>
                    );
                  })()}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ===== TAB 2: EXECUTIVE REVENUE OVERVIEW ===== */}
      {activeTab === 'overview' && (
        <div>
          <div className="grid-kpis" style={{ marginBottom: '2rem' }}>
            <div className="kpi-card">
              <div className="kpi-details">
                <h3>Total Expected Revenue</h3>
                <div className="kpi-value">{formatCurrency(financialTelemetry.totalRevenue)}</div>
              </div>
              <div className="kpi-icon icon-green"><IndianRupee size={24} /></div>
            </div>

            <div className="kpi-card">
              <div className="kpi-details">
                <h3>Total Events Booked</h3>
                <div className="kpi-value">{filteredEvents.length}</div>
              </div>
              <div className="kpi-icon icon-blue"><CalendarDays size={24} /></div>
            </div>

            <div className="kpi-card">
              <div className="kpi-details">
                <h3>Total Guests Served (Pax)</h3>
                <div className="kpi-value">{financialTelemetry.totalGuests.toLocaleString('en-IN')}</div>
              </div>
              <div className="kpi-icon icon-purple"><Users size={24} /></div>
            </div>

            <div className="kpi-card">
              <div className="kpi-details">
                <h3>Net Profit Margin</h3>
                {isAdminOrFinance ? (
                  <div>
                    <div className="kpi-value" style={{ color: 'var(--color-success)' }}>
                      {formatCurrency(financialTelemetry.netProfit)}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                      Margin: <strong>{financialTelemetry.profitMargin}%</strong>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="kpi-value" style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Lock size={15} /> Restricted to Admin
                    </div>
                  </div>
                )}
              </div>
              <div className="kpi-icon icon-amber">
                {isAdminOrFinance ? <Award size={24} /> : <Lock size={24} />}
              </div>
            </div>
          </div>

          <div className="glass-card" style={{ height: '420px', display: 'flex', flexDirection: 'column' }}>
            <h3 style={{ marginBottom: '1.5rem', fontSize: '1.1rem' }}>Revenue Over Time</h3>
            <div style={{ flexGrow: 1, minHeight: 0 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={financialTelemetry.monthlyTrendData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.05)" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: 'var(--text-secondary)' }}
                    tickFormatter={(value) => `${value >= 1000 ? (value / 1000).toFixed(0) + 'k' : value}`}
                  />
                  <Tooltip
                    formatter={(value) => [formatCurrency(value), 'Revenue']}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: 'var(--shadow-md)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                  />
                  <Line type="monotone" dataKey="revenue" stroke="var(--color-primary)" strokeWidth={3} dot={{ r: 4, fill: 'var(--color-primary)', strokeWidth: 0 }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EXPENSE DRILL-DOWN (MATERIAL & LABOUR BREAKDOWNS) */}
      {expenseDrilldown && (() => {
        const { type, event: ev, financial: fin } = expenseDrilldown;
        const isMaterial = type === 'material';
        const items = isMaterial ? fin.materialBreakdown : fin.labourBreakdown;
        const hasData = isMaterial ? fin.hasMaterialData : fin.hasLabourData;

        return (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.65)', zIndex: 1300, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
            <div className="glass-card" style={{ maxWidth: '960px', width: '100%', maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: 'var(--bg-card)' }}>
              {/* Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.85rem', marginBottom: '0.9rem' }}>
                <div>
                  <h2 style={{ fontSize: '1.2rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', color: isMaterial ? '#92400e' : '#1d4ed8' }}>
                    {isMaterial ? <ShoppingBag size={20} /> : <UserCheck size={20} />}
                    <span>
                      {isMaterial ? 'Material Expense Breakdown' : 'Labour Expense Breakdown'} — {ev.id}
                    </span>
                  </h2>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0.25rem 0 0' }}>
                    Customer: <strong>{ev.customer?.name || 'Client'}</strong> | Event Date: <strong>{ev.date || '—'}</strong> | Total: <strong>{hasData ? formatCurrency(isMaterial ? fin.materialExpenses : fin.labourExpenses) : 'Not Recorded'}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setExpenseDrilldown(null)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: '0.2rem' }}
                  title="Close"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Missing / Incomplete Warning */}
              {!hasData && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', padding: '0.75rem 1rem', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: '0.82rem', marginBottom: '0.85rem', fontWeight: 600 }}>
                  <AlertTriangle size={16} />
                  <span>
                    {isMaterial
                      ? 'No material allocations or ingredient purchase records exist yet for this event. Displayed total does not reflect confirmed zero spend.'
                      : 'No worker allocations or attendance wage logs exist yet for this event. Displayed total does not reflect confirmed zero spend.'}
                  </span>
                </div>
              )}

              {/* Toggle Between Material & Labour right inside modal */}
              <div className="tabs-header" style={{ marginBottom: '0.75rem', flexShrink: 0 }}>
                <button
                  type="button"
                  className={`tab-btn ${isMaterial ? 'active' : ''}`}
                  onClick={() => setExpenseDrilldown({ type: 'material', event: ev, financial: fin })}
                >
                  Material Breakdown ({fin.materialBreakdown.length}) — {formatCurrency(fin.materialExpenses)}
                </button>
                <button
                  type="button"
                  className={`tab-btn ${!isMaterial ? 'active' : ''}`}
                  onClick={() => setExpenseDrilldown({ type: 'labour', event: ev, financial: fin })}
                >
                  Labour Breakdown ({fin.labourBreakdown.length}) — {formatCurrency(fin.labourExpenses)}
                </button>
              </div>

              {/* Table */}
              <div style={{ flex: 1, overflowY: 'auto' }}>
                {isMaterial ? (
                  <table className="custom-table" style={{ fontSize: '0.82rem' }}>
                    <thead>
                      <tr>
                        <th>Material Name</th>
                        <th>Category</th>
                        <th>Supplier Name</th>
                        <th>Quantity</th>
                        <th>Unit Cost</th>
                        <th>Total Cost</th>
                        <th>Purchase Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item, idx) => (
                        <tr key={item.id || idx}>
                          <td style={{ fontWeight: 700 }}>{item.materialName}</td>
                          <td><span className="badge badge-info" style={{ fontSize: '0.68rem' }}>{item.category}</span></td>
                          <td>{item.supplierName}</td>
                          <td style={{ fontWeight: 600, color: 'var(--color-primary)' }}>{item.quantity} {item.unit}</td>
                          <td>{formatCurrency(item.unitCost)}</td>
                          <td style={{ fontWeight: 700 }}>{formatCurrency(item.totalCost)}</td>
                          <td>{item.purchaseDate || '—'}</td>
                        </tr>
                      ))}
                      {items.length === 0 && (
                        <tr>
                          <td colSpan="7" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                            No material expense items recorded for this event.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                ) : (
                  <table className="custom-table" style={{ fontSize: '0.82rem' }}>
                    <thead>
                      <tr>
                        <th>Worker Name</th>
                        <th>Category</th>
                        <th>Assigned Shift</th>
                        <th>Attendance</th>
                        <th>Wage Rate</th>
                        <th>Total Wages</th>
                        <th>Advance Payments</th>
                        <th>Final Payable</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item, idx) => (
                        <tr key={item.id || idx}>
                          <td style={{ fontWeight: 700 }}>{item.workerName}</td>
                          <td><span className="badge badge-purple" style={{ fontSize: '0.68rem' }}>{item.category}</span></td>
                          <td style={{ fontSize: '0.76rem' }}>{item.assignedShift}</td>
                          <td>
                            <span className={`badge ${
                              item.attendance === 'Present' ? 'badge-success' :
                              item.attendance === 'Overtime' ? 'badge-purple' :
                              item.attendance === 'Half-Day' ? 'badge-warning' : 'badge-info'
                            }`} style={{ fontSize: '0.68rem' }}>
                              {item.attendance}
                            </span>
                          </td>
                          <td>{formatCurrency(item.wageRate)}</td>
                          <td style={{ fontWeight: 700 }}>{formatCurrency(item.totalWages)}</td>
                          <td style={{ color: item.advancePaid > 0 ? '#b45309' : 'var(--text-muted)' }}>
                            {item.advancePaid > 0 ? formatCurrency(item.advancePaid) : '—'}
                          </td>
                          <td style={{ fontWeight: 700, color: '#1d4ed8' }}>{formatCurrency(item.finalPayable)}</td>
                        </tr>
                      ))}
                      {items.length === 0 && (
                        <tr>
                          <td colSpan="8" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                            No labour shift allocations or attendance wages recorded for this event.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.85rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem', flexShrink: 0 }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Event Profit Summary: Revenue <strong>{formatCurrency(fin.revenue)}</strong> − Material <strong>{formatCurrency(fin.materialExpenses)}</strong> − Labour <strong>{formatCurrency(fin.labourExpenses)}</strong> − Comm <strong>{formatCurrency(fin.commissionPaid)}</strong> = <strong style={{ color: fin.netProfit >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>{formatCurrency(fin.netProfit)}</strong>
                </div>
                <button type="button" className="btn btn-secondary" onClick={() => setExpenseDrilldown(null)}>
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

// Helper for count
function categoryBreakdownCount(breakdown) {
  return breakdown.filter(c => c.amount > 0).length;
}

export default Reports;
