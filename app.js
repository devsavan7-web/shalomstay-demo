import { CONFIG, SEED_LISTINGS } from './data.js';

const KEYS = {
  listings: 'shalomstay.listings',
  user: 'shalomstay.user',
  wishlist: 'shalomstay.wishlist',
  bookings: 'shalomstay.bookings',
  chats: 'shalomstay.chats'
};
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const money = amount => new Intl.NumberFormat('en-US', { style: 'currency', currency: CONFIG.currency, maximumFractionDigits: 0 }).format(amount);
const plural = (count, singular, pluralForm = `${singular}s`) => `${count} ${count === 1 ? singular : pluralForm}`;
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const read = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.error(`Unable to read ShalomStay data (${key}).`, error);
    return fallback;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Unable to save ShalomStay data (${key}).`, error);
    toast('Your changes could not be saved in this browser.');
  }
};
const localDateOffset = days => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const formatDate = date => date ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`)) : 'Choose a date';
const nightCount = (checkin, checkout) => {
  if (!checkin || !checkout) return 0;
  const nights = Math.round((Date.parse(`${checkout}T00:00:00Z`) - Date.parse(`${checkin}T00:00:00Z`)) / 86400000);
  return Math.max(0, nights);
};

let listings = read(KEYS.listings, null);
if (!Array.isArray(listings) || listings.length === 0) {
  listings = SEED_LISTINGS.map(listing => ({ ...listing }));
  write(KEYS.listings, listings);
} else {
  let imageMigrationNeeded = false;
  listings = listings.map(listing => {
    const seed = SEED_LISTINGS.find(item => item.id === listing.id);
    if (seed && listing.image !== seed.image) {
      imageMigrationNeeded = true;
      return { ...listing, image: seed.image };
    }
    return listing;
  });
  if (imageMigrationNeeded) write(KEYS.listings, listings);
}
let user = read(KEYS.user, null);
let wishlist = read(KEYS.wishlist, []);
let bookings = read(KEYS.bookings, []);
let chats = read(KEYS.chats, {});
let guestCounts = { adults: 2, children: 0 };
let filters = { strict: false, shul: false, shabbat: false, pool: false, maxPrice: 1000 };
let searchQuery = '';
let sortedByPrice = false;
let activeListingId = null;
let currentBookingId = null;
let checkoutDraft = null;
let currentView = 'guest';

function persistListings() { write(KEYS.listings, listings); }
function makeUniqueCode(prefix, year, digits, field) {
  let code;
  do {
    const minimum = 10 ** (digits - 1);
    const number = String(minimum + Math.floor(Math.random() * 9 * minimum));
    code = year ? `${prefix}-${year}-${number}` : `${prefix}-${number}`;
  } while (bookings.some(booking => booking[field] === code));
  return code;
}
function ensureBookingIdentifiers(booking) {
  if (!booking.bookingId) booking.bookingId = makeUniqueCode('BK', new Date().getFullYear(), 4, 'bookingId');
  if (!booking.paymentReference) booking.paymentReference = makeUniqueCode('MP-AUTH', '', 5, 'paymentReference');
  if (!booking.paymentStatus) {
    booking.paymentStatus = booking.status === 'Approved' ? 'Captured' : booking.status === 'Declined' ? 'Released' : 'Pre-authorized';
  }
}
function updateBookingsBadge() {
  const badge = $('#booking-count-badge');
  if (!badge) return;
  badge.textContent = bookings.length;
  $('#my-bookings-button').setAttribute('aria-label', `My Bookings, ${bookings.length} ${bookings.length === 1 ? 'booking' : 'bookings'}`);
}
function bookingStatusLabel(status) {
  return status === 'Approved' ? 'Confirmed & Paid' : status === 'Declined' ? 'Declined' : 'Pending Host Approval';
}
function bookingStatusClass(status) {
  return status === 'Approved' ? 'approved' : status === 'Declined' ? 'declined' : 'pending';
}
function paymentSummaryLabel(booking) {
  if (booking.paymentStatus === 'Captured') return 'MagicPay Demo — Payment Captured';
  if (booking.paymentStatus === 'Released') return 'MagicPay Demo — Authorization Released ($0 charged)';
  return 'MagicPay Demo — Pre-authorized ($0 charged yet)';
}
bookings.forEach(ensureBookingIdentifiers);
write(KEYS.bookings, bookings);

