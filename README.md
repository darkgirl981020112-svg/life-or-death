# 生死瞬間 LIFE OR DEATH

第一人稱 3D 跑酷競速開發版。Three.js 靜態網站，所有遊戲資產隨專案提供。本地遊玩及 GitHub Pages 都不需要建置指令。

## 遊玩

廢棄鑄造廠是開放式戰鬥關卡。可穿過主廠房、繞行外部貨櫃巷道，或從維修平台往高處移動。擊倒六名敵人後，到工廠另一端撤離。

- 若拿到單檔版，直接用桌面瀏覽器開啟 `LIFE-OR-DEATH-PLAY.html`。
- Windows 解壓後雙擊 `PLAY-WINDOWS.cmd`。這個本機啟動器需要 Node.js。
- 其他系統在目錄執行 `node serve.mjs`，開啟 http://127.0.0.1:8123/。
- 使用桌面瀏覽器。若預覽環境拒絕鎖定滑鼠，可選「使用方向鍵控制視角」。
- 計時從進場或續玩起算，暫停時凍結。掉落、生命耗盡或手動重置時回到最近的檢查點並加 3 秒。
- 紀錄、幽靈、經驗及設定儲存在目前網站和瀏覽器，本機和公開站的存檔各自獨立。

| 操作 | 預設按鍵 |
| --- | --- |
| 移動、轉向 | WASD、滑鼠 |
| 奔跑 | Shift |
| 跳躍、二段跳 | 空白鍵，再按一次 |
| 攀上牆緣 | 跳到牆頂附近，繼續往牆面方向移動 |
| 滑鏟、翻滾 | 左 Ctrl、Q |
| 自由勾爪 | E 啟用，再按 E 解除 |
| 牽引中左右微調 | A、D |
| 攻擊、裝填 | 滑鼠左鍵或 V、R |
| 道具、切換 | F、X |
| 暫停及重置 | Esc |

準星變成琥珀色時，可用勾爪牽引至可達表面。過寬的缺口可先奔跑跳躍，再用勾爪或二段跳接上下一段。高牆可瞄準接近上緣的位置，利用放開後的速度接跳躍。攀爬需要上方有空間，訓練場入口正前方有一堵練習牆。

## 敵人與材質

從主選單或 Esc 暫停選單打開「設定 → 敵人模型」，可選殭屍、機器人或歹徒。切換會保留關卡進度並自動儲存。三種外觀共用戰鬥機制。畫質選項的「高品質場景貼圖」可切換新增的瀝青、磚牆和鏽蝕金屬貼圖。

## GitHub Pages 部署

1. 將本目錄中的 `index.html`、`game.mjs`、`physics.mjs`、`style.css`、`assets/`、`.nojekyll`、`robots.txt`、`sitemap.xml` 和 `ASSETS.md` 放到發行分支的根目錄。
2. 在 GitHub 儲存庫開啟 **Settings → Pages**。選 **Deploy from a branch**、發行分支和 **/(root)**，儲存後在 Actions 確認 Pages 部署完成。
3. 開啟部署網址並試玩。若改用其他網站網址，同步調整 `index.html` 的 canonical、Open Graph 圖片網址以及 `robots.txt`、`sitemap.xml` 中的 sitemap 和網址。
4. 目前中繼資料使用 `https://darkgirl981020112-svg.github.io/life-or-death/`。GitHub Pages 專案位於子目錄，搜尋引擎會從主機根目錄取得 robots.txt。請直接在 Search Console 提交專案 sitemap。

[GitHub Pages 官方文件](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Google Search Console

1. 在 [Search Console](https://search.google.com/search-console/) 加入「網址前置字元」資源，填入含尾端斜線的網站網址。
2. 選 HTML 檔案驗證，將 Google 提供的驗證檔原名放在網站根目錄。等待部署完成，回 Search Console 點擊驗證，並保留驗證檔。
3. 在「Sitemap」提交 `sitemap.xml`。再以「網址檢查」測試正式首頁網址，確認可抓取後使用「要求建立索引」。
4. 後續在「網頁索引」或「網址檢查」查收錄狀態。索引時間與排名由 Google 決定。

[Search Console 入門](https://developers.google.com/search/docs/monitor-debug/search-console-start) · [Google 網址檢查說明](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl)

## 工程驗證

執行 `node --test physics.test.mjs` 測試碰撞、重生落點和牽引。請閱讀 `TEST-REPORT.md` 和 `ASSETS.md`。


## 多人房間

1. 房主先把專案 ZIP 解壓，安裝 Node.js 22 以上。Windows 雙擊 `PLAY-MULTIPLAYER.cmd`。macOS 或 Linux 在專案資料夾執行 `node serve.mjs . 8123 --lan`。
2. 房主在瀏覽器開啟 http://127.0.0.1:8123/。同網路的玩家用終端機印出的 LAN 網址以瀏覽器加入，像是 `http://192.168.x.x:8123/`。若 Windows 詢問防火牆權限，房主可依自己的網路環境允許私人網路連線。
3. 從主選單開啟「多人房間」。房主選模式並開房，把房號和 LAN 網址交給朋友，滿員後按「開始比賽」。隊友只需要瀏覽器。
4. 合作狩獵限兩人，共享六台敵人的擊倒數。對決提供 1v1、2v2、3v3，由伺服器自動分為藍隊和橘隊。達到模式的分數門檻或倒數歸零時結算。
5. 暫停選單不會停止多人比賽。離線逾時會移出房間，若只剩一人會結束比賽。目前沒有中途補位、跨場次排名、語音聊天或完整反作弊。

若要跨網路，請把這個專案部署到可長時間執行 Node.js 的主機，伺服器以 `node serve.mjs . 8123 --lan` 啟動，再由 HTTPS 反向代理轉送至 8123。遊戲頁面和 `/api/rooms/` 必須共用同一個網址來源，所有人開同一個 HTTPS 網址。房間資料保存在伺服器記憶體，服務重啟會清除房間。現有的 GitHub Pages 和單檔試玩版可玩單人，對戰需要房間服務。

測試多人服務與單人碰撞請執行 `node --test physics.test.mjs multiplayer.test.mjs`。

跨網路主機方案、Render 設定和驗證步驟請參見 INTERNET-DEPLOY.md。
