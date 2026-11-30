# Arquitectura · Screaming architecture

Este proyecto usa **screaming architecture** (arquitectura que grita): al abrir `src/` se entiende
**de qué trata el producto** (**Quedate**, plataforma de alquiler vacacional), no con qué tecnología
está hecho. Cada carpeta de primer nivel es una **funcionalidad del negocio**, y cada funcionalidad
contiene todo lo suyo: modelo, SQL, API y pantalla.

> El término viene de Robert C. Martin: así como el plano de una casa "grita" *cocina*, *dormitorio*,
> *baño*, la estructura de un sistema debe gritar *listings*, *bookings*, *users*, no
> *controllers*, *models*, *services*.

## Estructura actual de `src/`

```
src/
├── listings/                 ← Alojamientos (implementada en Sprint 2)
│   ├── listing.model.ts      tipos compartidos + esquemas Zod (contrato API / DB / frontend)
│   ├── listing.repository.ts SQL escrito a mano y parametrizado ($1, $2...)
│   ├── listing.routes.ts     endpoints HTTP de la funcionalidad (/api/listings)
│   ├── listing.api.ts        llamadas del frontend a esos endpoints
│   └── listing.view.ts       pantalla mínima en TypeScript + DOM
├── shared/                   ← Lo técnico y reutilizable, sin reglas de ningún negocio
│   ├── config.ts  db.ts  logger.ts  http-client.ts  operation-log.ts
│   ├── structures/           estructuras de datos propias (E3): pila, lista, cola, tabla hash
│   └── algorithms/           algoritmos propios (E4): ordenamiento, búsqueda, benchmark
└── app/                      ← Arranque: conecta las funcionalidades
    ├── server.ts             arranca la API y maneja las señales (SIGINT, SIGTERM)
    ├── create-app.ts         monta las rutas de cada funcionalidad
    └── web/                  index.html, main.ts (arranca las pantallas), styles.css
```

## Funcionalidades del negocio en Quedate

| Funcionalidad | Estado | Responsabilidad |
| --- | --- | --- |
| `listings` | Implementada (base en Sprint 2) | Catálogo de alojamientos, detalle, precios, ubicación y capacidad |
| `bookings` | Prevista (siguientes sprints) | Reservas, rangos de fechas y control de disponibilidad |
| `users` | Prevista (siguientes sprints) | Registro, inicio de sesión y roles (`huesped`, `anfitrion`, `admin`) |
| `reviews` | Prevista (siguientes sprints) | Reseñas y puntuaciones de huéspedes sobre alojamientos |
| `favorites` | Prevista (siguientes sprints) | Lista de alojamientos guardados por cada huésped |

> Las funcionalidades previstas aún no tienen carpeta en `src/` porque `tests/unit/architecture.test.ts`
> exige que toda carpeta de funcionalidad defina su `*.model.ts`. Se crearán a medida que se implementen.

## Por qué desapareció `src/tasks/`

La plantilla inicial incluía `src/tasks/` como funcionalidad de ejemplo para mostrar el patrón de
cinco archivos (`*.model.ts`, `*.repository.ts`, `*.routes.ts`, `*.api.ts`, `*.view.ts`) y cómo
conectarlo en `src/app/`. En el Sprint 2 (H2.1) se eliminó `src/tasks/` junto con sus rutas y
pruebas de ejemplo y se reemplazó por `src/listings/`, de modo que `src/` refleje exclusivamente
el dominio real de Quedate.

## Qué hace cada archivo del patrón

- **`*.model.ts`**: define los tipos TypeScript compartidos (entre backend y frontend) y los
  esquemas Zod de validación. Es la única fuente de verdad para el contrato de la funcionalidad.
- **`*.repository.ts`**: único lugar donde se escribe SQL para la funcionalidad. Todas las
  consultas se escriben a mano y son parametrizadas (`$1`, `$2`…).
- **`*.routes.ts`**: router de Express. Valida parámetros y cuerpo con Zod, llama al repositorio y
  devuelve el código HTTP correspondiente.
- **`*.api.ts`**: cliente HTTP del frontend que consume los endpoints de la funcionalidad usando
  `shared/http-client.ts` y los tipos de `*.model.ts`.
- **`*.view.ts`**: lógica de interfaz (TypeScript + DOM, sin framework) montada desde `src/app/web/main.ts`.

## Reglas de dependencia

