const MONTH_NAMES = {
  january: 0,
  jan: 0,
  february: 1,
  feb: 1,
  march: 2,
  mar: 2,
  april: 3,
  apr: 3,
  may: 4,
  june: 5,
  jun: 5,
  july: 6,
  jul: 6,
  august: 7,
  aug: 7,
  september: 8,
  sep: 8,
  sept: 8,
  october: 9,
  oct: 9,
  november: 10,
  nov: 10,
  december: 11,
  dec: 11,
}
const CATEGORY_KEYWORDS = {
  Food: [
    'food',
    'restaurant',
    'grocery',
    'groceries',
    'eat',
    'eating',
    'dining',
    'lunch',
    'dinner',
    'breakfast',
    'meal',
    'snack',
    'burger',
    'pizza',
    'coffee',
    'cafe',
    'chai',
    'tea',
    'sweets',
    'dessert',
    'ice cream',
    'noodles',
    'pasta',
    'biryani',
    'zomato',
    'swiggy',
    'dominos',
    'mcdonalds',
    'kfc',
    'subway',
    'drinks',
    'juice',
    'water bottle',
    'tiffin',
    'canteen',
    'dhaba',
    'grocery store',
    'supermarket',
    'vegetables',
    'milk',
    'bread',
    'eggs',
    'fruits',
    'samosa',
    'idli',
    'dosa',
    'paratha',
    'sandwich',
    'maggi',
    'ramen',
  ],
  Travel: [
    'travel',
    'flight',
    'flights',
    'hotel',
    'hotels',
    'trip',
    'vacation',
    'holiday',
    'airbnb',
    'booking',
    'makemytrip',
    'goibibo',
    'yatra',
    'tourism',
    'tour',
    'oyo',
    'hostel',
    'resort',
    'beach',
    'hills',
    'railway',
    'train ticket',
    'bus ticket',
    'irctc',
  ],
  Transport: [
    'transport',
    'transportation',
    'taxi',
    'uber',
    'ola',
    'bus',
    'train',
    'metro',
    'petrol',
    'fuel',
    'gas',
    'auto',
    'rickshaw',
    'cab',
    'rapido',
    'bike',
    'toll',
    'parking',
    'vehicle',
    'commute',
    'rapido',
    'government bus',
    'ferry',
    'airport shuttle',
  ],
  Shopping: [
    'shop',
    'shopping',
    'mall',
    'store',
    'clothes',
    'clothing',
    'fashion',
    'purchase',
    'amazon',
    'flipkart',
    'myntra',
    'meesho',
    'snapdeal',
    'shirt',
    'dress',
    'shoes',
    'accessories',
    'cosmetics',
    'jewellery',
    'handbag',
    'watch',
    'gift shop',
    'book store',
    'stationery',
  ],
  Bills: [
    'bill',
    'bills',
    'electricity',
    'water',
    'internet',
    'utility',
    'utilities',
    'rent',
    'phone',
    'mobile',
    'broadband',
    'wifi',
    'gas bill',
    'recharge',
    'subscription',
    'netflix',
    'spotify',
    'prime',
    'isp',
    'maintenance',
    'society charges',
    'dth',
    'cable',
    'broadband bill',
  ],
  Entertainment: [
    'movie',
    'movies',
    'cinema',
    'game',
    'games',
    'entertainment',
    'concert',
    'show',
    'netflix',
    'spotify',
    'prime',
    'hotstar',
    'ott',
    'theatre',
    'amusement',
    'gaming',
    'bowling',
    'arcade',
    'pub',
    'bar',
    'club',
    'event',
    'ticket',
    'pvr',
    'inox',
  ],
  Healthcare: [
    'health',
    'healthcare',
    'medical',
    'doctor',
    'hospital',
    'medicine',
    'pharmacy',
    'clinic',
    'dentist',
    'gym',
    'fitness',
    'yoga',
    'tablet',
    'drugs',
    'prescription',
    'checkup',
    'vaccine',
    'blood test',
    'scan',
    'physiotherapy',
    'optician',
    'glasses',
    'contact lens',
  ],
  Education: [
    'education',
    'school',
    'college',
    'university',
    'course',
    'courses',
    'book',
    'books',
    'tuition',
    'class',
    'classes',
    'exam',
    'coaching',
    'udemy',
    'coursera',
    'fees',
    'workshop',
    'seminar',
    'training',
    'study material',
    'library',
    'notes',
    'pen drive',
    'stationery',
    'laptop for study',
  ],
  Other: [
    'miscellaneous',
    'misc',
    'other',
    'donation',
    'charity',
    'temple',
    'mosque',
    'church',
    'festival',
    'pooja',
    'celebration',
    'tips',
    'repair',
    'maintenance',
    'hardware',
    'furniture',
    'paint',
  ],
}
const STOP_WORDS = new Set([
  'show',
  'find',
  'list',
  'get',
  'fetch',
  'display',
  'search',
  'tell',
  'give',
  'what',
  'which',
  'expense',
  'expenses',
  'spending',
  'spent',
  'total',
  'amount',
  'count',
  'number',
  'times',
  'all',
  'my',
  'the',
  'a',
  'an',
  'and',
  'or',
  'but',
  'in',
  'on',
  'at',
  'to',
  'for',
  'of',
  'with',
  'by',
  'from',
  'up',
  'about',
  'into',
  'through',
  'during',
  'how',
  'many',
  'much',
  'did',
  'was',
  'were',
  'is',
  'are',
  'have',
  'had',
  'has',
  'do',
  'does',
  'last',
  'this',
  'year',
  'month',
  'week',
  'day',
  'today',
  'yesterday',
  'matching',
  'related',
  'regarding',
  'named',
  'called',
  'labeled',
  'description',
  'food',
  'travel',
  'transport',
  'shopping',
  'bills',
  'entertainment',
  'healthcare',
  'education',
  'restaurant',
  'grocery',
  'flight',
  'hotel',
  'taxi',
  'uber',
  'mall',
  'movie',
  'cinema',
  'doctor',
  'hospital',
  'paid',
  'buy',
  'bought',
  'purchase',
  'i',
  'me',
  'we',
  'us',
  'like',
  'named',
  'each',
  'per',
  'between',
  'versus',
  'vs',
  'compared',
  'compare',
  'against',
  'than',
  'then',
  'since',
  'after',
  'before',
  'during',
  'within',
  'outside',
  'above',
  'below',
  'under',
  'over',
])

