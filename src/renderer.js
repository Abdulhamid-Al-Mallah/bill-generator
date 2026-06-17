// State
let products = [
  { id: '1', name: 'perfume oil', qty: 3, price: 233.30 }
];
let templateMd = '';
let allBillsCache = [];
let catalogProducts = [];
let currentDashboardPage = 1;
const dashboardPageSize = 10;

// DOM Elements
const elSiparisNo = document.getElementById('siparisNo');
const elSiparisTarihi = document.getElementById('siparisTarihi');
const elOdemeDurumu = document.getElementById('odemeDurumu');
const elSiparisDurumu = document.getElementById('siparisDurumu');
const elSatici = document.getElementById('satici');
const elAliciAdi = document.getElementById('aliciAdi');
const elAliciTel = document.getElementById('aliciTel');
const elAliciAdres = document.getElementById('aliciAdres');
const elKargoUcreti = document.getElementById('kargoUcreti');

const elProductsList = document.getElementById('productsList');
const elBtnAddProduct = document.getElementById('btnAddProduct');
const elBtnExportPdf = document.getElementById('btnExportPdf');
const elBtnNewInvoice = document.getElementById('btnNewInvoice');

// Navigation Tabs Elements
const elBtnTabEditor = document.getElementById('btnTabEditor');
const elBtnTabDashboard = document.getElementById('btnTabDashboard');
const elBtnTabCatalog = document.getElementById('btnTabCatalog');
const elEditorTabContent = document.getElementById('editorTabContent');
const elDashboardTabContent = document.getElementById('dashboardTabContent');
const elCatalogTabContent = document.getElementById('catalogTabContent');

// Dashboard Panel Elements
const elSearchQuery = document.getElementById('searchQuery');
const elFilterOdemeDurumu = document.getElementById('filterOdemeDurumu');
const elFilterSiparisDurumu = document.getElementById('filterSiparisDurumu');
const elDbTableBody = document.getElementById('dbTableBody');

const elStatTotalInvoices = document.getElementById('statTotalInvoices');
const elStatTotalSales = document.getElementById('statTotalSales');
const elStatPaidRatio = document.getElementById('statPaidRatio');

// Catalog & Analytics Elements
const elCatProductName = document.getElementById('catProductName');
const elCatProductPrice = document.getElementById('catProductPrice');
const elBtnSaveCatProduct = document.getElementById('btnSaveCatProduct');
const elCatalogTableBody = document.getElementById('catalogTableBody');
const elCatalogDatalist = document.getElementById('catalogDatalist');
const elAnalyticsMonth = document.getElementById('analyticsMonth');
const elAnalyticsTableBody = document.getElementById('analyticsTableBody');

const elTxtAraToplam = document.getElementById('txtAraToplam');
const elTxtKargoUcreti = document.getElementById('txtKargoUcreti');
const elTxtGenelToplam = document.getElementById('txtGenelToplam');

// Pagination Elements
const elPaginationInfo = document.getElementById('paginationInfo');
const elBtnPagePrev = document.getElementById('btnPagePrev');
const elBtnPageNext = document.getElementById('btnPageNext');
const elPaginationNumbers = document.getElementById('paginationNumbers');

const elPreviewPage = document.getElementById('previewPage');
const elToast = document.getElementById('toast');
const elToastMessage = document.getElementById('toastMessage');
const elToastIcon = document.getElementById('toastIcon');

// Format currency as Turkish style (e.g. 233,30)
function formatCurrency(val) {
  const num = parseFloat(val);
  if (isNaN(num)) return '0,00';
  return num.toFixed(2).replace('.', ',');
}

