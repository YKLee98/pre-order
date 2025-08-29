# K-POP Pre-order Scraping System 사용 가이드

## 🚀 시스템 시작 방법

### 1. 빠른 시작 (추천)
```bash
# 전체 시스템 자동 시작
node start-all.js
```

### 2. 개별 시작
```bash
# 1) MongoDB 시작 (이미 실행중이면 생략)
mongod

# 2) 백엔드 서버 시작
npm run dev

# 3) 프론트엔드 시작 (새 터미널)
cd frontend
npm run dev

# 4) ngrok 설정 (선택사항 - Webhook 사용시)
node setup-ngrok.js
```

## 📱 시스템 접속

- **프론트엔드**: http://localhost:5173
- **백엔드 API**: http://localhost:3000
- **기본 관리자 계정**:
  - Username: `admin`
  - Password: `admin123`

## 🎯 주요 기능

### 1. 아티스트별 스크래핑
1. Dashboard → Scraper 메뉴 클릭
2. 상단 "Artist-Specific Scraping" 섹션에서 아티스트 선택
3. "Scrape Artist" 버튼 클릭
4. 해당 아티스트의 pre-order 제품만 수집

### 2. 제품 관리
1. Dashboard → Products 메뉴 클릭
2. **Pending Review**: 새로 스크래핑된 제품 (검토 필요)
3. **Draft**: Shopify에 draft로 저장된 제품
4. **Active**: Shopify에 공개된 제품

### 3. 제품 편집
- **Edit 버튼**: 제품 정보 수정
  - 제목, 가격, 이미지, 태그 등 편집 가능
  - 할인율 적용 기능 (10%, 15%, 20%, 25%, 30%, 40%, 50%)
  - 이미지 추가/삭제/순서 변경
  
### 4. 제품 승인 (Approve)
- **Approve 버튼**: 제품을 Shopify에 draft로 업로드
- 승인된 제품은 자동으로:
  - Shopify에 draft 상태로 생성
  - 무한 재고(999999)로 설정
  - Pre-order 태그 자동 추가

### 5. 가격 설정
- **Price**: 판매 가격
- **Compare Price**: 원래 가격 (할인 전)
- 할인율 선택시 자동 계산

## 📋 제품 제목 형식
자동으로 다음 형식으로 생성:
```
[Pre-order] {아티스트명} {이벤트명} Official {MD/Album} {제품명}
```

## 🏷️ 자동 태그
- `pre-order`
- `{아티스트명}`
- `[PO-MD]` 또는 `[PO-Album]`

## ⚙️ 환경 설정 (.env)
```env
# MongoDB
MONGODB_URI=mongodb://localhost:27017/kpop-manager

# Shopify
SHOPIFY_SHOP_DOMAIN=hallyusuperstore19.myshopify.com
SHOPIFY_ADMIN_ACCESS_TOKEN=your_token
SHOPIFY_API_VERSION=2025-01

# JWT
JWT_SECRET=your_secret_key

# ngrok (자동 설정됨)
NGROK_URL=https://xxxxx.ngrok.io
WEBHOOK_URL=https://xxxxx.ngrok.io/api/webhooks
```

## 🔧 문제 해결

### 이미지가 표시되지 않을 때
- Edit 버튼 클릭 → Images 섹션에서 URL 확인
- 잘못된 URL 삭제 후 새 URL 추가

### 가격이 잘못 표시될 때
- Edit 버튼 클릭 → Price/Compare Price 수정
- 할인율 적용으로 자동 계산 가능

### 아티스트 목록이 안 보일 때
- 페이지 새로고침 (F5)
- 백엔드 서버 재시작

## 📦 지원 사이트
- Weverse Shop
- Daiso
- Olive Young
- Ktown4u
- Fanz App
- SM Town

## 🎨 지원 아티스트 (28개 그룹)
BTS, SEVENTEEN, Stray Kids, TXT, ENHYPEN, ATEEZ, NCT Dream, NCT 127, 
TREASURE, THE BOYZ, ZEROBASEONE, RIIZE, BOYNEXTDOOR, TWS, NewJeans, 
LE SSERAFIM, IVE, aespa, NMIXX, ILLIT, BABYMONSTER, BLACKPINK, TWICE, 
ITZY, (G)I-DLE, fromis_9, KISS OF LIFE, KATSEYE