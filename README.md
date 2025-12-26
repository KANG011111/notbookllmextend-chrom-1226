# NotebookLLM Chrome Extension

一個功能強大的 Chrome 擴充功能，專為提升 Google NotebookLLM 的使用體驗而設計。它提供了一系列自動化工具，幫助您更有效率地管理筆記與來源。

## ✨ 主要功能

*   **🗑️ 清空記事 (Delete Notes)**
    *   一鍵刪除右側面板中的所有筆記。
    *   具備防呆機制，避免誤刪聊天記錄。

*   **☑️ 移除來源 (Delete Checked Sources)**
    *   批次刪除左側列表中「已勾選」的來源檔案。
    *   自動偵測並點擊來源選單，省去手動一個一個刪除的麻煩。
    *   *注意：請確保只勾選您想要刪除的來源。*

*   **🔄 轉換筆記為來源 (Convert All Notes)**
    *   自動將現有的筆記轉換為來源內容，方便整合與引用。

*   **💾 儲存對話至記事 (Save Chat to Notes)**
    *   將目前的 AI 對話記錄保存為一份新的筆記，方便日後查閱。

*   **🚀 一鍵雙殺 (Delete Notes + Checked)**
    *   同時執行「清空記事」與「移除勾選來源」，一次整理乾淨。

## 🛠️ 安裝教學

1.  **下載程式碼**
    *   點擊 Code > Download ZIP 下載此專案，或使用 git clone：
        ```bash
        git clone https://github.com/KANG011111/notbookllmextend-chrom-1226.git
        ```
2.  **開啟 Chrome 擴充功能管理頁面**
    *   在瀏覽器網址列輸入 `chrome://extensions/` 並前往。
3.  **開啟開發人員模式**
    *   在頁面右上角，將「開發人員模式 (Developer mode)」的開關打開。
4.  **載入未封裝擴充功能**
    *   點擊左上角的「載入未封裝項目 (Load unpacked)」。
    *   選擇本專案的資料夾。
5.  **完成！**
    *   您現在應該能在瀏覽器工具列看到擴充功能的圖示。進入 NotebookLLM 頁面即可開始使用。

## 📖 使用說明

1.  進入 [Google NotebookLLM](https://notebookllm.google.com/) 並打開您的筆記本。
2.  點擊瀏覽器右上角的擴充功能圖示。
3.  在彈出視窗中選擇您要執行的功能按鈕。
4.  程式會自動在網頁上模擬點擊操作，請等待執行完成提示。

## ⚠️ 注意事項

*   本外掛透過模擬使用者點擊 (Dom Manipulation) 運作，若 NotebookLLM 介面改版可能會導致功能暫時失效。
*   執行「刪除」類功能前，請務必確認您的資料已備份或不再需要。
