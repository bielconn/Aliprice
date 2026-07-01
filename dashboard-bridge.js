// Bridge script between Local Dashboard Web App and Chrome Extension Storage
window.addEventListener("message", (event) => {
  // Apenas aceita mensagens da própria janela
  if (event.source !== window) return;

  if (event.data && event.data.type === "ALIPRICE_GET_PRODUCTS") {
    chrome.storage.local.get(["savedProducts"], (items) => {
      window.postMessage({
        type: "ALIPRICE_PRODUCTS_LIST",
        products: items.savedProducts || []
      }, "*");
    });
  }

  if (event.data && event.data.type === "ALIPRICE_DELETE_PRODUCT") {
    const productId = event.data.productId;
    chrome.storage.local.get(["savedProducts"], (items) => {
      const current = items.savedProducts || [];
      const updated = current.filter(p => p.id !== productId);
      chrome.storage.local.set({ savedProducts: updated }, () => {
        window.postMessage({
          type: "ALIPRICE_PRODUCTS_LIST",
          products: updated
        }, "*");
      });
    });
  }

  if (event.data && event.data.type === "ALIPRICE_SAVE_CONFIG") {
    chrome.storage.local.set({
      taxRate: parseFloat(event.data.taxRate),
      profitMargin: parseFloat(event.data.profitMargin),
      shippingCost: parseFloat(event.data.shippingCost),
      appKey: event.data.appKey || "",
      appSecret: event.data.appSecret || "",
      accessToken: event.data.accessToken || ""
    }, () => {
      window.postMessage({ type: "ALIPRICE_CONFIG_SAVED" }, "*");
    });
  }

  if (event.data && event.data.type === "ALIPRICE_GET_CONFIG") {
    chrome.storage.local.get(["taxRate", "profitMargin", "shippingCost", "appKey", "appSecret", "accessToken"], (items) => {
      window.postMessage({
        type: "ALIPRICE_CONFIG_DATA",
        taxRate: items.taxRate || 20.48,
        profitMargin: items.profitMargin || 30,
        shippingCost: items.shippingCost || 0.0,
        appKey: items.appKey || "",
        appSecret: items.appSecret || "",
        accessToken: items.accessToken || ""
      }, "*");
    });
  }
});

// Avisar ao dashboard que a extensão está conectada e ativa
setTimeout(() => {
  window.postMessage({ type: "ALIPRICE_EXTENSION_CONNECTED" }, "*");
}, 500);
