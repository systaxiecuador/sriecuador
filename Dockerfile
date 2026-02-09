# Etapa 1: Construcción del Frontend (React)
FROM node:22-alpine AS frontend-builder
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ .
RUN npm run build
# Establecer la zona horaria
ENV TZ=America/Guayaquil
# Copiar la información de zona horaria (opcional si ya se hizo con ENV TZ)
RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone
# Etapa 2: Construcción del Backend (Node)
FROM node:22-alpine AS backend-builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Eliminamos la carpeta client para evitar que tsc intente compilar el frontend
RUN rm -rf client
RUN npm run build

# Etapa 3: Producción (Run)
FROM node:22-alpine
WORKDIR /app

# Instalar dependencias de sistema para Puppeteer/Chromium en Alpine
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    harfbuzz \
    ca-certificates \
    ttf-freefont

# Indicar a Puppeteer dónde encontrar el ejecutable de Chromium
ENV PUPPETEER_EXECUTABLE_PATH="/usr/bin/chromium-browser"

COPY package*.json ./
RUN npm ci --only=production

# Copiamos el backend compilado
COPY --from=backend-builder /app/dist ./dist
# Copiamos el frontend compilado a la carpeta 'public'
COPY --from=frontend-builder /app/client/dist ./public
# Copiamos la carpeta storage por si se usa almacenamiento local
RUN mkdir -p storage

EXPOSE 3000
CMD ["npm", "start"]
