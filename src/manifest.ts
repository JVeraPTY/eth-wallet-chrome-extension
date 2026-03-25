const manifest: chrome.runtime.ManifestV3 = {
  manifest_version: 3,
  name: 'JVera Wallet',
  version: '1.0.0',
  description: 'Ethereum wallet extension with EIP-1193, EIP-712 and EIP-6963 support.',
  permissions: ['storage', 'activeTab', 'tabs', 'notifications'],
  host_permissions: [
    '<all_urls>',
    'http://localhost:8545/*',
    'https://ethereum-sepolia-rpc.publicnode.com/*',
  ],
  action: {
    default_title: 'JVera Wallet',
    default_popup: 'index.html',
    default_icon: {
      '16': 'icon.svg',
      '48': 'icon.svg',
      '128': 'icon.svg',
    },
  },
  background: {
    service_worker: 'background.js',
    type: 'module',
  },
  icons: {
    '16': 'icon.svg',
    '48': 'icon.svg',
    '128': 'icon.svg',
  },
  content_scripts: [
    {
      matches: ['<all_urls>'],
      js: ['content-script.js'],
      run_at: 'document_start',
      all_frames: true,
    },
  ],
  web_accessible_resources: [
    {
      resources: ['inject.js', 'icon.svg'],
      matches: ['<all_urls>'],
    },
  ],
}

export default manifest
