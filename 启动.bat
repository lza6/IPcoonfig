@echo off
chcp 65001 >nul
title IPcoonfig 一键启动
cd /d "%~dp0"

echo ================================================
echo   IPcoonfig - IP 归属查询与地图定位
echo ================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 未找到 Node.js。请先安装：https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [首次运行] 安装依赖，请稍候...
  call npm install
  if errorlevel 1 (
    echo [错误] 依赖安装失败，请检查网络后重试。
    pause
    exit /b 1
  )
)

netstat -ano | findstr ":5173 " | findstr "LISTENING" >nul 2>nul
if not errorlevel 1 (
  echo [提示] 端口 5173 已有服务在运行，直接打开浏览器。
  start "" http://localhost:5173
  ping -n 3 127.0.0.1 >nul
  exit /b 0
)

echo [启动] 开发服务器 http://localhost:5173
echo       浏览器将在 3 秒后自动打开，按 Ctrl+C 可停止服务。
echo.
start "" cmd /c "ping -n 4 127.0.0.1 >nul & start http://localhost:5173"
call npm run dev
pause
