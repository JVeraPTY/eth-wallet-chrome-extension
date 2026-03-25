# JVera Wallet

Extensión Chrome/Edge Manifest V3 para Ethereum construida con React, TypeScript y `ethers` v6. El proyecto implementa un provider EIP-1193 inyectado en páginas web, selección de cuenta por dApp, confirmación separada de solicitudes y firma en `background`.

## Estado del proyecto

El proyecto es funcional para desarrollo local:

- carga e importa mnemonic BIP-39,
- deriva cuentas HD tipo Ethereum,
- expone `window.codecrypto`,
- conecta dApps vía `eth_requestAccounts`,
- consulta balances vía RPC,
- envía transacciones con aprobación previa,
- firma `eth_signTypedData_v4`,
- emite `accountsChanged` y `chainChanged`,
- soporta múltiples redes configuradas en storage.

No está endurecido para producción real con fondos:

- el mnemonic no está cifrado,
- no hay contraseña ni auto-lock,
- no hay protección anti-phishing,
- no hay auditoría de seguridad.

## Stack

- React 19
- TypeScript 5
- Vite 7
- ethers 6
- Chrome Extension APIs
- Hardhat 3 para el nodo local de desarrollo

## Arquitectura

### Componentes principales

- [src/App.tsx](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/App.tsx)
  Popup principal. Gestiona UI, cuenta activa, red, transferencia interna, feedback y visualización de logs.

- [src/background.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/background.ts)
  Service worker de Manifest V3. Es el núcleo de negocio: deriva cuentas, maneja storage, resuelve RPC, firma transacciones y firmas tipadas, abre ventanas de aprobación y sincroniza eventos entre tabs.

- [src/content-script.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/content-script.ts)
  Relay entre la página web y la extensión. Reenvía requests al background y reinyecta eventos hacia la página.

- [src/inject.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/inject.ts)
  Script que corre en contexto de página y define `window.codecrypto` con interfaz compatible con EIP-1193. También anuncia el provider vía EIP-6963.

- [src/Connect.tsx](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/Connect.tsx)
  Ventana de conexión. Permite elegir qué cuenta compartir con una dApp.

- [src/Notification.tsx](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/Notification.tsx)
  Ventana de aprobación. Muestra los detalles de una transacción o firma y solo aprueba/rechaza. La firma real ocurre en el background.

- [test.html](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/test.html)
  dApp de prueba para validar provider, conexión, balance, cambio de red, envío de transacción y firma EIP-712.

### Principio clave

La UI no firma. Toda operación sensible vive en el background:

1. la dApp llama `window.codecrypto.request(...)`,
2. `inject.ts` envía el mensaje al `content-script`,
3. `content-script.ts` reenvía al `background`,
4. `background.ts` valida, persiste y, si aplica, abre `connect.html` o `notification.html`,
5. el usuario aprueba o rechaza,
6. el background firma y devuelve el resultado.

### Provider público

El nombre visible del producto es `JVera Wallet`, pero la API pública actual sigue siendo:

```js
window.codecrypto
```

Y las claves internas de `chrome.storage.local` mantienen el prefijo `codecrypto_*` para no romper compatibilidad con la implementación ya probada.

## Estructura del repositorio

```text
.
├── src/
│   ├── App.tsx
│   ├── App.css
│   ├── Connect.tsx
│   ├── Notification.tsx
│   ├── background.ts
│   ├── content-script.ts
│   ├── inject.ts
│   ├── manifest.ts
│   ├── main.tsx
│   ├── connect-main.tsx
│   ├── notification-main.tsx
│   └── lib/
│       ├── chrome.ts
│       ├── constants.ts
│       ├── format.ts
│       ├── networks.ts
│       ├── provider.ts
│       └── types.ts
├── public/
│   └── icon.svg
├── index.html
├── connect.html
├── notification.html
├── test.html
├── hardhat.config.ts
├── vite.config.ts
├── package.json
└── INSTRUCTIONS.md
```

## Build system

El proyecto usa Vite para las vistas HTML/React y `esbuild` para los scripts de extensión que deben salir como archivos directos en `dist/`.

[vite.config.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/vite.config.ts) hace dos cosas:

- compila `index.html`, `connect.html`, `notification.html` y `test.html`,
- bundlea `src/background.ts`, `src/content-script.ts` y `src/inject.ts` como:
  - `dist/background.js`
  - `dist/content-script.js`
  - `dist/inject.js`

Además genera `dist/manifest.json` a partir de [src/manifest.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/manifest.ts).

## Requisitos

- Node.js 22.10+ LTS recomendado
- npm 10+
- Chrome o Edge con modo desarrollador

Notas del entorno actual:

- Hardhat 3 muestra advertencia con Node 25.
- El proyecto puede compilar con Node 25, pero para levantar el nodo local la recomendación estable sigue siendo Node LTS.

## Instalación

```bash
npm install
```

## Scripts

```bash
npm run build
npm run dev
npm run preview
npm run node:hardhat
```

### Qué hace cada script

