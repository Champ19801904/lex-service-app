# Lex Service App

App interna para administrar la facturación y los cargos a clientes a partir del reporte mensual de horas (Excel exportado de WorkflowMax).

Usuarios: el administrador y el equipo. Los clientes no tienen acceso.

## Qué hace

- **Subir reportes**: lee el Excel del mes, muestra una vista previa y omite los registros que ya estaban cargados. Las columnas Grupo y Submitted se ignoran; se cobran todos los registros.
- **Tiempo sin redondeo**: horas = horas + minutos ÷ 60 (1:33 = 1.55 h).
- **Clientes y subfichas de casos**: cada caso del Excel se asigna a su cliente final (por ejemplo, los casos de Avianca que llegan como "Godoy Córdoba") y a una modalidad:
  - por hora,
  - bolsa mensual del caso (fee fijo, no acumulable, excedente a la misma tarifa),
  - bolsa compartida del cliente (suma varios casos).
- **Moneda (GTQ o USD) e IVA 12%** se definen en la ficha del cliente.
- **Proformas**: borrador → enviada → aprobada con OC → facturada en el ERP (se guarda el número de factura). Exportables a PDF (imprimir) y Excel.
- **Gastos, cargos y servicios manuales** que no vienen en el Excel.
- **Ajustes** de tiempo o "no cobrable", siempre con motivo; todo queda en una bitácora.
- **Reportes** por cliente, caso, abogado o mes, y montos por estado de proforma, exportables a Excel.

## Tecnología

Next.js 16 (App Router), Supabase (Postgres, login y seguridad por filas) y Vercel.

## Puesta en marcha

1. Crear un proyecto en [Supabase](https://supabase.com).
2. En **SQL Editor**, ejecutar `supabase/migrations/0001_esquema_inicial.sql`.
3. En **Authentication → Sign In / Providers**, desactivar "Allow new users to sign up".
4. En **Authentication → URL Configuration**, poner la URL de la app en *Site URL*.
5. En **Authentication → Emails → Invite user**, cambiar el enlace por
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite`
   (y en *Reset password*: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`).
6. Invitar a los usuarios desde **Authentication → Users → Invite user**. **El primero que se invite queda como administrador**; los demás, como equipo.
7. En [Vercel](https://vercel.com), importar este repositorio y agregar las variables de `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase → Project Settings → API).
   - Opcional: `NEXT_PUBLIC_FIRM_NAME` y `NEXT_PUBLIC_FIRM_DETAILS` para el encabezado de las proformas.

## Desarrollo

```bash
cp .env.example .env.local   # y llenar los valores
npm install
npm run dev
npm test                     # pruebas de lectura del Excel y de cálculo de cobros
```
