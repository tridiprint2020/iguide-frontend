# Auditoría AR de Huancayo v9

El piloto [París](https://iguide-faro-plaza-huancayo.burlydaisy5.chatgpt.site/expedition/paris/) corresponde al commit fuente de Sites `1ab666244a12a8f46e31803ff1c401c09133c0d6`, árbol `0948ae355cd3db3c5abcf292891fde0dedc7259f`. Este registro acompaña ese código. La rama de auditoría no es un despliegue.

## Evidencia del HONOR X8b

| Hora local, 11 dic. 2026 | Prueba | Resultado |
|---|---|---|
| 14:41 | París automático | Cámara activa, ±16 m de precisión reportada, París a 90 m, guía lateral y faro ausente. |
| 14:46 | Alineación manual | ±4 m de precisión reportada. La app pide apuntar a la base de la entrada. El probador ya conocía la dirección. |
| 14:47 | Después de marcar | El faro se dibuja en la dirección marcada y muestra París a 85 m. La app informa que guardó un recuerdo. Reapertura pendiente. |

La prueba automática queda fallida en las condiciones observadas. El resultado manual confirma que la escena puede dibujar el faro. Queda pendiente la prueba ciega exterior.

## Revisión en el mismo commit

- `frontend/src/pages/ARPage.tsx` contiene la guía, las condiciones que muestran el faro, la alineación manual y la captura.
- Registrar rumbo geográfico hacia París, rumbo de Chrome, fuente absoluta o relativa, edad de la orientación, precisión GPS, diferencia angular y motivo de visibilidad antes y después de «Alinear aquí».
- Verificar la puerta real con 60 s de lecturas GPS y registrar la dispersión. Si la diferencia supera 8 m, comprobar el pin en el mapa y en terreno antes de actualizar el catálogo.
- Probar al aire libre con alguien que desconozca la puerta. La tarea consiste en encontrar el faro siguiendo I.GUIDE sin llevar al participante al destino ni pedirle que marque la entrada.
- Comprobar la regla de llegada de 20 m y reabrir la captura con superposición desde Memory Card tras cerrar la app.
- Registrar fecha, dispositivo, versión de Chrome, SHA del candidato, estado y evidencia de cada intento. Evaluar los criterios P1–P3 del auditor sobre el mismo SHA antes de exponer AR a clientes.

## Comprobaciones locales

Desde `frontend`, con Node 24 y dependencias instaladas:

```sh
npm ci
npm run test:ar-field
npm run test:ar-beacon
npm run test:ar-horizon
npm run test:ar-facade
npm run test:memory-mission
npm run build
```

Guardar aquí el resultado para cada SHA revisado. Las pruebas automatizadas y el resultado en calle se registran por separado.

La instalación con Node 24.24.0, las cinco suites listadas y el build terminaron correctamente. Vite advirtió sobre paquetes minificados de más de 500 kB. El JavaScript servido para AR y la entrada de la app coinciden byte por byte con el directorio dist versionado de v9. La compilación fresca desde frontend produce otros nombres de archivos. Esa diferencia de compilación queda pendiente de reconciliar para certificar que el frontend fuente reproduce exactamente lo publicado.

## Referencia de campo preferida por Christian · 11 dic. 2026

Christian identificó el [diagnóstico aislado de París](https://iguide-paris-diagnostico.burlydaisy5.chatgpt.site) como la versión más acertada hasta ahora. Código `d0af8ea`, despliegue `0e932fc`. En HONOR X8b con Chrome, el faro apareció automáticamente sin «Alinear aquí», señaló aproximadamente hacia París a 101 m con ±4 m de precisión GPS reportada y conservó la dirección al girar. Christian informó que un segundo intento también salió bien.

Otra captura mostró el faro a 98 m con ±48 m de precisión reportada. Conservar el comportamiento observado con buena lectura y corregir la degradación a guía aproximada o mapa cuando la lectura empeore. Siguen pendientes la prueba ciega en calle, la llegada a 20 m y reabrir el recuerdo desde Memory Card. Estado comercial del faro automático: NO-GO hasta validar.

## Candidato de campo · calidad GPS de París

El faro se muestra con incertidumbre angular de hasta 8°. Entre 8° y 15° se ofrece dirección aproximada si hay rumbo vigente. Para más de 15°, datos vencidos o rumbo insuficiente en modo aproximado, se ofrece el mapa. El cálculo usa la precisión GPS reportada y la distancia de la lectura reciente, no una promesa de precisión de brújula. Al recuperar calidad suficiente tras perderla, se actualiza el ancla de posición manteniendo su referencia de orientación.

Validación local con Node 24.24.0: 112 comprobaciones en seis suites, con un criterio pendiente sobre sesgo de brújula. Build correcto. La prueba P1–P5 en calle y la validación comercial siguen pendientes.

## Sondeo del catálogo · 11 dic. 2026 (Huancayo)

Christian reportó pruebas en tres teléfonos y desde distintos puntos. El sitio de diagnóstico compiló el código `6e315a5` en el despliegue `c769822`, con la misma regla de calidad GPS para las misiones activas del catálogo. Se conserva el resultado de París como referencia inicial.

- Lalo’s: faro 3D a 203 m con ±14 m. Otra captura mostró guía por brújula a 202 m con ±18 m mientras la sesión esperaba su tercera lectura GPS. En el segundo celular, 190 m con ±38 m activó «Dirección aproximada» y permitió abrir el mapa.
- Bicho: faro visible a 354 m con ±7 m. Girasoles: faro visible a 721–724 m con ±7–8 m. Christian reportó aparición automática después del aviso de horizonte. Las capturas incluyen avisos de recentrado en algunas tomas y no establecen el orden de todas las acciones.
- El aviso de Memory Card llegó a superponerse sobre el título del modo aproximado. La captura de la confirmación acredita el aviso; la reapertura del recuerdo queda pendiente.

Resultado: sondeo favorable para continuar la revisión. La prueba ciega en calle, la llegada de 20 m y la validación comercial siguen pendientes. Compilación correcta con 112 pruebas aprobadas y un criterio pendiente sobre el sesgo de la brújula.
