import { supabase, supabaseClient } from './supabase.js';

const rawApiUrl = import.meta.env.VITE_API_URL;
const BASE_URL = rawApiUrl
  ? (rawApiUrl.endsWith('/api') ? rawApiUrl.replace(/\/$/, '') : `${rawApiUrl.replace(/\/$/, '')}/api`)
  : '/api';

// When Clerk is enabled, we use our own Express API (which talks to SQLite).
// When neither Clerk nor Supabase is configured, we also use Express API (mock mode).
// Only use the Supabase client layer when Supabase URL is set but Clerk is NOT set.
const isSupabaseEnabled = !!import.meta.env.VITE_SUPABASE_URL;


let tokenResolver = () => localStorage.getItem('lib_token');
let currentUser = null;
let localAnnouncements = [
  {
    id: 101,
    message: '📢 Welcome to the Smart Library System! Explore digital resources, past exam papers, and your personal bookshelf.',
    target_role: 'all',
    expires_at: null,
    created_at: new Date().toISOString()
  }
];

let localReservations = [];

const getNumericUserId = async (usr) => {
  if (!usr) return null;
  if (typeof usr.id === 'number' && usr.id > 0) return usr.id;
  if (typeof usr.id === 'string' && !isNaN(parseInt(usr.id, 10)) && parseInt(usr.id, 10) > 0) {
    return parseInt(usr.id, 10);
  }
  if (usr.email) {
    try {
      const { data: dbUser } = await supabase
        .from('users')
        .select('id')
        .eq('email', usr.email.toLowerCase())
        .maybeSingle();
      if (dbUser && dbUser.id) return dbUser.id;
    } catch { /* ignore */ }
  }
  return null;
};

const checkAndFulfillNextReservation = async (bookId, bookTitle) => {
  try {
    let nextRes = null;
    try {
      const { data, error } = await supabase
        .from('reservations')
        .select('*')
        .eq('book_id', bookId)
        .eq('status', 'pending')
        .order('waitlist_position', { ascending: true })
        .limit(1)
        .maybeSingle();
      if (!error && data) nextRes = data;
    } catch { /* ignore DB error */ }

    if (!nextRes) {
      nextRes = localReservations.find(r => r.book_id === bookId && r.status === 'pending');
    }

    if (nextRes) {
      // 1. Mark status = 'fulfilled'
      try {
        await supabase.from('reservations').update({ status: 'fulfilled' }).eq('id', nextRes.id);
      } catch { /* ignore */ }

      const targetInLocal = localReservations.find(r => r.id === nextRes.id || r.id.toString() === nextRes.id?.toString());
      if (targetInLocal) targetInLocal.status = 'fulfilled';

      // 2. Shift remaining queue for this book
      const remainingLocal = localReservations.filter(r => r.book_id === bookId && r.status === 'pending');
      remainingLocal.sort((a, b) => new Date(a.reservation_date) - new Date(b.reservation_date));
      remainingLocal.forEach((r, idx) => { r.waitlist_position = idx + 1; });

      // 3. Send notification to the user whose reservation was fulfilled
      try {
        const notifyUserId = typeof nextRes.user_id === 'number' && nextRes.user_id > 0 ? nextRes.user_id : null;
        await supabase.from('notifications').insert({
          user_id: notifyUserId,
          message: `🎉 Great news! The reserved book "${bookTitle || 'your title'}" is now available! Your reservation has been fulfilled.`
        });
      } catch { /* ignore notification error */ }

      return nextRes;
    }
  } catch (err) {
    console.warn('Auto-fulfillment check error:', err?.message);
  }
  return null;
};

export const setTokenResolver = (resolver) => {
  tokenResolver = resolver;
};

export const setCurrentUser = (user) => {
  currentUser = user;
};

// Formats covers to either full Supabase storage links or gorgeous theme placeholders
export const getCoverUrl = (coverImage) => {
  if (!coverImage) return 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=400&q=80';
  if (coverImage.startsWith('http://') || coverImage.startsWith('https://')) {
    return coverImage;
  }
  if (coverImage.includes('brief_history')) {
    return 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=400&q=80';
  }
  if (coverImage.includes('1984')) {
    return 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?auto=format&fit=crop&w=400&q=80';
  }
  if (coverImage.includes('sapiens')) {
    return 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=400&q=80';
  }
  if (coverImage.includes('wealth_nations')) {
    return 'https://images.unsplash.com/photo-1447069387593-a5de0862481e?auto=format&fit=crop&w=400&q=80';
  }
  if (coverImage.includes('harry_potter')) {
    return 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=400&q=80';
  }
  return 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=400&q=80';
};

const getHeaders = async (isMultipart = false) => {
  const token = await tokenResolver();
  const headers = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (!isMultipart) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
};

const handleResponse = async (res) => {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && localStorage.getItem('lib_token')) {
      localStorage.removeItem('lib_token');
      localStorage.removeItem('lib_user');
      window.location.href = '/login';
    }
    const errorMsg = data.message || `HTTP error! status: ${res.status}`;
    throw new Error(errorMsg);
  }
  return data;
};

