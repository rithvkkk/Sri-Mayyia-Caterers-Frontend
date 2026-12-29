/**
 * Sri Mayyia Caterers - Master Menu Hierarchy & Ordering Engine
 * 
 * Provides a fixed, centrally managed menu ordering logic across ALL
 * menu PDFs (Executive, Festive Gold, Baleyele, Occasion Templates, Event Sheet)
 * and UI display boards.
 * 
 * Standard 18-Tier Hierarchy:
 *  1. Welcome Drinks
 *  2. Water & Beverages
 *  3. Soups
 *  4. Salads
 *  5. Starters
 *  6. Veg Starters
 *  7. Non-Veg Starters
 *  8. Main Course – Vegetarian
 *  9. Main Course – Non-Vegetarian
 * 10. Rice & Biryani
 * 11. Indian Breads
 * 12. Continental
 * 13. Chinese
 * 14. Accompaniments
 * 15. Desserts
 * 16. Ice Creams
 * 17. Tea & Coffee
 * 18. Special Items
 */

export const STANDARD_CATEGORY_ORDER = [
  'Welcome Drinks',
  'Water & Beverages',
  'Soups',
  'Salads',
  'Starters',
  'Veg Starters',
  'Non-Veg Starters',
  'Main Course – Vegetarian',
  'Main Course – Non-Vegetarian',
  'Rice & Biryani',
  'Indian Breads',
  'Continental',
  'Chinese',
  'Accompaniments',
  'Desserts',
  'Ice Creams',
  'Tea & Coffee',
  'Special Items'
];

/**
 * Maps any category string to its canonical hierarchy tier (1..18).
 * If a customCategoryOrder array is passed and matches, it takes precedence.
 */
