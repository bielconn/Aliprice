import React, { useState, useEffect } from 'react';

function App() {
  const [products, setProducts] = useState([]);
  const [config, setConfig] = useState({
    taxRate: 20.48,
    profitMargin: 30,
    shippingCost: 0.0,
    appKey: "",
    appSecret: "",
    accessToken: ""
  });
  const [extensionConnected, setExtensionConnected] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [exportSuccess, setExportSuccess] = useState(false);

  const mockProducts = [
    {
      id: "1005006429381",
      title: "Fone de Ouvido Bluetooth TWS Pro - Cancelamento de Ruído Ativo",
      price: 120.50,
      image: "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=150&auto=format&fit=crop",
      url: "https://aliexpress.com",
      sellerName: "Super Audio Store",
      sellerRating: "97.4%",
      dateAdded: "30/06/2026"
    },
    {
      id: "1005005820492",
      title: "Teclado Mecânico RGB Hot-swappable Switch Outemu",
      price: 245.90,
      image: "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=150&auto=format&fit=crop",
      url: "https://aliexpress.com",
      sellerName: "Gamer Planet",
      sellerRating: "95.2%",
      dateAdded: "30/06/2026"
    },
    {
      id: "1005004928172",
      title: "Smartwatch AMOLED à Prova D'Água - Monitor de Saúde e GPS",
      price: 310.00,
      image: "https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?w=150&auto=format&fit=crop",
      url: "https://aliexpress.com",
      sellerName: "Global Tech Electronics",
      sellerRating: "89.5%",
      dateAdded: "30/06/2026"
    }
  ];

  useEffect(() => {
    const handleBridgeMessage = (event) => {
      if (event.source !== window) return;

      if (event.data.type === "ALIPRICE_EXTENSION_CONNECTED") {
        setExtensionConnected(true);
      }
      
      if (event.data.type === "ALIPRICE_PRODUCTS_LIST") {
        setProducts(event.data.products || []);
        setExtensionConnected(true);
      }

      if (event.data.type === "ALIPRICE_CONFIG_DATA") {
        setConfig({
          taxRate: event.data.taxRate,
          profitMargin: event.data.profitMargin,
          shippingCost: event.data.shippingCost,
          appKey: event.data.appKey || "",
          appSecret: event.data.appSecret || "",
          accessToken: event.data.accessToken || ""
        });
      }
    };

    window.addEventListener("message", handleBridgeMessage);

    window.postMessage({ type: "ALIPRICE_GET_PRODUCTS" }, "*");
    window.postMessage({ type: "ALIPRICE_GET_CONFIG" }, "*");

    const checkConnection = setTimeout(() => {
      if (!extensionConnected) {
        setProducts(mockProducts);
      }
    }, 1500);

    return () => {
      window.removeEventListener("message", handleBridgeMessage);
      clearTimeout(checkConnection);
    };
  }, [extensionConnected]);

  const handleConfigChange = (field, val) => {
    const newConfig = { ...config, [field]: val };
    setConfig(newConfig);

    if (extensionConnected) {
      window.postMessage({
        type: "ALIPRICE_SAVE_CONFIG",
        taxRate: parseFloat(newConfig.taxRate) || 0,
        profitMargin: parseFloat(newConfig.profitMargin) || 0,
        shippingCost: parseFloat(newConfig.shippingCost) || 0,
        appKey: newConfig.appKey,
        appSecret: newConfig.appSecret,
        accessToken: newConfig.accessToken
      }, "*");
    }
  };

  const deleteProduct = (id) => {
    if (extensionConnected) {
      window.postMessage({ type: "ALIPRICE_DELETE_PRODUCT", productId: id }, "*");
    } else {
      setProducts(prev => prev.filter(p => p.id !== id));
    }
  };

  const exportProducts = () => {
    const calculatedList = filteredProducts.map(p => {
      const costShipping = p.price + config.shippingCost;
      const taxes = costShipping * (config.taxRate / 100);
      const profit = costShipping * (config.profitMargin / 100);
      const sellingPrice = costShipping + taxes + profit;

      return {
        id: p.id,
        titulo: p.title,
        custo_aliexpress: p.price,
        frete_adicionado: config.shippingCost,
        taxa_imposto: config.taxRate,
        margem_lucro: config.profitMargin,
        preco_venda_sugerido: parseFloat(sellingPrice.toFixed(2)),
        lucro_estimado: parseFloat(profit.toFixed(2)),
        link_produto: p.url,
        loja_vendedor: p.sellerName
      };
    });

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(calculatedList, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `AliPrice_Export_${new Date().toISOString().slice(0,10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    setExportSuccess(true);
    setTimeout(() => setExportSuccess(false), 2500);
  };

  const filteredProducts = products.filter(p => 
    p.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
    p.sellerName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalCost = filteredProducts.reduce((acc, curr) => acc + curr.price, 0);
  const totalShipping = filteredProducts.length * config.shippingCost;
  const totalCostShipping = totalCost + totalShipping;
  const totalTaxes = totalCostShipping * (config.taxRate / 100);
  const totalProfit = totalCostShipping * (config.profitMargin / 100);

  return (
    <div className="container">
      {/* Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '2rem', fontWeight: 800 }}>
            Ali<span className="text-gradient">Price</span> Dashboard
          </h1>
          <p style={{ color: 'var(--text-muted)', margin: '4px 0 0 0', fontSize: '0.9rem' }}>
            Gerencie e precifique em lote seus produtos minerados do AliExpress
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.8rem',
            fontWeight: '600',
            padding: '6px 12px',
            borderRadius: '20px',
            background: extensionConnected ? 'rgba(46, 196, 182, 0.1)' : 'rgba(255, 71, 71, 0.1)',
            color: extensionConnected ? 'var(--accent-teal)' : 'var(--accent-red)',
            border: `1px solid ${extensionConnected ? 'rgba(46, 196, 182, 0.2)' : 'rgba(255, 71, 71, 0.2)'}`
          }}>
            <span style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: extensionConnected ? 'var(--accent-teal)' : 'var(--accent-red)'
            }}></span>
            {extensionConnected ? "Extensão Ativa" : "Modo Offline (Simulação)"}
          </span>
        </div>
      </header>

      {/* Grid de Estatísticas Gerais */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: '20px',
        marginBottom: '32px'
      }}>
        <div className="glass-card" style={{ padding: '20px' }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', fontWeight: 600 }}>PRODUTOS MONITORADOS</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, marginTop: '8px', color: '#fff' }}>
            {filteredProducts.length}
          </div>
        </div>
        <div className="glass-card" style={{ padding: '20px' }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', fontWeight: 600 }}>CUSTO DE COMPRA + FRETE</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, marginTop: '8px', color: '#fff' }}>
            R$ {totalCostShipping.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div className="glass-card" style={{ padding: '20px' }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', fontWeight: 600 }}>IMPOSTOS GLOBAIS ({config.taxRate}%)</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, marginTop: '8px', color: 'var(--accent-orange)' }}>
            R$ {totalTaxes.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div className="glass-card" style={{ padding: '20px' }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', fontWeight: 600 }}>PROJEÇÃO DE LUCRO ({config.profitMargin}%)</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, marginTop: '8px', color: 'var(--accent-teal)' }}>
            R$ {totalProfit.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
      </div>

      {/* Grid de Configurações e Lista de Produtos */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '320px 1fr',
        gap: '24px',
        alignItems: 'start'
      }}>
        {/* Lado Esquerdo: Configurações Globais */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="glass-card" style={{ padding: '24px' }}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: '1.1rem', fontWeight: 700, color: 'var(--accent-orange)' }}>Parâmetros Globais</h3>
            
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
                Alíquota Tributária ICMS (%)
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <span style={{ position: 'absolute', left: '12px', fontSize: '0.9rem', color: 'var(--text-muted)' }}>%</span>
                <input 
                  type="number" 
                  value={config.taxRate} 
                  onChange={(e) => handleConfigChange('taxRate', e.target.value)}
                  style={{
                    width: '100%',
                    background: 'rgba(0,0,0,0.3)',
                    border: '1px solid var(--border-card)',
                    borderRadius: '8px',
                    color: '#fff',
                    padding: '10px 12px 10px 30px',
                    fontSize: '0.95rem'
                  }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
                Margem de Lucro Esperada (%)
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <span style={{ position: 'absolute', left: '12px', fontSize: '0.9rem', color: 'var(--text-muted)' }}>%</span>
                <input 
                  type="number" 
                  value={config.profitMargin} 
                  onChange={(e) => handleConfigChange('profitMargin', e.target.value)}
                  style={{
                    width: '100%',
                    background: 'rgba(0,0,0,0.3)',
                    border: '1px solid var(--border-card)',
                    borderRadius: '8px',
                    color: '#fff',
                    padding: '10px 12px 10px 30px',
                    fontSize: '0.95rem'
                  }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
                Frete Fixo Estimado
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <span style={{ position: 'absolute', left: '12px', fontSize: '0.9rem', color: 'var(--text-muted)' }}>R$</span>
                <input 
                  type="number" 
                  value={config.shippingCost} 
                  onChange={(e) => handleConfigChange('shippingCost', e.target.value)}
                  style={{
                    width: '100%',
                    background: 'rgba(0,0,0,0.3)',
                    border: '1px solid var(--border-card)',
                    borderRadius: '8px',
                    color: '#fff',
                    padding: '10px 12px 10px 32px',
                    fontSize: '0.95rem'
                  }}
                />
              </div>
            </div>
          </div>

          <div className="glass-card" style={{ padding: '24px' }}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: '1.1rem', fontWeight: 700, color: 'var(--accent-teal)' }}>AliExpress API Oficial</h3>
            
            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '6px' }}>App Key</label>
              <input 
                type="text" 
                placeholder="Ex: 50192837"
                value={config.appKey}
                onChange={(e) => handleConfigChange('appKey', e.target.value)}
                style={{
                  width: '100%',
                  background: 'rgba(0,0,0,0.3)',
                  border: '1px solid var(--border-card)',
                  borderRadius: '8px',
                  color: '#fff',
                  padding: '10px 12px',
                  fontSize: '0.95rem',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '6px' }}>App Secret</label>
              <input 
                type="password" 
                placeholder="Sua senha da API"
                value={config.appSecret}
                onChange={(e) => handleConfigChange('appSecret', e.target.value)}
                style={{
                  width: '100%',
                  background: 'rgba(0,0,0,0.3)',
                  border: '1px solid var(--border-card)',
                  borderRadius: '8px',
                  color: '#fff',
                  padding: '10px 12px',
                  fontSize: '0.95rem',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '6px' }}>Access Token (Opcional)</label>
              <input 
                type="password" 
                placeholder="Token de sessão"
                value={config.accessToken}
                onChange={(e) => handleConfigChange('accessToken', e.target.value)}
                style={{
                  width: '100%',
                  background: 'rgba(0,0,0,0.3)',
                  border: '1px solid var(--border-card)',
                  borderRadius: '8px',
                  color: '#fff',
                  padding: '10px 12px',
                  fontSize: '0.95rem',
                  boxSizing: 'border-box'
                }}
              />
            </div>
          </div>
        </div>

        {/* Lado Direito: Barra de Busca, Ações e Lista de Produtos */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Top Actions */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: '16px',
            flexWrap: 'wrap'
          }}>
            <input 
              type="text" 
              placeholder="Buscar por título ou vendedor..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                flex: 1,
                minWidth: '240px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-card)',
                borderRadius: '10px',
                color: '#fff',
                padding: '12px 16px',
                fontSize: '0.95rem'
              }}
            />
            <button 
              className="btn-gradient" 
              onClick={exportProducts}
              style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
            >
              📤 {exportSuccess ? "Exportado!" : "Exportar Lote (JSON)"}
            </button>
          </div>

          {/* Listagem de Itens */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {filteredProducts.length === 0 ? (
              <div className="glass-card" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                Nenhum produto cadastrado ou correspondente à busca.
              </div>
            ) : (
              filteredProducts.map((p) => {
                const costShipping = p.price + config.shippingCost;
                const tax = costShipping * (config.taxRate / 100);
                const profit = costShipping * (config.profitMargin / 100);
                const recommendedSalePrice = costShipping + tax + profit;

                return (
                  <div key={p.id} className="glass-card" style={{
                    display: 'flex',
                    padding: '16px',
                    gap: '20px',
                    alignItems: 'center',
                    flexWrap: 'wrap'
                  }}>
                    <img 
                      src={p.image || "https://images.unsplash.com/photo-1531403009284-440f080d1e12?w=100"} 
                      alt={p.title} 
                      style={{
                        width: '80px',
                        height: '80px',
                        objectFit: 'cover',
                        borderRadius: '10px',
                        background: 'rgba(0,0,0,0.2)'
                      }}
                    />

                    <div style={{ flex: 1, minWidth: '240px' }}>
                      <h4 style={{ margin: '0 0 6px 0', fontSize: '0.95rem', fontWeight: 700, lineHeight: 1.3 }}>
                        <a href={p.url} target="_blank" rel="noreferrer" style={{ color: '#fff', textDecoration: 'none' }}>
                          {p.title}
                        </a>
                      </h4>
                      <div style={{ display: 'flex', gap: '12px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        <span>Loja: <strong style={{ color: '#fff' }}>{p.sellerName}</strong> ({p.sellerRating})</span>
                        <span>•</span>
                        <span>Adicionado: {p.dateAdded}</span>
                      </div>
                    </div>

                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, auto)',
                      gap: '20px',
                      textAlign: 'right',
                      minWidth: '260px'
                    }}>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Custo Base</div>
                        <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#fff', marginTop: '2px' }}>
                          R$ {p.price.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Imp. + Margem</div>
                        <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--accent-orange)', marginTop: '2px' }}>
                          +R$ {(tax + profit).toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Sugerido</div>
                        <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--accent-teal)', marginTop: '2px' }}>
                          R$ {recommendedSalePrice.toFixed(2)}
                        </div>
                      </div>
                    </div>

                    <button 
                      onClick={() => deleteProduct(p.id)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'rgba(255, 71, 71, 0.5)',
                        fontSize: '1.2rem',
                        cursor: 'pointer',
                        padding: '8px',
                        transition: 'color 0.2s'
                      }}
                      onMouseEnter={(e) => e.target.style.color = 'var(--accent-red)'}
                      onMouseLeave={(e) => e.target.style.color = 'rgba(255, 71, 71, 0.5)'}
                    >
                      🗑️
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