- `npm run build`
  Compila TypeScript y genera `dist/` listo para cargar como extensión.

- `npm run dev`
  Arranca Vite para desarrollo de vistas. No sustituye el flujo de recarga manual de extensión.

- `npm run preview`
  Sirve la salida de Vite localmente.

- `npm run node:hardhat`
  Levanta un nodo JSON-RPC local en `http://127.0.0.1:8545`.

## Ejecución local

### 1. Instalar dependencias

```bash
npm install
```

### 2. Compilar la extensión

```bash
npm run build
```

### 3. Cargar la extensión en Chrome

1. Abre `chrome://extensions`
2. Activa `Developer mode`
3. Haz clic en `Load unpacked`
4. Selecciona la carpeta `dist/`

### 4. Permitir `file://`

Si vas a abrir [test.html](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/test.html) como archivo local:

1. En `chrome://extensions`, entra a `JVera Wallet`
2. Abre `Detalles`
3. Activa `Permitir acceso a URL de archivos`

### 5. Levantar Hardhat

```bash
npm run node:hardhat
```

### 6. Configurar la wallet

Abre el popup y usa una frase válida, o para desarrollo:

```text
test test test test test test test test test test test junk
```

Esa frase coincide con las cuentas prefundadas de Hardhat.

### 7. Abrir la dApp de prueba

Puedes abrir [test.html](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/test.html) directamente, o con:

```text
file:///Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/test.html
```

## Flujos principales

### Carga de wallet

1. El usuario ingresa un mnemonic o usa el de Hardhat
2. El popup envía `wallet_load` al background
3. El background valida el mnemonic
4. Deriva cuentas `m/44'/60'/0'/0/index`
5. Guarda mnemonic, cuentas, cuenta actual y red en `chrome.storage.local`

### Conexión de una dApp

1. La dApp llama `eth_requestAccounts`
2. El background crea una solicitud pendiente
3. Abre `connect.html`
4. El usuario elige cuenta
5. El background persiste esa conexión por origen
6. Devuelve la cuenta seleccionada

### Envío de transacción

1. La dApp llama `eth_sendTransaction`
2. El background persiste una aprobación pendiente
3. Abre `notification.html`
4. El usuario aprueba
5. El background deriva la wallet correspondiente
6. Obtiene `feeData`
7. Firma y envía la transacción por RPC
8. Devuelve `txHash`

### Firma EIP-712

1. La dApp llama `eth_signTypedData_v4`
2. El background abre `notification.html`
3. El usuario aprueba
4. El background parsea el payload tipado
5. Elimina `EIP712Domain` de `types`
6. Ejecuta `wallet.signTypedData(...)`
7. Devuelve la firma

## Métodos soportados

Actualmente el background resuelve estos métodos:

- `wallet_generateMnemonic`
- `wallet_load`
- `wallet_getState`
- `wallet_deriveAccounts`
- `wallet_selectAccount`
- `wallet_reset`
- `eth_requestAccounts`
- `eth_accounts`
- `eth_chainId`
- `eth_getBalance`
- `eth_sendTransaction`
- `eth_signTypedData_v4`
- `wallet_switchEthereumChain`
- `wallet_addEthereumChain`

## Persistencia

Se usa `chrome.storage.local`.

Claves relevantes:

- `codecrypto_mnemonic`
- `codecrypto_accounts`
- `codecrypto_current_account`
- `codecrypto_chain_id`
- `codecrypto_logs`
- `codecrypto_pending_request`
- `codecrypto_connect_request`
- `codecrypto_connections`
- `codecrypto_networks`

## Redes

Redes iniciales definidas en [src/lib/constants.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/lib/constants.ts):

- Hardhat Local
  - `chainId`: `0x7a69`
  - `rpcUrl`: `http://localhost:8545`

- Sepolia
  - `chainId`: `0xaa36a7`
  - `rpcUrl`: `https://ethereum-sepolia-rpc.publicnode.com`

## Testing recomendado

### Smoke test

1. `npm install`
2. `npm run build`
3. `npm run node:hardhat`
4. Cargar `dist/` en Chrome
5. Configurar la wallet con el mnemonic de Hardhat
6. Abrir `test.html`
7. Ejecutar:
   - `Detect Provider`
   - `Connect Wallet`
   - `Get Balance`
   - `Send Transaction`
   - `Sign Typed Data`
   - `Switch Chain`

### Resultado esperado

- `window.codecrypto` detectable en la página
- conexión exitosa con una cuenta seleccionada
- lectura de balance sin errores
- apertura de `notification.html` para una TX
- apertura de `notification.html` para firma EIP-712
- eventos `accountsChanged` y `chainChanged` visibles en la dApp

## Debugging

### Service worker

1. Abre `chrome://extensions`
2. Ubica `JVera Wallet`
3. Haz clic en `service worker`
4. Inspecciona la consola

### Popup

1. Abre el popup
2. Click derecho
3. `Inspect`

### Storage

En la consola del service worker:

```js
chrome.storage.local.get(null, console.log)
```