export const getCategoryHierarchyRank = (categoryName, customCategoryOrder = []) => {
  if (!categoryName || typeof categoryName !== 'string') return 500;
  const raw = categoryName.trim();
  const lower = raw.toLowerCase();

  // 1. Manual user override order takes highest precedence
  if (Array.isArray(customCategoryOrder) && customCategoryOrder.length > 0) {
    const customIdx = customCategoryOrder.findIndex(
      c => c && c.trim().toLowerCase() === lower
    );
    if (customIdx !== -1) {
      return customIdx + 1; // 1-based index
    }
  }

  // 2. Direct exact matches against the 18 tiers
  const exactTierIdx = STANDARD_CATEGORY_ORDER.findIndex(
    tier => tier.toLowerCase() === lower
  );
  if (exactTierIdx !== -1) {
    return exactTierIdx + 1;
  }

  // 3. High-precision pattern & keyword matching

  // Tier 1: Welcome Drinks
  if (
    lower.includes('welcome') ||
    lower.includes('shell based') ||
    lower.includes('fresh fruit juice') ||
    lower.includes('panakam') ||
    lower.includes('neer moru') ||
    lower.includes('welcome drink')
  ) {
    return 1;
  }

  // Tier 2: Water & Beverages
  if (
    lower.includes('water') ||
    lower.includes('mocktail') ||
    lower.includes('smoothie') ||
    lower.includes('milkshake') ||
    lower.includes('lassi') ||
    lower.includes('soda bar') ||
    lower.includes('cold coffee') ||
    lower.includes('flavoured soda') ||
    lower.includes('beverage')
  ) {
    return 2;
  }

  // Tier 3: Soups
  if (
    lower.includes('soup') ||
    lower.includes('shorba') ||
    lower.includes('broth')
  ) {
    return 3;
  }

  // Tier 4: Salads
  if (
    lower.includes('salad') ||
    lower.includes('kosambari') ||
    lower.includes('crudite')
  ) {
    return 4;
  }

  // Tier 7: Non-Veg Starters
  if (
    (lower.includes('non-veg') || lower.includes('non veg') || lower.includes('chicken') || lower.includes('mutton') || lower.includes('fish') || lower.includes('prawn') || lower.includes('seafood')) &&
    (lower.includes('starter') || lower.includes('kebab') || lower.includes('tikka') || lower.includes('fry'))
  ) {
    return 7;
  }

  // Tier 6: Veg Starters
  if (
    (lower.includes('veg') || lower.includes('paneer') || lower.includes('gobi') || lower.includes('corn') || lower.includes('mushroom')) &&
    (lower.includes('starter') || lower.includes('tikki') || lower.includes('crispy'))
  ) {
    return 6;
  }

  // Tier 5: Starters & Savories
  if (
    lower.includes('starter') ||
    lower.includes('appetizer') ||
    lower.includes('finger food') ||
    lower.includes('pass around') ||
    lower.includes('chaat') ||
    lower.includes('chat') ||
    lower.includes('snack') ||
    lower.includes('tandoor')
  ) {
    return 5;
  }

  // Tier 9: Main Course – Non-Vegetarian
  if (
    (lower.includes('non-veg') || lower.includes('non veg') || lower.includes('chicken') || lower.includes('mutton') || lower.includes('fish') || lower.includes('egg') || lower.includes('prawn')) &&
    (lower.includes('curry') || lower.includes('gravy') || lower.includes('masala') || lower.includes('main') || lower.includes('korma'))
  ) {
    return 9;
  }

  // Tier 8: Main Course – Vegetarian
  if (
    lower.includes('main course') ||
    lower.includes('sambar') ||
    lower.includes('rasam') ||
    lower.includes('saaru') ||
    lower.includes('kootu') ||
    lower.includes('gravy') ||
    lower.includes('gravies') ||
    lower.includes('curry') ||
    lower.includes('curries') ||
    lower.includes('palya') ||
    lower.includes('pallya') ||
    lower.includes('dry veg') ||
    lower.includes('dal') ||
    lower.includes('paneer') ||
    lower.includes('subzi') ||
    lower.includes('sabzi') ||
    lower.includes('kofta') ||
    lower.includes('kurma')
  ) {
    return 8;
  }

  // Tier 10: Rice & Biryani
  if (
    lower.includes('rice') ||
    lower.includes('biryani') ||
    lower.includes('pulao') ||
    lower.includes('pulav') ||
    lower.includes('bath') ||
    lower.includes('bhat') ||
    lower.includes('bisibele') ||
    lower.includes('khichdi') ||
    lower.includes('vangibath')
  ) {
    return 10;
  }

  // Tier 11: Indian Breads & Tiffin
  if (
    lower.includes('bread') ||
    lower.includes('roti') ||
    lower.includes('naan') ||
    lower.includes('kulcha') ||
    lower.includes('paratha') ||
    lower.includes('chapati') ||
    lower.includes('poori') ||
    lower.includes('puri') ||
    lower.includes('dosa') ||
    lower.includes('idli') ||
    lower.includes('tiffin')
  ) {
    return 11;
  }

  // Tier 12: Continental
  if (
    lower.includes('continental') ||
    lower.includes('pasta') ||
    lower.includes('pizza') ||
    lower.includes('lasagna') ||
    lower.includes('gratin') ||
    lower.includes('bruschetta') ||
    lower.includes('italian') ||
    lower.includes('mexican') ||
    lower.includes('nacho') ||
    lower.includes('taco') ||
    lower.includes('sandwich') ||
    lower.includes('burger')
  ) {
    return 12;
  }

  // Tier 13: Chinese & Asian
  if (
    lower.includes('chinese') ||
    lower.includes('noodle') ||
    lower.includes('manchurian') ||
    lower.includes('dim sum') ||
    lower.includes('momo') ||
    lower.includes('ramen') ||
    lower.includes('spring roll') ||
    lower.includes('asian') ||
    lower.includes('oriental')
  ) {
    return 13;
  }

  // Tier 14: Accompaniments
  if (
    lower.includes('accompaniment') ||
    lower.includes('chutney') ||
    lower.includes('papad') ||
    lower.includes('sandige') ||
    lower.includes('pickle') ||
    lower.includes('achaar') ||
    lower.includes('gojju') ||
    lower.includes('thokku') ||
    lower.includes('podi') ||
    lower.includes('side') ||
    lower.includes('poriyal') ||
    lower.includes('raita') ||
    lower.includes('raitha')
  ) {
    return 14;
  }

  // Tier 16: Ice Creams
  if (
    lower.includes('ice cream') ||
    lower.includes('icecream') ||
    lower.includes('gelato') ||
    lower.includes('kulfi') ||
    lower.includes('sorbet') ||
    lower.includes('ice gola') ||
    lower.includes('sundae')
  ) {
    return 16;
  }

  // Tier 15: Desserts & Sweets
  if (
    lower.includes('dessert') ||
    lower.includes('sweet') ||
    lower.includes('payasam') ||
    lower.includes('kheer') ||
    lower.includes('holige') ||
    lower.includes('halwa') ||
    lower.includes('laddu') ||
    lower.includes('jamun') ||
    lower.includes('rasgulla') ||
    lower.includes('bengali') ||
    lower.includes('khoya') ||
    lower.includes('badam') ||
    lower.includes('cashew') ||
    lower.includes('petha') ||
    lower.includes('cake') ||
    lower.includes('cupcake') ||
    lower.includes('pastry') ||
    lower.includes('waffle') ||
    lower.includes('crepe') ||
    lower.includes('pudding') ||
    lower.includes('shrikhand')
  ) {
    return 15;
  }

  // Tier 17: Tea, Coffee & After-Meal
  if (
    lower.includes('tea') ||
    lower.includes('coffee') ||
    lower.includes('chai') ||
    lower.includes('hot beverage') ||
    lower.includes('paan') ||
    lower.includes('beeda') ||
    lower.includes('mouth freshener') ||
    lower.includes('after-meal') ||
    lower.includes('tambula') ||
    lower.includes('pan')
  ) {
    return 17;
  }

  // Regional main-course groups ("North Indian Specialties") are Tier 8, not "special" items served after paan
  if (lower.includes('north indian') || lower.includes('south indian')) {
    return 8;
  }

  // Tier 18: Special Items & Live Counters
  if (
    lower.includes('special') ||
    lower.includes('live counter') ||
    lower.includes('live station') ||
    lower.includes('counter') ||
    lower.includes('stall') ||
    lower.includes('signature') ||
    lower.includes('exclusive') ||
    lower.includes('other')
  ) {
    return 18;
  }

  // Logical fallback: place after accompaniments (14.5) before sweets & desserts
  return 14.5;
};

