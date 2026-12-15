import {flipFuses,getCurrentFuseWire,FuseV1Options as F,FuseVersion} from '@electron/fuses';
const bin=process.argv[2];
await flipFuses(bin,{version:FuseVersion.V1,[F.RunAsNode]:false,[F.EnableCookieEncryption]:true,[F.EnableNodeOptionsEnvironmentVariable]:false,[F.EnableNodeCliInspectArguments]:false,[F.GrantFileProtocolExtraPrivileges]:false});
console.log('Verified packaged runtime settings',await getCurrentFuseWire(bin));
