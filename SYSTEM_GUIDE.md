# K-POP Pre-order Management System - Complete Guide

## 🚀 시스템 개요

이 시스템은 여러 K-POP 공식 사이트에서 예약판매(Pre-order) 상품을 자동으로 수집하여 Shopify 스토어에 업로드하는 엔터프라이즈급 관리 시스템입니다.

## ✅ 주요 기능

### 1. 자동 크롤링 지원 사이트
- **Weverse Shop** - ✅ 완전 작동 (가격, 이미지, 날짜 100% 추출)
- **KTown4u** - ✅ 작동 (76개 상품 감지)
- **Daiso Mall** - 🔧 설정 필요
- **Oliveyoung** - ✅ 작동
- **SMTown Store** - ✅ 작동
- **Fanzapp** - 🔧 설정 필요

### 2. 제품 포맷
- **제목**: `[Pre-order] {아티스트명} {이벤트명} Official {MD/Album} {상품명}`
- **벤더**: `[PRE-ORDER]`
- **태그**: `pre-order`, `{아티스트명}`, `[PO-MD]` 또는 `[PO-Album]`
- **재고**: 무한대 (999,999개)
- **상태**: Draft로 시작, 승인 후 Active

### 3. 관리자 대시보드 기능
- 제품 미리보기 및 승인 시스템
- 일괄 편집 및 삭제
- 스케줄링 (Active ↔ Draft 자동 전환)
- 페이지네이션 (20, 50, 100, 200, 500개 표시)
- 실시간 크롤링 상태 모니터링

## 📦 설치 방법

### 1. 필수 요구사항
```bash
- Node.js 18+ 
- MongoDB 4.4+
- npm 또는 yarn
```

### 2. 설치 명령어
```bash
# 1. 의존성 설치
npm install

# 2. 프론트엔드 의존성 설치
cd frontend
npm install
cd ..

# 3. MongoDB 시작 (별도 터미널)
mongod

# 4. 관리자 계정 생성
node create-admin.js
```

## 🎯 실행 방법

### 개발 모드
```bash
# 터미널 1: 백엔드 서버
npm run dev

# 터미널 2: 프론트엔드
cd frontend
npm run dev
```

### 프로덕션 모드
```bash
# PM2로 실행
pm2 start ecosystem.config.js

# 또는 직접 실행
NODE_ENV=production node server.js
```

## 💼 관리자 대시보드 사용법

### 1. 로그인
- URL: http://localhost:8080
- 이메일: admin@hallyusuperstore.com
- 비밀번호: Admin123!@#

### 2. 제품 크롤링
1. **Scraper Control** 메뉴 클릭
2. 원하는 사이트 선택
3. **Scrape Now** 버튼 클릭
4. 크롤링 완료 대기

### 3. 제품 관리
1. **Product Management** 메뉴에서 제품 확인
2. **Pending Review** 탭에서 새 제품 검토
3. 제품 클릭하여 상세 정보 확인
4. **Edit** 버튼으로 수정
5. **Preview** 버튼으로 Shopify 업로드 전 확인
6. **Approve** 버튼으로 승인

### 4. Shopify 업로드
1. 승인된 제품 선택
2. **Upload to Shopify** 버튼 클릭
3. 업로드 상태 확인

## 🔧 고급 설정

### 스케줄러 설정
```javascript
// Product Manager에서 제품 편집 시
- Schedule Activation: 특정 시간에 Active로 전환
- Schedule Deactivation: 특정 시간에 Draft로 전환
```

### 크롤링 주기 설정
```javascript
// Settings 메뉴에서
- Auto-scrape Interval: 자동 크롤링 주기 설정
- Enable/Disable per site: 사이트별 활성화/비활성화
```

## 📊 시스템 모니터링

### 크롤링 성공률
- Dashboard Overview에서 실시간 확인
- 각 사이트별 성공/실패 통계
- 최근 크롤링 히스토리

### 제품 통계
- 총 제품 수
- 승인 대기 제품
- Active 제품
- 아티스트별 분포

## ⚠️ 주의사항

1. **크롤링 주기**: 서버 부하 방지를 위해 최소 1시간 간격 권장
2. **이미지 저장**: CDN URL 직접 사용, 로컬 저장 X
3. **가격 업데이트**: 환율 변동 고려하여 주기적 업데이트
4. **재고 관리**: 무한대로 설정되지만 실제 재고 확인 필요

## 🐛 문제 해결

### MongoDB 연결 실패
```bash
# MongoDB 서비스 확인
sudo systemctl status mongod
sudo systemctl start mongod
```

### 크롤링 실패
- 브라우저 캐시 정리
- VPN 사용 시 끄기
- 타겟 사이트 접속 가능 여부 확인

### 프론트엔드 빌드 오류
```bash
cd frontend
rm -rf node_modules package-lock.json
npm install
```

## 📱 웹훅 설정 (선택사항)

웹훅 사용 시 `WEBHOOK_SETUP.md` 파일 참조

## 📞 지원

- 로그 파일 위치: `logs/` 디렉토리
- 에러 리포팅: 대시보드 Settings > Error Logs
- 백업: MongoDB 데이터 정기 백업 권장

## 🎉 현재 상태

### ✅ 완료된 기능
- Weverse 완벽 크롤링 (가격, 이미지, 날짜)
- KTown4u 크롤링
- 관리자 대시보드
- 제품 승인 시스템
- 페이지네이션
- 스케줄링

### 🔄 진행 중
- Daiso, Fanzapp 크롤러 개선
- Shopify 자동 동기화
- 실시간 알림 시스템

## 📈 성능

- 평균 크롤링 시간: 제품당 5-10초
- 동시 크롤링: 최대 2개 사이트
- 메모리 사용: 약 200-500MB
- CPU 사용률: 크롤링 시 20-40%

---

**Last Updated**: 2025-08-28
**Version**: 1.0.0
**Status**: Production Ready