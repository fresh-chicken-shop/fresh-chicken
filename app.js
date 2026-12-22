// ==========================================
// FRESH CHICKEN - APP.JS
// ==========================================

const sb = window.supabase.createClient(window.FC.url, window.FC.key);
const DELIVERY_FEE = 5;
const MOMO_NOTE = 'MTN MoMo: <b>0547864825</b> — Faith Kwasi Nyarko';

// ---------- PRODUCTS ----------
// Photos go in public/products/<id>.jpg. The emoji shows if a photo is missing.
let products = [
  { id: 'sausage', name: 'Sausage', cat: 'Extras', emoji: '🌭', options: [['1 pack', 20]] },
  { id: 'gizzard', name: 'Gizzard', cat: 'Extras', emoji: '🍗', options: [['1 pack', 40]] },
  { id: 'thighs', name: 'Chicken Thighs', cat: 'Chicken', emoji: '🍗',
    options: [['Small', 30], ['Medium', 40], ['Large', 50], ['X-Large', 60]] },
  { id: 'drumsticks', name: 'Chicken Drumsticks', cat: 'Chicken', emoji: '🍗',
    options: [['5 pcs', 45], ['7 pcs', 60], ['10 pcs', 90], ['12 pcs', 100], ['15 pcs', 130], ['20 pcs', 160]] },
  { id: 'back', name: 'Chicken Back', cat: 'Chicken', emoji: '🦴',
    options: [['4 pcs', 20], ['6 pcs', 30], ['8 pcs', 40], ['10 pcs', 50]] },
  { id: 'tilapia', name: 'Fresh Tilapia', cat: 'Fish', emoji: '🐟', options: [['2 pcs', 50], ['3 pcs', 60]] },
  { id: 'breast', name: 'Chicken Breast', cat: 'Chicken', emoji: '🍗', options: [['3 pcs', 60]] }
];

let fixedBoxes = [
  { id: 'classic', name: 'Classic Combo', price: 170,
    items: ['1 pack sausage', '3 pcs chicken breast', '2 pcs tilapia', '5 pcs chicken back', '5 pcs drumsticks'] },
  { id: 'deluxe', name: 'Deluxe Combo', price: 210, items: ['Classic Combo', '1 pack gizzard'] }
];

// ---------- HELPERS ----------
let cart = JSON.parse(localStorage.getItem('fc_cart') || '[]');
const $ = (s) => document.querySelector(s);
const money = (n) => `GH₵${Number(n).toFixed(0)}`;
const subtotal = () => cart.reduce((sum, i) => sum + i.price * i.qty, 0);

// ---------- SHOP OPEN / CLOSED ----------
let shop = { open: true, message: '' };
const CLOSED_TEXT = 'We are closed right now, so orders are paused. You can still browse.';

async function loadShop() {
  const { data } = await sb.from('settings').select('key,value');
  const m = Object.fromEntries((data || []).map((r) => [r.key, r.value]));
  shop = { open: m.shop_open !== 'false', message: m.closed_message || '' };
  const banner = $('#closedBanner');
  banner.classList.toggle('hidden', shop.open);
  banner.textContent = shop.message || CLOSED_TEXT;
}

function save() {
  localStorage.setItem('fc_cart', JSON.stringify(cart));
  renderCart();
}

function flashAdded(button) {
  if (!button) return;
  const original = button.textContent;
  button.textContent = 'Added ✓';
  button.classList.add('added');
  setTimeout(() => { button.textContent = original; button.classList.remove('added'); }, 900);
  const badge = $('#cartCount');
  badge.classList.remove('pulse');
  void badge.offsetWidth;
  badge.classList.add('pulse');
}

function add(item) {
  const existing = cart.find((i) => i.key === item.key);
  if (existing) existing.qty++;
  else cart.push({ ...item, qty: 1 });
  save(); // the cart does not open automatically
}

const optionList = (p) =>
  p.options.map((o, i) => `<option value="${i}">${o[0]} — ${money(o[1])}</option>`).join('');

