@echo off
title Taco ^& Giz
if not exist "%~dp0index.html" (
  echo Extraia o arquivo zip inteiro antes de abrir o jogo.
  pause
  exit /b
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0servidor.ps1"
