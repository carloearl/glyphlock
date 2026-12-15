import requests,concurrent.futures as cf,subprocess,os,hashlib
from pathlib import Path
def get(n):
 try:
  d='f/flite' if 'flite' in n else 'w/wasi-libc' if 'wasi' in n else 'l/llvm-toolchain-19'
  url='https://deb.debian.org/debian/pool/main/'+d+'/'+n
  p=Path(n)
  if not p.exists():
   r=requests.get(url,timeout=55);r.raise_for_status()
   p.write_bytes(r.content)
  print(n,p.stat().st_size,hashlib.sha256(p.read_bytes()).hexdigest()[:14],flush=True)
  if n.endswith('deb'):subprocess.run(['dpkg-deb','-x',n,'tools'],check=True)
  else:subprocess.run(['tar','xzf',n,'--wildcards','*/src/*','*/lang/usenglish/*','*/lang/cmu_us_kal16/*','*/lang/cmulex/*','*/include/*','*/COPYING*','*/lang/cmu_us_kal/*'],check=True)
 except Exception as e:print(n,str(e)[:135])
with cf.ThreadPoolExecutor(5) as pool:list(pool.map(get,['flite_2.2.orig.tar.gz','wasi-libc_0.0~git20241209.574b88d-2_all.deb','libclang-rt-19-dev-wasm32_19.1.7-3_all.deb']+[n+'_19.1.7-3+b1_amd64.deb' for n in ('clang-19','libclang-common-19-dev','lld-19','libclang-cpp19')]))
