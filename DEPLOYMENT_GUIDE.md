# ShotVision AI 免費雲端架設與手機 APK 打包完整教學

本指南說明如何利用 **免費額度雲端服務** 架設整套 ShotVision AI，並打包成 Android APK 安裝到手機上實測。

---

## 免費方案架構選型

| 模組 | 推薦免費平台 | 免費額度與優勢 |
| :--- | :--- | :--- |
| **Python CV 後端** | **Hugging Face Spaces (Docker)** | 免費提供 **2 vCPU + 16 GB RAM** 與 HTTPS API 網址，遠勝一般免費 PaaS（512MB RAM 跑 OpenCV/MediaPipe 容易 OOM）。 |
| **資料庫 / 會員 / 影片** | **Firebase (Spark / 免費額度)** | Auth（免費）、Firestore（1GB 儲存、每日 5 萬次讀取 / 2 萬次寫入）、Cloud Storage（免費額度內）。 |
| **手機 APK 打包** | **Expo EAS Build (Free Tier)** | 每月提供免費雲端打包額度，直接產出 `.apk` 下載連結與 QR Code。 |

*(備選：若習慣 Google Cloud，亦可使用 **Cloud Run**，每月提供 200 萬次請求與 360,000 GB-秒免費額度，但需綁定計費帳號。)*

---

## 步驟一：建立 Firebase 專案與設定

1. 前往 [Firebase Console](https://console.firebase.google.com/) 建立新專案（例如 `shotvision-ai`）。
2. **啟用 Authentication**：
   - 進入 **Build > Authentication > Sign-in method**，啟用 **Email/Password**。
3. **建立 Cloud Firestore**：
   - 進入 **Build > Firestore Database > Create database**，選擇離台灣最近的區域（如 `asia-east1`）。
   - 將本專案 `firebase/firestore.rules` 的內容貼上並發佈（Publish）。
4. **啟用 Cloud Storage**（選用）：
   - 進入 **Build > Storage** 建立預設貯體，並套用 `firebase/storage.rules`。
5. **取得金鑰**：
   - **給手機端用**：Project Settings > General > Your apps > 新增 Web App，記下 `apiKey`、`authDomain`、`projectId`、`storageBucket`、`messagingSenderId`、`appId`。
   - **給後端用**：Project Settings > Service accounts > **Generate new private key** 下載 `serviceAccountKey.json`。

---

## 步驟二：部署 Python CV 後端至 Hugging Face Spaces（免費 16GB RAM）

1. 註冊並登入 [Hugging Face](https://huggingface.co/)。
2. 點擊右上角 **New Space**：
   - Space name：`shotvision-cv-backend`
   - SDK：選擇 **Docker**（Blank template）
   - Hardware：**CPU basic · 2 vCPU · 16 GB · FREE**
   - Visibility：Public 或 Private 皆可
3. 將本專案 `backend/` 資料夾內的檔案（包含 `Dockerfile`、`requirements.txt`、`app/`）上傳或透過 Git push 至該 Space。
4. 若需寫入 Firebase：
   - 在 Space 的 **Settings > Variables and secrets** 新增：
     - `SHOTVISION_DEV_MODE` = `0`（若想先免登入測試可設 `1`）
     - `FIREBASE_PROJECT_ID` = 您的 Firebase Project ID
     - Secret：`GOOGLE_APPLICATION_CREDENTIALS_JSON`（或直接上傳服務帳號憑證並設定路徑）
5. 等待約 3–5 分鐘建置完成後，您會取得一個免費 HTTPS 端點，例如：
   `https://<您的帳號>-shotvision-cv-backend.hf.space`
   瀏覽 `/health` 確認回傳 `{"status":"ok","service":"shotvision-cv"}` 即成功。

---

## 步驟三：設定環境變數並打包手機 APK

1. 在電腦進入 `mobile/` 目錄，建立 `.env`：
   ```env
   EXPO_PUBLIC_API_URL=https://<您的帳號>-shotvision-cv-backend.hf.space
   EXPO_PUBLIC_USE_FIREBASE_EMULATOR=false
   EXPO_PUBLIC_FIREBASE_API_KEY=您的API_KEY
   EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=您的專案.firebaseapp.com
   EXPO_PUBLIC_FIREBASE_PROJECT_ID=您的PROJECT_ID
   EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=您的專案.appspot.com
   EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=您的SENDER_ID
   EXPO_PUBLIC_FIREBASE_APP_ID=您的APP_ID
   ```
2. 安裝依賴並使用已設定好的 `eas.json` 打包 APK：
   ```bash
   cd mobile
   npm install
   npm install -g eas-cli
   eas login
   eas build -p android --profile preview
   ```
3. 編譯完成後，用 Android 手機掃描終端機顯示的 QR Code 即可下載安裝 `.apk` 實測！
