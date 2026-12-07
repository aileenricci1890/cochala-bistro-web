# Cochala Bistro

Sitio de pedidos en React 19 y Vite 8. La interfaz es una SPA de una página: el catálogo y sus secciones se mantienen montados mientras las rutas cliente (`/menu`, `/sabores`, `/promociones`, `/nosotros`, `/cochabamba`, `/ubicaciones`) actualizan la URL y desplazan a la sección correspondiente. El carrito se guarda en `localStorage`; el checkout registra el pedido en Supabase antes de permitir continuar por WhatsApp. En `/mis-pedidos` los clientes verifican su correo mediante un enlace y consultan los pedidos asociados a su cuenta.

## Desarrollo

Requiere Node.js compatible con Vite 8. Instala dependencias con `npm install`. Copia `.env.example` a `.env.local` y configura la URL de Supabase y su clave **publishable** (`anon` heredada también es pública). No uses `service_role` ni una clave secreta en variables `VITE_*`.

```sh
npm install
npm run dev
```

Abre la URL local que muestra Vite (normalmente `http://localhost:5173/`). En PowerShell de Windows, si `npm` está bloqueado por la política de ejecución, usa `npm.cmd install` y `npm.cmd run dev`.

Sin credenciales el sitio muestra el catálogo de muestra y desactiva el registro de pedidos. Con Supabase configurado, el catálogo se consulta de la base de datos. El checkout valida los campos, registra el pedido y las líneas en una única llamada transaccional, confirma el número/total devueltos por el servidor y luego ofrece continuar por WhatsApp. Los clientes autenticados pueden consultar únicamente sus pedidos posteriores al cambio de cuentas.

El registro e inicio de sesión de clientes usa su correo y un enlace mágico de un solo uso. El nombre es información de perfil y el teléfono se pide aparte, solo como contacto para el pedido. El checkout requiere una sesión autenticada; los nuevos pedidos quedan vinculados en el servidor a esa cuenta. En `/mis-pedidos` cada cliente solo puede consultar sus propios pedidos. Los pedidos anteriores a la activación de esta función no se vinculan automáticamente.

## Supabase

La aplicación usa el cliente `@supabase/supabase-js` existente. El esquema y las políticas RLS están en `supabase/migrations/`; el catálogo inicial repetible está en `supabase/seed.sql`. El proyecto gratuito existente es `cochala-bistro` (`qzodynprutrpyiwueeog`, `us-east-1`); el esquema inicial y el seed ya se aplicaron desde el Dashboard. No se creó un proyecto duplicado.

1. `.env.local` ya contiene la URL y la clave publishable de este proyecto. El archivo está ignorado por Git; no copies una clave secreta ni `service_role` a variables `VITE_*`. Si cambias de proyecto, obtén los valores en **Project Settings → API Keys**.
2. Las migraciones `20261207000000_customer_phone_accounts.sql`, `20261207010000_customer_email_accounts.sql`, `20261207020000_email_order_contact_phone.sql` y `20261207030000_email_account_phone_contact.sql` ya se aplicaron al proyecto remoto desde SQL Editor. Mantienen cada pedido vinculado al `auth.uid()`. El teléfono de contacto solo debe coincidir con el verificado cuando no hay un correo verificado en la sesión. Se verificó la definición remota. Como se aplicaron manualmente, reconcilia sus versiones en el historial de la CLI antes de futuros `db push`.
3. En **Authentication → Sign In / Providers**, Email está habilitado, Phone deshabilitado, **Allow new users to sign up** activado y **Confirm email** activado. El registro público queda limitado por las políticas RLS para que cada cliente consulte solo sus propios pedidos.
4. En **Authentication → URL Configuration**, permite los retornos a `http://localhost:5173/mis-pedidos`, `http://127.0.0.1:5173/mis-pedidos` y `https://aileenricci1890.github.io/cochala-bistro-web/mis-pedidos`.
5. Supabase requiere un servidor SMTP propio para entregar enlaces de acceso a clientes reales. El SMTP de prueba/por defecto no es adecuado para producción y puede limitar los destinatarios. Configura un proveedor SMTP en **Authentication → Emails → SMTP Settings**; guarda sus credenciales solo en Supabase, nunca en el repositorio ni en variables `VITE_*`.
6. Si se usa la CLI, este entorno aún necesita autenticarse/enlazarse: `npx supabase login` y `npx supabase link --project-ref qzodynprutrpyiwueeog`, desde la raíz de `react-app`. Antes de futuros `db push`, reconcilia las migraciones aplicadas manualmente (`20261116000000`, `20261207000000`, `20261207010000`, `20261207020000` y `20261207030000`) con `npx supabase migration repair <version> --status applied --remote=qzodynprutrpyiwueeog`, verifica `npx supabase migration list --remote` y revisa el dry-run. No vuelvas a ejecutar el seed durante la reconciliación.

