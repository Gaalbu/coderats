@echo off
rem Abre o painel no navegador. Se ele ja estiver no ar, so abre a pagina.
title Painel ACai
cd /d "%~dp0"
set "URL=http://127.0.0.1:4174"
curl -s -f -o nul %URL% && (start "" %URL% & exit /b)
echo Abrindo o painel. Para desligar, feche esta janela.
start "" /b powershell -NoProfile -Command "1..60 | %% { curl.exe -s -f -o NUL %URL%; if ($LASTEXITCODE -eq 0) { Start-Process %URL%; exit }; Start-Sleep 1 }"
call npm run painel
echo.
echo O painel parou. Veja o motivo acima.
pause
