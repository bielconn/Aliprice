document.addEventListener("DOMContentLoaded", () => {
  const taxRateInput = document.getElementById("taxRate");
  const profitMarginInput = document.getElementById("profitMargin");
  const shippingCostInput = document.getElementById("shippingCost");
  const appKeyInput = document.getElementById("appKey");
  const appSecretInput = document.getElementById("appSecret");
  const accessTokenInput = document.getElementById("accessToken");
  const saveBtn = document.getElementById("saveBtn");

  // Carrega configurações salvas ou valores padrão
  chrome.storage.local.get(["taxRate", "profitMargin", "shippingCost", "appKey", "appSecret", "accessToken"], (items) => {
    if (items.taxRate !== undefined) taxRateInput.value = items.taxRate;
    if (items.profitMargin !== undefined) profitMarginInput.value = items.profitMargin;
    if (items.shippingCost !== undefined) shippingCostInput.value = items.shippingCost;
    if (items.appKey !== undefined) appKeyInput.value = items.appKey;
    if (items.appSecret !== undefined) appSecretInput.value = items.appSecret;
    if (items.accessToken !== undefined) accessTokenInput.value = items.accessToken;
  });

  // Salva as configurações
  saveBtn.addEventListener("click", () => {
    const taxRate = parseFloat(taxRateInput.value) || 0;
    const profitMargin = parseFloat(profitMarginInput.value) || 0;
    const shippingCost = parseFloat(shippingCostInput.value) || 0;
    const appKey = appKeyInput.value.trim();
    const appSecret = appSecretInput.value.trim();
    const accessToken = accessTokenInput.value.trim();

    chrome.storage.local.set({
      taxRate,
      profitMargin,
      shippingCost,
      appKey,
      appSecret,
      accessToken
    }, () => {
      saveBtn.innerText = "Configurações Salvas!";
      saveBtn.style.background = "linear-gradient(90deg, #2ec4b6, #0cb0a9)";
      setTimeout(() => {
        saveBtn.innerText = "Salvar Configurações";
        saveBtn.style.background = "linear-gradient(90deg, var(--accent-color), #ff6a00)";
      }, 1500);

      // Envia mensagem para os content scripts abertos atualizarem suas configurações
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          chrome.tabs.sendMessage(tabs[0].id, { action: "updateConfig" }).catch(() => {
            // Ignora se não houver script ativo na guia
          });
        }
      });
    });
  });
});