El seed agrega por UUID fijo solo productos que no existían; no vuelve a sobrescribir cambios de administración. La promo “2 platos + 2 bebidas” aparece inactiva hasta que se determine un precio válido. El seed remoto se solicita expresamente con `--include-seed`.

### Cuentas de clientes

En `/mis-pedidos` (también disponible temporalmente en `/gestion`) se registra o inicia sesión mediante un enlace de acceso enviado por correo. El correo verifica la cuenta; el nombre y el teléfono del checkout son datos de contacto, no credenciales. El servidor asigna cada nuevo pedido al `auth.uid()` en un trigger y las políticas RLS permiten leer solo pedidos cuyo `customer_id` coincide con esa cuenta. Las filas previas a la migración no tienen propietario y no se muestran a clientes.

Antes del despliegue, define el plazo de conservación/anonimización de datos, el aviso legal definitivo y una mitigación contra pedidos automatizados. El checkout informa al cliente y pide consentimiento para enviar datos al restaurante y a WhatsApp; no solicites datos de pago en el comentario.

## Verificación y compilación

```sh
npm run lint
npm run build
npm run preview
```

No hay un script de pruebas configurado. La migración remota, el registro por correo y las URLs de retorno ya están configurados. Para probar el envío de enlaces a clientes reales aún hace falta configurar un servidor SMTP propio en Supabase y probar la entrega.

## Despliegue

El workflow de GitHub Actions publica automáticamente en GitHub Pages al subir cambios a `master`. El sitio se sirve desde `/cochala-bistro-web/`; el workflow crea `404.html` para que Pages cargue la SPA en URLs internas directas. Para probar localmente, ejecuta `npm run build` y `npm run preview`.

Netlify puede publicar el mismo repositorio automáticamente desde GitHub. Su configuración está en `netlify.toml` (build `npm run build`, carpeta `dist`) y `public/_redirects` mantiene disponibles las rutas de la SPA, incluido `/mis-pedidos`. En **Site configuration → Environment variables**, configura `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` con los valores del proyecto Supabase. No uses `service_role` ni una clave secreta. Luego agrega `https://<nombre-del-sitio>.netlify.app/mis-pedidos` a **Supabase → Authentication → URL Configuration → Redirect URLs** para que los enlaces de acceso regresen a Netlify.

Para conectar el catálogo, los pedidos y el acceso por correo en Pages, configura en **Settings → Secrets and variables → Actions**:

- La variable de repositorio `VITE_SUPABASE_URL` con la URL del proyecto Supabase.
- El secreto de repositorio `VITE_SUPABASE_PUBLISHABLE_KEY` con su clave publishable, disponible en **Project Settings → API Keys** de Supabase.

No uses `service_role` ni una clave secreta. Sin estos dos valores Pages conserva el catálogo de muestra, pero no puede registrar pedidos ni iniciar sesión. Tras configurarlos, vuelve a ejecutar el workflow **Deploy to GitHub Pages**.