// Render dynamic product rows in the editor form
function renderProductRows() {
  elProductsList.innerHTML = '';
  
  products.forEach((product, index) => {
    const row = document.createElement('div');
    row.className = 'product-row';
    row.dataset.id = product.id;
    
    row.innerHTML = `
      <input type="text" class="prod-name" placeholder="Ürün / Hizmet Adı" value="${product.name}" list="catalogDatalist">
      <input type="number" class="prod-qty" placeholder="Adet" min="1" value="${product.qty}">
      <input type="number" class="prod-price" placeholder="Birim Fiyat" step="0.01" min="0" value="${product.price}">
      <button type="button" class="btn-icon btn-delete" title="Sil">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="3 6 5 6 21 6"></polyline>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          <line x1="10" y1="11" x2="10" y2="17"></line>
          <line x1="14" y1="11" x2="14" y2="17"></line>
        </svg>
      </button>
    `;
    
    // Bind change events
    const inputName = row.querySelector('.prod-name');
    const inputQty = row.querySelector('.prod-qty');
    const inputPrice = row.querySelector('.prod-price');
    const btnDelete = row.querySelector('.btn-delete');
    
    inputName.addEventListener('input', (e) => {
      const val = e.target.value;
      product.name = val;
      
      // Auto-fill price if name matches a catalog product name
      const matched = catalogProducts.find(cp => cp.name.trim().toLowerCase() === val.trim().toLowerCase());
      if (matched) {
        product.price = matched.price;
        inputPrice.value = matched.price;
        calculateTotals();
      }
      updatePreview();
    });
    
    inputQty.addEventListener('input', (e) => {
      product.qty = parseInt(e.target.value) || 0;
      calculateTotals();
      updatePreview();
    });
    
    inputPrice.addEventListener('input', (e) => {
      product.price = parseFloat(e.target.value) || 0;
      calculateTotals();
      updatePreview();
    });
    
    btnDelete.addEventListener('click', () => {
      products.splice(index, 1);
      renderProductRows();
      calculateTotals();
      updatePreview();
    });
    
    elProductsList.appendChild(row);
  });
}

// Calculate Ara Toplam, Kargo, Genel Toplam
function calculateTotals() {
  let subtotal = 0;
  products.forEach(p => {
    subtotal += p.qty * p.price;
  });
  
  const shipping = parseFloat(elKargoUcreti.value) || 0;
  const grandTotal = subtotal + shipping;
  
  elTxtAraToplam.textContent = `${formatCurrency(subtotal)} TL`;
  elTxtKargoUcreti.textContent = `${formatCurrency(shipping)} TL`;
  elTxtGenelToplam.textContent = `${formatCurrency(grandTotal)} TL`;
}

// Replace placeholders in template with dynamic values, compile MD, and inject to Preview Panel
async function updatePreview() {
  if (!templateMd) return;
  
  // Format Address text-area with HTML breaks
  const formattedAddress = elAliciAdres.value.replace(/\n/g, '<br>');
  
  // Generate Products Markdown rows
  let urunlerRowsMd = '';
  products.forEach(p => {
    const formattedPrice = `${formatCurrency(p.price)} TL`;
    urunlerRowsMd += `| ${p.name || 'Isimsiz Urun'} | ${p.qty} | ${formattedPrice} |\n`;
  });
  
  // Strip trailing newline if any
  if (urunlerRowsMd.endsWith('\n')) {
    urunlerRowsMd = urunlerRowsMd.slice(0, -1);
  }
  
  // Calculate subtotal, shipping and grand total internally for replacement
  let subtotal = 0;
  products.forEach(p => {
    subtotal += p.qty * p.price;
  });
  const shipping = parseFloat(elKargoUcreti.value) || 0;
  const grandTotal = subtotal + shipping;

  // Substitute values into template markdown
  let compiledMd = templateMd
    .replace(/{{siparisNo}}/g, elSiparisNo.value)
    .replace(/{{siparisTarihi}}/g, elSiparisTarihi.value)
    .replace(/{{odemeDurumu}}/g, elOdemeDurumu.value)
    .replace(/{{siparisDurumu}}/g, elSiparisDurumu.value)
    .replace(/{{satici}}/g, elSatici.value)
    .replace(/{{aliciAdi}}/g, elAliciAdi.value)
    .replace(/{{aliciTel}}/g, elAliciTel.value)
    .replace(/{{aliciAdres}}/g, formattedAddress)
    .replace(/{{urunlerRows}}/g, urunlerRowsMd)
    .replace(/{{araToplam}}/g, formatCurrency(subtotal))
    .replace(/{{kargoUcreti}}/g, formatCurrency(shipping))
    .replace(/{{genelToplam}}/g, formatCurrency(grandTotal));
    
  try {
    // Parse Markdown to HTML
    const htmlContent = await window.api.parseMarkdown(compiledMd);
    elPreviewPage.innerHTML = htmlContent;
    scalePreview();
  } catch (err) {
    console.error('Error parsing markdown:', err);
  }
}

