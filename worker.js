// 정적 파일을 내보내기 전에 http 요청을 https로 돌린다.
export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        if (url.protocol === 'http:' && url.hostname !== 'localhost') {
            url.protocol = 'https:';
            return Response.redirect(url.href, 301);
        }
        return env.ASSETS.fetch(request);
    }
};