function toast(message) {
  const region = $('#toast-region');
  if (!region) return;
  const item = document.createElement('div');
  item.className = 'toast';
  item.textContent = message;
  region.append(item);
  window.setTimeout(() => item.remove(), 3400);
}
function refreshIcons(root = document) {
  if (window.lucide?.createIcons) window.lucide.createIcons({ root });
}
function getListing(id) { return listings.find(listing => listing.id === id); }
function guestTotal() { return guestCounts.adults + guestCounts.children; }
function dateInputs() {
  return { checkin: $('#search-checkin').value, checkout: $('#search-checkout').value };
}
function calculatePrice(listing, checkin, checkout) {
  const nights = nightCount(checkin, checkout);
  const subtotal = nights * Number(listing.price);
  const discount = nights >= 7 ? Math.round(subtotal * CONFIG.weeklyDiscountRate) : 0;
  const discountedSubtotal = subtotal - discount;
  const service = Math.round(discountedSubtotal * CONFIG.serviceFeeRate);
  const cleaning = nights > 0 ? CONFIG.cleaningFee : 0;
  return { nights, rate: Number(listing.price), subtotal, discount, service, cleaning, total: discountedSubtotal + service + cleaning };
}
function setImageFallbacks(root = document) {
  $$('.fallback-image', root).forEach(image => {
    image.addEventListener('error', () => { image.style.display = 'none'; }, { once: true });
  });
}
function updateBrand() {
  $('#brand-name').textContent = CONFIG.brandName;
  $('.footer-brand-name').textContent = CONFIG.brandName;
  document.title = `${CONFIG.brandName} — Kosher Vacation Rentals`;
}
function renderUser() {
  const login = $('#login-button');
  const signup = $('#signup-button');
  const avatar = $('#user-avatar');
  if (user) {
    login.classList.add('hidden');
    signup.classList.add('hidden');
    avatar.classList.remove('hidden');
    const initials = user.name.trim().split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase() || 'S';
    avatar.textContent = initials;
    avatar.setAttribute('aria-label', `Account for ${user.name}`);
  } else {
    login.classList.remove('hidden');
    signup.classList.remove('hidden');
    avatar.classList.add('hidden');
  }
}
function filteredListings() {
  let results = listings.filter(listing => {
    if (!listing.available) return false;
    const query = searchQuery.trim().toLowerCase();
    const haystack = `${listing.title} ${listing.location} ${listing.region} ${listing.shul}`.toLowerCase();
    if (query && !haystack.includes(query)) return false;
    if (guestTotal() > listing.capacity) return false;
    if (listing.price > filters.maxPrice) return false;
    if (filters.strict && !listing.strict) return false;
    if (filters.shul && listing.walkMinutes >= 5) return false;
    if (filters.shabbat && !listing.shabbat) return false;
    if (filters.pool && !listing.pool) return false;
    return true;
  });
  if (sortedByPrice) results = results.sort((a, b) => a.price - b.price);
  return results;
}
function renderListings() {
  const grid = $('#listing-grid');
  const results = filteredListings();
  $('#results-count').textContent = `${results.length} ${results.length === 1 ? 'stay' : 'stays'} to explore`;
  $('#empty-results').classList.toggle('hidden', results.length !== 0);
  grid.classList.toggle('hidden', results.length === 0);
  grid.innerHTML = results.map(listing => `
    <article class="listing-card" data-action="open-listing" data-id="${escapeHtml(listing.id)}" tabindex="0" aria-label="View ${escapeHtml(listing.title)}">
      <div class="listing-photo-wrap">
        <img class="listing-photo fallback-image" src="${escapeHtml(listing.image)}" alt="${escapeHtml(listing.title)}" loading="lazy">
        <span class="photo-gradient"></span>
        <span class="walk-badge"><i data-lucide="footprints"></i>${listing.walkMinutes} min walk to ${escapeHtml(listing.shul)}</span>
        <button class="wish-button ${wishlist.includes(listing.id) ? 'active' : ''}" data-action="wishlist" data-id="${escapeHtml(listing.id)}" aria-label="${wishlist.includes(listing.id) ? 'Remove from' : 'Add to'} wishlist" aria-pressed="${wishlist.includes(listing.id)}"><i data-lucide="heart"></i></button>
      </div>
      <div class="listing-info">
        <div class="listing-title-row"><h3>${escapeHtml(listing.title)}</h3><span class="rating"><i data-lucide="star"></i>${Number(listing.rating).toFixed(2)}</span></div>
        <p class="listing-location">${escapeHtml(listing.location)}</p>
        <p class="listing-meta">${plural(listing.beds, 'bed')} · ${plural(listing.bathrooms, 'bath')} · Up to ${plural(listing.capacity, 'guest')}</p>
        <span class="listing-amenity"><i data-lucide="utensils"></i>${listing.strict ? 'Strict kosher kitchen' : 'Kosher-friendly kitchen'}</span>
        <div class="listing-price"><strong>${money(listing.price)}</strong> per night</div>
      </div>
    </article>`).join('');
  setImageFallbacks(grid);
  refreshIcons(grid);
}
function openModal(title, body, wide = false) {
  $('#modal-root').innerHTML = `<div class="modal-backdrop" data-action="backdrop-close"><section class="modal-card ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}"><header class="modal-header"><h2>${escapeHtml(title)}</h2><button class="icon-button" data-action="close-modal" aria-label="Close"><i data-lucide="x"></i></button></header><div class="modal-body">${body}</div></section></div>`;
  refreshIcons($('#modal-root'));
  setImageFallbacks($('#modal-root'));
  const focusTarget = $('input,button,select,textarea', $('#modal-root'));
  if (focusTarget) focusTarget.focus({ preventScroll: true });
}
function closeModal() { $('#modal-root').innerHTML = ''; }
function row(label, value, extra = '') {
  return `<div class="price-line ${extra}"><span>${label}</span><span>${value}</span></div>`;
}
function priceBreakdownHTML(listing, price) {
  if (!price.nights) return `${row(`${money(listing.price)} × 0 nights`, money(0))}${row('Cleaning fee', money(0))}${row('Service fee', money(0))}${row('Total', money(0), 'total')}`;
  const lines = [
    row(`${money(price.rate)} × ${price.nights} ${price.nights === 1 ? 'night' : 'nights'}`, money(price.subtotal)),
    row('Cleaning fee', money(price.cleaning)),
    row('Service fee', money(price.service))
  ];
  if (price.discount) lines.push(row('Weekly discount (10%)', `−${money(price.discount)}`, 'discount'));
  lines.push(row('Total', money(price.total), 'total'));
  return lines.join('');
}
function detailDateValues() {
  return {
    checkin: $('#detail-checkin')?.value || dateInputs().checkin,
    checkout: $('#detail-checkout')?.value || dateInputs().checkout,
    guests: Number($('#detail-guests')?.value || guestTotal())
  };
}
function updateDetailPrice() {
  const listing = getListing(activeListingId);
  if (!listing || !$('#detail-price-breakdown')) return;
  const dates = detailDateValues();
  const price = calculatePrice(listing, dates.checkin, dates.checkout);
  $('#detail-price-breakdown').innerHTML = priceBreakdownHTML(listing, price);
  $('#detail-nights-label').textContent = price.nights ? `${price.nights} ${price.nights === 1 ? 'night' : 'nights'}` : 'Select your dates';
  const request = $('#detail-request');
  request.disabled = !price.nights || dates.guests < 1 || dates.guests > listing.capacity;
  request.textContent = dates.guests > listing.capacity ? 'Guest count exceeds capacity' : 'Request to book';
}
function openListing(id) {
  const listing = getListing(id);
  if (!listing) return;
  activeListingId = id;
  const searchDates = dateInputs();
  const checkin = searchDates.checkin || localDateOffset(14);
  let checkout = searchDates.checkout || localDateOffset(17);
  if (nightCount(checkin, checkout) < 1) checkout = localDateOffset(17);
  const galleryListings = listings.filter(item => item.id !== listing.id).slice(0, 4);
  const gallery = [listing, ...galleryListings].map(item => `<div class="gallery-image" role="img" aria-label="${escapeHtml(item.title)}" style="background-image:linear-gradient(0deg,rgba(20,15,15,.06),rgba(20,15,15,.02)),url('${escapeHtml(item.image)}')"></div>`).join('');
  const amenities = listing.amenities.map(amenity => `<div class="amenity-item"><i data-lucide="check"></i>${escapeHtml(amenity)}</div>`).join('');
  openModal(listing.title, `
    <div class="detail-gallery">${gallery}</div>
    <div class="detail-title-row"><div><h2>${escapeHtml(listing.title)}</h2><p>${escapeHtml(listing.location)} · ${plural(listing.reviews, 'review')}</p></div><span class="rating"><i data-lucide="star"></i>${Number(listing.rating).toFixed(2)}</span></div>
    <div class="detail-columns">
      <div>
        <div class="detail-specs"><span><i data-lucide="users-round"></i>Up to ${plural(listing.capacity, 'guest')}</span><span><i data-lucide="bed-double"></i>${plural(listing.bedrooms, 'bedroom')}</span><span><i data-lucide="bath"></i>${plural(listing.bathrooms, 'bathroom')}</span><span><i data-lucide="footprints"></i>${listing.walkMinutes} min to ${escapeHtml(listing.shul)}</span></div>
        <p class="detail-description">${escapeHtml(listing.description)}</p>
        <h3 class="amenity-heading">Thoughtful amenities</h3><div class="amenity-grid">${amenities}</div>
      </div>
      <aside>
        <div class="host-card"><div class="host-identity"><span class="host-avatar">${escapeHtml(listing.hostInitials || 'H')}</span><div><strong>Hosted by ${escapeHtml(listing.host || 'ShalomStay Host')}</strong><small>${escapeHtml(listing.hostSince || 'Welcoming guests')}</small></div></div><p>Ask your host anything about the home, nearby shuls, or planning your stay.</p></div>
        <div class="price-card"><h3><strong>${money(listing.price)}</strong> / night <span id="detail-nights-label" class="text-xs text-gray-500"></span></h3>
          <div class="detail-date-grid"><input id="detail-checkin" type="date" min="${localDateOffset(0)}" value="${escapeHtml(checkin)}" aria-label="Check-in date"><input id="detail-checkout" type="date" min="${escapeHtml(checkin)}" value="${escapeHtml(checkout)}" aria-label="Check-out date"></div>
          <select class="detail-guests" id="detail-guests" aria-label="Number of guests">${Array.from({ length: listing.capacity }, (_, index) => `<option value="${index + 1}" ${index + 1 === Math.min(guestTotal(), listing.capacity) ? 'selected' : ''}>${index + 1} ${index === 0 ? 'guest' : 'guests'}</option>`).join('')}</select>
          <div class="detail-price-lines" id="detail-price-breakdown"></div>
          <button class="primary-button detail-book-button" id="detail-request" data-action="request-booking" data-id="${escapeHtml(listing.id)}">Request to book</button>
          <button class="primary-button message-host-button" data-action="open-chat" data-id="${escapeHtml(listing.id)}"><i data-lucide="message-circle"></i> Message host</button>
        </div>
      </aside>
    </div>`, true);
  updateDetailPrice();
}
function renderHostDashboard() {
  const pending = bookings.filter(booking => booking.status === 'Pending');
  const approved = bookings.filter(booking => booking.status === 'Approved');
  const revenue = approved.reduce((sum, booking) => sum + Number(booking.total || 0), 0);
  const stats = [
    ['Total listings', listings.length, 'house'],
    ['Pending requests', pending.length, 'clock-3'],
    ['Approved bookings', approved.length, 'calendar-check'],
    ['Demo revenue', money(revenue), 'wallet']
  ];
  $('#host-kpis').innerHTML = stats.map(([label, value, icon]) => `<article class="kpi-card"><div class="kpi-top"><span>${label}</span><span class="kpi-icon"><i data-lucide="${icon}"></i></span></div><p class="kpi-value">${value}</p><p class="kpi-note">${label === 'Demo revenue' ? 'From approved demo bookings' : 'Across your ShalomStay account'}</p></article>`).join('');
  $('#request-count').textContent = pending.length;
  $('#booking-requests').innerHTML = bookings.length ? bookings.slice().reverse().map(booking => {
    const listing = getListing(booking.listingId);
    return `<article class="request-card"><div class="request-main"><strong>${escapeHtml(booking.guestName)} · ${escapeHtml(listing?.title || booking.title)}</strong><p>${escapeHtml(booking.bookingId)} · ${escapeHtml(formatDate(booking.checkin))} – ${escapeHtml(formatDate(booking.checkout))} · ${booking.guests} ${booking.guests === 1 ? 'guest' : 'guests'} · ${money(booking.total)}</p><span class="status-pill ${bookingStatusClass(booking.status)}">${escapeHtml(bookingStatusLabel(booking.status))}</span></div><div class="request-actions"><button class="small-button approve" data-action="booking-status" data-id="${escapeHtml(booking.id)}" data-status="Approved" ${booking.status !== 'Pending' ? 'disabled' : ''}>Approve</button><button class="small-button" data-action="booking-status" data-id="${escapeHtml(booking.id)}" data-status="Declined" ${booking.status !== 'Pending' ? 'disabled' : ''}>Decline</button></div></article>`;
  }).join('') : '<div class="empty-dashboard">New guest booking requests will appear here.</div>';
  $('#host-listings').innerHTML = listings.map(listing => `<div class="host-listing-row"><img class="host-listing-thumb fallback-image" src="${escapeHtml(listing.image)}" alt=""><div class="host-listing-info"><strong>${escapeHtml(listing.title)}</strong><small>${escapeHtml(listing.location)} · ${money(listing.price)}/night</small></div><button class="availability-toggle ${listing.available ? 'on' : ''}" data-action="toggle-availability" data-id="${escapeHtml(listing.id)}">${listing.available ? 'Available' : 'Unavailable'}</button></div>`).join('');
  setImageFallbacks($('#host-listings'));
  refreshIcons($('#host-view'));
}
function showView(view) {
  currentView = view;
  $('#guest-view').classList.toggle('hidden', view !== 'guest');
  $('#host-view').classList.toggle('hidden', view !== 'host');
  $('#booking-view').classList.toggle('hidden', view !== 'booking');
  $('#my-bookings-view').classList.toggle('hidden', view !== 'my-bookings');
  $('#mode-toggle').textContent = view === 'host' ? 'Switch to Traveling' : 'Switch to Hosting';
  $('#my-bookings-button').classList.toggle('hidden', view === 'host');
  if (view === 'host') renderHostDashboard();
  if (view === 'my-bookings') renderMyBookings();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function renderBookingPage(booking) {
  const listing = getListing(booking.listingId);
  const title = booking.title || listing?.title || 'Your stay';
  const location = booking.location || listing?.location || '';
  const photo = booking.image || listing?.image || SEED_LISTINGS[0].image;
  const host = booking.host || listing?.host || 'ShalomStay Host';
  const hostInitials = booking.hostInitials || listing?.hostInitials || 'H';
  const shul = booking.shul || listing?.shul || 'Nearby shul';
  const walkMinutes = booking.walkMinutes || listing?.walkMinutes || 0;
  const status = bookingStatusLabel(booking.status);
  const nights = booking.price?.nights ?? nightCount(booking.checkin, booking.checkout);
  const rate = booking.price?.rate ?? booking.rate;
  const price = booking.price || calculatePrice({ price: rate }, booking.checkin, booking.checkout);
  $('#booking-view').innerHTML = `
    <div class="booking-heading"><span class="status-pill booking-status ${bookingStatusClass(booking.status)}">${escapeHtml(status)}</span><h1>Booking Confirmation &amp; Details</h1><p>Booking ID <strong>${escapeHtml(booking.bookingId)}</strong> <span class="booking-reference">· MagicPay reference ${escapeHtml(booking.paymentReference)}</span></p></div>
    <div class="booking-layout">
      <section class="booking-summary">
        <div class="booking-property"><img class="fallback-image" src="${escapeHtml(photo)}" alt="${escapeHtml(title)}"><div><span class="listing-amenity"><i data-lucide="utensils"></i>Kosher-friendly stay</span><h3>${escapeHtml(title)}</h3><p>${escapeHtml(location)}</p><span class="booking-shul"><i data-lucide="footprints"></i>${walkMinutes} min walk to ${escapeHtml(shul)}</span></div></div>
        <div class="booking-host"><span class="host-avatar">${escapeHtml(hostInitials)}</span><div><small>Hosted by</small><strong>${escapeHtml(host)}</strong></div></div>
        <div class="booking-details"><div><small>Check-in</small><strong>${escapeHtml(formatDate(booking.checkin))}</strong></div><div><small>Check-out</small><strong>${escapeHtml(formatDate(booking.checkout))}</strong></div><div><small>Nights</small><strong>${nights} ${nights === 1 ? 'night' : 'nights'}</strong></div><div><small>Guests</small><strong>${booking.guests} ${booking.guests === 1 ? 'Guest' : 'Guests'}</strong></div></div>
        <div class="booking-payment-card"><span class="payment-icon"><i data-lucide="${booking.paymentStatus === 'Captured' ? 'circle-check' : booking.paymentStatus === 'Released' ? 'circle-minus' : 'shield-check'}"></i></span><div><small>Payment summary</small><strong>${escapeHtml(paymentSummaryLabel(booking))}</strong><span>MagicPay reference: ${escapeHtml(booking.paymentReference)}</span></div></div>
        <div class="booking-actions"><button class="primary-button" data-action="my-bookings"><i data-lucide="calendar-check-2"></i> View All My Bookings</button><button class="outline-button" data-action="open-chat" data-id="${escapeHtml(booking.listingId)}"><i data-lucide="message-circle"></i> Message Host</button><button class="outline-button" data-action="back-to-stays"><i data-lucide="arrow-left"></i> Back to Listings</button></div>
      </section>
      <aside class="booking-side-stack"><section class="booking-price"><h2>Price breakdown</h2>${priceBreakdownHTML({ price: rate }, price)}<p class="fine-print">No real payment is collected in this demo.</p></section><section class="booking-reference-card"><small>Booking ID</small><strong>${escapeHtml(booking.bookingId)}</strong><small>Mock MagicPay reference</small><strong>${escapeHtml(booking.paymentReference)}</strong></section></aside>
    </div>`;
  setImageFallbacks($('#booking-view'));
  refreshIcons($('#booking-view'));
}
function renderMyBookings() {
  const page = $('#my-bookings-view');
  const orderedBookings = bookings.slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  page.innerHTML = `
    <div class="my-bookings-heading"><div><span class="eyebrow muted-eyebrow">YOUR SHALOMSTAY TRIPS</span><h1>My Bookings</h1><p>View requests and stay details in one place.</p></div><button class="outline-button" data-action="back-to-stays"><i data-lucide="arrow-left"></i> Back to Listings</button></div>
    <div class="my-bookings-list">${orderedBookings.length ? orderedBookings.map(booking => {
      const listing = getListing(booking.listingId);
      const image = booking.image || listing?.image || SEED_LISTINGS[0].image;
      return `<button class="my-booking-card" data-action="open-booking" data-id="${escapeHtml(booking.id)}"><img class="fallback-image" src="${escapeHtml(image)}" alt=""><span class="my-booking-info"><strong>${escapeHtml(booking.title || listing?.title || 'Your stay')}</strong><small>${escapeHtml(booking.bookingId)} · ${escapeHtml(formatDate(booking.checkin))} – ${escapeHtml(formatDate(booking.checkout))} · ${booking.guests} ${booking.guests === 1 ? 'guest' : 'guests'}</small><small>${escapeHtml(booking.location || listing?.location || '')}</small></span><span class="my-booking-end"><span class="status-pill ${bookingStatusClass(booking.status)}">${escapeHtml(bookingStatusLabel(booking.status))}</span><strong>${money(booking.total)}</strong></span><i class="my-booking-arrow" data-lucide="chevron-right"></i></button>`;
    }).join('') : `<div class="empty-bookings"><span class="empty-icon"><i data-lucide="calendar-days"></i></span><h2>No bookings yet</h2><p>Your booking requests and confirmed stays will show up here.</p><button class="primary-button" data-action="back-to-stays">Explore stays</button></div>`}</div>`;
  setImageFallbacks(page);
  refreshIcons(page);
}
function openBooking(id) {
  const booking = bookings.find(item => item.id === id);
  if (!booking) { toast('This booking could not be found.'); return; }
  currentBookingId = id;
  renderBookingPage(booking);
  showView('booking');
}
function startBooking(id) {
  const listing = getListing(id);
  if (!listing) return;
  if (!listing.available) { toast('This home is currently unavailable.'); return; }
  const { checkin, checkout, guests } = detailDateValues();
  const price = calculatePrice(listing, checkin, checkout);
  if (!price.nights) { toast('Please choose a valid check-in and check-out date.'); return; }
  if (guests > listing.capacity) { toast(`This home accommodates up to ${listing.capacity} guests.`); return; }
  checkoutDraft = {
    listingId: listing.id, title: listing.title, location: listing.location, image: listing.image,
    host: listing.host, hostInitials: listing.hostInitials, hostSince: listing.hostSince,
    shul: listing.shul, walkMinutes: listing.walkMinutes,
    checkin, checkout, guests, guestName: user?.name || 'Guest', guestEmail: user?.email || '',
    price, total: price.total, rate: listing.price
  };
  openCheckout();
}
function confirmBooking() {
  if (!checkoutDraft) { toast('Please choose a stay before submitting your booking request.'); return; }
  const booking = {
    ...checkoutDraft,
    id: `booking-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    status: 'Pending',
    paymentStatus: 'Pre-authorized',
    createdAt: new Date().toISOString()
  };
  ensureBookingIdentifiers(booking);
  bookings.push(booking);
  write(KEYS.bookings, bookings);
  updateBookingsBadge();
  currentBookingId = booking.id;
  checkoutDraft = null;
  closeModal();
  renderBookingPage(booking);
  showView('booking');
  toast('Booking request sent to your host.');
}
function openAuth(mode = 'login') {
  const signup = mode === 'signup';
  openModal(signup ? 'Create your account' : 'Welcome back', `
    <form id="auth-form" class="form-stack">
      ${signup ? '<div class="form-field"><label for="auth-name">Full name</label><input id="auth-name" name="name" autocomplete="name" placeholder="Your name" required></div>' : ''}
      <div class="form-field"><label for="auth-email">Email address</label><input id="auth-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" required></div>
      <div class="form-field"><label for="auth-password">Password</label><input id="auth-password" name="password" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" minlength="4" placeholder="At least 4 characters" required></div>
      <p class="form-hint">Demo sign-in only. Your account details stay in this browser.</p>
      <button class="primary-button modal-submit" type="submit">${signup ? 'Create account' : 'Login'}</button>
    </form>`);
}
function openFilters() {
  openModal('Find your kind of stay', `
    <form id="filters-form" class="form-stack">
      <div class="filter-options">
        <label class="check-option"><input type="checkbox" name="strict" ${filters.strict ? 'checked' : ''}> Strict kosher kitchen with separate meat and dairy</label>
        <label class="check-option"><input type="checkbox" name="shul" ${filters.shul ? 'checked' : ''}> Under 5 minutes’ walk to a shul</label>
        <label class="check-option"><input type="checkbox" name="shabbat" ${filters.shabbat ? 'checked' : ''}> Shabbat-friendly amenities</label>
        <label class="check-option"><input type="checkbox" name="pool" ${filters.pool ? 'checked' : ''}> Private pool</label>
      </div>
      <div><div class="range-row"><label class="form-label" for="max-price">Maximum price per night</label><strong id="max-price-value">${money(filters.maxPrice)}</strong></div><input class="filter-price" id="max-price" name="maxPrice" type="range" min="100" max="1000" step="25" value="${filters.maxPrice}"></div>
      <button class="primary-button modal-submit" type="submit">Show matching stays</button>
      <button class="outline-button" type="button" data-action="reset-filters">Reset filters</button>
    </form>`);
}
function openAccount() {
  if (!user) return;
  openModal('Your account', `<div class="host-identity"><span class="host-avatar">${escapeHtml(user.name.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase())}</span><div><strong>${escapeHtml(user.name)}</strong><small>${escapeHtml(user.email)}</small></div></div><button class="outline-button" data-action="logout">Log out</button>`);
}
function openAddListing() {
  openModal('Add a new listing', `
    <form id="listing-form" class="form-stack">
      <div class="form-field"><label for="listing-title">Listing name</label><input id="listing-title" name="title" required placeholder="e.g. Sunny Shabbat Retreat"></div>
      <div class="form-field"><label for="listing-location">City and region</label><input id="listing-location" name="location" required placeholder="e.g. Miami Beach, Florida"></div>
      <div class="form-field"><label for="listing-shul">Nearby shul</label><input id="listing-shul" name="shul" required placeholder="Synagogue name"></div>
      <div class="form-field"><label for="listing-image">Photo URL (optional)</label><input id="listing-image" name="image" type="url" placeholder="https://example.com/photo.jpg"><span class="form-hint">Leave blank to use a graceful photo fallback.</span></div>
      <div class="form-field"><label for="listing-price">Price per night (USD)</label><input id="listing-price" name="price" type="number" min="50" max="5000" required value="250"></div>
      <div class="form-field"><label for="listing-capacity">Guest capacity</label><input id="listing-capacity" name="capacity" type="number" min="1" max="30" required value="6"></div>
      <div class="form-field"><label for="listing-walk">Minutes’ walk to shul</label><input id="listing-walk" name="walkMinutes" type="number" min="1" max="60" required value="5"></div>
      <div class="filter-options">
        <label class="check-option"><input type="checkbox" name="strict" checked> Strict kosher kitchen</label>
        <label class="check-option"><input type="checkbox" name="shabbat" checked> Shabbat-friendly</label>
        <label class="check-option"><input type="checkbox" name="pool"> Private pool</label>
      </div>
      <button class="primary-button modal-submit" type="submit">Add listing</button>
    </form>`);
}
function chatMessagesHTML(id) {
  const messages = chats[id] || [];
  if (!messages.length) return '<div class="chat-message host">Hello! Thanks for reaching out. How can I help with your stay?<span class="chat-time">Host · just now</span></div>';
  return messages.map(message => `<div class="chat-message ${message.from === 'guest' ? 'guest' : 'host'}">${escapeHtml(message.text)}<span class="chat-time">${message.from === 'guest' ? 'You' : 'Host'} · ${escapeHtml(message.time)}</span></div>`).join('');
}
function openChat(id) {
  const listing = getListing(id);
  if (!listing) return;
  $('#modal-root').innerHTML += `
    <aside class="chat-drawer" role="dialog" aria-modal="true" aria-label="Message ${escapeHtml(listing.host)}">
      <header class="chat-heading"><span class="host-avatar">${escapeHtml(listing.hostInitials || 'H')}</span><div><strong>${escapeHtml(listing.host || 'ShalomStay Host')}</strong><small>${escapeHtml(listing.title)}</small></div><button class="icon-button" data-action="close-chat" aria-label="Close chat"><i data-lucide="x"></i></button></header>
      <div class="chat-note">Ask about the home, shul walk times, or Shabbat amenities before you book.</div>
      <div class="chat-messages" id="chat-messages">${chatMessagesHTML(id)}</div>
      <form id="chat-form" class="chat-form" data-id="${escapeHtml(id)}"><input name="message" aria-label="Your message" placeholder="Write a message…" autocomplete="off" required><button aria-label="Send message"><i data-lucide="send"></i></button></form>
    </aside>`;
  refreshIcons($('#modal-root'));
  $('#chat-messages').scrollTop = $('#chat-messages').scrollHeight;
}
function updateGuestSummary() {
  $('#adult-count').textContent = guestCounts.adults;
  $('#child-count').textContent = guestCounts.children;
  $('#guest-summary').textContent = `${guestTotal()} ${guestTotal() === 1 ? 'guest' : 'guests'}`;
}
function updateFilterChips() {
  $$('[data-filter]').forEach(chip => {
    const key = chip.dataset.filter;
    chip.classList.toggle('active', Boolean(filters[key]));
    chip.setAttribute('aria-pressed', Boolean(filters[key]));
  });
}
function goHome() {
  closeModal();
  showView('guest');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function switchMode() {
  closeModal();
  if (currentView === 'host') {
    showView('guest');
    toast('You’re now browsing as a traveler.');
  } else {
    showView('host');
    toast('Welcome to your hosting dashboard.');
  }
}
function setBookingStatus(id, status) {
  const booking = bookings.find(item => item.id === id);
  if (!booking || booking.status !== 'Pending') return;
  booking.status = status;
  booking.paymentStatus = status === 'Approved' ? 'Captured' : 'Released';
  write(KEYS.bookings, bookings);
  updateBookingsBadge();
  renderHostDashboard();
  if (currentView === 'my-bookings') renderMyBookings();
  if (currentView === 'booking' && currentBookingId === id) renderBookingPage(booking);
  toast(status === 'Approved' ? 'Booking request approved.' : 'Booking request declined.');
}

document.addEventListener('click', event => {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;
  const actionElement = target.closest('[data-action]');
  const action = actionElement?.dataset.action;
  if (target.closest('#guest-trigger')) {
    const popover = $('#guest-popover');
    popover.classList.toggle('hidden');
    $('#guest-trigger').setAttribute('aria-expanded', String(!popover.classList.contains('hidden')));
    return;
  }
  if (target.closest('#guest-popover')) {
    if (target.closest('[data-action="close-guests"]')) {
      $('#guest-popover').classList.add('hidden');
      $('#guest-trigger').setAttribute('aria-expanded', 'false');
      return;
    }
    const stepper = target.closest('[data-guest]');
    if (stepper) {
      const type = stepper.dataset.guest;
      guestCounts[type] = Math.max(type === 'adults' ? 1 : 0, Math.min(20, guestCounts[type] + Number(stepper.dataset.delta)));
      updateGuestSummary();
      renderListings();
    }
    return;
  }
  if (target.closest('[data-filter]')) {
    const chip = target.closest('[data-filter]');
    filters[chip.dataset.filter] = !filters[chip.dataset.filter];
    updateFilterChips();
    renderListings();
    toast(filters[chip.dataset.filter] ? 'Filter applied.' : 'Filter removed.');
    return;
  }
  if (!action) return;
  switch (action) {
    case 'home': event.preventDefault(); goHome(); break;
    case 'toggle-mode': switchMode(); break;
    case 'auth': openAuth(actionElement.dataset.mode); break;
    case 'account-menu': openAccount(); break;
    case 'logout':
      user = null; write(KEYS.user, user); renderUser(); closeModal(); toast('You’ve been logged out.'); break;
    case 'close-modal': closeModal(); break;
    case 'backdrop-close': if (target === actionElement) closeModal(); break;
    case 'close-chat': $('.chat-drawer')?.remove(); break;
    case 'open-filters': openFilters(); break;
    case 'reset-filters':
      filters = { strict: false, shul: false, shabbat: false, pool: false, maxPrice: 1000 };
      updateFilterChips(); renderListings(); openFilters(); toast('Filters reset.'); break;
    case 'close-guests':
      $('#guest-popover').classList.add('hidden'); $('#guest-trigger').setAttribute('aria-expanded', 'false'); break;
    case 'wishlist': {
      event.stopPropagation();
      const id = actionElement.dataset.id;
      wishlist = wishlist.includes(id) ? wishlist.filter(item => item !== id) : [...wishlist, id];
      write(KEYS.wishlist, wishlist); renderListings();
      toast(wishlist.includes(id) ? 'Added to your wishlist.' : 'Removed from your wishlist.');
      break;
    }
    case 'open-listing': openListing(actionElement.dataset.id); break;
    case 'request-booking': startBooking(actionElement.dataset.id); break;
    case 'open-chat': openChat(actionElement.dataset.id); break;
    case 'sort':
      sortedByPrice = !sortedByPrice;
      $('#sort-label').textContent = sortedByPrice ? 'Price: low to high' : 'Recommended';
      renderListings(); toast(sortedByPrice ? 'Sorted by price.' : 'Showing recommended stays.'); break;
    case 'clear-filters':
      searchQuery = ''; $('#search-location').value = '';
      filters = { strict: false, shul: false, shabbat: false, pool: false, maxPrice: 1000 };
      updateFilterChips(); renderListings(); toast('Search filters cleared.'); break;
    case 'scroll-listings': $('#listing-grid').scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
    case 'add-listing': openAddListing(); break;
    case 'booking-status': setBookingStatus(actionElement.dataset.id, actionElement.dataset.status); break;
    case 'my-bookings':
      closeModal(); showView('my-bookings'); toast('Your bookings are up to date.'); break;
    case 'open-booking': openBooking(actionElement.dataset.id); break;
    case 'toggle-availability': {
      const listing = getListing(actionElement.dataset.id);
      if (listing) {
        listing.available = !listing.available;
        persistListings(); renderHostDashboard(); renderListings();
        toast(`${listing.title} is now ${listing.available ? 'available' : 'unavailable'}.`);
      }
      break;
    }
    case 'back-to-stays': showView('guest'); toast('You can keep exploring stays.'); break;
    case 'fill-demo-card': fillDemoCard(); break;
    case 'help': toast('We’re here to help! Send a note to hello@shalomstay.example.'); break;
    default: break;
  }
});

document.addEventListener('submit', event => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  if (form.id === 'search-form') {
    event.preventDefault();
    const checkin = $('#search-checkin').value;
    const checkout = $('#search-checkout').value;
    if ((checkin || checkout) && nightCount(checkin, checkout) < 1) {
      toast('Check-out must be after check-in.'); return;
    }
    searchQuery = $('#search-location').value.trim();
    renderListings();
    $('#listing-grid').scrollIntoView({ behavior: 'smooth', block: 'start' });
    const count = filteredListings().length;
    toast(count ? `Found ${count} ${count === 1 ? 'stay' : 'stays'} for your search.` : 'No stays match your search yet.');
  } else if (form.id === 'auth-form') {
    event.preventDefault();
    const values = new FormData(form);
    const email = String(values.get('email')).trim();
    const name = String(values.get('name') || email.split('@')[0].replace(/[._-]/g, ' ')).trim();
    user = { name, email };
    write(KEYS.user, user);
    renderUser(); closeModal();
    toast(`Welcome${name ? `, ${name.split(' ')[0]}` : ''}! You’re signed in.`);
  } else if (form.id === 'filters-form') {
    event.preventDefault();
    const values = new FormData(form);
    filters = {
      strict: values.has('strict'), shul: values.has('shul'), shabbat: values.has('shabbat'), pool: values.has('pool'),
      maxPrice: Number(values.get('maxPrice')) || 1000
    };
    updateFilterChips(); renderListings(); closeModal();
    toast('Your filters are applied.');
  } else if (form.id === 'listing-form') {
    event.preventDefault();
    const values = new FormData(form);
    const location = String(values.get('location')).trim();
    const city = location.split(',')[0].trim();
    const seed = SEED_LISTINGS[listings.length % SEED_LISTINGS.length];
    const title = String(values.get('title')).trim();
    const listing = {
      id: `listing-${Date.now()}`, title, location, region: city, shul: String(values.get('shul')).trim(),
      walkMinutes: Number(values.get('walkMinutes')), price: Number(values.get('price')),
      rating: 5, reviews: 0, bedrooms: 2, bathrooms: 1, beds: 3, capacity: Number(values.get('capacity')),
      kosher: true, strict: values.has('strict'), shabbat: values.has('shabbat'), pool: values.has('pool'), available: true,
      image: String(values.get('image')).trim() || seed.image,
      description: `A welcoming kosher-friendly stay in ${city}, thoughtfully prepared for a comfortable visit.`,
      host: user?.name || 'You', hostSince: 'Hosting with ShalomStay', hostInitials: (user?.name || 'You').split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase(),
      amenities: ['Separate meat and dairy sinks', 'Hotplate and urn', 'Shabbat timer', 'Eruv information provided']
    };
    listings.push(listing);
    persistListings(); closeModal(); renderHostDashboard(); renderListings();
    toast(`${title} is now live on ShalomStay.`);
  } else if (form.id === 'chat-form') {
    event.preventDefault();
    const input = $('input[name="message"]', form);
    const message = input.value.trim();
    if (!message) return;
    const id = form.dataset.id;
    chats[id] = chats[id] || [];
    chats[id].push({ from: 'guest', text: message, time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) });
    write(KEYS.chats, chats);
    input.value = '';
    $('#chat-messages').innerHTML = chatMessagesHTML(id);
    $('#chat-messages').scrollTop = $('#chat-messages').scrollHeight;
    toast('Message sent to your host.');
    window.setTimeout(() => {
      const listing = getListing(id);
      const replies = [
        `Thanks for reaching out! ${listing?.walkMinutes || 'A few'} minutes’ walk to the shul, and I’m happy to answer any questions.`,
        'Thank you for your note! The home is prepared with Shabbat in mind. Let me know if there’s anything else you’d like to know.',
        'It would be lovely to host you. I’m happy to help you plan a comfortable stay!'
      ];
      chats[id] = chats[id] || [];
      chats[id].push({ from: 'host', text: replies[chats[id].length % replies.length], time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) });
      write(KEYS.chats, chats);
      const messageArea = $('#chat-messages');
      if ($('.chat-drawer') && form.dataset.id === id) {
        messageArea.innerHTML = chatMessagesHTML(id);
        messageArea.scrollTop = messageArea.scrollHeight;
      }
      toast('Your host sent a reply.');
    }, 1100);
  } else if (form.id === 'payment-form') {
    event.preventDefault();
    confirmBooking();
  }
});

document.addEventListener('input', event => {
  const target = event.target;
  if (target.id === 'max-price') $('#max-price-value').textContent = money(Number(target.value));
  if (target.id === 'detail-checkin' || target.id === 'detail-checkout' || target.id === 'detail-guests') {
    if (target.id === 'detail-checkin') $('#detail-checkout').min = target.value;
    updateDetailPrice();
  }
});
document.addEventListener('change', event => {
  if (event.target.id === 'search-checkin') {
    const checkout = $('#search-checkout');
    checkout.min = event.target.value;
    if (checkout.value && checkout.value <= event.target.value) checkout.value = '';
  }
  if (event.target.id === 'search-checkout' && $('#search-checkin').value && event.target.value <= $('#search-checkin').value) {
    event.target.value = '';
    toast('Check-out must be after check-in.');
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    if ($('.chat-drawer')) $('.chat-drawer').remove();
    else closeModal();
  }
  if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.listing-card')) {
    event.preventDefault();
    openListing(event.target.dataset.id);
  }
});
window.addEventListener('storage', event => {
  if (!Object.values(KEYS).includes(event.key)) return;
  if (event.key === KEYS.listings) listings = read(KEYS.listings, listings);
  if (event.key === KEYS.bookings) {
    bookings = read(KEYS.bookings, bookings);
    bookings.forEach(ensureBookingIdentifiers);
    updateBookingsBadge();
  }
  if (event.key === KEYS.wishlist) wishlist = read(KEYS.wishlist, wishlist);
  if (event.key === KEYS.chats) chats = read(KEYS.chats, chats);
  if (event.key === KEYS.user) { user = read(KEYS.user, null); renderUser(); }
  renderListings();
  if (currentView === 'host') renderHostDashboard();
  if (currentView === 'my-bookings') renderMyBookings();
  if (currentView === 'booking') {
    const booking = bookings.find(item => item.id === currentBookingId);
    if (booking) renderBookingPage(booking);
  }
});

function fillDemoCard() {
  if (!$('#payment-form')) { toast('Open secure checkout to fill the demo card.'); return; }
  $('#payment-name').value = 'Demo Guest';
  $('#payment-number').value = '4242 4242 4242 4242';
  $('#payment-expiry').value = '12 / 30';
  $('#payment-cvc').value = '123';
  toast('Demo card details filled.');
}
function openCheckout() {
  if (!checkoutDraft) { toast('Choose a stay before opening secure checkout.'); return; }
  openModal('Secure Checkout — Powered by MagicPay (Demo Preview)', `
    <div class="demo-banner">Demo Preview Only — No real card will be charged. Your card is only pre-authorized until the host approves your request.</div>
    <div class="checkout-card"><div class="checkout-brand"><i data-lucide="shield-check"></i> MagicPay</div><div class="checkout-card-number">4242 &nbsp; •••• &nbsp; •••• &nbsp; 4242</div><div class="checkout-card-bottom"><span>Demo card</span><span>Secure pre-authorization</span></div></div>
    <div class="price-line total"><span>Stay total</span><span>${money(checkoutDraft.total)}</span></div>
    <form id="payment-form" class="form-stack">
      <div class="form-field"><label for="payment-name">Name on card</label><input id="payment-name" autocomplete="cc-name" required></div>
      <div class="form-field"><label for="payment-number">Card number</label><input id="payment-number" inputmode="numeric" autocomplete="cc-number" required></div>
      <div class="detail-date-grid"><div class="form-field"><label for="payment-expiry">Expiry</label><input id="payment-expiry" autocomplete="cc-exp" required></div><div class="form-field"><label for="payment-cvc">CVV</label><input id="payment-cvc" inputmode="numeric" autocomplete="cc-csc" required></div></div>
      <button class="outline-button fill-demo-button" type="button" data-action="fill-demo-card"><i data-lucide="wand-sparkles"></i> Fill Demo Card</button>
      <button class="primary-button modal-submit" type="submit"><i data-lucide="lock-keyhole"></i> Submit Booking Request</button>
    </form>
    <p class="policy-note">MagicPay will only simulate a pre-authorization. No card information is saved and no payment will be sent or processed.</p>`);
}

updateBrand();
$('#year').textContent = new Date().getFullYear();
$('#search-checkin').min = localDateOffset(0);
$('#search-checkout').min = localDateOffset(1);
$('#search-checkin').value = localDateOffset(14);
$('#search-checkout').value = localDateOffset(17);
updateGuestSummary();
renderUser();
updateBookingsBadge();
renderListings();
refreshIcons();
