import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir:'./tests',
  testMatch:'**/*.spec.js',
  timeout:60000,
  workers:2,
  use:{ baseURL:'http://127.0.0.1:4187', trace:'retain-on-failure' },
  webServer:{ command:'node tests/server.mjs', url:'http://127.0.0.1:4187/krasin-guide/', reuseExistingServer:false },
  projects:[
    { name:'chromium', use:{ browserName:'chromium', launchOptions:process.env.KRASIN_CHROMIUM ? {executablePath:process.env.KRASIN_CHROMIUM} : {} } },
    { name:'firefox', use:{ browserName:'firefox' } },
    { name:'webkit', use:{ browserName:'webkit' } },
  ],
});