/**
 * Checks if a dish is non-vegetarian based on dietary specifications or name.
 */
export const isDishNonVeg = (dish) => {
  if (!dish) return false;
  const dietary = Array.isArray(dish.dietary) ? dish.dietary.join(' ').toLowerCase() : '';
  const name = (dish.name || '').toLowerCase();
  const cat = (dish.category || '').toLowerCase();
  const subCat = (dish.subCategory || '').toLowerCase();
  const combined = `${dietary} ${name} ${cat} ${subCat}`;

  if (combined.includes('non-veg') || combined.includes('non veg')) return true;
  if (combined.includes('chicken') || combined.includes('mutton') || combined.includes('fish') || combined.includes('prawn') || combined.includes('egg') || combined.includes('seafood') || combined.includes('meat')) return true;
  return false;
};

/**
 * Checks if a dish is flagged as Signature, Special or Chef's Choice.
 */
export const isDishSignatureOrSpecial = (dish) => {
  if (!dish) return false;
  const dietary = Array.isArray(dish.dietary) ? dish.dietary.join(' ').toLowerCase() : '';
  const name = (dish.name || '').toLowerCase();
  const combined = `${dietary} ${name}`;

  return (
    combined.includes('special signature') ||
    combined.includes('signature') ||
    combined.includes('chef special') ||
    combined.includes('royal signature')
  );
};

/**
 * Normalizes a list of dishes:
 * Resolves ID references against a catalog dishesList if dish is a raw ID string or object.
 */
export const resolveDishObjects = (rawItems = [], catalogDishes = []) => {
  if (!Array.isArray(rawItems)) return [];
  const catalogMap = new Map();
  (catalogDishes || []).forEach(d => {
    if (d && d.id) catalogMap.set(String(d.id), d);
    if (d && d._id) catalogMap.set(String(d._id), d);
  });

  const resolved = [];
  rawItems.forEach(item => {
    if (!item) return;
    if (typeof item === 'string') {
      const found = catalogMap.get(String(item));
      if (found) {
        resolved.push(found);
      } else {
        // Fallback placeholder object if dish ID is not in master catalog
        resolved.push({ id: item, name: item, category: 'Special Items' });
      }
    } else if (typeof item === 'object') {
      const id = item.dishId || item.id || item._id;
      const found = id ? catalogMap.get(String(id)) : null;
      if (found) {
        resolved.push({ ...found, ...item });
      } else if (item.name) {
        resolved.push(item);
      }
    }
  });

  return resolved;
};

