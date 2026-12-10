# Actualización del sistema — cambios necesarios en el backend (sin facturación)

Documento de **pedido al backend**, armado a partir del PDF *"2da versión actualización sistema (19-10-26)"*.

Lista solo lo que el **backend tiene que crear o modificar** para que el front pueda implementar los cambios. **No incluye el módulo de Facturación** (va en un documento aparte).

Las propuestas de rutas, nombres de campos y formatos son sugerencias del front: si el backend prefiere otra forma, no hay problema, solo hace falta avisar para ajustar el cliente.

Base de todas las rutas: **`/api`**.

---

## Resumen

| # | Panel | Qué | Backend | Prioridad |
|---|---|---|---|---|
| 1 | Super admin | Módulo **Configuración App** (celular de contacto, intentos de compra, tiempo de restricción, vigencia de billetera) | 🔴 Extender `/settings` | Alta |
| 2 | Super admin | Módulo **Reporte de Comisiones por Empresa** | 🔴 Endpoint nuevo | Alta |
| 3 | Super admin | **Reporte de Comisiones por Salidas**: filtros de estado de empresa y empresa | 🟡 Modificar `/commissions` | Alta |
| 4 | Super admin | Módulo **Finanzas** (totales para arqueo bancario) | 🔴 Endpoint nuevo | Alta |
| 5 | Todos | **Cloudflare Turnstile** en el login | 🔴 Validación nueva en `/auth/login` | Alta |
| 6 | Admin empresa | Módulo **Ventas** (totales por cajero) | 🔴 Endpoint nuevo | Alta |
| 7 | Admin empresa | **Buses**: filtro por propietario | 🟢 Opcional (ver nota) | Baja |
| 8 | Admin empresa | **Cajeros**: filtro por oficina | 🟢 Opcional (ver nota) | Baja |
| 9 | Super admin | **Reporte de depósitos → Ver Viajes**: filtro por fecha de depósito | 🟡 Modificar `/transactions/travels` | Media |
| 10 | Super admin | **Usuarios de Aplicación**: fecha de creación (columna + filtro) | 🟡 Modificar `/customers` | Media |

🔴 nuevo · 🟡 cambio sobre algo existente · 🟢 se puede resolver en el front

Puntos del PDF que **ya están resueltos en el backend** (no se pide nada): recuperar contraseña por correo, actualizar contraseña con contraseña anterior, y 2FA con Google Authenticator para admin, admin de empresa y cajeros. Ver [recuperar-contrasena.md](../recuperar-contrasena.md), [editar-perfil-y-contrasena.md](../editar-perfil-y-contrasena.md) y [2fa-google-authenticator.md](../2fa-google-authenticator.md).

---

# PANEL SUPER ADMIN

## 1. Módulo "Configuración App" — nuevos parámetros globales

**PDF, punto 1.** Pantalla "Configuración de parámetros de la app para usuarios": una tabla con el valor actual, un campo para el valor nuevo y un botón **Actualizar** por fila, que además muestra **cuándo se actualizó por última vez** cada parámetro.

Hoy existe `GET /api/settings` y `PATCH /api/settings`, que devuelven:

```json
{
  "id": 1,
  "commission": "1.50",
  "terminos_y_condiciones": "...",
  "politicas_de_privacidad": "...",
  "createdAt": "2025-01-10T12:00:00.000Z"
}
```

### Lo que se pide

Agregar **cuatro parámetros nuevos** a ese mismo recurso (no hace falta un endpoint aparte):

| Campo propuesto | Tipo | Significado | Unidad |
|---|---|---|---|
| `contact_phone` | string | Nro. de celular para "Contáctanos" | — |
| `purchase_attempts` | number | Cantidad de intentos de compra (reserva) permitidos | intentos |
| `purchase_lock_minutes` | number | Tiempo de restricción al agotar los intentos | minutos |
| `wallet_validity_days` | number | Vigencia del dinero en billetera móvil sin movimientos | días calendario |

