# Robot Studio for Windows

A tiny one-file app (`RobotStudio.exe`) that opens [Robot Studio](https://yathinlooops.pages.dev/yathinai/robot/studio/)
as its own app window. Made by Yathin Pedamallu, a 10-year-old, as part of Yathin Looops.

**Get it:** https://github.com/yathinapps/yathin_apps/releases/download/robotstudio-windows/RobotStudio.exe
Open it, click **More info**, then **Run anyway**.

- No installer, no admin. The first run copies the app to `%LOCALAPPDATA%\RobotStudio\RobotStudio.exe` and adds
  "Robot Studio" to the Start menu and the desktop (once; delete a shortcut and it stays deleted).
- The window is Microsoft Edge (part of Windows 10/11) or Google Chrome in app mode, with its own profile in
  `%LOCALAPPDATA%\RobotStudio\browser`. That's what makes **USB (Web Serial)** and **Bluetooth (Web Bluetooth)**
  robots work: those need the browser's own device picker. Every build is tested on a Windows runner: Edge opens its
  USB port picker from the app window (the runner has no Bluetooth radio, so Bluetooth answers "adapter not available").
- Nothing to update: it always opens the live Robot Studio.
- No Edge or Chrome? It opens Robot Studio in your normal browser and tells you USB/Bluetooth need Edge or Chrome.
- Log: `%LOCALAPPDATA%\RobotStudio\app.log`.

To remove it: delete `%LOCALAPPDATA%\RobotStudio` and the two "Robot Studio" shortcuts.

Built and tested on a Windows runner by `.github/workflows/robotstudio-windows.yml` (C#, .NET Framework 4.6.2).
The release is never marked Latest.
