"""Desktop only. Never launch a program from a URL or user-provided path."""
import os,subprocess
from pathlib import Path
def find_ni(name):
    if os.name!='nt' or name not in {'access','kontakt'}:return None
    paths=['Native Access/Native Access.exe'] if name=='access' else [f'Kontakt {v}/Kontakt {v}.exe'for v in (10,9,8,7,6,5)]+['Kontakt/Kontakt.exe']
    root=(Path(os.environ.get('ProgramW6432') or os.environ.get('ProgramFiles') or 'C:/Program Files')/'Native Instruments').resolve()
    for rel in paths:
        file=(root/rel).resolve()
        if file.is_relative_to(root) and file.is_file() and file.name==Path(rel).name:return file
    return None
def launch(q):
    if not isinstance(q,dict) or q.get('name') not in ('access','kontakt'):raise ValueError
    path=find_ni(q['name'])
    if not path:raise ValueError
    subprocess.Popen([str(path)],cwd=str(path.parent),shell=False)
    return {'ok':True}
def consent():
    if os.name!='nt':return False
    from ctypes import windll
    return windll.user32.MessageBoxW(None,'The paired UseDAW web studio wants to render a MIDI phrase with an installed VST3 instrument. Its audio will return to the paired tab. Allow this render?','UseDAW Studio 7.4',0x10000|0x124)==6