export const apiGet = async (endpoint) => {
  if (!isSupabaseEnabled) {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      method: 'GET',
      headers: await getHeaders()
    });
    return handleResponse(res);
  }

  try {
    if (endpoint === '/books/meta') {
      const { data: categories } = await supabase.from('categories').select('*').order('name');
      const { data: authors } = await supabase.from('authors').select('*').order('name');
      return { categories, authors };
    }

    if (endpoint.startsWith('/books/autocomplete')) {
      const query = new URLSearchParams(endpoint.split('?')[1]).get('query') || '';
      const { data: books } = await supabase.from('books').select('id, title').ilike('title', `%${query}%`).limit(5);
      const { data: authors } = await supabase.from('authors').select('id, name').ilike('name', `%${query}%`).limit(5);
      return [
        ...(books || []).map(b => ({ id: b.id, title: b.title, type: 'book' })),
        ...(authors || []).map(a => ({ id: a.id, title: a.name, type: 'author' }))
      ];
    }

    if (endpoint.startsWith('/books/')) {
      const parts = endpoint.split('/');
      const bookId = parseInt(parts[2]);
      
      const { data: book, error: bookErr } = await supabase
        .from('books')
        .select(`
          *,
          authors (name),
          categories (name),
          ebooks (file_path)
        `)
        .eq('id', bookId)
        .single();
        
      if (bookErr || !book) throw new Error('Book not found');

      const formattedBook = {
        ...book,
        author_name: book.authors?.name || null,
        category_name: book.categories?.name || null,
        ebook_path: book.ebooks?.file_path || null
      };

      const { data: reviews } = await supabase
        .from('reviews')
        .select(`
          *,
          users (name)
        `)
        .eq('book_id', bookId)
        .order('created_at', { ascending: false });

      const formattedReviews = (reviews || []).map(r => ({
        ...r,
        user_name: r.users?.name || 'Unknown Student'
      }));

      return { book: formattedBook, reviews: formattedReviews };
    }

    if (endpoint.startsWith('/books')) {
      const urlParams = new URLSearchParams(endpoint.split('?')[1] || '');
      const search = urlParams.get('search');
      const category = urlParams.get('category');
      const author = urlParams.get('author');
      const status = urlParams.get('status');
      const page = parseInt(urlParams.get('page') || '1');
      const limit = parseInt(urlParams.get('limit') || '6');
      const offset = (page - 1) * limit;

      let queryBuilder = supabase.from('books').select(`
        *,
        authors (name),
        categories (name),
        ebooks (file_path)
      `, { count: 'exact' });

      if (search) {
        queryBuilder = queryBuilder.or(`title.ilike.%${search}%,isbn.ilike.%${search}%`);
      }
      if (category) {
        queryBuilder = queryBuilder.eq('category_id', category);
      }
      if (author) {
        queryBuilder = queryBuilder.eq('author_id', author);
      }
      if (status === 'available') {
        queryBuilder = queryBuilder.gt('available_copies', 0);
      } else if (status === 'unavailable') {
        queryBuilder = queryBuilder.eq('available_copies', 0);
      }

      const { data: books, count } = await queryBuilder
        .order('title', { ascending: true })
        .range(offset, offset + limit - 1);

      const formattedBooks = (books || []).map(b => ({
        ...b,
        author_name: b.authors?.name || null,
        category_name: b.categories?.name || null,
        ebook_path: b.ebooks?.file_path || null
      }));

      return {
        books: formattedBooks,
        pagination: {
          page,
          limit,
          totalItems: count || 0,
          totalPages: Math.ceil((count || 0) / limit)
        }
      };
    }

    if (endpoint === '/wishlist') {
      if (!currentUser) return [];
      const { data: items } = await supabase.from('wishlists').select(`
        id,
        books (
          *,
          authors (name),
          categories (name)
        )
      `).eq('user_id', currentUser.id).order('id', { ascending: false });

      return (items || []).map(item => ({
        wishlist_id: item.id,
        ...item.books,
        author_name: item.books.authors?.name || null,
        category_name: item.books.categories?.name || null
      }));
    }

    if (endpoint === '/reservations') {
      if (!currentUser) return [];
      const userRole = (currentUser.role || '').toLowerCase();
      const isStudentOrTeacher = userRole === 'student' || userRole === 'teacher';

      try {
        let query = supabase.from('reservations').select(`
          *,
          books (title, cover_image),
          users (name, email)
        `);
        if (isStudentOrTeacher) {
          const numericId = await getNumericUserId(currentUser);
          if (numericId) query = query.eq('user_id', numericId);
        }
        const { data: reservations, error: resErr } = await query.order('reservation_date', { ascending: false });
        if (!resErr && reservations && reservations.length > 0) {
          return reservations.map(r => ({
            ...r,
            title: r.books?.title || r.title || 'Book Title',
            cover_image: r.books?.cover_image || r.cover_image || null,
            user_name: r.users?.name || r.user_name || 'User',
            user_email: r.users?.email || r.user_email || ''
          }));
        }
      } catch (err) {
        console.warn('Reservations fetch DB error:', err?.message);
      }

      // Local store fallback
      if (isStudentOrTeacher) {
        const userEmail = (currentUser.email || '').toLowerCase();
        return localReservations.filter(r => 
          r.user_id === currentUser.id || 
          (r.user_email && r.user_email.toLowerCase() === userEmail)
        );
      }
      return localReservations;
    }

    if (endpoint === '/borrows/history') {
      if (!currentUser) return [];
      let query = supabase.from('borrows').select(`
        *,
        books (title, cover_image),
        users (name, email)
      `);
      if (currentUser.role === 'student' || currentUser.role === 'teacher') {
        query = query.eq('user_id', currentUser.id);
      }
      const { data: history } = await query.order('borrow_date', { ascending: false });
      return (history || []).map(b => ({
        ...b,
        title: b.books?.title || null,
        cover_image: b.books?.cover_image || null,
        user_name: b.users?.name || null,
        user_email: b.users?.email || null
      }));
    }

    if (endpoint === '/notifications') {
      if (!currentUser) return [];
      const { data: notifications } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false })
        .limit(50);
      return notifications || [];
    }

    if (endpoint === '/admin/dashboard') {
      const { data: books } = await supabase.from('books').select('total_copies');
      const totalBooks = (books || []).reduce((sum, b) => sum + (b.total_copies || 0), 0);

      const { count: activeBorrows } = await supabase.from('borrows').select('*', { count: 'exact', head: true }).in('status', ['borrowed', 'overdue']);
      const { data: borrowsFines } = await supabase.from('borrows').select('fine_amount');
      const finesCollected = (borrowsFines || []).reduce((sum, b) => sum + (b.fine_amount || 0), 0);

      const { count: registeredUsers } = await supabase.from('users').select('*', { count: 'exact', head: true });

      // Charts: Borrows by Category
      const { data: categoryStats } = await supabase.from('borrows').select(`
        id,
        books (
          categories (name)
        )
      `);
      const catMap = {};
      for (const b of (categoryStats || [])) {
        const catName = b.books?.categories?.name || 'Uncategorized';
        catMap[catName] = (catMap[catName] || 0) + 1;
      }
      const categoriesList = Object.keys(catMap).map(k => ({ category: k, borrow_count: catMap[k] }));

      // Borrow Status Dist
      const { data: statusStats } = await supabase.from('borrows').select('status');
      const statusMap = {};
      for (const s of (statusStats || [])) {
        statusMap[s.status] = (statusMap[s.status] || 0) + 1;
      }
      const statusDistList = Object.keys(statusMap).map(k => ({ status: k, count: statusMap[k] }));

      // Popular books
      const { data: popularBooksRaw } = await supabase.from('borrows').select(`
        books (title)
      `);
      const popMap = {};
      for (const pb of (popularBooksRaw || [])) {
        if (pb.books?.title) {
          popMap[pb.books.title] = (popMap[pb.books.title] || 0) + 1;
        }
      }
      const popularBooksList = Object.keys(popMap)
        .map(k => ({ title: k, borrow_count: popMap[k] }))
        .sort((a,b) => b.borrow_count - a.borrow_count)
        .slice(0, 5);

      // Recent activities
      const { data: recentLogsRaw } = await supabase.from('user_activity_logs').select(`
        *,
        users (name, role)
      `).order('timestamp', { ascending: false }).limit(5);
      const recentLogs = (recentLogsRaw || []).map(l => ({
        ...l,
        user_name: l.users?.name || 'System',
        user_role: l.users?.role || null
      }));

      return {
        stats: {
          totalBooks,
          activeBorrows,
          finesCollected,
          registeredUsers
        },
        charts: {
          categories: categoriesList,
          statusDist: statusDistList,
          popularBooks: popularBooksList
        },
        recentLogs
      };
    }

    if (endpoint === '/admin/users') {
      const { data: users } = await supabase.from('users').select('*').order('name');
      return users || [];
    }

    if (endpoint.startsWith('/admin/reports/borrows')) {
      const urlParams = new URLSearchParams(endpoint.split('?')[1] || '');
      const startDate = urlParams.get('startDate');
      const endDate = urlParams.get('endDate');

      let query = supabase.from('borrows').select(`
        *,
        books (title, isbn),
        users (name, email)
      `);
      if (startDate) query = query.gte('borrow_date', `${startDate}T00:00:00Z`);
      if (endDate) query = query.lte('borrow_date', `${endDate}T23:59:59Z`);

      const { data: report } = await query.order('borrow_date', { ascending: false });
      return (report || []).map(r => ({
        ...r,
        title: r.books?.title || null,
        isbn: r.books?.isbn || null,
        user_name: r.users?.name || null,
        user_email: r.users?.email || null
      }));
    }

    if (endpoint.startsWith('/admin/reports/fines')) {
      const urlParams = new URLSearchParams(endpoint.split('?')[1] || '');
      const startDate = urlParams.get('startDate');
      const endDate = urlParams.get('endDate');

      let query = supabase.from('borrows').select(`
        *,
        books (title),
        users (name, email)
      `).gt('fine_amount', 0).eq('status', 'returned');

      if (startDate) query = query.gte('return_date', `${startDate}T00:00:00Z`);
      if (endDate) query = query.lte('return_date', `${endDate}T23:59:59Z`);

      const { data: report } = await query.order('return_date', { ascending: false });
      return (report || []).map(r => ({
        ...r,
        title: r.books?.title || null,
        user_name: r.users?.name || null,
        user_email: r.users?.email || null
      }));
    }

    if (endpoint === '/admin/logs') {
      const { data: logs } = await supabase.from('user_activity_logs').select(`
        *,
        users (name, email, role)
      `).order('timestamp', { ascending: false }).limit(100);

      return (logs || []).map(l => ({
        ...l,
        user_name: l.users?.name || 'System',
        user_email: l.users?.email || null,
        user_role: l.users?.role || null
      }));
    }

    // ── NEW FEATURE: Avg Book Ratings ─────────────────────────────────────────
    if (endpoint === '/catalog/ratings') {
      const { data: reviews } = await supabase.from('reviews').select('book_id, rating');
      const ratingMap = {};
      for (const r of (reviews || [])) {
        if (!ratingMap[r.book_id]) ratingMap[r.book_id] = { sum: 0, count: 0 };
        ratingMap[r.book_id].sum += r.rating;
        ratingMap[r.book_id].count += 1;
      }
      return Object.keys(ratingMap).map(bookId => ({
        book_id: parseInt(bookId),
        avg_rating: ratingMap[bookId].sum / ratingMap[bookId].count,
        review_count: ratingMap[bookId].count
      }));
    }

    // ── NEW FEATURE: Exam Papers ──────────────────────────────────────────────
    if (endpoint === '/exam-papers') {
      const { data: papers } = await supabase.from('exam_papers').select('*').order('created_at', { ascending: false });
      return papers || [];
    }

    // ── NEW FEATURE: Announcements (for banner — filtered by role) ────────────
    if (endpoint === '/announcements') {
      try {
        const { data: announcements, error: annErr } = await supabase
          .from('announcements')
          .select('*')
          .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
          .order('created_at', { ascending: false });
        if (!annErr && announcements) return announcements;
      } catch (err) {
        console.warn('Announcements fetch warning:', err?.message);
      }
      return localAnnouncements.filter(a => !a.expires_at || new Date(a.expires_at) > new Date());
    }

    // ── NEW FEATURE: All Announcements (admin management view) ────────────────
    if (endpoint === '/announcements/all') {
      try {
        const { data: announcements, error: annErr } = await supabase
          .from('announcements')
          .select('*')
          .order('created_at', { ascending: false });
        if (!annErr && announcements) return announcements;
      } catch (err) {
        console.warn('Announcements fetch all warning:', err?.message);
      }
      return localAnnouncements;
    }

    // ── NEW FEATURE: Advanced Analytics ──────────────────────────────────────
    if (endpoint === '/admin/analytics') {
      // Monthly borrow trend — last 12 months
      const { data: borrows } = await supabase.from('borrows').select('borrow_date');
      const monthMap = {};
      const now = new Date();
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        monthMap[key] = 0;
      }
      for (const b of (borrows || [])) {
        const dt = new Date(b.borrow_date);
        const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
        if (key in monthMap) monthMap[key]++;
      }
      const monthlyTrend = Object.keys(monthMap).map(m => ({
        month: m,
        count: monthMap[m]
      }));

      // Top books
      const { data: allBorrows } = await supabase.from('borrows').select('books (title)');
      const topMap = {};
      for (const b of (allBorrows || [])) {
        const t = b.books?.title;
        if (t) topMap[t] = (topMap[t] || 0) + 1;
      }
      const topBooks = Object.keys(topMap)
        .map(k => ({ title: k, borrow_count: topMap[k] }))
        .sort((a, b) => b.borrow_count - a.borrow_count)
        .slice(0, 10);

      // Peak hours — day 0-6, hour 0-23
      const peakMap = {};
      for (const b of (borrows || [])) {
        const dt = new Date(b.borrow_date);
        const day = dt.getDay();
        const hour = dt.getHours();
        const k = `${day}_${hour}`;
        peakMap[k] = (peakMap[k] || 0) + 1;
      }
      const peakHours = Object.keys(peakMap).map(k => {
        const [day, hour] = k.split('_').map(Number);
        return { day, hour, count: peakMap[k] };
      });

      return { monthlyTrend, topBooks, peakHours };
    }

    // ── FEATURE A: Personalised Recommendations (Student / Teacher) ────────────
    if (endpoint === '/recommendations') {
      if (!currentUser) return [];

      // Step 1 — Which categories has this user borrowed the most?
      const { data: userBorrows } = await supabase
        .from('borrows')
        .select('book_id, books(category_id)')
        .eq('user_id', currentUser.id);

      const catFreq = {};
      for (const b of (userBorrows || [])) {
        const cid = b.books?.category_id;
        if (cid) catFreq[cid] = (catFreq[cid] || 0) + 1;
      }
      // Top 2 categories sorted by frequency
      const topCats = Object.entries(catFreq)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .map(([id]) => parseInt(id));

      // Step 2 — Books the user has already interacted with (exclude these)
      const borrowedIds = (userBorrows || []).map(b => b.book_id).filter(Boolean);
      const { data: wishlisted } = await supabase
        .from('wishlists')
        .select('book_id')
        .eq('user_id', currentUser.id);
      const wishlistedIds = (wishlisted || []).map(w => w.book_id).filter(Boolean);
      const excludeIds = [...new Set([...borrowedIds, ...wishlistedIds])];

      // Step 3 — Build query: available books in the user's top genres
      let recQuery = supabase
        .from('books')
        .select('*, authors(name), categories(name)')
        .gt('available_copies', 0);

      if (topCats.length > 0) {
        recQuery = recQuery.in('category_id', topCats);
      }
      if (excludeIds.length > 0) {
        recQuery = recQuery.not('id', 'in', `(${excludeIds.join(',')})`);
      }

      const { data: recs } = await recQuery
        .order('created_at', { ascending: false })
        .limit(12);

      // Step 4 — Cold start fallback: if no history or no matches, show newest available books
      const source = (recs && recs.length > 0) ? recs : await (async () => {
        const { data: fallback } = await supabase
          .from('books')
          .select('*, authors(name), categories(name)')
          .gt('available_copies', 0)
          .order('created_at', { ascending: false })
          .limit(12);
        return fallback || [];
      })();

      return source.map(b => ({
        ...b,
        author_name: b.authors?.name || null,
        category_name: b.categories?.name || null,
        ebook_path: b.ebooks?.file_path || null
      }));
    }

    // ── FEATURE B: Genre Popularity Stats (All Roles) ─────────────────────────
    if (endpoint === '/genre-stats') {
      // Tally borrow counts per category
      const { data: borrowData } = await supabase
        .from('borrows')
        .select('books(category_id, categories(name))');

      // Tally wishlist counts per category
      const { data: wishData } = await supabase
        .from('wishlists')
        .select('books(category_id, categories(name))');

      const genreMap = {};
      for (const row of [...(borrowData || []), ...(wishData || [])]) {
        const name = row.books?.categories?.name || 'Uncategorized';
        genreMap[name] = (genreMap[name] || 0) + 1;
      }

      return Object.entries(genreMap)
        .sort((a, b) => b[1] - a[1])
        .map(([genre, count]) => ({ genre, count }));
    }

    throw new Error(`Endpoint GET ${endpoint} not simulated in Supabase layer.`);
  } catch (err) {
    console.error('Supabase Emulation GET Error:', err);
    throw err;
  }
};

