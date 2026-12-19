'use strict';
const { app, BrowserWindow, Menu, dialog, shell, session }=require('electron');
const { spawn }=require('node:child_process');
const { randomBytes }=require('node:crypto');
const path=require('node:path');
const fs=require('node:fs');
const readline=require('node:readline');
const site='https://glyph-lock-use-daw-studio-5ccb672e.base44.app';
const origin='http://127.0.0.1:8797';
const cloud=site+'/library';
const permitted=new Set([cloud,site+'/usedaw-studio',site+'/usedaw-studio.html',
 'https://www.native-instruments.com/en/specials/native-access-2/',
 'https://aka.ms/vc14/vc_redist.x64.exe']);
const home=path.join(process.resourcesPath,'Studio');
const stamp=randomBytes(32).toString('hex');
let engine,win,closing=false,engineReady=false,initial=process.argv.includes('--kontakt')?'pPlug':'pSounds';
app.setName('UseDAW Studio');
if(process.platform==='win32')app.setAppUserModelId('io.glyphlock.usedaw');
const profile=path.join(app.getPath('appData'),'GlyphLock','UseDAW Studio');
fs.mkdirSync(profile,{recursive:true});app.setPath('userData',profile);
app.enableSandbox();
function fail(detail){
 if(closing)return;
 closing=true;
 dialog.showErrorBox('UseDAW Studio',detail);
 app.quit();
}
function external(url){
 if(permitted.has(url))shell.openExternal(url).catch(()=>dialog.showErrorBox('UseDAW','Unable to open the website.'));
}
function front(){
 if(win?.isMinimized())win.restore();
 if(win){win.show();win.focus()}
}
const panels={pSounds:'Sounds',pCreate:'Song studio',pPlug:'Kontakt and VST3',pArr:'Arrange',pMix:'Mixer'};
function panel(id){
 if(!Object.hasOwn(panels,id))return;
 if(!win||!engineReady){initial=id;return}
 front();
 win.webContents.send('studio:panel',id);
}
const commands={
 open:'openFile',
 save:'saveAll',
 importAudio:'bring',
 exportAudio:'export'
};
function command(action){
 if(!win||!engineReady||!Object.hasOwn(commands,action))return;
 const page=win.webContents;
 if(new URL(page.getURL()).origin!==origin)return;
 // The file picker needs a user gesture when launched from the application menu.
 const button=JSON.stringify(commands[action]);
 page.executeJavaScript(`if(location.origin===${JSON.stringify(origin)}) document.getElementById(${button})?.click()`,true)
   .catch(()=>dialog.showErrorBox('UseDAW Studio','The studio could not open that command.'));
}
function start(){
 return new Promise((resolve,reject)=>{
   const cmd=process.platform==='win32'?path.join(home,'runtime','python.exe'):'python3';
   const env={...process.env,PYTHONNOUSERSITE:'1'};
   delete env.PYTHONHOME;delete env.PYTHONPATH;delete env.NODE_OPTIONS;delete env.ELECTRON_RUN_AS_NODE;
   const child=engine=spawn(cmd,['-B','-u',path.join(home,'engine.py')],{
    cwd:home,env,stdio:['pipe','pipe','ignore'],windowsHide:true,shell:false});
   let ready=false;
   const timer=setTimeout(()=>reject(new Error('The audio engine took too long to start. Close any other studio session and try again.')),60000);
   child.stdin.on('error',()=>{});
   child.once('error',()=>{clearTimeout(timer);reject(new Error('The bundled audio engine could not start. Reinstall UseDAW Studio.'))});
   child.once('exit',()=>{
     clearTimeout(timer);
     if(!ready)reject(new Error('The local engine stopped during startup. Check the installation and reopen UseDAW.'));
     else if(!closing)fail('The audio host stopped. Your saved projects are still on this PC. Reopen UseDAW Studio.');
   });
   const stream=readline.createInterface({input:child.stdout});
   stream.on('line',line=>{
    if(line==='VAULT_BUSY'){clearTimeout(timer);reject(new Error('Close the previous UseDAW server so this app can open your Music folder.'))}
    if(line==='PORT_BUSY'){clearTimeout(timer);reject(new Error('Port 8797 is in use. Close any previous UseDAW session before opening this version.'))}
    if(line==='READY 7.5'&&!ready){clearTimeout(timer);ready=true;resolve()}
   });
   child.stdin.write(stamp+'\n');
 });
}
function configure(s){
 s.webRequest.onBeforeSendHeaders({urls:[origin+'/*']},(details,cb)=>{
   const headers=details.requestHeaders;
   if(details.webContentsId===win?.webContents.id && new URL(details.url).origin===origin)
     headers['X-Studio-Window']=stamp;
   cb({requestHeaders:headers});
 });
 const trusted=(wc,url)=>{
   if(!wc||wc!==win?.webContents)return false;
   try{return new URL(url||wc.getURL()).origin===origin}catch{return false}
 };
 s.setPermissionCheckHandler((wc,p,url)=>Boolean(trusted(wc,url)&&['media','midi','clipboard-sanitized-write'].includes(p)));
 s.setPermissionRequestHandler((wc,p,callback,details)=>{
   if(!trusted(wc,details.requestingUrl))return callback(false);
   if(p==='clipboard-sanitized-write')return callback(true);
   if(p!=='midi' && !(p==='media' && details.mediaTypes?.length && details.mediaTypes.every(v=>v==='audio')))return callback(false);
   dialog.showMessageBox(win,{type:'question',buttons:['Allow','Cancel'],defaultId:1,cancelId:1,
     title:'UseDAW Studio',message:p==='midi'?'Use the MIDI devices connected to this computer?':'Use your microphone to record audio?'}).then(r=>callback(r.response===0),()=>callback(false));
 });
 s.on('will-download',(e,item,owner)=>{
   if(owner!==win?.webContents||!item.getURL().startsWith('blob:'+origin+'/')){e.preventDefault();return}
   const name=path.basename(item.getFilename()).replace(/[<>:"/\\|?*\x00-\x1f]/g,'_');
   item.setSaveDialogOptions({title:'Save from UseDAW Studio',defaultPath:path.join(app.getPath('music'),name)});
 });
}
function menus(){
 Menu.setApplicationMenu(Menu.buildFromTemplate([
   {label:'Studio',submenu:[
    ...Object.entries(panels).map(([id,label],i)=>({label,accelerator:'CmdOrCtrl+Alt+'+(i+1),click:()=>panel(id)})),
    {type:'separator'},{label:'Cloud library',click:()=>external(cloud)},
   {type:'separator'},{label:'Quit UseDAW',role:'quit'}]},
   {label:'File',submenu:[
    {label:'Open Project…',accelerator:'CmdOrCtrl+O',click:()=>command('open')},
    {label:'Save Project Copy…',accelerator:'CmdOrCtrl+S',click:()=>command('save')},
    {type:'separator'},
    {label:'Import Audio…',accelerator:'CmdOrCtrl+I',click:()=>command('importAudio')},
    {label:'Export Audio…',accelerator:'CmdOrCtrl+Shift+E',click:()=>command('exportAudio')}]},
   {label:'Edit',submenu:['undo','redo','cut','copy','paste','selectAll'].map(role=>({role}))},
   {label:'View',submenu:['resetZoom','zoomIn','zoomOut','togglefullscreen'].map(role=>({role}))},
   {label:'Help',submenu:[{label:'Studio guide',click:()=>shell.openPath(path.join(home,'Read-Me.txt'))},
    {label:'About UseDAW',click:()=>dialog.showMessageBox(win,{type:'info',message:'UseDAW Studio '+app.getVersion(),
     detail:'GlyphLock LLC  /  Personal edition\nElectron '+process.versions.electron+'  •  Local audio host\n1,544 sounds  •  209 MIDI files'})}]}
 ]));
}
async function open(){
 await start();
 if(closing)return;
 const store=session.fromPartition('persist:usedaw-local');
 configure(store);
 win=new BrowserWindow({
   width:1510,height:974,minWidth:965,minHeight:665,show:false,backgroundColor:'#0d101a',
   icon:path.join(home,'usedaw.ico'),title:'UseDAW Studio',autoHideMenuBar:false,
   webPreferences:{session:store,preload:path.join(__dirname,'panel.cjs'),nodeIntegration:false,contextIsolation:true,
     sandbox:true,webSecurity:true,webviewTag:false,allowRunningInsecureContent:false,backgroundThrottling:false}
 });
 const page=win.webContents;
 page.setWindowOpenHandler(({url})=>{
    if([origin+'/credits.html',origin+'/voice-credits.txt'].includes(url)){
      shell.openPath(path.join(home,url.endsWith('.txt')?'voice-credits.txt':'credits.html'));
    }else external(url);
    return {action:'deny'};
 });
 page.on('will-navigate',(event,url)=>{
    if(!url.startsWith(origin+'/')&&!url.startsWith('blob:'+origin+'/')){event.preventDefault();external(url)}
 });
 page.on('will-attach-webview',evt=>evt.preventDefault());
 page.on('render-process-gone',(_e,d)=>{if(!closing&&d.reason!=='clean-exit')fail('The studio window stopped unexpectedly. Reopen the app to restore your saved session.')});
 win.on('closed',()=>{win=null;app.quit()});
 menus();
 const route=initial;
 await win.loadURL(origin+'/#'+(route==='pPlug'?'kontakt':'sounds'));
 if(!win)return;
 engineReady=true;
 if(initial!==route)panel(initial);
 if(require('electron').screen.getPrimaryDisplay().workAreaSize.width<1520)win.maximize();
 front();
}
if(!app.requestSingleInstanceLock())app.quit();
else{
 app.on('second-instance',(_e,argv)=>{if(argv.includes('--kontakt'))panel('pPlug');else front()});
 app.on('window-all-closed',()=>app.quit());
 app.on('before-quit',()=>{closing=true;if(engine&&!engine.stdin.destroyed)engine.stdin.end()});
 app.whenReady().then(open).catch(err=>fail(err.message||'UseDAW could not open.'));
}
