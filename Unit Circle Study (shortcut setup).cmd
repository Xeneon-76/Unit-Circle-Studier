@echo off
rem Opens Unit Circle Study in its own window and adds a shortcut (theta icon) to the Desktop and Start menu.
rem Use this if Windows blocks "Unit Circle Study.exe" (Smart App Control). See launcher\shortcut.ps1.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0launcher\shortcut.ps1"
