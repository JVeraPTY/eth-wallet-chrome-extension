# JVera Wallet

A Chrome/Edge Manifest V3 Ethereum extension built with React, TypeScript, and `ethers` v6. The project implements an injected EIP-1193 provider, per-dApp account selection, separate approval windows, and signing logic inside the extension `background`.

## Project status

The project is functional for local development:

- loads and imports a BIP-39 mnemonic,
- derives Ethereum HD accounts,
- exposes `window.codecrypto`,
- connects dApps through `eth_requestAccounts`,
- fetches balances through RPC,
- sends transactions after explicit approval,
- signs `eth_signTypedData_v4`,
- emits `accountsChanged` and `chainChanged`,
- supports multiple networks stored in extension storage.

It is not hardened for real production funds:

- the mnemonic is not encrypted,
- there is no password or auto-lock,
- there is no anti-phishing protection,
- there has been no security audit.

## Stack

- React 19
- TypeScript 5
- Vite 7
- ethers 6
- Chrome Extension APIs
- Hardhat 3 for local JSON-RPC development

## Architecture

### Main components

- [src/App.tsx](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/App.tsx)
  Main popup UI. Handles account selection, network switching, internal transfers, feedback, and log rendering.

- [src/background.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/background.ts)
  Manifest V3 service worker. This is the business core: derives accounts, manages storage, resolves RPC methods, signs transactions and typed data, opens approval windows, and syncs events across tabs.

- [src/content-script.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/content-script.ts)
  Relay between the page and the extension. Forwards requests to the background and reinjects wallet events back into the page.

- [src/inject.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/inject.ts)
  Script that runs in page context and defines `window.codecrypto` with an EIP-1193-style interface. It also announces the provider using EIP-6963.

- [src/Connect.tsx](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/Connect.tsx)
  Connection window. Lets the user choose which account to share with a dApp.

- [src/Notification.tsx](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/Notification.tsx)
  Approval window. Displays transaction or signing details and only approves or rejects. The actual signing happens in the background.

- [test.html](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/test.html)
  Test dApp used to validate provider injection, connection, balances, network changes, transaction sending, and EIP-712 signing.

### Key principle

The UI does not sign. All sensitive operations live in the background:

1. the dApp calls `window.codecrypto.request(...)`,
2. `inject.ts` sends the message to the `content-script`,
3. `content-script.ts` forwards it to the `background`,
4. `background.ts` validates, persists, and, when required, opens `connect.html` or `notification.html`,
5. the user approves or rejects,
6. the background signs and returns the result.

### Public provider

The visible product name is `JVera Wallet`, but the current public API remains:

```js
window.codecrypto
```

Internal `chrome.storage.local` keys also keep the `codecrypto_*` prefix to preserve compatibility with the tested implementation.

## Repository structure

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

The project uses Vite for HTML/React views and `esbuild` for extension scripts that must be emitted as direct files inside `dist/`.

[vite.config.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/vite.config.ts) does two main things:

- compiles `index.html`, `connect.html`, `notification.html`, and `test.html`,
- bundles `src/background.ts`, `src/content-script.ts`, and `src/inject.ts` as:
  - `dist/background.js`
  - `dist/content-script.js`
  - `dist/inject.js`

It also generates `dist/manifest.json` from [src/manifest.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/manifest.ts).

## Requirements

- Node.js 22.10+ LTS recommended
- npm 10+
- Chrome or Edge with developer mode enabled

Current environment notes:

- Hardhat 3 shows a warning with Node 25.
- The extension can still build with Node 25, but Node LTS is the recommended setup for running the local Hardhat node reliably.

## Installation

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

### What each script does

- `npm run build`
  Compiles TypeScript and generates `dist/` ready to load as an unpacked extension.

- `npm run dev`
  Starts Vite for view development. This does not replace manual extension reloads.

- `npm run preview`
  Serves the Vite output locally.

- `npm run node:hardhat`
  Starts a local JSON-RPC node at `http://127.0.0.1:8545`.

## Local setup

### 1. Install dependencies

