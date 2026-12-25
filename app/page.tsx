'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import InstallAppButton from '@/components/InstallAppButton';

type Game = { slug: string; name: string; short: string; bigCategoryId: number };
type Region = { id: number; name: string; region: string };
type Product = {
  id: number; name: string; priceUsd: number; priceLocal: number;
  symbolLocal: string; currencyLocal: string; region?: string; costUsd?: number;
  productType?: string; dcEarn?: number; dcCost?: number;
};
type ReqField = {
  field_name: string; label: string; data_type: string;
  required: boolean; select_options: any[];
};
type HistOrder = {
  id: string; status: string; game_name?: string; item_name?: string;
  player_id?: string; player_name?: string; price_usd?: string;
  local_amount?: string; local_currency?: string; qr_url?: string | null;
  created_at?: string; pay_method?: string; pay_country?: string;
  dc_cost?: number | null; dc_earned?: number | null;
};

const STATUS: Record<string, string> = {
  pending_payment: 'Pendiente',
  awaiting_confirmation: 'Verificando pago',
  completed: 'Completado',
  cancelled: 'Cancelado',
  not_paid: 'No pagó',
  expired: 'Expirado',
  failed: 'Falló',
  processing: 'Procesando',
};

const WA = '5511966019490';
const JACK_WA = '59163614354';
const JACK_MSG = 'Hola Jack Dainor, quisiera un sitio web igual al de FireTop';

// Binance Pay (public)
const BINANCE_UID = '1075673223';
const BINANCE_NAME = 'Carlos_Dainor';

const LS_ORDERS = 'dinodev_order_ids';
const LS_QR_MAP = 'dinodev_order_qr';

function loadIds(): string[] {
  try {
    return JSON.parse(localStorage.getItem(LS_ORDERS) || '[]');
  } catch {
    return [];
  }
}
function saveIds(ids: string[]) {
  localStorage.setItem(LS_ORDERS, JSON.stringify(ids.slice(0, 40)));
}
function loadQrMap(): Record<string, { BO?: string; BR?: string; qrUrl?: string }> {
  try {
    return JSON.parse(localStorage.getItem(LS_QR_MAP) || '{}');
  } catch {
    return {};
  }
}
function saveQrMap(map: Record<string, any>) {
  localStorage.setItem(LS_QR_MAP, JSON.stringify(map));
}

