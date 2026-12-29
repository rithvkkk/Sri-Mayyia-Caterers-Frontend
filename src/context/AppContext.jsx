import React, { createContext, useState, useEffect, useMemo } from 'react';
import {
  initialVenues,
  initialRawMaterials,
  initialDishes,
  initialSuppliers,
  initialLaborRates,
  initialAgencies,
  initialEvents,
  initialVessels,
  initialProvisions,
  initialVegetables,
  initialLabourWorkers,
  initialLabourAttendance,
  initialMenuCategories,
  initialVendorCategories,
  initialLabourCategories,
  isDemoRecordId
} from '../utils/mockData';
import { DEFAULT_RBAC_MATRIX, checkPermission, MODULES, ACCESS_LEVELS } from '../utils/rbacMatrix';

export const AppContext = createContext();

// Operational collection storage keys where demo records must NOT be loaded as production data
const OPERATIONAL_COLLECTION_KEYS = new Set([
  'cater_events',
  'cater_venues',
  'cater_suppliers',
  'cater_vessels',
  'cater_provisions',
  'cater_vegetables',
  'cater_labour_workers',
  'cater_labour_attendance',
  'cater_agencies'
]);

const getSafeLocal = (key, fallback) => {
  try {
    const local = localStorage.getItem(key);
    if (!local) return fallback;
    const parsed = JSON.parse(local);
    if (Array.isArray(parsed)) {
      // In production runtime, operational collections must never serve legacy demo records
      if (OPERATIONAL_COLLECTION_KEYS.has(key)) {
        const clean = parsed.filter(item => !isDemoRecordId(item?.id || item?._id));
        return clean;
      }
      if (parsed.length === 0) return fallback;
      // Auto-migrate if old legacy mock dishes or events are cached in browser
      if (key === 'cater_dishes') {
        if (parsed.some(d => d.id === 'd1' || d.id === 'd2')) {
          localStorage.setItem(key, JSON.stringify(fallback));
          return fallback;
        }
        let needsUpdate = false;
        const normalized = parsed.map((d, idx) => {
          if (!d.dishNumber) {
            needsUpdate = true;
            const foundInFallback = Array.isArray(fallback) ? fallback.find(fb => (fb.id === d.id || fb._id === d._id || fb.name === d.name)) : null;
            return {
              ...d,
              dishNumber: foundInFallback?.dishNumber || `DISH-${String(idx + 1).padStart(4, '0')}`
            };
          }
          return d;
        });
        if (needsUpdate) {
          try { localStorage.setItem(key, JSON.stringify(normalized)); } catch (e) {}
        }
        return normalized;
      }
      return parsed;
    }
    return parsed || fallback;
  } catch (e) {
    return fallback;
  }
};