export const apiPost = async (endpoint, body) => {
  if (!isSupabaseEnabled) {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: await getHeaders(),
      body: JSON.stringify(body)
    });
    return handleResponse(res);
  }

  try {
    if (endpoint.startsWith('/books/') && endpoint.endsWith('/review')) {
      const parts = endpoint.split('/');
      const bookId = parseInt(parts[2]);
      const { rating, comment } = body;

      const { data: book } = await supabase.from('books').select('title').eq('id', bookId).single();
      const { data: existingReview } = await supabase.from('reviews').select('id').eq('user_id', currentUser.id).eq('book_id', bookId).maybeSingle();

      if (existingReview) {
        await supabase.from('reviews').update({ rating, comment, created_at: new Date().toISOString() }).eq('id', existingReview.id);
        await supabase.from('user_activity_logs').insert({
          user_id: currentUser.id,
          action: 'UPDATE_REVIEW',
          details: `Updated review for "${book.title}" (Rating: ${rating})`
        });
        return { message: 'Review updated successfully' };
      } else {
        await supabase.from('reviews').insert({ user_id: currentUser.id, book_id: bookId, rating, comment });
        await supabase.from('user_activity_logs').insert({
          user_id: currentUser.id,
          action: 'ADD_REVIEW',
          details: `Reviewed book "${book.title}" (Rating: ${rating})`
        });
        return { message: 'Review added successfully' };
      }
    }

    if (endpoint === '/wishlist/toggle') {
      const { bookId } = body;
      const { data: book } = await supabase.from('books').select('title').eq('id', bookId).single();
      const { data: existing } = await supabase.from('wishlists').select('id').eq('user_id', currentUser.id).eq('book_id', bookId).maybeSingle();

      if (existing) {
        await supabase.from('wishlists').delete().eq('id', existing.id);
        await supabase.from('user_activity_logs').insert({
          user_id: currentUser.id,
          action: 'REMOVE_WISHLIST',
          details: `Removed "${book.title}" from wishlist`
        });
        return { message: 'Removed from wishlist', inWishlist: false };
      } else {
        await supabase.from('wishlists').insert({ user_id: currentUser.id, book_id: bookId });
        await supabase.from('user_activity_logs').insert({
          user_id: currentUser.id,
          action: 'ADD_WISHLIST',
          details: `Added "${book.title}" to wishlist`
        });
        return { message: 'Added to wishlist', inWishlist: true };
      }
    }

    if (endpoint === '/reservations/reserve') {
      const { bookId } = body;
      let bookTitle = 'Selected Book';
      let coverImage = null;

      try {
        const { data: book } = await supabase.from('books').select('title, cover_image, available_copies').eq('id', bookId).single();
        if (book) {
          bookTitle = book.title;
          coverImage = book.cover_image;
          if (book.available_copies > 0) {
            throw new Error('Book is currently available for borrowing, no reservation needed.');
          }
        }
      } catch (err) {
        if (err.message && err.message.includes('available for borrowing')) throw err;
      }

      const numericUserId = await getNumericUserId(currentUser);
      const userEmail = (currentUser?.email || '').toLowerCase();

      const isAlreadyReserved = localReservations.some(r => 
        r.book_id === bookId && 
        r.status === 'pending' && 
        (r.user_id === currentUser?.id || r.user_id === numericUserId || (r.user_email && r.user_email.toLowerCase() === userEmail))
      );
      if (isAlreadyReserved) {
        throw new Error('You already have a pending reservation for this book.');
      }

      const pendingForBook = localReservations.filter(r => r.book_id === bookId && r.status === 'pending');
      const waitlist_position = pendingForBook.length + 1;

      const newRes = {
        id: Date.now(),
        user_id: numericUserId || currentUser?.id,
        user_name: currentUser?.name || (currentUser?.email ? currentUser.email.split('@')[0] : 'User'),
        user_email: currentUser?.email || '',
        book_id: bookId,
        title: bookTitle,
        cover_image: coverImage,
        status: 'pending',
        waitlist_position,
        reservation_date: new Date().toISOString()
      };

      try {
        const { data: inserted, error: insertErr } = await supabase.from('reservations').insert({
          user_id: numericUserId,
          book_id: bookId,
          status: 'pending',
          waitlist_position
        }).select().single();
        if (!insertErr && inserted) {
          newRes.id = inserted.id;
        }
      } catch (err) {
        console.warn('Reservations DB insert warning:', err?.message);
      }

      localReservations.unshift(newRes);

      try {
        await supabase.from('notifications').insert({
          user_id: numericUserId,
          message: `You have successfully reserved "${bookTitle}". Your waitlist position is #${waitlist_position}.`
        });
      } catch { /* ignore notification error */ }

      try {
        await supabase.from('user_activity_logs').insert({
          user_id: numericUserId,
          action: 'RESERVE_BOOK',
          details: `Reserved book "${bookTitle}" at queue position #${waitlist_position}`
        });
      } catch { /* ignore log error */ }

      return { message: `Book reserved successfully! You are #${waitlist_position} in line.`, waitlist_position };
    }

    if (endpoint.startsWith('/reservations/cancel/')) {
      const parts = endpoint.split('/');
      const reservationIdStr = parts[3];
      const reservationId = parseInt(reservationIdStr, 10);

      let targetBookId = null;
      const target = localReservations.find(r => r.id === reservationId || r.id.toString() === reservationIdStr);
      if (target) {
        target.status = 'cancelled';
        target.waitlist_position = 0;
        targetBookId = target.book_id;
      }

      try {
        await supabase.from('reservations').update({ status: 'cancelled', waitlist_position: 0 }).eq('id', reservationId);
      } catch (err) {
        console.warn('Reservations DB cancel warning:', err?.message);
      }

      if (targetBookId) {
        const remaining = localReservations.filter(r => r.book_id === targetBookId && r.status === 'pending');
        remaining.sort((a, b) => new Date(a.reservation_date) - new Date(b.reservation_date));
        remaining.forEach((r, idx) => { r.waitlist_position = idx + 1; });
      }

      return { message: 'Reservation cancelled successfully' };
    }

    if (endpoint === '/borrows/issue') {
      const { email, bookId } = body;
      const { data: user } = await supabase.from('users').select('*').eq('email', email).maybeSingle();
      if (!user) throw new Error('User with this email not found');
      if (user.role !== 'student' && user.role !== 'teacher') throw new Error('Books can only be issued to students/teachers');
      if (user.status === 'suspended') throw new Error('Cannot issue books to a suspended user');

      const { data: book } = await supabase.from('books').select('*').eq('id', bookId).single();
      if (book.available_copies <= 0) throw new Error('No available copies of this book');

      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + 14);

      await supabase.from('borrows').insert({
        user_id: user.id,
        book_id: bookId,
        due_date: dueDate.toISOString(),
        status: 'borrowed',
        fine_amount: 0,
        renewal_count: 0
      });

      await supabase.from('books').update({ available_copies: book.available_copies - 1 }).eq('id', bookId);

      await supabase.from('notifications').insert({
        user_id: user.id,
        message: `Book "${book.title}" has been issued to you. Please return it by ${dueDate.toLocaleDateString()}.`
      });

      await supabase.from('user_activity_logs').insert({
        user_id: currentUser.id,
        action: 'ISSUE_BOOK',
        details: `Issued book "${book.title}" (ID: ${bookId}) to user (ID: ${user.id})`
      });

      return { message: 'Book issued successfully' };
    }

    if (endpoint.startsWith('/borrows/renew/')) {
      const parts = endpoint.split('/');
      const borrowId = parseInt(parts[3]);
      const { data: borrow } = await supabase.from('borrows').select('*, books(title)').eq('id', borrowId).single();
      
      const RENEWAL_LIMIT = 2;
      if (borrow.renewal_count >= RENEWAL_LIMIT) {
        throw new Error(`Renewal limit of ${RENEWAL_LIMIT} reached for this book.`);
      }

      const { count } = await supabase.from('reservations').select('*', { count: 'exact', head: true }).eq('book_id', borrow.book_id).eq('status', 'pending');
      if (count > 0) {
        throw new Error('This book has been reserved by another student and cannot be renewed.');
      }

      const newDueDate = new Date(borrow.due_date);
      newDueDate.setDate(newDueDate.getDate() + 14);

      await supabase.from('borrows').update({
        due_date: newDueDate.toISOString(),
        renewal_count: borrow.renewal_count + 1
      }).eq('id', borrowId);

      await supabase.from('notifications').insert({
        user_id: borrow.user_id,
        message: `Your borrow for "${borrow.books?.title}" has been renewed. New due date: ${newDueDate.toLocaleDateString()}.`
      });

      await supabase.from('user_activity_logs').insert({
        user_id: currentUser.id,
        action: 'RENEW_BOOK',
        details: `Renewed book "${borrow.books?.title}" (Borrow ID: ${borrowId})`
      });

      return { message: 'Book renewed successfully', newDueDate: newDueDate.toISOString() };
    }

    if (endpoint === '/borrows/request-borrow') {
      const { bookId } = body;
      const { data: book } = await supabase.from('books').select('*').eq('id', bookId).single();
      if (!book) throw new Error('Book not found');
      if (book.available_copies <= 0) throw new Error('No available copies of this book');

      const numericUserId = await getNumericUserId(currentUser);

      // Check existing active or pending
      if (numericUserId) {
        const { data: existing } = await supabase.from('borrows')
          .select('*')
          .eq('user_id', numericUserId)
          .eq('book_id', bookId)
          .in('status', ['pending_borrow', 'borrowed', 'overdue', 'pending_return', 'pending_renewal'])
          .maybeSingle();

        if (existing) throw new Error('You already have an active checkout or pending request for this book.');
      }

      await supabase.from('borrows').insert({
        user_id: numericUserId,
        book_id: bookId,
        due_date: new Date().toISOString(), // placeholder
        status: 'pending_borrow',
        fine_amount: 0,
        renewal_count: 0
      });

      try {
        await supabase.from('notifications').insert({
          user_id: numericUserId,
          message: `Your request to borrow "${book.title}" has been submitted for librarian approval.`
        });
      } catch { /* ignore notification error */ }

      try {
        await supabase.from('user_activity_logs').insert({
          user_id: numericUserId,
          action: 'REQUEST_BORROW',
          details: `Requested to borrow book "${book.title}" (ID: ${bookId})`
        });
      } catch { /* ignore log error */ }

      return { message: 'Borrow request submitted successfully' };
    }

    if (endpoint.startsWith('/borrows/request-renewal/')) {
      const parts = endpoint.split('/');
      const borrowId = parseInt(parts[3]);
      const { data: borrow } = await supabase.from('borrows').select('*, books(title)').eq('id', borrowId).single();
      if (!borrow) throw new Error('Active borrow record not found');

      if (borrow.renewal_count >= 2) {
        throw new Error('Renewal limit of 2 reached.');
      }

      await supabase.from('borrows').update({ status: 'pending_renewal' }).eq('id', borrowId);

      await supabase.from('notifications').insert({
        user_id: currentUser.id,
        message: `Your renewal request for "${borrow.books?.title}" has been submitted for librarian approval.`
      });

      await supabase.from('user_activity_logs').insert({
        user_id: currentUser.id,
        action: 'REQUEST_RENEWAL',
        details: `Requested renewal for book "${borrow.books?.title}" (Borrow ID: ${borrowId})`
      });

      return { message: 'Renewal request submitted successfully' };
    }

    if (endpoint.startsWith('/borrows/request-return/')) {
      const parts = endpoint.split('/');
      const borrowId = parseInt(parts[3]);
      const { data: borrow } = await supabase.from('borrows').select('*, books(title)').eq('id', borrowId).single();
      if (!borrow) throw new Error('Active borrow record not found');

      await supabase.from('borrows').update({ status: 'pending_return' }).eq('id', borrowId);

      await supabase.from('notifications').insert({
        user_id: currentUser.id,
        message: `Your return request for "${borrow.books?.title}" has been submitted for librarian verification.`
      });

      await supabase.from('user_activity_logs').insert({
        user_id: currentUser.id,
        action: 'REQUEST_RETURN',
        details: `Requested return for book "${borrow.books?.title}" (Borrow ID: ${borrowId})`
      });

      return { message: 'Return request submitted successfully' };
    }

    if (endpoint.startsWith('/borrows/approve/')) {
      const parts = endpoint.split('/');
      const borrowId = parseInt(parts[3]);
      const { data: borrow } = await supabase.from('borrows').select('*, books(*)').eq('id', borrowId).single();
      if (!borrow) throw new Error('Request record not found');

      if (borrow.status === 'pending_borrow') {
        if (borrow.books.available_copies <= 0) throw new Error('No copies available to issue');
        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + 14);

        await supabase.from('borrows').update({
          status: 'borrowed',
          borrow_date: new Date().toISOString(),
          due_date: dueDate.toISOString()
        }).eq('id', borrowId);

        await supabase.from('books').update({ available_copies: borrow.books.available_copies - 1 }).eq('id', borrow.book_id);

        await supabase.from('notifications').insert({
          user_id: borrow.user_id,
          message: `Your request to borrow "${borrow.books.title}" has been approved! Due date: ${dueDate.toLocaleDateString()}.`
        });

        await supabase.from('user_activity_logs').insert({
          user_id: currentUser.id,
          action: 'APPROVE_BORROW',
          details: `Approved borrow request for "${borrow.books.title}" (User ID: ${borrow.user_id})`
        });

        return { message: 'Borrow request approved successfully' };
      }

      if (borrow.status === 'pending_return') {
        const now = new Date();
        const dueDate = new Date(borrow.due_date);
        let fineAmount = 0.0;
        if (now > dueDate) {
          const diffTime = Math.abs(now - dueDate);
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          fineAmount = diffDays * 5.0;
        }

        await supabase.from('borrows').update({
          status: 'returned',
          return_date: now.toISOString(),
          fine_amount: fineAmount
        }).eq('id', borrowId);

        await supabase.from('books').update({ available_copies: borrow.books.available_copies + 1 }).eq('id', borrow.book_id);

        // Run automated reservation waitlist fulfillment for this book!
        await checkAndFulfillNextReservation(borrow.book_id, borrow.books?.title);

        await supabase.from('notifications').insert({
          user_id: borrow.user_id,
          message: `Your return for "${borrow.books.title}" has been approved. Overdue fine: $${fineAmount.toFixed(2)}`
        });

        await supabase.from('user_activity_logs').insert({
          user_id: typeof currentUser?.id === 'number' && currentUser.id > 0 ? currentUser.id : null,
          action: 'APPROVE_RETURN',
          details: `Approved return for "${borrow.books.title}". Fine: $${fineAmount}`
        });

        return { message: 'Return request approved successfully', fineAmount };
      }

      if (borrow.status === 'pending_renewal') {
        const newDueDate = new Date(borrow.due_date);
        newDueDate.setDate(newDueDate.getDate() + 14);

        await supabase.from('borrows').update({
          status: 'borrowed',
          due_date: newDueDate.toISOString(),
          renewal_count: borrow.renewal_count + 1
        }).eq('id', borrowId);

        await supabase.from('notifications').insert({
          user_id: borrow.user_id,
          message: `Your renewal request for "${borrow.books.title}" has been approved! New due date: ${newDueDate.toLocaleDateString()}.`
        });

        await supabase.from('user_activity_logs').insert({
          user_id: typeof currentUser?.id === 'number' && currentUser.id > 0 ? currentUser.id : null,
          action: 'APPROVE_RENEWAL',
          details: `Approved renewal for "${borrow.books.title}"`
        });

        return { message: 'Renewal request approved successfully', newDueDate: newDueDate.toISOString() };
      }
    }

    if (endpoint.startsWith('/borrows/reject/')) {
      const parts = endpoint.split('/');
      const borrowId = parseInt(parts[3]);
      const { data: borrow } = await supabase.from('borrows').select('*, books(title)').eq('id', borrowId).single();
      if (!borrow) throw new Error('Request record not found');

      if (borrow.status === 'pending_borrow') {
        await supabase.from('borrows').update({ status: 'rejected' }).eq('id', borrowId);
        await supabase.from('notifications').insert({
          user_id: borrow.user_id,
          message: `Your request to borrow "${borrow.books.title}" has been rejected.`
        });
        await supabase.from('user_activity_logs').insert({
          user_id: typeof currentUser?.id === 'number' && currentUser.id > 0 ? currentUser.id : null,
          action: 'REJECT_BORROW',
          details: `Rejected borrow request for "${borrow.books.title}" (User ID: ${borrow.user_id})`
        });
        return { message: 'Borrow request rejected successfully' };
      }

      if (borrow.status === 'pending_return' || borrow.status === 'pending_renewal') {
        const now = new Date();
        const dueDate = new Date(borrow.due_date);
        const targetStatus = now > dueDate ? 'overdue' : 'borrowed';

        await supabase.from('borrows').update({ status: targetStatus }).eq('id', borrowId);
        await supabase.from('notifications').insert({
          user_id: borrow.user_id,
          message: `Your request for "${borrow.books.title}" has been rejected.`
        });
        await supabase.from('user_activity_logs').insert({
          user_id: typeof currentUser?.id === 'number' && currentUser.id > 0 ? currentUser.id : null,
          action: 'REJECT_REQUEST',
          details: `Rejected request for "${borrow.books.title}" (User ID: ${borrow.user_id})`
        });
        return { message: 'Request rejected successfully' };
      }
    }

    if (endpoint.startsWith('/borrows/return/')) {
      const parts = endpoint.split('/');
      const borrowId = parseInt(parts[3]);
      const { data: borrow } = await supabase.from('borrows').select('*, books(*)').eq('id', borrowId).single();

      const now = new Date();
      const dueDate = new Date(borrow.due_date);
      let fineAmount = 0.0;
      if (now > dueDate) {
        const diffTime = Math.abs(now - dueDate);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        fineAmount = diffDays * 5.0; // $5 fine per day
      }

      await supabase.from('borrows').update({
        return_date: now.toISOString(),
        status: 'returned',
        fine_amount: fineAmount
      }).eq('id', borrowId);

      await supabase.from('books').update({ available_copies: borrow.books.available_copies + 1 }).eq('id', borrow.book_id);

      // Run automated reservation waitlist fulfillment for this book!
      await checkAndFulfillNextReservation(borrow.book_id, borrow.books?.title);

      await supabase.from('notifications').insert({
        user_id: borrow.user_id,
        message: `Book "${borrow.books.title}" returned successfully. ${fineAmount > 0 ? `Fine issued: $${fineAmount.toFixed(2)}` : 'No fines.'}`
      });

      await supabase.from('user_activity_logs').insert({
        user_id: typeof currentUser?.id === 'number' && currentUser.id > 0 ? currentUser.id : null,
        action: 'RETURN_BOOK',
        details: `Returned book "${borrow.books.title}". Fine: $${fineAmount}`
      });

      return { message: 'Book returned successfully', fineAmount };
    }

    if (endpoint === '/admin/users') {
      const { name, email, role } = body;
      const { data: existing } = await supabase.from('users').select('id').eq('email', email).maybeSingle();
      if (existing) throw new Error('Email is already registered');

      const { data: newUser } = await supabase.from('users').insert({
        name,
        email,
        role,
        status: 'active'
      }).select().single();

      await supabase.from('user_activity_logs').insert({
        user_id: currentUser.id,
        action: 'CREATE_USER',
        details: `Created user: ${name} (${email}) as ${role}`
      });
      return newUser;
    }

    if (endpoint === '/books/categories') {
      const { name, description } = body;
      const { data: existing } = await supabase.from('categories').select('id').eq('name', name).maybeSingle();
      if (existing) throw new Error('Category already exists');

      const { data: category } = await supabase.from('categories').insert({ name, description }).select().single();
      await supabase.from('user_activity_logs').insert({
        user_id: currentUser.id,
        action: 'ADD_CATEGORY',
        details: `Created category: ${name}`
      });
      return category;
    }

    if (endpoint === '/books/authors') {
      const { name, biography } = body;
      const { data: author } = await supabase.from('authors').insert({ name, biography }).select().single();
      await supabase.from('user_activity_logs').insert({
        user_id: currentUser.id,
        action: 'ADD_AUTHOR',
        details: `Created author: ${name}`
      });
      return author;
    }

    // ── NEW FEATURE: Announcements ────────────────────────────────────────────
    if (endpoint === '/announcements') {
      const { message, target_role, expires_at } = body;
      const numericUserId = typeof currentUser?.id === 'number' && currentUser.id > 0 ? currentUser.id : null;
      let newAnn = {
        id: Date.now(),
        message,
        target_role: target_role || 'all',
        expires_at: expires_at || null,
        created_by: numericUserId,
        created_at: new Date().toISOString()
      };

      try {
        const { data: announcement, error: insertErr } = await supabase.from('announcements').insert({
          message,
          target_role: target_role || 'all',
          expires_at: expires_at || null,
          created_by: numericUserId
        }).select().single();
        if (!insertErr && announcement) {
          newAnn = announcement;
        }
      } catch (err) {
        console.warn('Announcements DB insert warning:', err?.message);
      }

      // Add to local state store so UI updates immediately regardless of DB state
      localAnnouncements = [newAnn, ...localAnnouncements.filter(a => a.id !== newAnn.id)];

      try {
        await supabase.from('user_activity_logs').insert({
          user_id: numericUserId,
          action: 'CREATE_ANNOUNCEMENT',
          details: `Created announcement targeting "${target_role}": "${message.substring(0, 50)}..."`
        });
      } catch { /* ignore log error */ }

      return newAnn;
    }

    throw new Error(`Endpoint POST ${endpoint} not simulated in Supabase layer.`);
  } catch (err) {
    console.error('Supabase Emulation POST Error:', err);
    throw err;
  }
};