// Show Toast Alert Notification
function showToast(message, isSuccess = true) {
  elToastMessage.textContent = message;
  
  if (isSuccess) {
    elToast.className = 'toast show toast-success';
    elToastIcon.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
    `;
  } else {
    elToast.className = 'toast show toast-error';
    elToastIcon.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="12" y1="8" x2="12" y2="12"></line>
        <line x1="12" y1="16" x2="12.01" y2="16"></line>
      </svg>
    `;
  }
  
  setTimeout(() => {
    elToast.classList.remove('show');
  }, 3500);
}

// Event Listeners
elBtnAddProduct.addEventListener('click', () => {
  products.push({
    id: Date.now().toString(),
    name: '',
    qty: 1,
    price: 0
  });
  renderProductRows();
  calculateTotals();
  updatePreview();
});

elKargoUcreti.addEventListener('input', () => {
  calculateTotals();
  updatePreview();
});

// Setup listeners for all basic form inputs to auto-update preview
[elSiparisNo, elSiparisTarihi, elOdemeDurumu, elSiparisDurumu, elSatici, elAliciAdi, elAliciTel, elAliciAdres].forEach(el => {
  el.addEventListener('input', updatePreview);
  el.addEventListener('change', updatePreview);
});

// Export PDF Button Click Handler
elBtnExportPdf.addEventListener('click', async () => {
  elBtnExportPdf.disabled = true;
  elBtnExportPdf.style.opacity = '0.7';
  
  try {
    const siparisNo = elSiparisNo.value.trim() || 'fatura';
    const bodyHtml = elPreviewPage.innerHTML;
    
    // 1. Export PDF
    const res = await window.api.generatePdf({
      bodyHtml,
      defaultName: `makbuz_${siparisNo}.pdf`
    });
    
    if (res.success) {
      // 2. Export successful, now save structural JSON details
      let subtotal = 0;
      products.forEach(p => {
        subtotal += p.qty * p.price;
      });
      const shipping = parseFloat(elKargoUcreti.value) || 0;
      const grandTotal = subtotal + shipping;

      const billData = {
        siparisNo: elSiparisNo.value.trim(),
        siparisTarihi: elSiparisTarihi.value.trim(),
        odemeDurumu: elOdemeDurumu.value,
        siparisDurumu: elSiparisDurumu.value,
        satici: elSatici.value.trim(),
        alici: {
          adi: elAliciAdi.value.trim(),
          tel: elAliciTel.value.trim(),
          adres: elAliciAdres.value.trim()
        },
        urunler: products.map(p => ({
          name: p.name,
          qty: p.qty,
          price: p.price,
          total: p.qty * p.price
        })),
        araToplam: subtotal,
        kargoUcreti: shipping,
        genelToplam: grandTotal,
        savedAt: new Date().toISOString()
      };

      const recordRes = await window.api.saveBillRecord(billData);
      
      if (recordRes.success) {
        showToast(`PDF ve fatura kaydı kaydedildi!\nKayıt: ${recordRes.path}`, true);
      } else {
        showToast(`PDF kaydedildi fakat veri kaydı başarısız: ${recordRes.error}`, false);
      }
    } else if (res.reason !== 'canceled') {
      showToast(`Hata: ${res.reason}`, false);
    }
  } catch (err) {
    showToast(`Hata oluştu: ${err.message}`, false);
  } finally {
    elBtnExportPdf.disabled = false;
    elBtnExportPdf.style.opacity = '1';
  }
});

