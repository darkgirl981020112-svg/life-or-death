# 跨網路多人房間部署

專案可在 Node.js 主機上用同一個 HTTPS 網址提供遊戲和多人房間。房主與朋友只需要瀏覽器，彼此可以在不同網路上。

## Render 部署

1. 將 ZIP 內 `life-or-death` 資料夾的內容放在你可寫入的 Git 儲存庫根目錄。確認有 `render.yaml`、`serve.mjs`、`multiplayer.mjs`、`index.html` 和 `assets/`。
2. 在 Render 的 **New → Blueprint** 選擇該儲存庫和分支。Blueprint 會建立單一 Node.js Web Service，使用 Free 方案。核對方案後送出。
3. 部署完成，開啟 Render 給的 HTTPS 網址。可以先在網址末尾加上 `/api/rooms`，看到四種模式的 JSON 即代表房間服務可連線。
4. 雙方開同一個公開網址，從主選單選「多人房間」。房主開房並分享房號或加入連結，滿員後開始。

免費 Web Service 閒置一段時間會休眠。房間存在服務記憶體內，重啟或重新部署後需要重新開房。保持單一執行個體，讓同一房間的請求都使用同一份狀態。

[Render Web Service 文件](https://render.com/docs/web-services) · [Render 免費方案限制](https://render.com/docs/free)

## 其他 Node.js 主機

- 啟動指令為 `node serve.mjs`。主機可設定 `PORT`，服務會自動綁定 `0.0.0.0`。
- 將首頁、素材和 `/api/rooms/` 轉送至同一個 Node 服務，並使用主機提供的 HTTPS 網址。
- GitHub Pages 可用於單人遊戲。跨網路房間需要執行 Node.js 的服務。

## 本次狀態

已用主機提供 `PORT` 的方式啟動伺服器，確認首頁與房間 API 可連線，15 項測試通過。Cloudflare 臨時申請回傳 HTTP 429，另一個臨時網域被 Avast WebShield 封鎖，已關閉該通道。長期公開網址尚待部署。