const productImage = (p) =>
  `<img src="public/products/${p.id}.jpg" alt="${p.name}" loading="lazy"
        onerror="this.replaceWith(document.createTextNode('${p.emoji}'))">`;

// ---------- PRODUCTS ----------
function renderProducts(category = 'all') {
  const root = $('#products');
  root.innerHTML = products
    .filter((p) => category === 'all' || p.cat === category)
    .map((p) => `
      <article class="card">
        <div class="product-img">${productImage(p)}</div>
        <h3>${p.name}</h3>
        <div class="cat">${p.cat}</div>
        <select data-prod="${p.id}">${optionList(p)}</select>
        <div class="price-row"><span class="price">${money(p.options[0][1])}</span></div>
        <button class="btn primary add-product" data-id="${p.id}" ${p.active === false ? 'disabled' : ''}>${p.active === false ? 'Sold out' : 'Add to cart'}</button>
      </article>`)
    .join('');

  root.querySelectorAll('select').forEach((select) => {
    select.onchange = () => {
      const p = products.find((x) => x.id === select.dataset.prod);
      select.closest('.card').querySelector('.price').textContent = money(p.options[select.value][1]);
    };
  });

  root.querySelectorAll('.add-product').forEach((button) => {
    button.onclick = () => {
      const p = products.find((x) => x.id === button.dataset.id);
      const option = p.options[button.closest('.card').querySelector('select').value];
      add({ key: `${p.id}-${option[0]}`, name: p.name, option: option[0], price: option[1] });
      flashAdded(button);
    };
  });
}

// ---------- CUSTOM FRESH BOX ----------
function renderBuilder() {
  const root = $('#builderItems');
  root.innerHTML = products.filter((p) => p.active !== false).map((p) => `
    <div class="builder-item">
      <div><b>${p.name}</b><div class="cat">Choose an option</div></div>
      <select data-builder="${p.id}">${optionList(p)}<option value="-1">Don't add</option></select>
    </div>`).join('');
  root.querySelectorAll('select').forEach((s) => (s.onchange = updateBox));
  updateBox();
}

function boxItems() {
  return [...document.querySelectorAll('[data-builder]')]
    .filter((s) => s.value !== '-1')
    .map((s) => {
      const p = products.find((x) => x.id === s.dataset.builder);
      const o = p.options[s.value];
      return { name: p.name, option: o[0], price: o[1] };
    });
}

function updateBox() {
  const items = boxItems();
  const original = items.reduce((t, i) => t + i.price, 0);
  const discount = original > 0 ? 10 : 0;
  const total = Math.max(0, original - discount);
  $('#boxOriginal').textContent = money(original);
  $('#boxDiscount').textContent = `- ${money(discount)}`;
  $('#boxTotal').textContent = money(total);
  window._box = { items, original, discount, total };
}

$('#addBox').onclick = () => {
  const box = window._box;
  if (!box || !box.items.length) return alert('Select at least one product.');
  add({ key: 'custom-' + Date.now(), name: 'Custom Fresh Box',
        option: `${box.items.length} selected items`, price: box.total });
  flashAdded($('#addBox'));
};

// ---------- FIXED BOXES ----------
function renderFixedBoxes() {
  const root = $('#fixedBoxes');
  root.innerHTML = fixedBoxes.map((b) => `
    <article class="card">
      <div class="product-img"><img src="public/products/${b.id}.jpg" alt="${b.name}" loading="lazy"
           onerror="this.replaceWith(document.createTextNode('📦'))"></div>
      <span class="eyebrow">FRESH BOX</span>
      <h3>${b.name}</h3>
      <ul>${b.items.map((i) => `<li>${i}</li>`).join('')}</ul>
      <div class="price-row">
        <span class="price">${money(b.price)}</span>
        <button class="btn primary add-fixed" data-id="${b.id}" ${b.active === false ? 'disabled' : ''}>${b.active === false ? 'Sold out' : 'Add box'}</button>
      </div>
    </article>`).join('');

  root.querySelectorAll('.add-fixed').forEach((button) => {
    button.onclick = () => {
      const b = fixedBoxes.find((x) => x.id === button.dataset.id);
      add({ key: b.id, name: b.name, option: 'Fixed Combo', price: b.price });
      flashAdded(button);
    };
  });
}

