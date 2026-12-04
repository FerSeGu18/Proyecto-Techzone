/* =========================================================
   TechZone - Lógica Global de Aplicación Web (js/app.js)
   Persistencia en localStorage:
     - tz_carrito   : Array de productos en el carrito
     - tz_favoritos : Array de IDs de productos favoritos
     - tz_pedidos   : Array de pedidos confirmados
     - tz_tema      : 'dark' | 'light'
   ========================================================= */

(function () {
  'use strict';

  const STORAGE_KEYS = {
    CART: 'tz_carrito',
    FAVORITES: 'tz_favoritos',
    ORDERS: 'tz_pedidos',
    THEME: 'tz_tema'
  };

  const VALID_COUPON = 'TECH10';
  const COUPON_DISCOUNT_RATE = 0.10;

  let appliedCoupon = null;
  let currentDrawerView = 'cart'; // 'cart' | 'checkout' | 'confirmation'
  let lastOrderConfirmed = null;

  // Estado de filtros (para celulares.html y laptops.html)
  let activeBrand = 'all';
  let onlyFavorites = false;
  let searchQuery = '';

  /* ==================== UTILIDADES ==================== */
  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.error('Error guardando en localStorage:', e);
    }
  }

  function formatMXN(amount) {
    return '$' + Number(amount || 0).toLocaleString('es-MX', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }) + ' MXN';
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ==================== NOTIFICACIONES (TOASTS) ==================== */
  function ensureToastContainer() {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
    return container;
  }

  function showToast(message, type = 'info') {
    const container = ensureToastContainer();
    const icons = {
      success: '✅',
      error: '❌',
      warning: '⚠️',
      info: 'ℹ️'
    };

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <span class="toast-icon">${icons[type] || icons.info}</span>
      <span class="toast-msg">${escapeHTML(message)}</span>
    `;

    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));

    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  /* ==================== MODO OSCURO / CLARO ==================== */
  function initTheme() {
    const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME);
    if (savedTheme === 'dark') {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.remove('dark-mode');
    }
    updateThemeButton();
  }

  function toggleTheme() {
    const isDark = document.body.classList.toggle('dark-mode');
    localStorage.setItem(STORAGE_KEYS.THEME, isDark ? 'dark' : 'light');
    updateThemeButton();
    showToast(isDark ? 'Modo oscuro activado' : 'Modo claro activado', 'info');
  }

  function updateThemeButton() {
    const btn = document.getElementById('theme-toggle-btn');
    if (!btn) return;
    const isDark = document.body.classList.contains('dark-mode');
    btn.innerHTML = isDark ? '☀️ Claro' : '🌙 Oscuro';
    btn.setAttribute('aria-label', isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
  }

  /* ==================== FAVORITOS (tz_favoritos) ==================== */
  function getFavorites() {
    const favs = readStorage(STORAGE_KEYS.FAVORITES, []);
    return Array.isArray(favs) ? favs : [];
  }

  function saveFavorites(favs) {
    writeStorage(STORAGE_KEYS.FAVORITES, favs);
  }

  function toggleFavorite(productId, productName) {
    const favs = getFavorites();
    const idx = favs.indexOf(productId);
    let added = false;

    if (idx === -1) {
      favs.push(productId);
      added = true;
    } else {
      favs.splice(idx, 1);
      added = false;
    }

    saveFavorites(favs);
    syncFavoriteButtons();
    updateFavoriteCounters();

    if (onlyFavorites) {
      applyCatalogFilters();
    }

    showToast(
      added
        ? `${productName || 'Producto'} agregado a favoritos`
        : `${productName || 'Producto'} eliminado de favoritos`,
      added ? 'success' : 'info'
    );
  }

  function syncFavoriteButtons() {
    const favs = getFavorites();
    document.querySelectorAll('.btn-fav').forEach((btn) => {
      const id = btn.dataset.id;
      const isFav = favs.includes(id);
      btn.classList.toggle('is-favorite', isFav);
      btn.setAttribute('aria-pressed', isFav ? 'true' : 'false');
      btn.title = isFav ? 'Quitar de favoritos' : 'Agregar a favoritos';
      btn.innerHTML = isFav ? '❤️' : '🤍';
    });
  }

  function updateFavoriteCounters() {
    const favs = getFavorites();
    const count = favs.length;

    // Contador en botón de filtro "Solo Favoritos" (si existe en la página)
    const favFilterCount = document.getElementById('fav-filter-count');
    if (favFilterCount) {
      // Mostrar cuántos favoritos existen en la página actual si hay tarjetas, o total global
      const cardsOnPage = Array.from(document.querySelectorAll('.device-card[data-id]'));
      if (cardsOnPage.length > 0) {
        const pageFavs = cardsOnPage.filter((c) => favs.includes(c.dataset.id)).length;
        favFilterCount.textContent = pageFavs;
      } else {
        favFilterCount.textContent = count;
      }
    }

    // Contador global de favoritos si existiera en el header
    document.querySelectorAll('.global-fav-count').forEach((el) => {
      el.textContent = count;
    });
  }

  /* ==================== BUSCADOR Y FILTROS ==================== */
  function initCatalogControls() {
    const grid = document.querySelector('.devices-grid');
    if (!grid) return;

    const cards = Array.from(grid.querySelectorAll('.device-card'));
    if (cards.length === 0) return;

    // Enriquecer cada tarjeta con texto de specs de su modal para búsquedas completas
    cards.forEach((card) => {
      const modalId = card.dataset.modal;
      let specsText = '';
      if (modalId) {
        const modalEl = document.getElementById(modalId);
        if (modalEl) {
          const infoEl = modalEl.querySelector('.modal-info');
          if (infoEl) specsText = infoEl.textContent || '';
        }
      }
      card.dataset.searchText = (
        (card.dataset.name || '') + ' ' +
        (card.dataset.brand || '') + ' ' +
        specsText
      ).toLowerCase();
    });

    // Construir botones de marca dinámicamente si existe el contenedor
    const brandContainer = document.getElementById('brand-filters');
    if (brandContainer) {
      const brands = Array.from(
        new Set(cards.map((c) => c.dataset.brand).filter(Boolean))
      );

      brandContainer.innerHTML = '';

      const allBtn = document.createElement('button');
      allBtn.type = 'button';
      allBtn.className = 'filter-btn active';
      allBtn.dataset.brand = 'all';
      allBtn.textContent = 'Todas';
      brandContainer.appendChild(allBtn);

      brands.forEach((brand) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'filter-btn';
        btn.dataset.brand = brand;
        btn.textContent = brand;
        brandContainer.appendChild(btn);
      });

      brandContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('.filter-btn');
        if (!btn) return;
        activeBrand = btn.dataset.brand;
        brandContainer.querySelectorAll('.filter-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        applyCatalogFilters();
      });
    }

    // Input de búsqueda
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.trim().toLowerCase();
        applyCatalogFilters();
      });
    }

    // Botón "Solo Favoritos"
    const favFilterBtn = document.getElementById('filter-favorites-btn');
    if (favFilterBtn) {
      favFilterBtn.addEventListener('click', () => {
        onlyFavorites = !onlyFavorites;
        favFilterBtn.classList.toggle('active', onlyFavorites);
        favFilterBtn.setAttribute('aria-pressed', onlyFavorites ? 'true' : 'false');
        applyCatalogFilters();
      });
    }

    syncFavoriteButtons();
    updateFavoriteCounters();
    applyCatalogFilters();
  }

  function applyCatalogFilters() {
    const grid = document.querySelector('.devices-grid');
    if (!grid) return;

    const cards = Array.from(grid.querySelectorAll('.device-card'));
    const favs = getFavorites();
    let visibleCount = 0;

    cards.forEach((card) => {
      const brand = card.dataset.brand || '';
      const id = card.dataset.id || '';
      const haystack = card.dataset.searchText || card.textContent.toLowerCase();

      const matchesBrand = activeBrand === 'all' || brand === activeBrand;
      const matchesFav = !onlyFavorites || favs.includes(id);
      const matchesSearch = !searchQuery || haystack.includes(searchQuery);

      const visible = matchesBrand && matchesFav && matchesSearch;
      card.style.display = visible ? '' : 'none';
      if (visible) visibleCount++;
    });

    const countEl = document.getElementById('results-count');
    if (countEl) {
      countEl.textContent = `Mostrando ${visibleCount} de ${cards.length} productos`;
    }

    let emptyEl = document.getElementById('catalog-empty-state');
    if (!emptyEl) {
      emptyEl = document.createElement('div');
      emptyEl.id = 'catalog-empty-state';
      emptyEl.className = 'empty-state';
      emptyEl.innerHTML = `
        <p>No se encontraron dispositivos con los filtros actuales.</p>
        <button type="button" class="btn-secondary" id="reset-filters-btn">Limpiar filtros</button>
      `;
      grid.insertAdjacentElement('afterend', emptyEl);

      emptyEl.querySelector('#reset-filters-btn').addEventListener('click', () => {
        activeBrand = 'all';
        onlyFavorites = false;
        searchQuery = '';
        const searchInput = document.getElementById('search-input');
        if (searchInput) searchInput.value = '';
        const favBtn = document.getElementById('filter-favorites-btn');
        if (favBtn) {
          favBtn.classList.remove('active');
          favBtn.setAttribute('aria-pressed', 'false');
        }
        document.querySelectorAll('#brand-filters .filter-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.brand === 'all');
        });
        applyCatalogFilters();
      });
    }

    emptyEl.style.display = visibleCount === 0 ? 'block' : 'none';
  }

  /* ==================== CARRITO DE COMPRAS (tz_carrito) ==================== */
  function getCart() {
    const cart = readStorage(STORAGE_KEYS.CART, []);
    return Array.isArray(cart) ? cart : [];
  }

  function saveCart(cart) {
    writeStorage(STORAGE_KEYS.CART, cart);
  }

  function getCartTotals(cart) {
    const subtotal = cart.reduce((acc, item) => acc + Number(item.price) * Number(item.qty), 0);
    const discount = appliedCoupon === VALID_COUPON ? Math.round(subtotal * COUPON_DISCOUNT_RATE) : 0;
    const total = Math.max(0, subtotal - discount);
    const totalItems = cart.reduce((acc, item) => acc + Number(item.qty), 0);
    return { subtotal, discount, total, totalItems };
  }

  function updateCartBadge() {
    const cart = getCart();
    const { totalItems } = getCartTotals(cart);
    document.querySelectorAll('.cart-count').forEach((el) => {
      el.textContent = totalItems;
    });
  }

  function addToCart(product) {
    if (!product || !product.id) return;
    const cart = getCart();
    const existing = cart.find((item) => item.id === product.id);

    if (existing) {
      existing.qty += 1;
    } else {
      cart.push({
        id: product.id,
        name: product.name,
        price: Number(product.price),
        img: product.img,
        qty: 1
      });
    }

    saveCart(cart);
    updateCartBadge();
    renderCartDrawer();
    showToast(`${product.name} agregado al carrito`, 'success');
  }

  function updateCartQty(productId, delta) {
    const cart = getCart();
    const idx = cart.findIndex((item) => item.id === productId);
    if (idx === -1) return;

    const item = cart[idx];
    item.qty += delta;

    if (item.qty <= 0) {
      cart.splice(idx, 1);
      showToast(`${item.name} eliminado del carrito`, 'info');
    }

    if (cart.length === 0) {
      appliedCoupon = null;
    }

    saveCart(cart);
    updateCartBadge();
    renderCartDrawer();
  }

  function removeFromCart(productId) {
    const cart = getCart();
    const idx = cart.findIndex((item) => item.id === productId);
    if (idx === -1) return;

    const removed = cart.splice(idx, 1)[0];
    if (cart.length === 0) {
      appliedCoupon = null;
    }

    saveCart(cart);
    updateCartBadge();
    renderCartDrawer();
    showToast(`${removed.name} eliminado del carrito`, 'info');
  }

  function clearCart() {
    saveCart([]);
    appliedCoupon = null;
    updateCartBadge();
    renderCartDrawer();
    showToast('Carrito vaciado', 'info');
  }

  function applyCouponCode(code) {
    const normalized = String(code || '').trim().toUpperCase();
    const feedback = document.getElementById('coupon-feedback');

    if (!normalized) {
      if (feedback) {
        feedback.textContent = 'Ingresa un código de cupón.';
        feedback.className = 'coupon-feedback error';
      }
      return;
    }

    if (normalized === VALID_COUPON) {
      appliedCoupon = VALID_COUPON;
      renderCartDrawer();
      showToast('Cupón TECH10 aplicado (10% de descuento)', 'success');
    } else {
      appliedCoupon = null;
      renderCartDrawer();
      const fb = document.getElementById('coupon-feedback');
      if (fb) {
        fb.textContent = 'Cupón inválido. Prueba con TECH10.';
        fb.className = 'coupon-feedback error';
      }
      showToast('Cupón no válido', 'error');
    }
  }

  function removeCoupon() {
    appliedCoupon = null;
    renderCartDrawer();
    showToast('Cupón removido', 'info');
  }

  /* ==================== SIDE DRAWER UI ==================== */
  function injectCartDrawer() {
    if (document.getElementById('cart-drawer')) return;

    const backdrop = document.createElement('div');
    backdrop.id = 'cart-backdrop';
    backdrop.className = 'cart-backdrop';
    backdrop.addEventListener('click', closeCartDrawer);

    const drawer = document.createElement('aside');
    drawer.id = 'cart-drawer';
    drawer.className = 'cart-drawer';
    drawer.setAttribute('aria-hidden', 'true');
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-label', 'Carrito de compras');

    drawer.innerHTML = `
      <div class="cart-drawer-header">
        <h2 id="cart-drawer-title">Tu Carrito</h2>
        <button type="button" class="cart-close-btn" id="cart-close-btn" aria-label="Cerrar carrito">&times;</button>
      </div>
      <div class="cart-drawer-body" id="cart-drawer-body"></div>
    `;

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    document.getElementById('cart-close-btn').addEventListener('click', closeCartDrawer);
  }

  function openCartDrawer(view = 'cart') {
    injectCartDrawer();
    currentDrawerView = view;
    renderCartDrawer();

    const backdrop = document.getElementById('cart-backdrop');
    const drawer = document.getElementById('cart-drawer');
    backdrop.classList.add('open');
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
  }

  function closeCartDrawer() {
    const backdrop = document.getElementById('cart-backdrop');
    const drawer = document.getElementById('cart-drawer');
    if (backdrop) backdrop.classList.remove('open');
    if (drawer) {
      drawer.classList.remove('open');
      drawer.setAttribute('aria-hidden', 'true');
    }
    document.body.classList.remove('no-scroll');
  }

  function renderCartDrawer() {
    const body = document.getElementById('cart-drawer-body');
    const title = document.getElementById('cart-drawer-title');
    if (!body || !title) return;

    if (currentDrawerView === 'confirmation' && lastOrderConfirmed) {
      title.textContent = '¡Pedido Confirmado!';
      renderConfirmationView(body, lastOrderConfirmed);
      return;
    }

    const cart = getCart();

    if (currentDrawerView === 'checkout') {
      if (cart.length === 0) {
        currentDrawerView = 'cart';
      } else {
        title.textContent = 'Finalizar Compra';
        renderCheckoutView(body, cart);
        return;
      }
    }

    title.textContent = 'Tu Carrito';
    renderCartItemsView(body, cart);
  }

  function renderCartItemsView(container, cart) {
    if (cart.length === 0) {
      container.innerHTML = `
        <div class="cart-empty">
          <div class="cart-empty-icon">🛒</div>
          <p>Tu carrito está vacío.</p>
          <p class="cart-empty-sub">Explora nuestros celulares y laptops para agregar productos.</p>
          <div class="cart-empty-links">
            <a href="celulares.html" class="btn-primary">Ver Celulares</a>
            <a href="laptops.html" class="btn-secondary">Ver Laptops</a>
          </div>
        </div>
      `;
      return;
    }

    const { subtotal, discount, total } = getCartTotals(cart);

    const itemsHTML = cart.map((item) => `
      <div class="cart-item" data-id="${escapeHTML(item.id)}">
        <img src="${escapeHTML(item.img)}" alt="${escapeHTML(item.name)}" class="cart-item-img">
        <div class="cart-item-info">
          <h4>${escapeHTML(item.name)}</h4>
          <p class="cart-item-price">${formatMXN(item.price)}</p>
          <div class="cart-item-controls">
            <button type="button" class="qty-btn" data-action="dec" data-id="${escapeHTML(item.id)}" aria-label="Disminuir cantidad">−</button>
            <span class="qty-value">${item.qty}</span>
            <button type="button" class="qty-btn" data-action="inc" data-id="${escapeHTML(item.id)}" aria-label="Aumentar cantidad">+</button>
            <button type="button" class="remove-item-btn" data-action="remove" data-id="${escapeHTML(item.id)}" aria-label="Eliminar producto">🗑️</button>
          </div>
        </div>
      </div>
    `).join('');

    container.innerHTML = `
      <div class="cart-items-list">${itemsHTML}</div>

      <div class="cart-coupon-box">
        <label for="coupon-input">Cupón de descuento (usa <strong>TECH10</strong>):</label>
        <div class="coupon-row">
          <input type="text" id="coupon-input" placeholder="Ej. TECH10" value="${appliedCoupon ? VALID_COUPON : ''}" ${appliedCoupon ? 'disabled' : ''}>
          ${appliedCoupon
            ? '<button type="button" id="remove-coupon-btn" class="btn-danger-outline">Quitar</button>'
            : '<button type="button" id="apply-coupon-btn" class="btn-secondary">Aplicar</button>'
          }
        </div>
        <div id="coupon-feedback" class="coupon-feedback ${appliedCoupon ? 'success' : ''}">
          ${appliedCoupon ? 'Cupón TECH10 aplicado (10% de descuento).' : ''}
        </div>
      </div>

      <div class="cart-summary">
        <div class="summary-row">
          <span>Subtotal</span>
          <span>${formatMXN(subtotal)}</span>
        </div>
        <div class="summary-row discount-row">
          <span>Descuento ${appliedCoupon ? '(10%)' : ''}</span>
          <span>-${formatMXN(discount)}</span>
        </div>
        <div class="summary-row total-row">
          <span>Total</span>
          <span>${formatMXN(total)}</span>
        </div>
      </div>

      <div class="cart-actions">
        <button type="button" id="go-checkout-btn" class="btn-primary btn-full">Finalizar Compra</button>
        <button type="button" id="clear-cart-btn" class="btn-danger-outline btn-full">Vaciar Carrito</button>
      </div>
    `;

    // Eventos de cantidades y eliminación
    container.querySelectorAll('.qty-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = btn.dataset.action === 'inc' ? 1 : -1;
        updateCartQty(btn.dataset.id, delta);
      });
    });

    container.querySelectorAll('.remove-item-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        removeFromCart(btn.dataset.id);
      });
    });

    const applyBtn = document.getElementById('apply-coupon-btn');
    if (applyBtn) {
      applyBtn.addEventListener('click', () => {
        const input = document.getElementById('coupon-input');
        applyCouponCode(input ? input.value : '');
      });
    }

    const removeCouponBtn = document.getElementById('remove-coupon-btn');
    if (removeCouponBtn) {
      removeCouponBtn.addEventListener('click', removeCoupon);
    }

    const checkoutBtn = document.getElementById('go-checkout-btn');
    if (checkoutBtn) {
      checkoutBtn.addEventListener('click', () => {
        currentDrawerView = 'checkout';
        renderCartDrawer();
      });
    }

    const clearBtn = document.getElementById('clear-cart-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', clearCart);
    }
  }

  /* ==================== FORMULARIO DE PEDIDO Y VALIDACIONES ==================== */
  function renderCheckoutView(container, cart) {
    const { subtotal, discount, total, totalItems } = getCartTotals(cart);

    container.innerHTML = `
      <button type="button" id="back-to-cart-btn" class="btn-link">← Volver al carrito</button>

      <div class="checkout-mini-summary">
        <p><strong>${totalItems}</strong> artículo(s) · Total a pagar: <strong>${formatMXN(total)}</strong></p>
        ${discount > 0 ? `<p class="discount-note">Incluye descuento TECH10 (-${formatMXN(discount)}) sobre ${formatMXN(subtotal)}</p>` : ''}
      </div>

      <form id="checkout-form" class="checkout-form" novalidate>
        <div class="form-group">
          <label for="order-name">Nombre completo *</label>
          <input type="text" id="order-name" name="name" placeholder="Ej. Fernanda Segura" autocomplete="name">
          <span class="error-msg" id="err-name"></span>
        </div>

        <div class="form-group">
          <label for="order-email">Correo electrónico *</label>
          <input type="email" id="order-email" name="email" placeholder="correo@ejemplo.com" autocomplete="email">
          <span class="error-msg" id="err-email"></span>
        </div>

        <div class="form-group">
          <label for="order-phone">Teléfono (10 dígitos) *</label>
          <input type="tel" id="order-phone" name="phone" placeholder="5512345678" maxlength="10" inputmode="numeric">
          <span class="error-msg" id="err-phone"></span>
        </div>

        <div class="form-group">
          <label for="order-address">Dirección de envío *</label>
          <input type="text" id="order-address" name="address" placeholder="Calle, número, colonia y ciudad">
          <span class="error-msg" id="err-address"></span>
        </div>

        <div class="form-group">
          <label for="order-card">Número de tarjeta (16 dígitos) *</label>
          <input type="text" id="order-card" name="card" placeholder="1234567812345678" maxlength="19" inputmode="numeric">
          <span class="error-msg" id="err-card"></span>
        </div>

        <div class="form-row-2">
          <div class="form-group">
            <label for="order-expiry">Vigencia (MM/AA) *</label>
            <input type="text" id="order-expiry" name="expiry" placeholder="08/28" maxlength="5">
            <span class="error-msg" id="err-expiry"></span>
          </div>

          <div class="form-group">
            <label for="order-cvv">CVV (3 dígitos) *</label>
            <input type="password" id="order-cvv" name="cvv" placeholder="123" maxlength="3" inputmode="numeric">
            <span class="error-msg" id="err-cvv"></span>
          </div>
        </div>

        <button type="submit" class="btn-primary btn-full">Confirmar Pedido</button>
      </form>
    `;

    document.getElementById('back-to-cart-btn').addEventListener('click', () => {
      currentDrawerView = 'cart';
      renderCartDrawer();
    });

    // Auto-formato suave para vigencia MM/AA
    const expiryInput = document.getElementById('order-expiry');
    expiryInput.addEventListener('input', (e) => {
      let val = e.target.value.replace(/[^\d]/g, '').slice(0, 4);
      if (val.length >= 3) {
        val = val.slice(0, 2) + '/' + val.slice(2);
      }
      e.target.value = val;
    });

    const form = document.getElementById('checkout-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      handleCheckoutSubmit(cart);
    });
  }

  function setFieldError(inputId, errId, message) {
    const input = document.getElementById(inputId);
    const err = document.getElementById(errId);
    if (input) input.classList.toggle('input-error', Boolean(message));
    if (err) err.textContent = message || '';
  }

  function generateUniqueFolio(orders) {
    const existing = new Set(orders.map((o) => o.folio));
    let folio = '';
    do {
      const num = Math.floor(1000 + Math.random() * 9000);
      folio = `TZ-${num}`;
    } while (existing.has(folio));
    return folio;
  }

  function handleCheckoutSubmit(cart) {
    const name = (document.getElementById('order-name').value || '').trim();
    const email = (document.getElementById('order-email').value || '').trim();
    const phone = (document.getElementById('order-phone').value || '').trim();
    const address = (document.getElementById('order-address').value || '').trim();
    const cardRaw = (document.getElementById('order-card').value || '').replace(/\s+/g, '');
    const expiry = (document.getElementById('order-expiry').value || '').trim();
    const cvv = (document.getElementById('order-cvv').value || '').trim();

    let isValid = true;
    let firstInvalidId = null;

    function markInvalid(inputId, errId, msg) {
      setFieldError(inputId, errId, msg);
      isValid = false;
      if (!firstInvalidId) firstInvalidId = inputId;
    }

    // Limpiar errores previos
    setFieldError('order-name', 'err-name', '');
    setFieldError('order-email', 'err-email', '');
    setFieldError('order-phone', 'err-phone', '');
    setFieldError('order-address', 'err-address', '');
    setFieldError('order-card', 'err-card', '');
    setFieldError('order-expiry', 'err-expiry', '');
    setFieldError('order-cvv', 'err-cvv', '');

    // 1. Nombre completo: mínimo 3 letras (solo letras y espacios)
    const lettersOnly = name.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü]/g, '');
    if (!/^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]+$/.test(name) || lettersOnly.length < 3) {
      markInvalid('order-name', 'err-name', 'Ingresa un nombre válido (mínimo 3 letras, sin números).');
    }

    // 2. Correo válido con @
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      markInvalid('order-email', 'err-email', 'Ingresa un correo electrónico válido (ej. usuario@dominio.com).');
    }

    // 3. Teléfono: 10 dígitos numéricos
    if (!/^\d{10}$/.test(phone)) {
      markInvalid('order-phone', 'err-phone', 'El teléfono debe tener exactamente 10 dígitos numéricos.');
    }

    // 4. Dirección: mínimo 8 caracteres
    if (address.length < 8) {
      markInvalid('order-address', 'err-address', 'La dirección debe contener al menos 8 caracteres.');
    }

    // 5. Tarjeta: 16 dígitos numéricos
    if (!/^\d{16}$/.test(cardRaw)) {
      markInvalid('order-card', 'err-card', 'La tarjeta debe tener exactamente 16 dígitos numéricos.');
    }

    // 6. Vigencia: MM/AA
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
      markInvalid('order-expiry', 'err-expiry', 'Formato inválido. Usa MM/AA (ej. 08/28).');
    }

    // 7. CVV: 3 dígitos numéricos
    if (!/^\d{3}$/.test(cvv)) {
      markInvalid('order-cvv', 'err-cvv', 'El CVV debe tener exactamente 3 dígitos numéricos.');
    }

    if (!isValid) {
      const firstEl = document.getElementById(firstInvalidId);
      if (firstEl) firstEl.focus();
      showToast('Revisa los campos marcados en rojo', 'error');
      return;
    }

    // Guardar pedido
    const orders = getOrders();
    const { subtotal, discount, total } = getCartTotals(cart);
    const folio = generateUniqueFolio(orders);
    const now = new Date();
    const fecha = now.toLocaleDateString('es-MX', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }) + ' ' + now.toLocaleTimeString('es-MX', {
      hour: '2-digit',
      minute: '2-digit'
    });

    const newOrder = {
      folio,
      fecha,
      cliente: name,
      correo: email,
      telefono: phone,
      direccion: address,
      tarjetaTerminacion: cardRaw.slice(-4),
      productos: cart.map((item) => ({
        id: item.id,
        name: item.name,
        price: item.price,
        qty: item.qty
      })),
      subtotal,
      descuento: discount,
      cupon: appliedCoupon,
      total,
      estado: 'Activo'
    };

    orders.unshift(newOrder);
    saveOrders(orders);

    // Vaciar carrito y cupón
    saveCart([]);
    appliedCoupon = null;
    updateCartBadge();

    lastOrderConfirmed = newOrder;
    currentDrawerView = 'confirmation';
    renderCartDrawer();

    // Si estamos en index.html, actualizar tabla y métricas al instante
    renderOrdersSection();

    showToast(`¡Pedido ${folio} confirmado con éxito!`, 'success');
  }

  function renderConfirmationView(container, order) {
    container.innerHTML = `
      <div class="order-confirmation">
        <div class="confirm-icon">🎉</div>
        <h3>¡Gracias por tu compra!</h3>
        <p>Tu pedido ha sido registrado correctamente.</p>
        <div class="folio-badge">${escapeHTML(order.folio)}</div>
        <div class="confirm-details">
          <p><strong>Cliente:</strong> ${escapeHTML(order.cliente)}</p>
          <p><strong>Correo:</strong> ${escapeHTML(order.correo)}</p>
          <p><strong>Total pagado:</strong> ${formatMXN(order.total)}</p>
          <p><strong>Fecha:</strong> ${escapeHTML(order.fecha)}</p>
        </div>
        <div class="confirm-actions">
          <a href="index.html#mis-pedidos" class="btn-primary btn-full" id="view-orders-link">Ver Mis Pedidos</a>
          <button type="button" class="btn-secondary btn-full" id="continue-shopping-btn">Seguir comprando</button>
        </div>
      </div>
    `;

    const viewLink = document.getElementById('view-orders-link');
    if (viewLink) {
      viewLink.addEventListener('click', () => {
        closeCartDrawer();
      });
    }

    const continueBtn = document.getElementById('continue-shopping-btn');
    if (continueBtn) {
      continueBtn.addEventListener('click', () => {
        currentDrawerView = 'cart';
        closeCartDrawer();
      });
    }
  }

  /* ==================== HISTORIAL DE PEDIDOS Y ESTADÍSTICAS (index.html) ==================== */
  function getOrders() {
    const orders = readStorage(STORAGE_KEYS.ORDERS, []);
    return Array.isArray(orders) ? orders : [];
  }

  function saveOrders(orders) {
    writeStorage(STORAGE_KEYS.ORDERS, orders);
  }

  function cancelOrder(folio) {
    const orders = getOrders();
    const order = orders.find((o) => o.folio === folio);
    if (!order || order.estado === 'Cancelado') return;

    order.estado = 'Cancelado';
    saveOrders(orders);
    renderOrdersSection();
    showToast(`Pedido ${folio} marcado como cancelado`, 'warning');
  }

  function deleteOrder(folio) {
    const orders = getOrders();
    const filtered = orders.filter((o) => o.folio !== folio);
    saveOrders(filtered);
    renderOrdersSection();
    showToast(`Pedido ${folio} eliminado del historial`, 'info');
  }

  function renderOrdersSection() {
    const tbody = document.getElementById('orders-table-body');
    if (!tbody) return;

    const orders = getOrders();

    // Calcular métricas
    const totalOrders = orders.length;
    const activeOrders = orders.filter((o) => o.estado === 'Activo').length;
    const cancelledOrders = orders.filter((o) => o.estado === 'Cancelado').length;
    const totalSpent = orders
      .filter((o) => o.estado === 'Activo')
      .reduce((acc, o) => acc + Number(o.total || 0), 0);

    const elTotal = document.getElementById('stat-total-orders');
    const elActive = document.getElementById('stat-active-orders');
    const elCancelled = document.getElementById('stat-cancelled-orders');
    const elSpent = document.getElementById('stat-total-spent');

    if (elTotal) elTotal.textContent = totalOrders;
    if (elActive) elActive.textContent = activeOrders;
    if (elCancelled) elCancelled.textContent = cancelledOrders;
    if (elSpent) elSpent.textContent = formatMXN(totalSpent);

    if (orders.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="orders-empty-cell">
            Aún no tienes pedidos registrados. Agrega productos al carrito y finaliza una compra para ver tu historial aquí.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = orders.map((order) => {
      const productsSummary = (order.productos || [])
        .map((p) => `${escapeHTML(p.name)} (x${p.qty})`)
        .join(', ');

      const isActive = order.estado === 'Activo';
      const statusClass = isActive ? 'status-active' : 'status-cancelled';

      return `
        <tr>
          <td><strong>${escapeHTML(order.folio)}</strong></td>
          <td>${escapeHTML(order.fecha)}</td>
          <td>${escapeHTML(order.cliente)}</td>
          <td>${productsSummary}</td>
          <td><strong>${formatMXN(order.total)}</strong></td>
          <td><span class="status-badge ${statusClass}">${escapeHTML(order.estado)}</span></td>
          <td class="order-actions-cell">
            ${isActive
              ? `<button type="button" class="btn-table-cancel" data-folio="${escapeHTML(order.folio)}">Cancelar</button>`
              : ''
            }
            <button type="button" class="btn-table-delete" data-folio="${escapeHTML(order.folio)}">Eliminar</button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('.btn-table-cancel').forEach((btn) => {
      btn.addEventListener('click', () => cancelOrder(btn.dataset.folio));
    });

    tbody.querySelectorAll('.btn-table-delete').forEach((btn) => {
      btn.addEventListener('click', () => deleteOrder(btn.dataset.folio));
    });
  }

  /* ==================== EVENTOS GLOBALES ==================== */
  function bindHeaderActions() {
    const themeBtn = document.getElementById('theme-toggle-btn');
    if (themeBtn) {
      themeBtn.addEventListener('click', toggleTheme);
    }

    const cartBtn = document.getElementById('cart-open-btn');
    if (cartBtn) {
      cartBtn.addEventListener('click', () => openCartDrawer('cart'));
    }
  }

  function bindProductButtons() {
    // Botones de Comprar en tarjetas
    document.querySelectorAll('.btn-buy').forEach((btn) => {
      btn.addEventListener('click', () => {
        const card = btn.closest('.device-card');
        if (!card) return;
        addToCart({
          id: card.dataset.id,
          name: card.dataset.name,
          price: Number(card.dataset.price),
          img: card.dataset.img
        });
      });
    });

    // Botones de Favorito en tarjetas
    document.querySelectorAll('.btn-fav').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        const name = btn.dataset.name;
        toggleFavorite(id, name);
      });
    });
  }

  function bindEscapeKey() {
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;

      // Cerrar carrito si está abierto
      const drawer = document.getElementById('cart-drawer');
      if (drawer && drawer.classList.contains('open')) {
        closeCartDrawer();
      }

      // Cerrar cualquier modal de producto abierto
      document.querySelectorAll('.modal-overlay.active').forEach((modal) => {
        modal.classList.remove('active');
      });
    });
  }

  /* ==================== INICIALIZACIÓN ==================== */
  document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    injectCartDrawer();
    bindHeaderActions();
    bindProductButtons();
    bindEscapeKey();
    updateCartBadge();
    initCatalogControls();
    renderOrdersSection();
  });

  // Exponer funciones útiles globalmente por si alguna página las necesita
  window.TechZone = {
    addToCart,
    toggleFavorite,
    openCartDrawer,
    closeCartDrawer,
    toggleTheme,
    showToast
  };
})();