Y **la fecha de última actualización de cada parámetro por separado**, porque la pantalla la muestra fila por fila ("Actualizado 25/09/2026 10:00:54 AM"). Un solo `updatedAt` del registro completo **no alcanza**.

Propuesta de respuesta de `GET /api/settings`:

```json
{
  "id": 1,
  "commission": "1.50",
  "terminos_y_condiciones": "...",
  "politicas_de_privacidad": "...",
  "contact_phone": "75487129",
  "purchase_attempts": 4,
  "purchase_lock_minutes": 15,
  "wallet_validity_days": 90,
  "updatedFields": {
    "contact_phone": "2026-09-25T10:00:54.000Z",
    "purchase_attempts": "2026-08-20T10:00:54.000Z",
    "purchase_lock_minutes": "2026-09-15T10:00:54.000Z",
    "wallet_validity_days": "2026-09-05T18:00:42.000Z"
  },
  "createdAt": "2025-01-10T12:00:00.000Z"
}
```

`PATCH /api/settings` acepta los campos nuevos de a uno (el botón Actualizar es por fila):

```json
{ "purchase_attempts": 5 }
```

### Preguntas / definiciones para el backend

1. **¿Quién aplica estos parámetros?** El front solo los administra; quien tiene que respetarlos es la API de la app de clientes:
   - `purchase_attempts` + `purchase_lock_minutes`: bloquear la reserva/compra del cliente al superar los intentos.
   - `wallet_validity_days`: qué pasa con el saldo de la billetera sin movimientos (¿se expira?, ¿se notifica?). Hay que definirlo, el PDF no lo aclara.
2. **Validaciones**: valores mínimos/máximos y formato del celular (¿solo dígitos?, ¿largo fijo?). El front replica lo que defina el backend.
3. **Permisos**: solo super admin.

---

## 2. Módulo nuevo: "Reporte de Comisiones por Empresa"

**PDF, punto 2.** Reporte agrupado **por empresa** (una fila por empresa), para ver qué empresas son más rentables. Es un módulo distinto del actual reporte por salidas.

Hoy existe `GET /api/commissions/company`, pero es el reporte de **una** empresa (se usa cuando el super admin actúa como empresa o cuando entra el admin de empresa). **No sirve para esto.**

### Endpoint propuesto

`GET /api/commissions/by-company`

**Query params**

| Param | Tipo | Default | Notas |
|---|---|---|---|
| `companyEnabled` | `true` \| `false` | sin filtro = todas | Estado de la empresa (habilitada / deshabilitada) |
| `companyId` | number | sin filtro = todas | Empresa puntual |
| `travelStatus` | `active` \| `closed` | sin filtro = todas | "Vigentes" / "Cerradas", se refiere al estado de las **salidas** |
| `startDate` | `YYYY-MM-DD` | vacío | Por defecto llega **vacío** (sin filtro de fechas) |
| `endDate` | `YYYY-MM-DD` | vacío | |
| `page`, `limit` | number | 1 / 10 | Paginado igual que el resto |

**Respuesta propuesta**

```json
{
  "data": [
    {
      "companyId": 3,
      "companyName": "Trans Bolivia",
      "companyLogo": "https://.../logo.png",
      "companyEnabled": true,
      "commission_app_total": "10.00",
      "commission_platform_total": "1.00",
      "tickets_app_count": 2,
      "total_platform": "2.00",
      "total_balance": "8.00"
    }
  ],
  "meta": { "total": 2, "page": 1, "lastPage": 1, "limit": 10, "offset": 0, "hasNextPage": false, "hasPreviousPage": false },
  "totals": {
    "total_commission_app": "11.00",
    "total_platform": "6.00",
    "total_balance": "5.00"
  },
  "generatedAt": "2026-05-05T10:12:36.000Z"
}
```

