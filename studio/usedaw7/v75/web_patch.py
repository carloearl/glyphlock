"""Patch the standalone Studio 7.4 web tree after private release verification."""
from pathlib import Path
import sys
root=Path(sys.argv[1])
page=root/'public/usedaw-studio.html'
src=root/'src/lib/studio-client.js'
s=page.read_text(encoding='utf8')
def replace(before,after,expected=1):
    global s
    if s.count(before)!=expected:raise ValueError('Check current page for '+before)
    s=s.replace(before,after)
replace('8e52dfdb20e4382bd413869430bb271da0dab1ac1c8c3c53fc6aa5c839807c4a','93c5981393412b846d5fa889ff1e5324c4c7ea02a6d64153b4364094cb39dee3')
replace('const desktopBytes73 = 249497598;','const desktopBytes73 = 407460091;')
replace('version.parts?.length!==28','version.parts?.length!==45')
replace("link.download='UseDAW-7.4-Windows.zip'","link.download='UseDAW-7.5-Setup.exe'")
replace("new Blob([data],{type:'application/zip'})","new Blob([data],{type:'application/octet-stream'})")
replace('Windows 7.4 · 238 MB','Electron 7.5 · 389 MB')
replace('Windows 7.4 · Offline','Windows 7.5 · Electron')
replace('Personal Windows edition · 1,544 sounds and 209 MIDI files · No sign-in needed after installation.','Windows x64 · 1,544 sounds and 209 MIDI files · Private, unsigned installer. Keep this copy personal.')
replace('Verified. Extract the ZIP, run UseDAW-7.4-Setup.exe, then open UseDAW Studio 7.4 on your desktop.', 'Verified. Run UseDAW-7.5-Setup.exe. Your local studio starts automatically after setup.')
replace('USEDAW 7.4','USEDAW 7.5')
replace('library=74-','library=75-')
replace('Use the 7.4 Windows app. Keep the launcher open','Use the 7.5 Windows app. Keep Electron open')
replace('Update your Windows host to 7.4','Update your Windows host to 7.5')
s=s.replace('Windows 7.4','Windows 7.5')
client=src.read_text(encoding='utf8')
assert client.count("'7.4'")==2
src.write_text(client.replace("'7.4'","'7.5'"),encoding='utf8')
page.write_text(s,encoding='utf8')
