# 資料、圖像與程式來源

網頁「關於」與離線檔保留來源連結及第三方聲明。各項材料的授權範圍分別列示，本倉庫未另行設定涵蓋全部內容的統一授權。

## 儀文與籤本

以三家本《道藏》第 36 冊第 337 至 355 頁所收《玄天上帝百字聖號》為校讀依據，參照 [影印本](https://homeinmists.ilotus.org/docs/S36.pdf) 與 [Kanripo 電子轉錄](https://github.com/kanripo/KR5h0052)。斷句及顯示字形經整理。第 21 籤沒有獨立的行人詩，依原文參看解曰。詞義參考資料列於[隨文釋詞](src/data/reading-support.json)的 sources 欄。

## 圖像

- [存思寶像](src/assets/xuantian-seated-gold.svg)依國立臺灣歷史博物館藏清代[《玄帝畫像掛軸》](https://collections.nmth.gov.tw/CollectionContent.aspx?RNO=2005.004.0007&a=132)（登錄號 2005.004.0007）重新勾繪。取坐像與足下龜蛇，略去樹木等襯景，改用金線設色，衣褶及紋飾有所取捨。尊稱參照[鳳山北極殿](https://www.peichi.org/index.php?ban=belief&parent_id=12)。
- [參考影像](https://tcmb.culture.tw/zh-tw/detail?id=11000026240&indexCode=MOCCOLLECTIONS)由文化部典藏網依 [CC BY 3.0 TW 及後續版本](https://creativecommons.org/licenses/by/3.0/tw/) 授權。網頁另保留[該影像](src/assets/xuantian-source-nmth-2005.004.0007.jpg)作金線圖載入失敗時的備用圖。
- 牌背符形取鎮天寶符樣式，邊飾與符形為網頁用圖稿。朱印依三家本《道藏》第 3 冊第 1060 頁《靈寶無量度人上經大法》所刊印圖取線轉朱，見[影印本](https://homeinmists.ilotus.org/docs/S03.pdf)。
- README 中的三張圖為本網頁的瀏覽器實際畫面。

## 星空與程式

- 恆星資料採用 XHIP 經 [d3-celestial](https://github.com/ofrohn/d3-celestial/blob/master/data/stars.6.json) 整理的資料，保留 5,044 筆 HIP 編號、J2000 赤經赤緯、視星等與色指數，轉為緊湊陣列。[BSD-3-Clause 聲明](src/data/LICENSE-d3-celestial.txt)
- 北斗對照的七個 HIP 編號及連線順序取自 [Stellarium 中國星空文化資料](https://github.com/Stellarium/stellarium-skycultures/blob/master/chinese/index.json)，只提取北斗部分，依網頁視角投影。[來源及署名](https://github.com/Stellarium/stellarium-skycultures/blob/master/chinese/description.md) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- 三維渲染使用 [Three.js](https://github.com/mrdoob/three.js/blob/r187/LICENSE)，MIT 授權文字內嵌在發行檔。構建工具為 [esbuild](https://github.com/evanw/esbuild/blob/main/LICENSE.md)。
