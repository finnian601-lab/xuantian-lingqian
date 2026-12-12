# 玄天上帝感應靈籤

[GitHub Pages 預覽](https://finnian601-lab.github.io/xuantian-lingqian/) · [另一個入口](https://xuantian-lingqian.shen601yan.chatgpt.site/) · [離線網頁](docs/index.html) · [資料與圖像來源](NOTICE.md)

在星空中存思、祝禱，親手從環繞身邊的四十九張牌中取出一張。籤面四句即為聖意，讀過後可依心中所問參看分項。全程無需填寫姓名或所問之事。

<p align="center">
  <img src="preview/contemplate.png" width="31%" alt="存思寶像與所問分類">
  <img src="preview/choose.png" width="31%" alt="星空中的環列卡牌">
  <img src="preview/read.png" width="31%" alt="依所問參看家宅分項">
</p>

## 如何使用

1. 清靜身心，存思寶像，心念所求。可先參看謀望、家宅、婚姻、失物、官事、行人、占病七項。
2. 按自己的節奏依次讀寶誥、御讚、祈籤祝文和舉籤念文，然後展牌。回看寶像後再按「開始祝禱」，會從寶誥起首。
3. 每張牌在洗牌時已對應一籤。選定哪張，就翻開哪張。「重新洗牌」會變換牌序。按「觀星」可環顧星空、切換北斗連線，按「回到牌前」回到原來的位置和牌序。
4. 手機上翻牌後，先看完整籤面。按「讀籤」或用一指向上滑，從聖意讀起。依所問選看相關分項，也可展開「解曰」和「字詞參看」。
5. 閱讀中或結束後，點擊小牌可放大查看，按「返回原處」收回。結束後可回看本籤，接續原來的進度。「開始新一次」清除本次結果，重新洗牌，回到存思。

| 裝置 | 選牌操作 |
| --- | --- |
| 電腦 | 指針移向左右邊緣使牌列轉動，回到中間停穩。也可拖動、用滾輪或觸控板瀏覽，點擊所選的牌。 |
| 鍵盤 | 左右方向鍵移動焦點，按 Enter 或空格取牌。 |
| 手機 | 向左或向右慢撥可逐張看，快撥可滑得更遠。轉動中可先輕觸停穩，再輕點取牌。 |

## 離線使用與資料

下載 [`docs/index.html`](docs/index.html) 的原始檔，在瀏覽器開啟即可。正文、星表、圖像與程式都在同一檔案裡。網頁可在不支援 WebGL 的環境下使用平面牌背。

取牌後，網頁使用瀏覽器的 `sessionStorage` 保留當前分頁的籤、牌序、閱讀階段和所讀分項。重新整理時會回到相應的階段，捲動位置可能改變。不同網站入口、瀏覽器和裝置不共用結果。瀏覽器封鎖儲存時，重新整理可能會失去本次結果。

## 開發與核對

第 4 版使用[金線坐像](src/assets/xuantian-seated-gold.svg)，取材與改繪說明見[圖像來源](NOTICE.md#圖像)。使用 Node.js 和 npm，在倉庫根目錄執行下列指令。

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