### Hardhat

Confirma que el nodo siga vivo:

```bash
npm run node:hardhat
```

Si `eth_getBalance` falla con `Failed to fetch`, casi siempre significa que el nodo local no está corriendo o la red activa apunta a un RPC no disponible.

## Limitaciones actuales

- no hay cifrado del mnemonic,
- no hay sesión bloqueada por contraseña,
- no hay soporte ERC-20,
- no hay historial on-chain persistente,
- no hay `personal_sign`,
- no hay manejo avanzado de múltiples wallets,
- no hay suite automatizada de tests todavía.

## Próximos pasos recomendados

- cifrar mnemonic con contraseña,
- añadir lock/unlock,
- implementar `personal_sign`,
- añadir tests de integración con Playwright,
- separar capa de dominio del background en módulos más pequeños,
- añadir soporte ERC-20 y activity feed,
- endurecer validaciones de entrada y manejo de errores de RPC.

## Deploy checklist

Antes de distribuir una build manualmente o preparar una release interna:

### Build y consistencia

- ejecutar `npm install` con lockfile limpio,
- ejecutar `npm run build`,
- confirmar que `dist/manifest.json` refleja el nombre y permisos esperados,
- revisar que `dist/background.js`, `dist/content-script.js` y `dist/inject.js` existan,
- validar que no haya referencias rotas a assets o iconos.

### Verificación funcional mínima

- cargar `dist/` en Chrome desde cero,
- configurar la wallet con el mnemonic de desarrollo,
- comprobar que el popup carga cuentas y balance,
- abrir `test.html` y verificar `window.codecrypto`,
- probar `eth_requestAccounts`,
- probar `eth_getBalance`,
- probar `eth_sendTransaction`,
- probar `eth_signTypedData_v4`,
- probar `wallet_switchEthereumChain`,
- confirmar recepción de `accountsChanged` y `chainChanged`.

### Verificación de entorno

- confirmar que el RPC configurado para la red por defecto está disponible,
- verificar que `file://` está habilitado si se usa `test.html` local,
- comprobar que el nodo Hardhat o el RPC remoto responde antes de la demo,
- validar que la versión de Node usada en CI/local sea LTS si se usa Hardhat 3.

### Revisión de permisos y superficie

- revisar `permissions` y `host_permissions` en [src/manifest.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/manifest.ts),
- confirmar que `<all_urls>` es realmente necesario para el entorno de destino,
- revisar que `web_accessible_resources` solo exponga lo indispensable,
- verificar que no haya secretos, mnemonics reales o endpoints privados en el repo.

### Release hygiene

- limpiar `dist/` anterior antes de la release final si el pipeline no lo hace,
- documentar versión y cambios visibles,
- etiquetar commit o release branch,
- probar una instalación limpia en un perfil nuevo del navegador,
- verificar que la extensión se puede eliminar y reinstalar sin residuos inesperados.

## Security roadmap

### Prioridad alta

- cifrar `codecrypto_mnemonic` antes de persistirlo,
- añadir contraseña de desbloqueo,
- implementar auto-lock por inactividad,
- evitar exponer en UI datos sensibles más allá de lo necesario,
- endurecer validación de payloads entrantes para firma y transacciones,
- validar mejor `from`, `to`, `value`, `chainId` y origen de la solicitud,
- registrar rechazos, expiraciones y errores críticos con trazabilidad útil.

### Prioridad media

- separar secretos y lógica de firma en módulos auditables,
- introducir timeouts y cancelación más finos por solicitud,
- incorporar allowlist o reglas por origen para conexiones persistentes,
- mejorar la UX de confirmación con más contexto del sitio solicitante,
- añadir tests automatizados para flujos de aprobación, cambio de cuenta y cambio de red,
- verificar compatibilidad más estricta con EIP-1193 y errores tipados.

### Prioridad baja

- soporte de múltiples wallets por perfil,
- historial on-chain local,
- export/import seguro,
- soporte ERC-20 y ENS,
- internacionalización,
- empaquetado y pipeline de release reproducible.

## Endurecimiento recomendado para producción real

Si el objetivo deja de ser académico y pasa a ser una wallet real, el mínimo razonable sería:

1. cifrado del mnemonic con una clave derivada desde contraseña,
2. sesión bloqueada por defecto al cerrar popup o tras inactividad,
3. confirmaciones más ricas con dominio, método, simulación y red,
4. separación fuerte entre estado UI y secretos,
5. pruebas automatizadas de regresión sobre approvals y signing,
6. revisión de seguridad manual,
7. auditoría externa antes de manejar fondos reales.

## Archivos clave para mantenimiento

- Manifest y permisos:
  [src/manifest.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/manifest.ts)

- Lógica principal:
  [src/background.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/background.ts)

- Popup:
  [src/App.tsx](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/App.tsx)

- Provider inyectado:
  [src/inject.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/inject.ts)

- Bridge de mensajes:
  [src/content-script.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/content-script.ts)

- Demo dApp:
  [test.html](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/test.html)