// New Invoice Button Click Handler
elBtnNewInvoice.addEventListener('click', async () => {
  try {
    // 1. Clean Alıcı details
    elAliciAdi.value = '';
    elAliciTel.value = '';
    elAliciAdres.value = '';

    // 2. Generate a new unique order ID
    elSiparisNo.value = await window.api.generateUniqueId();

    // 3. Set the date/time to current date/time
    elSiparisTarihi.value = getCurrentDateTimeString();

    // 4. Reset products to single empty row
    products = [{ id: Date.now().toString(), name: '', qty: 1, price: 0 }];

    // 5. Reset shipping fee
    elKargoUcreti.value = '0.00';

    // 6. Redraw and update totals/preview
    renderProductRows();
    calculateTotals();
    await updatePreview();
    
    showToast('Yeni fatura şablonu oluşturuldu!', true);
  } catch (err) {
    showToast(`Hata oluştu: ${err.message}`, false);
  }
});

// Scale the virtual A4 page to fit its preview container
function scalePreview() {
  const container = document.querySelector('.preview-container');
  const page = document.getElementById('previewPage');
  if (!container || !page) return;
  
  const containerWidth = container.clientWidth - 80; // 40px padding on each side
  const pageWidth = 794; // 210mm in pixels at 96 DPI
  const scale = Math.min(1, containerWidth / pageWidth);
  
  page.style.transform = `scale(${scale})`;
  
  const pageHeight = 1123; // 297mm in pixels at 96 DPI
  page.style.marginBottom = `-${pageHeight * (1 - scale)}px`;
}

// Window resize listener
window.addEventListener('resize', scalePreview);

