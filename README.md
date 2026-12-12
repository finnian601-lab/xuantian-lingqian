# 玄天上帝感應靈籤

[GitHub Pages 預覽](https://finnian601-lab.github.io/xuantian-lingqian/) · [另一個入口](https://xuantian-lingqian.shen601yan.chatgpt.site/) · [離線網頁](docs/index.html) · [資料與圖像來源](NOTICE.md)

在星空中存思、祝禱，親手從環繞身邊的四十九張牌中取出一張。先讀聖意，再依心中所問參看分項。全程無需填寫姓名或所問之事。

<p align="center">
  <img src="preview/contemplate.png" width="31%" alt="存思寶像與所問分類">
  <img src="preview/choose.png" width="31%" alt="星空中的環列卡牌">
  <img src="preview/read.png" width="31%" alt="依所問參看家宅分項">
</p>

## 如何使用

1. 清靜身心，存思寶像，心念所求。可先參看謀望、家宅、婚姻、失物、官事、行人、占病七項。
2. 按自己的節奏依次讀寶誥、御讚、祈籤祝文和舉籤念文，然後展牌。
3. 洗牌時已確定每一張對應的籤。選定哪張，就翻開哪張。環顧星空後回到選牌，原有牌序不變。
4. 得籤先讀聖意，依所問選看相關分項。可展開「解曰」和「字詞參看」。
5. 結束後仍可回看本籤。「開始新一次」清除本次結果，重新洗牌，回到存思。

| 裝置 | 選牌操作 |
| --- | --- |
| 電腦 | 指針移向左右邊緣使牌列轉動，回到中間停穩。也可拖動、用滾輪或觸控板瀏覽，點擊所選的牌。 |
| 鍵盤 | 左右方向鍵移動焦點，按 Enter 或空格取牌。 |
| 手機 | 左右撥動，轉動中可先輕觸停穩，再輕點取牌。 |

## 離線使用與資料

下載 [`docs/index.html`](docs/index.html) 的原始檔，在瀏覽器開啟即可。正文、星表、圖像與程式都在同一檔案裡。網頁可在不支援 WebGL 的環境下使用平面牌背。

網頁使用瀏覽器的 `sessionStorage` 保留當前分頁的籤、牌序和所讀分項。不同網站入口、瀏覽器和裝置不共用結果。瀏覽器封鎖儲存時，重新整理可能會失去本次結果。

## 開發與核對

使用 Node.js 和 npm，在倉庫根目錄執行下列指令。

```sh
npm ci
npm run build
npm test
```

- [`src/index.source.html`](src/index.source.html) 與各樣式表負責頁面及排版。
- [`src/app.js`](src/app.js) 負責存思、選牌、回看與閱讀。[空間投影](src/space.js)和[牌面材質](src/material.js)共用視角。
- [籤文與祝禱文字](src/data/content.json)和[詞義與對應位置](src/data/reading-support.json)可逐條檢視。
- [`build.mjs`](build.mjs) 核對四段儀文、四十九籤與三百九十一首詩的結構，檢查每處釋詞與原文的對應，再生成離線網頁。`npm test` 在記憶體內重建成品，與已提交的網頁逐位元組比對。

GitHub Pages 使用 `main` 分支的 `/docs` 目錄。修改來源後，將更新的來源和重新生成的 `docs/index.html` 一併提交。[GitHub Pages 發布設定](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
