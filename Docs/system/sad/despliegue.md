# HitSchool — Modelo de Despliegue y Recursos (SAD)

> **Fuente de verdad del entorno de ejecución.** Leído por `expert-platform` y `expert-performance` antes de emitir veredictos.

## 1. Topología de despliegue

HitSchool se despliega mediante **Docker Compose unificado** (`docker-compose.yml`) tanto en desarrollo local como en producción sobre una **VM Debian en Google Cloud Platform (GCP)** bajo el dominio `https://app.hitschool.es` (ver `DEPLOYMENT_GCP_DEBIAN.md` y `DEPLOYMENT_WALKTHROUGH.md`).

```mermaid
flowchart LR
  User["Navegador / PWA (HTTPS)"] --> Nginx["hit_school_nginx (Nginx Alpine :80/:8080)"]
  Nginx --> Frontend["hit_school_frontend (React 19 + Vite :5173)"]
  Nginx --> Backend["hit_school_backend (Node 20 + Express 5 :3000)"]
  Backend --> DB["hit_school_db (PostgreSQL 15 Alpine :5432)"]
  Backend --> N8N["hit_school_n8n (n8n :5678)"]
  N8N --> SMTP["Gmail / SMTP"]
```

## 2. Servicios y contenedores

| Servicio | Contenedor | Imagen / Runtime | Puerto interno/host | Persistencia |
|---|---|---|---|---|
| **Base de datos** | `hit_school_db` | `postgres:15-alpine` | `5432:5432` | Volumen Docker `pgdata` (`/var/lib/postgresql/data`) |
| **Backend API** | `hit_school_backend` | Node.js v20 + Express 5 + Prisma 6 | `3000:3000` | Código/uploads montados; env desde `./backend/.env` |
| **Frontend SPA** | `hit_school_frontend` | React 19 + Vite (`VITE_API_URL`) | `5173:5173` | Estáticos compilados (`tsc -b && vite build`) |
| **Automatización** | `hit_school_n8n` | `docker.n8n.io/n8nio/n8n` | `5678:5678` | Volumen Docker `n8n_data` (`/home/node/.n8n`), TZ `Europe/Madrid` |
| **Reverse Proxy** | `hit_school_nginx` | `nginx:alpine` | `8080:80` (TLS en host/proxy) | `./nginx/default.conf` |

## 3. Restricciones de recursos y operación

- **Entorno de nodo único (single-VM GCP):** Todos los contenedores comparten CPU y RAM de la misma instancia Debian; evitar procesos bloqueantes pesados en el event loop de Node.js y consultas SQL sin paginación o N+1.
- **Límite de adjuntos:** Archivos de tareas y materiales limitados a **10 MB** por archivo (alinear `client_max_body_size` en Nginx y middleware multer/Express).
- **Sincronización de esquema BD:** Siempre mediante `npm run schema:sync` (ejecuta `prisma db push` + índice SQL parcial de email por rol). Nunca ejecutar `prisma db push` aislado ni scripts deprecados (`migrateEnrollments.ts`).
- **Compilación obligatoria previa a deploy:** `npm run build` (`tsc -b && vite build`) en `frontend/` con `noUnusedLocals: true` y `npx prisma validate` en `backend/`.
- **Secretos:** `JWT_SECRET`, credenciales SMTP y `DATABASE_URL` de producción viven en `.env` fuera del repositorio (nunca usar los valores de desarrollo de `docker-compose.yml` en producción).
- **Rollback y backups:** Los datos persistentes viven en los volúmenes `pgdata` y `n8n_data`; cualquier cambio de esquema destructivo requiere backup previo de PostgreSQL (`pg_dump`) y estrategia de migración backward-compatible.