// Get current date and time in DD/MM/YYYY HH:MM format
function getCurrentDateTimeString() {
  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const year = now.getFullYear();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

// Tab switching event listeners
elBtnTabEditor.addEventListener('click', () => {
  elBtnTabEditor.classList.add('active');
  elBtnTabDashboard.classList.remove('active');
  elBtnTabCatalog.classList.remove('active');
  elEditorTabContent.classList.add('active');
  elDashboardTabContent.classList.remove('active');
  elCatalogTabContent.classList.remove('active');
  
  // Re-run scaling & update preview in editor
  setTimeout(() => {
    scalePreview();
    updatePreview();
  }, 50);
});

elBtnTabDashboard.addEventListener('click', async () => {
  elBtnTabDashboard.classList.add('active');
  elBtnTabEditor.classList.remove('active');
  elBtnTabCatalog.classList.remove('active');
  elDashboardTabContent.classList.add('active');
  elEditorTabContent.classList.remove('active');
  elCatalogTabContent.classList.remove('active');
  
  await loadDashboard();
});

elBtnTabCatalog.addEventListener('click', async () => {
  elBtnTabCatalog.classList.add('active');
  elBtnTabEditor.classList.remove('active');
  elBtnTabDashboard.classList.remove('active');
  elCatalogTabContent.classList.add('active');
  elEditorTabContent.classList.remove('active');
  elDashboardTabContent.classList.remove('active');
  
  await loadCatalogProducts();
});

// Load all bills from database
async function loadDashboard() {
  try {
    allBillsCache = await window.api.getAllBills();
    populateAnalyticsMonths();
    filterAndRenderDashboard();
    renderProductAnalytics();
  } catch (err) {
    showToast('Fatura verileri yüklenirken hata oluştu!', false);
    console.error('Load dashboard error:', err);
  }
}

// Filter and render logic
function filterAndRenderDashboard() {
  const query = elSearchQuery.value.trim().toLowerCase();
  const payFilter = elFilterOdemeDurumu.value;
  const orderFilter = elFilterSiparisDurumu.value;

  // Filter bills
  const filtered = allBillsCache.filter(bill => {
    // Search query check
    const matchesQuery = !query || 
      (bill.siparisNo && bill.siparisNo.toLowerCase().includes(query)) ||
      (bill.alici && bill.alici.adi && bill.alici.adi.toLowerCase().includes(query)) ||
      (bill.satici && bill.satici.toLowerCase().includes(query));

    // Payment filter check
    const matchesPay = payFilter === 'ALL' || bill.odemeDurumu === payFilter;

    // Order status filter check
    const matchesOrder = orderFilter === 'ALL' || bill.siparisDurumu === orderFilter;

    return matchesQuery && matchesPay && matchesOrder;
  });

  // Calculate statistics over all cached bills (entire database)
  const totalCount = allBillsCache.length;
  let totalSales = 0;
  let paidCount = 0;

  allBillsCache.forEach(bill => {
    const val = parseFloat(bill.genelToplam) || 0;
    totalSales += val;
    if (bill.odemeDurumu === 'Ödendi') {
      paidCount++;
    }
  });

  const paidRatio = totalCount > 0 ? Math.round((paidCount / totalCount) * 100) : 0;

  // Render stats
  elStatTotalInvoices.textContent = totalCount;
  elStatTotalSales.textContent = formatCurrency(totalSales) + ' TL';
  elStatPaidRatio.textContent = paidRatio + '%';

  // Render table body
  elDbTableBody.innerHTML = '';
  if (filtered.length === 0) {
    elDbTableBody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align: center; color: var(--text-muted); padding: 30px;">
          Fatura bulunamadı.
        </td>
      </tr>
    `;
    
    // Reset pagination info
    elPaginationInfo.textContent = '0 faturadan 0-0 arası gösteriliyor';
    elBtnPagePrev.disabled = true;
    elBtnPageNext.disabled = true;
    elPaginationNumbers.innerHTML = '';
    return;
  }

  // Sort bills descending by date/time (or default savedAt if available)
  const sorted = [...filtered].sort((a, b) => {
    const timeA = a.savedAt ? new Date(a.savedAt).getTime() : 0;
    const timeB = b.savedAt ? new Date(b.savedAt).getTime() : 0;
    return timeB - timeA;
  });

  // Pagination slicing calculations
  const totalItems = sorted.length;
  const totalPages = Math.ceil(totalItems / dashboardPageSize);

  if (currentDashboardPage > totalPages) {
    currentDashboardPage = Math.max(1, totalPages);
  }

  const startIndex = (currentDashboardPage - 1) * dashboardPageSize;
  const endIndex = startIndex + dashboardPageSize;
  const paginatedItems = sorted.slice(startIndex, endIndex);

  // Update pagination info text
  const showingStart = totalItems === 0 ? 0 : startIndex + 1;
  const showingEnd = Math.min(endIndex, totalItems);
  elPaginationInfo.textContent = `${totalItems} faturadan ${showingStart}-${showingEnd} arası gösteriliyor`;

  // Update button states
  elBtnPagePrev.disabled = currentDashboardPage === 1;
  elBtnPageNext.disabled = currentDashboardPage === totalPages || totalPages === 0;

  // Render page buttons list
  elPaginationNumbers.innerHTML = '';
  const maxVisiblePages = 5;
  let startPage = Math.max(1, currentDashboardPage - 2);
  let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

  if (endPage - startPage < maxVisiblePages - 1) {
    startPage = Math.max(1, endPage - maxVisiblePages + 1);
  }

  for (let i = startPage; i <= endPage; i++) {
    const pageBtn = document.createElement('button');
    pageBtn.className = `page-num ${i === currentDashboardPage ? 'active' : ''}`;
    pageBtn.textContent = i;
    pageBtn.addEventListener('click', () => {
      currentDashboardPage = i;
      filterAndRenderDashboard();
    });
    elPaginationNumbers.appendChild(pageBtn);
  }

  // Render sliced items
  paginatedItems.forEach(bill => {
    const tr = document.createElement('tr');
    
    // Format status CSS classes
    const payClass = 'pay-' + (bill.odemeDurumu || '').toLowerCase().replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ş/g, 's');
    const orderClass = 'order-' + (bill.siparisDurumu || '').toLowerCase().replace(/\s+/g, '').replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ş/g, 's');

    // Create table row
    tr.innerHTML = `
      <td style="font-weight: 700;">${bill.siparisNo || '-'}</td>
      <td style="color: var(--text-muted);">${bill.siparisTarihi || '-'}</td>
      <td>
        <div style="font-weight: 600;">${bill.alici?.adi || '-'}</div>
        <div style="font-size: 0.75rem; color: var(--text-muted);">${bill.alici?.tel || ''}</div>
      </td>
      <td>${bill.satici || '-'}</td>
      <td style="font-weight: 700; color: #a5b4fc;">${formatCurrency(bill.genelToplam)} TL</td>
      <td>
        <span class="badge-status ${payClass}">${bill.odemeDurumu || '-'}</span>
      </td>
      <td>
        <span class="badge-status ${orderClass}">${bill.siparisDurumu || '-'}</span>
      </td>
      <td>
        <div class="table-actions">
          <button class="btn-action btn-action-edit" title="Düzenle">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
          </button>
          <button class="btn-action btn-action-pdf" title="PDF Dışa Aktar">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
          </button>
          <button class="btn-action btn-action-delete" title="Sil">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
          </button>
        </div>
      </td>
    `;

    // Edit Handler
    tr.querySelector('.btn-action-edit').addEventListener('click', () => {
      loadBillIntoEditor(bill);
    });

    // PDF Handler
    tr.querySelector('.btn-action-pdf').addEventListener('click', async () => {
      loadBillIntoEditor(bill);
      // Wait for states to load, then trigger standard PDF export click
      setTimeout(() => {
        elBtnExportPdf.click();
      }, 50);
    });

    // Delete Handler
    tr.querySelector('.btn-action-delete').addEventListener('click', async () => {
      const confirmed = confirm(`${bill.siparisNo} nolu faturayı silmek istediğinize emin misiniz?`);
      if (confirmed) {
        try {
          const res = await window.api.deleteBillRecord(bill.siparisNo);
          if (res.success) {
            showToast('Fatura başarıyla silindi!', true);
            await loadDashboard();
          } else {
            showToast(`Hata: ${res.error}`, false);
          }
        } catch (e) {
          showToast(`Hata oluştu: ${e.message}`, false);
        }
      }
    });

    elDbTableBody.appendChild(tr);
  });
}

// Load selected invoice into the editor fields
function loadBillIntoEditor(bill) {
  elSiparisNo.value = bill.siparisNo || '';
  elSiparisTarihi.value = bill.siparisTarihi || '';
  elOdemeDurumu.value = bill.odemeDurumu || 'Ödenmedi';
  elSiparisDurumu.value = bill.siparisDurumu || 'Hazırlanıyor';
  elSatici.value = bill.satici || 'maskarperfume';
  
  elAliciAdi.value = bill.alici?.adi || '';
  elAliciTel.value = bill.alici?.tel || '';
  elAliciAdres.value = bill.alici?.adres || '';
  
  elKargoUcreti.value = bill.kargoUcreti || 0;
  
  // Set products state
  products = bill.urunler || [];
  
  // Render and update
  renderProductRows();
  calculateTotals();
  
  // Switch to Editor Tab UI
  elBtnTabEditor.click();
  showToast('Fatura düzenleyiciye yüklendi!', true);
}

// Search and Filter Listeners
function onSearchOrFilterChange() {
  currentDashboardPage = 1;
  filterAndRenderDashboard();
}

elSearchQuery.addEventListener('input', onSearchOrFilterChange);
elFilterOdemeDurumu.addEventListener('change', onSearchOrFilterChange);
elFilterSiparisDurumu.addEventListener('change', onSearchOrFilterChange);

// Pagination Button Listeners
elBtnPagePrev.addEventListener('click', () => {
  if (currentDashboardPage > 1) {
    currentDashboardPage--;
    filterAndRenderDashboard();
  }
});

elBtnPageNext.addEventListener('click', () => {
  currentDashboardPage++;
  filterAndRenderDashboard();
});

// -------------------------------------------------------------
// Catalog Management
// -------------------------------------------------------------
async function loadCatalogProducts() {
  try {
    catalogProducts = await window.api.getCatalogProducts();
    updateCatalogDatalist();
    renderCatalogTable();
  } catch (err) {
    showToast('Ürün kataloğu yüklenirken hata oluştu!', false);
    console.error('Load catalog error:', err);
  }
}

function updateCatalogDatalist() {
  elCatalogDatalist.innerHTML = '';
  catalogProducts.forEach(cp => {
    const opt = document.createElement('option');
    opt.value = cp.name;
    elCatalogDatalist.appendChild(opt);
  });
}

function renderCatalogTable() {
  elCatalogTableBody.innerHTML = '';
  if (catalogProducts.length === 0) {
    elCatalogTableBody.innerHTML = `
      <tr>
        <td colspan="3" style="text-align: center; color: var(--text-muted); padding: 30px;">
          Katalogda tanımlı ürün bulunmamaktadır.
        </td>
      </tr>
    `;
    return;
  }
  
  catalogProducts.forEach((cp, index) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="font-weight: 700; color: var(--text-main);">${cp.name}</td>
      <td style="color: #a5b4fc; font-weight: 600;">${formatCurrency(cp.price)} TL</td>
      <td style="text-align: right; padding-right: 20px;">
        <button class="btn-action btn-action-delete" title="Sil">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
        </button>
      </td>
    `;
    
    tr.querySelector('.btn-action-delete').addEventListener('click', async () => {
      if (confirm(`"${cp.name}" ürününü katalogdan silmek istediğinize emin misiniz?`)) {
        catalogProducts.splice(index, 1);
        await saveCatalogProductsList();
      }
    });
    
    elCatalogTableBody.appendChild(tr);
  });
}

