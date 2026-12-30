FROM node:24-bookworm-slim
WORKDIR /app
COPY vinyl/public ./public
COPY vinyl/server.mjs .
USER node
EXPOSE 3000
CMD ["node","server.mjs"]