**Aclaraciones que necesitamos del backend** (la captura del PDF no define bien las columnas):

- Qué es exactamente **"Total comisión app"** vs **"Comisión plataforma"** vs **"Total plataforma"** vs **"Total saldo"**, y cómo se calcula cada una. En la captura, *Total saldo* de una empresa da negativo (`-3`), así que parece ser `comisión app cobrada − lo que la plataforma ya pagó/depositó`. Hace falta la fórmula definitiva.
- `totals` tiene que ser el total de **todo el filtro**, no solo de la página visible.
- `generatedAt`: la pantalla muestra "Actualizado viernes 05 de mayo de 2026 horas 10:12:36 AM". Si el backend no lo manda, el front usa la hora local del navegador, que no es lo mismo. **Preferimos que lo mande el backend.**

**Botón "Generar comisiones":** se reutiliza el `POST /api/commissions` actual. Confirmar que ese cálculo también alcanza a este reporte (si el reporte se calcula al vuelo desde las comisiones ya generadas, alcanza con volver a pedir el GET después del POST).

**Botón "Descargar PDF":** lo genera el front con los datos del endpoint. **No se pide nada al backend**, salvo que el filtro pueda devolver muchas filas: en ese caso necesitamos poder pedir el reporte completo sin paginar (`limit=0` o `all=true`).

---

## 3. "Reporte de Comisiones" → "Reporte de Comisiones por Salidas": filtros nuevos

**PDF, punto 3.** El módulo actual se renombra (cambio solo de texto, lo hace el front) y suma dos filtros.

Hoy `GET /api/commissions` acepta: `page`, `limit`, `startDate`, `endDate`, `search`.

### Lo que se pide

Agregar dos query params:

| Param | Tipo | Comportamiento |
|---|---|---|
| `companyEnabled` | `true` \| `false` | Deja solo las salidas de empresas habilitadas / deshabilitadas. Si no viene: todas. |
| `companyId` | number | Deja solo las salidas de esa empresa. Si no viene: todas. |

> ⚠️ Ojo: `companyId` **ya se usa** en este hook, pero solo cuando se pega a `/api/commissions/company`. En `/api/commissions` (modo super admin) hoy no se manda. Si el backend ya lo soporta en esa ruta, avisar y no hay nada que hacer.

Además, en los `totals` de la respuesta hace falta que estén los tres valores que muestra la pantalla:

```json
"totals": {
  "total_commission_app": "11.00",
  "total_platform": "2.50",
  "total_balance": "8.50"
}
```

Hoy `CommissionsTotals` solo trae `total_commission_app` y `total_commission_company`. Confirmar la equivalencia o agregar los que falten, y que sean totales del filtro completo, no de la página.

**Descargar PDF:** lo arma el front. Igual que arriba, si el filtro puede traer muchas filas necesitamos pedir sin paginación.

---

## 4. Módulo nuevo: "Finanzas" (Reporte de estados financieros)

**PDF, punto 4.** Cuatro totales para corroborar contra el banco, con filtro de fechas (por defecto **vacías**) y un botón **Generar**.

### Endpoint propuesto

`GET /api/reports/finance`

**Query params:** `startDate`, `endDate` (ambos opcionales; vacíos = todo el histórico).

**Respuesta propuesta**

```json
{
  "pending_deposits": "500.00",
  "pending_sales": "300.00",
  "customers_balance": "600.00",
  "total_commission_app": "100.00",
  "total_available": "1500.00",
  "generatedAt": "2026-11-05T10:45:23.000Z"
}
```

### Definición de cada total (según el PDF)

| Campo | Definición del PDF |
|---|---|
| `pending_deposits` | Total de depósitos pendientes, o sea lo que falta depositar a las empresas. |
| `pending_sales` | Total de ventas de **viajes activos**: `monto app + monto qr + comisión app`, de todas las empresas. |
| `customers_balance` | Saldo total de los usuarios de la aplicación. |
| `total_commission_app` | Total de la comisión del **reporte de comisiones por empresa** (punto 2). |
| `total_available` | Suma de los anteriores. En el ejemplo del PDF `500 + 300 + 600 + 100 = 1500`. **Confirmar que es una suma simple** y no una resta de saldos. |

