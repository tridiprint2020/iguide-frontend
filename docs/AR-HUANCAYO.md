
## Prueba de campo · 20 dic. 2026 (HONOR X8b, rama `piloto`)

Versión `c669be7` en la vista de Vercel. Mismo lugar del hito del 11 dic.

| Hora | Condición | Lectura del panel `?arFieldDebug=1` | Resultado |
|---|---|---|---|
| 19:10–20:37 | Bajo techo, junto a impresoras 3D | GPS entre ±9.7 y ±49 m; rumbo absoluto fijo cerca de 356° aunque el teléfono girara 360° | Sin faro. Con ±9.7 m la app ya marcaba «beacon», pero la brújula no seguía el giro |
| 21:01 | Patio, lejos de las impresoras | GPS ±8.4 m; rumbo 228.7° absoluto; París a 228.5°; diferencia −0.2° | **Faro 3D visible** (`missionVisible: true`) |

Causas encontradas y cambios aplicados:

1. La regla de calidad GPS de `63942b7` (11 dic, 19:17) escondía el faro con señal mala; el hito lo mostraba incluso con ±48 m. `c669be7` vuelve al comportamiento del hito y avisa «Dirección aproximada · señal ±N m».
2. Una lectura mala suelta borraba el faro. `8d09191` conserva la última lectura precisa hasta 8 s.
3. `0648dab` (16 dic) apagó la guía mientras el GPS convergía. `4b72630` la devuelve.
4. Interferencia magnética de las impresoras 3D: la brújula no siguió el giro bajo techo. Probar lejos de motores e imanes.

Pendiente: el código del diagnóstico del hito (`d0af8ea`) sigue fuera de GitHub. Guardarlo como etiqueta `hito/ar-paris-2026-12-11`.