// ---------- CART ----------
function renderCart() {
  const root = $('#cartItems');
  $('#cartCount').textContent = cart.reduce((t, i) => t + i.qty, 0);
  $('#cartTotal').textContent = money(subtotal());
  root.className = 'drawer-body';

  if (!cart.length) {
    root.innerHTML = '<div style="padding:30px;text-align:center;color:#746c68">Your cart is empty 🛒</div>';
    return;
  }

  root.innerHTML = cart.map((item, i) => `
    <div class="cart-row">
      <div>
        <b>${item.name}</b>
        <div class="cat">${item.option}</div>
        <div class="price">${money(item.price * item.qty)}</div>
      </div>
      <div class="qty">
        <button data-dec="${i}">−</button><b>${item.qty}</b>
        <button data-inc="${i}">+</button><button data-del="${i}">×</button>
      </div>
    </div>`).join('');

  root.querySelectorAll('[data-inc]').forEach((b) => (b.onclick = () => { cart[+b.dataset.inc].qty++; save(); }));
  root.querySelectorAll('[data-dec]').forEach((b) => (b.onclick = () => {
    const i = +b.dataset.dec;
    if (--cart[i].qty <= 0) cart.splice(i, 1);
    save();
  }));
  root.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => { cart.splice(+b.dataset.del, 1); save(); }));
}

function openCart() { $('#cartPanel').classList.add('open'); $('#backdrop').classList.add('show'); }
function closeCart() { $('#cartPanel').classList.remove('open'); $('#backdrop').classList.remove('show'); }

// ---------- CHECKOUT ----------
const fulfilment = () => document.querySelector('input[name="fulfil"]:checked').value;
const isScheduled = () => document.querySelector('input[name="delivery"]:checked').value === 'scheduled';

function refreshCheckout() {
  const pickup = fulfilment() === 'pickup';
  const scheduled = isScheduled();

  $('#checkoutTotal').textContent = money(subtotal() + (pickup ? 0 : DELIVERY_FEE));
  $('#locationWrap').classList.toggle('hidden', pickup);
  $('#location').required = !pickup;
  $('#scheduleFields').classList.toggle('hidden', !scheduled);
  $('#date').required = scheduled;

  if (scheduled) {
    document.querySelector('input[name="payment"][value="after"]').checked = true;
    $('#paymentNote').innerHTML =
      `Scheduled orders are placed first and paid after placing the order. ${MOMO_NOTE}`;
  } else {
    $('#paymentNote').innerHTML = MOMO_NOTE;
  }
}

function openCheckout() {
  if (!shop.open) return alert(shop.message || CLOSED_TEXT);
  if (!cart.length) return alert('Add something to your cart first.');
  closeCart();
  refreshCheckout();
  $('#checkoutModal').classList.add('show');
}

