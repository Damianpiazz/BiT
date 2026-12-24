# Reporte de despliegue — BiT

**Veredicto actual: OPERATIVO (con Google OAuth pendiente)**

La aplicación pública, el backend, la base de datos y la IA NVIDIA están operativos y verificados end-to-end. Se habilitó login con email/password como alternativa al Google OAuth (que sigue deshabilitado en el proyecto de Supabase y requiere configuración en Dashboard + Google Cloud).

## Servicios

| Servicio | Identificador | Estado | Verificación |
|---|---|---|---|
| Supabase | `lmkidxlithiwcrejktho` (us-west-2, Postgres 17) | Operativo | 17 migraciones aplicadas, 15 tablas `public`, 6 RPCs, RLS activo (salvo hallazgo de seguridad abajo) |
| Render (backend) | `srv-d90306u7r5hc73aq5hj0` (`Bit`), commit `7257d4a` | `live` | `/health` 200, `/api/v1/models` 200, `/api/v1/mapa/clusters` 200 (27 features) |
| Vercel (frontend) | `prj_hOlQFPj1h93SKHy1E5QwnLOhheO1` (`bit`), commit `2256644` | `READY` | `https://bit-khaki-mu.vercel.app` HTTP 200; bundle con login email, token Mapbox y `VITE_API_URL` hacia Render |
| NVIDIA NIM | `https://integrate.api.nvidia.com/v1` | Operativo | `GET /v1/models` 200 (33 modelos), `POST /v1/chat/completions` 200 con `poolside/laguna-xs-2.1` y `qwen/qwen4-35b-a3b` |
| Mapbox | token `pk.eyJ1...` | Operativo | `mapbox://styles/mapbox/light-v11` 200; `VITE_USE_MAPBOX=true` |

URLs:
- Frontend: `https://bit-khaki-mu.vercel.app` (alias `https://bit-damipiazza11-gmailcoms-projects.vercel.app`)
- Backend: `https://s06-26-nc-equipo-69-b2g.onrender.com`
- Supabase: `https://lmkidxlithiwcrejktho.supabase.co`

## Correcciones implementadas

1. **Backend / Auth**: `SUPABASE_SECRET_KEY` como fallback de `SUPABASE_SERVICE_ROLE_KEY` (`backend/src/config/env.js`, `backend/src/lib/supabase.js`); commit `a23802d`.
2. **IA NVIDIA**: `AI_PROVIDER` (`openrouter` | `nvidia`, default `openrouter` para no romper los 74 tests), `NVIDIA_API_KEY`, `NVIDIA_MODEL`; despacho en `callOpenRouter` a `https://integrate.api.nvidia.com/v1/chat/completions` con whitelist por proveedor (`backend/src/ai/model.registry.js`); commit `bb1545c`.
3. **Latencia NVIDIA**: el timeout de 45 s cortaba respuestas válidas (`qwen/qwen4-35b-a3b` tardó 62–90 s). Se amplió a 100 s para NVIDIA y 180 s en el frontend (`frontend/src/shared/api/client.js`), y se eligió `poolside/laguna-xs-2.1` como default por no ser modelo de razonamiento extenso; commits `1bcc27f` y `7257d4a`.
4. **Render reorientado in-place** vía Render API al repo `https://github.com/Damianpiazz/BiT`, rama `main`, `healthCheckPath: /health`, `dockerfilePath: backend/Dockerfile.prod`. Variables: `AI_PROVIDER=nvidia`, `NVIDIA_MODEL=poolside/laguna-xs-2.1`, `NVIDIA_API_KEY`, `SUPABASE_URL=https://lmkidxlithiwcrejktho.supabase.co`, `SUPABASE_PROJECT_REF=lmkidxlithiwcrejktho`, `SUPABASE_JWKS_URL` del mismo proyecto.
5. **ETL**: `.env` con `CDRVIEW_SAMPLE_MOD=10` y conexión por pooler `aws-0-us-west-2.pooler.supabase.com:5432` (el host directo `db.lmkidxlithiwcrejktho.supabase.co` solo devuelve AAAA en esta red). Cambios en `etl-pipeline/`: saltar CSVs ausentes, commits paginados en `truncate_and_bulk_insert`, prints de progreso y `data/` versionado junto con los CSVs disponibles y la documentación técnica del dataset.
6. **Login email**: `frontend/src/features/auth/lib/emailAuth.js`, `LoginButton.jsx` (formulario email/password junto a Google), `AiChatPanel.jsx` (login wall reutiliza `LoginButton`) y `ClusterComparisonPage.jsx` (invita a usar Login en navbar). Commit `2256644`. Se creó un usuario de prueba confirmado en `auth.users` (`bit.aidemo.2026@gmail.com`) para habilitar el flujo sin depender del envío de correos.