```bash
npm install
```

### 2. Build the extension

```bash
npm run build
```

### 3. Load the extension in Chrome

1. Open `chrome://extensions`
2. Enable `Developer mode`
3. Click `Load unpacked`
4. Select the `dist/` folder

### 4. Allow `file://`

If you are going to open [test.html](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/test.html) as a local file:

1. In `chrome://extensions`, open `JVera Wallet`
2. Open `Details`
3. Enable `Allow access to file URLs`

### 5. Start Hardhat

```bash
npm run node:hardhat
```

### 6. Configure the wallet

Open the popup and use a valid mnemonic, or use this one for development:

```text
test test test test test test test test test test test junk
```

This phrase matches the default prefunded Hardhat accounts.

### 7. Open the test dApp

You can open [test.html](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/test.html) directly, or with:

```text
file:///Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/test.html
```

## Main flows

### Wallet loading

1. The user enters a mnemonic or uses the Hardhat mnemonic
2. The popup sends `wallet_load` to the background
3. The background validates the mnemonic
4. It derives accounts using `m/44'/60'/0'/0/index`
5. It stores mnemonic, accounts, current account, and network in `chrome.storage.local`

### dApp connection

1. The dApp calls `eth_requestAccounts`
2. The background creates a pending connection request
3. It opens `connect.html`
4. The user chooses an account
5. The background persists that connection by origin
6. It returns the selected account

### Transaction sending

1. The dApp calls `eth_sendTransaction`
2. The background persists a pending approval
3. It opens `notification.html`
4. The user approves
5. The background derives the correct wallet
6. It fetches `feeData`
7. It signs and sends the transaction through RPC
8. It returns the `txHash`

### EIP-712 signing

1. The dApp calls `eth_signTypedData_v4`
2. The background opens `notification.html`
3. The user approves
4. The background parses the typed payload
5. It removes `EIP712Domain` from `types`
6. It runs `wallet.signTypedData(...)`
7. It returns the signature

## Supported methods

The background currently resolves these methods:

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

## Persistence

The project uses `chrome.storage.local`.

Relevant keys:

- `codecrypto_mnemonic`
- `codecrypto_accounts`
- `codecrypto_current_account`
- `codecrypto_chain_id`
- `codecrypto_logs`
- `codecrypto_pending_request`
- `codecrypto_connect_request`
- `codecrypto_connections`
- `codecrypto_networks`

## Networks

Initial networks are defined in [src/lib/constants.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/lib/constants.ts):

- Hardhat Local
  - `chainId`: `0x7a69`
  - `rpcUrl`: `http://localhost:8545`

- Sepolia
  - `chainId`: `0xaa36a7`
  - `rpcUrl`: `https://ethereum-sepolia-rpc.publicnode.com`

## Recommended testing

### Smoke test

1. `npm install`
2. `npm run build`
3. `npm run node:hardhat`
4. Load `dist/` in Chrome
5. Configure the wallet with the Hardhat mnemonic
6. Open `test.html`
7. Run:
   - `Detect Provider`
   - `Connect Wallet`
   - `Get Balance`
   - `Send Transaction`
   - `Sign Typed Data`
   - `Switch Chain`

### Expected results

- `window.codecrypto` is available on the page
- the dApp connects successfully with the selected account
- balance reads complete without errors
- `notification.html` opens for transaction approval
- `notification.html` opens for EIP-712 signing
- `accountsChanged` and `chainChanged` are visible in the dApp

## Debugging

### Service worker

1. Open `chrome://extensions`
2. Find `JVera Wallet`
3. Click `service worker`
4. Inspect the console

### Popup

1. Open the popup
2. Right-click
3. Click `Inspect`

### Storage

In the service worker console:

```js
chrome.storage.local.get(null, console.log)
```

### Hardhat

Confirm the node is still running:

```bash
npm run node:hardhat
```

If `eth_getBalance` fails with `Failed to fetch`, that almost always means the local node is not running or the active network points to an unavailable RPC endpoint.

## Current limitations

