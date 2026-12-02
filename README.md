# NutriApp

Aplicación para nutricionistas y sus clientes:

- **Panel web** (`apps/web`, Next.js): pacientes, historia clínica, antropometría con gráficas, cálculo de gasto
  energético (Mifflin-St Jeor y Harris-Benedict), base de alimentos con importación CSV (BEDCA), editor de planes
  de comida con macros por comida y por día, lista de la compra, agenda, notas de consulta, chat y cuestionario
  inicial con consentimiento RGPD. Incluye la API que usa la app móvil (`/api/mobile/*`).
- **App móvil** (`apps/mobile`, Expo / React Native, iOS y Android): el cliente entra con el código que le da su
  nutricionista y ve su plan, la lista de la compra, sus citas, registra peso, agua y comidas, y chatea.
- **Cálculos compartidos** (`packages/core`): fórmulas y totales nutricionales con pruebas unitarias.

## Arrancar en local

Requisitos: Node.js 22 o superior.

```bash
npm install
npm run db:seed -w web      # opcional: datos de demostración
npm run dev:web             # http://localhost:3000
```

Cuentas de demostración (tras `db:seed`): nutricionista `demo@nutriapp.es` / `demo1234`,
cliente `cliente@nutriapp.es` / `demo1234`.

App móvil:

```bash
cd apps/mobile
EXPO_PUBLIC_API_URL=http://TU_IP_LOCAL:3000 npx expo start
```

Instala **Expo Go** en el móvil, conéctalo a la misma wifi que el ordenador y escanea el código QR que aparece.
`TU_IP_LOCAL` es la IP del ordenador en la red (por ejemplo `192.168.1.20`). Entra con la cuenta de cliente
de demostración o crea una nueva con el código de invitación que aparece en la ficha del paciente.

## Pruebas

```bash
npm test          # pruebas unitarias de los cálculos nutricionales
npm run typecheck # comprobación de tipos de web, móvil y cálculos
npm run e2e       # pruebas de extremo a extremo del panel web y de la app móvil (necesita Google Chrome)
```

## Notas

- La base de alimentos inicial (64 alimentos comunes) tiene valores **orientativos**. Para uso clínico, importa la
  tabla BEDCA desde *Alimentos > Importar CSV*.
- La base de datos es SQLite (un archivo). Para producción con varios servidores se puede migrar a PostgreSQL
  cambiando el dialecto de Drizzle.
- En producción define `SESSION_SECRET` (ver `apps/web/.env.example`).
