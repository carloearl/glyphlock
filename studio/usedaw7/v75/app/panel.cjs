'use strict';
const {ipcRenderer}=require('electron');
const names=new Set(['pSounds','pPlug','pMix','pArr','pCreate']);
ipcRenderer.on('studio:panel',(_,name)=>{
 if(location.origin!=='http://127.0.0.1:8797'||!names.has(name))return;
 document.querySelector('#nav [data-go="'+name+'"]')?.click();
});
