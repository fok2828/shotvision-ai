# ShotVision AI — 籃球投籃 AI 分析 App

結合 **React Native (Expo)** 手機端、**Python FastAPI + OpenCV/MediaPipe** 影像分析後端，以及 **Firebase (Auth / Firestore / Cloud Storage)** 雲端儲存的籃球投籃分析系統。

## 專案結構
- `backend/`: Python FastAPI CV 分析後端（4 點球場透視校準、球體追蹤與自動切球、人體骨架分析、拋物線物理引擎與進球類型分類）
- `mobile/`: React Native (Expo + TypeScript) 手機 App（錄影/選取影片、4 點校準 UI、深色運動數據儀表板）
- `firebase/`: Firebase 設定檔、`firestore.rules`、`storage.rules` 與 Emulator 配置

## 啟動步驟

### 1. 後端 CV 伺服器
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
執行後端測試（含合成投籃影片自動產生與驗證）：
```bash
python3 -m unittest discover -s tests -v
```

### 2. Firebase Emulator（選用）
```bash
cd firebase
npx firebase-tools@latest emulators:start
```

### 3. 手機端 Expo App
```bash
cd mobile
cp .env.example .env
npm install
npx expo start
```