## Carga de datos (ETL completado)

| Tabla | Filas |
|---|---:|
| `clusters` | 27 (seed; no se cargó `clusters.csv`) |
| `antenas_flp` | 132 |
| `assinantes` | 200.000 |
| `tensor_concentracao` | 7.920 |
| `tensor_fluxo_vias` | 17.292 |
| `tensor_mobilidade` | 0 (falta `tensor_mobilidade.csv`) |
| `tensor_od` | 506 |
| `tensor_sequencias` | 0 (falta `tensor_sequencias.csv`) |
| `tensor_tempo_deslocamento` | 462 |
| `riesgo_regiao` | 27 (scored) |

`pct_legacy_tech` queda en 0 por la ausencia de `tensor_mobilidade.csv`.

## Pruebas

- `pnpm --filter backend test`: 74/74 OK (10 archivos).
- `pnpm --filter frontend build`: OK (warnings de `react-hooks/exhaustive-deps` en `MapboxMap.jsx:202,212`).
- `GET /api/v1/models`: whitelist NVIDIA, `current: poolside/laguna-xs-2.1`.
- `GET /api/v1/mapa/clusters`: 27 features con `score_riesgo`, `nivel_riesgo`, `sin_cobertura`.
- Smoke test de `callOpenRouter` con NVIDIA: respuesta en español verificada.
- **E2E de IA en producción**: `POST /auth/v1/token?grant_type=password` (200) → `POST /api/v1/auth/session` (200) → `POST /api/v1/datos` con `region: SANTO_AMARO` (200 en 62,8 s, `clusters_destacados: ["SANTO_AMARO"]`, análisis en español generado por `poolside/laguna-xs-2.1`).
- `/auth/v1/settings`: `external.google=false`, `email=true`, `disable_signup=false`, `mailer_autoconfirm=false`.

## Pendientes

1. **Google OAuth (opcional; la IA ya se prueba con login email)**: crear OAuth Client ID en Google Cloud con redirect `https://lmkidxlithiwcrejktho.supabase.co/auth/v1/callback`, habilitar Google en Supabase Dashboard → Authentication → Providers con Client ID/Secret, y agregar el origin de Vercel a Redirect URLs. El MCP de Supabase no expone gestión de providers de Auth.
2. **Auto Confirm para registros nuevos**: el botón «Crear cuenta» funciona, pero `mailer_autoconfirm=false` y no hay SMTP configurado, por lo que los registros nuevos requieren activar «Auto Confirm User» en Supabase Dashboard → Authentication → Providers → Email. El usuario de prueba `bit.aidemo.2026@gmail.com` ya está confirmado y permite probar la IA de inmediato.
3. **Seguridad**: rotar la password de la BD y eliminar `supabase.txt`; habilitar RLS con políticas en `public.equipamentos_publicos`; revocar `EXECUTE` a `anon` en `sync_user_from_auth()`; fijar `search_path` en 4 funciones; restringir el token Mapbox por dominio.
4. **Credenciales**: no existe `sb_secret_...` para `lmkidxlithiwcrejktho`; Render conserva `SUPABASE_SECRET_KEY` del proyecto anterior, por lo que `supabaseAdmin` degrada y los perfiles se reconstruyen desde el payload de Auth.
5. **Datos**: cargar `tensor_mobilidade.csv` y `tensor_sequencias.csv` cuando estén disponibles.

## Seguridad

- No se desactivó RLS, no se borraron tablas ni registros y no se modificaron credenciales existentes.
- La clave NVIDIA y los tokens se configuraron como variables de entorno en Render/Vercel; no se commitearon secretos.
- Quedan las advertencias de hardening listadas en el punto 3.
