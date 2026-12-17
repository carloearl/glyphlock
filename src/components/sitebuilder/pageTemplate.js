// Both preview and download render the same text-only model. No raw HTML or scripts.
export const destinations = {
  '/DCE#shift':'DCE sample shift', '/DCE':'DCE', '/NUPSLanding':'NUPS', '/GlyphBot':'GlyphBot',
  '/SecureQRStudio':'QR Studio', '/InteractiveImageStudio':'Interactive images',
  '/Services':'Services', '/Contact':'Contact', '/Consultation':'Consultation', '/About':'About GlyphLock'
};
export const palettes = {
  midnight:['#080e1d','#edf5ff','#a1e8ff','#a091fa'],
  velvet:['#1b0d1d','#fff4fa','#ffaacc','#ff916a'],
  paper:['#f6f4ee','#192623','#104d40','#197b76']
};
export const layouts = {
  venue:{name:'Venue operations',theme:'velvet',brand:'GlyphLock / DCE',headline:'What happened on the floor last night?',
    intro:'Reconcile admissions, driver payouts and the cash drawer with a practice shift. Follow each number back to the action behind it.',
    action:'Run a sample shift',path:'/DCE#shift',
    blocks:[['At the door','Ring a cash cover or a comp and see which totals change.'],['In the room','Review a service window and its receipt across midnight.'],['After close','Compare a counted drawer with expected cash and flag a difference.']]},
  media:{name:'Interactive media',theme:'midnight',brand:'GlyphLock / Image Studio',headline:'Make the poster part of the show.',
    intro:'Use one image to lead people to a ticket page, an artist profile and directions to the venue.',
    action:'Open Image Studio',path:'/InteractiveImageStudio',
    blocks:[['Choose an image','Start from the approved event artwork.'],['Add a hotspot','Give each destination a clear label.'],['Test the handoff','Open each link on a phone before sharing the poster.']]},
  services:{name:'Client services',theme:'paper',brand:'GlyphLock / Services',headline:'Start with one task your team repeats every day.',
    intro:'Bring us the form, spreadsheet or handoff that slows you down. We’ll map the people, decisions and records involved.',
    action:'Book a consultation',path:'/Consultation',
    blocks:[['Observe','Show how the work gets done during a busy shift.'],['Prototype','Try one complete workflow with sample data.'],['Check','Test permissions, error recovery and reporting before rollout.']]}
};
export const newPage=key=>structuredClone(layouts[key]||layouts.venue);
export function validPage(p) {
  const valid=(s,max)=>typeof s==='string'&&s.length<=max;
  return !!p && typeof p.path==='string' && typeof p.theme==='string' && Object.hasOwn(destinations,p.path) && Object.hasOwn(palettes,p.theme) &&
    valid(p.brand,60)&&valid(p.headline,140)&&valid(p.intro,500)&&valid(p.action,48)&&
    Array.isArray(p.blocks)&&p.blocks.length>0&&p.blocks.length<=6&&
    p.blocks.every(b=>Array.isArray(b)&&b.length===2&&valid(b[0],80)&&valid(b[1],320));
}
export function issues(p) {
  if (!validPage(p)) return ['Check the draft format.'];
  const found=[];
  for (const [k,label] of [['brand','Brand'],['headline','Headline'],['intro','Introduction'],['action','Button label']])
    if (!p[k].trim()) found.push(label+' needs text.');
  p.blocks.forEach((pair,i)=>{if(pair.some(v=>!v.trim()))found.push('Complete section '+(i+1)+'.');});
  return found;
}
export function moveSection(page,index,offset) {
  const blocks=page.blocks.slice();
  if (!blocks[index] || !blocks[index+offset]) return page;
  const [block]=blocks.splice(index,1);
  blocks.splice(index+offset,0,block);
  return {...page,blocks};
}
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'","&#39;");
export function renderPage(p,preview=false) {
  if (!validPage(p)) throw new Error('Invalid draft');
  const [base,ink,accent,shade]=palettes[p.theme];
  const route='https://glyphlock.io'+p.path;
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';base-uri 'none';form-action 'none'">
<title>${escape(p.headline)} | ${escape(p.brand)}</title>
<meta name="description" content="${escape(p.intro)}">
<style>
*{box-sizing:border-box}
body{--ink:${ink};--bg:${base};--accent:${accent};--shade:${shade};margin:0;min-height:100vh;background:var(--bg);color:var(--ink);font-family:system-ui,sans-serif;overflow-wrap:anywhere}
main{max-width:1120px;margin:auto;padding:clamp(22px,6vw,76px)}
header{display:flex;align-items:center;gap:14px;padding-bottom:22px;border-bottom:1px solid color-mix(in srgb,var(--ink) 24%,transparent);font-size:14px;font-weight:700;letter-spacing:.06em}
header::before{content:'';display:block;width:20px;height:20px;flex:none;border:5px double var(--accent);transform:rotate(45deg)}
.hero{position:relative;isolation:isolate;padding:clamp(40px,9vw,94px) 0}
.hero::after{content:'';position:absolute;z-index:-1;top:8%;right:0;width:36%;aspect-ratio:1;opacity:.3;border-radius:50%;background:repeating-radial-gradient(circle at 65% 45%,transparent 0 8px,var(--shade) 9px 10px);mask-image:linear-gradient(115deg,transparent,#000)}
h1{font-size:clamp(34px,7.5vw,86px);max-width:17ch;line-height:1.02;letter-spacing:-.055em;margin:0 0 24px;text-wrap:balance}
p{max-width:58ch;font-size:clamp(16px,2.2vw,21px);line-height:1.55;margin:0 0 28px;white-space:pre-line}
.cta{display:inline-block;padding:15px 22px;border-radius:7px;background:var(--accent);color:var(--bg);font-size:16px;font-weight:bold;text-decoration:none}
.cta:focus-visible{outline:3px solid var(--ink);outline-offset:5px}
.sections{display:grid;gap:32px;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))}
article{border-top:2px solid var(--shade);padding-top:20px}
small{font:600 14px monospace;color:var(--accent)}h2{letter-spacing:-.03em;font-size:25px;line-height:1.2;margin:14px 0}article p{font-size:16px}
</style></head>
<body><main><header>${escape(p.brand)}</header><div class="hero"><h1>${escape(p.headline)}</h1><p>${escape(p.intro)}</p>
${preview?'<span class="cta">'+escape(p.action)+' ↗</span>':'<a class="cta" href="'+route+'">'+escape(p.action)+' ↗</a>'}
</div><div class="sections">${p.blocks.map(([h,b],i)=>'<article><small>0'+(i+1)+'</small><h2>'+escape(h)+'</h2><p>'+escape(b)+'</p></article>').join('')}</div>
</main></body></html>`;
}