// ─── Keyword Extractor ────────────────────────────────────────────────────────
function extractDescriptionKeywords(query) {
  const lq = query.toLowerCase().trim()
  let cleaned = lq
    .replace(/\b(last|this|next|current)\s+(month|week|year|quarter)\b/g, '')
    .replace(
      /\bjanuary|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec\b/g,
      '',
    )
    .replace(/\b20\d{2}\b/g, '')
    .replace(/\b(today|yesterday|now)\b/g, '')
    .replace(/[₹$,]/g, '')
    .replace(/[^\w\s]/g, ' ')

  return [
    ...new Set(
      cleaned
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length >= 3 && !STOP_WORDS.has(w) && !/^\d+$/.test(w)),
    ),
  ]
}

function parseNaturalLanguageQuery(query) {
  if (!query || typeof query !== 'string') throw new Error('Invalid query: must be a non-empty string')
  if (query.length > 500) throw new Error('Query too long: maximum 500 characters')

  const lowerQuery = query.toLowerCase().trim()
  const filters = {
    category: null,
    minAmount: null,
    maxAmount: null,
    timePeriod: null,
    startDate: null,
    endDate: null,
    descriptionKeywords: [],
    year: null,
    month: null,
  }

  try {
    const yearMatch = lowerQuery.match(/\b(20\d{2})\b/)
    if (yearMatch) {
      const year = parseInt(yearMatch[1])
      filters.year = year
      let monthFound = false
      for (const [monthName, monthIndex] of Object.entries(MONTH_NAMES)) {
        if (lowerQuery.includes(monthName)) {
          filters.month = monthIndex
          filters.startDate = new Date(year, monthIndex, 1)
          filters.endDate = new Date(year, monthIndex + 1, 0, 23, 59, 59)
          filters.timePeriod = `${monthName} ${year}`
          monthFound = true
          break
        }
      }
      if (!monthFound) {
        filters.startDate = new Date(year, 0, 1)
        filters.endDate = new Date(year, 11, 31, 23, 59, 59)
        filters.timePeriod = `year ${year}`
      }
    }

    if (!filters.startDate && !filters.endDate) {
      const now = new Date()
      const cy = now.getFullYear(),
        cm = now.getMonth()

      if (lowerQuery.includes('last year')) {
        const y = cy - 1
        Object.assign(filters, {
          year: y,
          startDate: new Date(y, 0, 1),
          endDate: new Date(y, 11, 31, 23, 59, 59),
          timePeriod: 'last year',
        })
      } else if (lowerQuery.includes('this year')) {
        Object.assign(filters, {
          year: cy,
          startDate: new Date(cy, 0, 1),
          endDate: new Date(),
          timePeriod: 'this year',
        })
      } else if (lowerQuery.includes('last month')) {
        const lm = cm === 0 ? 11 : cm - 1,
          ly = cm === 0 ? cy - 1 : cy
        Object.assign(filters, {
          startDate: new Date(ly, lm, 1),
          endDate: new Date(ly, lm + 1, 0, 23, 59, 59),
          timePeriod: 'last month',
        })
      } else if (lowerQuery.includes('this month') || lowerQuery.includes('current month')) {
        Object.assign(filters, {
          startDate: new Date(cy, cm, 1),
          endDate: new Date(),
          timePeriod: 'this month',
        })
      } else if (
        lowerQuery.includes('last week') ||
        lowerQuery.includes('this week') ||
        lowerQuery.includes('week')
      ) {
        Object.assign(filters, {
          startDate: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
          endDate: new Date(),
          timePeriod: 'this week',
        })
      } else if (lowerQuery.includes('today')) {
        const t = new Date(cy, cm, now.getDate())
        Object.assign(filters, { startDate: t, endDate: new Date(), timePeriod: 'today' })
      } else if (lowerQuery.includes('yesterday')) {
        const y0 = new Date(now.getTime() - 86400000)
        const s = new Date(y0.getFullYear(), y0.getMonth(), y0.getDate())
        Object.assign(filters, {
          startDate: s,
          endDate: new Date(s.getTime() + 86400000 - 1),
          timePeriod: 'yesterday',
        })
      }
    }

    // Category detection
    for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
      if (keywords.some((kw) => lowerQuery.includes(kw))) {
        filters.category = category
        break
      }
    }

    // Amount patterns
    const amountPatterns = [
      { pattern: /over\s*[₹$]?\s*([\d,]+)/i, type: 'min' },
      { pattern: /more\s+than\s*[₹$]?\s*([\d,]+)/i, type: 'min' },
      { pattern: /above\s*[₹$]?\s*([\d,]+)/i, type: 'min' },
      { pattern: /greater\s+than\s*[₹$]?\s*([\d,]+)/i, type: 'min' },
      { pattern: /under\s*[₹$]?\s*([\d,]+)/i, type: 'max' },
      { pattern: /less\s+than\s*[₹$]?\s*([\d,]+)/i, type: 'max' },
      { pattern: /below\s*[₹$]?\s*([\d,]+)/i, type: 'max' },
      { pattern: /between\s*[₹$]?\s*([\d,]+)\s*and\s*[₹$]?\s*([\d,]+)/i, type: 'range' },
    ]
    for (const { pattern, type } of amountPatterns) {
      const m = lowerQuery.match(pattern)
      if (m) {
        if (type === 'min') filters.minAmount = parseFloat(m[1].replace(/,/g, ''))
        else if (type === 'max') filters.maxAmount = parseFloat(m[1].replace(/,/g, ''))
        else {
          filters.minAmount = parseFloat(m[1].replace(/,/g, ''))
          filters.maxAmount = parseFloat(m[2].replace(/,/g, ''))
        }
        break
      }
    }

    filters.descriptionKeywords = extractDescriptionKeywords(query)
  } catch (_) {
    /* swallow */
  }

  return filters
}
export { parseNaturalLanguageQuery }
