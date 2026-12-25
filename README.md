# FireTop

Plataforma especializada exclusivamente en recargas directas de diamantes de Free Fire para Bolivia y Brasil.

## Marca y eventos
- Identidad visual: FireTop (negro grafito, naranja fuego y dorado).
- Logo: `public/firetop-logo.svg`; favicon: `app/icon.svg`.
- Banner y carrusel de eventos: se muestran en `app/page.tsx`. Para cambiar el arte principal, reemplaza `public/free-fire.jpg`; para agregar promociones, agrega nuevas imágenes a `public/` y actualiza las tarjetas de la sección `event-section` en `app/page.tsx`.
- La navegación inferior contiene Inicio, Recargar, Historial, Mi cuenta y Ayuda.

## Funciones conservadas
- Catálogo y validación de cuenta mediante Shop2TopUp.
- Pedidos, carga de comprobantes y confirmación manual/automática del administrador.
- QR Bolivia, Pix Brasil y Binance Pay según configuración.
- Registro, inicio de sesión, billetera, historial y puntos FireCoins (internamente conserva las tablas existentes).
- Panel de administración con pedidos, catálogo Free Fire, precios, usuarios y depósitos.

## Variables de entorno
DATABASE_URL, SHOP2TOPUP_API_KEY, OPERATOR_SECRET, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID,
ADMIN_WHATSAPP, QR_URL_BO, QR_URL_BR (o PIX_KEY_BR), NEXT_PUBLIC_QR_URL_BO,
NEXT_PUBLIC_QR_URL_BR, NEXT_PUBLIC_BINANCE_PAY_ID.
