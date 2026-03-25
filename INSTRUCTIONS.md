# JVera Wallet: Guía Rápida

## Requisitos

- Node.js 20+
- Chrome o Edge
- Un nodo JSON-RPC de Ethereum local o remoto
- Recomendado para desarrollo: Hardhat en `http://localhost:8545`

## Instalación

```bash
npm install
npm run build
```

## Cargar la extensión

1. Abre `chrome://extensions/`
2. Activa `Developer mode`
3. Haz clic en `Load unpacked`
4. Selecciona la carpeta `dist/`

## Configurar la wallet

1. Abre el popup de la extensión
2. Usa `Usar mnemonic de Hardhat` o pega una frase BIP-39 válida
3. Haz clic en `Cargar wallet`
4. Verifica que aparezcan 5 cuentas derivadas

## Probar con una dApp

1. Abre `test.html` en el navegador
2. Haz clic en `Detect Provider`
3. Haz clic en `Connect Wallet`
4. Selecciona una cuenta en la ventana de conexión
5. Prueba:
   - `Get Balance`
   - `Send Transaction`
   - `Sign Typed Data`
   - `Switch Chain`

## Flujo esperado

- `eth_requestAccounts` abre `connect.html`
- `eth_sendTransaction` abre `notification.html`
- `eth_signTypedData_v4` abre `notification.html`
- La firma real ocurre en `background.ts`
- Los cambios de cuenta y red se propagan a las pestañas abiertas

## Debugging útil

- Popup: clic derecho en la extensión -> `Inspect`
- Service worker: `chrome://extensions/` -> `service worker` -> `Inspect`
- Storage:

```js
chrome.storage.local.get(null, console.log)
```

## Nota

Este proyecto está diseñado para desarrollo y aprendizaje. No cifra el mnemonic y no debe usarse con fondos reales.
