'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';

type Tab = 'orders' | 'catalog' | 'rates' | 'users' | 'deposits' | 'events';

const STATUS_LABEL: Record<string, string> = {
  pending_payment: 'Esperando pago',
  awaiting_confirmation: 'Pendiente',
  paid: 'Pagado',
  processing: 'Procesando',
  completed: 'Completado',
  expired: 'Expirado',
  cancelled: 'Cancelada',
  not_paid: 'No pagado',
  failed: 'Falló',
};

export default function AdminPage() {
  const [secret, setSecret] = useState('');
  const [saved, setSaved] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('orders');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [orders, setOrders] = useState<any[]>([]);
  const [balance, setBalance] = useState<string | null>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [enabledIds, setEnabledIds] = useState<number[]>([]);
  const [catalogQ, setCatalogQ] = useState('');
  const [rateBo, setRateBo] = useState(12);
  const [rateBr, setRateBr] = useState(5.5);
  const [markupUsd, setMarkupUsd] = useState(0);
  const [dcEnabled, setDcEnabled] = useState(true);
  const [dcValueUsd, setDcValueUsd] = useState(0.01);
  const [dcEarnShare, setDcEarnShare] = useState(0.5);
  const [dcRedeemMarkup, setDcRedeemMarkup] = useState(0.2);
  const [dcUserId, setDcUserId] = useState('');
  const [dcAmt, setDcAmt] = useState('');
  const [priceModalGame, setPriceModalGame] = useState<{ id: number; name: string } | null>(null);
  const [priceProducts, setPriceProducts] = useState<any[]>([]);
  const [priceDraft, setPriceDraft] = useState<Record<string, string>>({});
  const [loadingPrices, setLoadingPrices] = useState(false);
  const [users, setUsers] = useState<any[]>([]);
  const [deposits, setDeposits] = useState<any[]>([]);
  const [creditId, setCreditId] = useState('');
  const [creditAmt, setCreditAmt] = useState('');
  const [busyId, setBusyId] = useState('');
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [monthFilter, setMonthFilter] = useState(''); // YYYY-MM or '' = all
  const [banners, setBanners] = useState<any[]>([]);
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerDescription, setBannerDescription] = useState('');
  const [bannerImage, setBannerImage] = useState('');
  const [savingBanner, setSavingBanner] = useState(false);

  useEffect(() => {
    try {
      const s = sessionStorage.getItem('dinodev_admin_secret') || '';
      if (s) {
        setSecret(s);
        setSaved(true);
      }
    } catch { /* */ }
  }, []);

  const headers = useCallback(
    () => ({ 'x-admin-secret': secret.trim(), 'Content-Type': 'application/json' }),
    [secret]
  );

  const pending = useMemo(
    () => orders.filter((o) => o.status === 'awaiting_confirmation' || o.status === 'pending_payment'),
    [orders]
  );


  const historyMonths = useMemo(() => {
    const set = new Set<string>();
    for (const o of orders) {
      if (!o.created_at) continue;
      const d = new Date(o.created_at);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      set.add(key);
    }
    return Array.from(set).sort().reverse();
  }, [orders]);

  const historyOrders = useMemo(() => {
    if (!monthFilter) return orders;
    return orders.filter((o) => {
      if (!o.created_at) return false;
      const d = new Date(o.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      return key === monthFilter;
    });
  }, [orders, monthFilter]);

  function monthLabel(ym: string) {
    const [y, m] = ym.split('-').map(Number);
    const names = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
    ];
    return `${names[(m || 1) - 1] || m} ${y}`;
  }

  const refresh = useCallback(async () => {
    if (!secret.trim()) return;
    setError('');
    setLoadingAdmin(true);
    try {
      if (tab === 'orders') {
        const r = await fetch('/api/admin/orders', { headers: { 'x-admin-secret': secret.trim() } });
        const text = await r.text();
        let d: any = {};
        try { d = text ? JSON.parse(text) : {}; } catch { throw new Error('Respuesta inválida'); }
        if (!r.ok) throw new Error(d.error || 'Error pedidos');
        setOrders(d.orders || []);
        // try balance from account endpoint if exposed
        try {
          const br = await fetch('/api/admin/orders?balance=1', { headers: { 'x-admin-secret': secret.trim() } });
          const bt = await br.text();
          const bd = bt ? JSON.parse(bt) : {};
          if (bd.balance != null) setBalance(String(bd.balance));
        } catch {
          setBalance(null);
        }
        setNotice(`Actualizado · ${(d.orders || []).length} órdenes`);
      }
      if (tab === 'catalog' || tab === 'rates') {
        const r = await fetch('/api/admin/catalog', { headers: { 'x-admin-secret': secret.trim() } });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        const ffCategories = (d.categories || []).filter((c: any) => /free\s*fire/i.test(String(c.name || '')));
        setCategories(ffCategories);
        const ffIds = new Set(ffCategories.map((c: any) => Number(c.id)));
        setEnabledIds((d.enabledIds || []).filter((id: number) => ffIds.has(Number(id))));
        if (d.settings) {
          setRateBo(d.settings.rateBo);
          setRateBr(d.settings.rateBr);
          setMarkupUsd(d.settings.markupUsd);
          if (d.settings.dcEnabled != null) setDcEnabled(!!d.settings.dcEnabled);
          if (d.settings.dcValueUsd != null) setDcValueUsd(Number(d.settings.dcValueUsd));
          if (d.settings.dcEarnShare != null) setDcEarnShare(Number(d.settings.dcEarnShare));
          if (d.settings.dcRedeemMarkup != null) setDcRedeemMarkup(Number(d.settings.dcRedeemMarkup));
        }
      }
      if (tab === 'users') {
        const r = await fetch('/api/admin/resellers', { headers: { 'x-admin-secret': secret.trim() } });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setUsers(d.users || []);
      }
      if (tab === 'events') {
        const r = await fetch('/api/admin/banners', { headers: { 'x-admin-secret': secret.trim() } });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || 'No se pudieron cargar los eventos');
        setBanners(d.banners || []);
      }
      if (tab === 'deposits') {
        const r = await fetch('/api/admin/deposits', { headers: { 'x-admin-secret': secret.trim() } });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setDeposits(d.deposits || []);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoadingAdmin(false);
    }
  }, [secret, tab]);

  useEffect(() => {
    if (saved && secret) refresh();
  }, [saved, secret, tab]); // eslint-disable-line

  async function fulfill(id: string) {
    setBusyId(id);
    setError('');
    try {
      const r = await fetch('/api/admin/orders', {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({ id, action: 'fulfill' }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Error al enviar');
      setNotice('Recarga enviada');
      refresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusyId('');
    }
  }

  async function cancelOrder(id: string) {
    setBusyId(id);
    try {
      await fetch('/api/admin/orders', {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({ id, action: 'cancel' }),
      });
      refresh();
    } finally {
      setBusyId('');
    }
  }

  if (!saved) {
    return (
      <main className="admin-shell">
        <form
          className="admin-hero-card"
          onSubmit={(e) => {
            e.preventDefault();
            sessionStorage.setItem('dinodev_admin_secret', secret.trim());
            setSaved(true);
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/firetop-logo.svg" alt="FireTop" onError={(e) => { (e.target as HTMLImageElement).src = '/logo.svg'; }} />
          <h1 style={{ margin: 0 }}>FireTop Admin</h1>
          <p className="muted" style={{ margin: 0 }}>
            Ingresa la contraseña de operador (<code>OPERATOR_SECRET</code> en Vercel).
          </p>
          <input
            type="password"
            placeholder="Contraseña admin"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            required
          />
          <button type="submit" className="btn primary">
            Entrar
          </button>
        </form>
      </main>
    );
  }

  const tabLabel: Record<Tab, string> = {
    orders: 'Pedidos',
    catalog: 'Catálogo Free Fire',
    rates: 'Precios USD / TC',
    users: 'Usuarios / saldo',
    deposits: 'Depósitos USDT',
    events: 'Eventos y carrusel',
  };

  return (
    <main className="admin-shell">
      <div className="admin-top">
        <div className="brand-row">
          <button type="button" className="menu-btn" onClick={() => setMenuOpen(true)}>
            ☰ Menú
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/firetop-logo.svg" alt="" onError={(e) => { (e.target as HTMLImageElement).src = '/logo.svg'; }} />
          <div>
            <strong>FireTop Admin</strong>
            <div className="muted" style={{ fontSize: 12 }}>
              {tabLabel[tab]}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn" onClick={refresh}>
            Actualizar
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              sessionStorage.removeItem('dinodev_admin_secret');
              setSaved(false);
            }}
          >
            Salir
          </button>
        </div>
      </div>

      {menuOpen && (
        <>
          <div className="drawer-backdrop" onClick={() => setMenuOpen(false)} />
          <aside className="drawer">
            <strong style={{ marginBottom: 8 }}>Admin</strong>
            {(Object.keys(tabLabel) as Tab[]).map((k) => (
              <button
                key={k}
                type="button"
                className="linkish"
                onClick={() => {
                  setTab(k);
                  setMenuOpen(false);
                }}
              >
                {tabLabel[k]}
              </button>
            ))}
            <a href="/" onClick={() => setMenuOpen(false)}>
              ← Ir a la tienda
            </a>
          </aside>
        </>
      )}

      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert ok">{notice}</div>}
      {loadingAdmin && (
        <div className="alert ok" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="spinner" /> Cargando datos del admin…
        </div>
      )}

      {tab === 'orders' && (
        <>
          <div className="stat-card">
            <div className="muted">Saldo Shop2TopUp</div>
            <strong>{balance != null ? `${balance} USD` : '—'}</strong>
            {balance == null && (
              <div className="muted" style={{ fontSize: 12 }}>
                Si no carga, revisa la API key en Vercel.
              </div>
            )}
          </div>

          <h2>Pendientes ({pending.length})</h2>
          <p className="muted">
            Revisa el pago y luego pulsa <strong>Aceptar y enviar diamantes</strong>.
          </p>
          {!pending.length && <div className="stat-card muted">No hay órdenes pendientes ahora.</div>}
          {pending.map((o) => (
            <div key={o.id} className="admin-card">
              <span className="badge wait">{STATUS_LABEL[o.status] || o.status}</span>
              <strong>
                {o.game_name} · {o.item_name}
              </strong>
              <div className="muted">
                {o.player_name || '—'} ({o.player_id}) · {o.pay_method}
              </div>
              <div className="muted">
                {o.pay_method === 'dinocoin'
                  ? `🪙 ${o.dc_cost} FireCoins · costo S2T USD ${Number(o.cost_usd || 0).toFixed(2)}`
                  : `${o.local_currency} ${o.local_amount} · USD ${o.price_usd}`}
              </div>
              <small className="muted">{o.id}</small>
              <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={busyId === o.id}
                  onClick={() => fulfill(o.id)}
                >
                  {busyId === o.id ? 'Enviando…' : 'Aceptar · Shop2TopUp'}
                </button>
                <button
                  type="button"
                  className="btn primary"
                  disabled={busyId === o.id}
                  onClick={async () => {
                    setBusyId(o.id);
                    try {
                      const r = await fetch('/api/admin/orders', {
                        method: 'POST',
                        headers: headers(),
                        body: JSON.stringify({ id: o.id, action: 'fulfill_manual' }),
                      });
                      const d = await r.json();
                      if (!r.ok) setError(d.error || 'Error');
                      else {
                        setNotice('Marcado completado (recarga externa)');
                        refresh();
                      }
                    } finally {
                      setBusyId('');
                    }
                  }}
                >
                  Aceptar · externo
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={busyId === o.id}
                  onClick={async () => {
                    setBusyId(o.id);
                    try {
                      await fetch('/api/admin/orders', {
                        method: 'POST',
                        headers: headers(),
                        body: JSON.stringify({ id: o.id, action: 'not_paid' }),
                      });
                      refresh();
                    } finally {
                      setBusyId('');
                    }
                  }}
                >
                  No pagó
                </button>
                <button type="button" className="btn" disabled={busyId === o.id} onClick={() => cancelOrder(o.id)}>
                  Cancelar
                </button>
              </div>
            </div>
          ))}

          <h2>Historial de órdenes</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12, alignItems: 'center' }}>
            <label style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              Mes
              <select value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)}>
                <option value="">Todos los meses</option>
                {historyMonths.map((ym) => (
                  <option key={ym} value={ym}>
                    {monthLabel(ym)}
                  </option>
                ))}
              </select>
            </label>
            <span className="muted">{historyOrders.length} órdenes</span>
          </div>
          <div className="table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Estado</th>
                  <th>Juego / Paquete</th>
                  <th>Jugador</th>
                  <th>Monto</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {historyOrders.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <span
                        className={`badge ${
                          o.status === 'completed' ? 'ok' : o.status === 'cancelled' || o.status === 'failed' ? 'bad' : 'wait'
                        }`}
                      >
                        {STATUS_LABEL[o.status] || o.status}
                      </span>
                    </td>
                    <td>
                      {o.game_name}
                      <div className="muted">{o.item_name}</div>
                    </td>
                    <td>
                      {o.player_name || '—'}
                      <div className="muted">{o.player_id}</div>
                    </td>
                    <td>
                      {o.pay_method === 'dinocoin' ? `🪙 ${o.dc_cost} DC` : `${o.local_currency} ${o.local_amount}`}
                      {Number(o.dc_earned) > 0 && <div className="muted">+{o.dc_earned} DC</div>}
                    </td>
                    <td className="muted">{o.created_at ? new Date(o.created_at).toLocaleString() : '—'}</td>
                  </tr>
                ))}
                {!historyOrders.length && (
                  <tr>
                    <td colSpan={5} className="muted">
                      Sin órdenes en este período.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'catalog' && (
        <div>
          <p className="muted">Marca qué juegos / gift cards se muestran en la tienda.</p>
          <input
            placeholder="Buscar…"
            value={catalogQ}
            onChange={(e) => setCatalogQ(e.target.value)}
            style={{ width: '100%', marginBottom: 10 }}
          />
          <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={() => setEnabledIds(categories.map((c) => c.id))}>
              Todos
            </button>
            <button type="button" className="btn" onClick={() => setEnabledIds([])}>
              Ninguno
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={async () => {
                const r = await fetch('/api/admin/catalog', {
                  method: 'POST',
                  headers: headers(),
                  body: JSON.stringify({ enabledIds }),
                });
                const d = await r.json();
                if (!r.ok) setError(d.error);
                else { setNotice(`Guardado: ${enabledIds.length} productos activos`); setTimeout(refresh, 300); }
              }}
            >
              Guardar catálogo
            </button>
          </div>
          {categories
            .filter((c) => !catalogQ || c.name.toLowerCase().includes(catalogQ.toLowerCase()))
            .map((c) => {
              const on = enabledIds.includes(c.id);
              return (
                <label key={c.id} className="admin-card" style={{ display: 'flex', gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() =>
                      setEnabledIds((prev) => (on ? prev.filter((x) => x !== c.id) : [...prev, c.id]))
                    }
                  />
                  <div>
                    <strong>{c.name}</strong>
                    <small className="muted"> ID {c.id}</small>
                  </div>
                </label>
              );
            })}
        </div>
      )}

      {tab === 'rates' && (
        <div>
          <form
            className="panel"
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await fetch('/api/admin/prices', {
                method: 'POST',
                headers: headers(),
                body: JSON.stringify({ rateBo, rateBr }),
              });
              const d = await r.json();
              if (!r.ok) setError(d.error);
              else setNotice(`TC guardado: BO ${rateBo} · BR ${rateBr}`);
            }}
          >
            <h2>Tipo de cambio</h2>
            <p className="muted">1 USD = TC. El precio local = precio USD × TC.</p>
            <label>
              TC Bolivia (Bs por 1 USD)
              <input type="number" step="0.01" min={0.01} value={rateBo} onChange={(e) => setRateBo(Number(e.target.value))} />
            </label>
            <label>
              TC Brasil (R$ por 1 USD)
              <input type="number" step="0.01" min={0.01} value={rateBr} onChange={(e) => setRateBr(Number(e.target.value))} />
            </label>
            <button type="submit" className="btn primary">
              Guardar tipo de cambio
            </button>
          </form>

          <form
            className="panel"
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await fetch('/api/admin/prices', {
                method: 'POST',
                headers: headers(),
                body: JSON.stringify({ dcEnabled, dcValueUsd, dcEarnShare, dcRedeemMarkup }),
              });
              const d = await r.json();
              if (!r.ok) setError(d.error);
              else setNotice('FireCoins guardado');
            }}
          >
            <h2>🪙 FireCoins</h2>
            <p className="muted">
              Ganan: ganancia del pedido × % compartido ÷ valor del DC. Canjean: costo S2T × (1 + recargo) ÷ valor del DC.
              Mientras el % compartido sea ≤ 100 % y el recargo ≥ 0, nunca pierdes.
            </p>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="checkbox" checked={dcEnabled} onChange={(e) => setDcEnabled(e.target.checked)} />
              FireCoins activado
            </label>
            <label>
              Valor de 1 FireCoins (USD)
              <input type="number" step="0.001" min={0.001} max={1} value={dcValueUsd} onChange={(e) => setDcValueUsd(Number(e.target.value))} />
            </label>
            <label>
              % de tu ganancia que se devuelve en DC (0 a 1 · 0.5 = 50 %)
              <input type="number" step="0.05" min={0} max={1} value={dcEarnShare} onChange={(e) => setDcEarnShare(Number(e.target.value))} />
            </label>
            <label>
              Recargo al canjear (0.2 = el pack cuesta 20 % más en DC)
              <input type="number" step="0.05" min={0} max={5} value={dcRedeemMarkup} onChange={(e) => setDcRedeemMarkup(Number(e.target.value))} />
            </label>
            <button type="submit" className="btn primary">
              Guardar FireCoins
            </button>
          </form>

          <div className="panel">
            <h2>Precios USD por juego</h2>
            <p className="muted">
              Solo juegos activos en la tienda. Toca un juego, edita el USD de cada pack y guarda.
              Si no editas un pack, usa el precio de Shop2TopUp.
            </p>
            <div style={{ display: 'grid', gap: 8 }}>
              {categories
                .filter((c) => enabledIds.includes(c.id))
                .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="admin-card"
                    style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}
                    onClick={async () => {
                      setPriceModalGame({ id: c.id, name: c.name });
                      setLoadingPrices(true);
                      setPriceProducts([]);
                      setPriceDraft({});
                      try {
                        const r = await fetch(`/api/admin/prices?bigCategoryId=${c.id}`, {
                          headers: headers(),
                        });
                        const d = await r.json();
                        if (!r.ok) throw new Error(d.error || 'Error');
                        setPriceProducts(d.products || []);
                        const draft: Record<string, string> = {};
                        for (const p of d.products || []) {
                          draft[String(p.id)] = String(p.priceUsd);
                        }
                        setPriceDraft(draft);
                      } catch (e: any) {
                        setError(e.message);
                      } finally {
                        setLoadingPrices(false);
                      }
                    }}
                  >
                    <strong>{c.name}</strong>
                    <small className="muted"> · editar precios USD</small>
                  </button>
                ))}
              {!categories.filter((c) => enabledIds.includes(c.id)).length && (
                <p className="muted">Activa juegos en la pestaña Juegos / Gift cards primero.</p>
              )}
            </div>
          </div>

          {priceModalGame && (
            <div
              className="drawer-backdrop"
              style={{ display: 'grid', placeItems: 'center', padding: 12 }}
              onClick={() => setPriceModalGame(null)}
            >
              <div
                className="panel"
                style={{ maxWidth: 520, width: '100%', maxHeight: '90vh', overflow: 'auto' }}
                onClick={(e) => e.stopPropagation()}
              >
                <h2>{priceModalGame.name}</h2>
                <p className="muted">Edita solo USD. Bs y R$ se calculan con el TC.</p>
                {loadingPrices && (
                  <p className="muted">
                    <span className="spinner" /> Cargando packs…
                  </p>
                )}
                {!loadingPrices &&
                  priceProducts.map((p) => {
                    const usd = Number(priceDraft[String(p.id)] ?? p.priceUsd) || 0;
                    const bs = Math.round(usd * rateBo * 100) / 100;
                    const brl = Math.round(usd * rateBr * 100) / 100;
                    const cost = Number(p.costUsd) || 0;
                    const profit = Math.round((usd - cost) * 10000) / 10000;
                    const earn =
                      dcEnabled && profit > 0 && cost > 0
                        ? Math.floor((profit * dcEarnShare) / dcValueUsd + 1e-9)
                        : 0;
                    const redeem = cost > 0 ? Math.ceil((cost * (1 + dcRedeemMarkup)) / dcValueUsd - 1e-9) : 0;
                    return (
                      <div
                        key={p.id}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr 90px',
                          gap: 8,
                          alignItems: 'center',
                          borderBottom: '1px solid rgba(255,255,255,0.08)',
                          padding: '8px 0',
                        }}
                      >
                        <div>
                          <strong style={{ fontSize: 14 }}>{p.name}</strong>
                          <div className="muted" style={{ fontSize: 12 }}>
                            S2T: ${Number(p.costUsd).toFixed(4)}
                            {p.hasOverride ? ' · personalizado' : ''}
                            <br />
                            Bs {bs.toFixed(2)} · R$ {brl.toFixed(2)}
                            <br />
                            <span style={{ color: profit < 0 ? '#ff6b7a' : profit === 0 ? '#ffd166' : undefined }}>
                              Ganancia: ${profit.toFixed(2)}
                              {profit < 0 ? ' ⚠ PÉRDIDA' : profit === 0 ? ' · sin ganancia' : ''}
                            </span>
                            <br />
                            🪙 gana +{earn} · canje {redeem} DC
                          </div>
                        </div>
                        <label style={{ margin: 0 }}>
                          USD
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={priceDraft[String(p.id)] ?? ''}
                            onChange={(e) =>
                              setPriceDraft((d) => ({ ...d, [String(p.id)]: e.target.value }))
                            }
                          />
                        </label>
                      </div>
                    );
                  })}
                {!loadingPrices && !priceProducts.length && (
                  <p className="muted">Sin packs para este juego.</p>
                )}
                <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn primary"
                    disabled={loadingPrices}
                    onClick={async () => {
                      const overrides: Record<string, number> = {};
                      for (const [k, v] of Object.entries(priceDraft)) {
                        const n = Number(v);
                        if (Number.isFinite(n) && n >= 0) overrides[k] = n;
                      }
                      const r = await fetch('/api/admin/prices', {
                        method: 'POST',
                        headers: headers(),
                        body: JSON.stringify({ priceOverrides: overrides }),
                      });
                      const d = await r.json();
                      if (!r.ok) setError(d.error || 'Error al guardar');
                      else {
                        setNotice('Precios USD guardados');
                        setPriceModalGame(null);
                      }
                    }}
                  >
                    Guardar precios USD
                  </button>
                  <button type="button" className="btn" onClick={() => setPriceModalGame(null)}>
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'users' && (
        <div>
          <form
            className="panel"
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await fetch('/api/admin/resellers', {
                method: 'POST',
                headers: headers(),
                body: JSON.stringify({ action: 'credit', id: creditId, amount: Number(creditAmt) }),
              });
              const d = await r.json();
              if (!r.ok) setError(d.error);
              else {
                setNotice(`Acreditado. Nuevo saldo: ${d.user?.balance_usd}`);
                setCreditAmt('');
                refresh();
              }
            }}
          >
            <h2>Acreditar saldo USD</h2>
            <select value={creditId} onChange={(e) => setCreditId(e.target.value)} required>
              <option value="">Usuario…</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.username} ({u.balance_usd} USD)
                </option>
              ))}
            </select>
            <input type="number" step="0.01" min="0.01" placeholder="Monto USD" value={creditAmt} onChange={(e) => setCreditAmt(e.target.value)} required />
            <button type="submit" className="btn primary">
              Acreditar
            </button>
          </form>
          <form
            className="panel"
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await fetch('/api/admin/resellers', {
                method: 'POST',
                headers: headers(),
                body: JSON.stringify({ action: 'credit_dc', id: dcUserId, amount: Number(dcAmt) }),
              });
              const d = await r.json();
              if (!r.ok) setError(d.error);
              else {
                setNotice(`FireCoins actualizado. Nuevo saldo: ${d.user?.dinocoin} DC`);
                setDcAmt('');
                refresh();
              }
            }}
          >
            <h2>🪙 Dar / quitar FireCoins</h2>
            <select value={dcUserId} onChange={(e) => setDcUserId(e.target.value)} required>
              <option value="">Usuario…</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.username} ({u.dinocoin ?? 0} DC)
                </option>
              ))}
            </select>
            <input type="number" step="1" placeholder="Cantidad (negativa para quitar)" value={dcAmt} onChange={(e) => setDcAmt(e.target.value)} required />
            <button type="submit" className="btn primary">
              Aplicar
            </button>
          </form>
          {users.map((u) => (
            <div key={u.id} className="admin-card">
              <strong>
                {u.username} · {u.role}
              </strong>
              <div className="muted">
                {u.email} · {u.whatsapp || '—'}
              </div>
              <div className="price-usd">{Number(u.balance_usd).toFixed(4)} USD</div>
              <div className="muted">🪙 {Number(u.dinocoin || 0).toLocaleString('es-BO')} FireCoins</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'events' && (
        <section>
          <div className="panel">
            <h2>Agregar evento al carrusel</h2>
            <p className="muted">Selecciona una imagen desde tu celular. Se optimiza y se guarda en la base de datos; no necesitas editar código ni desplegar otra vez.</p>
            <label>Título del evento</label>
            <input value={bannerTitle} maxLength={90} onChange={(e) => setBannerTitle(e.target.value)} placeholder="Ej. Nuevo evento de Free Fire" />
            <label>Descripción</label>
            <textarea value={bannerDescription} maxLength={220} onChange={(e) => setBannerDescription(e.target.value)} placeholder="Texto breve que aparecerá sobre la imagen" />
            <label>Imagen del evento</label>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setError('');
              try {
                const bitmap = await createImageBitmap(file);
                const scale = Math.min(1, 1440 / bitmap.width, 1000 / bitmap.height);
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(bitmap.width * scale));
                canvas.height = Math.max(1, Math.round(bitmap.height * scale));
                const ctx = canvas.getContext('2d');
                if (!ctx) throw new Error('No se pudo procesar la imagen');
                ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
                bitmap.close();
                let quality = 0.84;
                let data = canvas.toDataURL('image/webp', quality);
                while (data.length > 2_300_000 && quality > 0.45) {
                  quality -= 0.08;
                  data = canvas.toDataURL('image/webp', quality);
                }
                if (data.length > 2_300_000) throw new Error('La imagen es demasiado grande. Prueba otra más pequeña.');
                setBannerImage(data);
                setNotice('Imagen lista para publicar');
              } catch (err: any) {
                setError(err.message || 'No se pudo procesar la imagen');
              }
            }} />
            {bannerImage && <img src={bannerImage} alt="Vista previa del evento" style={{ width: '100%', maxHeight: 220, objectFit: 'cover', borderRadius: 14, marginTop: 10 }} />}
            <button type="button" className="btn primary" disabled={savingBanner || !bannerTitle.trim() || !bannerImage} onClick={async () => {
              setSavingBanner(true); setError(''); setNotice('');
              try {
                const r = await fetch('/api/admin/banners', {
                  method: 'POST', headers: headers(),
                  body: JSON.stringify({ title: bannerTitle, description: bannerDescription, image: bannerImage }),
                });
                const d = await r.json();
                if (!r.ok) throw new Error(d.error || 'No se pudo publicar');
                setBannerTitle(''); setBannerDescription(''); setBannerImage('');
                setNotice('Evento publicado en el carrusel');
                refresh();
              } catch (err: any) { setError(err.message); }
              finally { setSavingBanner(false); }
            }}>{savingBanner ? 'Publicando…' : 'Publicar evento'}</button>
            <p className="muted">Máximo 8 eventos. Formatos compatibles: JPG, PNG y WEBP; se convierten a WEBP para ahorrar espacio.</p>
          </div>
          <h2>Eventos publicados ({banners.length}/8)</h2>
          {banners.map((b) => (
            <div className="admin-card" key={b.id} style={{ display: 'grid', gap: 8 }}>
              <strong>{b.title}</strong>
              <div className="muted">{b.description}</div>
              <button type="button" className="btn" onClick={async () => {
                if (!confirm('¿Eliminar este evento del carrusel?')) return;
                const r = await fetch('/api/admin/banners', { method: 'DELETE', headers: headers(), body: JSON.stringify({ id: b.id }) });
                const d = await r.json();
                if (!r.ok) setError(d.error || 'No se pudo eliminar');
                else { setNotice('Evento eliminado'); refresh(); }
              }}>Eliminar evento</button>
            </div>
          ))}
          {!banners.length && <p className="muted">Todavía no publicaste eventos.</p>}
        </section>
      )}

      {tab === 'deposits' &&
        deposits.map((d) => (
          <div key={d.id} className="admin-card">
            <span className={`badge ${d.status === 'completed' ? 'ok' : d.status === 'pending' ? 'wait' : 'bad'}`}>
              {d.status}
            </span>
            <strong>
              {d.username} · {Number(d.amount_usd).toFixed(2)} USDT
            </strong>
            <div className="muted">
              {d.email} · {d.whatsapp || '—'}
            </div>
            <div className="muted">Tx: {d.tx_ref}</div>
            {d.proof_note && <div className="muted">{d.proof_note}</div>}
            {d.status === 'pending' && (
              <div style={{ marginTop: 8, display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn primary"
                  onClick={async () => {
                    await fetch('/api/admin/deposits', {
                      method: 'POST',
                      headers: headers(),
                      body: JSON.stringify({ id: d.id, action: 'approve' }),
                    });
                    refresh();
                  }}
                >
                  Aprobar
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={async () => {
                    await fetch('/api/admin/deposits', {
                      method: 'POST',
                      headers: headers(),
                      body: JSON.stringify({ id: d.id, action: 'reject' }),
                    });
                    refresh();
                  }}
                >
                  Rechazar
                </button>
              </div>
            )}
          </div>
        ))}
    </main>
  );
}