**Importante:** estos totales se calculan **en el backend**. El front no los puede componer pidiendo varios endpoints sin arriesgarse a números inconsistentes (son datos que se usan para cuadrar con el banco).

Preguntas:
- Las fechas, ¿contra qué campo filtran en cada total? ¿Fecha de salida del viaje, fecha del depósito, fecha de la transacción? Puede ser distinto por total; necesitamos que quede escrito.
- `customers_balance`, ¿se ve afectado por el filtro de fechas o es siempre el saldo actual? (El saldo es una foto de hoy, sugerimos que **no** lo afecte y avisarlo en la pantalla.)
- Permisos: solo super admin.

---

## 5. Verificación Cloudflare (Turnstile) en el login

**PDF, puntos 6 (super admin), 4 (admin empresa) y 2 (cajeros).** El widget de Cloudflare aparece en el login de todos los paneles y se resuelve de forma automática.

El widget lo monta el front, pero **el token tiene que validarlo el backend**: si no, la protección no sirve para nada (cualquiera puede pegarle al endpoint sin pasar por el navegador).

### Lo que se pide

1. Definir si se usa **Cloudflare Turnstile** (es lo de la captura) y crear el sitio en la cuenta de Cloudflare.
2. Pasarle al front la **site key** (pública) — la vamos a leer de una variable de entorno `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.
3. Guardar la **secret key** en el backend y validar el token contra `https://challenges.cloudflare.com/turnstile/v0/siteverify` en:
   - `POST /api/auth/login`
   - `POST /api/auth/forgot-password` (recomendado: es el endpoint más fácil de abusar)
4. Definir el nombre del campo en el body. Propuesta:

```json
{
  "email": "user@gmail.com",
  "password": "...",
  "captchaToken": "0.AbC..."
}
```

5. Definir el error cuando el token falta, vence o es inválido. Propuesta: `400` con un código distinguible, para poder mostrar "La verificación de seguridad falló, intenta de nuevo" y **resetear el widget**:

```json
{ "statusCode": 400, "message": "Captcha verification failed", "error": "INVALID_CAPTCHA" }
```

6. **Importante para el despliegue:** mientras el backend no valide, el front puede mandar el campo igual (lo ignora). Pero cuando el backend lo empiece a exigir, **las versiones viejas del panel dejan de poder entrar**. Hay que coordinar la fecha, o aceptar el login sin token durante una ventana de transición.
7. Los tokens de Turnstile **se usan una sola vez y vencen en ~5 minutos**. Si el login falla por contraseña incorrecta, el front tiene que volver a generar el token; no es necesario hacer nada en el backend, es solo para que no sorprenda ver "token ya usado".

---

## 9. Reporte de depósitos → "Ver Viajes": filtrar por fecha de depósito

**PDF, punto 8 del panel super admin.** El modal "Viajes - \<Empresa\>" hoy filtra por fecha del **viaje**. Se piden **dos filtros más** por fecha del **depósito**, para arqueos de caja contra el banco. (Las etiquetas "Fecha Inicio Viaje / Fecha Fin Viaje" son un cambio de texto del front.)

Endpoint afectado: `GET /api/transactions/travels`, que hoy acepta `companyId`, `status`, `isPaid`, `startDate`, `endDate`, `origin_placeId`, `destination_placeId`, `page`, `limit`.

### Lo que se pide

| Param nuevo | Tipo | Comportamiento |
|---|---|---|
| `depositStartDate` | `YYYY-MM-DD` | Viajes cuyo depósito/transacción se hizo desde esa fecha |
| `depositEndDate` | `YYYY-MM-DD` | …hasta esa fecha (inclusive) |

