import { defineConfig } from 'wxt';

export default defineConfig({
  outDir: process.env.WXT_OUT_DIR ?? '.output',
  manifestVersion: 3,
  manifest: ({ browser }) => ({
    name: '绫波育成计划 简体中文',
    description: '为 rei.ayanami.date 上的《绫波育成计划 Master Edition》加入简体中文。非官方爱好者作品。',
    permissions: ['storage'],
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: { id: 'ayanami-zh@nmcu2780.github.io', strict_min_version: '142.0', data_collection_permissions: { required: ['none'] } },
      },
    }),
    ...(browser === 'chrome' && { minimum_chrome_version: '140' }), // Uint8Array.toHex
  }),
  zip: { artifactTemplate: '{{name}}-{{version}}-{{browser}}.zip' },
});
