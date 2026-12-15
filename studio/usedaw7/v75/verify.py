"""Run against the 7-Zip extraction of the new setup."""
from pathlib import Path
from hashlib import file_digest
from sys import argv
base=Path('windows')
unpacked=Path(argv[1])
def sha(p):
    with p.open('rb') as f:return file_digest(f,'sha256').digest()
files=[p for p in base.rglob('*') if p.is_file()]
assert len(files)>2500
for p in files:assert sha(p)==sha(unpacked/p.relative_to(base)),p.name
for name in ['UseDAW.exe','resources/Studio/runtime/python.exe']:
    with (unpacked/name).open('rb') as f:
        assert f.read(2)==b'MZ'
        f.seek(0x3c)
        f.seek(int.from_bytes(f.read(4),'little'))
        assert f.read(6)==b'PE\0\0\x64\x86'
print(len(files),'payload checksums match, both programs are x64 PE files')