- Se combinan con los de viaje (`startDate`/`endDate`) con **AND**.
- Filtran contra la fecha en que se **pagó/procesó** la transacción (el `paidAt` del viaje o el equivalente de la transacción). **Confirmar qué campo se usa**, porque tiene que ser el mismo que muestra la columna del listado.
- Un viaje **no pagado** no tiene fecha de depósito: si vienen estos filtros, queda fuera del resultado. Confirmar que ese es el comportamiento esperado.

---

## 10. Usuarios de Aplicación: fecha de creación

**PDF, punto 9 del panel super admin.** Agregar la columna "Fecha creación" y que el filtro de fechas sea **por fecha de creación**.

Endpoint afectado: `GET /api/customers`.

### Lo que se pide

1. **Agregar `createdAt` al objeto del cliente.** Hoy la respuesta trae `id, email, name, ci, phone, is_verified, provider, idProvider, birthDate, ticketsBought, availableBalance` — no viene la fecha de creación, así que la columna **no se puede llenar desde el front**.

```json
{
  "id": "...",
  "email": "keoma.rv@gmail.com",
  "name": "Keoma Rojas",
  "createdAt": "2026-03-14T18:22:05.000Z"
}
```

2. **Confirmar contra qué campo filtran `startDate` y `endDate`.** El front ya los manda. Si hoy filtran por otra cosa (fecha de nacimiento, fecha de compra), tienen que pasar a filtrar por **fecha de creación del cliente**. Si ya filtran por `createdAt`, no hay nada que cambiar acá y alcanza con el punto 1.

---

# PANEL ADMIN EMPRESA

## 6. Módulo nuevo: "Ventas" (totales por cajero)

**PDF, punto 1 del panel admin empresa.** Pantalla "Gestión de Ventas" → "Lista de Cajeros": una fila por cajero/ruta, con lo vendido en QR, en efectivo y el total, más los totales generales a la derecha.

No hay hoy ningún endpoint que devuelva esto. `GET /api/company/sales/report` agrupa **por empresa**, no por cajero.

### Endpoint propuesto

`GET /api/company/sales/by-cashier`

**Query params**

| Param | Tipo | Notas |
|---|---|---|
| `companyId` | number | Como en el resto del panel: lo manda el super admin cuando actúa como empresa; para el admin de empresa sale del token |
| `cashierId` | number | Sin filtro = todos |
| `origin_placeId` | number | Sin filtro = todos |
| `destination_placeId` | number | Sin filtro = todos |
| `startDate` / `endDate` | `YYYY-MM-DD` | |
| `status` | `active` \| `closed` | Estado de la salida (la captura arranca en "Cerrado") |
| `page`, `limit` | number | |

**Respuesta propuesta**

```json
{
  "data": [
    {
      "cashierId": 7,
      "cashierName": "Cajero 1",
      "originPlace": "Santa Cruz",
      "destinationPlace": "Cochabamba",
      "qr_seats": 0,
      "qr_amount": "0.00",
      "cash_seats": 0,
      "cash_amount": "0.00",
      "total_seats": 4,
      "total_amount": "400.00"
    }
  ],
  "meta": { "total": 2, "page": 1, "lastPage": 1, "limit": 10, "offset": 0, "hasNextPage": false, "hasPreviousPage": false },
  "totals": {
    "total_seats": 0,
    "total_qr": "0.00",
    "total_cash": "0.00",
    "total_general": "0.00"
  }
}
```

Definiciones a confirmar:
- La fila es **cajero + origen + destino** (en la captura, el mismo cajero podría repetirse con otra ruta). Confirmar el agrupamiento.
- Cada columna muestra **cantidad de asientos y monto** (la captura dice "0 asientos / Bs. 0.00").
- "Vendido total" = QR + efectivo, ¿incluye o no las ventas por app? En la captura, el total (4 asientos, Bs. 400) es mayor que QR + efectivo (0), así que **parece incluir app**. Hace falta la definición.
- Qué cajeros aparecen: ¿solo los que vendieron en el rango, o todos los de la empresa aunque estén en cero? La captura muestra un cajero con todo en cero, así que parece que **aparecen todos**.
- `totals` del filtro completo, no de la página.

