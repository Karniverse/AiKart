cd sourcecode
call npm run build
cd..
xcopy sourcecode\public . /s /e /y
pause