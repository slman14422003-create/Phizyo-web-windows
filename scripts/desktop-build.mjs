// Builds the web app for the desktop shell (Chromium 108 compatible) into dist-desktop/
process.env.DESKTOP = '1';
await import('../build.mjs');
