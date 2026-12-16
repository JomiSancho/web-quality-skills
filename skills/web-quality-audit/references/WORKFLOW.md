# Auditorías repetibles en local

En Windows también puedes usar `py -3` para ejecutar el analizador. Si Codex ya dispone de la habilidad local `playwright-axe` con `scripts/tools.cjs`, el navegador puede usarla cuando falten los módulos locales. La variable `WQS_TOOLS` tiene preferencia.

Ejecuta cada comando desde la carpeta de la habilidad. Sustituye la URL y el alias por los del entorno autorizado. Fuera del repositorio instala las dependencias en una copia de desarrollo con `npm ci --ignore-scripts` y apunta `WQS_TOOLS` a la carpeta que contiene su package.json. Se necesita Python 3.10+, Node 22+ y Chrome. Si usas Chromium de Playwright, define `WQS_BROWSER=chromium`.

```sh
python scripts/analyze.py ./ejemplos
node scripts/browser.cjs http://127.0.0.1:8080/category/demo/page/2/ public categoria > antes.json
node scripts/browser.cjs http://127.0.0.1:8080/category/demo/page/2/ public categoria antes.json > despues.json
```

En Windows PowerShell 5 guarda el JSON con `| Set-Content -Encoding utf8 antes.json`. Conserva cada revisión en una carpeta local distinta. Una ejecución correcta tiene `success=true` aunque detecte problemas. Un error de ejecución devuelve código 1. No publiques los informes sin revisarlos.

## Cómo interpretar las pruebas

- **Código fuente**. El analizador lee HTML UTF-8 y conserva hasta 100 resultados por grupo. La línea cero identifica al documento. Una advertencia requiere revisión. El atributo alt vacío puede ser correcto en imágenes decorativas. Para contenido dinámico revisa el DOM final.
- **Navegador**. La CLI abre dos ventanas de referencia de 390 × 844 y 1280 × 800 en contextos nuevos y bloquea peticiones HTTP a otros orígenes y service workers. Son tamaños de pantalla, no emulación de un dispositivo físico. Para páginas que dependen de otras fuentes, autenticación, hidratación tardía o cachés, usa `inspect(page, response, scope)` tras preparar un contexto de prueba y esperar la señal de la aplicación. Nunca apuntes por error al formulario de acceso. Revisa primero estado y destino.
- **Cada resultado tiene alcance**. `pass` significa que cumple la comprobación concreta. `fail` indica que falla. `no-data` significa sin datos. `not-applicable` significa que no aplica. `restrictedFeatures` prueba la hipótesis específica de denegar cámara, micrófono y geolocalización. Contrástala con los permisos necesarios. Un duplicado JSON-LD o una canónica distinta requiere interpretación. El delta de Axe cuenta nodos por regla. Verifica los cambios manualmente con la misma versión, datos y estado.
- **Rendimiento**. Usa Chrome DevTools MCP para grabar trazas. Repite al menos tres veces con idéntica versión, pantalla, red, CPU y caché. Informa de mediana y rango. Lighthouse para las demás categorías. Evita recargar estados privados sin prepararlos. `field({lcpMs,inpMs,cls})` acepta valores p75 ya agregados para una cohorte. Adjunta fuente, periodo, segmento y tamaño de muestra si se conoce. No sustituyas CrUX por una traza local.

## Dos recorridos piloto

1. **Laravel**. Con datos ficticios comprueba invitado, rol sin permiso y rol autorizado. Compara cabeceras reales con las del middleware. Abre la campaña, filtra con teclado, fuerza un error de validación y abre y cierra el diálogo. Repite con Axe y verifica foco, anuncios y saltos de contenido. En privado el SEO público no aplica.
2. **WordPress**. Sigue enlaces reales desde una categoría a la segunda página. Verifica el destino, su canónica, mapas de entradas y ausencia de borradores. Identifica el propietario de cada entidad JSON-LD entre tema y plugins. Repite tras corregir la duplicidad y limpiar la caché de prueba. Escala estrategia y contenidos a SEO con Criterio si está disponible.

Documenta por hallazgo la revisión, el contexto, los pasos mínimos, la evidencia anónima, el impacto, el cambio y el resultado al repetir. Si falta lector de pantalla o tráfico real, deja constancia del límite.