- no mnemonic encryption,
- no password-based session lock,
- no ERC-20 support,
- no persistent on-chain transaction history,
- no `personal_sign`,
- no advanced multi-wallet support,
- no automated test suite yet.

## Recommended next steps

- encrypt the mnemonic with a password,
- add lock/unlock flows,
- implement `personal_sign`,
- add Playwright integration tests,
- split background business logic into smaller modules,
- add ERC-20 support and activity feed,
- tighten input validation and RPC error handling.

## Deploy checklist

Before distributing a manual build or preparing an internal release:

### Build and consistency

- run `npm install` with a clean lockfile state,
- run `npm run build`,
- confirm that `dist/manifest.json` contains the expected name and permissions,
- verify that `dist/background.js`, `dist/content-script.js`, and `dist/inject.js` exist,
- validate that there are no broken references to assets or icons.

### Minimum functional verification

- load `dist/` in Chrome from a clean state,
- configure the wallet with the development mnemonic,
- confirm that the popup loads accounts and balances,
- open `test.html` and verify `window.codecrypto`,
- test `eth_requestAccounts`,
- test `eth_getBalance`,
- test `eth_sendTransaction`,
- test `eth_signTypedData_v4`,
- test `wallet_switchEthereumChain`,
- confirm receipt of `accountsChanged` and `chainChanged`.

### Environment verification

- confirm that the default network RPC is available,
- verify that `file://` access is enabled if `test.html` is used locally,
- confirm that Hardhat or the target RPC endpoint is responding before demos,
- validate that CI/local Node versions are LTS if Hardhat 3 is part of the flow.

### Permissions and surface review

- review `permissions` and `host_permissions` in [src/manifest.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/manifest.ts),
- confirm that `<all_urls>` is truly required for the target environment,
- verify that `web_accessible_resources` exposes only what is necessary,
- ensure that no secrets, real mnemonics, or private RPC endpoints are committed.

### Release hygiene

- clean previous `dist/` output before final release if the pipeline does not do it,
- document the version and visible changes,
- tag the commit or release branch,
- test installation on a fresh browser profile,
- verify that the extension can be removed and reinstalled without unexpected residue.

## Security roadmap

### High priority

- encrypt `codecrypto_mnemonic` before persisting it,
- add a password-based unlock flow,
- implement inactivity auto-lock,
- reduce unnecessary exposure of sensitive values in the UI,
- harden validation of incoming transaction and signing payloads,
- validate `from`, `to`, `value`, `chainId`, and request origin more strictly,
- log rejections, expirations, and critical failures with useful traceability.

### Medium priority

- separate secrets and signing logic into more auditable modules,
- introduce finer request timeout and cancellation behavior,
- add origin-based rules or allowlists for persistent connections,
- improve approval UX with more site and request context,
- add automated tests for approvals, account switching, and network switching,
- tighten EIP-1193 compatibility and typed error handling.

### Low priority

- support multiple wallets per profile,
- add local on-chain activity history,
- support secure export/import,
- add ERC-20 and ENS support,
- add internationalization,
- create a reproducible packaging and release pipeline.

## Recommended hardening for real production use

If this project moves beyond academic or demo use and becomes a real wallet, the minimum reasonable baseline would be:

1. mnemonic encryption with a password-derived key,
2. locked sessions by default after inactivity or popup close,
3. richer approval screens with domain, method, network, and simulation context,
4. stronger separation between UI state and secrets,
5. automated regression tests for approval and signing flows,
6. manual security review,
7. external security audit before handling real funds.

## Key maintenance files

- Manifest and permissions:
  [src/manifest.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/manifest.ts)

- Core business logic:
  [src/background.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/background.ts)

- Popup:
  [src/App.tsx](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/App.tsx)

- Injected provider:
  [src/inject.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/inject.ts)

- Message bridge:
  [src/content-script.ts](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/src/content-script.ts)

- Demo dApp:
  [test.html](/Users/josevera/Proyectos%20Dev/CodeCrypto%20GitLab/ETH/eth-wallet-chrome-extension/test.html)