export const apiPut = async (endpoint, body) => {
  if (!isSupabaseEnabled) {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      method: 'PUT',
      headers: await getHeaders(),
      body: JSON.stringify(body)
    });
    return handleResponse(res);
  }

  try {
    if (endpoint.startsWith('/admin/users/')) {
      const parts = endpoint.split('/');
      const userId = parseInt(parts[3]);
      const { name, email, role, status } = body;
      
      await supabase.from('users').update({
        name,
        email,
        role,
        status
      }).eq('id', userId);

      await supabase.from('user_activity_logs').insert({
        user_id: currentUser.id,
        action: 'EDIT_USER',
        details: `Updated user ID ${userId}: Name=${name}, Email=${email}, Role=${role}, Status=${status}`
      });
      return { message: 'User updated successfully' };
    }

    if (endpoint.startsWith('/notifications/') && endpoint.endsWith('/read')) {
      const parts = endpoint.split('/');
      const notificationId = parseInt(parts[2]);
      await supabase.from('notifications').update({ is_read: 1 }).eq('id', notificationId).eq('user_id', currentUser.id);
      return { message: 'Notification marked as read' };
    }

     if (endpoint === '/auth/profile') {
      const { name, role } = body;
      let targetRole = currentUser.role;
      if (role && ['student', 'teacher'].includes(role) && ['student', 'teacher'].includes(currentUser.role)) {
        targetRole = role;
      }
      const updateName = name || currentUser.name;
      
      await supabase.from('users').update({
        name: updateName,
        role: targetRole
      }).eq('id', currentUser.id);

      currentUser.name = updateName;
      currentUser.role = targetRole;

      localStorage.setItem('lib_user', JSON.stringify(currentUser));

      await supabase.from('user_activity_logs').insert({
        user_id: currentUser.id,
        action: 'UPDATE_PROFILE',
        details: `User updated name to "${updateName}" and role to "${targetRole}"`
      });

      return {
        message: 'Profile updated successfully',
        user: {
          id: currentUser.id,
          name: updateName,
          email: currentUser.email,
          role: targetRole
        }
      };
    }

    if (endpoint === '/notifications/read-all') {
      await supabase.from('notifications').update({ is_read: 1 }).eq('user_id', currentUser.id);
      return { message: 'All notifications marked as read' };
    }

    throw new Error(`Endpoint PUT ${endpoint} not simulated in Supabase layer.`);
  } catch (err) {
    console.error('Supabase Emulation PUT Error:', err);
    throw err;
  }
};

