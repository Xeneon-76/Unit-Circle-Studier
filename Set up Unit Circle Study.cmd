@echo off
rem Opens Unit Circle Study in its own window and adds a "Unit Circle Study" shortcut (theta icon)
rem to this folder, the Desktop and the Start menu. See launcher\shortcut.ps1.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0launcher\shortcut.ps1"
