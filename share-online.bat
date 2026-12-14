@echo off
chcp 65001 >nul
echo ==============================================
echo   QUIZ ARENA オンライン一時公開トンネル起動
echo   ※ start.bat でローカルサーバーを起動した状態で実行してください
echo ==============================================
echo.
echo 公開URL（https://xxxx.serveousercontent.com）が表示されたら、そのURLを友達に共有してください。
echo 終了するには Ctrl + C を押してください。
echo.
ssh -o StrictHostKeyChecking=no -o ServerAliveInterval=30 -R 80:localhost:8080 serveo.net
pause
