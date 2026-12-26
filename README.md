# Cryptex

Página para guardar un mensaje dentro de un cryptex pixel art y enviarlo por link.
HTML, CSS y JavaScript puros: no hay que instalar ni compilar nada.


## Cómo funciona

- El mensaje viaja cifrado (AES-GCM, clave derivada con PBKDF2) dentro del link. No hay servidor.
- La combinación no va en el link. Las pistas sí van, sin cifrar.
- Es un juego, no una caja fuerte: alguien con conocimientos podría probar combinaciones cortas por
  fuerza bruta. No lo uses para contraseñas ni datos delicados.
- Los 5 intentos se guardan en el navegador de quien abre; borrar los datos del sitio los reinicia.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `js/cryptex.js` | Modelo 3D, efecto pixel art y movimiento |
| `js/papiro.js` | Dibujo del papiro |
| `js/musica.js` | Música y efectos, generados por código |
| `js/sello.js` | Cifrado, links e intentos (`MAX_TRIES`) |
| `js/app.js` | Pantallas y textos en español e inglés |
