# Explorar · auditoría y rediseño (02/12/2026)

Rama `explorar`. Explorar sigue deshabilitado para el público («Pronto»); esto se probó entrando con `immBootTo('explore')`.
Capturas «antes» en `docs/explorar/antes/` (390 × 844 y compu); «después» en `docs/explorar/despues/`.
Medido en Chrome sin ventana (swiftshader) a 320 × 568, 360 × 800, 390 × 844, 430 × 932, 768 × 1024 y 1440 × 900.

## 1. Problemas reales (antes)

| # | Problema | Medida | Prioridad |
|---|---|---|---|
| 1 | Al entrar, la cámara se va al tope de distancia (`EXP_MAX` 92) y aun así el mapa no entra en celular: los bloques quedan cortados a los costados. | La carta «Mente» en pantalla: 12 × 19 px (320), 17 × 28 (390), 20 × 31 (430), 22 × 35 (768), 21 × 33 (1440). Ilegible. | P0 |
| 2 | Tocar una carta abre el panel pero la cámara **no** se acerca ni la centra: la carta sigue de 17 px y muchas veces queda debajo del panel. | Panel en 390: 366 × 338 desde y 494. En 320: 296 × 295 desde y 261 (tapa media pantalla). | P0 |
| 3 | La carta elegida muestra **todos** sus hilos a la vez. | Mente: 49 hilos. Cuerpo: 66. Mediana del mazo: 8; 50 cartas tienen más de 12. | P0 |
| 4 | La mecánica de «revelar» está muerta: todas las cartas se ven desde el principio, así que «Revelar relacionadas» siempre está deshabilitado y el doble toque no hace nada. | «Sus relacionadas ya están a la vista» en todas las cartas. | P0 |
| 5 | Sin controles visibles de zoom, centrar o encuadrar (el `#expHud` está oculto; «Encuadrar» solo en el menú ☰). Sin pellizco no hay forma de acercarse. | — | P0 |
| 6 | Tocar una relacionada en la lista cambia el texto del panel pero la cámara no se mueve; no hay historial ni «volver». | `EXP.dist` sigue en 92. | P1 |
| 7 | Las relaciones solo se ven tras «Leer más», agrupadas por tipo pero sin dirección: las entrantes van todas en «Vinculada desde». | Mente lista 3 vínculos propios; los otros 46 llegan desde otras cartas. | P1 |
| 8 | Tocar el fondo con una carta elegida a veces abre el panel de un grupo en vez de solo cerrar. | — | P1 |
| 9 | Sin búsqueda, filtros, entradas temáticas ni vista en lista. | — | P1/P2 |
| 10 | Botones de la barra de 40 × 40 (bajo el mínimo de 44); la versión queda encima del panel. | — | P1 |
| 11 | Se cargan los 199 frentes al entrar (`ensureFront`), sin descarte por distancia. | fps sin ventana 2–7 (swiftshader, no representativo). | Pendiente |

Lo que estaba bien: sin errores de JS en ninguna resolución, sin scroll horizontal, arrastrar mueve, pellizco ya existía (`touchPts`).

## 2. Datos de las relaciones

- 1272 vínculos dirigidos en `data/mazo.json` (`vinculos` + `hilos`); 707 son «relacionada» genérica (56 %).
- Los tipados tienen origen y destino: «Conflicto —despierta→ Enojo», «Calor en la cara —suele_acompañar→ Vergüenza»,
  «Respirar —actua_sobre→ Cuerpo», «Cuerpo —te_ayuda→ Respirar» (lo que te ayuda con el cuerpo: respirar),
  «Profecía autocumplida —ingrediente→ Leer la mente».
- 452 pares tienen vuelta; casi siempre la vuelta es «relacionada».
- Todas son curadas a mano. No hay relaciones sugeridas por IA en el mapa general.

**Decisión:** no se cambia el modelo de datos. La dirección ya está: un vínculo de la carta A hacia B se lee desde A con su
frase («Puede llevar a», «Puede despertar», «Te puede ayudar»…) y desde B con la frase inversa («Puede venir de»,
«Puede despertarse con», «Puede ayudarte con»…). Todas las frases van con «puede» o «suele»: son caminos posibles, no reglas.
Cada conexión se marca con su origen (`curada`); el campo queda listo para separar sugerencias de IA si algún día existen,
sin mezclarlas.

## 3. Decisiones de interacción (después)

- **Entrada legible:** el mapa arranca encuadrando el centro del esquema (Conciencia, La Realidad y sus vecinas) a una
  distancia donde las cartas se leen; «Ver todo el mapa» es un botón aparte.
- **Tocar = elegir.** Un toque elige la carta: la cámara se desliza hasta ella y la acerca (sin mover ninguna carta), y queda
  centrada en el espacio que deja libre el panel. Tocar de nuevo la elegida abre el panel completo. Sin doble toque ni hover.
