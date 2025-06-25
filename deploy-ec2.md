# AWS EC2 배포 가이드 🚀

## 1. EC2 인스턴스 생성

### 1.1 AWS 콘솔 접속
- AWS Management Console → EC2 서비스

### 1.2 인스턴스 시작
1. **인스턴스 시작** 클릭
2. **이름 및 태그**: `hiphop-quiz-app`
3. **애플리케이션 및 OS 이미지**: Amazon Linux 2023 (무료)
4. **인스턴스 유형**: t2.micro (무료 티어)
5. **키 페어**: 새 키 페어 생성 또는 기존 키 선택
6. **네트워크 설정**: 
   - 보안 그룹: 새 보안 그룹 생성
   - SSH (포트 22): 내 IP에서
   - HTTP (포트 80): 어디서든
   - HTTPS (포트 443): 어디서든 (선택사항)

### 1.3 인스턴스 시작
- **인스턴스 시작** 클릭
- 키 페어 파일(.pem) 다운로드 및 안전한 곳에 저장

## 2. EC2 인스턴스 접속

### 2.1 SSH 접속
```bash
# 키 파일 권한 설정
chmod 400 your-key-pair.pem

# SSH 접속
ssh -i your-key-pair.pem ec2-user@your-ec2-public-ip
```

### 2.2 시스템 업데이트
```bash
sudo yum update -y
```

## 3. 웹 서버 설치 및 설정

### 3.1 Apache 웹 서버 설치
```bash
# Apache 설치
sudo yum install httpd -y

# Apache 시작 및 자동 시작 설정
sudo systemctl start httpd
sudo systemctl enable httpd

# 방화벽에서 HTTP 허용
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --reload
```

### 3.2 Nginx 설치 (Apache 대신 사용 가능)
```bash
# Nginx 설치
sudo yum install nginx -y

# Nginx 시작 및 자동 시작 설정
sudo systemctl start nginx
sudo systemctl enable nginx

# 방화벽에서 HTTP 허용
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --reload
```

## 4. 애플리케이션 파일 업로드

### 4.1 SCP를 사용한 파일 업로드
```bash
# 로컬에서 실행
scp -i your-key-pair.pem -r /path/to/hiphop-quiz-app/* ec2-user@your-ec2-public-ip:/var/www/html/
```

### 4.2 Git을 사용한 파일 업로드
```bash
# EC2에서 실행
cd /var/www/html
sudo yum install git -y
git clone https://github.com/yourusername/hiphop-quiz-app.git .
```

### 4.3 수동 파일 업로드
```bash
# EC2에서 실행
cd /var/www/html
sudo nano index.html
# 파일 내용 복사/붙여넣기

sudo nano styles.css
# CSS 내용 복사/붙여넣기

sudo nano script.js
# JavaScript 내용 복사/붙여넣기

# JSON 파일들도 동일하게 업로드
```

## 5. 파일 권한 설정

```bash
# 웹 디렉토리 권한 설정
sudo chown -R apache:apache /var/www/html
sudo chmod -R 755 /var/www/html

# Nginx 사용 시
sudo chown -R nginx:nginx /var/www/html
sudo chmod -R 755 /var/www/html
```

## 6. SSL 인증서 설정 (선택사항)

### 6.1 Let's Encrypt SSL 인증서
```bash
# Certbot 설치
sudo yum install certbot python3-certbot-apache -y

# SSL 인증서 발급
sudo certbot --apache -d your-domain.com

# 자동 갱신 설정
sudo crontab -e
# 다음 줄 추가: 0 12 * * * /usr/bin/certbot renew --quiet
```

## 7. 도메인 연결 (선택사항)

### 7.1 Route 53 설정
1. AWS Route 53에서 호스팅 영역 생성
2. A 레코드 생성: `your-domain.com` → EC2 퍼블릭 IP
3. 네임서버를 도메인 등록업체에 설정

### 7.2 외부 도메인 사용
- 도메인 등록업체에서 A 레코드 설정
- `your-domain.com` → EC2 퍼블릭 IP

## 8. 성능 최적화

### 8.1 Gzip 압축 활성화
```bash
# Apache
sudo nano /etc/httpd/conf/httpd.conf
# 다음 내용 추가:
LoadModule deflate_module modules/mod_deflate.so
<Location />
    SetOutputFilter DEFLATE
    SetEnvIfNoCase Request_URI \.(?:gif|jpe?g|png)$ no-gzip dont-vary
</Location>

# Apache 재시작
sudo systemctl restart httpd
```

### 8.2 브라우저 캐싱 설정
```bash
# Apache
sudo nano /etc/httpd/conf/httpd.conf
# 다음 내용 추가:
<IfModule mod_expires.c>
    ExpiresActive On
    ExpiresByType text/css "access plus 1 month"
    ExpiresByType application/javascript "access plus 1 month"
    ExpiresByType image/png "access plus 1 month"
    ExpiresByType image/jpg "access plus 1 month"
    ExpiresByType image/jpeg "access plus 1 month"
    ExpiresByType image/gif "access plus 1 month"
</IfModule>

# Apache 재시작
sudo systemctl restart httpd
```

## 9. 모니터링 및 로그

### 9.1 로그 확인
```bash
# Apache 로그
sudo tail -f /var/log/httpd/access_log
sudo tail -f /var/log/httpd/error_log

# Nginx 로그
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

### 9.2 시스템 모니터링
```bash
# 시스템 리소스 확인
htop
df -h
free -h
```

## 10. 백업 및 유지보수

### 10.1 자동 백업 스크립트
```bash
#!/bin/bash
# backup.sh
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/home/ec2-user/backups"
SOURCE_DIR="/var/www/html"

mkdir -p $BACKUP_DIR
tar -czf $BACKUP_DIR/hiphop-quiz-app_$DATE.tar.gz -C $SOURCE_DIR .

# 30일 이상 된 백업 삭제
find $BACKUP_DIR -name "*.tar.gz" -mtime +30 -delete
```

### 10.2 Cron 작업 설정
```bash
# 백업 스크립트를 매일 실행
crontab -e
# 다음 줄 추가: 0 2 * * * /home/ec2-user/backup.sh
```

## 11. 문제 해결

### 11.1 웹 서버가 시작되지 않는 경우
```bash
# 서비스 상태 확인
sudo systemctl status httpd
sudo systemctl status nginx

# 포트 사용 확인
sudo netstat -tlnp | grep :80
```

### 11.2 파일 권한 문제
```bash
# 권한 재설정
sudo chown -R apache:apache /var/www/html
sudo chmod -R 755 /var/www/html
```

### 11.3 방화벽 문제
```bash
# 방화벽 상태 확인
sudo firewall-cmd --list-all

# HTTP 포트 허용
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --reload
```

## 12. 비용 최적화

### 12.1 인스턴스 크기 조정
- t2.micro (무료 티어)로 시작
- 필요에 따라 t2.small, t2.medium으로 업그레이드

### 12.2 예약 인스턴스
- 장기 사용 시 예약 인스턴스로 비용 절약

### 12.3 Auto Scaling
- 트래픽에 따른 자동 확장/축소 설정

## 13. 보안 강화

### 13.1 보안 그룹 설정
- 필요한 포트만 열기 (22, 80, 443)
- 특정 IP에서만 SSH 접속 허용

### 13.2 정기 업데이트
```bash
# 시스템 업데이트
sudo yum update -y

# 보안 업데이트만
sudo yum update --security -y
```

---

**배포 완료 후 접속 URL**: `http://your-ec2-public-ip` 