async function saveCatalogProductsList() {
  try {
    const res = await window.api.saveCatalogProducts(catalogProducts);
    if (res.success) {
      updateCatalogDatalist();
      renderCatalogTable();
      showToast('Katalog başarıyla güncellendi!', true);
    } else {
      showToast(`Kaydedilemedi: ${res.error}`, false);
    }
  } catch (e) {
    showToast(`Hata oluştu: ${e.message}`, false);
  }
}

// Add Catalog Product Listener
elBtnSaveCatProduct.addEventListener('click', async () => {
  const name = elCatProductName.value.trim();
  const priceVal = parseFloat(elCatProductPrice.value) || 0;
  
  if (!name) {
    showToast('Lütfen ürün adı giriniz!', false);
    return;
  }
  
  const exists = catalogProducts.some(cp => cp.name.toLowerCase() === name.toLowerCase());
  if (exists) {
    showToast('Bu ürün zaten katalogda mevcut!', false);
    return;
  }
  
  catalogProducts.push({ name, price: priceVal });
  elCatProductName.value = '';
  elCatProductPrice.value = '';
  await saveCatalogProductsList();
});

// -------------------------------------------------------------
// Product Sales Analytics
// -------------------------------------------------------------
function extractMonthYear(dateStr) {
  if (!dateStr) return null;
  const parts = dateStr.split(' ')[0].split('/');
  if (parts.length >= 3) {
    const mm = parts[1];
    const yyyy = parts[2];
    return { key: `${yyyy}-${mm}`, label: getTurkishMonthLabel(mm, yyyy) };
  }
  return null;
}

