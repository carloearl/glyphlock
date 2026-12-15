const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const vm=require('node:vm');
const hash=data=>createHash('sha256').update(ArrayBuffer.isView(data)?data:new Uint8Array(data)).digest('hex');
const fd=fs.openSync('UseDAW-7.5-Setup.exe','r');
const packageData={length:fs.fstatSync(fd).size,subarray(a,b){
 const data=Buffer.alloc(b-a);
 assert.equal(fs.readSync(fd,data,0,data.length,a),data.length);
 return data;
}};
const zipHash=createHash('sha256');
const size=9200000;
const parts=[];
for(let at=0;at<packageData.length;at+=size){
  const len=Math.min(packageData.length-at,size);
  zipHash.update(packageData.subarray(at,at+len));
  global.gc?.();const part=Buffer.concat([Buffer.alloc(70),packageData.subarray(at,at+len),Buffer.alloc(97)]);
  parts.push({file_uri:'mp/private/test',index:parts.length,length:len,offset:70,sha:hash(part)});
}
const controls={};
function $(k){return controls[k]??={hidden:true,disabled:false,textContent:'',onclick:()=>{}}}
const txt=(k,v)=>{$(k).textContent=v};
let blob=null,clicks=0,filename;
// Share a read-only byte view in memory-constrained CI instead of a second 389 MB allocation.
class BlobView{
 constructor([data]){this.data=data;this.size=data.byteLength}
 slice(a,b){return new Blob([this.data.subarray(a,b)])}
}
const ctx={$,txt,Blob:process.env.LOW_RAM?BlobView:Blob,Uint8Array,document:{createElement:()=>({click(){filename=this.download;clicks++},remove(){}}),body:{appendChild(){}}},setTimeout:()=>{},URL:{createObjectURL(b){blob=b;return 'blob:test'},revokeObjectURL(){}},vaultHash7:async data=>hash(data)};
vm.runInNewContext(fs.readFileSync('desktop-release.js','utf8'),ctx);
const release={parts,digest:zipHash.digest("hex"),size:packageData.length};
const client={windowsRelease:async()=>release,loadChunk:async p=>{
 global.gc?.();const a=new Uint8Array(70+p.length+97);
 a.set(packageData.subarray(p.index*size,p.index*size+p.length),70);
 return a.buffer;
}};
(async()=>{
 await ctx.loadDesktop73(null,client);
 assert.equal($('desktopDownload73').hidden,true);
 await ctx.loadDesktop73({id:'test'},{...client,windowsRelease:async()=>null});
 assert.equal($('desktopDownload73').hidden,true);
 await ctx.loadDesktop73({id:'test'},client);
 assert.equal($('desktopDownload73').hidden,false);
 parts[0].sha='invalid';
 const original=hash(Buffer.concat([Buffer.alloc(70),packageData.subarray(0,size),Buffer.alloc(97)]));
 await $('desktopDownload73').onclick();
 assert.equal(clicks,0);assert.match($('desktopStatus73').textContent,/interrupted/);
 parts[0].sha=original;global.gc?.();
 await $('desktopDownload73').onclick();
 assert.equal(clicks,1);assert.equal(filename,'UseDAW-7.5-Setup.exe');
 assert.equal(blob.size,packageData.length);global.gc?.();const digest=createHash('sha256');
 for(let at=0;at<blob.size;at+=size)digest.update(new Uint8Array(await blob.slice(at,at+size).arrayBuffer()));
 fs.closeSync(fd);
 assert.equal(digest.digest('hex'),release.digest);
 ctx.resetDesktop73();assert.equal($('desktopDownload73').hidden,true);
 console.log('No guest or unassigned account access. Damaged part rejected. All 45 parts reassembled to the identical Windows installer. Sign-out cleared the release.');
})().catch(e=>{console.error(e);process.exitCode=1});
