Unicode True
!include "MUI2.nsh"
!include "x64.nsh"
!define APP "UseDAW Studio 7.4"
!define PKG "/tmp/us7work/UseDAW-7.2/Studio"
!define ARP "Software\Microsoft\Windows\CurrentVersion\Uninstall\GlyphLockUseDAW74"
Name "${APP}"
Caption "${APP}   •   Personal"
OutFile "/tmp/us7work/UseDAW-7.4-Setup.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\GlyphLock\UseDAW-7.4"
SetCompressor zlib
SetDatablockOptimize off
CRCCheck force
ShowInstDetails nevershow
BrandingText "GlyphLock   /   Personal private studio"
VIProductVersion 7.4.0.0
VIAddVersionKey /LANG=1033 "ProductName" "${APP}"
VIAddVersionKey /LANG=1033 "CompanyName" "GlyphLock LLC"
VIAddVersionKey /LANG=1033 "LegalCopyright" "UseDAW Studio. Included sounds belong to their respective rights holders."
VIAddVersionKey /LANG=1033 "FileDescription" "${APP} personal desktop setup"
VIAddVersionKey /LANG=1033 "FileVersion" "7.4.0"
!define MUI_ICON "${PKG}/usedaw.ico"
!define MUI_UNICON "${PKG}/usedaw.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Install UseDAW Studio 7.4"
!define MUI_WELCOMEPAGE_TEXT "Personal  /  Personal edition$\r$\n$\r$\n1,544 sounds and 209 MIDI files are included. UseDAW opens in its own local window, using Edge or Chrome.$\r$\n$\r$\nSave your projects and close older UseDAW servers first. Setup creates desktop and Start menu shortcuts for your Windows account. Existing projects and older installations stay in place.$\r$\n$\r$\nKeep this personal installer private."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_FUNCTION StartStudio
!define MUI_FINISHPAGE_RUN_TEXT "Open UseDAW Studio with my sounds"
!define MUI_FINISHPAGE_TEXT "Your sound library is installed on this PC. Open UseDAW Studio 7.4 from your desktop or Start menu.$\r$\n$\r$\nUse Save project with audio to keep a portable song file. Extra packs are stored under Music in Cymatics\Packs."
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
Function .onInit
 ${IfNot} ${RunningX64}
  MessageBox MB_ICONSTOP "UseDAW Studio needs 64-bit Windows."
  Abort
 ${EndIf}
 SetShellVarContext current
FunctionEnd
Section "Studio"
 SetOutPath "$INSTDIR"
 SetOverwrite on
 File /r /x "__pycache__" /x "START-USEDAW.cmd" /x "START-PLUGINS.cmd" /x "setup-cache" /x "python-3.12.10-embed-amd64.zip" /x "START-HERE.txt" "${PKG}/*"
 File "/tmp/us7work/Read-Me.txt"
 CreateDirectory "$SMPROGRAMS\${APP}"
 SetOutPath "$INSTDIR"
 CreateShortcut "$DESKTOP\${APP}.lnk" "$INSTDIR\runtime\pythonw.exe" '-B "$INSTDIR\desktop.pyw"' "$INSTDIR\usedaw.ico" 0 SW_SHOWNORMAL "" "Open your offline sample library"
 CreateShortcut "$SMPROGRAMS\${APP}\${APP}.lnk" "$INSTDIR\runtime\pythonw.exe" '-B "$INSTDIR\desktop.pyw"' "$INSTDIR\usedaw.ico"
 CreateShortcut "$SMPROGRAMS\${APP}\Studio guide.lnk" "$INSTDIR\Read-Me.txt"
 CreateShortcut "$SMPROGRAMS\${APP}\Optional voice setup.lnk" "$INSTDIR\INSTALL-AI.cmd" "" "$INSTDIR\usedaw.ico"
 WriteRegStr HKCU "Software\Classes\usedaw-studio" "" "URL:GlyphLock UseDAW"
 WriteRegStr HKCU "Software\Classes\usedaw-studio" "URL Protocol" ""
 WriteRegStr HKCU "Software\Classes\usedaw-studio\DefaultIcon" "" "$INSTDIR\usedaw.ico"
 WriteRegStr HKCU "Software\Classes\usedaw-studio\shell\open\command" "" '"$INSTDIR\runtime\pythonw.exe" -B "$INSTDIR\desktop.pyw" --kontakt'
 CreateShortcut "$SMPROGRAMS\${APP}\Kontakt and VST3.lnk" "$INSTDIR\runtime\pythonw.exe" '-B "$INSTDIR\desktop.pyw" --kontakt' "$INSTDIR\usedaw.ico"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 WriteRegStr HKCU "${ARP}" "DisplayName" "${APP}"
 WriteRegStr HKCU "${ARP}" "DisplayVersion" "7.4.0"
 WriteRegStr HKCU "${ARP}" "Publisher" "GlyphLock LLC"
 WriteRegStr HKCU "${ARP}" "DisplayIcon" "$INSTDIR\usedaw.ico"
 WriteRegStr HKCU "${ARP}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
 WriteRegDWORD HKCU "${ARP}" "NoModify" 1
 WriteRegDWORD HKCU "${ARP}" "NoRepair" 1
SectionEnd
Function StartStudio
 SetOutPath "$INSTDIR"
 Exec '"$INSTDIR\runtime\pythonw.exe" -B "$INSTDIR\desktop.pyw"'
FunctionEnd
Section "Uninstall"
 SetShellVarContext current
 Delete "$DESKTOP\${APP}.lnk"
 Delete "$SMPROGRAMS\${APP}\${APP}.lnk"
 Delete "$SMPROGRAMS\${APP}\Studio guide.lnk"
 Delete "$SMPROGRAMS\${APP}\Optional voice setup.lnk"
 Delete "$SMPROGRAMS\${APP}\Kontakt and VST3.lnk"
 ReadRegStr $0 HKCU "Software\Classes\usedaw-studio\shell\open\command" ""
 ${If} $0 == '"$INSTDIR\runtime\pythonw.exe" -B "$INSTDIR\desktop.pyw" --kontakt'
  DeleteRegKey HKCU "Software\Classes\usedaw-studio"
 ${EndIf}
 RMDir "$SMPROGRAMS\${APP}"
 !include "/tmp/us7work/remove.nsh"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
 DeleteRegKey HKCU "${ARP}"
SectionEnd