function getTurkishMonthLabel(mm, yyyy) {
  const months = {
    '01': 'Ocak', '02': 'Şubat', '03': 'Mart', '04': 'Nisan',
    '05': 'Mayıs', '06': 'Haziran', '07': 'Temmuz', '08': 'Ağustos',
    '09': 'Eylül', '10': 'Ekim', '11': 'Kasım', '12': 'Aralık'
  };
  return `${months[mm] || mm} ${yyyy}`;
}

function populateAnalyticsMonths() {
  const uniqueMonthsMap = new Map();
  
  allBillsCache.forEach(bill => {
    const parsed = extractMonthYear(bill.siparisTarihi);
    if (parsed) {
      uniqueMonthsMap.set(parsed.key, parsed.label);
    }
  });
  
  const sortedKeys = Array.from(uniqueMonthsMap.keys()).sort().reverse();
  const prevVal = elAnalyticsMonth.value;
  
  elAnalyticsMonth.innerHTML = '<option value="ALL">Tüm Zamanlar</option>';
  sortedKeys.forEach(key => {
    const opt = document.createElement('option');
    opt.value = key;
    opt.textContent = uniqueMonthsMap.get(key);
    elAnalyticsMonth.appendChild(opt);
  });
  
  if (Array.from(elAnalyticsMonth.options).some(o => o.value === prevVal)) {
    elAnalyticsMonth.value = prevVal;
  } else {
    elAnalyticsMonth.value = 'ALL';
  }
}