export const apiDelete = async (endpoint) => {
  if (!isSupabaseEnabled) {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      method: 'DELETE',
      headers: await getHeaders()
    });
    return handleResponse(res);
  }

  try {
    if (endpoint.startsWith('/books/')) {
      const parts = endpoint.split('/');
      const bookId = parseInt(parts[2]);
      const { data: book } = await supabase.from('books').select('title').eq('id', bookId).single();

      await supabase.from('books').delete().eq('id', bookId);

      await supabase.from('user_activity_logs').insert({
        user_id: currentUser.id,
        action: 'DELETE_BOOK',
        details: `Deleted book: "${book.title}" (ID: ${bookId})`
      });

      return { message: 'Book deleted successfully' };
    }

    if (endpoint.startsWith('/admin/users/')) {
      const parts = endpoint.split('/');
      const userId = parseInt(parts[3]);
      if (userId === currentUser.id) throw new Error('You cannot delete your own account');
      
      const { data: targetUser } = await supabase.from('users').select('name, email').eq('id', userId).single();
      await supabase.from('users').delete().eq('id', userId);

      await supabase.from('user_activity_logs').insert({
        user_id: currentUser.id,
        action: 'DELETE_USER',
        details: `Deleted user: ${targetUser.name} (${targetUser.email})`
      });
      return { message: 'User deleted successfully' };
    }

    // ── NEW FEATURE: Delete Announcement ─────────────────────────────────────
    if (endpoint.startsWith('/announcements/')) {
      const parts = endpoint.split('/');
      const announcementIdStr = parts[2];
      const announcementId = parseInt(announcementIdStr, 10);

      try {
        await supabase.from('announcements').delete().eq('id', announcementId);
      } catch (err) {
        console.warn('Announcements delete DB warning:', err?.message);
      }

      localAnnouncements = localAnnouncements.filter(a => a.id !== announcementId && a.id.toString() !== announcementIdStr);

      try {
        const numericUserId = typeof currentUser?.id === 'number' && currentUser.id > 0 ? currentUser.id : null;
        await supabase.from('user_activity_logs').insert({
          user_id: numericUserId,
          action: 'DELETE_ANNOUNCEMENT',
          details: `Deleted announcement ID ${announcementIdStr}`
        });
      } catch { /* ignore log error */ }

      return { message: 'Announcement deleted successfully' };
    }

    throw new Error(`Endpoint DELETE ${endpoint} not simulated in Supabase layer.`);
  } catch (err) {
    console.error('Supabase Emulation DELETE Error:', err);
    throw err;
  }
};