$('#checkoutForm').onsubmit = async (event) => {
  event.preventDefault();
  if (!cart.length) return;

  const pickup = fulfilment() === 'pickup';
  const scheduled = isScheduled();
  const phone = $('#phone').value.trim();

  const payload = {
    name: $('#name').value.trim(),
    phone,
    fulfilment: pickup ? 'pickup' : 'delivery',
    location: pickup ? 'Pickup' : $('#location').value,
    landmark: $('#landmark').value.trim(),
    delivery: scheduled ? 'scheduled' : 'same-day',
    date: scheduled ? $('#date').value : null,
    time: scheduled ? $('#time').value : null,
    payment: scheduled ? 'after' : document.querySelector('input[name="payment"]:checked').value,
    items: cart
  };

  const button = document.querySelector('.order-button');
  button.classList.add('is-animating');
  button.disabled = true;

  // Save the order and let the delivery animation finish, whichever takes longer.
  const [result] = await Promise.all([
    sb.rpc('place_order', { p: payload }),
    new Promise((resolve) => setTimeout(resolve, 3500))
  ]);

  button.classList.remove('is-animating');
  button.disabled = false;

  if (result.error || !result.data) {
    console.error('Order failed:', result.error);
    const closed = result.error && /closed/i.test(result.error.message || '');
    alert(closed ? (shop.message || CLOSED_TEXT) : 'Sorry, we could not place your order. Your cart is safe. Please try again or call 0552509943.');
    if (closed) loadShop();
    return;
  }

  const id = result.data;
  const total = subtotal() + (pickup ? 0 : DELIVERY_FEE);
  localStorage.setItem('fc_last_order', JSON.stringify({ id, phone }));
  const history = JSON.parse(localStorage.getItem('fc_orders') || '[]');
  history.unshift({ id, phone });
  localStorage.setItem('fc_orders', JSON.stringify(history.slice(0, 20)));

  cart = [];
  save();
  $('#checkoutModal').classList.remove('show');

  $('#successTitle').textContent = `Order ${id}`;
  $('#successText').textContent = scheduled
    ? `Your ${pickup ? 'pickup' : 'delivery'} is booked for ${payload.date} at ${payload.time}. Total: ${money(total)}, payable after placing the order. We will text you once it is accepted.`
    : `Your order has been received. Total: ${money(total)}. We will text you once it is accepted.`;
  $('#trackLink').href = `track.html?id=${encodeURIComponent(id)}&phone=${encodeURIComponent(phone)}`;
  $('#successModal').classList.add('show');
};

// ---------- BUTTONS ----------
document.querySelectorAll('.filter').forEach((button) => {
  button.onclick = () => {
    document.querySelectorAll('.filter').forEach((i) => i.classList.remove('active'));
    button.classList.add('active');
    renderProducts(button.dataset.cat);
  };
});

$('#cartBtn').onclick = openCart;
$('#closeCart').onclick = closeCart;
$('#backdrop').onclick = closeCart;
$('#checkoutBtn').onclick = openCheckout;
$('#closeCheckout').onclick = () => $('#checkoutModal').classList.remove('show');
$('#doneBtn').onclick = () => $('#successModal').classList.remove('show');
$('#accountBtn').onclick = () => { location.href = 'track.html'; };

document.querySelectorAll('input[name="fulfil"], input[name="delivery"]')
  .forEach((radio) => (radio.onchange = refreshCheckout));

// ---------- PRICES FROM THE DATABASE ----------
// The built-in list above is the backup if the database cannot be reached.
async function loadCatalog() {
  try {
    const { data, error } = await sb.from('products').select('*').order('sort');
    if (error || !data || !data.length) return;
    products = data.filter((r) => r.kind === 'item')
      .map((r) => ({ id: r.id, name: r.name, cat: r.cat, emoji: r.emoji, options: r.options, active: r.active }));
    fixedBoxes = data.filter((r) => r.kind === 'box')
      .map((r) => ({ id: r.id, name: r.name, price: r.options[0][1], items: r.contents || [], active: r.active }));
    cart.forEach((i) => {
      const p = products.find((x) => i.key.startsWith(x.id + '-'));
      const o = p && p.options.find((opt) => i.key === `${p.id}-${opt[0]}`);
      const b = fixedBoxes.find((x) => x.id === i.key);
      if (o) i.price = o[1];
      else if (b) i.price = b.price;
    });
    save();
  } catch (e) {
    console.error('Prices:', e);
  }
}

// ---------- INITIAL LOAD ----------
renderCart();
loadShop();
loadCatalog().finally(() => {
  renderProducts();
  renderBuilder();
  renderFixedBoxes();
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((e) => console.error('Service worker failed:', e));
  });
}
