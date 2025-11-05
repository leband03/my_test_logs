FROM node:20-alpine

WORKDIR /app

# 1) сначала манифесты для кэша
COPY package*.json ./
RUN npm ci --omit=dev

# 2) затем исходники
COPY server.js ./
COPY public ./public

ENV PORT=3000 NODE_ENV=production
EXPOSE 3000
CMD ["node", "server.js"]
