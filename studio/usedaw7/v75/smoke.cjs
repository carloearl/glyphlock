'use strict';
const { app, BrowserWindow, Menu }=require('electron');
const {strict:assert}=require('node:assert');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
app.on('browser-window-created',(_event,w)=>{
 const web=w.webContents;
 web.on('did-fail-load',(_e,code,desc)=>console.error('load error',code,desc));
 web.once('did-finish-load',async()=>{
  try{
   const read=js=>web.executeJavaScript(js);
   const pane=()=>read('document.querySelector(".pane.on")?.id');
   for(let i=0;i<35&&await pane()!=='pSounds';i++)await wait(200);
   await wait(1800);
   const summary=await read('({title:document.title,count:document.querySelector("#localSounds73")?.textContent,body:document.body.innerText.slice(0,540),node:typeof require})');
   console.log(summary.title,summary.count);
   assert.equal(await pane(),'pSounds');
   assert.equal(summary.node,'undefined');
   assert.match(summary.title,/7\.5/);
   if(process.argv.includes('--fixture'))assert.equal(summary.count,'CI fixture');
   else assert.match(summary.count+summary.body,/1,?544/);
   const sections=Menu.getApplicationMenu().items[0].submenu.items;
   for(const [idx,id] of [[2,'pPlug'],[3,'pArr'],[4,'pMix'],[1,'pCreate'],[0,'pSounds']]){
     sections[idx].click();await wait(390);
     assert.equal(await pane(),id);
   }
   console.log('PASS Electron shell, isolated renderer and menu navigation');
   w.close();
  }catch(e){console.error(e.message.slice(0,380));app.exit(1)}
 });
});
require('./main.cjs');
