# JVera Wallet: Quick Start

## Requirements

- Node.js 20+
- Chrome or Edge
- A local or remote Ethereum JSON-RPC node
- Recommended for development: Hardhat at `http://localhost:8545`

## Installation

```bash
npm install
npm run build
```

## Load the extension

1. Open `chrome://extensions/`
2. Enable `Developer mode`
3. Click `Load unpacked`
4. Select the `dist/` folder

## Configure the wallet

1. Open the extension popup
2. Use `Use Hardhat mnemonic` or paste a valid BIP-39 phrase
3. Click `Load wallet`
4. Verify that 5 derived accounts appear

## Test with a dApp

1. Open `test.html` in the browser
2. Click `Detect Provider`
3. Click `Connect Wallet`
4. Select an account in the connection window
5. Test:
   - `Get Balance`
   - `Send Transaction`
   - `Sign Typed Data`
   - `Switch Chain`

## Expected flow

- `eth_requestAccounts` opens `connect.html`
- `eth_sendTransaction` opens `notification.html`
- `eth_signTypedData_v4` opens `notification.html`
- The actual signing happens in `background.ts`
- Account and network changes propagate to open tabs

## Useful debugging

- Popup: right-click the extension -> `Inspect`
- Service worker: `chrome://extensions/` -> `service worker` -> `Inspect`
- Storage:

```js
chrome.storage.local.get(null, console.log)
```

## Note

This project is intended for development and learning. The mnemonic is not encrypted and it must not be used with real funds.