export const AppProvider = ({ children }) => {
  const [activeApiUrl, setActiveApiUrl] = useState(() => {
    return import.meta.env.VITE_API_URL || '/api';
  });

  const apiCall = async (endpoint, options = {}) => {
    const envUrl = import.meta.env.VITE_API_URL;
    const primaryUrl = activeApiUrl || envUrl || '/api';
    
    const tryUrl = async (baseUrl, timeoutMs = 6000) => {
      if (!baseUrl) return null;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const cleanBase = baseUrl.replace(/\/$/, '');
        const cleanEndpoint = endpoint.replace(/^\//, '');
        
        let path = cleanEndpoint;
        // Auto-prepend 'api/' if baseUrl doesn't end with '/api' and endpoint isn't 'status'
        if (!cleanBase.endsWith('/api') && !cleanEndpoint.startsWith('api/') && cleanEndpoint !== 'status') {
          path = `api/${cleanEndpoint}`;
        }
        
        const fullUrl = `${cleanBase}/${path}`;
        const token = localStorage.getItem('cater_auth_token');
        const authHeader = token ? { 'Authorization': `Bearer ${token}` } : {};
        const res = await fetch(fullUrl, {
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', ...authHeader, ...(options.headers || {}) },
          signal: controller.signal,
          ...options
        });
        clearTimeout(timeoutId);
        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          console.warn(`API ${options.method || 'GET'} ${fullUrl} error ${res.status}:`, errData);
          if (options.returnErrorResponse) {
            if (errData && typeof errData === 'object') {
              return { ...errData, __httpError: true, status: res.status };
            }
            if (res.status === 503) {
              return {
                __httpError: true,
                status: 503,
                error: 'Backend service on Vercel is currently PAUSED or unavailable (503 DEPLOYMENT_PAUSED). Please unpause/resume your backend project in Vercel.',
                configured: false
              };
            }
            return {
              __httpError: true,
              status: res.status,
              error: `Backend error (HTTP ${res.status}). Please check server logs.`
            };
          }
          return null;
        }
        const contentType = res.headers.get('content-type');
        if (contentType && contentType.includes('text/html')) return null;
        const data = await res.json().catch(() => null);
        if (data !== null) {
          if (baseUrl !== activeApiUrl) setActiveApiUrl(baseUrl);
          return data;
        }
      } catch (e) {
        clearTimeout(timeoutId);
      }
      return null;
    };

    // Fast path 1: Try primary URL
    const primaryRes = await tryUrl(primaryUrl, 6000);
    if (primaryRes !== null) return primaryRes;

    // Fallback path 2: Dynamic relative and local fallback
    const fallbacks = Array.from(new Set([
      envUrl,
      '/api',
      'http://localhost:5000'
    ])).filter(Boolean).filter(u => u !== primaryUrl);

    for (const url of fallbacks) {
      const res = await tryUrl(url, 3000);
      if (res !== null) return res;
    }

    return null;
  };

  // Session / Role / User state
  const [currentRole, setCurrentRole] = useState(() => {
    return localStorage.getItem('cater_current_role') || null;
  });

  const [currentUser, setCurrentUser] = useState(() => {
    return localStorage.getItem('cater_current_user') || '';
  });

  const [users, setUsers] = useState(() => getSafeLocal('cater_users', []));

  const login = async (username, password) => {
    if (syncStatus !== 'connected') {
      return { success: false, message: 'Cloud Server Connection Failed. Cannot log in until MongoDB is connected.' };
    }
    try {
      const data = await apiCall('/users/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      if (data && data.success) {
        setCurrentRole(data.role);
        setCurrentUser(data.username || username);
        localStorage.setItem('cater_current_role', data.role);
        localStorage.setItem('cater_current_user', data.username || username);
        if (data.token) {
          localStorage.setItem('cater_auth_token', data.token);
        }
        return { success: true, role: data.role, username: data.username || username };
      }
      return { success: false, message: (data && data.message) || 'Invalid credentials' };
    } catch (e) {
      return { success: false, message: 'Cloud Server Connection Failed' };
    }
  };

  const logout = () => {
    setCurrentRole(null);
    setCurrentUser('');
    localStorage.removeItem('cater_current_role');
    localStorage.removeItem('cater_current_user');
    localStorage.removeItem('cater_auth_token');
    localStorage.removeItem('cater_last_activity');
  };

  // 1-Hour Inactivity Auto-Logout Handler (3,600,000 ms)
  const INACTIVITY_TIMEOUT_MS = 60 * 60 * 1000;

  useEffect(() => {
    if (!currentRole) return;

    let timeoutId;

    const resetInactivityTimer = () => {
      if (timeoutId) clearTimeout(timeoutId);
      localStorage.setItem('cater_last_activity', String(Date.now()));
      timeoutId = setTimeout(() => {
        logout();
        alert('Session Expired: You have been automatically logged out due to 1 hour of inactivity.');
      }, INACTIVITY_TIMEOUT_MS);
    };

    // Check if session already expired while idle / backgrounded
    const lastActivity = parseInt(localStorage.getItem('cater_last_activity') || '0', 10);
    if (lastActivity && Date.now() - lastActivity > INACTIVITY_TIMEOUT_MS) {
      logout();
      alert('Session Expired: You have been automatically logged out due to inactivity.');
      return;
    }

    // Global user activity event listeners
    const activityEvents = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    activityEvents.forEach(evt => window.addEventListener(evt, resetInactivityTimer, { passive: true }));
    
    // Start initial inactivity timer
    resetInactivityTimer();

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      activityEvents.forEach(evt => window.removeEventListener(evt, resetInactivityTimer));
    };
  }, [currentRole]);

  const updateUser = async (userId, updateData) => {
    if (syncStatus !== 'connected') {
      alert('Cloud Server Connection Failed. Changes cannot be saved until MongoDB is connected.');
      return { success: false, message: 'Cloud Server Connection Failed' };
    }
    const cleanId = String(userId || '').trim().toLowerCase();
    const user = users.find(u => u.id.toLowerCase() === cleanId);
    if (!user) return { success: false, message: 'User account not found' };

    const payload = {
      role: updateData.role !== undefined ? updateData.role : user.role,
      name: updateData.name !== undefined ? updateData.name : user.name,
      password: updateData.password
    };

    const res = await apiCall(`/users/${user.id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });

    if (!res) {
      alert('Cloud Server Connection Failed. Changes cannot be saved until MongoDB is connected.');
      return { success: false, message: 'Cloud Server Connection Failed' };
    }

    const updatedUser = {
      ...user,
      ...res,
      id: user.id,
      role: payload.role,
      name: payload.name || user.name || '',
      password: (payload.password && !payload.password.includes('•')) ? payload.password : (user.plainPassword || user.password),
      plainPassword: (payload.password && !payload.password.includes('•')) ? payload.password : (user.plainPassword || '')
    };
    const updatedUsers = users.map(u => u.id.toLowerCase() === cleanId ? updatedUser : u);
    setUsers(updatedUsers);
    try { localStorage.setItem('cater_users', JSON.stringify(updatedUsers)); } catch (e) {}
    return { success: true, user: updatedUser };
  };

  const updateUserPassword = async (username, newPassword) => {
    return updateUser(username, { password: newPassword });
  };

  const addUser = async (newUser) => {
    if (syncStatus !== 'connected') {
      alert('Cloud Server Connection Failed. Changes cannot be saved until MongoDB is connected.');
      return { success: false, message: 'Cloud Server Connection Failed' };
    }
    const cleanId = String(newUser.id || newUser.username || '').trim().toLowerCase();
    if (!cleanId) return { success: false, message: 'Username is required' };
    if (users.some(u => u.id.toLowerCase() === cleanId)) {
      alert('Username already exists!');
      return { success: false, message: 'Username already exists' };
    }

    const res = await apiCall('/users', {
      method: 'POST',
      body: JSON.stringify({ ...newUser, id: cleanId })
    });

    if (!res) {
      alert('Cloud Server Connection Failed. Changes cannot be saved until MongoDB is connected.');
      return { success: false, message: 'Cloud Server Connection Failed' };
    }

    const createdRecord = {
      ...newUser,
      ...(res || {}),
      id: cleanId,
      name: newUser.name || cleanId,
      role: newUser.role || 'Sales Executive',
      password: newUser.password,
      plainPassword: newUser.password
    };
    const updatedUsers = [...users.filter(u => u.id.toLowerCase() !== cleanId), createdRecord];
    setUsers(updatedUsers);
    try { localStorage.setItem('cater_users', JSON.stringify(updatedUsers)); } catch (e) {}
    return { success: true, user: createdRecord };
  };

  const deleteUser = async (userId) => {
    if (syncStatus !== 'connected') {
      alert('Cloud Server Connection Failed. Changes cannot be saved until MongoDB is connected.');
      return { success: false, message: 'Cloud Server Connection Failed' };
    }
    const res = await apiCall(`/users/${userId}`, { method: 'DELETE' });
    if (!res) {
      alert('Cloud Server Connection Failed. Changes cannot be saved until MongoDB is connected.');
      return { success: false, message: 'Cloud Server Connection Failed' };
    }
    const updatedUsers = users.filter(u => u.id !== userId);
    setUsers(updatedUsers);
    return { success: true };
  };
  
  // Database states driven by MongoDB with resilient local caching
  // Persistent tombstone set to track deleted events and prevent resurrection/duplication
  const [deletedEventIds, setDeletedEventIds] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('cater_deleted_event_ids') || '[]');
      return new Set(Array.isArray(stored) ? stored : []);
    } catch (e) {
      return new Set();
    }
  });

  const recordDeletedEventId = (id) => {
    if (!id) return;
    const cleanId = String(id).trim();
    setDeletedEventIds(prev => {
      const next = new Set(prev);
      next.add(cleanId);
      try {
        localStorage.setItem('cater_deleted_event_ids', JSON.stringify(Array.from(next)));
      } catch (e) {}
      return next;
    });
  };

  // Operational user records (initialize cleanly as empty [] or from user's real cached records)
  const [venues, setVenues] = useState(() => getSafeLocal('cater_venues', []));
  const [suppliers, setSuppliers] = useState(() => getSafeLocal('cater_suppliers', []));
  const [agencies, setAgencies] = useState(() => getSafeLocal('cater_agencies', []));
  const [events, setEvents] = useState(() => {
    const list = getSafeLocal('cater_events', []);
    let deletedIds = new Set();
    try {
      const stored = JSON.parse(localStorage.getItem('cater_deleted_event_ids') || '[]');
      if (Array.isArray(stored)) deletedIds = new Set(stored);
    } catch (e) {}
    return list
      .filter(e => e && !deletedIds.has(e.id) && !deletedIds.has(e._id))
      .map(e => e.eventType === 'Micro Home Event' ? { ...e, eventType: 'Micro Event' } : e);
  });
  const [vessels, setVessels] = useState(() => getSafeLocal('cater_vessels', []));
  const [provisions, setProvisions] = useState(() => getSafeLocal('cater_provisions', []));
  const [vegetables, setVegetables] = useState(() => getSafeLocal('cater_vegetables', []));
  const [labourWorkers, setLabourWorkers] = useState(() => getSafeLocal('cater_labour_workers', []));
  const [labourAttendance, setLabourAttendance] = useState(() => getSafeLocal('cater_labour_attendance', []));
  const [historicalEvents, setHistoricalEvents] = useState(() => getSafeLocal('cater_historical_events', []));

  // Required Master Reference Data (catalog definitions, categories, baseline formulas)
  const [rawMaterials, setRawMaterials] = useState(() => getSafeLocal('cater_raw_materials', initialRawMaterials));
  const [dishes, setDishes] = useState(() => getSafeLocal('cater_dishes', initialDishes));
  const [laborRates, setLaborRates] = useState(() => getSafeLocal('cater_labor_rates', initialLaborRates));
  const [menuCategories, setMenuCategories] = useState(() => getSafeLocal('cater_menu_categories', initialMenuCategories));
  const [vendorCategories, setVendorCategories] = useState(() => {
    const loaded = getSafeLocal('cater_vendor_categories', initialVendorCategories);
    return (Array.isArray(loaded) && loaded.length > 0) ? loaded : initialVendorCategories;
  });
  const [labourCategories, setLabourCategories] = useState(() => {
    const loaded = getSafeLocal('cater_labour_categories', initialLabourCategories);
    if (Array.isArray(loaded)) {
      const hasRotti = loaded.some(c => (typeof c === 'string' ? c : c?.name)?.toLowerCase() === 'rotti');
      if (!hasRotti) {
        return [...loaded, { id: 'lc_12', name: 'Rotti', active: true }];
      }
    }
    return loaded;
  });

  const masterMenuCategories = useMemo(() => {
    return (menuCategories || []).filter(c => c.type !== 'LIVE_STATION');
  }, [menuCategories]);

  const liveStationCategories = useMemo(() => {
    return (menuCategories || []).filter(c => c.type === 'LIVE_STATION');
  }, [menuCategories]);

  const [companyProfile, setCompanyProfile] = useState(() => {
    const local = getSafeLocal('cater_company_profile', null);
    if (local && typeof local === 'object') {
      if (local.name === 'Sri Mayyia Caterers' || local.name === 'K R Ananth Mayia Catering' || !local.name) {
        local.name = 'K R Ananth Mayia Caterers';
      }
      if (local.email === 'info@srimayyiacaterers.com' || local.email === 'info@krananthmayiacatering.com' || !local.email) {
        local.email = 'info@krananthmayiacaterers.com';
      }
      return local;
    }
    return {
      name: 'K R Ananth Mayia Caterers',
      tagline: 'Legacy of Royal Flavors Since 1953',
      phone: '+91 90191 64761',
      email: 'info@krananthmayiacaterers.com',
      address: '#39/2, C2 Govardhanagiri, Kalyani Gardens, BSK 1st Stage, Bengaluru - 560050',
      gstin: '29ACUPA7565Q1ZI',
      defaultTaxRate: 18,
      currency: '₹'
    };
  });

  const [syncStatus, setSyncStatus] = useState('syncing'); // 'connected' | 'syncing' | 'offline'
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  // Bi-directional MongoDB live load & sync function
  const loadData = async (isBackground = false) => {
    try {
      if (!isBackground) setSyncStatus('syncing');
      
      let statusRes = await apiCall('/status');
      if (!statusRes) {
        statusRes = await apiCall('/api/status');
      }

      const fetchEndpoint = async (path) => {
        const apiPrefixed = path.startsWith('/api') ? path : `/api${path.replace(/^\//, '')}`;
        const res = await apiCall(apiPrefixed);
        if (res !== null) return res;
        return await apiCall(path);
      };

      const [vList, rmList, dList, sList, lrList, aList, evList, pDoc, uList, vesList, prvList, vegList, lwList, laList, mcList, vcList, lcList, histList] = await Promise.all([
        fetchEndpoint('/venues'),
        fetchEndpoint('/raw-materials'),
        fetchEndpoint('/dishes'),
        fetchEndpoint('/suppliers'),
        fetchEndpoint('/labor-rates'),
        fetchEndpoint('/agencies'),
        fetchEndpoint('/events'),
        fetchEndpoint('/company-profile'),
        fetchEndpoint('/users'),
        fetchEndpoint('/vessels'),
        fetchEndpoint('/provisions'),
        fetchEndpoint('/vegetables'),
        fetchEndpoint('/labour-workers'),
        fetchEndpoint('/labour-attendance'),
        fetchEndpoint('/menu-categories'),
        fetchEndpoint('/vendor-categories'),
        fetchEndpoint('/labour-categories'),
        fetchEndpoint('/historical-events')
      ]);

      const isServerReachable = statusRes?.status === 'online' || Array.isArray(vList) || Array.isArray(dList);

      if (!isServerReachable) {
        setSyncStatus('offline');
        return;
      }

      if (Array.isArray(vList)) {
        const cleanVList = vList.filter(v => !isDemoRecordId(v?.id || v?._id));
        setVenues(cleanVList);
        try { localStorage.setItem('cater_venues', JSON.stringify(cleanVList)); } catch (e) {}
      }
      if (Array.isArray(rmList) && rmList.length > 0) {
        setRawMaterials(rmList);
      }
      if (Array.isArray(dList) && dList.length > 0) {
        const normalizedDishes = dList.map((d, idx) => {
          const rawId = d.id || d._id || `dish_${idx + 1}`;
          return {
            ...d,
            id: rawId,
            _id: rawId,
            dishNumber: d.dishNumber || `DISH-${String(idx + 1).padStart(4, '0')}`,
            category: d.category || '',
            cuisine: d.cuisine || d.subCategory || '',
            price: Number(d.price) || 0,
            recipe: Array.isArray(d.recipe) ? d.recipe : []
          };
        });
        setDishes(normalizedDishes);
        try { localStorage.setItem('cater_dishes', JSON.stringify(normalizedDishes)); } catch (e) {}
      }
      if (Array.isArray(lrList) && lrList.length > 0) {
        const mergedRates = [...lrList];
        initialLaborRates.forEach(defRate => {
          if (!mergedRates.some(r => String(r.type || '').toLowerCase() === String(defRate.type || '').toLowerCase())) {
            mergedRates.push(defRate);
          }
        });
        setLaborRates(mergedRates);
      }
      if (Array.isArray(sList)) {
        const cleanSList = sList
          .filter(s => !isDemoRecordId(s?.id || s?._id))
          .map(s => ({
            ...s,
            category: s.category || 'Grocery',
            subCategory: s.subCategory || '',
            phone: s.phone || s.contact || '',
            secondaryPhone: s.secondaryPhone || ''
          }));
        setSuppliers(cleanSList);
        try { localStorage.setItem('cater_suppliers', JSON.stringify(cleanSList)); } catch (e) {}
      }
      if (Array.isArray(aList)) {
        const cleanAList = aList.filter(a => !isDemoRecordId(a?.id || a?._id));
        setAgencies(cleanAList);
        try { localStorage.setItem('cater_agencies', JSON.stringify(cleanAList)); } catch (e) {}
      }
      if (Array.isArray(evList)) {
        let deletedIds = new Set();
        try {
          const stored = JSON.parse(localStorage.getItem('cater_deleted_event_ids') || '[]');
          if (Array.isArray(stored)) deletedIds = new Set(stored);
        } catch (e) {}

        const cleanServerList = evList.filter(e => {
          if (!e) return false;
          const eid = e.id || e._id;
          if (!eid) return false;
          if (deletedIds.has(eid) || (e.id && deletedIds.has(e.id)) || (e._id && deletedIds.has(e._id))) {
            // Re-assert delete in background to ensure server drops it if still present
            apiCall(`/events/${encodeURIComponent(eid)}`, { method: 'DELETE' }).catch(() => {});
            return false;
          }
          return !isDemoRecordId(eid);
        });

        const normalizedList = cleanServerList.map(e => ({
          ...e,
          id: e.id || e._id,
          _id: e._id || e.id,
          eventType: e.eventType === 'Micro Home Event' ? 'Micro Event' : (e.eventType || 'Wedding Reception')
        }));

        setEvents(prevEvents => {
          const uniqueEventsMap = new Map();
          normalizedList.forEach(e => {
            if (!uniqueEventsMap.has(e.id)) {
              uniqueEventsMap.set(e.id, e);
            }
          });
          // Preserve any local events that are active and not in deletedIds
          (prevEvents || []).forEach(pe => {
            const peId = pe?.id || pe?._id;
            if (peId && !deletedIds.has(peId) && !uniqueEventsMap.has(peId)) {
              uniqueEventsMap.set(peId, pe);
            }
          });
          const finalEvents = Array.from(uniqueEventsMap.values());
          try {
            localStorage.setItem('cater_events', JSON.stringify(finalEvents));
          } catch (e) {}
          return finalEvents;
        });
      }
      if (pDoc && typeof pDoc === 'object' && pDoc.name) {
        const normDoc = {
          ...pDoc,
          name: (pDoc.name === 'Sri Mayyia Caterers' || pDoc.name === 'K R Ananth Mayia Catering') ? 'K R Ananth Mayia Caterers' : pDoc.name,
          email: (pDoc.email === 'info@srimayyiacaterers.com' || pDoc.email === 'info@krananthmayiacatering.com') ? 'info@krananthmayiacaterers.com' : pDoc.email
        };
        setCompanyProfile(normDoc);
      }
      if (Array.isArray(uList) && uList.length > 0) {
        setUsers(prevUsers => {
          const prevMap = new Map((prevUsers || []).map(u => [u.id?.toLowerCase(), u]));
          const mergedUsers = uList.map(su => {
            const lu = prevMap.get(su.id?.toLowerCase());
            const plainPass = su.plainPassword || (su.password && !su.password.includes('•') ? su.password : (lu?.plainPassword || (lu?.password && !lu?.password.includes('•') ? lu.password : '')));
            return {
              ...su,
              plainPassword: plainPass,
              password: plainPass || su.password || '••••••••'
            };
          });
          try { localStorage.setItem('cater_users', JSON.stringify(mergedUsers)); } catch (e) {}
          return mergedUsers;
        });
      }
      if (Array.isArray(vesList)) {
        setVessels(prevVes => {
          const prevMap = new Map((prevVes || []).map(v => [v.id || v._id, v]));
          const mergedServer = vesList.map(sv => {
            const lv = prevMap.get(sv.id || sv._id);
            if (!lv) return sv;
            return {
              ...sv,
              photo: sv.photo || lv.photo || '',
            };
          });
          const serverIds = new Set(vesList.map(v => v.id || v._id));
          const localOnly = (prevVes || []).filter(v => v && (v.id || v._id) && !serverIds.has(v.id || v._id) && !isDemoRecordId(v.id || v._id));
          const next = [...mergedServer, ...localOnly];
          try { localStorage.setItem('cater_vessels', JSON.stringify(next)); } catch (e) {}
          return next;
        });
      }
      if (Array.isArray(prvList)) {
        setProvisions(prevPrv => {
          const prevMap = new Map((prevPrv || []).map(p => [p.id || p._id, p]));
          const mergedServer = prvList.map(sp => {
            const lp = prevMap.get(sp.id || sp._id);
            if (!lp) return sp;
            return {
              ...sp,
              photo: sp.photo || lp.photo || '',
            };
          });
          const serverIds = new Set(prvList.map(p => p.id || p._id));
          const localOnly = (prevPrv || []).filter(p => p && (p.id || p._id) && !serverIds.has(p.id || p._id) && !isDemoRecordId(p.id || p._id));
          const next = [...mergedServer, ...localOnly];
          try { localStorage.setItem('cater_provisions', JSON.stringify(next)); } catch (e) {}
          return next;
        });
      }
      if (Array.isArray(vegList)) {
        const cleanVeg = vegList.filter(v => !isDemoRecordId(v?.id || v?._id));
        setVegetables(cleanVeg);
        try { localStorage.setItem('cater_vegetables', JSON.stringify(cleanVeg)); } catch (e) {}
      }
      if (Array.isArray(lwList)) {
        const cleanLw = lwList.filter(w => !isDemoRecordId(w?.id || w?._id));
        setLabourWorkers(cleanLw);
        try { localStorage.setItem('cater_labour_workers', JSON.stringify(cleanLw)); } catch (e) {}
      }
      if (Array.isArray(laList)) {
        const cleanLa = laList.filter(a => !isDemoRecordId(a?.id || a?._id));
        setLabourAttendance(cleanLa);
        try { localStorage.setItem('cater_labour_attendance', JSON.stringify(cleanLa)); } catch (e) {}
      }
      if (Array.isArray(histList)) {
        setHistoricalEvents(histList);
        try { localStorage.setItem('cater_historical_events', JSON.stringify(histList)); } catch (e) {}
      }
      if (Array.isArray(mcList) && mcList.length > 0) setMenuCategories(mcList);
      if (Array.isArray(vcList) && vcList.length > 0) setVendorCategories(vcList);
      if (Array.isArray(lcList) && lcList.length > 0) setLabourCategories(lcList);

      setSyncStatus('connected');
      setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    } catch (err) {
      console.warn('MongoDB connection offline:', err.message);
      setSyncStatus('offline');
    }
  };

  // Load initially and setup 8s polling interval + window focus trigger for bi-directional live sync
  useEffect(() => {
    loadData();
    const interval = setInterval(() => {
      loadData(true);
    }, 8000);

    const onFocus = () => loadData(true);
    window.addEventListener('focus', onFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('cater_users', JSON.stringify(users));
  }, [users]);

  // Sync to localStorage (Fallback local cache - filters out demo fixtures)
  useEffect(() => {
    if (Array.isArray(venues)) {
      try { localStorage.setItem('cater_venues', JSON.stringify(venues.filter(v => !isDemoRecordId(v?.id || v?._id)))); } catch (e) {}
    }
  }, [venues]);

  useEffect(() => {
    if (Array.isArray(rawMaterials) && rawMaterials.length > 0) {
      try { localStorage.setItem('cater_raw_materials', JSON.stringify(rawMaterials)); } catch (e) {}
    }
  }, [rawMaterials]);

  useEffect(() => {
    if (Array.isArray(dishes) && dishes.length > 0) {
      try { localStorage.setItem('cater_dishes', JSON.stringify(dishes)); } catch (e) {}
    }
  }, [dishes]);

  useEffect(() => {
    if (Array.isArray(suppliers)) {
      try { localStorage.setItem('cater_suppliers', JSON.stringify(suppliers.filter(s => !isDemoRecordId(s?.id || s?._id)))); } catch (e) {}
    }
  }, [suppliers]);

  useEffect(() => {
    if (Array.isArray(laborRates) && laborRates.length > 0) {
      try { localStorage.setItem('cater_labor_rates', JSON.stringify(laborRates)); } catch (e) {}
    }
  }, [laborRates]);

  useEffect(() => {
    if (Array.isArray(agencies)) {
      try { localStorage.setItem('cater_agencies', JSON.stringify(agencies.filter(a => !isDemoRecordId(a?.id || a?._id)))); } catch (e) {}
    }
  }, [agencies]);

  useEffect(() => {
    if (Array.isArray(vessels)) {
      try { localStorage.setItem('cater_vessels', JSON.stringify(vessels.filter(v => !isDemoRecordId(v?.id || v?._id)))); } catch (e) {}
    }
  }, [vessels]);

  useEffect(() => {
    if (Array.isArray(provisions)) {
      try { localStorage.setItem('cater_provisions', JSON.stringify(provisions.filter(p => !isDemoRecordId(p?.id || p?._id)))); } catch (e) {}
    }
  }, [provisions]);

  useEffect(() => {
    if (Array.isArray(vegetables)) {
      try { localStorage.setItem('cater_vegetables', JSON.stringify(vegetables.filter(v => !isDemoRecordId(v?.id || v?._id)))); } catch (e) {}
    }
  }, [vegetables]);

  useEffect(() => {
    if (Array.isArray(labourWorkers)) {
      try { localStorage.setItem('cater_labour_workers', JSON.stringify(labourWorkers.filter(w => !isDemoRecordId(w?.id || w?._id)))); } catch (e) {}
    }
  }, [labourWorkers]);

  useEffect(() => {
    if (Array.isArray(labourAttendance)) {
      try { localStorage.setItem('cater_labour_attendance', JSON.stringify(labourAttendance.filter(a => !isDemoRecordId(a?.id || a?._id)))); } catch (e) {}
    }
  }, [labourAttendance]);

  useEffect(() => {
    if (Array.isArray(events)) {
      try { localStorage.setItem('cater_events', JSON.stringify(events.filter(e => !isDemoRecordId(e?.id || e?._id)))); } catch (e) {}
    }
  }, [events]);

  useEffect(() => {
    if (Array.isArray(historicalEvents)) {
      try { localStorage.setItem('cater_historical_events', JSON.stringify(historicalEvents)); } catch (e) {}
    }
  }, [historicalEvents]);

  useEffect(() => {
    localStorage.setItem('cater_menu_categories', JSON.stringify(menuCategories));
  }, [menuCategories]);

  useEffect(() => {
    if (Array.isArray(vendorCategories) && vendorCategories.length > 0) {
      localStorage.setItem('cater_vendor_categories', JSON.stringify(vendorCategories));
    }
  }, [vendorCategories]);

  useEffect(() => {
    localStorage.setItem('cater_labour_categories', JSON.stringify(labourCategories));
  }, [labourCategories]);

  useEffect(() => {
    localStorage.setItem('cater_company_profile', JSON.stringify(companyProfile));
  }, [companyProfile]);

  const [rbacMatrix, setRbacMatrix] = useState(() => getSafeLocal('cater_rbac_matrix', DEFAULT_RBAC_MATRIX));

  const updateRolePermission = async (role, module, level) => {
    const updated = {
      ...rbacMatrix,
      [role]: {
        ...(rbacMatrix[role] || {}),
        [module]: level
      }
    };
    // Keep aliases synced with their primary roles
    if (role === 'HR Manager' || role === 'HR') {
      updated['HR Manager'] = { ...(updated['HR Manager'] || {}), [module]: level };
      updated['HR'] = { ...(updated['HR'] || {}), [module]: level };
    } else if (role === 'Accountant' || role === 'Accounts Manager') {
      updated['Accountant'] = { ...(updated['Accountant'] || {}), [module]: level };
      updated['Accounts Manager'] = { ...(updated['Accounts Manager'] || {}), [module]: level };
    } else if (role === 'Store Incharge' || role.includes('Inventory')) {
      updated['Store Incharge'] = { ...(updated['Store Incharge'] || {}), [module]: level };
      updated['Inhouse Inventory Manager'] = { ...(updated['Inhouse Inventory Manager'] || {}), [module]: level };
      updated['Inhouse Provision Manager'] = { ...(updated['Inhouse Provision Manager'] || {}), [module]: level };
      updated['Inhouse Storage Manager'] = { ...(updated['Inhouse Storage Manager'] || {}), [module]: level };
    } else if (role === 'Sales Executive' || role === 'Sales') {
      updated['Sales Executive'] = { ...(updated['Sales Executive'] || {}), [module]: level };
      updated['Sales'] = { ...(updated['Sales'] || {}), [module]: level };
    }
    setRbacMatrix(updated);
    localStorage.setItem('cater_rbac_matrix', JSON.stringify(updated));
    await apiCall('/rbac-matrix', { method: 'POST', body: JSON.stringify(updated) }).catch(() => {});
  };

  const hasPermission = (module, level = ACCESS_LEVELS.READ) => {
    return checkPermission(rbacMatrix, currentRole, module, level);
  };

  const requireMongoConnection = () => {
    return true;
  };

  // Master Data Add/Update/Delete actions with optimistic local updates
  const addVenue = async (venue) => {
    const payload = { ...venue, id: venue.id || ('v_' + Date.now()) };
    setVenues(prev => [...prev, payload]);
    const res = await apiCall('/venues', { method: 'POST', body: JSON.stringify(payload) });
    if (res) setVenues(prev => prev.map(v => v.id === payload.id ? res : v));
    return payload;
  };

  const updateVenue = async (updated) => {
    setVenues(prev => prev.map(v => v.id === updated.id ? updated : v));
    const res = await apiCall(`/venues/${updated.id}`, { method: 'PUT', body: JSON.stringify(updated) });
    if (res) setVenues(prev => prev.map(v => v.id === updated.id ? res : v));
  };

  const deleteVenue = async (id) => {
    setVenues(prev => prev.filter(v => v.id !== id));
    await apiCall(`/venues/${id}`, { method: 'DELETE' });
  };

  const addRawMaterial = async (rm) => {
    const payload = {
      ...rm,
      id: rm.id || rm._id || ('rm_' + Date.now()),
      costPerUnit: Number(rm.costPerUnit) || 0
    };
    setRawMaterials(prev => {
      const next = [...prev.filter(r => (r.id || r._id) !== payload.id), payload];
      try { localStorage.setItem('cater_raw_materials', JSON.stringify(next)); } catch (e) {}
      return next;
    });
    const res = await apiCall('/raw-materials', { method: 'POST', body: JSON.stringify(payload) });
    if (res) {
      setRawMaterials(prev => {
        const next = prev.map(r => (r.id === payload.id || r._id === payload.id) ? { ...r, ...res, id: payload.id } : r);
        try { localStorage.setItem('cater_raw_materials', JSON.stringify(next)); } catch (e) {}
        return next;
      });
    }
    return payload;
  };

  const updateRawMaterial = async (updated) => {
    const targetId = updated.id || updated._id;
    const cleanUpdated = {
      ...updated,
      id: targetId,
      costPerUnit: Number(updated.costPerUnit) || 0
    };
    setRawMaterials(prev => {
      const next = prev.map(r => ((r.id && r.id === targetId) || (r._id && r._id === targetId)) ? { ...r, ...cleanUpdated } : r);
      try { localStorage.setItem('cater_raw_materials', JSON.stringify(next)); } catch (e) {}
      return next;
    });
    const res = await apiCall(`/raw-materials/${targetId}`, { method: 'PUT', body: JSON.stringify(cleanUpdated) });
    if (res) {
      setRawMaterials(prev => {
        const next = prev.map(r => ((r.id && r.id === targetId) || (r._id && r._id === targetId)) ? { ...r, ...res, id: targetId } : r);
        try { localStorage.setItem('cater_raw_materials', JSON.stringify(next)); } catch (e) {}
        return next;
      });
    }
  };

  const deleteRawMaterial = async (id) => {
    setRawMaterials(prev => {
      const next = prev.filter(r => r.id !== id && r._id !== id);
      try { localStorage.setItem('cater_raw_materials', JSON.stringify(next)); } catch (e) {}
      return next;
    });
    await apiCall(`/raw-materials/${id}`, { method: 'DELETE' });
  };

  const linkSupplierToMaterial = async (materialId, supplierPricing) => {
    const rm = rawMaterials.find(r => r.id === materialId || r._id === materialId);
    if (!rm) return null;
    const targetId = rm.id || rm._id;
    const existingSuppliers = Array.isArray(rm.suppliers) ? [...rm.suppliers] : [];
    const idx = existingSuppliers.findIndex(s => s.supplierId === supplierPricing.supplierId);
    if (idx >= 0) {
      existingSuppliers[idx] = { ...existingSuppliers[idx], ...supplierPricing };
    } else {
      existingSuppliers.push(supplierPricing);
    }
    const updated = { ...rm, id: targetId, suppliers: existingSuppliers };
    await updateRawMaterial(updated);
    // Also sync to backend supplier pricing route
    apiCall(`/raw-materials/${targetId}/suppliers`, {
      method: 'POST',
      body: JSON.stringify(supplierPricing)
    }).catch(() => {});
    return updated;
  };

  const unlinkSupplierFromMaterial = async (materialId, supplierId) => {
    const rm = rawMaterials.find(r => r.id === materialId || r._id === materialId);
    if (!rm) return null;
    const targetId = rm.id || rm._id;
    const existingSuppliers = Array.isArray(rm.suppliers) ? rm.suppliers.filter(s => s.supplierId !== supplierId) : [];
    const updated = { ...rm, id: targetId, suppliers: existingSuppliers };
    await updateRawMaterial(updated);
    // Also sync to backend
    apiCall(`/raw-materials/${targetId}/suppliers/${supplierId}`, {
      method: 'DELETE'
    }).catch(() => {});
    return updated;
  };

  const getNextDishNumber = async () => {
    try {
      const res = await apiCall('/dishes/next-number');
      if (res && res.nextDishNumber) return res.nextDishNumber;
    } catch (e) {}

    // Fallback: derive sequentially from current in-memory dishes
    const existing = (dishes || []).map(d => d.dishNumber).filter(Boolean);
    let max = 0;
    for (const dn of existing) {
      const match = dn.match(/^DISH-(\d+)$/i);
      if (match) {
        const n = parseInt(match[1], 10);
        if (n > max) max = n;
      }
    }
    if (max === 0) max = Math.max((dishes || []).length, 374);
    return `DISH-${String(max + 1).padStart(4, '0')}`;
  };

  const addDish = async (dish) => {
    let dishNum = dish.dishNumber ? String(dish.dishNumber).trim().toUpperCase() : '';
    if (!dishNum) {
      dishNum = await getNextDishNumber();
    } else {
      // Validate uniqueness locally before creating
      const duplicate = (dishes || []).find(d => d.dishNumber && d.dishNumber.trim().toUpperCase() === dishNum);
      if (duplicate) {
        throw new Error('This Dish Number is already assigned to another dish. Please choose a different number.');
      }
    }
    const payload = {
      ...dish,
      dishNumber: dishNum,
      id: dish.id || dish._id || ('d_' + Date.now()),
      _id: dish._id || dish.id || ('d_' + Date.now()),
      price: Number(dish.price) || 0,
      recipe: Array.isArray(dish.recipe) ? dish.recipe : []
    };
    setDishes(prev => {
      const next = [...prev.filter(d => d.id !== payload.id && d._id !== payload.id), payload];
      try { localStorage.setItem('cater_dishes', JSON.stringify(next)); } catch (e) {}
      return next;
    });

    const res = await apiCall('/dishes', { method: 'POST', body: JSON.stringify(payload), returnErrorResponse: true });
    if (res && !res.__httpError) {
      const finalDish = {
        ...payload,
        ...res,
        id: res.id || payload.id,
        _id: res._id || res.id || payload.id,
        dishNumber: res.dishNumber || payload.dishNumber
      };
      setDishes(prev => {
        const next = prev.map(d => (d.id === payload.id || d._id === payload.id) ? finalDish : d);
        try { localStorage.setItem('cater_dishes', JSON.stringify(next)); } catch (e) {}
        return next;
      });
      return finalDish;
    }
    if (res && res.__httpError) {
      setDishes(prev => {
        const next = prev.filter(d => d.id !== payload.id && d._id !== payload.id);
        try { localStorage.setItem('cater_dishes', JSON.stringify(next)); } catch (e) {}
        return next;
      });
      throw new Error(res.error || 'Failed to create dish');
    }
    return payload;
  };

  const updateDish = async (updated) => {
    const targetId = updated.id || updated._id;
    if (!targetId) {
      throw new Error('Dish ID is missing');
    }
    const cleanUpdated = {
      ...updated,
      id: targetId,
      _id: targetId,
      price: Number(updated.price) || 0,
      recipe: Array.isArray(updated.recipe) ? updated.recipe : []
    };

    if (cleanUpdated.dishNumber !== undefined) {
      if (!String(cleanUpdated.dishNumber).trim()) {
        throw new Error('Dish number cannot be empty');
      }
      cleanUpdated.dishNumber = String(cleanUpdated.dishNumber).trim().toUpperCase();
      const duplicate = (dishes || []).find(d => 
        (d.id !== targetId && d._id !== targetId) && 
        d.dishNumber && 
        d.dishNumber.trim().toUpperCase() === cleanUpdated.dishNumber
      );
      if (duplicate) {
        throw new Error(`This Dish Number is already assigned to another dish (${duplicate.name}). Please choose a different number.`);
      }
    }

    const matchesDish = (d) => {
      if (!d) return false;
      return d.id === targetId || d._id === targetId;
    };

    // Optimistically update React state and local storage functionally
    setDishes(prev => {
      const exists = prev.some(matchesDish);
      const next = exists ? prev.map(d => matchesDish(d) ? cleanUpdated : d) : [...prev, cleanUpdated];
      try { localStorage.setItem('cater_dishes', JSON.stringify(next)); } catch (e) {}
      return next;
    });

    const res = await apiCall(`/dishes/${encodeURIComponent(targetId)}`, {
      method: 'PUT',
      body: JSON.stringify(cleanUpdated),
      returnErrorResponse: true
    });

    if (res && !res.__httpError) {
      const finalDish = {
        ...cleanUpdated,
        ...res,
        id: res.id || targetId,
        _id: res._id || res.id || targetId,
        dishNumber: res.dishNumber || cleanUpdated.dishNumber
      };
      setDishes(prev => {
        const next = prev.map(d => matchesDish(d) ? finalDish : d);
        try { localStorage.setItem('cater_dishes', JSON.stringify(next)); } catch (e) {}
        return next;
      });
      return finalDish;
    }

    if (res && res.__httpError) {
      console.error('Failed to update dish in MongoDB:', res.error);
      throw new Error(res.error || 'Failed to update dish in MongoDB');
    }

    return cleanUpdated;
  };

  const deleteDish = async (id) => {
    if (!id) return;
    setDishes(prev => {
      const next = prev.filter(d => d.id !== id && d._id !== id && d.dishNumber !== id);
      try { localStorage.setItem('cater_dishes', JSON.stringify(next)); } catch (e) {}
      return next;
    });
    await apiCall(`/dishes/${encodeURIComponent(id)}`, { method: 'DELETE', returnErrorResponse: true });
  };

  const addSupplier = async (sup) => {
    const payload = {
      ...sup,
      id: sup.id || ('s_' + Date.now()),
      category: sup.category || 'Grocery',
      subCategory: sup.subCategory || '',
      phone: sup.phone || sup.contact || '',
      secondaryPhone: sup.secondaryPhone || ''
    };
    setSuppliers(prev => {
      const next = [...prev.filter(s => s.id !== payload.id), payload];
      try { localStorage.setItem('cater_suppliers', JSON.stringify(next)); } catch (e) {}
      return next;
    });
    const res = await apiCall('/suppliers', { method: 'POST', body: JSON.stringify(payload) });
    if (res) {
      setSuppliers(prev => {
        const next = prev.map(s => s.id === payload.id ? { ...payload, ...res } : s);
        try { localStorage.setItem('cater_suppliers', JSON.stringify(next)); } catch (e) {}
        return next;
      });
    }
    return payload;
  };

  const updateSupplier = async (updated) => {
    const normalized = {
      ...updated,
      category: updated.category || 'Grocery',
      subCategory: updated.subCategory || '',
      phone: updated.phone || updated.contact || '',
      secondaryPhone: updated.secondaryPhone || ''
    };
    setSuppliers(prev => {
      const next = prev.map(s => s.id === normalized.id ? normalized : s);
      try { localStorage.setItem('cater_suppliers', JSON.stringify(next)); } catch (e) {}
      return next;
    });
    const res = await apiCall(`/suppliers/${normalized.id}`, { method: 'PUT', body: JSON.stringify(normalized) });
    if (res) {
      setSuppliers(prev => {
        const next = prev.map(s => s.id === normalized.id ? { ...normalized, ...res } : s);
        try { localStorage.setItem('cater_suppliers', JSON.stringify(next)); } catch (e) {}
        return next;
      });
    }
  };

  const deleteSupplier = async (id) => {
    setSuppliers(prev => {
      const next = prev.filter(s => s.id !== id);
      try { localStorage.setItem('cater_suppliers', JSON.stringify(next)); } catch (e) {}
      return next;
    });
    await apiCall(`/suppliers/${id}`, { method: 'DELETE' });
  };

  const addAgency = async (ag) => {
    const payload = { ...ag, id: ag.id || ('a_' + Date.now()) };
    setAgencies(prev => [...prev, payload]);
    const res = await apiCall('/agencies', { method: 'POST', body: JSON.stringify(payload) });
    if (res) setAgencies(prev => prev.map(a => a.id === payload.id ? res : a));
    return payload;
  };

  const updateAgency = async (updated) => {
    setAgencies(prev => prev.map(a => a.id === updated.id ? updated : a));
    const res = await apiCall(`/agencies/${updated.id}`, { method: 'PUT', body: JSON.stringify(updated) });
    if (res) setAgencies(prev => prev.map(a => a.id === updated.id ? res : a));
  };

  const deleteAgency = async (id) => {
    setAgencies(prev => prev.filter(a => a.id !== id));
    await apiCall(`/agencies/${id}`, { method: 'DELETE' });
  };

  // Vessel Actions
  const addVessel = async (ves) => {
    const payload = {
      ...ves,
      id: ves.id || ves._id || ('ves_' + Date.now()),
      totalQty: Number(ves.totalQty) || 0,
      availableQty: Number(ves.availableQty) || 0,
      inUseQty: Number(ves.inUseQty) || 0,
      damagedQty: Number(ves.damagedQty) || 0,
      valuePerUnit: Number(ves.valuePerUnit) || 0
    };
    setVessels(prev => {
      const next = [...prev.filter(v => (v.id || v._id) !== payload.id), payload];
      try { localStorage.setItem('cater_vessels', JSON.stringify(next)); } catch (e) {}
      return next;
    });
    const res = await apiCall('/vessels', { method: 'POST', body: JSON.stringify(payload) });
    if (res) {
      setVessels(prev => {
        const next = prev.map(v => (v.id === payload.id || v._id === payload.id) ? { ...v, ...res, id: payload.id } : v);
        try { localStorage.setItem('cater_vessels', JSON.stringify(next)); } catch (e) {}
        return next;
      });
    }
    return payload;
  };

  const updateVessel = async (updated) => {
    const targetId = updated.id || updated._id;
    const cleanUpdated = {
      ...updated,
      id: targetId,
      totalQty: Number(updated.totalQty) || 0,
      availableQty: Number(updated.availableQty) || 0,
      inUseQty: Number(updated.inUseQty) || 0,
      damagedQty: Number(updated.damagedQty) || 0,
      valuePerUnit: Number(updated.valuePerUnit) || 0
    };
    setVessels(prev => {
      const next = prev.map(v => ((v.id && v.id === targetId) || (v._id && v._id === targetId)) ? { ...v, ...cleanUpdated } : v);
      try { localStorage.setItem('cater_vessels', JSON.stringify(next)); } catch (e) {}
      return next;
    });
    const res = await apiCall(`/vessels/${targetId}`, { method: 'PUT', body: JSON.stringify(cleanUpdated) });
    if (res) {
      setVessels(prev => {
        const next = prev.map(v => ((v.id && v.id === targetId) || (v._id && v._id === targetId)) ? { ...v, ...res, id: targetId } : v);
        try { localStorage.setItem('cater_vessels', JSON.stringify(next)); } catch (e) {}
        return next;
      });
    }
  };

  const deleteVessel = async (id) => {
    setVessels(prev => {
      const next = prev.filter(v => v.id !== id && v._id !== id);
      try { localStorage.setItem('cater_vessels', JSON.stringify(next)); } catch (e) {}
      return next;
    });
    await apiCall(`/vessels/${id}`, { method: 'DELETE' });
  };

  // Cloud Image Upload (Cloudinary / AWS S3)
  const uploadCloudImage = async (dataUrl, fileName = 'vessel.jpg', folder = 'vessels') => {
    try {
      const res = await apiCall('/upload/image', {
        method: 'POST',
        body: JSON.stringify({ image: dataUrl, name: fileName, folder }),
        returnErrorResponse: true
      });
      if (res && res.success && res.url) {
        return { success: true, url: res.url, key: res.key };
      }
      return {
        success: false,
        error: res?.error || 'Failed to upload image to Cloud Storage. Please check backend connection.',
        configured: res?.configured !== false
      };
    } catch (err) {
      console.error('uploadCloudImage error:', err);
      return { success: false, error: err.message || 'Network error during upload' };
    }
  };

  const deleteCloudImage = async (keyOrUrl) => {
    try {
      await apiCall('/upload/image', {
        method: 'DELETE',
        body: JSON.stringify({ key: keyOrUrl, url: keyOrUrl })
      });
    } catch (err) {
      console.warn('deleteCloudImage error:', err);
    }
  };

  // Provision Actions
  const addProvision = async (prv) => {
    const payload = { ...prv, id: prv.id || ('prv_' + Date.now()) };
    setProvisions(prev => [...prev, payload]);
    const res = await apiCall('/provisions', { method: 'POST', body: JSON.stringify(payload) });
    if (res) setProvisions(prev => prev.map(p => p.id === payload.id ? res : p));
    return payload;
  };

  const updateProvision = async (updated) => {
    setProvisions(prev => prev.map(p => p.id === updated.id ? updated : p));
    const res = await apiCall(`/provisions/${updated.id}`, { method: 'PUT', body: JSON.stringify(updated) });
    if (res) setProvisions(prev => prev.map(p => p.id === updated.id ? res : p));
  };

  const deleteProvision = async (id) => {
    setProvisions(prev => prev.filter(p => p.id !== id));
    await apiCall(`/provisions/${id}`, { method: 'DELETE' });
  };

  // Vegetable Actions
  const addVegetable = async (veg) => {
    const payload = { ...veg, id: veg.id || ('veg_' + Date.now()) };
    setVegetables(prev => [...prev, payload]);
    const res = await apiCall('/vegetables', { method: 'POST', body: JSON.stringify(payload) });
    if (res) setVegetables(prev => prev.map(v => v.id === payload.id ? res : v));
    return payload;
  };

  const updateVegetable = async (updated) => {
    setVegetables(prev => prev.map(v => v.id === updated.id ? updated : v));
    const res = await apiCall(`/vegetables/${updated.id}`, { method: 'PUT', body: JSON.stringify(updated) });
    if (res) setVegetables(prev => prev.map(v => v.id === updated.id ? res : v));
  };

  const deleteVegetable = async (id) => {
    setVegetables(prev => prev.filter(v => v.id !== id));
    await apiCall(`/vegetables/${id}`, { method: 'DELETE' });
  };

  // Labour Worker Actions
  const addLabourWorker = async (lw) => {
    const cat = lw.category || lw.labourCategory || 'Head Cook';
    const primaryPh = lw.phone || lw.phoneNumber || '';
    const secondaryPh = lw.secondaryPhone || lw.secondaryPhoneNumber || '';
    const payload = {
      ...lw,
      id: lw.id || ('lw_' + Date.now()),
      category: cat,
      labourCategory: cat,
      phone: primaryPh,
      phoneNumber: primaryPh,
      secondaryPhone: secondaryPh,
      secondaryPhoneNumber: secondaryPh
    };
    setLabourWorkers(prev => [...prev, payload]);
    const res = await apiCall('/labour-workers', { method: 'POST', body: JSON.stringify(payload) });
    if (res) setLabourWorkers(prev => prev.map(w => w.id === payload.id ? res : w));
    return payload;
  };

  const updateLabourWorker = async (updated) => {
    const cat = updated.category || updated.labourCategory || 'Head Cook';
    const primaryPh = updated.phone || updated.phoneNumber || '';
    const secondaryPh = updated.secondaryPhone || updated.secondaryPhoneNumber || '';
    const payload = {
      ...updated,
      category: cat,
      labourCategory: cat,
      phone: primaryPh,
      phoneNumber: primaryPh,
      secondaryPhone: secondaryPh,
      secondaryPhoneNumber: secondaryPh
    };
    setLabourWorkers(prev => prev.map(w => w.id === updated.id ? payload : w));
    const res = await apiCall(`/labour-workers/${updated.id}`, { method: 'PUT', body: JSON.stringify(payload) });
    if (res) setLabourWorkers(prev => prev.map(w => w.id === updated.id ? res : w));
  };

  const deleteLabourWorker = async (id) => {
    setLabourWorkers(prev => prev.filter(w => w.id !== id));
    await apiCall(`/labour-workers/${id}`, { method: 'DELETE' });
  };

  const recordLabourAdvance = async (workerId, advanceData) => {
    const amount = Number(advanceData.amount) || 0;
    if (amount <= 0) return { success: false, error: 'Advance amount must be positive' };
    const date = advanceData.date || new Date().toISOString().split('T')[0];
    const notes = advanceData.notes || '';
    const advEntry = {
      id: 'adv_' + Date.now(),
      amount,
      date,
      notes,
      createdAt: new Date().toISOString()
    };

    setLabourWorkers(prev => prev.map(w => {
      if (w.id !== workerId) return w;
      const advances = Array.isArray(w.advances) ? [...w.advances, advEntry] : [advEntry];
      const advancePayment = (Number(w.advancePayment) || 0) + amount;
      return { ...w, advances, advancePayment };
    }));

    try {
      const res = await apiCall(`/labour-workers/${workerId}/advance`, {
        method: 'POST',
        body: JSON.stringify({ amount, date, notes })
      });
      if (res && res.id) {
        setLabourWorkers(prev => prev.map(w => w.id === workerId ? res : w));
      }
      return { success: true };
    } catch (err) {
      console.warn('Advance sync warning:', err);
      return { success: true };
    }
  };

  // Menu Category Actions
  const addMenuCategory = async (cat) => {
    const payload = { ...cat, id: cat.id || ('mc_' + Date.now()) };
    setMenuCategories(prev => [...prev, payload]);
    const res = await apiCall('/menu-categories', { method: 'POST', body: JSON.stringify(payload), returnErrorResponse: true });
    if (res && !res.__httpError) {
      const finalCat = { ...payload, ...res };
      setMenuCategories(prev => prev.map(c => c.id === payload.id ? finalCat : c));
      return finalCat;
    }
    if (res && res.__httpError) {
      setMenuCategories(prev => prev.filter(c => c.id !== payload.id));
      throw new Error(res.error || 'Failed to create category');
    }
    return payload;
  };

  const updateMenuCategory = async (updated) => {
    setMenuCategories(prev => prev.map(c => c.id === updated.id ? updated : c));
    const res = await apiCall(`/menu-categories/${updated.id}`, { method: 'PUT', body: JSON.stringify(updated) });
    if (res) setMenuCategories(prev => prev.map(c => c.id === updated.id ? res : c));
  };

  const deleteMenuCategory = async (id) => {
    setMenuCategories(prev => prev.filter(c => c.id !== id));
    await apiCall(`/menu-categories/${id}`, { method: 'DELETE' });
  };

  // Vendor Category Actions
  const addVendorCategory = async (cat) => {
    const payload = { ...cat, id: cat.id || ('vc_' + Date.now()) };
    setVendorCategories(prev => [...prev, payload]);
    const res = await apiCall('/vendor-categories', { method: 'POST', body: JSON.stringify(payload) });
    if (res) setVendorCategories(prev => prev.map(c => c.id === payload.id ? res : c));
    return payload;
  };

  const updateVendorCategory = async (updated) => {
    setVendorCategories(prev => prev.map(c => c.id === updated.id ? updated : c));
    const res = await apiCall(`/vendor-categories/${updated.id}`, { method: 'PUT', body: JSON.stringify(updated) });
    if (res) setVendorCategories(prev => prev.map(c => c.id === updated.id ? res : c));
  };

  const deleteVendorCategory = async (id) => {
    setVendorCategories(prev => prev.filter(c => c.id !== id));
    await apiCall(`/vendor-categories/${id}`, { method: 'DELETE' });
  };

  // Labor Rate Master Actions
  const addLaborRate = async (lr) => {
    const payload = { ...lr, id: lr.id || lr._id || ('l_' + Date.now()), rate: Number(lr.rate) || 0 };
    setLaborRates(prev => [...prev, payload]);
    const res = await apiCall('/labor-rates', { method: 'POST', body: JSON.stringify(payload) });
    if (res) setLaborRates(prev => prev.map(r => (r.id || r._id) === payload.id ? res : r));
    return payload;
  };

  const updateLaborRate = async (updated) => {
    const targetId = updated.id || updated._id;
    const clean = { ...updated, id: targetId, rate: Number(updated.rate) || 0 };
    setLaborRates(prev => prev.map(r => (r.id || r._id) === targetId ? clean : r));
    const res = await apiCall(`/labor-rates/${encodeURIComponent(targetId)}`, { method: 'PUT', body: JSON.stringify(clean) });
    if (res) setLaborRates(prev => prev.map(r => (r.id || r._id) === targetId ? res : r));
  };

  const deleteLaborRate = async (id) => {
    setLaborRates(prev => prev.filter(r => (r.id || r._id) !== id));
    await apiCall(`/labor-rates/${encodeURIComponent(id)}`, { method: 'DELETE' });
  };

  // Labour Category Actions
  const addLabourCategory = async (cat) => {
    const payload = { ...cat, id: cat.id || ('lc_' + Date.now()) };
    setLabourCategories(prev => [...prev, payload]);
    const res = await apiCall('/labour-categories', { method: 'POST', body: JSON.stringify(payload) });
    if (res) setLabourCategories(prev => prev.map(c => c.id === payload.id ? res : c));
    // Auto-create/sync master rate entry if defaultRate provided
    if (cat.defaultRate !== undefined && Number(cat.defaultRate) > 0) {
      const exists = laborRates.find(r => String(r.type || '').toLowerCase() === String(cat.name || '').trim().toLowerCase());
      if (!exists) {
        await addLaborRate({ type: cat.name.trim(), rate: Number(cat.defaultRate) });
      }
    }
    return payload;
  };

  const updateLabourCategory = async (updated) => {
    setLabourCategories(prev => prev.map(c => c.id === updated.id ? updated : c));
    const res = await apiCall(`/labour-categories/${updated.id}`, { method: 'PUT', body: JSON.stringify(updated) });
    if (res) setLabourCategories(prev => prev.map(c => c.id === updated.id ? res : c));
  };

  const deleteLabourCategory = async (id) => {
    setLabourCategories(prev => prev.filter(c => c.id !== id));
    await apiCall(`/labour-categories/${id}`, { method: 'DELETE' });
  };

  const applyAttendanceToEventAllocations = (logs) => {
    if (!Array.isArray(logs) || logs.length === 0) return;
    setEvents(prevEvents => (prevEvents || []).map(ev => {
      const matchingLogs = logs.filter(l => l.eventId && String(l.eventId) === String(ev.id || ev._id));
      if (matchingLogs.length === 0 || !Array.isArray(ev.laborAllocations)) return ev;
      let changed = false;
      const nextAllocs = ev.laborAllocations.map(alloc => {
        if (!alloc.workerId) return alloc;
        const matched = matchingLogs.find(l =>
          String(l.workerId) === String(alloc.workerId) &&
          (!alloc.shiftDate || !l.date || alloc.shiftDate === l.date)
        );
        if (matched && alloc.attendanceStatus !== matched.status) {
          changed = true;
          return { ...alloc, attendanceStatus: matched.status || 'Present' };
        }
        return alloc;
      });
      return changed ? { ...ev, laborAllocations: nextAllocs } : ev;
    }));
  };

  // Labour Attendance Actions
  const addLabourAttendance = async (log) => {
    const payload = { ...log, id: log.id || ('att_' + Date.now()) };
    setLabourAttendance(prev => [...prev, payload]);
    applyAttendanceToEventAllocations([payload]);
    const res = await apiCall('/labour-attendance', { method: 'POST', body: JSON.stringify(payload) });
    if (res) setLabourAttendance(prev => prev.map(a => a.id === payload.id ? res : a));
    return payload;
  };

  const updateLabourAttendance = async (updated) => {
    setLabourAttendance(prev => prev.map(a => a.id === updated.id ? updated : a));
    applyAttendanceToEventAllocations([updated]);
    const res = await apiCall(`/labour-attendance/${updated.id}`, { method: 'PUT', body: JSON.stringify(updated) });
    if (res) setLabourAttendance(prev => prev.map(a => a.id === updated.id ? res : a));
  };

  const deleteLabourAttendance = async (id) => {
    setLabourAttendance(prev => prev.filter(a => a.id !== id));
    await apiCall(`/labour-attendance/${id}`, { method: 'DELETE' });
  };

  const batchAddLabourAttendance = async (records) => {
    if (!records || !records.length) return [];
    const formatted = records.map((r, idx) => ({
      ...r,
      id: r.id || `att_${Date.now()}_${idx}`
    }));
    setLabourAttendance(prev => [...prev, ...formatted]);
    applyAttendanceToEventAllocations(formatted);
    const res = await apiCall('/labour-attendance/batch', {
      method: 'POST',
      body: JSON.stringify({ attendanceList: formatted })
    });
    if (res?.success && Array.isArray(res?.data)) {
      setLabourAttendance(prev => {
        const idSet = new Set(formatted.map(f => f.id));
        const filtered = prev.filter(p => !idSet.has(p.id));
        return [...filtered, ...res.data];
      });
    }
    return formatted;
  };

  // Event actions
  const createEvent = async (eventDetails) => {
    const year = new Date().getFullYear();
    
    // Scan all existing events (in memory and localStorage) to calculate guaranteed safe next ID
    let maxNum = 0;
    const allKnown = [...events];
    try {
      const cached = JSON.parse(localStorage.getItem('cater_events') || '[]');
      if (Array.isArray(cached)) allKnown.push(...cached);
    } catch (e) {}

    allKnown.forEach(e => {
      if (e?.id && typeof e.id === 'string' && e.id.startsWith(`EV-${year}-`)) {
        const parts = e.id.split('-');
        const n = parseInt(parts[2], 10);
        if (!isNaN(n) && n > maxNum) maxNum = n;
      }
    });

    const nextNum = maxNum + 1;
    const newId = `EV-${year}-${String(nextNum).padStart(3, '0')}`;

    // Remove from deletedEventIds tombstone if it was ever marked previously
    setDeletedEventIds(prev => {
      if (prev.has(newId)) {
        const next = new Set(prev);
        next.delete(newId);
        try { localStorage.setItem('cater_deleted_event_ids', JSON.stringify(Array.from(next))); } catch (e) {}
        return next;
      }
      return prev;
    });

    const primaryDate = eventDetails.date || (eventDetails.dates && eventDetails.dates[0]) || new Date().toISOString().split('T')[0];
    const eventDates = eventDetails.dates && eventDetails.dates.length > 0 
      ? eventDetails.dates 
      : [primaryDate];

    let resolvedEventType = eventDetails.eventType || 'Wedding Reception';
    if (resolvedEventType === 'Micro Home Event') resolvedEventType = 'Micro Event';

    if (resolvedEventType === 'Micro Event') {
      const subFuncs = eventDetails.subFunctions || [];
      if (subFuncs.length > 0) {
        const invalidPax = subFuncs.some(sf => {
          const count = parseInt(sf.guestCount, 10);
          return isNaN(count) || count < 50 || count > 100;
        });
        if (invalidPax) {
          throw new Error('Micro Event must have between 50 and 100 Pax (guests).');
        }
      }
    }

    const newEvent = {
      id: newId,
      customer: {
        name: (eventDetails.customer?.name || '').trim() || 'Client',
        phone: (eventDetails.customer?.phone || '').trim(),
        email: (eventDetails.customer?.email || '').trim()
      },
      eventType: resolvedEventType,
      createdBy: currentUser || currentRole || 'admin',
      createdByName: (users.find(u => u.id?.toLowerCase() === (currentUser || '').toLowerCase())?.name) || currentUser || currentRole || 'Admin',
      salesExecutive: (users.find(u => u.id?.toLowerCase() === (currentUser || '').toLowerCase())?.name) || currentUser || currentRole || 'Admin',
      createdAt: new Date().toISOString(),
      updatedBy: currentUser || currentRole || 'admin',
      updatedByName: (users.find(u => u.id?.toLowerCase() === (currentUser || '').toLowerCase())?.name) || currentUser || currentRole || 'Admin',
      updatedAt: new Date().toISOString(),
      venueId: eventDetails.venueId || '',
      venueName: eventDetails.venueName || (venues.find(v => v.id === eventDetails.venueId)?.name || (eventDetails.venueId || '')),
      venue: eventDetails.venue || eventDetails.venueName || (venues.find(v => v.id === eventDetails.venueId)?.name || (eventDetails.venueId || '')),
      instructions: eventDetails.instructions || eventDetails.billing?.instructions || '',
      date: primaryDate,
      dates: eventDates,
      status: eventDetails.status || 'Inquiry',
      reminders: eventDetails.reminders || [],
      subFunctions: (eventDetails.subFunctions || []).map((sf, idx) => {
        const sfId = sf.id || `sf-${Date.now()}-${Math.random().toString(36).substring(2, 7)}-${idx}`;
        const sfPrice = (sf.pricePerPlate !== undefined && sf.pricePerPlate !== null && sf.pricePerPlate !== '' && !isNaN(Number(sf.pricePerPlate)))
          ? Number(sf.pricePerPlate)
          : (eventDetails.pricePerPlate ? Number(eventDetails.pricePerPlate) : undefined);
        return {
          id: sfId,
          name: (sf.name && sf.name.trim()) ? sf.name.trim() : `${eventDetails.eventType || 'Main'} Function`,
          date: sf.date || primaryDate,
          startTime: sf.startTime || sf.time || '',
          endTime: sf.endTime || '',
          time: sf.startTime || sf.time || '',
          guestCount: Math.max(1, parseInt(sf.guestCount, 10) || 100),
          pricePerPlate: sfPrice,
          menuItems: sf.menuItems || [],
          clientNotes: sf.clientNotes || sf.instructions || '',
          instructions: sf.instructions || sf.clientNotes || ''
        };
      }),
      addons: (eventDetails.addons || []).map((ad, idx) => ({
        id: ad.id || `addon-${Date.now()}-${idx}`,
        category: ad.category || 'Welcome Drinks & Starters',
        name: ad.name || ad.item || '',
        item: ad.item || ad.name || '',
        quantity: Number(ad.quantity || ad.pax || 0),
        pax: Number(ad.pax || ad.quantity || 0),
        useEventPax: !!ad.useEventPax,
        appliesTo: ad.appliesTo || 'All Event',
        subFunctionId: ad.subFunctionId || '',
        subFunctionName: ad.subFunctionName || ad.appliesTo || 'All Event',
        rate: Number(ad.rate || ad.price || 0),
        price: Number(ad.price || ad.rate || 0),
        notes: ad.notes || ''
      })),
      manualMaterials: eventDetails.manualMaterials || [],
      transport: eventDetails.transport || {
        vehicles: [],
        porters: [],
        totalTransportCost: 0
      },
      execution: {
        teamRoutes: {},
        dishStatuses: {},
        costs: {
          rawMaterialsCost: 0,
          laborCost: 0,
          transportCost: 0,
          venueRent: 0,
          otherExpenses: 0
        }
      },
      laborAllocations: [],
      billing: {
        pricePerPlate: (eventDetails.pricePerPlate !== undefined && eventDetails.pricePerPlate !== '') ? Number(eventDetails.pricePerPlate) : (eventDetails.billing?.pricePerPlate !== undefined ? Number(eventDetails.billing.pricePerPlate) : undefined),
        taxType: eventDetails.billing?.taxType || 'GST',
        isInterState: !!eventDetails.billing?.isInterState,
        subtotal: 0,
        taxRate: eventDetails.billing?.taxType === 'NON_GST' ? 0 : (eventDetails.billing?.taxRate !== undefined && !isNaN(eventDetails.billing.taxRate) ? parseFloat(eventDetails.billing.taxRate) : (companyProfile?.defaultTaxRate || 0)),
        taxAmount: 0,
        totalAmount: 0,
        advancePaid: 0,
        balanceDue: 0,
        status: 'Unpaid',
        instructions: eventDetails.billing?.instructions || eventDetails.instructions || '',
        ...(eventDetails.billing || {})
      }
    };

    recalculateEventFinances(newEvent);

    // Optimistic local state update
    setEvents(prev => {
      const filtered = prev.filter(e => e.id !== newEvent.id);
      return [...filtered, newEvent];
    });

    // Save immediately to localStorage
    try {
      const stored = JSON.parse(localStorage.getItem('cater_events') || '[]');
      const filtered = Array.isArray(stored) ? stored.filter(e => e.id !== newEvent.id) : [];
      localStorage.setItem('cater_events', JSON.stringify([...filtered, newEvent]));
    } catch (e) {}

    // Background sync to MongoDB API
    try {
      const res = await apiCall('/events', { method: 'POST', body: JSON.stringify(newEvent) });
      if (res && (res.id || res._id)) {
        const canonicalId = res.id || res._id;
        const canonicalRecord = { ...res, id: canonicalId, _id: canonicalId };
        setEvents(prev => prev.map(e => (e.id === newId || e.id === canonicalId || e._id === canonicalId) ? canonicalRecord : e));
        return canonicalId;
      }
    } catch (err) {
      console.warn('Background event sync error:', err);
    }
    return newId;
  };

  const updateEvent = async (updatedEvent) => {
    if (updatedEvent.eventType === 'Micro Home Event') {
      updatedEvent.eventType = 'Micro Event';
    }
    if (updatedEvent.eventType === 'Micro Event') {
      const subFuncs = updatedEvent.subFunctions || [];
      if (subFuncs.length > 0) {
        const invalidPax = subFuncs.some(sf => {
          const count = parseInt(sf.guestCount, 10);
          return isNaN(count) || count < 50 || count > 100;
        });
        if (invalidPax) {
          throw new Error('Micro Event must have between 50 and 100 Pax (guests).');
        }
      }
    }

    // Preserve existing creator identity strictly
    const prev = events.find(e => String(e.id || e._id) === String(updatedEvent.id || updatedEvent._id));
    if (prev) {
      updatedEvent.createdBy = prev.createdBy || updatedEvent.createdBy || 'Not recorded';
      updatedEvent.createdByName = prev.createdByName || prev.salesExecutive || updatedEvent.createdByName || 'Not recorded';
      updatedEvent.salesExecutive = prev.salesExecutive || prev.createdByName || updatedEvent.salesExecutive || 'Not recorded';
      updatedEvent.createdAt = prev.createdAt || updatedEvent.createdAt;
    }
    const currentUserName = (users.find(u => u.id?.toLowerCase() === (currentUser || '').toLowerCase())?.name) || currentUser || currentRole || 'Admin';
    updatedEvent.updatedBy = currentUser || currentRole || 'admin';
    updatedEvent.updatedByName = currentUserName;
    updatedEvent.updatedAt = new Date().toISOString();
    updatedEvent.lastModifiedBy = currentUser || currentRole || 'admin';
    updatedEvent.lastModifiedByName = currentUserName;

    // Ensure subFunctions maintain their IDs, independent timings, PAX, and pricePerPlate
    if (Array.isArray(updatedEvent.subFunctions)) {
      updatedEvent.subFunctions = updatedEvent.subFunctions.map((sf, idx) => ({
        ...sf,
        id: sf.id || `sf-${Date.now()}-${Math.random().toString(36).substring(2, 7)}-${idx}`,
        guestCount: Math.max(1, parseInt(sf.guestCount, 10) || 100),
        startTime: sf.startTime || sf.time || '',
        endTime: sf.endTime || '',
        time: sf.startTime || sf.time || '',
        pricePerPlate: (sf.pricePerPlate !== undefined && sf.pricePerPlate !== null && sf.pricePerPlate !== '' && !isNaN(Number(sf.pricePerPlate)))
          ? Number(sf.pricePerPlate)
          : undefined
      }));
    }

    if (updatedEvent.addons !== undefined) {
      updatedEvent.addons = (updatedEvent.addons || []).map((ad, idx) => ({
        id: ad.id || `addon-${Date.now()}-${idx}`,
        category: ad.category || 'Welcome Drinks & Starters',
        name: ad.name || ad.item || '',
        item: ad.item || ad.name || '',
        quantity: Number(ad.quantity || ad.pax || 0),
        pax: Number(ad.pax || ad.quantity || 0),
        useEventPax: !!ad.useEventPax,
        appliesTo: ad.appliesTo || 'All Event',
        subFunctionId: ad.subFunctionId || '',
        subFunctionName: ad.subFunctionName || ad.appliesTo || 'All Event',
        rate: Number(ad.rate || ad.price || 0),
        price: Number(ad.price || ad.rate || 0),
        notes: ad.notes || ''
      }));
    } else if (prev && prev.addons) {
      updatedEvent.addons = prev.addons;
    }

    recalculateEventFinances(updatedEvent);
    const targetId = String(updatedEvent.id || updatedEvent._id || '');
    // Optimistic update
    setEvents(prev => prev.map(e => (String(e.id || e._id) === targetId) ? updatedEvent : e));
    try {
      const stored = JSON.parse(localStorage.getItem('cater_events') || '[]');
      if (Array.isArray(stored)) {
        localStorage.setItem('cater_events', JSON.stringify(stored.map(e => (String(e.id || e._id) === targetId) ? updatedEvent : e)));
      }
    } catch (e) {}
    try {
      const res = await apiCall(`/events/${encodeURIComponent(targetId)}`, { method: 'PUT', body: JSON.stringify(updatedEvent) });
      if (res) {
        setEvents(prev => prev.map(e => (String(e.id || e._id) === targetId) ? res : e));
      }
      return res; // null when the server did not confirm the save
    } catch (err) {
      console.warn('Background updateEvent sync error:', err);
      return null;
    }
  };

  const savePaxDetails = async (eventId, subFunctionId, newGuestCount, pricePerPlate, extraFields = {}) => {
    if (!eventId) throw new Error('Event ID is required to save Pax');
    const paxNum = parseInt(newGuestCount, 10);
    if (isNaN(paxNum) || paxNum <= 0) {
      throw new Error('Guest count (Pax) must be a positive number');
    }

    const currentEvent = events.find(e => String(e.id || e._id) === String(eventId));
    if (!currentEvent) throw new Error('Event not found');

    if (currentEvent.eventType === 'Micro Event' || currentEvent.eventType === 'Micro Home Event') {
      if (paxNum < 50 || paxNum > 100) {
        throw new Error('Micro Event must have between 50 and 100 Pax (guests).');
      }
    }

    const servingStyleVal = extraFields?.servingType || extraFields?.serviceStyle;

    // Clone event and update designated session headcount without touching menuItems or instructions
    const updatedEvent = {
      ...currentEvent,
      subFunctions: (currentEvent.subFunctions || []).map(sf => {
        if (sf.id === subFunctionId || (!subFunctionId && currentEvent.subFunctions[0]?.id === sf.id)) {
          return {
            ...sf,
            guestCount: paxNum,
            ...(pricePerPlate !== undefined && !isNaN(Number(pricePerPlate)) ? { pricePerPlate: Number(pricePerPlate) } : {}),
            ...(extraFields?.date ? { date: extraFields.date } : {}),
            ...(servingStyleVal ? { servingType: servingStyleVal, serviceStyle: servingStyleVal } : {}),
            ...(extraFields?.startTime ? { startTime: extraFields.startTime, time: extraFields.startTime } : {}),
            ...(extraFields?.endTime ? { endTime: extraFields.endTime } : {})
          };
        }
        return sf;
      })
    };

    if (extraFields?.date && (!updatedEvent.date || updatedEvent.subFunctions.length === 1)) {
      updatedEvent.date = extraFields.date;
    }

    // Recompute total guestCount
    if (Array.isArray(updatedEvent.subFunctions) && updatedEvent.subFunctions.length > 0) {
      updatedEvent.guestCount = updatedEvent.subFunctions.reduce((sum, sf) => sum + (Number(sf.guestCount) || 0), 0);
    } else {
      updatedEvent.guestCount = paxNum;
    }

    recalculateEventFinances(updatedEvent);

    // Optimistic state and localStorage update
    const targetId = String(eventId);
    setEvents(prev => prev.map(e => (String(e.id || e._id) === targetId) ? updatedEvent : e));
    try {
      const stored = JSON.parse(localStorage.getItem('cater_events') || '[]');
      if (Array.isArray(stored)) {
        localStorage.setItem('cater_events', JSON.stringify(stored.map(e => (String(e.id || e._id) === targetId) ? updatedEvent : e)));
      }
    } catch (e) {}

    // Call dedicated Pax endpoint
    try {
      const res = await apiCall(`/events/${encodeURIComponent(targetId)}/pax`, {
        method: 'PUT',
        body: JSON.stringify({ subFunctionId, guestCount: paxNum, pricePerPlate, ...(extraFields || {}) }),
        returnErrorResponse: true
      });
      if (res && !res.__httpError) {
        setEvents(prev => prev.map(e => (String(e.id || e._id) === targetId) ? res : e));
        return res;
      }
      // If dedicated endpoint had error or 404, fallback to standard event update
      if (res && res.__httpError) {
        const fallbackRes = await apiCall(`/events/${encodeURIComponent(targetId)}`, {
          method: 'PUT',
          body: JSON.stringify(updatedEvent)
        });
        if (fallbackRes) {
          setEvents(prev => prev.map(e => (String(e.id || e._id) === targetId) ? fallbackRes : e));
          return fallbackRes;
        }
      }
    } catch (err) {
      console.warn('Dedicated Pax sync notice:', err);
    }

    return updatedEvent;
  };

  const saveEventLaborAllocations = async (eventId, nextAllocations) => {
    if (!eventId) throw new Error('Event ID is required');
    const targetId = String(eventId);
    const currentEv = events.find(e => String(e.id || e._id) === targetId);
    if (!currentEv) throw new Error('Event not found');

    // Duplicate prevention on same event + shiftDate + shiftName
    const seenKeys = new Set();
    for (const alloc of nextAllocations) {
      if (alloc && alloc.workerId && alloc.status !== 'Cancelled') {
        const key = `${alloc.workerId}__${alloc.shiftDate || currentEv.date || ''}__${String(alloc.shiftName || 'Full Day').trim().toLowerCase()}`;
        if (seenKeys.has(key)) {
          throw new Error(`Duplicate allocation blocked: ${alloc.workerName || alloc.workerId} is already assigned to this event and shift (${alloc.shiftName || 'Full Day'}).`);
        }
        seenKeys.add(key);
      }
    }

    const updatedEvent = {
      ...currentEv,
      laborAllocations: nextAllocations
    };
    recalculateEventFinances(updatedEvent);

    // Compute updated events list and sync worker availability statuses
    const updatedEventsList = events.map(e => (String(e.id || e._id) === targetId) ? updatedEvent : e);
    setEvents(updatedEventsList);
    try {
      const stored = JSON.parse(localStorage.getItem('cater_events') || '[]');
      if (Array.isArray(stored)) {
        localStorage.setItem('cater_events', JSON.stringify(stored.map(e => (String(e.id || e._id) === targetId) ? updatedEvent : e)));
      }
    } catch (e) {}

    const allocatedWorkerIds = new Set();
    updatedEventsList.forEach(ev => {
      if (ev.status === 'Cancelled') return;
      (ev.laborAllocations || []).forEach(a => {
        if (a && a.workerId && a.status !== 'Cancelled') {
          allocatedWorkerIds.add(String(a.workerId));
        }
      });
    });

    setLabourWorkers(prev => prev.map(w => {
      const isLeaveOrInactive = w.status === 'On Leave' || w.status === 'Inactive';
      return {
        ...w,
        allocationStatus: isLeaveOrInactive ? w.status : (allocatedWorkerIds.has(String(w.id || w._id)) ? 'Allocated' : 'Available')
      };
    }));

    try {
      const res = await apiCall(`/events/${encodeURIComponent(targetId)}/labor-allocations`, {
        method: 'PUT',
        body: JSON.stringify({ laborAllocations: nextAllocations }),
        returnErrorResponse: true
      });
      if (res && !res.__httpError) {
        setEvents(prev => prev.map(e => (String(e.id || e._id) === targetId) ? res : e));
        return res;
      }
      if (res && res.__httpError) {
        if (res.error && res.error.includes('Duplicate')) {
          throw new Error(res.error);
        }
        const fallback = await apiCall(`/events/${encodeURIComponent(targetId)}`, {
          method: 'PUT',
          body: JSON.stringify(updatedEvent)
        });
        if (fallback) {
          setEvents(prev => prev.map(e => (String(e.id || e._id) === targetId) ? fallback : e));
          return fallback;
        }
      }
    } catch (err) {
      if (err?.message?.includes('Duplicate')) throw err;
      console.warn('Labor allocation backend sync warning:', err);
    }

    return updatedEvent;
  };

  const deleteEvent = async (id) => {
    if (!id) return false;
    const cleanId = String(id).trim();

    // 1. Mark in tombstone set so polling or focus sync NEVER resurrects it
    recordDeletedEventId(cleanId);

    // 2. Immediately remove from React state (optimistic)
    setEvents(prev => (prev || []).filter(e => e && e.id !== cleanId && e._id !== cleanId));

    // 3. Remove from localStorage
    try {
      const stored = JSON.parse(localStorage.getItem('cater_events') || '[]');
      if (Array.isArray(stored)) {
        localStorage.setItem('cater_events', JSON.stringify(stored.filter(e => e && e.id !== cleanId && e._id !== cleanId)));
      }
    } catch (e) {}

    // 4. Send DELETE request to backend
    try {
      await apiCall(`/events/${encodeURIComponent(cleanId)}`, { method: 'DELETE' });
    } catch (err) {
      console.warn('Background deleteEvent error:', err);
    }
    return true;
  };

  const deduplicateEvents = async () => {
    try {
      await apiCall('/events/deduplicate', { method: 'POST' });
    } catch (e) {}
    setEvents(prev => {
      const seen = new Map();
      const unique = [];
      (prev || []).forEach(e => {
        const key = `${(e.customer?.name || '').trim().toLowerCase()}|${(e.customer?.phone || '').trim()}|${(e.date || '').trim()}|${(e.eventType || '').trim().toLowerCase()}`;
        if (!seen.has(key)) {
          seen.set(key, true);
          unique.push(e);
        }
      });
      try { localStorage.setItem('cater_events', JSON.stringify(unique)); } catch (err) {}
      return unique;
    });
  };

  // Algorithmic Raw Material Requirements Calculation with 5% standard kitchen wastage buffer
  const calculateEventRawMaterials = (event) => {
    if (!event || !event.subFunctions) return [];

    const requirements = {};

    event.subFunctions.forEach(sub => {
      const guestCount = parseInt(sub.guestCount, 10) || 0;
      if (guestCount <= 0) return;

      (sub.menuItems || []).forEach(dishId => {
        const dish = dishes.find(d => d.id === dishId);
        if (!dish || !dish.recipe) return;

        dish.recipe.forEach(recipeItem => {
          const matId = recipeItem.materialId;
          const qtyPerPlate = parseFloat(recipeItem.quantity) || 0;
          if (qtyPerPlate <= 0) return;

          const totalForDish = qtyPerPlate * guestCount;
          requirements[matId] = (requirements[matId] || 0) + totalForDish;
        });
      });
    });

    return Object.keys(requirements).map(matId => {
      const material = rawMaterials.find(rm => rm.id === matId);
      if (!material) return null;

      const baseQty = requirements[matId];
      // 5% standard kitchen wastage buffer
      const wastageBufferQty = baseQty * 0.05;
      const requiredQty = baseQty + wastageBufferQty;
      const costPerUnit = parseFloat(material.costPerUnit) || 0;
      const totalCost = requiredQty * costPerUnit;
      const matchedSupplier = suppliers.find(s => s.category === material.category) || suppliers[0];

      return {
        materialId: matId,
        name: material.name,
        category: material.category,
        unit: material.unit,
        costPerUnit: costPerUnit,
        baseQty: parseFloat(baseQty.toFixed(2)),
        wastageBufferQty: parseFloat(wastageBufferQty.toFixed(2)),
        wastagePercent: 5.0,
        requiredQty: parseFloat(requiredQty.toFixed(2)),
        totalCost: parseFloat(totalCost.toFixed(2)),
        supplier: matchedSupplier
      };
    }).filter(Boolean);
  };

  // Recalculates all costs & totals of an event dynamically
  const recalculateEventFinances = (event) => {
    if (!event) return;
    const subFunctions = Array.isArray(event.subFunctions) ? event.subFunctions : [];
    let rawMaterialsCost = (event.manualMaterials || []).reduce((sum, item) => sum + (item.totalCost || 0), 0);
    if ((!event.manualMaterials || event.manualMaterials.length === 0) && subFunctions.length > 0) {
      const autoMats = calculateEventRawMaterials(event);
      if (autoMats.length > 0) {
        rawMaterialsCost = autoMats.reduce((sum, item) => sum + (item.totalCost || 0), 0);
      }
    }

    const laborCost = (event.laborAllocations || []).reduce((sum, alloc) => {
      if (alloc.status === 'Cancelled') return sum;
      return sum + (parseFloat(alloc.totalPayout) || 0);
    }, 0);

    // Transport calculation (Vehicles + Porters)
    const vehicleCost = (event.transport?.vehicles || []).reduce((sum, v) => sum + (parseFloat(v.totalCost) || 0), 0);
    const porterCost = (event.transport?.porters || []).reduce((sum, p) => sum + (parseFloat(p.totalCost) || 0), 0);
    const transportCost = vehicleCost + porterCost;
    if (!event.transport) {
      event.transport = { vehicles: [], porters: [], totalTransportCost: transportCost };
    } else {
      event.transport.totalTransportCost = parseFloat(transportCost.toFixed(2));
    }

    const venue = venues.find(v => v.id === event.venueId);
    const venueRent = venue ? venue.price : 0;

    const totalGuests = subFunctions.reduce((sum, sub) => sum + (parseInt(sub.guestCount, 10) || 0), 0);
    const defaultPlateRate = (event.billing?.pricePerPlate !== undefined && event.billing?.pricePerPlate !== '' && !isNaN(Number(event.billing.pricePerPlate)))
      ? parseFloat(event.billing.pricePerPlate)
      : (parseFloat(event.pricePerPlate) || 0);
    let subtotal = 0;
    if (subFunctions.length > 0) {
      subtotal = subFunctions.reduce((sum, sub) => {
        const sfGuests = parseInt(sub.guestCount, 10) || 0;
        const sfRate = (sub.pricePerPlate !== undefined && sub.pricePerPlate !== null && sub.pricePerPlate !== '' && !isNaN(Number(sub.pricePerPlate)))
          ? parseFloat(sub.pricePerPlate)
          : defaultPlateRate;
        return sum + (sfGuests * sfRate);
      }, 0);
    } else {
      subtotal = (parseInt(event.guestCount, 10) || totalGuests) * defaultPlateRate;
    }

    // Include Add-ons total in subtotal
    if (Array.isArray(event.addons) && event.addons.length > 0) {
      const addonsCost = event.addons.reduce((sum, ad) => {
        const qty = Number(ad.quantity !== undefined ? ad.quantity : ad.pax) || 0;
        const rate = Number(ad.rate || ad.price || 0);
        const rowTotal = (qty > 0 && rate > 0) ? (qty * rate) : (Number(ad.price || ad.rate) || 0);
        return sum + rowTotal;
      }, 0);
      subtotal += addonsCost;
    }

    // Automatic Commission Calculation
    // Formula: Commission Amount = Base Amount * Commission % / 100
    const commissionRate = Math.max(0, parseFloat(event.billing?.commissionRate) || 0);
    const commissionAmount = parseFloat(((subtotal * commissionRate) / 100).toFixed(2));

    const isNonGst = event.billing?.taxType === 'NON_GST';
    const taxRate = isNonGst ? 0 : (event.billing?.taxRate !== undefined && !isNaN(event.billing.taxRate) ? Math.max(0, parseFloat(event.billing.taxRate)) : 0);
    const taxAmount = isNonGst ? 0 : (subtotal * taxRate) / 100;
    const totalAmount = subtotal + taxAmount;
    
    const advancePaid = parseFloat(event.billing?.advancePaid) || 0;
    const balanceDue = Math.max(0, parseFloat((totalAmount - advancePaid).toFixed(2)));

    let paymentStatus = 'Unpaid';
    if (advancePaid >= totalAmount && totalAmount > 0) {
      paymentStatus = 'Fully Paid';
    } else if (advancePaid > 0) {
      paymentStatus = 'Partially Paid';
    }

    if (!event.execution) event.execution = {};
    event.execution.costs = {
      rawMaterialsCost: parseFloat(rawMaterialsCost.toFixed(2)),
      laborCost: parseFloat(laborCost.toFixed(2)),
      transportCost: parseFloat(transportCost.toFixed(2)),
      venueRent,
      commissionCost: commissionAmount,
      otherExpenses: event.execution.costs?.otherExpenses || 0
    };

    event.billing = {
      ...(event.billing || {}),
      taxType: isNonGst ? 'NON_GST' : (event.billing?.taxType || 'GST'),
      isInterState: !!event.billing?.isInterState,
      taxRate: isNonGst ? 0 : taxRate,
      subtotal: parseFloat(subtotal.toFixed(2)),
      commissionRate,
      commissionAmount,
      taxAmount: parseFloat(taxAmount.toFixed(2)),
      totalAmount: parseFloat(totalAmount.toFixed(2)),
      balanceDue: parseFloat(balanceDue.toFixed(2)),
      status: paymentStatus
    };
  };

  const refreshEventTotals = async (eventId) => {
    let updatedCloned = null;
    setEvents(prev => prev.map(e => {
      if (e.id === eventId) {
        const cloned = JSON.parse(JSON.stringify(e));
        recalculateEventFinances(cloned);
        updatedCloned = cloned;
        return cloned;
      }
      return e;
    }));

    if (updatedCloned) {
      try {
        await apiCall(`/events/${eventId}`, { method: 'PUT', body: JSON.stringify(updatedCloned) });
      } catch (e) { console.error(e); }
    }
  };

  const updateCompanyProfile = async (newProfile) => {
    setCompanyProfile(newProfile);
    try {
      await apiCall('/company-profile', { method: 'PUT', body: JSON.stringify(newProfile) });
    } catch (e) { console.error(e); }
  };

  const resetMasterDatabase = async () => {
    localStorage.setItem('cater_menu_categories', JSON.stringify(initialMenuCategories));
    localStorage.setItem('cater_vendor_categories', JSON.stringify(initialVendorCategories));
    localStorage.setItem('cater_labour_categories', JSON.stringify(initialLabourCategories));
    localStorage.setItem('cater_raw_materials', JSON.stringify(initialRawMaterials));
    localStorage.setItem('cater_labor_rates', JSON.stringify(initialLaborRates));
    // If dishes has live dishes (such as 1,075 dishes from MongoDB), preserve them!
    if (!dishes || dishes.length === 0) {
      localStorage.setItem('cater_dishes', JSON.stringify(initialDishes));
      setDishes(initialDishes);
    }
    setMenuCategories(initialMenuCategories);
    setVendorCategories(initialVendorCategories);
    setLabourCategories(initialLabourCategories);
    setRawMaterials(initialRawMaterials);
    setLaborRates(initialLaborRates);
    try {
      await apiCall('/seed', { method: 'POST' });
    } catch (e) {
      console.warn('Backend seed offline, local master reference state updated');
    }
  };

  const loadHistoricalEvents = async () => {
    try {
      const data = await apiCall('/historical-events');
      if (Array.isArray(data)) {
        setHistoricalEvents(data);
        try { localStorage.setItem('cater_historical_events', JSON.stringify(data)); } catch (e) {}
        return data;
      }
    } catch (e) {
      console.warn('Failed to load historical events:', e);
    }
    return historicalEvents;
  };

  const addHistoricalEvent = async (newEvent) => {
    const id = newEvent.id || newEvent._id || `hist_${Date.now()}`;
    const record = { ...newEvent, id, _id: id };
    setHistoricalEvents(prev => {
      const updated = [record, ...(prev || []).filter(e => (e.id || e._id) !== id)];
      try { localStorage.setItem('cater_historical_events', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });
    try {
      await apiCall('/historical-events', {
        method: 'POST',
        body: JSON.stringify(record)
      });
    } catch (e) {
      console.warn('Backend historical-events save error:', e);
    }
  };

  return (
    <AppContext.Provider value={{
      resetMasterDatabase,
      currentRole,
      currentUser,
      setCurrentRole,
      login,
      logout,
      users,
      addUser,
      updateUser,
      deleteUser,
      updateUserPassword,
      venues,
      addVenue,
      updateVenue,
      deleteVenue,
      rawMaterials,
      addRawMaterial,
      updateRawMaterial,
      deleteRawMaterial,
      linkSupplierToMaterial,
      unlinkSupplierFromMaterial,
      dishes,
      addDish,
      getNextDishNumber,
      updateDish,
      deleteDish,
      suppliers,
      addSupplier,
      updateSupplier,
      deleteSupplier,
      laborRates,
      setLaborRates,
      addLaborRate,
      updateLaborRate,
      deleteLaborRate,
      agencies,
      addAgency,
      updateAgency,
      deleteAgency,
      vessels,
      addVessel,
      updateVessel,
      deleteVessel,
      uploadCloudImage,
      deleteCloudImage,
      provisions,
      addProvision,
      updateProvision,
      deleteProvision,
      vegetables,
      addVegetable,
      updateVegetable,
      deleteVegetable,
      labourWorkers,
      addLabourWorker,
      updateLabourWorker,
      deleteLabourWorker,
      recordLabourAdvance,
      labourAttendance,
      addLabourAttendance,
      updateLabourAttendance,
      deleteLabourAttendance,
      batchAddLabourAttendance,
      menuCategories,
      masterMenuCategories,
      liveStationCategories,
      addMenuCategory,
      updateMenuCategory,
      deleteMenuCategory,
      vendorCategories: (Array.isArray(vendorCategories) && vendorCategories.length > 0) ? vendorCategories : initialVendorCategories,
      addVendorCategory,
      updateVendorCategory,
      deleteVendorCategory,
      labourCategories,
      addLabourCategory,
      updateLabourCategory,
      deleteLabourCategory,
      syncStatus,
      lastSyncedAt,
      triggerManualSync: () => loadData(false),
      events,
      createEvent,
      updateEvent,
      savePaxDetails,
      saveEventLaborAllocations,
      deleteEvent,
      deduplicateEvents,
      refreshEventTotals,
      calculateEventRawMaterials,
      companyProfile,
      setCompanyProfile: updateCompanyProfile,
      formatCurrency: (amt) => `${companyProfile?.currency || '₹'} ${Number(amt || 0).toLocaleString('en-IN')}`,
      apiCall,
      historicalEvents,
      loadHistoricalEvents,
      addHistoricalEvent,
      rbacMatrix,
      updateRolePermission,
      hasPermission,
      MODULES,
      ACCESS_LEVELS
    }}>
      {children}
    </AppContext.Provider>
  );
};

