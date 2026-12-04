!macro NSIS_HOOK_PREINSTALL
  nsExec::ExecToLog 'taskkill /F /T /IM backend.exe'
  nsExec::ExecToLog 'taskkill /F /T /IM netpulse-desktop.exe'
  Sleep 350
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  nsExec::ExecToLog 'taskkill /F /T /IM backend.exe'
  nsExec::ExecToLog 'taskkill /F /T /IM netpulse-desktop.exe'
  Sleep 350
!macroend