// Custom upload handler supporting Supabase Storage bucket uploads
export const apiUpload = async (endpoint, formData, method = 'POST') => {
  if (!isSupabaseEnabled) {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      method,
      headers: await getHeaders(true),
      body: formData
    });
    return handleResponse(res);
  }

  try {
    const fields = {};
    for (const [key, value] of formData.entries()) {
      fields[key] = value;
    }

    const coverFile = formData.get('cover');
    const pdfFile = formData.get('pdf');
    let coverUrl = '/uploads/covers/placeholder.jpg';
    if (typeof coverFile === 'string' && (coverFile.startsWith('http://') || coverFile.startsWith('https://'))) {
      coverUrl = coverFile;
    }
    let pdfUrl = null;

    const coverBucket = 'library';
    const ebookBucket = 'ebooks';

    // 1. Handle Cover Upload if exists
    if (coverFile && coverFile instanceof File) {
      const filename = `${Date.now()}-${coverFile.name.replace(/\s+/g, '_')}`;
      const filePath = `covers/${filename}`;
      // Pass contentType so Supabase serves the image with the correct MIME header
      const { error: uploadErr } = await supabase.storage.from(coverBucket).upload(filePath, coverFile, {
        cacheControl: '3600',
        upsert: true,
        contentType: coverFile.type || 'image/jpeg'
      });
      if (uploadErr) throw new Error('Cover upload failed: ' + uploadErr.message);

      const { data: publicUrlData } = supabase.storage.from(coverBucket).getPublicUrl(filePath);
      coverUrl = publicUrlData.publicUrl;
    }

    // 2. Handle PDF Ebook Upload if exists
    // CRITICAL: pass contentType:'application/pdf' explicitly.
    // Targets dedicated 'ebooks' bucket, falling back to 'library' bucket if needed.
    if (pdfFile && pdfFile instanceof File) {
      const filename = `${Date.now()}-${pdfFile.name.replace(/\s+/g, '_')}`;
      const filePath = `ebooks/${filename}`;
      
      let targetBucket = ebookBucket;
      let { error: uploadErr } = await supabase.storage.from(targetBucket).upload(filePath, pdfFile, {
        cacheControl: '3600',
        upsert: true,
        contentType: 'application/pdf'
      });

      // Fallback: if 'ebooks' bucket does not exist, retry uploading to 'library' bucket
      if (uploadErr && uploadErr.message && uploadErr.message.includes('Bucket not found')) {
        targetBucket = coverBucket;
        const retryRes = await supabase.storage.from(targetBucket).upload(filePath, pdfFile, {
          cacheControl: '3600',
          upsert: true,
          contentType: 'application/pdf'
        });
        uploadErr = retryRes.error;
      }

      if (uploadErr) throw new Error('E-book PDF upload failed: ' + uploadErr.message);

      const { data: publicUrlData } = supabase.storage.from(targetBucket).getPublicUrl(filePath);
      pdfUrl = publicUrlData.publicUrl;
    }

    // Helper to safely parse integers and avoid NaN insertion errors
    const safeParseInt = (val, fallback = null) => {
      if (val === null || val === undefined || val === '') return fallback;
      const parsed = parseInt(val, 10);
      return isNaN(parsed) ? fallback : parsed;
    };

    // A. Add Book: POST /books
    if (endpoint === '/books' && method === 'POST') {
      const copies = safeParseInt(fields.total_copies, 1);
      const { data: newBook, error: insertErr } = await supabase.from('books').insert({
        title: fields.title,
        isbn: fields.isbn,
        category_id: safeParseInt(fields.category_id, null),
        author_id: safeParseInt(fields.author_id, null),
        publication_year: safeParseInt(fields.publication_year, null),
        description: fields.description || '',
        total_copies: copies,
        available_copies: copies,
        location: fields.location || '',
        cover_image: coverUrl
      }).select().single();

      if (insertErr || !newBook) {
        throw new Error('Book creation failed: ' + (insertErr?.message || 'Unknown database error'));
      }

      if (pdfUrl && newBook.id) {
        await supabase.from('ebooks').insert({ book_id: newBook.id, file_path: pdfUrl });
      }

      if (currentUser?.id) {
        await supabase.from('user_activity_logs').insert({
          user_id: currentUser.id,
          action: 'ADD_BOOK',
          details: `Added book: "${fields.title}"`
        });
      }

      return { id: newBook.id, message: 'Book added successfully' };
    }

    // B. Edit Book: PUT /books/:id
    if (endpoint.startsWith('/books/') && method === 'PUT') {
      const parts = endpoint.split('/');
      const bookId = parseInt(parts[2]);
      const copies = safeParseInt(fields.total_copies, 1);

      const updateData = {
        title: fields.title,
        isbn: fields.isbn,
        category_id: safeParseInt(fields.category_id, null),
        author_id: safeParseInt(fields.author_id, null),
        publication_year: safeParseInt(fields.publication_year, null),
        description: fields.description || '',
        total_copies: copies,
        location: fields.location || ''
      };

      if (coverFile instanceof File || (typeof coverFile === 'string' && (coverFile.startsWith('http://') || coverFile.startsWith('https://')))) {
        updateData.cover_image = coverUrl;
      }

      const { data: oldBook, error: fetchErr } = await supabase.from('books').select('total_copies, available_copies').eq('id', bookId).single();
      if (fetchErr || !oldBook) {
        throw new Error('Book not found: ' + (fetchErr?.message || 'Invalid book ID'));
      }

      const diff = updateData.total_copies - oldBook.total_copies;
      updateData.available_copies = Math.max(0, oldBook.available_copies + diff);

      const { error: updateErr } = await supabase.from('books').update(updateData).eq('id', bookId);
      if (updateErr) {
        throw new Error('Book update failed: ' + updateErr.message);
      }

      if (pdfUrl) {
        const { data: existingEbook } = await supabase.from('ebooks').select('id').eq('book_id', bookId).maybeSingle();
        if (existingEbook) {
          await supabase.from('ebooks').update({ file_path: pdfUrl }).eq('id', existingEbook.id);
        } else {
          await supabase.from('ebooks').insert({ book_id: bookId, file_path: pdfUrl });
        }
      }

      if (currentUser?.id) {
        await supabase.from('user_activity_logs').insert({
          user_id: currentUser.id,
          action: 'EDIT_BOOK',
          details: `Updated book: "${fields.title}"`
        });
      }

      return { message: 'Book updated successfully' };
    }

    // C. Upload Ebook PDF: POST /books/:id/ebook
    if (endpoint.startsWith('/books/') && endpoint.endsWith('/ebook') && method === 'POST') {
      const parts = endpoint.split('/');
      const bookId = parseInt(parts[2]);

      // Guard: pdfUrl must be a valid URL — if the storage upload produced nothing, abort.
      if (!pdfUrl) {
        throw new Error('No PDF file was provided or the upload failed. Please select a PDF file and try again.');
      }

      const { data: existing, error: ebookFetchErr } = await supabase.from('ebooks').select('id').eq('book_id', bookId).maybeSingle();
      if (ebookFetchErr) {
        throw new Error('Failed to query existing e-book: ' + ebookFetchErr.message);
      }

      if (existing) {
        const { error: ebookUpdateErr } = await supabase.from('ebooks').update({ file_path: pdfUrl }).eq('id', existing.id);
        if (ebookUpdateErr) throw new Error('Failed to update e-book: ' + ebookUpdateErr.message);
      } else {
        const { error: ebookInsertErr } = await supabase.from('ebooks').insert({ book_id: bookId, file_path: pdfUrl });
        if (ebookInsertErr) throw new Error('Failed to insert e-book: ' + ebookInsertErr.message);
      }

      if (currentUser?.id) {
        await supabase.from('user_activity_logs').insert({
          user_id: currentUser.id,
          action: 'UPLOAD_EBOOK',
          details: `Uploaded ebook for book ID ${bookId} — URL: ${pdfUrl}`
        });
      }

      return { message: 'E-book PDF uploaded successfully' };
    }

    // ── NEW FEATURE: Upload Exam Paper PDF ────────────────────────────────────
    if (endpoint === '/exam-papers' && method === 'POST') {
      const paperFile = formData.get('paper');
      let fileUrl = null;

      if (paperFile && paperFile instanceof File) {
        const filename = `${Date.now()}-${paperFile.name.replace(/\s+/g, '_')}`;
        const filePath = `papers/${filename}`;
        // CRITICAL: explicit contentType:'application/pdf' so Supabase serves the correct
        // MIME header and browsers can render the PDF instead of showing a blank page.
        let targetBucket = 'question-papers';
        let { error: uploadErr } = await supabase.storage
          .from(targetBucket)
          .upload(filePath, paperFile, { cacheControl: '3600', upsert: true, contentType: 'application/pdf' });

        // Resilient Fallback: if 'question-papers' bucket does not exist in Supabase Storage,
        // retry with 'exam-papers', then 'ebooks', then 'library'
        if (uploadErr && uploadErr.message && uploadErr.message.includes('Bucket not found')) {
          targetBucket = 'exam-papers';
          let retryRes = await supabase.storage
            .from(targetBucket)
            .upload(filePath, paperFile, { cacheControl: '3600', upsert: true, contentType: 'application/pdf' });

          if (retryRes.error && retryRes.error.message && retryRes.error.message.includes('Bucket not found')) {
            targetBucket = 'library';
            retryRes = await supabase.storage
              .from(targetBucket)
              .upload(filePath, paperFile, { cacheControl: '3600', upsert: true, contentType: 'application/pdf' });
          }
          uploadErr = retryRes.error;
        }

        if (uploadErr) throw new Error('Paper upload failed: ' + uploadErr.message);

        const { data: publicUrlData } = supabase.storage.from(targetBucket).getPublicUrl(filePath);
        fileUrl = publicUrlData.publicUrl;
      }

      const numericUserId = await getNumericUserId(currentUser);
      let paperId = Date.now();

      try {
        const { data: paper, error: paperErr } = await supabase.from('exam_papers').insert({
          title: fields.title,
          subject: fields.subject,
          branch: fields.branch,
          year: parseInt(fields.year) || new Date().getFullYear(),
          file_url: fileUrl,
          uploaded_by: numericUserId
        }).select().single();
        if (!paperErr && paper) {
          paperId = paper.id;
        }
      } catch (err) {
        console.warn('Exam paper DB insert warning:', err?.message);
      }

      try {
        await supabase.from('user_activity_logs').insert({
          user_id: numericUserId,
          action: 'UPLOAD_EXAM_PAPER',
          details: `Uploaded exam paper: "${fields.title}" (${fields.branch} - ${fields.subject} ${fields.year})`
        });
      } catch { /* ignore log error */ }

      return { id: paperId, message: 'Exam paper uploaded successfully' };
    }

    throw new Error(`Endpoint UPLOAD ${endpoint} not simulated in Supabase layer.`);
  } catch (err) {
    console.error('Supabase Emulation UPLOAD Error:', err);
    throw err;
  }
};