export default function Home() {
  const [banners, setBanners] = useState<any[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [floatMessageIndex, setFloatMessageIndex] = useState(0);
  const floatMessages = ['¿Tu recarga no llega?', '¿Necesitas ayuda?', 'Soporte disponible'];
  useEffect(() => { const timer = setInterval(() => setFloatMessageIndex((v) => (v + 1) % 3), 3000); return () => clearInterval(timer); }, []);
  const [user, setUser] = useState<any>(null);
  const [games, setGames] = useState<Game[]>([]);
  const [game, setGame] = useState<Game | null>(null);
  const [market, setMarket] = useState<'BO' | 'BR'>('BO');
  const [regions, setRegions] = useState<Region[]>([]);
  const [regionId, setRegionId] = useState<number | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [requirements, setRequirements] = useState<ReqField[]>([]);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [player, setPlayer] = useState<any>(null);
  const [category, setCategory] = useState<{ id: number; name: string; region: string } | null>(null);
  const [payTab, setPayTab] = useState<'BO' | 'BR' | 'BINANCE'>('BO');
  const [proofByOrder, setProofByOrder] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [hist, setHist] = useState<HistOrder[]>([]);
  const [qrMap, setQrMap] = useState<Record<string, any>>({});
  const [receipt, setReceipt] = useState<HistOrder | null>(null);
  const [payOption, setPayOption] = useState<'qr' | 'dinocoin' | 'wallet'>('qr');

  const publicQrBo =
    typeof process !== 'undefined'
      ? process.env.NEXT_PUBLIC_QR_URL_BO || ''
      : '';
  const publicQrBr =
    typeof process !== 'undefined'
      ? process.env.NEXT_PUBLIC_QR_URL_BR || process.env.NEXT_PUBLIC_PIX_KEY_BR || ''
      : '';
  const publicPix =
    typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_PIX_KEY_BR || '' : '';

  useEffect(() => {
    fetch('/api/banners', { cache: 'no-store' }).then((r) => r.json()).then((d) => setBanners(d.banners || [])).catch(() => {});
  }, []);

  useEffect(() => {
    setQrMap(loadQrMap());
    fetch('/api/auth/me')
      .then(async (r) => {
        if (r.ok) setUser((await r.json()).user);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch('/api/catalog?list=games', { cache: 'no-store' });
        const text = await r.text();
        let d: any = {};
        try {
          d = text ? JSON.parse(text) : {};
        } catch {
          throw new Error('Respuesta inválida del catálogo');
        }
        if (!r.ok) throw new Error(d.error || `No se pudo cargar juegos (${r.status})`);
        const freeFireGames = (d.games || []).filter((item: Game) => /free\s*fire/i.test(item.name));
        if (freeFireGames.length) {
          setGames(freeFireGames);
          setGame(freeFireGames[0]);
        } else {
          setError('Free Fire no está activo. En el administrador, activa el catálogo de Free Fire.');
        }
      } catch (e: any) {
        setError(e.message || 'Error cargando juegos');
      }
    })();
  }, []);

  const apiMarket = market;

  const loadProducts = useCallback(async (g: Game, mkt: string, rid?: number | null) => {
    setLoading(true);
    setError('');
    setProducts([]);
    setSelected(null);
    setPlayer(null);
    setFields({});
    try {
      const q = new URLSearchParams({ bigCategoryId: String(g.bigCategoryId), market: mkt });
      if (rid) q.set('regionId', String(rid));
      const r = await fetch(`/api/catalog?${q}`, { cache: 'no-store' });
      const text = await r.text();
      let d: any = {};
      try {
        d = text ? JSON.parse(text) : {};
      } catch {
        throw new Error('Respuesta inválida del catálogo');
      }
      if (!r.ok || !d.success) throw new Error(d.error || 'No se pudo cargar');
      setRegions(d.regions || []);
      setRegionId(d.category?.id ?? null);
      setCategory(d.category || null);
      setProducts(d.products || []);
      setRequirements(d.requirements || []);
      if (d.products?.[0]) setSelected(d.products[0].id);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (game) loadProducts(game, apiMarket, null);
  }, [game, apiMarket, loadProducts]);

  const product = useMemo(() => products.find((p) => p.id === selected), [products, selected]);
  const needsPlayerFields = requirements.length > 0;
  const isGiftLike = useMemo(() => {
    const name = `${game?.name || ''} ${product?.name || ''} ${product?.productType || ''}`;
    return /gift|voucher|card|codigo|razer|steam|roblox|telegram|apple|google/i.test(name);
  }, [game, product]);

  function rememberOrder(id: string, qrMeta?: any) {
    const ids = loadIds();
    saveIds([id, ...ids.filter((x) => x !== id)]);
    if (qrMeta) {
      const map = loadQrMap();
      map[id] = {
        BO: qrMeta.BO || qrMeta.qrUrl || publicQrBo || '',
        BR: qrMeta.BR || publicQrBr || publicPix || '',
        qrUrl: qrMeta.qrUrl || qrMeta.BO || publicQrBo || '',
      };
      saveQrMap(map);
      setQrMap(map);
    }
  }

  async function loadHistory() {
    try {
      const ids = loadIds();
      const mainField =
        fields.player_id || fields.username || fields.email || Object.values(fields)[0] || '';
      const body: any = { ids };
      if (mainField) body.playerId = mainField;
      const r = await fetch('/api/my-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.success) {
        setHist(d.orders || []);
        // Merge qr_url from API into local map
        const map = loadQrMap();
        for (const o of d.orders || []) {
          if (o.qr_url && !map[o.id]?.qrUrl) {
            map[o.id] = { ...(map[o.id] || {}), qrUrl: o.qr_url, BO: map[o.id]?.BO || o.qr_url };
          }
        }
        saveQrMap(map);
        setQrMap(map);
      }
    } catch {
      /* */
    }
  }

  useEffect(() => {
    loadHistory();
    const t = setInterval(loadHistory, 15000);
    return () => clearInterval(t);
  }, []);

  async function fileToDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      if (file.size > 2_500_000) {
        reject(new Error('La imagen debe ser menor a 2.5 MB'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
      reader.readAsDataURL(file);
    });
  }

  async function validate() {
    if (!selected || !category) return setError('Elige un paquete');
    setBusy(true);
    setBusyLabel('Verificando…');
    setError('');
    setNotice('');
    try {
      if (!needsPlayerFields && isGiftLike) {
        const label = Object.values(fields).filter(Boolean).join(' · ') || 'Gift card';
        setPlayer({ player_id: label || 'gift', player_name: label || 'Gift card', region: '' });
        setNotice('Listo para comprar.');
        return;
      }
      const playerId =
        fields.player_id ||
        fields.username ||
        fields.user_id ||
        fields.email ||
        Object.values(fields).find(Boolean) ||
        '';
      if (!String(playerId).trim()) throw new Error('Completa los datos pedidos para este producto.');

      const r = await fetch('/api/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: selected,
          categoryId: category.id,
          playerId: String(playerId).trim(),
          ...fields,
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.success) throw new Error(d.error || 'No se pudo validar');
      setPlayer(d.player);
      setNotice(`Cuenta: ${d.player.player_name}${d.player.region ? ` · ${d.player.region}` : ''}`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
      setBusyLabel('');
    }
  }

  async function buy(payMethod: 'wallet' | 'qr' | 'dinocoin') {
    if (!product || !player || !category || !game) {
      setError('Primero verifica la cuenta / datos del producto.');
      return;
    }
    setBusy(true);
    setBusyLabel('Creando orden…');
    setError('');
    setNotice('');
    try {
      const method = (payMethod === 'wallet' || payMethod === 'dinocoin') && user ? payMethod : 'qr';
      const r = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: product.id,
          categoryId: category.id,
          playerId: player.player_id || 'n/a',
          playerName: player.player_name || player.player_id || 'Jugador',
          gameName: game.name,
          gameSlug: game.slug,
          itemName: product.name,
          regionLabel: product.region || category.region || '',
          payCountry: market,
          payMethod: method,
          costUsd: product.costUsd,
        }),
      });
      const text = await r.text();
      let d: any = {};
      try {
        d = text ? JSON.parse(text) : {};
      } catch {
        d = { error: text || 'Respuesta inválida' };
      }
      if (!r.ok || !d.success) throw new Error(d.error || `No se pudo crear la orden (${r.status})`);

      setNotice(d.message || 'Orden creada. Revisa Mis pedidos abajo.');
      if (d.order?.id) {
        rememberOrder(d.order.id, {
          BO: d.order.qrOptions?.BO || d.order.qrUrl,
          BR: d.order.qrOptions?.BR,
          qrUrl: d.order.qrUrl,
        });
        setPayTab(((d.order.payCountry as any) || market || 'BO') as 'BO' | 'BR');
        setPlayer(null); // collapse form; order lives in history only
        await loadHistory();
        // scroll to history
        setTimeout(() => {
          document.getElementById('historial')?.scrollIntoView({ behavior: 'smooth' });
        }, 200);
      }
      if (user) {
        const me = await fetch('/api/auth/me').then((x) => x.json()).catch(() => ({}));
        if (me.user) setUser(me.user);
      }
    } catch (e: any) {
      setError(e.message || 'Error al crear la orden');
    } finally {
      setBusy(false);
      setBusyLabel('');
    }
  }

  async function claimPaid(orderId: string) {
    const proof = proofByOrder[orderId];
    if (!proof) {
      setError('Sube el comprobante (JPG/PNG) antes de marcar Ya pagué.');
      return;
    }
    setBusy(true);
    setBusyLabel('Enviando comprobante…');
    setError('');
    try {
      const r = await fetch(`/api/checkout/${orderId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'claim_paid', proofImage: proof }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.success) throw new Error(d.error || 'No se pudo registrar');
      setNotice(d.message || 'Comprobante enviado. Verificando pago…');
      await loadHistory();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
      setBusyLabel('');
    }
  }

  function qrForOrder(order: HistOrder, tab: 'BO' | 'BR' | 'BINANCE') {
    const local = qrMap[order.id] || {};
    if (tab === 'BO') return local.BO || local.qrUrl || order.qr_url || publicQrBo || '';
    if (tab === 'BR') return local.BR || publicQrBr || publicPix || '';
    return '';
  }

  function receiptText(o: HistOrder) {
    const fecha = o.created_at
      ? new Date(o.created_at).toLocaleString('es-BO')
      : new Date().toLocaleString('es-BO');
    return (
      `🧾 RECIBO DE COMPRA\n` +
      `------------------------\n` +
      `📦 Producto: ${o.item_name || '—'} - ${o.game_name || '—'}\n` +
      `🆔 ID Jugador: ${o.player_id || '—'}\n` +
      `👤 Nick: ${o.player_name || '—'}\n` +
      (o.pay_method === 'dinocoin' && o.dc_cost
        ? `🪙 Pagado con: ${o.dc_cost} FireCoins\n`
        : `💰 Monto: ${o.local_currency || ''} ${o.local_amount || ''} · USD ${o.price_usd || ''}\n`) +
      `📅 Fecha: ${fecha}\n` +
      `✅ Estado: ¡Entregado con éxito!\n` +
      `🎮 Gracias por preferirnos.\n` +
      `Orden: ${o.id}`
    );
  }

  async function copyReceipt(o: HistOrder) {
    try {
      await navigator.clipboard.writeText(receiptText(o));
      setNotice('Recibo copiado');
    } catch {
      setError('No se pudo copiar');
    }
  }

  function paymentBlock(o: HistOrder) {
    if (o.status !== 'pending_payment') {
      if (o.status === 'awaiting_confirmation') {
        if (o.pay_method === 'dinocoin') {
          return <p className="muted">🪙 Pagado con FireCoins. El admin enviará tu recarga pronto.</p>;
        }
        return <p className="muted">Verificando pago… El admin confirmará pronto.</p>;
      }
      if (o.status === 'completed') {
        return (
          <button type="button" className="btn" style={{ marginTop: 6 }} onClick={() => setReceipt(o)}>
            Ver pedido
          </button>
        );
      }
      return null;
    }

    const qrBo = qrForOrder(o, 'BO');
    const qrBr = qrForOrder(o, 'BR');
    const activeQr = payTab === 'BO' ? qrBo : payTab === 'BR' ? qrBr : '';

    return (
      <div style={{ marginTop: 10 }}>
        <div className="market-row">
          <button
            type="button"
            className={`market-btn ${payTab === 'BO' ? 'active' : ''}`}
            onClick={() => setPayTab('BO')}
          >
            🇧🇴 QR Bolivia
          </button>
          <button
            type="button"
            className={`market-btn ${payTab === 'BR' ? 'active' : ''}`}
            onClick={() => setPayTab('BR')}
          >
            🇧🇷 Pix Brasil
          </button>
          <button
            type="button"
            className={`market-btn ${payTab === 'BINANCE' ? 'active' : ''}`}
            onClick={() => setPayTab('BINANCE')}
          >
            🟡 Binance Pay
          </button>
        </div>

        {payTab === 'BINANCE' ? (
          <div className="panel" style={{ marginTop: 8 }}>
            <p>
              Paga <strong>USD {o.price_usd}</strong> por Binance Pay
            </p>
            <p>
              UID: <strong>{BINANCE_UID}</strong>
            </p>
            <p>
              Nombre: <strong>{BINANCE_NAME}</strong>
            </p>
            <p className="muted">Envía el monto exacto y sube el comprobante.</p>
          </div>
        ) : payTab === 'BR' ? (
          <div style={{ marginTop: 8 }}>
            {qrBr && qrBr.startsWith('http') ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrBr}
                  alt="QR Pix Brasil"
                  style={{ maxWidth: 220, borderRadius: 12, background: '#fff', padding: 8 }}
                />
                <div style={{ marginTop: 8 }}>
                  <a className="btn" href={qrBr} download={`QR-BR-${o.id.slice(0, 8)}.png`} target="_blank" rel="noreferrer">
                    Descargar QR
                  </a>
                </div>
              </>
            ) : null}
            {(publicPix || qrBr) && (
              <p style={{ marginTop: 8 }}>
                Pix / llave:{' '}
                <strong
                  style={{ wordBreak: 'break-all' }}
                  onClick={() => navigator.clipboard?.writeText(publicPix || qrBr)}
                >
                  {publicPix || qrBr}
                </strong>
              </p>
            )}
            <p className="muted">
              Monto: <strong>
                {o.local_currency === 'BRL' ? 'R$' : o.local_currency} {o.local_amount}
              </strong>{' '}
              (USD {o.price_usd})
            </p>
            {!qrBr && !publicPix && (
              <p className="muted">Configura NEXT_PUBLIC_QR_URL_BR o NEXT_PUBLIC_PIX_KEY_BR en Vercel.</p>
            )}
          </div>
        ) : (
          <div style={{ marginTop: 8 }}>
            {qrBo ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrBo}
                  alt="QR Bolivia"
                  style={{ maxWidth: 220, borderRadius: 12, background: '#fff', padding: 8 }}
                />
                <div style={{ marginTop: 8 }}>
                  <a className="btn" href={qrBo} download={`QR-BO-${o.id.slice(0, 8)}.png`} target="_blank" rel="noreferrer">
                    Descargar QR
                  </a>
                </div>
                <p className="muted">
                  Monto: <strong>
                    {o.local_currency === 'BOB' ? 'Bs' : o.local_currency} {o.local_amount}
                  </strong>{' '}
                  (USD {o.price_usd}) · 1 hora
                </p>
              </>
            ) : (
              <p className="muted">Configura NEXT_PUBLIC_QR_URL_BO (o QR_URL_BO) en Vercel.</p>
            )}
          </div>
        )}

        <label style={{ marginTop: 10 }}>
          Comprobante (JPG/PNG) — obligatorio
          <input
            type="file"
            accept="image/jpeg,image/png,image/jpg,image/webp"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const data = await fileToDataUrl(f);
                setProofByOrder((m) => ({ ...m, [o.id]: data }));
                setNotice('Comprobante listo. Ahora puedes marcar Ya pagué.');
              } catch (err: any) {
                setError(err.message);
              }
            }}
          />
        </label>
        {proofByOrder[o.id] && <p className="muted">✓ Comprobante cargado</p>}

        <button
          type="button"
          className="btn primary"
          disabled={busy || !proofByOrder[o.id]}
          onClick={() => claimPaid(o.id)}
          style={{ marginTop: 8 }}
        >
          {busy && busyLabel.includes('comprobante') ? 'Enviando…' : 'Ya pagué'}
        </button>
      </div>
    );
  }

  return (
    <main className="wrap">
      <header className="topbar">
        <button type="button" className="menu-btn" onClick={() => setMenuOpen(true)}>
          ☰ Menú
        </button>
        <a className="brand" href="/">
          <img src="/firetop-logo.svg" alt="FireTop" />
          <span>
            Fire<span style={{ color: 'var(--accent)' }}>Top</span>
            <small>FREE FIRE DIAMONDS</small>
          </span>
        </a>
        <div className="top-links">
          {user ? (
            <>
              <a className="btn" href="/dinocoin" title="Mis FireCoins">
                🪙 {Number(user.dinocoin || 0).toLocaleString('es-BO')}
              </a>
              <a className="btn" href="/cuenta">
                {user.username}
              </a>
            </>
          ) : (
            <>
              <a className="btn" href="/login">
                Entrar
              </a>
              <a className="btn primary" href="/register">
                Registro
              </a>
            </>
          )}
        </div>
      </header>
      <div className="announcement"><span>🔥</span> Plataforma especializada en diamantes Free Fire <b>·</b> Bolivia 🇧🇴 y Brasil 🇧🇷</div>

      {!user && (
        <div className="alert ok" style={{ marginTop: 8, fontSize: '0.9rem' }}>
          🪙 Regístrate gratis y gana <strong>FireCoins</strong> en cada recarga para canjear por diamantes.{' '}
          <a href="/register">
            <strong>Crear cuenta</strong>
          </a>
        </div>
      )}
      <div className="install-bar">
        <InstallAppButton className="btn primary install-btn" />
      </div>


      {menuOpen && (
        <>
          <div className="drawer-backdrop" onClick={() => setMenuOpen(false)} />
          <aside className="drawer">
            <strong style={{ marginBottom: 8 }}>FireTop</strong>
            <a href="/" onClick={() => setMenuOpen(false)}>
              🏠 Inicio
            </a>
            <a href="#recargar" onClick={() => setMenuOpen(false)}>
              🎮 Catálogo
            </a>
            <a href="#historial" onClick={() => setMenuOpen(false)}>
              📋 Mis pedidos
            </a>
            <a href="#como" onClick={() => setMenuOpen(false)}>
              ❓ Cómo funciona
            </a>
            {user ? (
              <>
                <a href="/cuenta" onClick={() => setMenuOpen(false)}>
                  👤 Mi cuenta
                </a>
                <a href="/dinocoin" onClick={() => setMenuOpen(false)}>
                  🪙 Mis FireCoins
                </a>
                <a href="/billetera" onClick={() => setMenuOpen(false)}>
                  💳 Mi billetera
                </a>
                <button
                  type="button"
                  className="linkish"
                  onClick={async () => {
                    await fetch('/api/auth/logout', { method: 'POST' });
                    setUser(null);
                    setMenuOpen(false);
                  }}
                >
                  Cerrar sesión
                </button>
              </>
            ) : (
              <>
                <a href="/login" onClick={() => setMenuOpen(false)}>
                  Iniciar sesión
                </a>
                <a href="/register" onClick={() => setMenuOpen(false)}>
                  Crear cuenta
                </a>
              </>
            )}
          </aside>
        </>
      )}

      <section className="hero">
        <div className="hero-kicker"><span className="live-dot" /> RECARGAS FREE FIRE · BOLIVIA Y BRASIL</div>
        <img className="hero-logo" src="/firetop-logo.svg" alt="FireTop" />
        <h1>Domina la partida.<br /><span>Recarga tus diamantes.</span></h1>
        <p>Elige tu paquete, ingresa tu ID y recibe tus diamantes. Sin entregar tu contraseña.</p>
        <a className="btn primary hero-cta" href="#recargar">⚡ RECARGAR AHORA</a>
        <div className="hero-trust"><span>✓ Pago verificado</span><span>✓ Atención humana</span><span>✓ Historial de pedidos</span></div>
      </section>
      <section className="event-section" aria-label="Eventos y novedades">
        <div className="section-heading"><div><small>FIRETOP NEWS</small><h2>Eventos y novedades</h2></div><span className="event-count">{banners.length ? `01 / ${String(banners.length).padStart(2, '0')}` : '01 / 03'}</span></div>
        <div className="event-track">
          {banners.length ? banners.map((banner, index) => (
            <article className={`event-slide ${['event-one', 'event-two', 'event-three'][index % 3]}`} key={banner.id}>
              <img src={banner.image} alt={banner.title} />
              <div><span className="event-tag">EVENTO FREE FIRE</span><h3>{banner.title}</h3><p>{banner.description}</p><a href="#recargar">Ver paquetes <b>→</b></a></div>
            </article>
          )) : <>
            <article className="event-slide event-one"><img src="/free-fire.jpg" alt="Free Fire" /><div><span className="event-tag">DESTACADO</span><h3>¡Prepárate para la batalla!</h3><p>Recarga diamantes para tus próximas recompensas.</p><a href="#recargar">Ver paquetes <b>→</b></a></div></article>
            <article className="event-slide event-two"><div><span className="event-tag">NOVEDADES</span><h3>Tu próximo pase empieza aquí.</h3><p>Mantente atento a las promociones y eventos especiales.</p><a href="#recargar">Recargar ahora <b>→</b></a></div></article>
            <article className="event-slide event-three"><div><span className="event-tag">FIRETOP</span><h3>Más diamantes. Más posibilidades.</h3><p>Compra fácil desde Bolivia o Brasil.</p><a href="#recargar">Elegir paquete <b>→</b></a></div></article>
          </>}
        </div>
      </section>

      <section id="recargar">
        <div className="market-row">
          <button
            type="button"
            className={`market-btn ${market === 'BO' ? 'active' : ''}`}
            onClick={() => setMarket('BO')}
          >
            🇧🇴 Bolivia · Bs
          </button>
          <button
            type="button"
            className={`market-btn ${market === 'BR' ? 'active' : ''}`}
            onClick={() => setMarket('BR')}
          >
            🇧🇷 Brasil · R$
          </button>
        </div>

        <div className="game-tabs">
          {games.map((g) => (
            <button
              key={g.bigCategoryId}
              type="button"
              className={`game-tab ${game?.bigCategoryId === g.bigCategoryId ? 'active' : ''}`}
              onClick={() => setGame(g)}
            >
              <span className="game-cover">
                <img
                  src={`/${g.slug}.jpg`}
                  alt={g.name}
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.dataset.fb) {
                      img.dataset.fb = '1';
                      img.src =
                        'data:image/svg+xml,' +
                        encodeURIComponent(
                          `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect fill="#0f241c" width="80" height="80" rx="12"/><text x="40" y="48" text-anchor="middle" fill="#3dff9a" font-size="16">${(g.short || '?').slice(0, 4)}</text></svg>`
                        );
                    }
                  }}
                />
              </span>
              <strong>{g.short}</strong>
              <span style={{ fontSize: 11 }}>{g.name}</span>
            </button>
          ))}
        </div>

        {regions.length > 0 && (
          <div className="region-chips">
            {regions.map((r) => (
              <button
                key={r.id}
                type="button"
                className={`region-chip ${regionId === r.id ? 'active' : ''}`}
                onClick={() => {
                  setRegionId(r.id);
                  if (game) loadProducts(game, apiMarket, r.id);
                }}
              >
                <b>{r.region}</b> <small>{r.name}</small>
              </button>
            ))}
          </div>
        )}

        {error && <div className="alert error">{error}</div>}
        {notice && <div className="alert ok">{notice}</div>}
        {busy && (
          <div className="alert ok" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="spinner" />
            {busyLabel || 'Procesando…'}
          </div>
        )}

        {loading ? (
          <p className="muted" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="spinner" /> Cargando paquetes…
          </p>
        ) : (
          <div className="products">
            {products.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`product ${selected === p.id ? 'selected' : ''}`}
                onClick={() => {
                  setSelected(p.id);
                  setPlayer(null);
                }}
              >
                <div>{p.name}</div>
                <div className="price-usd">USD {Number(p.priceUsd).toFixed(2)}</div>
                <div className="price-local">
                  {p.symbolLocal} {Number(p.priceLocal).toFixed(2)}
                </div>
                {!!p.dcEarn && p.dcEarn > 0 && (
                  <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                    +{p.dcEarn} 🪙
                  </div>
                )}
              </button>
            ))}
            {!products.length && <p className="muted">Sin paquetes. Prueba otra región.</p>}
          </div>
        )}

        {product && (
          <section className="panel">
            <h2>{isGiftLike ? 'Datos de la compra' : 'Datos de la cuenta'}</h2>
            <p className="muted">
              {isGiftLike
                ? 'Gift card: puede pedir usuario/email o nada.'
                : 'Ingresa el ID o datos del juego. No pedimos contraseña.'}
            </p>

            {requirements.length > 0 ? (
              requirements.map((req) => (
                <label key={req.field_name}>
                  {req.label || req.field_name}
                  {req.select_options?.length ? (
                    <select
                      value={fields[req.field_name] || ''}
                      onChange={(e) => setFields((f) => ({ ...f, [req.field_name]: e.target.value }))}
                    >
                      <option value="">Elegir…</option>
                      {req.select_options.map((opt: any, i: number) => (
                        <option key={i} value={String(opt.value ?? opt.id ?? opt)}>
                          {String(opt.label ?? opt.name ?? opt.value ?? opt)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      inputMode="text"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={fields[req.field_name] || ''}
                      onChange={(e) => setFields((f) => ({ ...f, [req.field_name]: e.target.value }))}
                      placeholder={req.label || req.field_name}
                    />
                  )}
                </label>
              ))
            ) : (
              <p className="muted">Este producto no pide ID. Puedes continuar.</p>
            )}

            <button type="button" className="btn" disabled={busy} onClick={validate}>
              {needsPlayerFields || !isGiftLike ? 'Verificar cuenta' : 'Continuar'}
            </button>

            {player && product && (
              <div style={{ marginTop: 12 }}>
                <p className="muted">✓ {player.player_name}</p>
                <p>
                  <strong>USD {Number(product.priceUsd).toFixed(2)}</strong> · {product.symbolLocal}{' '}
                  {Number(product.priceLocal).toFixed(2)}
                </p>

                <h3 style={{ margin: '14px 0 8px', fontSize: '1rem' }}>¿Cómo quieres pagar?</h3>
                <div style={{ display: 'grid', gap: 8 }}>
                  <button
                    type="button"
                    className={`market-btn ${payOption === 'qr' ? 'active' : ''}`}
                    onClick={() => setPayOption('qr')}
                    style={{ textAlign: 'left' }}
                  >
                    📲 QR / Pix · {product.symbolLocal} {Number(product.priceLocal).toFixed(2)}
                  </button>

                  {user ? (
                    (() => {
                      const need = Number(product.dcCost || 0);
                      const have = Number(user.dinocoin || 0);
                      const enough = need > 0 && have >= need;
                      return (
                        <button
                          type="button"
                          className={`market-btn ${payOption === 'dinocoin' ? 'active' : ''}`}
                          onClick={() => setPayOption('dinocoin')}
                          disabled={!need}
                          style={{ textAlign: 'left', opacity: need ? 1 : 0.5 }}
                        >
                          🪙 FireCoins · {need ? `${need.toLocaleString('es-BO')} DC` : 'no disponible'}
                          <small style={{ display: 'block', opacity: 0.8 }}>
                            Tienes {have.toLocaleString('es-BO')} DC
                            {need > 0 && !enough ? ` · te faltan ${(need - have).toLocaleString('es-BO')}` : ''}
                          </small>
                        </button>
                      );
                    })()
                  ) : (
                    <a
                      className="market-btn"
                      href="/login"
                      style={{ textAlign: 'left', textDecoration: 'none', opacity: 0.9 }}
                    >
                      🪙 FireCoins · inicia sesión para usar tus puntos
                    </a>
                  )}

                  {user && Number(user.balance_usd) > 0 && (
                    <button
                      type="button"
                      className={`market-btn ${payOption === 'wallet' ? 'active' : ''}`}
                      onClick={() => setPayOption('wallet')}
                      style={{ textAlign: 'left' }}
                    >
                      💳 Billetera · {Number(user.balance_usd).toFixed(2)} USD disponibles
                    </button>
                  )}
                </div>

                {payOption !== 'dinocoin' && !!product.dcEarn && product.dcEarn > 0 && (
                  <p className="muted" style={{ marginTop: 8 }}>
                    {user
                      ? `Ganarás +${product.dcEarn} FireCoins cuando se complete la recarga.`
                      : `Con cuenta ganarías +${product.dcEarn} FireCoins en esta recarga.`}
                  </p>
                )}
                {payOption === 'dinocoin' && (
                  <p className="muted" style={{ marginTop: 8 }}>
                    Los pedidos pagados con FireCoins no suman FireCoins nuevos.
                  </p>
                )}

                <button
                  type="button"
                  className="btn primary"
                  disabled={
                    busy ||
                    (payOption === 'dinocoin' &&
                      (!user ||
                        !product.dcCost ||
                        Number(user.dinocoin || 0) < Number(product.dcCost || 0)))
                  }
                  onClick={() => {
                    if (payOption === 'dinocoin') {
                      const ok = window.confirm(
                        `¿Canjear ${Number(product.dcCost).toLocaleString('es-BO')} FireCoins por ${product.name}?`
                      );
                      if (!ok) return;
                    }
                    buy(payOption);
                  }}
                  style={{ marginTop: 12, width: '100%' }}
                >
                  {busy && busyLabel.includes('orden')
                    ? 'Creando…'
                    : payOption === 'dinocoin'
                      ? 'Canjear con FireCoins'
                      : payOption === 'wallet'
                        ? 'Pagar con billetera'
                        : 'Continuar con QR'}
                </button>
              </div>
            )}
          </section>
        )}
      </section>

      <section className="panel" id="historial">
        <h2>Mis pedidos</h2>
        <p className="muted">Se guardan en este dispositivo aunque actualices la página.</p>
        <button type="button" className="btn" onClick={loadHistory} disabled={busy}>
          Actualizar historial
        </button>
        {hist.map((o) => (
          <div key={o.id} className="hist-item">
            <span className="st">{STATUS[o.status] || o.status}</span>
            <strong>
              {o.game_name} · {o.item_name}
            </strong>
            <div className="muted">
              {o.player_name || o.player_id} ·{' '}
              {o.pay_method === 'dinocoin' && o.dc_cost
                ? `🪙 ${o.dc_cost} DC`
                : `${o.local_currency} ${o.local_amount} · USD ${o.price_usd}`}
              {o.status === 'completed' && Number(o.dc_earned) > 0 && (
                <span style={{ color: 'var(--accent)' }}> · +{o.dc_earned} 🪙</span>
              )}
            </div>
            <small className="muted">{o.id}</small>
            {paymentBlock(o)}
          </div>
        ))}
        {!hist.length && <p className="muted">Sin pedidos aún.</p>}
      </section>

      <section className="panel how-panel" id="como"><h2>¿Cómo funciona FireTop?</h2><div className="how-grid"><div><b>01</b><strong>Elige tu paquete</strong><p>Selecciona la cantidad de diamantes y tu país.</p></div><div><b>02</b><strong>Ingresa tu ID</strong><p>Escribe tu ID de jugador y verifica los datos.</p></div><div><b>03</b><strong>Realiza el pago</strong><p>Paga con QR Bolivia o Pix Brasil y envía el comprobante.</p></div><div><b>04</b><strong>Recibe tus diamantes</strong><p>Verificamos el pago y procesamos tu recarga.</p></div></div></section>
      <section className="panel faq-panel" id="faq"><h2>Preguntas frecuentes</h2><details><summary>¿Qué necesito para recargar?</summary><p>Solo necesitas tu ID de jugador de Free Fire y seleccionar el paquete. Nunca te pediremos tu contraseña.</p></details><details><summary>¿Cuánto tarda en llegar mi recarga?</summary><p>El tiempo depende de la verificación del pago y del proveedor. Puedes consultar el estado desde Historial de transacciones.</p></details><details><summary>¿Qué métodos de pago aceptan?</summary><p>QR para Bolivia y Pix para Brasil. Las opciones disponibles aparecen al crear tu pedido.</p></details><details><summary>¿Cómo consulto mi pedido?</summary><p>Entra en Historial de transacciones o inicia sesión para revisar tus compras.</p></details><details><summary>¿Qué hago si mis diamantes no llegan?</summary><p>Contacta al soporte por WhatsApp e indica el número de tu pedido.</p></details><details><summary>¿Debo compartir mi contraseña?</summary><p>No. FireTop solo necesita los datos solicitados por el proveedor, nunca tu contraseña.</p></details></section>

      <nav className="bottom-nav" aria-label="Navegación principal"><a className="active" href="/">⌂<small>Inicio</small></a><a href="#recargar">💎<small>Recargar</small></a><a href="#historial">▤<small>Historial</small></a><a href={user ? "/cuenta" : "/login"}>♙<small>Mi cuenta</small></a><a href="#faq">ⓘ<small>Ayuda</small></a></nav>
      <footer className="footer">
        <img src="/firetop-logo.svg" alt="" width={40} height={40} style={{ borderRadius: '50%', marginBottom: 8 }} />
        <div>
          <strong>FireTop</strong>
        </div>
        <div>Recargas · Bolivia · Brasil</div>
        <div style={{ marginTop: 8 }}>
          <a href={`https://wa.me/${WA}`} target="_blank" rel="noreferrer">
            WhatsApp soporte
          </a>
        </div>
        <div style={{ marginTop: 8 }}>© {new Date().getFullYear()} FireTop</div>
        <div style={{ marginTop: 12 }}>
          Desarrollado por:{' '}
          <a
            className="btn"
            style={{ display: 'inline-block', marginLeft: 6, padding: '0.35rem 0.75rem' }}
            href={`https://wa.me/${JACK_WA}?text=${encodeURIComponent(JACK_MSG)}`}
            target="_blank"
            rel="noreferrer"
          >
            Jack Dainor
          </a>
        </div>
      </footer>

      <a
        className="wa-float"
        href={`https://wa.me/${WA}?text=${encodeURIComponent('Hola FireTop, necesito ayuda')}`}
        target="_blank"
        rel="noreferrer"
        aria-label="WhatsApp"
      >
        <span className="float-copy">{floatMessages[floatMessageIndex]}</span>
        <svg width="28" height="28" viewBox="0 0 32 32" fill="currentColor" aria-hidden>
          <path d="M16.01 3C9.39 3 4 8.39 4 15c0 2.11.55 4.09 1.51 5.82L4 29l8.36-1.46A11.9 11.9 0 0 0 16 27c6.63 0 12-5.37 12-12S22.63 3 16.01 3zm0 2c5.51 0 10 4.49 10 10s-4.49 10-10 10c-1.73 0-3.36-.44-4.78-1.22l-.34-.19-4.96.87.9-4.83-.22-.36A9.93 9.93 0 0 1 6 15c0-5.51 4.49-10 10.01-10zm5.56 14.42c-.24-.12-1.43-.7-1.65-.78-.22-.08-.38-.12-.54.12-.16.24-.62.78-.76.94-.14.16-.28.18-.52.06-.24-.12-1.01-.37-1.93-1.19-.71-.63-1.19-1.42-1.33-1.66-.14-.24-.01-.37.11-.49.11-.11.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.54-1.3-.74-1.78-.2-.48-.4-.41-.54-.42h-.46c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2s.86 2.32.98 2.48c.12.16 1.69 2.58 4.1 3.62 2.41 1.04 2.41.69 2.84.66.43-.04 1.43-.58 1.63-1.14.2-.56.2-1.04.14-1.14-.06-.1-.22-.16-.46-.28z" />
        </svg>
      </a>

      {receipt && (
        <div className="drawer-backdrop" style={{ display: 'grid', placeItems: 'center', padding: 16 }} onClick={() => setReceipt(null)}>
          <div className="panel" style={{ maxWidth: 420, width: '100%' }} onClick={(e) => e.stopPropagation()}>
            <h2>Recibo</h2>
            <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 14, margin: 0 }}>
              {receiptText(receipt)}
            </pre>
            <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              <button type="button" className="btn primary" onClick={() => copyReceipt(receipt)}>
                Copiar recibo
              </button>
              <button type="button" className="btn" onClick={() => setReceipt(null)}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