> El PDF dice "Modificar l" y se corta. Si falta algo de este módulo, hay que pedirle la aclaración al cliente.

---

## 7. Módulo Buses: filtro por propietario

**PDF, punto 2 del panel admin empresa.**

`GET /api/buses` hoy devuelve **la lista completa sin paginar**, y cada bus trae su `owner`. El front puede resolver el filtro **en el cliente**, sin tocar el backend.

**Solo se pide algo al backend si** la lista de buses se va a paginar más adelante o crece mucho. En ese caso: query param `ownerId` (number, opcional).

---

## 8. Módulo Cajeros: filtro por oficina

**PDF, punto 3 del panel admin empresa.**

Igual que el anterior: `GET /api/cashiers` devuelve la lista completa sin paginar y cada cajero trae `office`. **Se resuelve en el front.**

Si en algún momento se pagina: query param `officeId` (number, opcional).

---

# Puntos del PDF que NO necesitan backend

Los dejo acá para que quede claro que ya se revisaron y son trabajo solo del front:

| PDF | Qué | Por qué no necesita backend |
|---|---|---|
| Super admin 3 | Renombrar a "Reporte de Comisiones por Salidas" | Solo texto |
| Super admin 2 y 3 | Botones "Descargar PDF" | El PDF se arma en el cliente con los datos del endpoint (ver la salvedad de paginación en cada punto) |
| Super admin 5 y 7 | "¿Olvidaste tu contraseña?" y "Actualizar contraseña" | Ya existen: [recuperar-contrasena.md](../recuperar-contrasena.md), [editar-perfil-y-contrasena.md](../editar-perfil-y-contrasena.md) |
| Super admin 8 / Admin empresa 6 / Cajero | 2FA con Google Authenticator | Ya existe para todos los usuarios del panel: [2fa-google-authenticator.md](../2fa-google-authenticator.md) |
| Admin empresa 8 | Etiquetas "Fecha Inicio Viaje / Fecha Fin Viaje" | Solo texto (lo funcional está en el punto 9 de este documento) |
| Cajero 1 | Cambiar contraseña con la contraseña anterior | Ya existe: `PATCH /api/users/me/password` |
| Cajero 3 | Reporte de viaje: quitar "Llegada", salida en formato 12 h | Solo formato de impresión |
| Cajero 4 | "Ver imágenes" → "Ver Bus" | Solo texto |

---

## Checklist para el backend

- [ ] 1. `GET`/`PATCH /api/settings`: 4 parámetros nuevos + fecha de actualización por parámetro
- [ ] 2. `GET /api/reports/finance`: cuatro totales + total disponible + `generatedAt`
- [ ] 3. `GET /api/commissions/by-company`: reporte agrupado por empresa, con filtros y totales
- [ ] 4. `GET /api/commissions`: filtros `companyEnabled` y `companyId` + totales completos
- [ ] 5. `GET /api/company/sales/by-cashier`: totales por cajero, con filtros y totales
- [ ] 6. `GET /api/transactions/travels`: `depositStartDate` / `depositEndDate`
- [ ] 7. `GET /api/customers`: `createdAt` en la respuesta y filtro de fechas por fecha de creación
- [ ] 8. Validación del token de Cloudflare Turnstile en `/auth/login` (y en `/auth/forgot-password`) + site key para el front
- [ ] 9. Confirmar las fórmulas de comisión app / comisión plataforma / total plataforma / total saldo
- [ ] 10. Confirmar si quieren filtros `ownerId` (buses) y `officeId` (cajeros) en el servidor, o los dejamos en el cliente
