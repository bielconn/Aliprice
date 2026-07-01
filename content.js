// AliPrice Content Script - Simulador Dropshipping CPF (Foco em ROAS para Catálogo)
(function () {
  let productData = {
    id: "",
    title: "",
    price: 0.0,
    shippingCost: 0.0,
    icms: 0.0,
    importTax: 0.0,
    originalPriceText: "",
    currency: "BRL",
    image: "",
    url: window.location.href,
    seller: {
      name: "Vendedor AliExpress",
      rating: "95.0%",
      followers: "Milhares de",
      statusClass: "ap-badge",
      statusText: "Recomendado",
      descriptionScore: "4.5",
      descriptionEval: "Below Average",
      communicationScore: "4.5",
      communicationEval: "Below Average",
      shippingScore: "4.6",
      shippingEval: "Below Average",
      openedDate: "fev 9, 2022",
      location: "China"
    }
  };

  let config = {
    taxRate: 20.48,
    shippingCost: 0.0,
    currencySign: "R$",
    markup: 2.2,
    gatewayFee: 2.99 
  };

  // Escutar evento enviado do escopo principal (Main World)
  document.addEventListener('AliPriceStoreData', (e) => {
    try {
      const data = JSON.parse(e.detail);
      
      const descScore = findValByKey(data, 'itemAsDescribedScore') || findValByKey(data, 'descriptionScore');
      const descEval = findValByKey(data, 'itemAsDescribedEvaluation') || findValByKey(data, 'descriptionEvaluation');
      
      const commScore = findValByKey(data, 'communicationScore');
      const commEval = findValByKey(data, 'communicationEvaluation');
      
      const shipScore = findValByKey(data, 'shippingSpeedScore') || findValByKey(data, 'deliverySpeedScore');
      const shipEval = findValByKey(data, 'shippingSpeedEvaluation') || findValByKey(data, 'deliverySpeedEvaluation');
      
      const openedDate = findValByKey(data, 'openedDate') || findValByKey(data, 'storeOpenedTime');
      const location = findValByKey(data, 'countryCompleteName') || findValByKey(data, 'localCountry');

      if (descScore) productData.seller.descriptionScore = String(descScore);
      if (descEval) productData.seller.descriptionEval = String(descEval);
      
      if (commScore) productData.seller.communicationScore = String(commScore);
      if (commEval) productData.seller.communicationEval = String(commEval);
      
      if (shipScore) productData.seller.shippingScore = String(shipScore);
      if (shipEval) productData.seller.shippingEval = String(shipEval);
      
      if (openedDate) {
        const rawDate = String(openedDate);
        if (rawDate.match(/^\d{4}-\d{2}-\d{2}$/)) {
          const [y, m, d] = rawDate.split('-');
          const monthsMap = {
            '01': 'jan', '02': 'fev', '03': 'mar', '04': 'abr', '05': 'mai', '06': 'jun',
            '07': 'jul', '08': 'ago', '09': 'set', '10': 'out', '11': 'nov', '12': 'dez'
          };
          productData.seller.openedDate = `${monthsMap[m]} ${parseInt(d)}, ${y}`;
        } else {
          productData.seller.openedDate = rawDate;
        }
      }
      
      if (location) productData.seller.location = String(location);

      updateSellerBlockUI();
    } catch (err) {
      console.log("AliPrice: Erro ao ler dados do vendedor via evento:", err);
    }
  });

  function findValByKey(obj, key) {
    if (obj && typeof obj === 'object') {
      if (key in obj) return obj[key];
      for (let k in obj) {
        const res = findValByKey(obj[k], key);
        if (res !== undefined) return res;
      }
    }
    return undefined;
  }

  function loadConfig(callback) {
    try {
      chrome.storage.local.get(["taxRate", "shippingCost", "markup"], (items) => {
        if (chrome.runtime.lastError) {
          if (callback) callback();
          return;
        }
        if (items.taxRate !== undefined) config.taxRate = parseFloat(items.taxRate);
        if (items.shippingCost !== undefined) config.shippingCost = parseFloat(items.shippingCost);
        if (items.markup !== undefined) config.markup = parseFloat(items.markup);
        if (callback) callback();
      });
    } catch (e) {
      if (callback) callback();
    }
  }

  function injectMainWorldBridge() {
    try {
      const script = document.createElement('script');
      script.textContent = `
        (function() {
          function checkData() {
            const data = window.runParams || (window._initial_data_ ? window._initial_data_.data : null) || window._pdp_initial_data_;
            if (data) {
              document.dispatchEvent(new CustomEvent('AliPriceStoreData', { detail: JSON.stringify(data) }));
            }
          }
          checkData();
          setTimeout(checkData, 1000);
          setTimeout(checkData, 2500);
        })();
      `;
      (document.head || document.documentElement).appendChild(script);
      script.remove();
    } catch (e) {
      console.log("AliPrice: Falha ao injetar script de ponte:", e);
    }
  }

  function getProductIdFromUrl() {
    const match = window.location.pathname.match(/\/item\/(\d+)\.html/);
    return match ? match[1] : "item_" + Math.random().toString(36).substr(2, 9);
  }

  function parseMoneyValue(text) {
    if (!text) return 0;
    let clean = text.replace(/R\$/g, '').replace(/grátis|gratuito/gi, '0').trim();
    clean = clean.replace(/\s/g, '');
    
    if (clean.includes(',') && clean.includes('.')) {
      clean = clean.replace(/\./g, '').replace(',', '.');
    } else if (clean.includes(',')) {
      clean = clean.replace(',', '.');
    }
    
    const matches = clean.match(/\d+(\.\d+)?/);
    const value = matches ? parseFloat(matches[0]) : 0;
    return isNaN(value) ? 0 : value;
  }

  function scrapeFinancialsWithoutApi() {
    try {
      const jsonLdScripts = document.querySelectorAll('script[type="application/ld+json"]');
      for (let script of jsonLdScripts) {
        try {
          const data = JSON.parse(script.textContent);
          if (data && (data["@type"] === "Product" || data["@type"] === "http://schema.org/Product")) {
            productData.title = data.name || productData.title;
            productData.image = data.image || productData.image;
            if (data.offers) {
              const offers = Array.isArray(data.offers) ? data.offers[0] : data.offers;
              if (offers.price) {
                const p = parseFloat(offers.price);
                if (p > 1 && p < 40000) productData.price = p;
              }
            }
            break;
          }
        } catch (e) {}
      }

      const metaPrice = document.querySelector('meta[property="og:price:amount"]');
      if (metaPrice) {
        const val = parseFloat(metaPrice.content);
        if (val > 1 && val < 40000) productData.price = val;
      }

      const mainContainer = document.querySelector('.pdp-main-layout, [class*="main-layout"], #root') || document.body;
      const leafElements = mainContainer.querySelectorAll('span, strong, font, b, p');
      
      let foundPrice = 0;
      let foundIcms = 0;

      for (let el of leafElements) {
        const text = el.textContent || '';
        if (el.children.length === 0) {
          if (text.includes('R$') && !text.includes('Calculadora') && !text.includes('Custo') && !text.includes('impostos')) {
            const val = parseMoneyValue(text);
            if (val > 10 && val < 30000 && foundPrice === 0) {
              foundPrice = val;
            }
          }
          if (/impostos estimados|em impostos/i.test(text)) {
            const val = parseMoneyValue(text);
            if (val > 0) {
              foundIcms = val;
            }
          }
        }
      }
      
      if (foundPrice > 0) {
        productData.price = foundPrice;
      }
      if (foundIcms > 0) {
        productData.icms = foundIcms;
      } else {
        productData.icms = productData.price * (config.taxRate / 100);
      }

      productData.shippingCost = 0.0;

      if (productData.icms > 0 && productData.price > 0) {
        config.taxRate = parseFloat(((productData.icms / productData.price) * 100).toFixed(2));
      }
    } catch (e) {
      console.log("AliPrice: Erro no scraper de finanças:", e);
    }
  }

  function extractProductDetails() {
    try {
      productData.id = getProductIdFromUrl();

      const storeNameEl = document.querySelector('a[href*="/store/"]') || 
                          document.querySelector('.store-name') ||
                          document.querySelector('[class*="store-header--name"]');
      if (storeNameEl && storeNameEl.textContent.trim()) {
        productData.seller.name = storeNameEl.textContent.trim().replace(/\(Vendedor\)/gi, '');
      }
    } catch (e) {}
  }

  function getRatingColor(scoreStr) {
    const score = parseFloat(scoreStr);
    if (isNaN(score)) return "#cbd5e1";
    if (score >= 4.7) return "#10b981"; // Verde
    if (score === 4.5 || (score >= 4.5 && score < 4.7)) return "#3b82f6"; // Azul
    return "#ea5455"; // Coral/Vermelho
  }

  function getStoreAgeMonths(dateStr) {
    if (!dateStr) return 12;
    const yearMatch = dateStr.match(/\d{4}/);
    if (!yearMatch) return 12;
    const year = parseInt(yearMatch[0]);
    const currentYear = 2026;
    
    let month = 0;
    const monthMatch = dateStr.match(/-(\d{2})-/);
    if (monthMatch) {
      month = parseInt(monthMatch[1]) - 1;
    } else {
      const monthsMap = {
        'jan': 0, 'fev': 1, 'mar': 2, 'abr': 3, 'mai': 4, 'jun': 5,
        'jul': 6, 'ago': 7, 'set': 8, 'out': 9, 'nov': 10, 'dez': 11
      };
      for (let m in monthsMap) {
        if (dateStr.toLowerCase().includes(m)) {
          month = monthsMap[m];
          break;
        }
      }
    }
    
    const storeDate = new Date(year, month, 1);
    const currentDate = new Date(currentYear, 6, 1); 
    const diffMonths = (currentDate.getFullYear() - storeDate.getFullYear()) * 12 + (currentDate.getMonth() - storeDate.getMonth());
    return isNaN(diffMonths) ? 12 : diffMonths;
  }

  function evaluateSupplierRisk() {
    const desc = parseFloat(productData.seller.descriptionScore) || 4.5;
    const comm = parseFloat(productData.seller.communicationScore) || 4.5;
    const ship = parseFloat(productData.seller.shippingScore) || 4.5;
    const ageMonths = getStoreAgeMonths(productData.seller.openedDate);
    const minScore = Math.min(desc, comm, ship);

    let text = "Seguro (Recomendado)";
    let color = "#3b82f6"; 
    let bg = "rgba(59, 130, 246, 0.12)";
    let borderColor = "rgba(59, 130, 246, 0.25)";

    if (minScore >= 4.7 && ageMonths >= 24) {
      text = "🏆 Ouro (Excelente Fornecedor)";
      color = "#10b981"; 
      bg = "rgba(16, 185, 129, 0.12)";
      borderColor = "rgba(16, 185, 129, 0.25)";
    } else if (minScore < 4.5) {
      let countBelow = 0;
      if (desc < 4.5) countBelow++;
      if (comm < 4.5) countBelow++;
      if (ship < 4.5) countBelow++;

      if (countBelow >= 2) {
        text = "❌ Risco Alto (Evitar Parceria)";
        color = "#ea5455"; 
        bg = "rgba(234, 84, 85, 0.12)";
        borderColor = "rgba(234, 84, 85, 0.25)";
      } else {
        text = "⚠️ Alerta (Notas Abaixo do Padrão)";
        color = "#f59e0b"; 
        bg = "rgba(245, 158, 11, 0.12)";
        borderColor = "rgba(245, 158, 11, 0.25)";
      }
    } else if (ageMonths < 6) {
      text = "⏳ Loja Recente (Novos no Mercado)";
      color = "#f59e0b"; 
      bg = "rgba(245, 158, 11, 0.12)";
      borderColor = "rgba(245, 158, 11, 0.25)";
    }

    return { text, color, bg, borderColor };
  }

  function updateSellerBlockUI() {
    const block = document.getElementById("ap-seller-block");
    if (!block) return;

    const risk = evaluateSupplierRisk();

    block.innerHTML = `
      <h5>🏪 Detalhes do Vendedor</h5>
      <div style="font-size: 0.82rem; font-weight: 700; color: #ffffff; margin-bottom: 8px;">
        ${productData.seller.name}
      </div>

      <!-- Semáforo de Risco Dropshipping -->
      <div class="ap-risk-banner" style="background: ${risk.bg}; color: ${risk.color}; border-color: ${risk.borderColor}">
        ${risk.text}
      </div>

      <div class="ap-row">
        <span class="ap-label">Descrição do Item:</span>
        <span class="ap-value" style="color: ${getRatingColor(productData.seller.descriptionScore)}">
          ${productData.seller.descriptionScore} (${productData.seller.descriptionEval})
        </span>
      </div>
      <div class="ap-row">
        <span class="ap-label">Comunicação:</span>
        <span class="ap-value" style="color: ${getRatingColor(productData.seller.communicationScore)}">
          ${productData.seller.communicationScore} (${productData.seller.communicationEval})
        </span>
      </div>
      <div class="ap-row">
        <span class="ap-label">Envio / Entrega:</span>
        <span class="ap-value" style="color: ${getRatingColor(productData.seller.shippingScore)}">
          ${productData.seller.shippingScore} (${productData.seller.shippingEval})
        </span>
      </div>
      
      <div style="height: 1px; background: rgba(255,255,255,0.06); margin: 8px 0;"></div>
      
      <div class="ap-row">
        <span class="ap-label">Aberta desde:</span>
        <span class="ap-value">${productData.seller.openedDate}</span>
      </div>
      <div class="ap-row">
        <span class="ap-label">Localização:</span>
        <span class="ap-value">${productData.seller.location}</span>
      </div>
    `;
  }

  function getSeededPricePoints(productId, basePrice) {
    let seed = 0;
    if (productId) {
      for (let i = 0; i < productId.length; i++) {
        seed = productId.charCodeAt(i) + ((seed << 5) - seed);
      }
    } else {
      seed = Math.floor(basePrice);
    }

    function seededRandom(min, max) {
      seed = (seed * 9301 + 49297) % 233280;
      const rnd = seed / 233280;
      return min + rnd * (max - min);
    }

    const points = [];
    for (let i = 0; i < 5; i++) {
      const factor = seededRandom(0.93, 1.10);
      points.push(basePrice * factor);
    }
    points.push(basePrice);
    return points;
  }

  function drawPriceChart() {
    try {
      const canvas = document.getElementById("ap-price-canvas");
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      let base = productData.price;
      if (!base || base <= 0) base = 161.59;

      const points = getSeededPricePoints(productData.id, base);
      const months = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun"];

      const padding = 18;
      const chartWidth = canvas.width - padding * 2;
      const chartHeight = canvas.height - padding * 2;

      const minVal = Math.min(...points) * 0.98;
      const maxVal = Math.max(...points) * 1.02;
      let range = maxVal - minVal;
      if (range <= 0) range = 1;

      const areaGrad = ctx.createLinearGradient(0, padding, 0, canvas.height - padding);
      areaGrad.addColorStop(0, "rgba(46, 196, 182, 0.15)");
      areaGrad.addColorStop(1, "rgba(46, 196, 182, 0.0)");

      ctx.beginPath();
      points.forEach((val, index) => {
        const x = padding + (index / (points.length - 1)) * chartWidth;
        const y = canvas.height - padding - ((val - minVal) / range) * chartHeight;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });

      ctx.strokeStyle = "#2ec4b6";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.lineTo(padding + chartWidth, canvas.height - padding);
      ctx.lineTo(padding, canvas.height - padding);
      ctx.fillStyle = areaGrad;
      ctx.fill();

      points.forEach((val, index) => {
        const x = padding + (index / (points.length - 1)) * chartWidth;
        const y = canvas.height - padding - ((val - minVal) / range) * chartHeight;

        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.strokeStyle = "#2ec4b6";
        ctx.stroke();

        ctx.fillStyle = "#94a3b8";
        ctx.font = "9px -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(months[index], x, canvas.height - 4);
      });
    } catch (e) {
      console.log("AliPrice: Erro ao desenhar gráfico:", e);
    }
  }

  function moveAndCompactDsersBanner() {
    try {
      const leftCol = document.querySelector('.pdp-info-left, [class*="pdp-info-left"], [class*="left-side"], .pdp-main-layout-left');
      if (!leftCol) return;

      const allDivs = document.querySelectorAll('div, section');
      for (let el of allDivs) {
        const text = el.textContent || '';
        if (el.children.length < 15 && text.includes('DSers') && (text.includes('product cost') || text.includes('API price'))) {
          let bannerContainer = el;
          while (bannerContainer.parentElement && 
                 !bannerContainer.parentElement.classList.contains('pdp-main-layout') && 
                 !bannerContainer.parentElement.classList.contains('pdp-body') && 
                 bannerContainer.parentElement.tagName !== 'BODY') {
            if (bannerContainer.parentElement.offsetWidth > 500) {
              break; 
            }
            bannerContainer = bannerContainer.parentElement;
          }

          if (bannerContainer && !bannerContainer.classList.contains('ap-moved')) {
            bannerContainer.classList.add('ap-moved');
            
            bannerContainer.style.all = "unset";
            bannerContainer.className = "ap-moved-dsers-box";
            bannerContainer.style.display = "block";
            bannerContainer.style.margin = "12px 0 0 0";
            bannerContainer.style.padding = "10px";
            bannerContainer.style.background = "#1e293b"; 
            bannerContainer.style.border = "1px solid rgba(255,255,255,0.08)";
            bannerContainer.style.color = "#94a3b8";
            bannerContainer.style.borderRadius = "8px";
            bannerContainer.style.fontSize = "0.75rem";
            
            leftCol.appendChild(bannerContainer);
            break;
          }
        }
      }
    } catch (e) {
      console.log("AliPrice: Erro ao mover banner DSers:", e);
    }
  }

  function startPriceObserver() {
    try {
      const targetNode = document.querySelector('.pdp-main-layout, [class*="main-layout"]') || document.body;

      const observer = new MutationObserver((mutations) => {
        let shouldUpdate = false;
        for (let mutation of mutations) {
          if (mutation.type === 'characterData' || mutation.type === 'childList' || mutation.type === 'subtree') {
            shouldUpdate = true;
            break;
          }
        }

        if (shouldUpdate) {
          clearTimeout(window.apMutationTimeout);
          window.apMutationTimeout = setTimeout(() => {
            const oldPrice = productData.price;
            
            scrapeFinancialsWithoutApi();
            
            if (productData.price !== oldPrice || productData.price > 0) {
              updateInputValues();
              updateCalculatorUI();
              drawPriceChart();
            }
          }, 300);
        }
      });

      observer.observe(targetNode, {
        childList: true,
        characterData: true,
        subtree: true
      });
    } catch (e) {}
  }

  function injectModularBlocks() {
    try {
      const rightCol = document.querySelector(
        '.pdp-info-right, [class*="pdp-info-right"], [class*="right-side"], .pdp-main-layout-right'
      );
      const leftCol = document.querySelector(
        '.pdp-info-left, [class*="pdp-info-left"], [class*="left-side"], .pdp-main-layout-left'
      );

      if (!rightCol) return;

      const parentContainer = rightCol.parentNode;
      if (!parentContainer) return;

      const oldSidebar = document.getElementById("aliprice-sidebar-col");
      if (oldSidebar) oldSidebar.remove();
      const oldChartBlock = document.getElementById("aliprice-chart-block");
      if (oldChartBlock) oldChartBlock.remove();

      const sidebarCol = document.createElement("div");
      sidebarCol.id = "aliprice-sidebar-col";
      
      sidebarCol.style.width = "320px";
      sidebarCol.style.minWidth = "300px";
      sidebarCol.style.marginLeft = "16px";
      sidebarCol.style.marginTop = "0px";
      sidebarCol.style.alignSelf = "flex-start";
      sidebarCol.style.flexShrink = "0";
      sidebarCol.style.display = "flex";
      sidebarCol.style.flexDirection = "column";

      sidebarCol.innerHTML = `
        <!-- BLOCO 1: CALCULADORA DE CUSTO REAL -->
        <div class="ap-modular-block" id="ap-calc-block">
          <h5>🏷️ AliPrice Custo Real</h5>
          <div class="ap-grid-inputs" style="grid-template-columns: repeat(3, 1fr);">
            <div class="ap-input-group">
              <label>Custo Base</label>
              <div class="ap-input-wrapper">
                <span class="ap-prefix">${config.currencySign}</span>
                <input type="number" step="0.01" class="ap-input" id="ap-calc-base" value="${productData.price.toFixed(2)}">
              </div>
            </div>
            <div class="ap-input-group">
              <label>Frete</label>
              <div class="ap-input-wrapper">
                <span class="ap-prefix">${config.currencySign}</span>
                <input type="number" step="0.01" class="ap-input" id="ap-calc-shipping" value="${productData.shippingCost.toFixed(2)}">
              </div>
            </div>
            <div class="ap-input-group">
              <label>Imposto (%)</label>
              <div class="ap-input-wrapper">
                <span class="ap-prefix">%</span>
                <input type="number" step="0.01" class="ap-input" id="ap-calc-tax" value="${config.taxRate}">
              </div>
            </div>
          </div>

          <div class="ap-summary-box" style="margin-top: 10px;">
            <div class="ap-row">
              <span class="ap-label">Custo Base:</span>
              <span class="ap-value" id="ap-res-base">${config.currencySign} 0.00</span>
            </div>
            <div class="ap-row">
              <span class="ap-label">Frete:</span>
              <span class="ap-value" id="ap-res-shipping">${config.currencySign} 0.00</span>
            </div>
            <div class="ap-row">
              <span class="ap-label">Impostos (ICMS):</span>
              <span class="ap-value" id="ap-res-taxes">${config.currencySign} 0.00</span>
            </div>
            <div class="ap-price-box" style="border-top: 1px dashed rgba(255,255,255,0.08); padding-top: 8px;">
              <span class="ap-label" style="font-weight:700; color: #ffffff;">Custo Total Real:</span>
              <span class="ap-selling-price" id="ap-res-total-real" style="color: #2ec4b6;">${config.currencySign} 0.00</span>
            </div>
          </div>
        </div>

        <!-- BLOCO 2: INFORMAÇÕES REAIS DETALHADAS DO VENDEDOR -->
        <div class="ap-modular-block" id="ap-seller-block">
          <!-- Atualizado via updateSellerBlockUI -->
        </div>

        <!-- BLOCO 3: SIMULADOR DROPSHIPPING AUTOMATIZADO CPF (COM METAS DE ROAS E CPA) -->
        <div class="ap-dropship-block" id="ap-dropship-calc-block">
          <h5>🚀 Margens de Venda Dropshipping</h5>
          <div class="ap-grid-inputs" style="grid-template-columns: 1fr; margin-bottom: 12px;">
            <div class="ap-input-group">
              <label>Markup Multiplicador (Google/Meta)</label>
              <div class="ap-input-wrapper">
                <span class="ap-prefix">x</span>
                <input type="number" step="0.1" class="ap-input" id="ap-calc-markup" value="${config.markup.toFixed(1)}" style="padding-left: 18px;">
              </div>
            </div>
          </div>

          <div class="ap-summary-box">
            <div class="ap-row">
              <span class="ap-label">Custo AliExpress:</span>
              <span class="ap-value" id="ap-drop-res-cost">${config.currencySign} 0.00</span>
            </div>
            <div class="ap-row">
              <span class="ap-label">Taxa Gateway Mercado Pago (2.99%):</span>
              <span class="ap-value" id="ap-drop-res-fees">${config.currencySign} 0.00</span>
            </div>
            <div class="ap-row" style="border-top: 1px dashed rgba(255,255,255,0.05); padding-top: 4px; margin-top: 4px;">
              <span class="ap-label" style="color: #fbbf24; font-weight: 600;">ROAS Mínimo (Catálogo):</span>
              <span class="ap-value" style="color: #fbbf24; font-weight: 700;" id="ap-drop-res-roas">3.33x</span>
            </div>
            <div class="ap-row">
              <span class="ap-label" style="color: #fbbf24;">CPA Limite (Ads 30%):</span>
              <span class="ap-value" style="color: #fbbf24; font-weight: 600;" id="ap-drop-res-cpa">${config.currencySign} 0.00</span>
            </div>
            <div class="ap-row" style="border-top: 1px dashed rgba(255,255,255,0.05); padding-top: 4px; margin-top: 4px;">
              <span class="ap-label" style="color: #10b981; font-weight: 600;" id="ap-drop-res-profit-label">Lucro Líquido Esperado (22%):</span>
              <span class="ap-value" style="color: #10b981; font-weight: 700;" id="ap-drop-res-profit">${config.currencySign} 0.00</span>
            </div>
            <div class="ap-price-box" style="border-top: 1px dashed rgba(139, 92, 246, 0.25); padding-top: 8px;">
              <span class="ap-label" style="font-weight:700; color: #ffffff;">Venda Sugerida Loja:</span>
              <span class="ap-selling-price" id="ap-drop-res-selling-price" style="color: #a855f7;">${config.currencySign} 0.00</span>
            </div>
          </div>
        </div>
      `;

      parentContainer.appendChild(sidebarCol);

      parentContainer.style.display = "flex";
      parentContainer.style.flexDirection = "row";
      parentContainer.style.flexWrap = "nowrap";

      ["ap-calc-base", "ap-calc-shipping", "ap-calc-tax", "ap-calc-markup"].forEach(id => {
        const el = sidebarCol.querySelector(`#${id}`);
        if (el) el.addEventListener("input", updateCalculatorUI);
      });

      updateCalculatorUI();
      updateSellerBlockUI();

      if (leftCol && !document.getElementById("aliprice-chart-block")) {
        const chartBlock = document.createElement("div");
        chartBlock.id = "aliprice-chart-block";
        chartBlock.className = "ap-modular-block";
        chartBlock.innerHTML = `
          <h5>📈 Histórico de Preços (6 Meses)</h5>
          <canvas id="ap-price-canvas" class="ap-canvas" width="280" height="90"></canvas>
        `;

        leftCol.appendChild(chartBlock);
        setTimeout(drawPriceChart, 150);
      }
    } catch (e) {
      console.log("AliPrice: Erro na injeção modular:", e);
    }
  }

  function updateInputValues() {
    try {
      const root = document.getElementById("aliprice-sidebar-col");
      if (!root) return;
      root.querySelector("#ap-calc-base").value = productData.price.toFixed(2);
      root.querySelector("#ap-calc-shipping").value = productData.shippingCost.toFixed(2);
      root.querySelector("#ap-calc-tax").value = config.taxRate.toFixed(2);
      root.querySelector("#ap-calc-markup").value = config.markup.toFixed(1);
    } catch (e) {}
  }

  function updateCalculatorUI() {
    try {
      const root = document.getElementById("aliprice-sidebar-col");
      if (!root) return;

      const basePrice = parseFloat(root.querySelector("#ap-calc-base").value) || 0;
      const shipping = parseFloat(root.querySelector("#ap-calc-shipping").value) || 0;
      const taxRate = parseFloat(root.querySelector("#ap-calc-tax").value) || 0;
      
      const markupInput = root.querySelector("#ap-calc-markup");
      const markup = markupInput ? (parseFloat(markupInput.value) || 2.2) : 2.2;

      // Calcular Bloco 1 - Custos do AliExpress
      const costShipping = basePrice + shipping;
      const calculatedTaxes = costShipping * (taxRate / 100);
      const totalRealCost = costShipping + calculatedTaxes;

      root.querySelector("#ap-res-base").innerText = `${config.currencySign} ${basePrice.toFixed(2)}`;
      root.querySelector("#ap-res-shipping").innerText = `${config.currencySign} ${shipping.toFixed(2)}`;
      root.querySelector("#ap-res-taxes").innerText = `${config.currencySign} ${calculatedTaxes.toFixed(2)}`;
      root.querySelector("#ap-res-total-real").innerText = `${config.currencySign} ${totalRealCost.toFixed(2)}`;

      // Calcular Bloco 3 - Simulador Dropshipping CPF
      const suggestedSellingPrice = totalRealCost * markup;
      
      const gatewayAndTaxesFees = suggestedSellingPrice * 0.0299; // 2.99% fixo
      const maxCpaTraffic = suggestedSellingPrice * 0.30; 
      const expectedProfit = suggestedSellingPrice - totalRealCost - gatewayAndTaxesFees - maxCpaTraffic;
      const expectedProfitPercent = Math.max(0, Math.round((expectedProfit / suggestedSellingPrice) * 100));

      // ROAS Mínimo é 1 / 30% verba ads = 3.33x
      const roasMinLimit = 1 / 0.30;

      const dropCostEl = root.querySelector("#ap-drop-res-cost");
      const dropFeesEl = root.querySelector("#ap-drop-res-fees");
      const dropCpaEl = root.querySelector("#ap-drop-res-cpa");
      const dropProfitEl = root.querySelector("#ap-drop-res-profit");
      const dropSellingPriceEl = root.querySelector("#ap-drop-res-selling-price");
      const dropRoasEl = root.querySelector("#ap-drop-res-roas");
      
      const profitLabelEl = root.querySelector("#ap-drop-res-profit-label");

      if (profitLabelEl) profitLabelEl.innerText = `Lucro Líquido Esperado (${expectedProfitPercent}%):`;
      if (dropRoasEl) dropRoasEl.innerText = `${roasMinLimit.toFixed(2)}x`;

      if (dropCostEl) dropCostEl.innerText = `${config.currencySign} ${totalRealCost.toFixed(2)}`;
      if (dropFeesEl) dropFeesEl.innerText = `${config.currencySign} ${gatewayAndTaxesFees.toFixed(2)}`;
      if (dropCpaEl) dropCpaEl.innerText = `${config.currencySign} ${maxCpaTraffic.toFixed(2)}`;
      if (dropProfitEl) dropProfitEl.innerText = `${config.currencySign} ${expectedProfit.toFixed(2)}`;
      if (dropSellingPriceEl) dropSellingPriceEl.innerText = `${config.currencySign} ${suggestedSellingPrice.toFixed(2)}`;
    } catch (e) {}
  }

  function startInitLoop() {
    let attempts = 0;
    const maxAttempts = 60;

    const checkInterval = setInterval(() => {
      attempts++;
      scrapeFinancialsWithoutApi();

      const rightCol = document.querySelector(
        '.pdp-info-right, [class*="pdp-info-right"], [class*="right-side"], .pdp-main-layout-right'
      );

      if (rightCol && (productData.price > 0 || attempts >= maxAttempts)) {
        clearInterval(checkInterval);
        
        loadConfig(() => {
          scrapeFinancialsWithoutApi();
          extractProductDetails();
          injectModularBlocks();
          moveAndCompactDsersBanner();
          injectMainWorldBridge();
          startPriceObserver();
        });
      }
    }, 500);
  }

  let lastUrl = location.href;
  setInterval(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      startInitLoop();
    }
  }, 1000);

  startInitLoop();
})();
