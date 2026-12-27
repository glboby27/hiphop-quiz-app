# 🎵 힙합 댄스 퀴즈 앱

힙합 댄스의 역사와 기술을 배우는 인터랙티브 퀴즈 애플리케이션입니다.

## 🎯 주요 기능

- **다양한 문제 유형**: 기초, 팝핑, 락킹, 하우스, 경기 규정 등 (브레이킹은 과목에서 제외)
- **우선순위 필터링**: 높음(10점), 보통(5점) 문제 선택
- **자기 채점과 복습**: 알았음/몰랐음으로 채점하고 몰랐던 문제만 다시 풀기
- **분야 선택**: 원하는 분야만 출제, 최근에 나온 문제는 뒤로 미룸
- **타이머 기능**: 설정 가능한 시간 제한
- **일시정지/재생**: 타이머 제어 기능
- **자동 넘김**: 설정 가능한 자동 다음 문제 이동
- **반응형 디자인**: 모바일/데스크톱 최적화
- **설정 저장**: 사용자 선호도 로컬 저장

## 🚀 배포 방법

### Cloudflare Workers (현재 사용 중)

`main`에 병합하면 GitHub Actions(`.github/workflows/deploy.yml`)가 자동으로 배포합니다. 저장소 시크릿 `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`가 필요합니다. 직접 배포하려면:

```bash
npx wrangler deploy
```

공개할 파일은 `.assetsignore`에서 정합니다.

### GitHub Pages (무료, 추천)

1. **GitHub 저장소 생성**
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/yourusername/hiphop-quiz-app.git
   git push -u origin main
   ```

2. **GitHub Pages 활성화**
   - GitHub 저장소 → Settings → Pages
   - Source: Deploy from a branch
   - Branch: main
   - Folder: / (root)
   - Save

3. **배포 완료**
   - 몇 분 후 `https://yourusername.github.io/hiphop-quiz-app`에서 접근 가능

### Netlify (무료)

1. **Netlify 계정 생성**: https://netlify.com

2. **배포 방법**
   - **방법 1**: GitHub 저장소 연결
     - New site from Git → GitHub → 저장소 선택
   - **방법 2**: 파일 드래그 앤 드롭
     - 프로젝트 폴더를 Netlify 대시보드에 드래그

3. **도메인 설정**
   - 자동으로 `random-name.netlify.app` 할당
   - 커스텀 도메인 설정 가능

### Vercel (무료)

1. **Vercel 계정 생성**: https://vercel.com

2. **배포**
   ```bash
   npm install -g vercel
   vercel
   ```

3. **GitHub 연동**
   - GitHub 저장소 연결 후 자동 배포

### Firebase Hosting (무료)

1. **Firebase CLI 설치**
   ```bash
   npm install -g firebase-tools
   ```

2. **Firebase 프로젝트 설정**
   ```bash
   firebase login
   firebase init hosting
   ```

3. **배포**
   ```bash
   firebase deploy
   ```

## 📁 프로젝트 구조

```
hiphop-quiz-app/
├── index.html          # 메인 HTML 파일
├── styles.css          # 스타일시트
├── script.js           # JavaScript 로직
├── hiphop_quiz_*.json  # 퀴즈 데이터 파일들
└── README.md           # 프로젝트 설명
```

## 🛠️ 로컬 개발

1. **로컬 서버 실행**
   ```bash
   # Python 3
   python3 -m http.server 8000
   
   # Node.js (http-server)
   npx http-server
   
   # PHP
   php -S localhost:8000
   ```

2. **브라우저에서 접속**
   ```
   http://localhost:8000
   ```

## 📱 사용법

1. **퀴즈 설정**
   - 문제 수 선택 (5, 10, 15, 20문제)
   - 생각할 시간 설정 (5초 ~ 1분, 무제한)
   - 중요도 선택 (높음만, 보통까지)
   - 답 보는 시간 설정 (채점할 때까지, 3초, 5초, 10초. 긴 답은 자동으로 더 오래 표시)
   - 분야 선택

2. **퀴즈 진행**
   - 타이머에 따라 자동으로 답안 표시
   - 일시정지/재생 버튼으로 타이머 제어
   - 건너뛰기 버튼으로 다음 문제 이동
   - 키보드: 스페이스(답 보기), ←(몰랐음), →(알았음), P(일시정지)

3. **결과 확인**
   - 점수와 몰랐던 문제, 알았던 문제 확인
   - 몰랐던 문제만 다시 풀거나 같은 설정으로 새 퀴즈 시작

## 🎨 기술 스택

- **HTML5**: 시맨틱 마크업
- **CSS3**: 레코드/톤암 애니메이션, 반응형 디자인
- **JavaScript (ES6+)**: 클래스 기반 구조, 비동기 처리
- **LocalStorage**: 사용자 설정 저장

## 📊 퀴즈 데이터

- **기초와 역사**: 힙합 문화의 기원과 발전
- **팝핑**: 서부 힙합 댄스 스타일
- **락킹**: 캘리포니아 스타일
- **하우스**: 클럽 댄스 스타일
- **웨킹**: 디스코 문화 기반
- **기타**: 워밍업, 리듬, 교육, 리커버리, 리더십

## 🔧 커스터마이징

### 새로운 문제 추가
1. JSON 파일에 문제 추가. 답이 비어 있으면 앱에 나오지 않음 (새 파일이면 `script.js`의 `QUIZ_FILES`에도 등록)
2. `priority` 값 설정 (0, 5, 10)
3. `category`와 `subcategory` 설정

### 스타일 수정
- `styles.css`에서 색상, 폰트, 레이아웃 수정
- 분야별 배경색은 `script.js`의 `SLEEVES`에서 수정

### 기능 확장
- `script.js`에서 새로운 기능 추가
- 타이머 로직, 문제 선택 알고리즘 수정 가능

## 📄 라이선스

MIT License - 자유롭게 사용, 수정, 배포 가능

## 🤝 기여하기

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📞 문의

프로젝트에 대한 질문이나 제안사항이 있으시면 이슈를 생성해주세요.

---

**즐거운 힙합 댄스 학습 되세요! 🕺💃** 