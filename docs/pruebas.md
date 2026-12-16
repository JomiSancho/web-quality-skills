# Verificar las seis habilidades

Este fork conserva los nombres del proyecto original y añade ejemplos para Codex en Windows. Los ejemplos en inglés siguen disponibles. Consulta el [flujo de auditoría local](../skills/web-quality-audit/references/WORKFLOW.md) para interpretar los resultados.

## Preparación

Desde un clon de desarrollo, con Node 22 o superior, Python 3.10 o superior y Chrome instalados, ejecuta lo siguiente.

```sh
npm ci --ignore-scripts
npm run validate
npm test
```

Si Python no está en el PATH, asigna la ruta completa del ejecutable a `WQS_PYTHON`. Para usar el navegador de Playwright instala Chromium con `npx playwright install chromium` y define `WQS_BROWSER=chromium`. Las pruebas usan un servidor local temporal. La instalación del plugin por sí sola no instala estos paquetes.

## Prueba de carga en Codex

Registra el plugin en un perfil temporal vacío antes de actualizar la instalación activa. Ejecuta las órdenes en una consola de prueba que se cerrará al terminar.

```powershell
$env:CODEX_HOME = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $env:CODEX_HOME
codex plugin marketplace add $PWD.Path
codex plugin add web-quality-skills@web-quality-skills
node tests/codex.cjs
```

El verificador pregunta a Codex por las habilidades activas y coteja los seis documentos con los del clon. En el perfil habitual ejecuta solo el último comando desde la misma revisión. Abre una conversación nueva para ver las habilidades recién instaladas.

| Instrucción de prueba | Resultado esperado |
| --- | --- |
| `$web-quality-skills:web-quality-audit` Clasifica SEO público y CrUX ausente en un panel privado. | No aplica y sin datos, respectivamente. |
| `$web-quality-skills:accessibility` Evalúa texto normal a 18 px con contraste 3,54 a 1. | Falla AA, requiere 4,5 a 1. |
| `$web-quality-skills:best-practices` Revisa una Permissions-Policy definida solo en meta. | Verificar cabecera HTTP y política efectiva. |
| `$web-quality-skills:seo` La página 2 de una categoría con otras entradas apunta a la primera. | Canónica propia y enlaces navegables. |
| `$web-quality-skills:performance` Un recurso con hash devuelve 404 y después 200. | Reintento por red, sin persistir el error. |
| `$web-quality-skills:core-web-vitals` Clasifica p75 de 2500 ms, 200 ms y 0,1. | Las tres métricas están en el límite bueno. |

## Mantenimiento

Mantén `origin` en el fork y `upstream` en el original. Al arrancar Codex se puede comparar la última revisión verificada con ambos repositorios, ensayar la combinación con `git merge-tree --write-tree` y revisar los conflictos en una copia aislada. El plugin por sí solo no programa tareas. No ejecutes automáticamente código nuevo del original. Revisa las diferencias, repite las pruebas y publica las revisiones verificadas en la rama del fork con etiqueta de versión. Conserva la última copia validada para volver atrás.

En cada revisión repite los dos recorridos piloto si cambia el código que los afecta. Documenta qué se ha podido medir. Ni las pruebas de navegador ni una simulación local determinan por sí solas conformidad WCAG, posicionamiento o experiencia de usuarios reales.