| Regla | Por qué |
| --- | --- |
| Una carpeta por funcionalidad, con nombre del negocio en inglés y en plural (`listings`, `bookings`) | La estructura cuenta qué hace el producto |
| Cada funcionalidad tiene su `*.model.ts` | Sus tipos son el contrato entre API, base de datos y pantalla |
| Prohibidas en `src/` las carpetas por capa técnica: `controllers`, `models`, `services`, `routes`, `views`, `utils`, `lib`, `server`, `web`… | Repartirían una funcionalidad en cinco lugares |
| `shared/` no importa nada de ninguna funcionalidad | Lo compartido no puede depender del negocio |
| Las funcionalidades no importan nada de `app/` | `app/` conecta las funcionalidades, no al revés |
| Una funcionalidad puede usar otra solo a través de su `*.model.ts` o su repositorio | Así el acoplamiento se ve y se controla |
| Las migraciones viven en `db/migrations/` | PostgreSQL necesita un único orden de migraciones |

`tests/unit/architecture.test.ts` comprueba estas reglas en cada `npm test` y en la CI. Si alguien crea
`src/controllers/` o rompe una regla de importación, la CI queda en rojo.

## Cómo agregar una funcionalidad nueva

1. Crea la carpeta: `src/bookings/`.
2. `booking.model.ts`: tipos y esquemas Zod.
3. Si requiere cambios de esquema, crea una migración nueva `db/migrations/00N_descripcion.sql`.
4. `booking.repository.ts`: el SQL parametrizado.
5. `booking.routes.ts`: los endpoints. Móntalos en `src/app/create-app.ts`: `app.use('/api/bookings', …)`.
6. `booking.api.ts` y `booking.view.ts`: la pantalla. Arráncala en `src/app/web/main.ts`.
7. Pruebas unitarias en `tests/unit/` y de integración en `tests/integration/`.

## Diagrama

```mermaid
flowchart LR
  U[Navegador] -->|HTTP| W[app/web<br/>main.ts]
  W --> V[funcionalidad/*.view.ts<br/>*.api.ts]
  V -->|fetch /api| R[funcionalidad/*.routes.ts]
  R --> P[funcionalidad/*.repository.ts]
  P -->|SQL parametrizado| D[(PostgreSQL)]
  R -. usa .-> S[shared/<br/>structures · algorithms · logger]
```

## Configuración por entorno, modo DEBUG y build de producción (H2.2 · H2.3)

### Entorno y logs de depuración (`H2.2`)

- **`src/shared/config.ts`** es el único punto que lee las variables de entorno (`NODE_ENV`, `PORT`, `DEBUG`, `DATABASE_URL`) mediante `loadEnvConfig()` y `loadConfig()`, con valores por defecto seguros para desarrollo (`NODE_ENV=development`, `PORT=3000`).
- **`src/shared/logger.ts`** toma su configuración de `loadEnvConfig()` al iniciar: cuando `NODE_ENV=production`, `debug` se fuerza a `false` (incluso si `DEBUG=true` está definido) para que ningún log `DEBUG` aparezca en producción, mientras `logger.info` y `logger.error` siguen funcionando.

> **Analogía con `#ifdef` en C:** activar o silenciar `logger.debug(...)` según `NODE_ENV` cumple el mismo papel que `#ifdef DEBUG` en C: el nivel de depuración se incluye o se excluye según el entorno. La diferencia fundamental es el momento en que se decide: en C el preprocesador evalúa `#ifdef` en **tiempo de compilación** (el código excluido no entra al binario), mientras que aquí se evalúa en **tiempo de ejecución al arrancar** el servidor, permitiendo desplegar el mismo código en desarrollo y producción cambiando únicamente las variables de entorno.

### Build de producción y CI (`H2.3`)

- **`npm run build`** ejecuta `vite build` (`vite.config.ts`) y genera `dist/web/` con el frontend compilado (`index.html`, CSS y JS). Cuando `dist/web/` existe, `src/app/create-app.ts` lo sirve automáticamente como archivos estáticos.
- **`dist/` no se sube al repositorio** (está ignorada en `.gitignore`).
- **CI en GitHub Actions:** el workflow `.github/workflows/ci.yml` (job `calidad`, paso `run: npm run build`) genera `dist/` en cada push a `main` y en cada Pull Request para comprobar que el empaquetado de producción termina sin errores.