/**
 * Subcategory comparison helper:
 * Keeps subcategories cleanly grouped in a logical serving sequence.
 */
export const compareSubcategories = (subA, subB) => {
  if (!subA && !subB) return 0;
  if (!subA) return 1;
  if (!subB) return -1;
  const a = String(subA).toLowerCase().trim();
  const b = String(subB).toLowerCase().trim();

  // Signature / Chef special subcategories first
  const aSig = a.includes('special') || a.includes('signature') || a.includes('traditional');
  const bSig = b.includes('special') || b.includes('signature') || b.includes('traditional');
  if (aSig && !bSig) return -1;
  if (!aSig && bSig) return 1;

  return a.localeCompare(b);
};

/**
 * Sorts an array of dishes based on the Master Hierarchy, Subcategory Grouping,
 * Veg/Non-Veg separation, and Priority Arrangement.
 * 
 * Options:
 *  - categoryOrder: array of category names for manual category reordering.
 *  - dishOrder: array of dish IDs for manual dish reordering.
 *  - preserveManualOrder: if true and dishOrder is present, honors exact manual order.
 */
export const sortMenuDishes = (dishes = [], options = {}) => {
  if (!Array.isArray(dishes) || dishes.length === 0) return [];

  const categoryOrder = options.categoryOrder || options.customCategoryOrder || [];
  const dishOrder = options.dishOrder || options.customDishOrder || [];
  const preserveManualOrder = options.preserveManualOrder !== undefined 
    ? options.preserveManualOrder 
    : (Array.isArray(dishOrder) && dishOrder.length > 0);

  // Build dishOrder lookup map for O(1) manual sequence lookups
  const dishOrderMap = new Map();
  if (Array.isArray(dishOrder)) {
    dishOrder.forEach((id, idx) => {
      if (id) dishOrderMap.set(String(id), idx);
    });
  }

  // Clone array to avoid mutating caller
  const items = [...dishes];

  return items.sort((dishA, dishB) => {
    const idA = String(dishA.id || dishA._id || '');
    const idB = String(dishB.id || dishB._id || '');

    // 1. If strict manual dish order is active and both dishes exist in dishOrderMap:
    if (preserveManualOrder && dishOrderMap.has(idA) && dishOrderMap.has(idB)) {
      return dishOrderMap.get(idA) - dishOrderMap.get(idB);
    }

    // 2. Category Hierarchy Comparison
    const catA = dishA.category || 'Special Items';
    const catB = dishB.category || 'Special Items';
    const rankA = getCategoryHierarchyRank(catA, categoryOrder);
    const rankB = getCategoryHierarchyRank(catB, categoryOrder);

    if (rankA !== rankB) {
      return rankA - rankB;
    }

    // If different category names share the same tier, sort category names alphabetically
    if (catA.toLowerCase().trim() !== catB.toLowerCase().trim()) {
      return catA.localeCompare(catB);
    }

    // 3. Subcategory Grouping (keep dishes with same subCategory together)
    const subCatA = dishA.subCategory || dishA.cuisine || '';
    const subCatB = dishB.subCategory || dishB.cuisine || '';
    if (subCatA.toLowerCase().trim() !== subCatB.toLowerCase().trim()) {
      return compareSubcategories(subCatA, subCatB);
    }

    // 4. Veg / Non-Veg separation (Never mix vegetarian and non-vegetarian items)
    const isNonVegA = isDishNonVeg(dishA) ? 1 : 0;
    const isNonVegB = isDishNonVeg(dishB) ? 1 : 0;
    if (isNonVegA !== isNonVegB) {
      return isNonVegA - isNonVegB; // Veg (0) appears before Non-Veg (1)
    }

    // 5. Signature & Special Dishes First
    const isSigA = isDishSignatureOrSpecial(dishA) ? 0 : 1;
    const isSigB = isDishSignatureOrSpecial(dishB) ? 0 : 1;
    if (isSigA !== isSigB) {
      return isSigA - isSigB; // Signature (0) appears before Regular (1)
    }

    // 6. Manual Dish Sequence if present in dishOrderMap
    if (dishOrderMap.has(idA) && dishOrderMap.has(idB)) {
      return dishOrderMap.get(idA) - dishOrderMap.get(idB);
    }
    if (dishOrderMap.has(idA)) return -1;
    if (dishOrderMap.has(idB)) return 1;

    // 7. Explicit displayOrder or priority property on dish
    const orderA = typeof dishA.displayOrder === 'number' ? dishA.displayOrder : (typeof dishA.priority === 'number' ? dishA.priority : 9999);
    const orderB = typeof dishB.displayOrder === 'number' ? dishB.displayOrder : (typeof dishB.priority === 'number' ? dishB.priority : 9999);
    if (orderA !== orderB) {
      return orderA - orderB;
    }

    // 8. Deterministic Fallback: Premium/higher priced items before basic items
    const priceA = Number(dishA.price) || 0;
    const priceB = Number(dishB.price) || 0;
    if (priceA !== priceB) {
      return priceB - priceA; // Higher price first
    }

    // 9. Stable name fallback
    return (dishA.name || '').localeCompare(dishB.name || '');
  });
};

