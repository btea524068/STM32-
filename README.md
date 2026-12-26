# STM32 學習入口

個人 STM32 自學網站：課程選單、記住學到哪、上機檢核、卡關記錄、零件總表、今日建議與離目標多遠。

**僅供個人學習使用，禁止販售或任何商業用途。** 授權見 [LICENSE](LICENSE)（CC BY-NC-SA 4.0）。

## 怎麼開
- 網址：GitHub Pages（設定 → Pages）。
- 在自己電腦開：資料夾裡執行 `npx http-server -p 8080` 或 `python -m http.server 8080`，瀏覽器開 http://localhost:8080 。直接雙擊 index.html 會讀不到資料。

## 進度存在哪
打勾、筆記、卡關、目標都存在瀏覽器的 localStorage（鍵 `lp.v1`），不會上傳。換電腦前在「卡關記錄」頁按「下載備份檔」，新電腦按「從備份檔還原」。

## 檔案結構
```
index.html                 入口
assets/app.js              網站程式（首頁、課程頁、零件、卡關、設定、資料）
assets/circuits.js         電路圖產生器（依 wiring.circuits 畫 SVG）
assets/app.css             外觀（深色/淺色兩組顏色變數）
content/subjects.json      科目清單（左上「科目」選單）
content/stm32/catalog.json 系列 → 課（標題、板子、影片、教材頁、程式 zip、每課 JSON 路徑）
content/stm32/lessons/*.json 每課加深內容（深入原理、程式為什麼這樣寫、改改看、接線、上機檢核、常見問題）
content/stm32/parts.json   零件總表
content/stm32/media/<課>/  影片 video.mp4、教材互動頁 page.html、程式 code.zip
content/stm32/files/       外殼 STL、麵包板課程 PDF、購買清單等
```

## 之後怎麼加內容
- **加一課**：在 `content/stm32/lessons/` 放一個 `<id>.json`（格式照現有檔案），再到 `catalog.json` 對應系列的 `lessons` 加一筆（id、label、title、board、minutes、goal、data，有影片/教材頁/zip 再加 video、videoLen、page、zip、zipName）。
- **加一個系列**：在 `catalog.json` 的 `series` 加一筆 `{id, name, board, lessons: []}`。
- **加一個新科目**（例如 ESP32、三菱 MX）：建 `content/<科目>/catalog.json`（同 STM32 的格式），在 `content/subjects.json` 加一行 `{ "id": "esp32", "name": "ESP32", "catalog": "content/esp32/catalog.json" }`。每個科目的進度分開記。
- **加電路圖種類**：在 `assets/circuits.js` 的 `C` 物件加一個函式。
- 影片單檔要小於 100 MB（GitHub 限制）。
- 改了 assets 裡的檔案，把 index.html 裡的 `?v=數字` 加 1，瀏覽器才會拿新版。
