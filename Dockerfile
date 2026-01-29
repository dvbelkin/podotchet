FROM node:20-bookworm

RUN apt-get update && apt-get install -y --no-install-recommends \
    mariadb-server \
    mariadb-client \
    nginx \
    supervisor \
  && rm -f /etc/nginx/sites-enabled/default /etc/nginx/sites-available/default \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Backend build
COPY backend/package*.json /app/backend/
RUN cd /app/backend && npm install
COPY backend/ /app/backend/
RUN cd /app/backend && npm run build

# Frontend build
COPY frontend/package*.json /app/frontend/
RUN cd /app/frontend && npm install
COPY frontend/ /app/frontend/
RUN cd /app/frontend && npm run build

# Copy migrations
COPY migrations /app/backend/migrations

# Nginx config
COPY nginx/nginx.conf /etc/nginx/conf.d/default.conf

# Supervisor config
COPY docker/supervisord.conf /etc/supervisor/conf.d/supervisord.conf
RUN sed -i 's/\r$//' /etc/supervisor/conf.d/supervisord.conf \
  && sed -i '1s/^\xEF\xBB\xBF//' /etc/supervisor/conf.d/supervisord.conf

# Entrypoint
COPY docker/entrypoint.sh /entrypoint.sh
RUN sed -i 's/\r$//' /entrypoint.sh \
  && sed -i '1s/^\xEF\xBB\xBF//' /entrypoint.sh \
  && chmod +x /entrypoint.sh

# Static files
RUN rm -rf /usr/share/nginx/html/* && cp -r /app/frontend/dist/* /usr/share/nginx/html/

EXPOSE 80 3306

ENTRYPOINT ["/entrypoint.sh"]
