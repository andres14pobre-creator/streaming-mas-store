# Streaming y Más Store

Tu tienda, lista para funcionar en Cloudflare sin depender de Lovable.

## Qué hay aquí

- `sitio/`: la página ya armada, con el catálogo inicial y las fotos.
- `worker.js`: el servidor. Guarda lo que publicas en el panel y las fotos que subes.
- `wrangler.jsonc`: la configuración de Cloudflare. La base de datos y el espacio de fotos se crean solos al publicar.
- `fuente/`: el código editable y las pruebas.

## Publicar

1. En Cloudflare entra a **Workers & Pages**, crea una aplicación e importa este repositorio.
2. Deja vacío el comando de construcción y usa `npx wrangler deploy` como comando de publicación.
3. Abre una sola vez el enlace de configuración (`https://tu-direccion/#configurar=CODIGO`) y crea tu clave.

Desde ahí, cada cambio que llegue al repositorio se publica solo.

## Administrar

Toca el engranaje de arriba a la derecha y escribe tu clave. Los cambios se ven para todos al tocar **Publicar para todo el mundo**.

En la pestaña **Recargas** decides si la tienda ofrece recargas de celular, con qué operadores, valores y cobro extra. El cliente la pide y paga por Nequi, y tú la haces en tu app. Empieza apagada.

En la pestaña **APIs** guardas las conexiones con otros servicios (hasta 30) y pruebas si responden. Las claves quedan en la base de datos de la tienda, no en este repositorio, y el panel solo muestra sus últimas 4 letras. Guardar una API no compra ni activa nada por sí solo.

Si olvidas la clave: en Cloudflare abre la base de datos de la tienda, ejecuta `DELETE FROM acceso;` y vuelve a usar el enlace de configuración.

## Cambiar el código

Desde la carpeta `fuente`:

```sh
npm install
npm run construir   # vuelve a armar ../sitio
npm run probar      # necesita Bun
```

Cuando la tienda tenga dominio, escríbelo en `fuente/dominio.json` (por ejemplo `https://midominio.com`) y vuelve a construir, para que los enlaces compartidos muestren la imagen.