/**
 * Groups dishes into structured, hierarchically sorted sections with sub-groups.
 * Used by all PDF templates and the menu planning screen.
 * 
 * Returns:
 * {
 *   sections: [
 *     {
 *       category: 'WELCOME DRINKS',
 *       rawCategory: 'Welcome Drinks',
 *       hierarchyRank: 1,
 *       items: [dish1, dish2],
 *       subGroups: [
 *         { subCategory: 'Fresh Fruit Juices', items: [dish1, dish2] }
 *       ]
 *     }
 *   ],
 *   orderedCategories: ['WELCOME DRINKS', ...],
 *   orderedDishes: [dish1, dish2, ...]
 * }
 */
export const getOrderedMenuSections = (dishes = [], options = {}) => {
  const categoryOrder = options.categoryOrder || options.customCategoryOrder || [];
  const dishOrder = options.dishOrder || options.customDishOrder || [];
  const menuHierarchy = Array.isArray(options.menuHierarchy) ? options.menuHierarchy : [];

  // Deduplicate incoming dishes cleanly by ID while preserving order
  const uniqueDishes = [];
  const inputSeenIds = new Set();
  const dishById = new Map();
  (Array.isArray(dishes) ? dishes : []).forEach(dish => {
    if (!dish) return;
    const id = String(dish.id || dish._id || '');
    if (id) {
      if (inputSeenIds.has(id)) return;
      inputSeenIds.add(id);
      dishById.set(id, dish);
    }
    uniqueDishes.push(dish);
  });

  // 1. If a saved explicit 3-level hierarchy exists, follow it strictly
  if (menuHierarchy.length > 0 && uniqueDishes.length > 0) {
    const usedIds = new Set();
    const sections = [];

    menuHierarchy.forEach((catNode, catIdx) => {
      if (!catNode || !catNode.category) return;
      const rawCat = String(catNode.category).trim();
      const upperCat = rawCat.toUpperCase();
      const subGroups = [];
      const subcategories = [];
      const catItems = [];

      const nodeSubs = Array.isArray(catNode.subcategories) ? catNode.subcategories : [];
      nodeSubs.forEach(subNode => {
        if (!subNode) return;
        const subTitle = String(subNode.title || subNode.subCategory || 'General Items').trim();
        const subDishes = [];
        (subNode.dishIds || []).forEach(rawId => {
          const idStr = String(rawId || '');
          if (!idStr || usedIds.has(idStr)) return;
          const matched = dishById.get(idStr);
          if (matched) {
            usedIds.add(idStr);
            subDishes.push(matched);
            catItems.push(matched);
          }
        });
        if (subDishes.length > 0) {
          const subObj = { title: subTitle, subCategory: subTitle, items: subDishes };
          subGroups.push(subObj);
          subcategories.push(subObj);
        }
      });

      // Also resolve any flat dishIds attached directly at category node level
      if (Array.isArray(catNode.dishIds) && catNode.dishIds.length > 0) {
        catNode.dishIds.forEach(rawId => {
          const idStr = String(rawId || '');
          if (!idStr || usedIds.has(idStr)) return;
          const matched = dishById.get(idStr);
          if (!matched) return;
          usedIds.add(idStr);
          catItems.push(matched);
          const subTitle = (matched.subCategory || matched.cuisine || 'General Items').trim();
          let targetSub = subGroups.find(s => s.title.toLowerCase() === subTitle.toLowerCase());
          if (!targetSub) {
            targetSub = { title: subTitle, subCategory: subTitle, items: [] };
            subGroups.push(targetSub);
            subcategories.push(targetSub);
          }
          targetSub.items.push(matched);
        });
      }

      if (catItems.length > 0) {
        sections.push({
          category: upperCat,
          rawCategory: rawCat,
          hierarchyRank: catIdx + 1,
          items: catItems,
          subGroups,
          subcategories
        });
      }
    });

    // Append any newly added dishes not yet present in saved menuHierarchy
    const remainingDishes = uniqueDishes.filter(d => {
      const id = String(d.id || d._id || '');
      return !id || !usedIds.has(id);
    });

    if (remainingDishes.length > 0) {
      const sortedRemaining = sortMenuDishes(remainingDishes, { categoryOrder, dishOrder });
      sortedRemaining.forEach(dish => {
        const rawCat = (dish.category || 'Special Items').trim();
        const upperCat = rawCat.toUpperCase();
        const subTitle = (dish.subCategory || dish.cuisine || 'General Items').trim();

        let targetSection = sections.find(s => s.category === upperCat);
        if (!targetSection) {
          targetSection = {
            category: upperCat,
            rawCategory: rawCat,
            hierarchyRank: sections.length + 1,
            items: [],
            subGroups: [],
            subcategories: []
          };
          sections.push(targetSection);
        }
        targetSection.items.push(dish);
        let targetSub = targetSection.subGroups.find(sg => sg.title.toLowerCase() === subTitle.toLowerCase());
        if (!targetSub) {
          targetSub = { title: subTitle, subCategory: subTitle, items: [] };
          targetSection.subGroups.push(targetSub);
          targetSection.subcategories.push(targetSub);
        }
        targetSub.items.push(dish);
      });
    }

    const orderedDishes = sections.flatMap(s => s.items);
    return {
      sections,
      orderedCategories: sections.map(s => s.category),
      orderedDishes
    };
  }

  // 2. Fallback to standard/categoryOrder/dishOrder sorting
  const sortedDishes = sortMenuDishes(uniqueDishes, {
    categoryOrder,
    dishOrder,
    preserveManualOrder: options.preserveManualOrder
  });

  // Group by category while preserving sorted category sequence
  const categoryMap = new Map();
  sortedDishes.forEach(dish => {
    const rawCat = (dish.category || 'Special Items').trim();
    // Key case-insensitively so "Soups" and "SOUPS" don't become two identical sections
    const catKey = rawCat.toUpperCase();
    if (!categoryMap.has(catKey)) {
      categoryMap.set(catKey, { rawCat, catDishes: [] });
    }
    categoryMap.get(catKey).catDishes.push(dish);
  });

  const sections = [];
  categoryMap.forEach(({ rawCat, catDishes }) => {
    // Group subcategories within this category
    const subMap = new Map();
    catDishes.forEach(d => {
      const subName = (d.subCategory || d.cuisine || 'General Items').trim();
      if (!subMap.has(subName)) {
        subMap.set(subName, []);
      }
      subMap.get(subName).push(d);
    });

    const subGroups = [];
    const subcategories = [];
    subMap.forEach((subDishes, subCategory) => {
      const subObj = {
        title: subCategory,
        subCategory,
        items: subDishes
      };
      subGroups.push(subObj);
      subcategories.push(subObj);
    });

    sections.push({
      category: rawCat.toUpperCase(),
      rawCategory: rawCat,
      hierarchyRank: getCategoryHierarchyRank(rawCat, categoryOrder),
      items: catDishes,
      subGroups,
      subcategories
    });
  });

  return {
    sections,
    orderedCategories: sections.map(s => s.category),
    orderedDishes: sortedDishes
  };
};
