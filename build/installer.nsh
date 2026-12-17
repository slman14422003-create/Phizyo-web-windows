; My Phizyo — extra NSIS steps for the Windows setup wizard (electron-builder `nsis.include`).
; The wizard itself is multi-language (it follows the Windows language and offers a language list).
; Whatever language the user ends up in is written next to the app, so the in-app first-run setup
; starts in the SAME language (read by electron/main.cjs -> installerLang()).

!macro customInstall
  Push $0
  Push $1
  StrCpy $1 "en"
  StrCmp $LANGUAGE 1025 0 +2
    StrCpy $1 "ar"
  StrCmp $LANGUAGE 1065 0 +2
    StrCpy $1 "fa"
  StrCmp $LANGUAGE 1055 0 +2
    StrCpy $1 "tr"
  StrCmp $LANGUAGE 1036 0 +2
    StrCpy $1 "fr"
  StrCmp $LANGUAGE 1034 0 +2
    StrCpy $1 "es"
  StrCmp $LANGUAGE 3082 0 +2
    StrCpy $1 "es"
  ClearErrors
  FileOpen $0 "$INSTDIR\resources\install-lang.txt" w
  IfErrors +3
    FileWrite $0 "$1"
    FileClose $0
  Pop $1
  Pop $0
!macroend

!macro customInit
  ${ifNot} ${isUpdated}
    ReadRegStr $R0 HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation
    ${if} $R0 == ""
      ReadRegStr $R0 HKLM "${INSTALL_REGISTRY_KEY}" InstallLocation
    ${endif}
    ${if} $R0 != ""
      Exec '"$EXEPATH" --updated'
      Quit
    ${endif}
  ${endif}
!macroend

!macro customInstallMode
  ${if} ${isUpdated}
    ReadRegStr $R0 HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation
    ${if} $R0 != ""
      StrCpy $isForceCurrentInstall "1"
    ${else}
      StrCpy $isForceMachineInstall "1"
    ${endif}
  ${endif}
!macroend
