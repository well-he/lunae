# Lunae 是纯静态 PWA：先在宿主机执行 npm run build，再托管 dist/。
# 使用 nginx:alpine，避免额外拉取 Node 构建镜像。
FROM nginx:alpine

COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY dist/ /usr/share/nginx/html/

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null 2>&1 || exit 1
