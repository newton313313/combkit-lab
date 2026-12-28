# 巡禮影片的錄影工具

把博物館錄成一支 1920×1080、60 fps 的巡禮影片：逐格算出畫面、直接從 GPU 讀回像素，先錄成無損母片，再壓成 MP4。
聲音是博物館自己程式產生的環境音，沿著攝影機路徑離線算出來。

| 檔案 | 用途 |
|---|---|
| `build_tour.py` | 用 `source/` 組出錄影用的頁面 `tour-capture.html`（未壓縮，加了 `window.__dbg`，可以停住自己的畫面迴圈、固定畫布大小） |
| `recv.py` | 本機接收程式：收畫格交給 ffmpeg 錄成無損母片，也收聲音檔和單張截圖 |
| `tour.js` | 分鏡表（`S`）、字幕（`CAPS`）、淡入淡出、錄影和配音的主程式 |

需要：Python 3、ffmpeg（這台電腦在 `D:\video_tool\`）、支援 WebGPU 的 Chrome 或 Edge。

## 步驟

以下指令都在專案根目錄 `D:\myfortran\walk-museum` 執行。

0. 展品的亂數種子每次開頁都不同。要錄出跟原影片一樣的展品，錄影頁網址加 `?seed=20261110`（「持續的冠冕」除外）。

1. 組出錄影頁面（`tour-capture.html` 不進 git）：

   ```powershell
   python tools/tour/build_tour.py source tour-capture.html
   ```

2. 開本機伺服器（已經開著就跳過）：

   ```powershell
   python -m http.server 18735 --bind 127.0.0.1
   ```

3. 在另一個視窗開接收程式，輸出放到 `D:\myfortran\walk-museum-video\work`：

   ```powershell
   python tools/tour/recv.py 18736 D:/myfortran/walk-museum-video/work D:/video_tool/ffmpeg.exe
   ```

4. 用瀏覽器開 <http://127.0.0.1:18735/tour-capture.html>，等選單出現，在開發者工具的 Console 依序執行：

   ```js
   new Function(await (await fetch('http://127.0.0.1:18736/js/tour.js')).text())();
   await TOUR.setup();                          // 固定 1920×1080，準備從 GPU 讀畫格
   await TOUR.sound('sound.wav');               // 約 10 秒：沿攝影機路徑算出環境音
   await TOUR.run({ fps: 60, name: 'master.mkv' }); // 約 4 分鐘：7200 格
   ```

   要先看幾張靜態畫面再錄：`await TOUR.still(30, 'test30')` 存下影片第 30 秒的畫面（`test30.png`）；
   `await TOUR.snap([x, y, z, 看向的 x, y, z], 'cam1')` 存下任意位置的畫面（不含字幕，第四個參數是水槽門開了多少，0 到 1）。

5. 在輸出資料夾壓成最終檔（1080p60，約 90 MB）：

   ```powershell
   D:\video_tool\ffmpeg.exe -i master.mkv -i sound.wav -map 0:v -map 1:a -vf "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p" -c:v libx264 -preset slow -crf 18 -profile:v high -level 4.2 -g 120 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -af "afade=t=in:d=1.2,afade=t=out:st=118.2:d=1.8" -c:a aac -b:a 192k -movflags +faststart -shortest combkit-lab-tour.mp4
   ```

   手機版（720p30，約 18 MB）：

   ```powershell
   D:\video_tool\ffmpeg.exe -i combkit-lab-tour.mp4 -vf "scale=1280:720:flags=lanczos,fps=30" -c:v libx264 -preset slow -crf 23 -maxrate 1700k -bufsize 3400k -c:a aac -b:a 128k -movflags +faststart combkit-lab-tour-720p.mp4
   ```

   壓完就可以刪掉 `master.mkv`（約 7 GB）。

## 改分鏡

- `tour.js` 裡的 `S` 是分鏡表：`[開始秒, 結束秒, 攝影機函式]`。攝影機函式收 0 到 1 的進度，回傳 `[x, y, z, 看向的 x, y, z]`。
- 現成的鏡頭：`parade`（沿著展示圈移動）、`hero(e)`（從第 `e` 個展示箱的說明牌拉到展品）、`orbit(e, ...)`（繞著展品轉）。
  `e` 是 `CASES` 裡的編號：0–19 內圈、20–69 外圈（walk017），70–79 兩端的柏拉圖多面體。
- 鏡頭之間會自動淡入淡出 `DIS` 秒（預設 1 秒）。
- `CAPS` 是字幕：`[開始, 結束, 'title' 或 'corner', 小字, 大字]`。
- 改完重新整理錄影頁面，再從步驟 4 開始。
- 這份分鏡是 2026-12-14 那支影片的版本：那時水槽還有水，鏡頭沒進水槽，最後一句字幕寫著「只有水的水槽」。重錄前要跟著場景更新。
- 測試用：在錄影頁面設 `self.__manual = 1` 會停掉頁面自己的畫面迴圈，之後可以用 `__dbg.frame(時間毫秒)` 一格一格手動推進（例如測試走路和碰撞）。
