import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

// Only server-defined profiles can control synthesis. Never put stage directions in the transcript.
const voices: Record<string,[string,string,string]> = {
  rowan:['onyx','Charon','Late-night radio host, warm low baritone. Measured pauses, relaxed and articulate.'],
  nyx:['coral','Aoede','Intimate cinematic narrator. Dark, clear and deliberate, with soft consonants.'],
  pulse:['ash','Puck','High energy club MC. Rhythmic, lean into key words. No added phrases or shouting.'],
  atlas:['echo','Orus','Focused mission control operator. Steady tempo, precise diction and confident delivery.'],
  halo:['shimmer','Leda','Warm and bright with a natural smile, light cadence and friendly phrasing.'],
  cipher:['sage','Kore','Precise synthetic intelligence. Crisp, cool and understated, even pacing.'],
  nova:['nova','Zephyr','Clear and balanced.'], onyx:['onyx','Charon','Low and measured.'],
  shimmer:['shimmer','Leda','Bright and warm.'], echo:['echo','Orus','Calm and welcoming.'],
  alloy:['alloy','Kore','Clear and professional.'], fable:['fable','Puck','Conversational storyteller.']
};
const aliases:Record<string,string>={neutral_female:'nova',neutral_male:'onyx',warm_female:'shimmer',
  warm_male:'echo',professional_female:'alloy',professional_male:'fable'};
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const error=(message:string,status:number)=>reply({success:false,error:message},status);
async function primary(text:string,profile:string[],speed:number,style:string) {
  const key=Deno.env.get('OPENAI_API_KEY');
  if (!key) return null;
  const res=await fetch('https://api.openai.com/v1/audio/speech',{
    method:'POST',signal:AbortSignal.timeout(15000),
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
    body:JSON.stringify({model:'gpt-4o-mini-tts',voice:profile[0],input:text,speed,
      instructions:'Read the transcript verbatim. '+style,response_format:'mp3'})
  });
  if (!res.ok || !res.headers.get('content-type')?.startsWith('audio/')) return null;
  const buf=new Uint8Array(await res.arrayBuffer());
  if (buf.length<128 || buf.length>9_000_000) return null;
  let binary='';
  for (let i=0;i<buf.length;i+=8192) binary+=String.fromCharCode(...buf.subarray(i,i+8192));
  return {audio_base64:btoa(binary),content_type:'audio/mpeg',bytes:buf.length,playback_rate:1};
}
async function secondary(text:string,profile:string[],speed:number,style:string) {
  const key=Deno.env.get('GEMINI_API_KEY');
  if (!key) return null;
  const res=await fetch('https://generativelanguage.googleapis.com/v1beta/interactions',{
    method:'POST',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json','x-goog-api-key':key},
    body:JSON.stringify({model:'gemini-3.8-flash-tts',store:false,
      input:[{type:'user_input',content:[{type:'text',text,annotations:[{type:'speech_metadata',style}]}]}],
      response_format:{type:'audio'},generation_config:{speech_config:[{voice:profile[1]}]}})
  });
  if (!res.ok) return null;
  const body = await res.json();
  const audio=body.steps?.filter((s:any)=>s.type==='model_output').flatMap((s:any)=>s.content||[])
    .find((part:any)=>part.type==='audio')?.data;
  if (typeof audio!=='string'||audio.length>12_000_000||!audio.startsWith('UklGR')) return null;
  return {audio_base64:audio,content_type:'audio/wav',bytes:atob(audio).length,playback_rate:speed};
}

Deno.serve(async req=>{
  if (req.method!=='POST') return error('POST required',405);
  const client=createClientFromRequest(req);
  const user=await client.auth.me().catch(()=>null);
  if (!user?.id) return error('Sign in to use studio voices',401);
  const body=await req.json().catch(()=>null);
  if (typeof body?.text!=='string' || body.text.length>4096) return error('Use 1 to 4096 characters',400);
  const text=body.text.replace(/```[\s\S]*?```/g,'').trim();
  if (!text) return error('Text required',400);
  const name=typeof body.voice==='string'?body.voice:'nova';
  const id=Object.hasOwn(aliases,name)?aliases[name]:name;
  if (!Object.hasOwn(voices,id)) return error('Unknown voice profile',400);
  const speed=Number.isFinite(body.speed)?Math.min(4,Math.max(.25,body.speed)):1;
  const emotions=['excited','calm','confident','friendly','professional','empathetic','energetic','authoritative','whisper','intense'];
  const style=voices[id][2]+(emotions.includes(body.emotion)?' Tone: '+body.emotion+'.':'');
  const result=await primary(text,voices[id],speed,style).catch(()=>null) ||
    await secondary(text,voices[id],speed,style).catch(()=>null);
  if (!result) return error('Studio voices are temporarily unavailable',503);
  return reply({success:true,voice:id,...result});
});
