# 對戰伺服器＋網頁，同一個容器。執行：docker build -t arena . && docker run -p 8787:8787 arena
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production PORT=8787
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY src ./src
COPY --from=build /app/dist ./dist
USER node
EXPOSE 8787
# 記憶體上限設低一點，Node.js 才會勤於回收；實測長時間對戰由約 460 MB 降到約 290 MB（免費主機只有 512 MB）
CMD ["node", "--max-old-space-size=200", "--max-semi-space-size=2", "server/index.js"]