const ADMIN_LIBRARIAN_EMAILS = ['srujanhariwal464@gmail.com'];
const TEACHER_EMAILS = ['srujanhariwal18@gmail.com'];

const resolveRoleForEmail = (email, requestedRole = null) => {
  const lower = (email || '').toLowerCase();
  if (ADMIN_LIBRARIAN_EMAILS.includes(lower)) {
    return ['admin', 'librarian'].includes(requestedRole) ? requestedRole : 'admin';
  }
  if (TEACHER_EMAILS.includes(lower)) return 'teacher';
  // Regular users can only request student or teacher roles
  return ['student', 'teacher'].includes(requestedRole) ? requestedRole : 'student';
};

export const apiClerkSync = async (clerkId, email, name, requestedRole = null, supabaseAccessToken = null, clerkSessionToken = null) => {
  if (!isSupabaseEnabled) {
    const headers = { 'Content-Type': 'application/json' };
    if (clerkSessionToken) {
      headers['Authorization'] = `Bearer ${clerkSessionToken}`;
    }
    const res = await fetch(`${BASE_URL}/auth/clerk-sync`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ clerkId, email, name, requestedRole }),
    });
    const data = await res.json();
    if (!res.ok && res.status !== 202) throw new Error(data.message || 'Sync failed');
    return { httpStatus: res.status, ...data };
  }

  try {
    const lowerEmail = email.toLowerCase();
    const client = await supabaseClient(supabaseAccessToken);

    // 1. Try finding user by clerk_id
    let { data: user, error: fetchErr } = await client
      .from('users')
      .select('*')
      .eq('clerk_id', clerkId)
      .maybeSingle();

    if (fetchErr) {
      console.error('Supabase fetch user by clerkId error:', fetchErr.message);
    }

    // 2. Try linking by email if not found by clerk_id
    if (!user) {
      let { data: emailUser, error: emailErr } = await client
        .from('users')
        .select('*')
        .eq('email', lowerEmail)
        .maybeSingle();

      if (emailErr) {
        console.error('Supabase fetch user by email error:', emailErr.message);
      }

      if (emailUser) {
        const { data: updatedUser, error: updateErr } = await client
          .from('users')
          .update({ clerk_id: clerkId })
          .eq('id', emailUser.id)
          .select()
          .single();

        if (updateErr) {
          console.error('Supabase link clerkId error:', updateErr.message);
        } else {
          user = updatedUser;
        }
      }
    }

    // 3. New user path
    if (!user) {
      const isAdminLibrarianEmail = ADMIN_LIBRARIAN_EMAILS.includes(lowerEmail);

      if (isAdminLibrarianEmail && !['admin', 'librarian'].includes(requestedRole)) {
        return { needsRolePick: true };
      }

      const role = resolveRoleForEmail(lowerEmail, requestedRole);
      if (isAdminLibrarianEmail && !['admin', 'librarian'].includes(role)) {
        return { needsRolePick: true };
      }

      const displayName = name || email.split('@')[0];

      // FIX 2.4 - Use upsert instead of insert to avoid duplicate user conflicts
      let upsertData = null;
      let upsertErr = null;
      try {
        const { data, error } = await client
          .from('users')
          .upsert({
            clerk_id: clerkId,
            email: lowerEmail,
            name: displayName,
            role: role,
            status: 'active'
          }, { onConflict: 'clerk_id' })
          .select()
          .single();
        upsertData = data;
        upsertErr = error;
      } catch (err) {
        upsertErr = err;
      }

      if (upsertErr) {
        console.warn('First upsert failed, retrying with default role "student":', upsertErr.message);
        try {
          const { data: fallbackUser, error: fallbackErr } = await client
            .from('users')
            .upsert({
              clerk_id: clerkId,
              email: lowerEmail,
              name: displayName,
              role: 'student',
              status: 'active'
            }, { onConflict: 'clerk_id' })
            .select()
            .single();

          if (fallbackErr) {
            console.error('Supabase user upsert retry failed:', fallbackErr.message);
            user = {
              id: 0,
              clerk_id: clerkId,
              email: lowerEmail,
              name: displayName,
              role: 'student',
              status: 'active',
              is_temp: true
            };
          } else {
            user = fallbackUser;
          }
        } catch (retryCatchErr) {
          console.error('Supabase user upsert retry catch failed:', retryCatchErr.message);
          user = {
            id: 0,
            clerk_id: clerkId,
            email: lowerEmail,
            name: displayName,
            role: 'student',
            status: 'active',
            is_temp: true
          };
        }
      } else {
        user = upsertData;
      }
    }

    if (user && user.status === 'suspended') {
      throw new Error('Your account is suspended. Contact administration.');
    }

    if (user && user.id) {
      const logUserId = user.id > 0 ? user.id : null;
      try {
        const { error: logErr } = await client.from('user_activity_logs').insert({
          user_id: logUserId,
          action: 'LOGIN',
          details: `User logged in via Clerk SSO: ${user.name} (${user.email})`
        });
        if (logErr) console.warn('Activity log insert skipped:', logErr.message);
      } catch (err) {
        console.warn('Activity log insert error:', err.message);
      }
    }

    return {
      token: supabaseAccessToken,
      user: user
    };
  } catch (error) {
    console.error('Supabase sync error:', error.message);
    throw error;
  }
};