- **Panel (hoja de abajo en celular, columna a la derecha en compu)** con tres estados:
  - *cerrado*: nada elegido; muestra la búsqueda y las entradas temáticas.
  - *compacto*: categoría, nombre, descripción corta, cantidad de conexiones y dos acciones: «Ver conexiones» y «Leer más».
  - *expandido*: texto completo, las conexiones agrupadas por tipo con su dirección y el recorrido.
  Se cierra tocando afuera, con Escape o deslizando la manija hacia abajo; la manija (44 px) alterna compacto y expandido.
- **Conexiones de a poco:** al elegir, se ven los hilos de las 5 más relevantes en celular (8 en compu): primero las tipadas
  que salen de la carta, después las tipadas que llegan, después «relacionada». «Ver las N» muestra todas. Un filtro por
  categoría recorta lista e hilos a la vez. Las cartas fuera del foco se oscurecen.
- **Navegación focal:** tocar una conexión en la lista lleva la cámara a esa carta (no re-acomoda el mapa) y la suma al
  recorrido. «Volver» desanda el recorrido; «Empezar de nuevo» lo borra. El recorrido vive solo en la sesión (no se guarda
  nada nuevo en el navegador).
- **Controles flotantes** de 44 px: acercar, alejar, centrar en la carta elegida y ver todo el mapa.
- **Búsqueda** por nombre, categoría, subcategoría y palabras de la descripción (sin tildes ni mayúsculas).
- **Entradas temáticas** (agrupan categorías que ya existen, no inventan nada): Emociones, Patrones, Vínculos, Recursos,
  Sentido y «Una carta al azar».
- **Lista «Conexiones»** como alternativa a la constelación: es el panel expandido, siempre sincronizado con la carta elegida.
- Tocar el fondo con una carta elegida solo la suelta (ya no abre el panel de un grupo); sin carta elegida, sigue abriendo el
  grupo como antes.
- `prefers-reduced-motion`: la cámara salta en vez de deslizarse y el panel no anima.
- Zonas seguras (`env(safe-area-inset-*)`), alto con `dvh`, sin scroll horizontal.

## 4. Motor multidimensional (tirada profunda)

Se evaluó reusar `PRO_CARD`/`PRO_CAT` (afinidad carta → dimensión) para las entradas temáticas. No se usa: es una afinidad
orientativa pensada para el estado privado de una tirada, y mezclarla en el mapa general la haría pasar por verdad. Las
entradas temáticas solo agrupan categorías del mazo. Nunca entra al mapa nada de una tirada (preguntas, respuestas, puntas).

## 5. Pendiente / límites

- Explorar sigue deshabilitado para el público. Habilitarlo es una decisión aparte.
- fps reales y gestos (pellizco, deslizar la hoja) no se pudieron medir en un teléfono real; el Chrome sin ventana usa
  swiftshader.
- Los 199 frentes se siguen cargando al entrar; un descarte por distancia queda para otra vuelta si en celulares viejos se nota.
- Los nombres de grupo del mapa siguen siendo texto dibujado en 3D; de lejos no se leen (por eso la entrada es acercada).

## 6. Medido después (Chrome sin ventana, cámara en su destino)

| Resolución | Entrada: carta «Mente» | Carta elegida | Panel compacto | Vista completa |
|---|---|---|---|---|
| 320 × 568 | 68 × 110 px | 88 × 138 | 261 px de alto | todo el mapa |
| 360 × 800 | 73 × 120 | 152 × 240 | 265 | todo el mapa |
| 390 × 844 | 79 × 130 | 165 × 261 | 265 | todo el mapa (antes quedaba cortado) |
| 430 × 932 | 87 × 144 | 183 × 290 | 265 | todo el mapa |
| 768 × 1024 | 76 × 126 | 214 × 345 | columna de 261 px | todo el mapa |
| 1440 × 900 | 79 × 126 | 247 × 386 | columna de 380 px | todo el mapa |

- Hilos al elegir «Mente»: 5 en celular y 8 en compu (antes 49). «Ver las 49 conexiones» las muestra todas.
- Sin errores de JS ni scroll horizontal en las seis resoluciones; ningún botón del panel ni de los controles por debajo de 44 px.
- Recorrido probado: elegir → ver conexiones → ir a una conexión (la cámara viaja, nada se re-acomoda) → «Volver» → tocar
  el fondo suelta la carta → entrada «Emociones» (19 cartas) → buscar «miedo» → ver todo → acercar.
- En 430 × 932 la captura del paso 2 midió 0 hilos: con 2–7 fps del Chrome sin ventana el cuadro todavía no los había
  armado; en las otras cinco resoluciones aparecen.
