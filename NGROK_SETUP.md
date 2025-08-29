# ngrok 설정 가이드

## ngrok 포트 설정

이 프로젝트는 **포트 3000**을 사용합니다.

## ngrok 실행 방법

1. 서버 먼저 시작:
```bash
npm start
```

2. 새 터미널에서 ngrok 실행:
```bash
ngrok http 3000
```

3. ngrok이 제공하는 URL (예: https://xxxxx.ngrok.io)을 확인

4. .env 파일에서 WEBHOOK_BASE_URL 업데이트:
```env
WEBHOOK_BASE_URL=https://xxxxx.ngrok.io
```

5. Shopify 웹훅 설정을 위해 WEBHOOK_SETUP.md 참고

## 프론트엔드 접속

- 로컬: http://localhost:3000
- ngrok: https://xxxxx.ngrok.io

## 기본 로그인 정보

- Username: admin
- Password: admin123

## 주의사항

- ngrok URL은 재시작할 때마다 변경됩니다
- 프로덕션 환경에서는 고정 도메인 사용을 권장합니다