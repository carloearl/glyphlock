import { createClient, getAccessToken } from '@base44/sdk';

// Same origin as the studio. No owner identity or sound URLs are bundled.
const sdk = createClient({
  appId: '6b205c134e520a265ccb672e',
  serverUrl: '',
  token: getAccessToken() ?? undefined,
  appBaseUrl: window.location.origin
});
const packs = sdk.entities.StudioSoundPack;
export async function account() {
  if (!sdk.auth.hasToken()) return null;
  try {return await sdk.auth.me()}
  catch(e){if([401,403].includes(e.status))return null;throw e}
}
export async function library(user) {
  const records = [];
  for(let skip=0;skip<20000;skip+=40) {
    const page = await packs.filter({owner_id:user.id},'part',40,skip);
    if(!Array.isArray(page))throw Error('Library response was incomplete');
    for(const row of page)if(row.owner_id===user.id)records.push(row);
    if(page.length<40)return records;
  }
  throw Error('Library needs another page');
}
export async function loadChunk(row) {
  const { signed_url } = await sdk.integrations.Core.CreateFileSignedUrl({file_uri:row.file_uri,expires_in:300});
  const response = await fetch(signed_url,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error('Could not read the private audio. Reopen Saved sounds to sign in again.');
  return response.arrayBuffer();
}
export async function upload(user,pack,file,digest,tracks) {
  if(!user || user.role!=='admin')throw Error('Sign in as the library owner first.');
  const part='manual-'+digest;
  const prior=await packs.filter({owner_id:user.id,part},'part',1);
  if(prior.length)return prior[0];
  const { file_uri } = await sdk.integrations.Core.UploadPrivateFile({file});
  if(!file_uri)throw Error('File upload did not return a receipt.');
  return packs.create({owner_id:user.id,part,pack,file_uri,digest,tracks,sample_count:tracks.length});
}
export function logout(){sdk.auth.logout(window.location.origin+'/usedaw-studio.html')}

export async function windowsRelease(user) {
  if (!user?.id) return null;
  const releases = await sdk.entities.StudioDesktopRelease.filter(
    {owner_id:user.id, platform:'windows-x64', version:'7.3'},'-created_date',1
  );
  const item = releases[0];
  return item && item.owner_id===user.id && item.version==='7.3' ? item : null;
}
