import { createHash } from 'node:crypto';
import { readdirSync,readFileSync,statSync } from 'node:fs';
import { join } from 'node:path';
function fingerprint(paths) {
  const hash=createHash('sha256');
  function add(path){
    if(statSync(path).isDirectory())readdirSync(path).sort().forEach(name=>add(join(path,name)));
    else hash.update(path).update(readFileSync(path));
  }
  paths.forEach(add);return hash.digest('hex').slice(0,10);
}
const build=fingerprint(['src','public','package.json','index.html','vite.config.js']);
const content=fingerprint(['src/game','public/models','public/sounds','public/textures','public/titans','public/story']);
import base44 from "@base44/vite-plugin"
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  define: { __ECLIPSE_BUILD__: JSON.stringify(build), __ECLIPSE_CONTENT__: JSON.stringify(content) },
  plugins: [
    { name:'eclipse-release', generateBundle(){this.emitFile({type:'asset',fileName:'eclipse-release.json',source:JSON.stringify({build,content})})} },
    base44({
      // Support for legacy code that imports the base44 SDK with @/integrations, @/entities, etc.
      // can be removed if the code has been updated to use the new SDK imports from @base44/sdk
      legacySDKImports: process.env.BASE44_LEGACY_SDK_IMPORTS === 'true',
      hmrNotifier: true,
      navigationNotifier: true,
      analyticsTracker: true,
      visualEditAgent: true
    }),
    react(),
  ]
});