function renderProductAnalytics() {
  const selectedMonthKey = elAnalyticsMonth.value;
  
  const billsToAnalyze = allBillsCache.filter(bill => {
    if (selectedMonthKey === 'ALL') return true;
    const parsed = extractMonthYear(bill.siparisTarihi);
    return parsed && parsed.key === selectedMonthKey;
  });
  
  let totalCiro = 0;
  const catalogStats = new Map();
  let otherQty = 0;
  let otherCiro = 0;
  
  catalogProducts.forEach(cp => {
    catalogStats.set(cp.name.toLowerCase(), { name: cp.name, qty: 0, ciro: 0 });
  });
  
  billsToAnalyze.forEach(bill => {
    const urunler = bill.urunler || [];
    urunler.forEach(item => {
      const itemQty = parseInt(item.qty) || 0;
      const itemPrice = parseFloat(item.price) || 0;
      const itemTotal = itemQty * itemPrice;
      
      totalCiro += itemTotal;
      
      const matchedCatalog = catalogProducts.find(cp => cp.name.trim().toLowerCase() === (item.name || '').trim().toLowerCase());
      if (matchedCatalog) {
        const key = matchedCatalog.name.toLowerCase();
        const existing = catalogStats.get(key) || { name: matchedCatalog.name, qty: 0, ciro: 0 };
        existing.qty += itemQty;
        existing.ciro += itemTotal;
        catalogStats.set(key, existing);
      } else {
        otherQty += itemQty;
        otherCiro += itemTotal;
      }
    });
  });
  
  const statsList = [];
  catalogStats.forEach(stat => {
    if (stat.qty > 0) {
      statsList.push(stat);
    }
  });
  
  if (otherQty > 0) {
    statsList.push({ name: 'Diğer (Dışarıdan Eklenenler)', qty: otherQty, ciro: otherCiro, isOther: true });
  }
  
  statsList.sort((a, b) => b.ciro - a.ciro);
  
  elAnalyticsTableBody.innerHTML = '';
  if (statsList.length === 0) {
    elAnalyticsTableBody.innerHTML = `
      <tr>
        <td colspan="4" style="text-align: center; color: var(--text-muted); padding: 20px;">
          Bu dönemde satış bulunmamaktadır.
        </td>
      </tr>
    `;
    return;
  }
  
  statsList.forEach(stat => {
    const pct = totalCiro > 0 ? ((stat.ciro / totalCiro) * 100).toFixed(1) : '0.0';
    const tr = document.createElement('tr');
    const nameStyle = stat.isOther ? 'font-style: italic; color: var(--text-muted);' : 'font-weight: 700; color: var(--text-main);';
    
    tr.innerHTML = `
      <td style="${nameStyle}">${stat.name}</td>
      <td style="font-weight: 600;">${stat.qty} Adet</td>
      <td style="font-weight: 700; color: #10b981;">${formatCurrency(stat.ciro)} TL</td>
      <td style="font-weight: 600; color: #a5b4fc;">${pct}%</td>
    `;
    elAnalyticsTableBody.appendChild(tr);
  });
}

elAnalyticsMonth.addEventListener('change', renderProductAnalytics);

// Initialization
async function init() {
  try {
    // Automatically set initial order ID & date/time
    elSiparisNo.value = await window.api.generateUniqueId();
    elSiparisTarihi.value = getCurrentDateTimeString();

    // Read markdown template
    templateMd = await window.api.readTemplate();
    
    // Load catalog products list
    await loadCatalogProducts();
    
    // Render and calculate initial state
    renderProductRows();
    calculateTotals();
    await updatePreview();
    scalePreview();
  } catch (err) {
    showToast('Şablon yüklenirken hata oluştu!', false);
    console.error('Init error:', err);
  }
}

// Run init
init();