export const apiRolePick = async (clerkId, email, name, role, supabaseAccessToken = null, clerkSessionToken = null) => {
  if (!isSupabaseEnabled) {
    const headers = { 'Content-Type': 'application/json' };
    if (clerkSessionToken) {
      headers['Authorization'] = `Bearer ${clerkSessionToken}`;
    }
    const res = await fetch(`${BASE_URL}/auth/clerk-role-pick`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ clerkId, email, name, role }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Role pick failed');
    return data;
  }

  try {
    const lowerEmail = email.toLowerCase();
    if (!ADMIN_LIBRARIAN_EMAILS.includes(lowerEmail)) {
      throw new Error('Role picking is not allowed for this email');
    }

    const client = await supabaseClient(supabaseAccessToken);

    let { data: user } = await client
      .from('users')
      .select('*')
      .eq('clerk_id', clerkId)
      .maybeSingle();

    if (!user) {
      const displayName = name || email.split('@')[0];
      const { data: newUser, error: insertErr } = await client
        .from('users')
        .upsert({
          clerk_id: clerkId,
          email: lowerEmail,
          name: displayName,
          role: role,
          status: 'active'
        }, { onConflict: 'clerk_id' })
        .select()
        .single();

      if (insertErr) {
        console.error('Supabase user upsert role-pick error:', insertErr.message);
        throw insertErr;
      }
      user = newUser;
    } else {
      const { data: updatedUser, error: updateErr } = await client
        .from('users')
        .update({ role: role })
        .eq('id', user.id)
        .select()
        .single();

      if (updateErr) {
        console.error('Supabase role update error:', updateErr.message);
        throw updateErr;
      }
      user = updatedUser;
    }

    return {
      token: supabaseAccessToken,
      user: user
    };
  } catch (error) {
    console.error('Supabase role pick error:', error.message);
    throw error;
  }
};

export const apiSwitchRole = async (newRole, supabaseAccessToken = null) => {
  if (!isSupabaseEnabled) {
    const res = await fetch(`${BASE_URL}/auth/switch-role`, {
      method: 'POST',
      headers: await getHeaders(),
      body: JSON.stringify({ role: newRole })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Role switch failed');
    return data;
  }

  try {
    const client = await supabaseClient(supabaseAccessToken);
    const { error } = await client
      .from('users')
      .update({ role: newRole })
      .eq('id', currentUser.id);

    if (error) throw error;
    
    // Log active switch log
    await client.from('user_activity_logs').insert({
      user_id: currentUser.id,
      action: 'SWITCH_ROLE',
      details: `Switched active role to: ${newRole}`
    });

    return { role: newRole };
  } catch (error) {
    console.error('Supabase switch role error:', error.message);
    throw error;
  }
};

