#!/bin/bash

# 힙합 댄스 퀴즈 앱 EC2 배포 스크립트 (Nginx 버전)
# 사용법: ./deploy-nginx.sh your-key-pair.pem your-ec2-public-ip

set -e

# 색상 정의
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 로그 함수
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 인수 확인
if [ $# -ne 2 ]; then
    log_error "사용법: $0 <key-pair-file> <ec2-public-ip>"
    echo "예시: $0 my-key.pem 12.34.56.78"
    exit 1
fi

KEY_FILE=$1
EC2_IP=$2
REMOTE_USER="ec2-user"
REMOTE_DIR="/usr/share/nginx/html"

# 키 파일 존재 확인
if [ ! -f "$KEY_FILE" ]; then
    log_error "키 파일을 찾을 수 없습니다: $KEY_FILE"
    exit 1
fi

# 키 파일 권한 설정
log_info "키 파일 권한 설정 중..."
chmod 400 "$KEY_FILE"

# 연결 테스트
log_info "EC2 인스턴스 연결 테스트 중..."
if ! ssh -i "$KEY_FILE" -o ConnectTimeout=10 -o StrictHostKeyChecking=no "$REMOTE_USER@$EC2_IP" "echo 'Connection successful'" 2>/dev/null; then
    log_error "EC2 인스턴스에 연결할 수 없습니다. IP 주소와 키 파일을 확인해주세요."
    exit 1
fi

log_success "EC2 인스턴스 연결 성공!"

# Nginx 설치 확인 및 설치
log_info "Nginx 설치 확인 중..."
ssh -i "$KEY_FILE" "$REMOTE_USER@$EC2_IP" "
    if ! command -v nginx &> /dev/null; then
        echo 'Nginx가 설치되지 않았습니다. 설치를 시작합니다...'
        sudo yum install nginx -y
        sudo systemctl start nginx
        sudo systemctl enable nginx
        sudo firewall-cmd --permanent --add-service=http
        sudo firewall-cmd --reload
    else
        echo 'Nginx가 이미 설치되어 있습니다.'
    fi
"

# 웹 디렉토리 정리
log_info "웹 디렉토리 정리 중..."
ssh -i "$KEY_FILE" "$REMOTE_USER@$EC2_IP" "sudo rm -rf $REMOTE_DIR/*"

# 파일 업로드
log_info "애플리케이션 파일 업로드 중..."
scp -i "$KEY_FILE" -r ./* "$REMOTE_USER@$EC2_IP:$REMOTE_DIR/"

# 파일 권한 설정
log_info "파일 권한 설정 중..."
ssh -i "$KEY_FILE" "$REMOTE_USER@$EC2_IP" "
    sudo chown -R nginx:nginx $REMOTE_DIR
    sudo chmod -R 755 $REMOTE_DIR
"

# Nginx 재시작
log_info "Nginx 재시작 중..."
ssh -i "$KEY_FILE" "$REMOTE_USER@$EC2_IP" "sudo systemctl restart nginx"

# 배포 확인
log_info "배포 확인 중..."
if curl -s "http://$EC2_IP" | grep -q "힙합 댄스 퀴즈"; then
    log_success "배포가 성공적으로 완료되었습니다!"
    echo ""
    echo "🌐 접속 URL: http://$EC2_IP"
    echo "📱 모바일에서도 접속 가능합니다."
    echo ""
    echo "🔧 추가 설정:"
    echo "   - 도메인 연결: DNS A 레코드를 $EC2_IP로 설정"
    echo "   - SSL 인증서: Let's Encrypt 사용 권장"
    echo "   - 백업: deploy-ec2.md 파일의 백업 스크립트 참조"
else
    log_warning "배포 확인에 실패했습니다. 브라우저에서 직접 확인해주세요: http://$EC2_IP"
fi

log_info "배포 스크립트 완료!" 