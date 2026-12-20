# Psicotarot · Mesa de cartas

Mesa de cartas 3D para tiradas de reflexión personal (no predicción ni diagnóstico). Todo el front
vive en un solo `index.html`; la IA y la voz en la nube pasan por dos funciones de Vercel.
Idioma del producto, del código comentado y de las respuestas: español rioplatense, con voseo.

## Reglas (obligatorias en cada cambio)

1. **Subí la versión.** Todo cambio, por chico que sea, sube el número del div `#appVer` en
   `index.html` (buscá `id="appVer"`). Formato: `vAAAA.MM.DD·N`.
   - Mismo día que la versión actual → sumá 1 a `N` (`v2026.11.29·7` → `v2026.11.29·8`).
   - Otro día → fecha de hoy y `N` vuelve a 1 (`v2026.11.30·1`).
   - Sirve para comparar la mesa publicada en Claude con la de Vercel: si no se sube, no se sabe
     qué versión está corriendo.
2. **Probá la página antes de dar un cambio por terminado.** No alcanza con que el código "se vea
   bien". Mínimo:
   - Levantá el servidor local (ver abajo) y abrí `http://localhost:8080` en el navegador.
   - Consola sin errores nuevos; la escena 3D carga y se ven las cartas.
   - Ejercitá lo que tocaste (barajar, robar, dar vuelta, tirada guiada, voz, menú, etc.).
   - Confirmá que el `#appVer` que se ve en pantalla es el nuevo (si no, es caché).
   - Si el cambio toca `api/`, probalo con `vercel dev` (el servidor de Python no corre funciones).
   - Si algo no se pudo probar, decilo explícitamente al cerrar.

## Estructura

```
index.html            toda la app: HTML + CSS + JS (~5700 líneas, ~600 KB)
api/lectura.js        función Vercel: lectura de la tirada con Claude (ANTHROPIC_API_KEY)
api/voz.js            función Vercel: texto a voz con OpenAI gpt-4o-mini-tts (OPENAI_API_KEY)
api/transcribir.js    función Vercel: voz a texto con OpenAI gpt-4o-mini-transcribe (OPENAI_API_KEY)
api/evento.js         función Vercel: registro de uso anónimo (Upstash Redis; KV_REST_API_URL/_TOKEN)
api/clima.js          función Vercel: temperatura actual aproximada (Open-Meteo) para el modo NOA
api/admin.js          función Vercel: datos del panel, solo con ADMIN_TOKEN («Authorization: Bearer …»)
api/mazo.js           función Vercel: publica lo editado en «Configurar cartas» con un commit en GitHub (GITHUB_TOKEN)
api/_datos.js         acceso a Redis (`db`) y chequeo de la clave (`esAdmin`); el «_» hace que no sea una ruta
admin.html            panel privado de uso (noindex): pide la clave y la guarda en `mesa-admin`
vercel.json, _headers encabezados COOP/COEP (para que la voz local use varios hilos)
servidor.py           servidor local con esos mismos encabezados (puerto 8080)
Iniciar mesa (*.command|.bat)  doble clic → python3 servidor.py
vendor/ort/           onnxruntime-web (wasm) para la voz neuronal local
vendor/piper/         piper_phonemize (js/wasm/data)
vendor/three.min.js   copia local de three.js (hoy index.html usa la de cdnjs, ver abajo)
models/               voz Piper «Daniela» es_AR (.onnx + .onnx.json); si falta, baja de Hugging Face
data/mazo.json        mazo exportado de la mesa de Claude (07/11), con efecto/acabado por carta y
                      categoría; "assets" mapea id de imagen → data/assets/<id>.jpg
data/assets/          imágenes de frentes y dorsos, <id>.jpg (las que usa la versión publicada)
ui/oraculo2/          el oráculo ilustrado: partes de Figma (body, corona, lid, iris, star .png; white, mask, shade .svg).
                      Originales en assets/oraculo2-originales/
ui/menu-*.png         las cartas del menú principal (originales en assets/menu-originales/)
.claude/launch.json   servidor "mesa" para el navegador integrado de Claude
LEEME.md              instrucciones para el usuario final (uso local y publicación)
files.zip             copia vieja de index.html + lectura.js (28/11); no se usa
assets/               respaldo local, fuera de git: mazo viejo (03/11), zips y png originales
```

Al editar data/mazo.json, nunca perder los campos efecto, acabado, efectoColor ni dorso.modo.
Cada carta con `imagen` necesita su archivo en `data/assets/<id>.jpg` (540 × 960, JPG): si falta, la carta se ve rota en
Vercel aunque se haya vuelto a cargar desde el navegador (lo cargado en el navegador queda solo en ese navegador). Los
originales están en `assets/png-2026-11-29/frente/<id de la carta>.png`; se pasan con `sips -s format jpeg`.
El nombre impreso en la imagen tiene que ser el `nombre` del mazo (v2026.12.08·15: la carta `exclusion` mostraba «Rechazo», que es otra carta;
se cambió por `exclusión.png` de Nico). En v2026.12.08·18 se corrigieron las erratas de `conflicto` («CONFICTO») y `zanahoria` («ZANAHORA»). Al cambiar una imagen, usar un id nuevo (md5 del archivo) para no ver la vieja en caché. Los
prompts de la tirada piden nombrar cada carta con su nombre exacto; la copia `base-data` de `index.html` usa los mismos nombres que el mazo.

### GitHub y publicación

- Repo: https://github.com/chacanico/psicotarot (rama `main`). Es la fuente de la versión publicada.
- `.gitignore` deja afuera `assets/`, los `.zip`, `models/*.onnx` (>100 MB) y su `.onnx.json` (van juntos, solo locales), y `.env*`.
- La copia vieja `lectura.js` de la raíz se borró el 05/12/2026 (la función real es `api/lectura.js`).
- Publicación en Vercel: proyecto `psicotarot` → https://psicotarot.vercel.app.
- Publicar siempre: al terminar y probar un cambio, commit (solo los archivos del cambio) y push a `main`; después
  confirmar que psicotarot.vercel.app sirve el `#appVer` nuevo (pedido del usuario, 30/11/2026).

### index.html

- three.js **r128** desde `https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js`.
  No usar APIs de versiones posteriores (p. ej. `outputColorSpace`, `SRGBColorSpace`): en r128 es
  `texture.encoding = THREE.sRGBEncoding`.
- Un `<script id="base-data" type="application/json">` trae una copia del mazo (`BASE_SNAPSHOT`,
  sin imágenes) como último recurso.
- El JS está dividido en secciones marcadas con `/* ---------- nombre ---------- */`. Las
  principales, en orden: sonido, renderer/escena, mesa, escenarios, categorías/acabados, geometría
  y texturas de cartas, estado, mazo/base de datos (`loadBase`, `connectDb`), efectos por
  categoría, hilos de luz entre cartas vinculadas, animación, acciones (barajar, robar, jugar),
  puntero, carga de archivos, música generativa, editor de cartas, persistencia, cámara, detalle
  de carta, explorar el mazo, micrófono, indicadores de IA/voz (`#diag`), tirada guiada, voz
  (dictado, OpenAI, Piper), azar con criterio y flujo de la tirada.
- Persistencia solo en el navegador: IndexedDB `mesa-cartas` (`dbGet`/`dbSet`) y claves
  `localStorage` con prefijo `mesa-`.

### Dos entornos: dentro de Claude y "exportada"

`STANDALONE = !window.claude` decide el comportamiento:

- **Dentro de Claude** (artifact publicado): datos e imágenes vía `window.claude` y `/_blob/<id>`;
  la lectura usa `claude.use('sample')`.
- **Exportada** (local o Vercel): las cartas se buscan en `data/mazo.json` (también tolera
  `data/mesa-datos/`, `mesa-datos/` y la raíz); las imágenes en `data/assets/`.

Cualquier cambio tiene que funcionar en los dos, o declarar en cuál no.

### Tirada inmersiva

La tirada no usa ventanas, modales ni botones: el texto flota sobre las estrellas y no se ve la mesa.
Referencia de diseño: Figma «Psicotarot», sección con las pantallas 01–07 (no es pixel perfect).

- Capa DOM `#imm` (barra «Psicotarot» + menú, `#immTitle`/`#immSub` en `.imm-head`, `#immLead`,
  `#immWait`, `#immAsk`, onda `#immWave` + campos en `#immAns`, enlaces finales `#immEnd`).
  Tipografía IM Fell DW Pica. El body lleva la clase `imm-on` (no `imm`: esa es de la capa).
- Estado `IMM` (junto a `TIR`). `IMM.l` es la disposición: `c1`/`c2` ojo grande al centro,
  `t` ojo arriba + lugares I-II-III, `s` ojo al costado del texto de la carta. `immEye()` mueve el
  ojo existente (`#oracle`) con variables CSS `--ex/--ey/--es`.
- Pantalla principal (capa `h`): el saludo del oráculo y, recién cuando empezó a verse su última palabra (`immHelloThenMenu`,
  `animationstart` de la última `.imw` + 1,3 s; volviendo al inicio, enseguida), tres cartas (`IMM_HOME_HTML`: Tirada, Mesa libre,
  Explorar). Si existen `ui/menu-tirada.png`, `ui/menu-libre.png` y `ui/menu-explorar.png` (2:3), la carta es la imagen
  y el texto va en su pergamino (`.hc-png`); si no, el diseño dibujado. Hover: escala, giro, brillo y chispas;
  sonido al pasar (`Sfx.shimmer`) y al elegir (`Sfx.magic`). «Tirada» → `immStart`; las otras → `immBootTo`.
  Mesa libre está deshabilitada (v·22, pedido del usuario): clase `.soon` (más oscura, sin hover ni sonido) con la
  etiqueta «Pronto» (`.hc-soon`); en el menú ☰, `#immExit` va `disabled` con «Pronto». Explorar está abierto a todos desde v2026.12.09·1
  (pedido del usuario): la carta del inicio, `#immExplore` en el menú ☰ y `#explorar` en la dirección llevan al explorar simple. Para volver a habilitarlas,
  sacar `soon`/`aria-disabled` de `IMM_HOME_HTML` y `soon`/`disabled` de esos dos botones.
- Arranque (v2026.12.02·15, pedido del usuario): la página abre directo en la tirada (la mesa clásica no se ve), todo en negro
  (`body.booting` oculta la barra y la llama). La carga es el cielo que se va dibujando desde el centro: `#bootVeil` es un degradado
  radial cuyo radio (`--r`) sigue a lo cargado (`BOOT.p` con `bootProg`: fuentes .15, mazo .3, escena .4, chequeos de voz, dictado y
  admin hasta .7, audio del saludo .92, todo 1; `bootTick` lo suaviza en `BOOT.d`). Ya no hay puntitos (`#bootLoad`). `immReady`
  espera esos chequeos y el audio del saludo (hasta 7 s, también con Gemini) y, recién con el cielo completo (`BOOT.ready`), el
  oráculo nace grande al centro (capa `c1`; `immBorn`, clases `or-pre`/`or-in`) y saluda ahí con el texto blanco debajo, sin globos
  (`orBubble` no muestra nada en el arranque hasta que aparece el menú). Cuando entra el menú, `immHelloThenMenu` pasa a la capa `h`: el
  oráculo sube y se achica a su lugar y, 420 ms después, aparecen las cartas (pedido del usuario, v·20) y saluda enseguida, sin quedar «pensando». Si el
  navegador todavía no deja sonar audio (lo normal sin un toque previo), el saludo solo se escribe y la voz lo dice al elegir una opción
  (`immWelcome`). No hay «Tocá para entrar» (se sacó en v·21: el usuario no lo pidió). Por las dudas,
  `bootUnveil` (= `bootProg(1)`) a los 14 s.
  Logo (v2026.12.02·22, pedido del usuario): mientras carga se ve «Psicotarot» grande al centro (`#bootLogo`, IM Fell DW Pica; en Figma
  no hay logo gráfico, la marca es esa palabra). Entra cuando está la tipografía y, con todo cargado, `immBorn` lo desvanece (750 ms) y
  recién entonces nace el oráculo. Desde v2026.12.05·18 (pedido del usuario) es más grande (`clamp(52px, 18vw, 190px)`) y, mientras carga, crece y se
  inclina apenas (`blTilt` en `.bl-t`: escala 1,12 y -4°) y después se mece despacio (`blSway`). Fuera del inicio (otro modo, chat), `bootUnveil` lo saca igual. Después del saludo (`IMM_HELLO`, `immHelloThenMenu`) aparecen las tres cartas; volviendo
  al inicio, enseguida. Mesa clásica y exploración están en el menú.
- Primera pregunta (en celular el mazo ocupa ~44 % del ancho, `IMM.deckS` en `immDeckIntro`, y al abrirse en abanico vuelve a su escala;
  el halo del mazo es un degradado propio, muy suave, sin borde visible): un mazo fino (las cartas del abanico apiladas, `immDeckIntro`) con halo y chispas
  (`IMM_DFX`, `immDeckFx`); al elegir se abre en abanico. El comentario tras tu pregunta lo escribe la IA según el
  contenido y la gravedad (`rdQuipFor`, Haiku, 2,6 s máx.; si no, `RD_QUIPS`/`RD_QUIPS_SOFT` según `rdGrave`).
- Tocar una carta boca arriba que esté al frente (no las desenfocadas) la acerca en la mesa (la cámara, en `immCam`) y
  abre `#immCard` (`.imc-side`) pegado a su derecha: carta y panel forman un bloque centrado (`immFocusGeo`; cada cuadro
  `immFocusFx` ajusta `--ml` al borde real de la carta). En celular la carta queda arriba y el panel abajo. Mientras está
  abierta, el oráculo y la lectura se apartan (`body.imm-focus`); la carta sigue apenas al mouse (`IMM.px/py`). Tocar
  afuera (u otra carta) cierra. Categoría y subcategoría son etiquetas (`.imc-tag`): piden confirmación en un modal
  centrado (`immAskMap`) y llevan al mapa del mazo arrancando encima de su grupo (`immGoExplore` →
  `expEnter({focus, slow})`, cámara lenta con `EXP.slowUntil`), con el panel del grupo y la carta resaltada (`EXP.mark`).
- Desenfoque (`renderScene`): radio más ancho y cuatro vueltas, para que las cartas de atrás queden como manchas sin borde;
  `fxTex.soft` es un degradado que llega a cero antes del borde.
- `immFocusFx` (llamada en el bucle, junto a `immLightUpdate`) aplica y deshace cada cuadro la elevación, escala e
  inclinación de la carta abierta (`z.f`) y de la carta en hover (`z.h`, `IMM.hovT`: se levanta y se inclina apenas),
  un haz de luz sobre la señalada (`IMM.beam`) y baja un poco el brillo de las demás. El hover suena a cartón
  (`Sfx.cardHover`). En el panel de la carta, «Adaptar a mi caso» (`.imc-adapt`, solo exportada con IA y pregunta, y recién en el final: `IMM.fin`) llama a
  `immCardPersonal(c, m, true)`: pide a la IA (Haiku) una versión del texto escrita para la persona con su pregunta y respuestas,
  con barra de progreso (`.imc-prog`) y nota «Adaptado a tu caso» (se guarda por tirada; si ya está, se muestra al abrir). Las
  etiquetas son solo la categoría (sin subcategoría como «Con otros»).
- Globo del oráculo (`orBubble`): uno solo a la vez —una frase al tocarlo (`orSay`, `OR_CLICK`), un aviso corto de
  espera (`OR.waitText`, sin puntos suspensivos) o la oreja mientras escucha—, con entrada y salida elásticas. La punta es un
  triángulo recortado (`clip-path`) a 24 px del borde, lejos de las esquinas redondeadas (antes un cuadrado girado asomaba).
  Párpados 2D: el de arriba baja con su línea de pestañas y el de abajo sube con una línea fina y translúcida;
  el hover cierra el ojo solo sobre el ojo; el clic vibra. Al pensar, la órbita ondula (`orWave`) y emana ecos de luz.
- Lo último que respondiste queda abajo en letra chica (`immHeard`); tocándolo se despliega todo lo que respondiste
  (`immHistory`). Mientras piensa, el globo rota frases («Tomando perspectiva», `OR_THINK`).
- Si la última respuesta tiene bastante contexto (9+ palabras), el abanico deja elegir una o dos cartas
  (`IMM.pickMax`, `immPickTwo`): `rdNextTwo` pide a la IA las dos a la vez (`rdPrompt(..., two)`, campos `id` e
  `id2`), las revela juntas una tras otra y da una sola lectura; la tirada suma un lugar (`rdExtendRoles`).
- La lectura (y el nombre de la carta) espera a que la carta termine de revelarse (`c.revealAt`).
- Pantalla principal: oráculo + saludo + cartas se centran como un bloque (`immEye` con capa `h` calcula `--hh`/`--he`);
  en celular las cartas del menú van de borde a borde (carrusel, 84vw).
- El oráculo nunca queda descentrado sin un texto que lo justifique: en la capa `s` (escritorio) va al costado solo si hay lectura,
  título o aviso (`immSideText`); si no, al centro. `immCarUpdate` (cada cuadro) vuelve a llamar a `immEye` cuando eso cambia, así se
  mueve y cambia de tamaño a medida que entran y salen los textos.
- El oráculo nunca queda sobre la barra de arriba (`immEye` lo baja; `orExt` = cuánto sube y baja lo visible).
  En celular la lectura empieza debajo del oráculo (`--lt`); si es larga, `immLeadFit` limita su alto hasta el borde
  de arriba de las cartas y hace scroll.
- Voces fijas de ElevenLabs en `EL_FIJAS` (`api/voz.js`): Tarotista (la de la mesa) y Noemí (la anterior). Si la lista de la cuenta
  falla, igual se ofrecen las fijas.
- Voz por defecto fuera del modo NOA: Sage de OpenAI (`VOZ_SAGE`, `oai:sage`; desde v2026.12.02·3, para ahorrar créditos de
  ElevenLabs; en ·2 fue Sulafat de Gemini, `VOZ_SULAFAT`, demasiado lenta; antes Tarotista, `VOZ_TAROTISTA`, `el:oOoAgeUfFOj88oh8A3k0`, y antes Noemí, `VOZ_NOEMI`). Una vez por navegador se
  borra la voz guardada (`mesa-voz-sage`) para que tome la nueva. Gemini es la más lenta y no se precarga (ver «Auditoría de voces»).
  Tarotista es una voz de la biblioteca: requiere plan pago de ElevenLabs. Si ElevenLabs falla, la mesa usa OpenAI (`coral`) antes que la voz del navegador.
- Gemini tiene poca cuota (modelos de voz en vista previa): no se le piden audios por adelantado (`oaiPrefetch` lo
  saltea) y, si responde 429, descansa un minuto (`OAI.gemPause`) y mientras tanto habla OpenAI.
- En la tirada los frentes usan un material sencillo, sin holograma, metálico ni brillo (`frontMat` con `IMM.on`;
  `immFronts` los cambia al entrar y salir). Semimate (v2026.12.05·4, pedido del usuario: en hover se veían muy blancos o muy negros): la imagen se ve sobre todo
  por emisión pareja y la luz directa suma poco (`IMM_SEMI`: `k` color .5, `e` emisión .5, aspereza .62, reflejo del entorno .18, haz
  del hover `beam` .1, antes .26). `m.userData.k0` guarda el color base: quien atenúe frentes (`immFocusFx`, exploración) lo multiplica.
- Final de la tirada: la lectura final va centrada y grande en la capa `f` (escena desenfocada); después pregunta por
  las prácticas (por voz o tocando). Con la lectura dicha, el final es un carrusel de tres vistas: «Lectura final», «Tu tirada» y
  «Prácticas» (`FIN_NOM`, `immFinViews`, `immFinGo`, `immFinStep`; `#immCar`: flechas a los costados —en celular, abajo—, flechas
  del teclado y deslizar en el celular; sin pestañas). El título de cada vista es independiente del contenido (`#immFinT`,
  `immFinTitle`, `FIN_TIT`, desde `immCarUpdate`): aparece con fundido hacia arriba después de que cargó lo de abajo, entre el
  oráculo y el contenido. La lectura, al volver, arranca a la misma altura que «Tu tirada»/«Para llevar a la práctica» (`.fin2`) y se dibuja rápido (`.fast`). Lo que no se ve sale de cuadro
  (`immFrontOut`). Abajo, «Compartir» es un botón grande y centrado (`.fin-share`, dorado; naranja en NOA) y «Nueva tirada» va debajo, como
  texto, sin ícono (`immFinEnd`). `immCarUpdate` (en `immWaveLoop`) lo muestra
  solo sin preguntas pendientes ni carta abierta.
  «Compartir» (`immShare`) arma una imagen de story (1080 × 1920 JPG): las cartas que salieron en abanico, sus nombres y la lectura
  final (letra y cartas se achican hasta entrar; todo centrado). No incluye la pregunta ni las respuestas. La comparte solo con
  puntero grueso (celular); en compu siempre la descarga (en Mac el menú de compartir no servía).
- Tu respuesta grande sube y se desvanece; la chica entra por abajo y empuja a la anterior (`immFlyDown`, `immHeard`).
  Las zonas con scroll (`.sc-auto`) muestran la barra solo mientras se desplazan. «Ampliar» se desenfoca con el fondo.
- Vista previa al compartir: metadatos Open Graph y Twitter en el `<head>`, imagen `ui/og3.jpg` (1200 × 630, JPG liviano; el original es `ui/og3.png`, fuera de git; `og2.jpg` es la anterior; `og.png` se borró el 04/12/2026).
  Cada imagen nueva va con otro nombre, así las redes no siguen mostrando la vieja.
- Respuestas: tu pregunta y cada respuesta se ven grandes en el centro y después bajan, chicas, al pie
  (`immFlyDown` → `immHeard`). Antes de irse esperan a escribirse enteras (`immWriteMs`: palabra por palabra + un rato para leer;
  en la pregunta, junto con la voz en `immAfterSpeech`). El globo dice «Te escucho» mientras escucha. En «Seguir», el botón (entero clickeable) dice
  «Hablá para responder o clickeá acá para seguir» (sin micrófono, «Seguir»); si la escucha se cortó, `immWaveLoop` la vuelve a encender.
- `rdRedundant` saca del mazo las cartas que repiten o engloban a una que ya salió (p. ej. «Necesidad» después de
  una carta de Necesidades); el prompt también lo pide.
- Dorso por defecto (`defaultBackCanvas`): relieve muy sutil (`bumpScale` .016), enrejado fino satinado sobre fondo
  mate; el color se elige en el menú (`BACK_COLORS`, `mesa-dorso-color`, `backSetColor`). Por defecto, bordó (`#3A0A16`).
- Al empezar un modo o una tirada nueva (`immStart`, `immBootTo`, `rdNewTirada`), `musNext` ponía (hasta v2026.12.05·13; ahora pone una generativa al azar) la pista grabada «Pale Observer»
  (`ui/tirada-pale-observer.mp3`, `dflt`, `stream`: va por un `<audio>` con `MediaElementSource`, en loop, `vol` .065 (era .045; v2026.12.05·1); desde v2026.12.04·5,
  pedido del usuario; original en `assets/music/`), salvo que en esta visita se haya elegido otra en el menú (`Music.picked`). Las
  generativas (Bruma, Raíces, Cosmos, Ritual) siguen en el menú.
  Las de solo frecuencias (432 Hz, 528 Hz) nunca suenan solas: solo si alguien las elige en el menú (ni siquiera al recargar).
- Pantalla principal: un `ResizeObserver` sobre `.imm-head` y `#immEnd` vuelve a llamar a `immEye` cuando cambia el alto del
  saludo o de las cartas, así las cartas del menú nunca pisan el texto.
- Tu turno (solo cuando el oráculo espera una respuesta: escucha un campo o espera un sí/no, `IMM.input || IMM.yn`, y no está
  hablando, y solo con el micrófono encendido: `MIC.stream` sin `RD.noMic`/`RD.micBlocked`): `body.tu-turno` (en `immWaveLoop`) muestra `#immMist`, una bruma violeta que sube desde abajo y un velo en los bordes
  que se abre y respira (`mistBreath`); al terminar bajan y se apagan. En «Seguir», «¿Seguimos?», «¿Continúo?»…
  (`OR_SEGUIR`, una por carta, `IMM.segQ`) va debajo de la lectura (`.seg-q`), no en el globo. La onda de las opciones es más larga (56 barras) y el texto de «Seguir» más tenue.
  Al pasar a la pregunta o al abanico se cierra la carta abierta. «Seguir» dice «Hablá para responder o clickeá (tocá) para escribir tu respuesta»: tocándolo aparece el
  campo (`immTypeNow`); Enter vacío o «sí» sigue. Mientras escribís se ocultan la onda, «Te escucho» y esa instrucción. Sin micrófono, el botón dice «Seguir» y sigue directo.
- El globo nunca dice lo mismo que el texto blanco de abajo (título, lectura, pregunta o subtítulo): si coincide, no aparece.
- Globo del oráculo: si hay texto de lectura en pantalla (`#immLead`), va abajo a la izquierda (`.alt`; en celular, a la izquierda
  a media altura). En celular compensa la escala del oráculo (`calc(15px / var(--os))`) para leerse bien.
- En las opciones que se pueden decir en voz alta (Seguir, lectura final, prácticas) va una onda chica (`immSegWave`,
  `.seg-wave`) que copia a la grande en `immWaveLoop`. Los resultados parciales ya no ofrecen «Comenzar de nuevo»
  (está en la barra).
- Una sola barra arriba en todos los modos: la de la tirada (`.imm-nav`, `#immSnd`, `#immMenu`) se mueve a `#immTop` y la
  barra clásica (`.bar`) no se muestra. El menú ☰ cambia según el modo (`.mm-free` mesa libre: barajar, robar, recoger,
  escenario; `.mm-exp` exploración: encuadrar; `adm-only`: configurar, cargar, actualizar, exportar) y sus ítems con
  `data-k` aprietan los botones de la barra clásica. «Comenzar de nuevo» y la voz solo se ven en la tirada.
- Exploración: todas las cartas a la vista desde el principio (`#expHud` oculto; revelar y doble toque ya no se usan). Sin hilos ni
  resaltado al pasar el mouse: solo la carta elegida muestra sus vínculos.
- Explorar simple (v2026.12.08·17, pedido del usuario; Figma «Psicotarot» › «Explore mode», nodo 264:8494): reemplaza al mapa 3D. Es una capa
  DOM (`#ex2`, sección `explorar simple`, estado `EX2`) sobre el cielo cósmico; `body.ex2-on` oculta el 3D y el oráculo. `immBootTo('explore')`
  e `immGoExplore(uid)` llaman a `ex2Open({uid})`; `immHome` la cierra (`ex2Close`). Pestañas «Categorías» (carrusel de dorsos de cada
  categoría con su descripción; tocar la del medio abre sus cartas) y «Cartas» (barra de categoría con flechas, carrusel de frentes, descripción
  y «Ver detalles»). Carrusel `ex2Stage`: flechas, teclado y deslizar. Detalle (`ex2Detail`): nombre con flechas (cartas de la categoría),
  etiqueta de la categoría (vuelve a sus cartas), chips con las secciones de la carta tal cual (`secciones`), «Para preguntarte» (`pregunta`) y
  «Relacionadas (N)» (`ex2Rel`: vínculos salientes, entrantes y a mano), con la carta desenfocada detrás. Buscador (lupa): por nombre sin
  tildes, lo escrito claro y el resto tenue; Enter abre la primera. Desde v2026.12.08·19 (pedido del usuario) el carrusel de cartas no da la vuelta (nunca
  repite una carta a la vista) y en compu las cartas de la categoría se ven todas (`.ex2-stage.row`: una sola fila; si así quedan de menos de 100 px, dos o tres filas, cada una centrada); tocar otra la elige y tocar la elegida abre el detalle. Las categorías giran
  sin fin solo si son 5 o más. Desde v2026.12.09·1 está abierto a todos (menú ☰ → «Explorar el mazo», `#immExplore`). El mapa 3D (`expEnter` y lo de abajo) queda en el código sin uso.
  v2026.12.08·20 (pedidos del usuario): `ex2Open` corre antes que `rdClose` (en `immBootTo` e `immGoExplore`) y `ex2Close` deja `body.ex2-on`
  (y el cielo, `EX2.vis`) hasta terminar el fundido: nunca asoma la mesa vieja. Sonidos de menú sutiles (`Sfx.menu`: step, cat, open, close),
  no de naipes. Soltar al deslizar vuelve suave (`translate` en la transición; elástico en las puntas). Las cartas entran y salen animadas
  (`ex2Stage(fresh)`: número = dirección al cambiar de categoría o pestaña, `true` = desde abajo; `ex2SlOut`). La descripción tiene alto fijo
  (96 px; la carta nunca se achica) con scroll y bordes desvanecidos (`ex2DescEdges`, `.ft/.fb`). El detalle (`#ex2Det`) es una capa oscura y
  desenfocada que sube desde abajo (`.up`) y baja al cerrarse. Un resultado del buscador lleva a la carta en el carrusel (`ex2GoCard`), no al
  detalle. Una sección que es una lista de nombres de cartas (p. ej. «Cuerpo») se ve como filas con enlace (`ex2Links`: al menos la mitad
  coincide exacto con un nombre del mazo; lo demás, filas sin enlace con el mismo texto).
  v2026.12.09·2 (pedidos del usuario): en el inicio Explorar es la 2.ª carta y, al elegir algo que no es la tirada, el oráculo sube y sale
  por arriba (`body.or-up`, lo saca `immHome`); en celular la fila del inicio tiene aire arriba y abajo para que el brillo no se corte. Al
  entrar, las cartas llegan de a una desde abajo (la del medio primero) con un naipe cada una (`Sfx.group`). Las de los costados ya no se
  desenfocan (dejaban una imagen residual al deslizar). El detalle no lleva la carta desenfocada detrás: es un velo con desenfoque real del
  fondo; deslizar hacia arriba en el carrusel lo abre y hacia abajo lo cierra (dedo o mouse). Primera pestaña «Descripción» (por defecto).
  Las categorías muestran «N cartas». «Compartir» en el detalle (`ex2Share`): imagen 1080 × 1920 con la carta (esquinas de radio 64),
  categoría y descripción (sin el nombre: ya está en la carta, v2026.12.09·3), y el mensaje con el enlace `https://psicotarot.vercel.app/#carta=<uid>` (siempre la dirección publicada, también probando en local; abre el explorar en esa carta); en compu baja la imagen y copia el mensaje.
  Las veces que se comparte van en la sesión del explorar (`sh`).
  v2026.12.09·4 (pedidos del usuario): deslizar o las flechas solo hacen el snap (`ex2Step` llama a `ex2Render()` sin dirección; con
  dirección salían y entraban todas, como al cambiar de categoría). Las cartas fuera de foco vuelven a ir desenfocadas, opacas y más oscuras
  (`.side`, `.dim`: `blur` + `brightness`) y un haz de luz (`.ex2-beam`, ubicado en `ex2Stage` con `--bx/--by`) baja sobre la elegida, que
  además lleva un brillo arriba (`.ex2-sl.cur::after`).
  v2026.12.09·6 (Figma «Psicotarot», nodos 269:13741 y 269:15044; solo compu, el celular no cambia): las categorías van en una franja de lado
  a lado (`.ex2-stage.wide`, `K` cartas por lado en `ex2Stage`, sin flechas) con «Compartir» de la categoría (`#ex2CShare`, `ex2ShareCat`:
  dorso, nombre, «N cartas» y descripción; enlace `#categoria=<id>`, que abre el explorar en esa categoría con `EX2.cat0`). El detalle en compu
  no es una capa: las pestañas siguen a la vista (tocarlas cierra el detalle) y va en tres columnas (`#ex2Dk`): la carta con «Compartir», la
  categoría, el nombre y todas las secciones seguidas (`.ex2-sh`), y «Relacionadas (N)». El ícono de compartir es una flecha de envío (`SEND`).
  Las dos imágenes para compartir salen de `ex2ShareImg`. Tocar una carta del costado en la pestaña Cartas solo hace el snap.
  v2026.12.09·7 (pedidos del usuario): sin el haz de luz (la elegida sigue iluminada con `::after`); en celular «Ver detalles» más separado
  del borde y la versión chica (7 px); explorando, el menú ☰ no muestra las acciones de mesa libre ni «Explorar el mazo». Los indicadores
  de IA y Voz (`#diag`) quedan ocultos para todos.
  v2026.12.09·8 (pedidos del usuario): al cambiar de categoría o de pestaña las cartas se reparten desde abajo, escalonadas, con un naipe
  cada una (`ex2Deal`; `ex2Stage` ya no usa la dirección para entrar). Celular: «Compartir» va arriba de «Ver detalles»/«Cerrar detalles»
  (`.ex2-mshare`, `#ex2KShare` comparte la carta del medio), que tienen más aire arriba, y en el detalle la etiqueta de categoría va arriba
  del nombre. La llama no se ve explorando. Esquinas de las cartas un poco menos redondeadas (17 px).
  v2026.12.10·1 (pedidos del usuario): en compu las dos pestañas son una franja con la carta en foco al centro, siempre del mismo tamaño
  (alto ≈ 30 % de la ventana, sin importar cuántas cartas tenga la categoría; la fila con todas las cartas, `row`, quedó sin uso), y el
  bloque título/carta/descripción va centrado en el alto libre (`.ex2-sp` + `#ex2Main::after`), con la descripción pegada debajo.
  Viendo cartas, las categorías van como pestañas de lado a lado (`#ex2CTabs`, `ex2CTabs`: scroll horizontal, la elegida centrada,
  bordes desvanecidos; reemplazan a `#ex2Cbar` en compu). X para cerrar el detalle (`.ex2-x`, `data-x="close"`, en celular y compu).
  Textos más grandes en compu y esquinas un poco más redondeadas (20 px).
  v2026.12.10·2 (pedidos del usuario): las cartas en compu miden ~36 % del alto (`EX2_DK_H`), o lo que quede libre si no entran el
  título, la descripción y los botones. Esquinas proporcionales a la carta (`border-radius: 12% / 6.75%`, también en el detalle).
  Viendo cartas, el nombre de la carta va de título arriba («N de M» debajo), como en categorías (en celular, debajo de la barra de categoría).
  En compu «Compartir» va debajo de la descripción y «Ver detalles» abajo de todo. Etiquetas, filas, pestañas y la X llevan desenfoque de
  fondo; las columnas del detalle ya no tienen máscara (anulaba ese desenfoque). Detalle en compu: sin la etiqueta «Descripción» y las
  secciones como subtítulos (`h3.ex2-sh`), igual que «Relacionadas». Textos y chevrones de las filas más grandes en compu.
  v2026.12.10·6 (pedido del usuario): en compu la descripción no tiene alto fijo ni scroll: `ex2DescMax` mide la descripción más larga
  del mazo con el ancho actual (120–240 px) y `ex2Stage` calcula con ese alto el tamaño de la carta y el espacio de arriba (`.ex2-sp` con
  flex fijo), así la carta no se mueve con el largo del texto. En pantallas bajas la carta no baja del 28 % del alto y ahí la descripción
  más larga puede necesitar scroll.
- Biblioteca (v2026.12.20·4, pedido del usuario; Figma «Rediseño · momentos clave», «Explorar como biblioteca», nodos 288:4476 y 288:5134;
  por ahora solo en la rama de desarrollo): primera pestaña del explorar y la que abre (`EX2.tab = 'lib'`; `#categoria=` sigue abriendo
  Categorías y `#carta=`, Cartas). `#ex2Lib`, `ex2Lib()`: un estante por categoría (`.ex2-shelf`: nombre, primera frase de la descripción
  con `ex2Sub`, «N cartas» → pestaña Cartas de esa categoría, `data-x="libcat"`) con sus cartas en una fila que se desliza (`.ex2-row`,
  imágenes `loading="lazy"`; en compu, flechas al pasar el mouse solo si la fila no entra, `.ov`). Tocar una carta (`.ex2-lc`) abre el
  detalle de siempre sin salir de la biblioteca (`ex2OpenCard` deja `tab` en `lib`), así cerrarlo vuelve al mismo lugar del scroll.
  v2026.12.20·6 (pedido del usuario): en compu cartas más grandes (`clamp(150px, 12.5vw, 210px)`) y cada fila llega hasta el borde de la
  ventana; los títulos quedan alineados con el margen `--L`.
- Explorar rediseñado (v2026.12.02·30, auditoría en `docs/explorar-auditoria.md`; sigue deshabilitado para el público):
  - Vista cenital (v2026.12.05·5, pedido del usuario): las cartas aparecen ya ubicadas, sin vuelo de entrada ni sonido, y la cámara
    mira derecho hacia abajo casi sin perspectiva: `expLens(on)` cierra el ángulo a `EXP_FOV` (2°) y todas las distancias de
    exploración se multiplican por `EXP_K` (`EXP_MIN`, `EXP_MAX`, el mínimo de `expFit`); `EXP_DIR` es (0, 1, 0), `camera.up` (0, 0, -1)
    y `expUpdate` aleja también el plano cercano. Al salir (`expExit`, `expAbort`) vuelve a 36°. Sin parallax explorando.
  - Para probarlo: el admin entra con `#explorar` en la dirección (v·32; espera el arranque y la clave, y llama a `immBootTo('explore')`).
  - Entrada acercada al centro del esquema (cartas de ~20 % del ancho en celular, 72 px en compu); «Ver todo el mapa» aparte
    (`EXP_MAX` 260).
  - Tocar elige (`expSelect`): la cámara se desliza y la acerca en el espacio libre (`expFree`, `expAim`, `expFocus`) sin mover cartas.
    Tocar la elegida agranda o achica el panel; tocar el fondo la suelta (`expDeselect`; sin carta elegida abre el grupo como antes).
  - Panel propio `#expUi` (no usa `#detail`): `#expSheet` es hoja abajo en celular y columna a la derecha en compu, con estados
    `intro` (búsqueda, entradas temáticas `EXP_TEMAS`, carta al azar, recorrido), `card` (categoría, nombre, descripción corta,
    cantidad de conexiones, «Ver conexiones» y «Leer más») y `full` (texto completo, conexiones, recorrido). La manija `#esGrip`
    alterna y se desliza; Escape achica o suelta. `--esh`/`--esw` corren los controles y la versión.
  - Controles `.exp-ctl` de 44 px: acercar, alejar (`expZoom`, alrededor del centro libre), centrar en la elegida y ver todo.
  - Conexiones (`expConns`): salientes y entrantes con su frase dirigida (`EXP_REL`, siempre con «puede»/«suele»), marcadas
    `src:'curada'`; orden tipadas salientes y entrantes, hilos, «relacionada», alternando tipos. `expVis` muestra 5 (8 en compu),
    «Ver las N» y filtro por categoría (`EXP.fcat`); los hilos (`linkUpdate`) y el oscurecido (`expUpdate`) siguen esa misma lista.
  - Recorrido de la sesión (`EXP.hist` para «Volver», `EXP.seen` para la lista); nada nuevo se guarda en el navegador.
  - Búsqueda sin tildes por nombre, categoría, subcategoría y descripción (`expSearch`). Las entradas temáticas solo agrupan
    categorías existentes; no se usa la afinidad del motor profundo (`PRO_CARD`) ni datos de tiradas.
- Paneles y modales sin cruz (`.imc-x`, `.dclose` ocultos): se cierran tocando afuera (un `pointerdown` global para el DOM;
  sobre la mesa, cada modo decide) o con Escape.
- Nunca texto en mayúsculas sostenidas (ni `text-transform:uppercase` ni `toUpperCase`), tampoco en el panel.
- Celular (puntero grueso): no se puede seleccionar texto salvo en los campos. Hápticos con `haptic(tipo)` (`HAP`: tap, pick,
  reveal, turno, magia): vibración en Android; en iPhone (Safari 18+), un interruptor oculto `<input type=checkbox switch>`, que
  solo responde si viene de un toque. Suenan al tocar opciones y cartas del inicio, elegir carta, revelarla, tocar el oráculo,
  abrir una carta y cuando empieza tu turno.
- Al elegir una opción del inicio, el saludo se borra y el oráculo pasa grande al centro (capa `c1`); la bienvenida ya no se
  escribe (si no saludó antes, solo se dice).
- Al elegir una o dos cartas, van boca abajo a su lugar en la mesa mientras la IA trabaja; cuando termina, la carta que eligió la
  mesa toma ese lugar (comparten dorso) y se da vuelta (`placeTable`).
- Debajo de «Elegí una carta», tu frase lleva un lápiz (`.said-ed`, `immSaidEdit`): se corrige ahí mismo (Enter guarda, Esc
  cancela), se actualiza `RD.q` o tu última respuesta y la carta se vuelve a pensar (`rdPrefetch`).
- Modo NOA y clima: al prenderlo se pide `api/clima` (temperatura actual por la ubicación aproximada que da Vercel en
  `x-vercel-ip-latitude/longitude`, vía Open-Meteo, sin clave ni registro). Con más de 30 °C se suman a las frases de espera las de
  `NOA_CALOR`; con menos de 15 °C, las de `NOA_FRIO` (solo las de espera de tu respuesta, no las de pensar). Las referencias al norte (Catamarca, a veces Tucumán, La Rioja, Santiago del Estero, Salta o
  Jujuy) van solo en las frases fijas del oráculo (saludos, espera, pensando), no en lo que escribe la IA.
- Mientras piensa, el globo rota frases cada ~8 s (`OR_THINK`; en NOA, `OR_THINK_NOA`). Desde v2026.12.08·13 (pedido del usuario) las de NOA
  son informativas como las comunes («Pensando», «Leyendo lo que me dijiste», «Analizando», «Conectando lo que contaste»…), sin chistes ni
  referencias regionales ni del clima: lo gracioso y lo regional va solo en la voz del oráculo. Mientras
  espera tu respuesta, el globo cambia de frase cada tanto (`OR_INSISTE` por tipo de espera: seguir,
  resumen, prácticas, respuesta, pregunta, nombre).
- Menú ☰: bordes difuminados (máscara radial, sin línea); las acciones de admin van aparte, bajo «Admin».
- El marco del dorso sigue el radio de la esquina del modelo 3D (`CORNER*w`). Los frentes tienen menos emisión y la luz de la
  tirada es más baja, para que no se vean quemados. La versión y los fps quedan siempre por encima de los desenfoques.
- Mesa libre: en celular la cámara está más cerca; un toque en una carta de la mesa la acerca y abre su detalle (doble toque la
  devuelve a la mano).
- La estrella de cristal debajo del oráculo (`.or4-star`) se puede tocar: vibra y brilla un momento (`OR4.starHit` en `or4Tick`) y
  suena como una campana (`Sfx.bell`, parciales inarmónicos); no dispara el toque del oráculo.
- Modo NOA (easter egg): una llamita (`#llama`, `ui/llama.png` 128 × 128, original en `assets/llama-original/`) se asoma abajo a la
  izquierda (la imagen va reflejada para que asome la cabeza) y aparece al pasar el mouse. Tocarla alterna `body.janet` (`janetSet`, `mesa-janet`): la voz pasa a Janet Tucumana de
  ElevenLabs (`VOZ_JANET`, `el:r3lotmx3BZETVvcKm6R6`, para todos), la IA escribe como la vecina chusma de tu mamá: cortísimo
  (la mitad o menos de lo pedido), directo, sin poesía, gracioso y canchero para convencer, para divertirse más que para entender; en lo que
  escribe la IA (lecturas, preguntas) nunca nombra el norte, provincias ni de dónde es, y no usa muletillas de chusma («entre nos», «no te vas a
  morir»…; como mucho una vez por tirada y nunca repetida) (v·22, pedido del usuario; el norte queda solo en las frases fijas del oráculo) (`NOA_STYLE`, `noa()` antepuesto en `rdAsk` y en los pedidos
  directos a Haiku; lo delicado se toma en serio), las frases fijas del globo también cambian (`OR_INSISTE_NOA`, `OR_CLICK_NOA`; sus apelativos `{ape}` salen del género que
  sugiere el nombre: `nomGenero`, `noaApe` — mamita/changa, papito/mijito/chango, o neutros si no está claro; la IA hace lo mismo;
  al activarlo dice que le cambió la tonada, sin nombrar a Janet), el cielo cósmico y
  la bruma pasan a naranja y marrón, y el oráculo se viste de NOA con las piezas de Figma («Psicotarot», nodo 180:10355): chuyo,
  dos tiras con pompón y poncho (`ui/noa/`, originales en `assets/noa-originales/`; `.or4-noa` dentro de `.or4-body`, posiciones
  en % del cuerpo). Sin corona, órbita ni estrella: en su lugar, un mate (`.or4-mate`, `ui/noa/mate.png`) que flota y echa
  humito (volutas CSS `.humo i`, animación `humo`). Cada ~14–27 s el oráculo toma un sorbo (`sorbo`: el mate sube y se inclina,
  `.sorbo`/`mateSorbo`, ojo contento y `ui/noa/sorbo.mp3`, respeta «Efectos»); si está hablando, escuchando, pensando o con una
  carta abierta, espera unos segundos. Cada tira se balancea con su propio resorte (`or4Noa`) y todos los movimientos del
  oráculo son más exagerados (`X` en `or4Tick`).
  Cada personalidad habla con su voz: las frases de `JANET_CHAU` las dice el oráculo de siempre (sin chistes del norte) y, al
  cambiar de modo, `janetSet` vuelve a pensar la carta precalculada (`rdPrefetch`) para que no quede escrita con la otra.
  Música propia: al prenderlo elige al azar una de `NOA_MUS.L` (`ui/noa/musica.m4a` y `musica2.m4a`; originales en
  `assets/music/noa-music*.mp3`), en loop y baja (`noaMus`, `NOA_MUS.V` .035 (la mitad desde v·21), con
  fundido). Pasa por Web Audio porque el iPhone no deja cambiar el volumen de un `<audio>`. Mientras dura el modo reemplaza a la música
  generativa (`Music.start`/`stop` la derivan) y respeta el botón de música.
  Fondo propio, «Ocaso norteño» (`OCASO.draw`, portado de `ocaso-norteno-v5.html`): con el modo activo `COS.draw` dibuja eso en su
  canvas (cielo que va del atardecer a la noche en 3 min, luna en su fase real, cerros, cardones, sauces `ui/noa/sauce.svg` y fenómenos).
  Ya no se usa el filtro CSS sepia + hue-rotate, que en el iPhone dejaba el fondo casi blanco.
  Al prenderlo o apagarlo, el oráculo saluda con la voz nueva y la frase (al azar de `JANET_HOLA`/`JANET_CHAU`) reemplaza un
  rato el texto blanco de abajo (`janetHola`). Al prenderlo suena un acorde de charango (`ui/noa/charango.mp3`, `janetCharango`,
  respeta «Efectos») y la voz entra 1,5 s después. La llama tiene un área fija chica (30 × 42 px; 52 px de ancho con el modo activo) y solo se mueve la imagen de adentro;
  escondida se ve más chica, al pasar el mouse se asoma hasta la mitad y con el modo activo se ve entera.
  El modo NO persiste (pedido del usuario): dura lo que dura la página y al recargar vuelve el modo normal; al cargar se
  borran `mesa-janet` y su cookie de versiones anteriores. Con el modo activo, `bgMode` fuerza
  y el cielo cósmico, también para el admin. Analíticas: eventos `noa_on`
  y `noa_off`, y `tirada`/`nueva_tirada` con `{noa:1}` suman `pt:tot.tirada_noa`; el panel muestra cuántas personas lo activaron,
  el % de tiradas en NOA y una columna NOA en la tabla de personas.
  Excepción a la regla de no guardar nombres (pedido del usuario, 01/12/2026): `noa_on`/`noa_off` mandan el nombre escrito
  (`d.nombre`); `api/evento` lo guarda en `pt:v:<id>.nombre` y en `pt:noa` (últimos 1000; desde v2026.12.03·2, también sin nombre), y el panel lo muestra en «Modo NOA»
  y junto al id en la tabla de personas.
- La voz guardada por el admin vale desde el arranque: antes de confirmarse la clave, `rdVoiceKey`/`rdVoicePick` ya leen
  `mesa-rd-voice` si hay clave guardada, e `immReady` espera a `ADMIN.checked` antes de saludar.
- La pupila del oráculo ilustrado sigue más al cursor (más recorrido y llega antes al borde).
- Celular, al elegir carta (v2026.12.02·16, pedido del usuario): las cartas no cambian de tamaño, solo se deslizan. La cámara de la
  mesa encuadra la carta en ~22 % del alto (`frac` .215 en `immCam`), el mismo tamaño que en el abanico, que ya no las achica
  (`S` 1). La elegida va a su lugar en 620 ms con arco bajo (en compu, 950) y las otras caen fuera de cuadro (`immFanDrop`).
  `immGrow` queda pero no actúa (todo está a escala 1) y `immCamSoft` no hace nada. En la mesa casi no se pisan (`tirStep` .92 CW).
  Las filas del final (`immFrontRow`) toman su tamaño del ancho visible (1 carta ≈ 40 %, la fila hasta 93 %), no de la distancia
  de la cámara. «Tocá una carta para ver más» nunca pisa las opciones de abajo: si no hay lugar, no se muestra.
  Sin «Ampliar». La lectura muestra 4 líneas y baja sola siguiendo la última palabra (`immLeadScroll`, sin barra; si la tocás,
  espera 4 s). «Hablá para responder o tocá acá para seguir» (en compu, «clickeá») va más chico y con aire a los costados.
  La onda y «Te escucho» entran desde abajo cuando el oráculo termina de hablar (`.mute`, `body.rd-mute`). El fondo de las
  opciones de abajo es un `::before` desenfocado con máscara radial: sin borde. El título de prácticas/tirada se ubica en el
  hueco entre el oráculo y las cartas (`immPrUpdate`).
- Celular: las cartas del inicio toman su ancho del alto que queda debajo del saludo (`--hcw` en `immEye`), así se ven
  enteras; el saludo es más chico. Las opciones de abajo van en una caja oscura y desenfocada, con la onda arriba
  (`.seg-wave` con `order:-1`). Al volver a la lectura final con prácticas, las cartas salen de cuadro (`immFrontOut`) y la
  lectura queda sola, como la primera vez: lectura, cartas y prácticas se alternan, nunca juntas.
- Al elegir carta, tu última frase (la pregunta o la respuesta) se ve mediana debajo de «Elegí una carta» (`.said` en
  `#immSub`; la de abajo queda oculta con `.held`); al elegir, `immSaidDown` la baja al pie como siempre.
- Los menús desplegables (`.imm-menu`) llevan un fondo oscuro desenfocado.
- La oferta de prácticas varía (`IMM_PR_QS`, `immPrQ`, una por tirada) y las prácticas llevan «Tocá una carta para ver
  más» debajo de las cartas, con aire y en Inter (`.prh`, lo ubica `immPrUpdate`). Volver a la lectura final con prácticas en la mesa las baja y achica (`immFrontTo(.76, .62)`, clase `prl`, la
  lectura queda entre el oráculo y las cartas); al volver a las cartas suben (`immFrontTo(.47)`).
- En la capa `a`, la escucha (onda y «Te escucho») va abajo, dentro de la bruma, en el mismo lugar que en los demás pasos (en
  compu, si la pregunta es muy larga, debajo de ella: `--hb`, `immHB`). Con la escena desenfocada (`body.imm-q`: capas q, a, f) las
  cartas no se señalan ni se abren (`immCardShown`).
  Títulos, preguntas y lecturas usan `text-wrap: balance/pretty` para no dejar palabras huérfanas.
- Tirada estándar (pedido del usuario, 02/12/2026, v·13): de 3 a 5 cartas y decide la mesa. Desde la tercera, `rdPrompt` pide
  `suficiente` (`RD_DECIDE`); si es false y hay pregunta, `rdMoreNeeded` → `rdExtendOne` suma un lugar (`RD.roles`; usar `rdRoles()`, no
  `RD_ROLES[RD.n]`; evento `sumar_carta {auto:1}`). Ya no se pregunta «¿Sumar una carta?». La primera carta nunca es de Prácticas
  (`rdDeckCands`), y el tono es más incisivo. Entre carta y carta (`end:'pe'`, `.pe-ops`): solo «Seguir»
  (v·29, pedido del usuario: «Profundizar» y «Expandir» ya no son opciones), que siempre lleva a la repregunta de la mesa (`immAskNext`,
  `RD_PREG_PROF`: chequea si resonó y abre una punta; ver «Puntas»). También vale decirlo en voz alta («seguí», «dale», «otra carta»).
  `immExpand` y `{exp:true}` quedan en el código sin uso; los eventos `profundizar` y `expandir` ya no se mandan. La especial sigue con «Seguir».
- Abrir una carta desenfoca las demás (`IMM.focus` en `renderScene`). Los subtítulos del detalle llevan íconos (`SEC_ICO`).
- En el final, «Ver las cartas de la tirada» intercambia frente y fondo: las de adelante salen por un costado y las
  de atrás por el otro, y entran cruzadas (`immRotate`, `immFront`, `immFrontRow`).
- Exploración: tocar el panel o el nombre de un grupo abre su descripción y cómo se conecta (`expGroupOpen`,
  `EXP_LINKS`, `EXP_ZONES`).
- El oráculo se traslada y cambia de escala de a poco: `immEye` fija el destino (`OR.tx/ty/ts`) y `oracleTick` lo
  acerca cuadro a cuadro (`--ox/--oy/--os`); sin transiciones CSS de posición. Al pensar cierra el ojo.
- En la primera pregunta los ejemplos van cambiando cada ~3,4 s (`IMM_Q_EX`, `immQuestionEx`) hasta que preguntás.
- Pasos: `immWelcome` (única bienvenida) → `immAskName` → `immGreet(nombre)` = `immQuestion(nombre)` («Preguntale
  a las cartas algo sobre vos», sin el nombre; `immRowIntro`: fila de lado a lado, boca arriba, ±2° y alturas desparejas, que se da vuelta
  como dominó) → `rdStart` (capa `q`: la pregunta sola al centro, escena desenfocada con `body.imm-q`, espera
  la voz y ~4 s) → `immFan` (la fila se junta y se abre en abanico; sus cartas son **simbólicas**, al azar) → tocás una (`immPick`) →
  `rdNext(null, tocada)`: la carta ya viene precalculada (`rdPrefetch` se lanza al enviar la pregunta o la
  respuesta, y `rdNext` usa `RD.pre` si coincide); la IA elige la carta entre **todo el mazo que queda** (`rdDeckCands` + `rdDeckLine`, una línea
  por carta) y esa carta toma el lugar de la tocada (boca abajo comparten dorso); sin IA, `rdCandidates` por palabras →
  `immCard` (solo la lectura, con voz) → «Seguir» (tocándolo o diciéndolo; `IMM.yn = 'seguir'`, `immContinue`) →
  `immAskNext` (capa `a`: la pregunta de la mesa sola, grande y centrada, escena desenfocada) → respuesta → abanico…
  En los pasos con opciones (Seguir, sí/no) la mesa escucha pero no muestra la onda ni «Te escucho» (`.imm.seg`);
  ahí «ok», «dale», «sí», «listo», «seguí» valen (`IMM_GO` en `sttJunk`) y `cloudListen` acepta palabras cortas (`conf`).
  La pregunta de la mesa trae 2 o 3 ejemplos (`ejemplos` → `RD.pendingEx`), chiquitos y tenues, sin voz.
  Después de la primera pregunta el oráculo hace un comentario corto (`rdQuip`); la invitación a la lectura final
  rota entre varias frases (`rdFinalQ`).
  Si respondés con una pregunta (`rdIsQuestion`), cuenta como tu respuesta (`preg` en `RD.answers`): el prompt le pide a la IA que
  la tome como lo que te preocupa, elija una carta acorde y la recoja con calidez. En «Seguir», una pregunta va directo a elegir carta.
  `IMM.mode`: boot / ask / pick / read. `IMM.fanTok` cancela mezclas viejas.
- Abanico (`immFanSpots`): flota a `IMM_FAN_Y` sobre la mesa, centrado en pantalla, calculado desde la
  cámara destino; en celular, del mismo tamaño que en la mesa (ver arriba). `immFanSwap` cambia cartas boca abajo
  sin que se note (comparten dorso). Hover levanta la carta (`immFanHover`); sin carteles de mazo.
  Con cartas en la mesa, la fila sube y todo lo de atrás (cartas, lugares, cielo) se desenfoca como una lente:
  `renderScene` dibuja la escena sin el abanico a ¼ de resolución, la desenfoca (`dofPass`, gaussiano separable) y pone
  el abanico nítido encima (capa 1). `immBlur(on)` solo prende `IMM.veil`; el contenido de las cartas no se toca.
  Al elegir, las que no elegiste caen hacia abajo fuera de la pantalla y vuelven sin verse a su mazo (`immFanDrop`).
  Cada carta del abanico sombrea a la de abajo (`IMM.fanSet` en el bucle de sombras) para que no se fundan los bordes. Los lugares punteados (`immSlots`) quedan apagados. Pasar por el abanico suena (`Sfx.fanHover`).
- Grupo de cartas siempre centrado: `tirXs()` da las posiciones para `IMM.cnt` lugares (las apoyadas, más la
  próxima mientras elegís) y `immRelayout` corre las apoyadas y sus ampliaciones. Usar `tirXs()`, no `TIR_X(RD.n)`.
- Oráculo (`#oracle`): solo el ilustrado (`.or4`; desde v2026.12.02·28 se sacaron el 2D SVG y el 3D, pedido del usuario; el modelo
  quedó archivado en `assets/archivo-2026-12-02/oraculo.glb`, fuera de git). `.rd-badge` sigue como caja vacía (clases `closed`/`jelly`).
  Gesto por `data-mood` (`oracleTick`): idle, speak, listen (globito con oreja), think (mientras la IA trabaja `OR.work`, se
  transcribe `OR.stt` o hay un aviso de espera), surprise (al tocarlo o elegir carta); `.glad` con `oracleMood`.
  Los avisos de espera hablan en primera persona («Estoy leyendo tu carta») y van debajo del oráculo.
- Oráculo ilustrado: las partes de Figma en `.or4`
  (posiciones en % de la caja del dibujo, 1194 × 1367). `or4Tick` anima: mirada (traslada `.or4-iris`, recortado por
  la forma del ojo `#or4Eye`), parpadeo y cierre al pensar con dos párpados propios (`.or4-lu` con pestañas oscuras,
  `.or4-ll` con línea sutil) que se encuentran sin estirar el iris; resorte elástico al tocarlo (`OR4.sp`); al hablar el
  cuerpo se estira en varios ejes; corona con su
  propio vaivén y brillo, cuerpo que flota, estrella y una órbita horizontal (delante/detrás, ondula al pensar).
- Oráculo: se mueve con el volumen de su voz (`voxOut` mide la voz de OpenAI/Piper; con la del navegador se imita;
  `immVoxLoop` → `--vx`). Mientras te escucha (`body.rd-listening`) aparece un globito con una oreja (`.oracle-bubble`);
  el ojo no cambia. Con el cursor encima se cierra; al tocarlo rebota como goma (`.jelly` + `Sfx.boing`).
- Parallax: en la tirada la cámara se traslada apenas según el cursor (`PAR`; se corren juntas la posición y el
  punto de mira, no gira) y las estrellas se desplazan en capas (`PAR_U` en el shader de `ambMat`).
  En celular/tablet (v2026.12.05·15, pedido del usuario) lo maneja el acelerómetro (`INCL`, `deviceorientation`): inclinar el aparato
  mueve `PAR.tx/ty` (fondo y cartas) e `IMM.px/py` (la carta abierta), respecto de una postura de reposo que se acomoda sola en ~4 s
  (±18° = todo el recorrido). Donde existe `DeviceOrientationEvent.requestPermission` (iPhone, Chrome nuevo) se pide con el primer
  toque; si no lo dan, queda sin parallax. No probado en un teléfono real. Hover del abanico: la carta se desliza hacia afuera, a la misma altura (no pasa sobre la vecina).
- La lectura (capa `s`, escritorio) queda centrada en altura con el ojo (`translate:0 -50%`) y crece para los dos lados.
- Preguntas de la mesa: el prompt pide variar el ángulo entre los conceptos del mazo y preguntar por el cuerpo
  solo si la carta o la persona lo traen, y elegir cartas proporcionadas (sin subir la intensidad).
  Al ampliar, la IA también reescribe la lectura de esa etapa integrando la ampliación (`lectura_etapa` → `RD.reads[i].lectura`,
  se muestra y se dice esa) y, si la tirada ya tenía cierre, el cierre (`cierre` → `RD.final.cierre`); `rdExtLine()` suma las
  ampliaciones al prompt de las cartas siguientes y del cierre.
  «Ampliar» (ícono de ojo, pegado a la carta) aparece recién cuando el oráculo deja de hablar; elige entre todo el
  mazo priorizando conceptos (las prácticas quedan para el final) y renueva la pregunta de la mesa (`pregunta`).
- Tono de las tiradas beta (`RD_FILO`, en `BETA_ESTILO`; pedido del usuario, 02/12/2026): nada complaciente, señala contradicciones y lo
  que se evita, preguntas que hagan pensar, lecturas de hasta 35 palabras. La tirada normal volvió a su tono y largo de antes (·6: «estaba
  bien así»): lectura 45 palabras, dos cartas 70, cierre 70 (95 si se sumaron cartas).
- «Ampliar» está apagado en todos los modos (`rdExpandUI` sale enseguida; el código de `rdExpand` queda por si vuelve).
- Devolución: al final de toda tirada, «¿Cómo te resultó esta lectura?» con cuatro opciones en columna (`BETA_FB`: descubri, parcial, sabia, no; `finSatHTML`
  en `immFinEnd`, una vez por tirada, `RD.sat`; sin estrellas desde ·11). Evento `satisfaccion` `{fb, modo: normal|especial|profunda,
  cartas, noa}`; `api/evento` suma en `pt:tot` `sat_fb_<fb>` y `sat_<modo>_fb_<fb>` (y «Soy yo» los descuenta); el panel muestra el %
  que descubrió algo, la distribución y por modo (las estrellas viejas, `sat_sum`/`sat_<nota>`, quedan como «antes, con estrellas»).
  En celular solo se ve el título; tocándolo se abre una hoja con las opciones (`fbSheet`). Cada devolución también va a `pt:reviews`
  (últimas 2000: modo, respuesta, cartas de la tirada en `lista`, país, dispositivo) y, si después escribís qué no encajó, un evento
  `revision` con ese texto (limpio de mails y teléfonos); el panel las muestra en «Devoluciones del final».
  En las especiales, «parcial» o «no me representa» además revisan la lectura (ver abajo).
- «No soy X» está en el menú ☰ (`#immNotMeMenu`, solo con nombre guardado; `immNotMe`): en el inicio cambia el saludo, en la primera
  pregunta vuelve a pedir el nombre. El saludo inicial lleva el nombre si se conoce (`immHello()`/`immHelloHtml()`); la primera pregunta ya no.
- Globos: pensando o procesando (frases de `OR_THINK` y avisos de espera) usan el globo de pensamiento (`k-think`: nube oscura, letra
  itálica clara, cola de burbujitas). Rotan cada ~8 s; las de espera empiezan a los 7 s y cambian cada 9 s. «¿Seguimos?» no va en el globo:
  aparece debajo de la lectura (`.seg-q` en `#immLead`, desde `immContinue`).
- Globos con aire (v2026.12.05·2, pedido del usuario): mientras el oráculo habla (`RD.speaking`/`RD.speakPending`) no hay globo. Las
  frases rotativas (pensando y espera) se ven 5 s (`OR_BUB_ON`) y después queda un hueco sin globo hasta completar 14 s (`OR_BUB_P`); las
  de espera empiezan a los 12 s. Entre dos globos distintos siempre pasan al menos 1,5 s sin globo (`OR_BUB_GAP`).
- Lectura final al volver en el carrusel (v2026.12.05·6, pedido del usuario): se escribe rápido (`.fast`, `immSet({fast:true})`) y queda
  quieta: `--flc`/`--flh` se calculan con el destino del oráculo (`OR.ty`, `orExt`) y solo cambian si se corren más de 4 px; en `fin2`
  la lectura no desliza `top`. `immEndSet` anota `dataset.v` aunque no redibuje y `rdNewTirada` sube `IMM.seq` y cierra `#fbSheet`:
  así «Nueva tirada» siempre borra «¿Cómo te resultó esta lectura?».
- Sonidos de cartas grabados (v2026.12.05·7, pedido del usuario; originales en `assets/sound/`, en web `ui/sfx/`): `Sfx.load` los
  decodifica al crear el contexto. Una sola carta que se levanta o desliza: `Sfx.slide` = «tomar» al azar (`tomar1-3`, `Sfx.take`); al
  apoyarla, `Sfx.place` = `poner`; dar vuelta (`Sfx.flip`), un «tomar» más bajo. Varias cartas rápido a la vez (barajar, recoger,
  repartir, abanico, mazo, fila de la intro, cartas que caen o cambian en el final): `Sfx.shuffle(delay, max)`, un tramo al azar de
  `mezclar.mp3` (14 tramos de «flipping-various», `SFX_MEZ`; no repite el anterior ni se pisa con otro). Los roces de cámara/paneles de
  exploración siguen sintéticos (`Sfx.whoosh`). Sin archivos (p. ej. dentro de Claude) vuelven los sintéticos.
  Sincronizados con la animación (v2026.12.05·8, pedido del usuario): `SFX_HIT` corre cada archivo para que su golpe caiga en el
  momento justo; `Sfx.mv(delay, dur, land)` recibe los mismos ms que el `moveTo` (tomar a ~30 % del recorrido, poner cuando apoya) y
  `Sfx.group(n, step, dur, start)` los del movimiento escalonado: `Sfx.shuffle(delay, span)` elige un tramo de largo parecido y lo corta
  al terminar. Al tocar o sumar un movimiento de cartas, pasarle sus números a `Sfx.mv`/`Sfx.group`.
  Con menos de 8 cartas (`SFX_POCAS`, v2026.12.05·11, pedido del usuario) no suena «mezclar»: `Sfx.group` (y `immFanDrop`) le dan a
  cada carta un sonido individual al azar (`Sfx.card`: tomar1-3 o poner, sin repetir el anterior) en su propio momento.
  v2026.12.05·14 (pedidos del usuario): todos los sonidos de cartas más bajos (tomar .3, poner .33, mezclar .3, por carta .26). Al elegir
  carta solo suena el «tomar» de la elegida (`immFanDrop(keep, true)` no suena y `Sfx.mv(..., false)` no apoya). Cada vez que el oráculo
  queda esperando algo de vos (campo, sí/no, botones de abajo o elegir carta; 350 ms estable, no antes de 3 s del anterior, en
  `immWaveLoop`) suena `Sfx.espera`: dos notas suaves de cristal. La música de inicio suena más fuerte (`vol` .17) hasta que el oráculo
  habla por primera vez (`Music.spoke` en `rdDuck`) y ahí baja a `talk` (.085). La música de la tirada vuelve a ser generativa al azar:
  «Pale Observer» ya no es `dflt` y `musNext` no elige pistas con archivo.
- v2026.12.05·12 (pedido del usuario): «Tocá una carta para ver más» (`.prh`) más chico y con interletrado más ajustado; en compu,
  durante la lectura (capa `s` con texto) el oráculo va un poco más abajo, más cerca del texto y más grande (`[.31, .235, .136]`); el
  título de cada vista del carrusel final (`.imm-fint`) es más grande y va pegado al oráculo (`immFinTitle`: `ob + 10`).
- Cartas que más salieron (v2026.12.05·22, pedido del usuario): en el inicio, debajo de las cartas del menú, «Las cartas que más salieron»
  con las 3 más salidas en todas las tiradas (miniatura + nombre; `homeTopHTML`, `homeTopLoad`, `HOME_TOP`). Salen de `pt:cartas` (el
  evento `carta`, todas las personas salvo admin y «Soy yo») vía GET `api/evento?top=1` (caché 10 min). Solo exportada; sin datos o sin
  api/ no se muestra. En compu `immEye` achica las cartas del menú (`--hcd`, mínimo 190 px) para que entre la fila.
  Una sola línea, sin saltos (v2026.12.05·23, pedido del usuario): en celular es finita (miniaturas de 16 px, «Las que más salieron:» al
  principio) y, si no entra con aire, `homeTopFit` (desde `immEye`) duplica el contenido y corre como marquesina continua (`.ht-row.mq`,
  `htMq`, ~22 px/s) con los bordes desvanecidos; con `prefers-reduced-motion`, quieta y con scroll.
  Desde v2026.12.08·1 (pedido del usuario) la fila no va en celular (`homeTopHTML` devuelve vacío con menos de 760 px). «No soy X»
  (`.home-notme`) se ve más (opacidad .82, subrayado tenue).
- Cartas del final (v2026.12.05·16): la sombra marcada de `immFront` queda a la altura de base (resta `c.zf.ap.y`); si sigue a la carta levantada por el hover, la mitad inclinada queda debajo de la sombra y se ve oscura.
- Respuestas confusas (v2026.12.05·19, pedido del usuario): mientras tu respuesta se ve grande (`immShowAnswer`, tirada normal y su
  repregunta inicial), Haiku revisa si se entiende (`rdClarify`, 4,5 s máx., en paralelo con la carta precalculada). Si es ambigua de
  verdad, contradice algo anterior o tiene una palabra que no encaja (error probable del dictado), el oráculo pregunta para aclararla
  (`RD.pendingFn` «aclarar una respuesta confusa», `immAskNext`), descarta `RD.pre` y marca la respuesta `conf` (el prompt de la carta lo
  sabe). La aclaración no se vuelve a revisar; «sí», «no sé» y parecidas (`RD_CLARO`) no se revisan; la beta no. En NOA lo hace la
  repregunta de `noaPreQ`, y en la primera pregunta, `rdQuipFor` (`incompleta`). Evento `aclarar`.
- Prácticas que asoman (v2026.12.05·21, pedido del usuario): mientras el oráculo dice la lectura final se cargan sus frentes y su voz
  (`immSummary`); cuando termina y pregunta por las prácticas (`immAskPractices`), `immPracPeek` las hace subir desde abajo hasta asomar
  detrás de las opciones: la franja de las opciones (`#imm.peek`, su `::before` con `--pt/--pl/--pr/--pb`) va de lado a lado hasta abajo,
  más oscura y desenfocada, y las tapa en parte; `body.peek-on` saca el desenfoque CSS del 3D (las prácticas quedan nítidas, el resto
  sigue con el suyo). «Ver las prácticas» → `immShowPractices`: si asomaban, suben todas juntas a su lugar (`immPlacePractices(..., soft)`)
  y el oráculo las dice de a una: desde v2026.12.08·14 (pedido del usuario) el texto de cada una (`.prc.p.wait`) aparece cuando la voz
  llega a ella, como en v·34. «Volver a mis cartas» o «no» las bajan (`immPeekAway`).
  Desde v2026.12.09·5 (pedido del usuario, Figma «Psicotarot» nodo 266:12908) asoman juntas, pisándose y en abanico apenas abierto
  (la de la derecha encima; paso .7 del ancho en compu y .56 en celular, giro ±.06/±.075 por lugar) y se ven hasta ~130 px por encima de la franja.
- Dormido, el oráculo apaga corona, órbita y estrella de cristal (opacidad 0 con `data-mood="sleep"`, v2026.12.05·2, pedido del usuario).
- Modo NOA: mientras piensa, el oráculo deja el mate (se desvanece).
- Modo NOA con memoria, más apelativos y anécdotas (v2026.12.08·4, pedido del usuario): la repregunta entre cartas (`noaPreQ` con carta)
  ve también todo lo preguntado antes en la tirada (`prevAll`: antes de la primera carta y con otras cartas) y tiene prohibido repetir
  una pregunta o pedir algo ya contado; el respaldo `noaInsiste()` saltea las de `NOA_INSISTE` ya hechas. `NOA_STYLE` pide preguntas con
  memoria (retomar algo que dijo antes), sin preguntas de calendario («¿desde cuándo?») y, cada tres o cuatro textos, una anécdota breve
  de la vida del oráculo («Ay, me hace acordar a cuando yo…»; nunca en temas delicados ni nombrando lugares). `noa()` le suma
  `noaAnecLine()`: el género y los apelativos (`NOA_APE_TXT`) y las anécdotas ya contadas en la tirada (`NOA_ANEC_RE` sobre preguntas y
  lecturas), para no repetirlas ni contar dos seguidas. `APE` tiene más apelativos (m'hijita, changuita, amiga, loquita, reina…; m'hijito,
  changuito, amigo, loquito, genio…) y `noaApe` no repite el último.
  v2026.12.08·5 (tras probar con la IA real): `noaAnecLine` decide cuándo toca una anécdota (3 textos del oráculo sin ninguna, sin
  cansancio ni tema grave) y lo pide explícito; si la última respuesta es corta o dice «no sé»/«ya te dije», pide texto sobrio sin chistes,
  apelativos ni anécdotas; como mucho un apelativo por texto. La repregunta NOA entre cartas ahora pide el formato JSON (antes llegaba sin
  ejemplos). `rdPuntaTipo` reconoce el tipo de punta aunque la IA escriba «una persona o vínculo» o «sensación en el cuerpo» (antes todo
  quedaba como «situación»). Informe de las tiradas: doc «Auditoría de las preguntas del oráculo».
  v2026.12.08·6: la «reaccion» de `noaPreQ` se corta a 220 caracteres (a 90 cortaba las anécdotas a la mitad).
  v2026.12.08·9 (pedido del usuario): una pregunta por carta (`NOA_PRE_MAX` 2, antes 3, y ya no se fuerza una segunda entre cartas).
  La segunda va solo si la respuesta no dio datos para elegir carta o si la carta obvia sería una de las gastadas (`RD_GASTADAS`, que
  `noaPreQ` le pasa al prompt); con «no sé» o cansancio no insiste. Si la IA no responde, sale la carta (salvo antes de la primera
  pregunta, que usa `noaInsiste()`).
- Cambio entre modo común y NOA (`janetMorph`, desde el clic en la llama): el oráculo se estira, gira encogiéndose hasta un destello con
  chispas (`.or4.morph`, `.or-burst`, `Sfx.magic`) y vuelve con rebote; en el destello (620 ms) corre `janetSet`, y una foto del cielo
  anterior (`canvas.cos-fade`) se desvanece en 1,8 s sobre el nuevo. El saludo y la voz nuevos (`janetHola`) van al final; el charango, al tocar.
- La IA tiene prohibido ubicar cartas («debajo», «arriba»: van una al lado de la otra) e inventar personas que
  la persona no nombró.
- Durante la tirada no hay efectos por categoría (`fxUpdate`) ni hilos entre cartas (`linkUpdate`, `hlUpdate`).
- El oráculo nombra la carta con frases que varían (`rdIntro`), salvo que la lectura ya la nombre.
  `immText` cambia cada texto con desvanecido + desenfoque; la lectura aparece letra por letra (`twAll`).
- Los campos `#rdName`, `#rdQ`, `#rdA` se mueven a `#immIn` y conservan dictado y Enter.
  La onda aparece solo cuando la mesa espera tu respuesta (`immInput(id)`).
- 3D: se esconden felt/slab/borde/brillo; el mazo queda fuera de cuadro (las cartas llegan
  volando); `immSlots` son los lugares punteados; `immCam` es una cámara casi cenital; el cielo
  (`env.sky`) gira 90° para no mostrar el polo de la esfera.
- Con micrófono se ve solo la onda (el campo recibe el dictado pero no se muestra); sin micrófono,
  o si tocás una tecla, la onda se reemplaza por el campo de texto (`.nomic` / `.typing`).
  El micrófono es siempre lo primero (v2026.12.08·10, pedido del usuario): escribir vale solo para esa respuesta; `immInput` saca
  `.typing`, borra `dataset.typed` y desenfoca el campo anterior, así la próxima vuelve a escuchar. Escribiendo aparece «Volver a
  hablar» (`#immMicBack`, `immMicBack`): saca `.typing` y vuelve a escuchar ese mismo campo.
- Textos de preguntas y lecturas: aparecen palabra por palabra desde un desenfoque (`immWords`). Lo que
  dice la voz espera (`.hold`) a que empiece a sonar (`immRelease` en `rdDuck(true)`) y va a ~3 palabras/s.
- Mientras el oráculo habla o está por hablar (`RD.speakPending`) no se escucha y la onda se oculta.
- Cierre: tras la última carta, solo su lectura y «¿Querés que te dé la lectura final?»; cuando el oráculo
  termina de preguntar aparecen «Dame mi lectura final» y «Comenzar de nuevo». La lectura final va en dos
  momentos: `immSummary` (la lectura de las cartas) y, si hay prácticas, `immAskPractices` («¿Querés que te
  recomiende algunas prácticas?», capa `a`, `IMM.yn = 'practicas'`) → `immShowPractices`: de 1 a 3 cartas (campo
  `practicas` de la IA con la última carta; 3 solo si todas suman; sin IA, `immPracticeList` por palabras) que
  flotan aparte, centradas y más separadas que las de la tirada (`immFrontRow(n, y, true)`; `immPlacePractices`, `IMM.prac`), delante de la tirada desenfocada, sin alinearse con
  ninguna carta; capa `p`: el oráculo arriba sin texto, «Para llevar a la práctica» sobre las cartas y debajo de cada
  una solo qué hacer (`#immPr`). «Ver las cartas de la tirada» / «Ver las prácticas» alterna (`immRotate`,
  `IMM.pracView`). En el sí/no de la lectura final, cualquier respuesta que no sea «no» sigue. Un «no» dicho en voz alta (en «Seguir» o en la
  lectura final) se responde en voz alta (`immNoThen`, `IMM_NO_SEGUIR`, `IMM_NO_RESUMEN`) y la mesa sigue escuchando sin avanzar;
  nunca empieza otra tirada (eso queda en la barra).
  `IMM.yn` marca qué respuesta se espera (resumen / practicas / seguir); `immYN` interpreta sí o no.
- Exploración: el mapa sigue el esquema del mazo (`EXP_GRID`: cada categoría es un bloque en grilla, en filas y
  columnas; Realidad y Conciencia van solas). `expGridLabels` dibuja nombres sutiles, paneles por bloque, nombres de
  zona (`EXP_SECTIONS`) y las flechas del esquema. Si el mazo no se parece (menos del 60 % de las cartas encaja),
  vuelve al mapa orgánico (`expSolve`, con áreas `expArea`).
- El cielo (`env.group`) sigue a la cámara: si no, con la cámara alta se recorta y aparece un disco oscuro.
- Barra superior mínima en todos los modos: marca «Psicotarot» y «Inicio» (`immHome`) vuelven a la pantalla principal.
- Barra: «Comenzar de nuevo», la nota musical (menú `#immSnd`: música y pista, voz y cuál, efectos; la pista
  y la voz se mueven desde la vista clásica y vuelven al salir) y el menú (mesa clásica, explorar).
- Luz: `immLight` (puntual, grande y suave, arriba de las cartas) solo en la tirada; baja la aspereza de los
  dorsos (`IMM_GLOSS`, vuelve sola al salir) para que se vean brillo y relieve del papel. El dorso por defecto
  (`defaultBackCanvas`) es liso, sin puntillado, con un ojito al centro.
- Cielo: estrellas con `starTex` (nítidas); `skyFx` dibuja cada tanto una constelación o una estrella fugaz.
- Fondo «Cósmico» (siempre, para todos desde v·35; `bgMode`): `COS` dibuja en un canvas 2D detrás del
  3D (`canvas.cosmos`, dentro de `#stage`) estrellas con parallax, nebulosas, constelaciones, cometas, galaxias,
  agujeros negros, planetas y ovnis (portado de `cosmic-background-v3.html`). Desde v2026.12.08·3 (pedido del usuario) los agujeros negros son
  la mitad de grandes (`.022` del lado corto) y fenómenos y cometas aparecen en la periferia: `place(r, true)` descarta lugares dentro
  de una elipse central (`COS_EDGE` .62 del semieje). Solo en la tirada y explorando; mientras
  está, `env.group` y `env.amb` se ocultan y el WebGL queda transparente. El desenfoque (`dofMat`) conserva el alfa y
  `COS.tick` desenfoca/oscurece el canvas con CSS según `DOF.k` y `body.imm-q`. Quien no es admin siempre ve el cósmico.
- La mesa nunca avanza sola: la voz de OpenAI marca «hablando» hasta el último tramo, y `sttJunk(text, campo)`
  descarta ruido, muletillas, alucinaciones típicas de la transcripción, el eco de la mesa y respuestas
  demasiado cortas (pregunta: 3 palabras o más). `cloudListen` exige ~0,5 s de voz por encima del ruido.
- Celular (< 760 px): las cartas casi no se solapan (`tirStep`), la onda y las opciones se anclan abajo en `dvh`
  (alto visible real), se ocultan los indicadores IA/Voz/fps; el campo no se enfoca solo; tocar la onda pasa a escribir.
- Durante la tirada las cartas no se arrastran ni vuelven a la mano con doble clic.
- «Comenzar de nuevo» pide confirmación en la misma barra.
- Fuera de la tirada, la mesa clásica sigue igual. El panel viejo (`#reading`, `#rdWelcome`,
  `#rdResult`) queda en el HTML pero no se muestra en este modo.

- Opciones abajo (v2026.12.02·17, pedido del usuario): `immSet` pone en `#imm` las clases `ops` (hay opciones), `pe` y `yp`. Siempre
  llevan detrás un fondo oscuro y desenfocado (`::before` de `.imm-end`, con máscara radial). Entre carta y carta: solo
  «Seguir», botón de una línea, sin onda, sin bruma y sin tu última frase (`#imm.pe .imm-heard`). En celular, con opciones abajo
  nunca se ve tu última frase.
- Modal de la carta en celular: la carta ocupa la mitad de arriba (`immCam` con `fd` a ~39 % del alto) y el panel va de la mitad hasta
  abajo, de borde a borde, sin bordes ni radio: fondo desenfocado con el borde de arriba difuminado y el texto en `.imc-in`, que se
  desvanece arriba o abajo cuando hay más para desplazar (clases `ft`/`fb`). Sin el nombre (ya está en la carta) y con menos aire.
  La etiqueta de categoría lleva el color de la carta (`cat.edge`, texto oscuro o claro según `lum`).
- Lectura final en celular: «Hay algunas prácticas…» no se muestra (solo «Ver las prácticas», con contenedor, y «Volver a mis cartas»,
  sin), «Compartir» y las opciones son más compactos. Viendo cartas o prácticas (`finNoOr`) el oráculo se oculta (`body.fin-noor`),
  las cartas suben (`finY()` .38 en celular, .47 en compu; la cámara con `top` .26) y el título va debajo de la barra (`finTopY`).
  En la lectura el oráculo vuelve.
- La llama está más abajo (16 px del borde); escondida asoma con opacidad .85, escala .8 (.6 en celular) y menos inclinada (18°), un poco más salida (v2026.12.08·12, pedido del usuario; antes .75 y .7/.5). Desde v2026.12.10·4 (pedido del usuario) se ve solo en la pantalla principal: `immLayout` pone `body.imm-home` con la capa `h` y, sin esa clase, la llama se desvanece y no se puede tocar (tirada, final, explorar).
- Compu, viendo cartas o prácticas en el final (v·18): la devolución es solo la píldora «¿Cómo te resultó esta lectura?», que abre la hoja
  de opciones (`body.fin-cards`, `fbSheet`); en la lectura final las opciones siguen a la vista. `immFrontRow` achica y centra las
  cartas en el alto libre entre el oráculo (con el título) y las opciones de abajo, así nada las tapa.

- «No sé qué preguntar» (v2026.12.10·3, pedido del usuario; Figma «Psicotarot», sección «No sé qué preguntar», nodo 271:3678, el celular
  es la referencia): sección `no sé qué preguntar` de `index.html`, estado `NSQ`. Debajo del ejemplo de la primera pregunta va el enlace
  `#nsqBtn` (sin contenedor; lo muestra `nsqSync` desde `immWaveLoop` solo mientras la mesa espera tu primera pregunta); `immBand` lo mide
  para ubicar el mazo en celular. Abre `#nsq` (velo desenfocado, sin cruz: se cierra tocando afuera, con Esc o «Mejor escribo la mía») con 5
  temas fijos (`NSQ_TEMAS`: conflicto, forma, proposito, cuerpo, cambio; ícono, guía para la IA y lista de respaldo `fb`). Al elegir uno,
  `nsqPropose`: etiqueta del tema arriba (`#nsqTag`), el oráculo piensa y propone una pregunta en primera persona (`nsqGen`: Haiku, 6 s
  máx., sin repetir las ya propuestas en la visita; sin IA, la lista del tema), la dice y quedan abajo «Preguntar esto» (`nsqUse` → la
  pone en `#rdQ` y llama a `rdStart`), «Otra pregunta» y «Más opciones» (menú con «Elegir otro tema» y «Escribir la mía», `nsqBack(true)`).
  Mientras dura no se escucha (`immInput(null)`). Analíticas: evento `sugerir` con `a` (abrir, tema, propuesta, usar, otra, otro_tema,
  escribir, cerrar), `tema`, `n` (n.º de propuesta) y `q` (la pregunta propuesta); la `pregunta` usada va con `modo:'sugerida'` y `sug`.
  `api/evento` suma `pt:tot.sug_<a>`/`sug_<a>_<tema>`, guarda cada paso en `pt:sug` (últimas 5000, sin el id, con `tid`) y marca la
  tirada (`pt:t:<tid>.sug`, `sug_ab`). Panel: pestaña «No sé qué preguntar» (`pintarSug`).
- Primera pregunta (v·21, pedido del usuario): al elegir «Tirada» el oráculo vuelve grande al centro (capa `c1`) y dice «Preguntale a las
  cartas algo sobre vos» debajo; después (`immAfterSpeech`) sube (capa `t`), aparece el mazo (`immDeckIntro`) y recién ahí escucha.
- Celular sin abanico (v·21): al elegir carta el mazo queda centrado (`IMM.deck`, mismas cartas de `IMM.fan` apiladas, con halo) y
  tocarlo saca la de arriba (`immDeckTop`; con dos cartas, la primera queda apartada y levantada). Textos «Sacá una carta» /
  «Sacá una o dos cartas» / «Podés sacar otra» (`immPickT`); en la especial, «El oráculo saca una carta» (`immAutoPick` espera la
  carta precalculada y saca la de arriba). Las cartas de la mesa son del tamaño del mazo (~30 % del alto, `frac` .3 en `immCam`) y la
  cámara sigue a la última carta: las anteriores pueden quedar a medias a la izquierda.
- Con micrófono, la onda y «Te escucho» van con la bruma (`body.tu-turno`): suben juntas desde abajo cuando es tu turno y bajan al
  terminar. En celular la onda está más abajo (2,5 dvh del borde).
- Celular (v2026.12.02·28): la versión (`.appver`) va en 7 px, a 3 px del borde derecho y 1 px del de abajo.
- Puntas (v2026.12.02·27, pedido del usuario; tirada normal): la repregunta de la mesa tras «Seguir» (`RD_PREG_PROF`) chequea si la carta
  resonó y abre una punta (desafío, sentimiento, sensación, vínculo, creencia, necesidad, recurso, situación: `RD_PUNTA_T`). Con la
  respuesta, la IA devuelve junto con la carta `resono` (si/parcial/no), `puntas` (0 a 3 nuevas, con las palabras de la persona) y `sigue`
  (la punta que toma la carta elegida). `rdPuntas(res)` (después de `rdDedupe` en `rdNext`, `rdNextTwo` y el chat) las guarda en
  `RD.puntas` (máx. 10, `s` = ya seguida) y marca `res` en la respuesta (`a.res`). `rdPuntasLine()` las suma al prompt: la próxima carta va
  a la punta más viva; con «Seguir», a una punta abierta si hay; si no resonó, otro ángulo sin comentarlo; el cierre las integra. El chat
  de prueba las muestra en «Backend». Cada tirada empieza con `RD.puntas = []`.
- Preguntas fuera de tema (v2026.12.02·26, pedido del usuario): `rdQuipFor` (Haiku, hasta 6,5 s) devuelve `{t}` (el comentario) o
  `{fuera:true, resp}` si la pregunta claramente no es sobre la persona (datos o cultura general, noticias, deportes, azar, tareas, pruebas;
  ante la duda, sirve). En la tirada normal `rdStart` espera esa respuesta antes del abanico; si es `fuera`, guarda el mazo y llama a
  `immQuestion(nombre, aviso)`: el oráculo dice el aviso (queda el tiempo de leerlo) y vuelve a pedir la pregunta. Sin IA no se filtra.
  La especial y la profunda siguen con `betaIntent`.
- Con opciones abajo (`#imm.ops`: Seguir, Profundizar/Seguir, lectura final, prácticas) nunca se ve el micrófono: ni la onda chica
  (`.seg-wave`) ni la bruma de tu turno (`tu-turno`). La mesa igual escucha el sí/no.
- Compu, final en carrusel: la lectura va centrada en el alto libre entre el oráculo (más el título) y las opciones de abajo
  (`--flc`/`--flh` en `#imm`, calculados en `immCarUpdate`).
- Barra: los cuatro íconos (inicio, comenzar de nuevo, sonido, menú) con la misma opacidad (.75; 1 al pasar el mouse).
- Modo NOA: el selector de pista del menú de sonido muestra las pistas del modo (`NOA_MUS.L`, nombres en `NOA_MUS.N`: «Norte 1» y
  «Norte 2»; `trackFill`, `noaPick`); al salir vuelven las de siempre.
- Celular según el diseño del usuario en Figma (v2026.12.02·25, «Psicotarot», Section 2, nodo 203:13383; compu no cambia):
  la carta (o el mazo) ocupa toda la franja libre entre los textos de arriba y las opciones de abajo. `immBand()` da esa franja
  (eligiendo carta: debajo del título hasta `H-166`; mazo de la primera pregunta: debajo del ejemplo hasta `H-208`; lectura: desde
  35,3 % del alto, fijo, hasta `H-106`) e `immCam` saca `frac`/`top` de ahí (`IMM.band`; el mazo flota más cerca: `IMM_DECK_K`);
  `immFanSpots` centra el mazo en la franja e `immDeckIntro` prende `IMM.stack` antes de calcularlo. El oráculo nace más grande
  (capa `c1` en el arranque) y en la lectura final va arriba (capa `f`). Eligiendo carta, tu frase va abajo con «Modificar
  pregunta/respuesta» como texto (`.said-lb`, sin lápiz). Profundizar/Seguir van más abajo. Detalle: la carta arriba (`fd` .37,
  -.213) y el panel desde 56 dvh con la etiqueta y el nombre centrados. Final con cartas: título arriba y «Tocá una carta para ver
  más» debajo de él (`immFinTitle`, `immPrUpdate`), sin el texto debajo de cada práctica, cartas grandes que se pisan (paso 72 %;
  con dos, inclinadas: `row.rot`), flechas centradas en las cartas y abajo Compartir, «¿Cómo te resultó…?», Nueva tirada y «Volver
  al menú» (`.fin-menu`, `data-a="menu"` → `immHome`; solo en celular).
- v2026.12.02·29 (pedidos del usuario):
  - Música: la página arranca con una pista propia («Inicio», `intro:true` en `TRACKS`; desde v2026.12.04·2 es el audio
    `ui/intro2.mp3`, no generativa, una sola vez por visita y sin loop (v·3, `once`; volviendo al inicio no vuelve a sonar): `file`/`vol` .085 (era .06; v2026.12.05·1), `Music.fileStart`, `musFileBuf`; original en `assets/music/intro2.mp3`); se intenta apenas carga y, si el navegador no deja, con el primer
    toque. Al empezar cualquier modo (`immStart`, `immBootTo`, `rdNewTirada`) `musNext` pasa a una de las tranquilas (nunca a la de
    inicio); `immHome` vuelve a la de inicio (`musIntro`). La de inicio no se guarda en `mesa-track`.
  - Logo del arranque: estrellas y partículas alrededor (`.bl-fx`, armadas al cargar), un brillo que lo recorre (`.bl-t::after`) y
    un sonido mágico al aparecer (`Sfx.logo`; solo si el navegador ya deja sonar).
  - iPhone: `Sfx.init` fija `navigator.audioSession.type = 'playback'` para que la voz (un `<audio>`) no corte el sonido de elegir una
    opción del menú (no probado en un iPhone real).
  - Comentario tras la primera pregunta (`rdQuipFor`): reacciona a lo concreto, varía la forma, nunca agradece («gracias por
    compartir/animarte») y «vamos con calma» solo en temas delicados; `RD_QUIPS` y `RD_QUIPS_SOFT` más variados.
  - Globos: con opciones abajo (`#imm.ops`) no hay «Te escucho» ni frases de espera; sin cartas en juego (`RD.cards` y `IMM.fan`
    vacíos) el globo de pensamiento no usa frases que nombren cartas, mazo o barajar.
  - Celular: `immBand` baja la franja de la carta y el mazo 12 px.
- v2026.12.02·30 (pedidos del usuario):
  - Modo NOA, tirada normal: el oráculo elige todas las cartas (`noaAuto` en `immFan` → `IMM.auto`, como en la especial; anuncia con
    `NOA_ELIJO`). Antes de la primera carta repregunta hasta 3 veces (`RD.noaPre`, `NOA_PRE_MAX`, `noaPreQ` con Haiku: pide con quién,
    un ejemplo concreto y qué siente; `noaPreNext` arma la pregunta con una reacción irreverente y cálida a lo último que dijiste y, con
    `listo`, saca la carta). Esas respuestas van en `RD.answers` con `n:0` («Antes de la primera carta» en el prompt); mientras dura no se
    precalcula carta. `NOA_STYLE` pide además que cada lectura arranque reaccionando a lo que dijiste, sin burlarse.
  - Tirada previsible: `rdPrevLine` suma al prompt de cada carta (tirada normal y NOA) las cartas gastadas (`RD_GASTADAS`, de
    `api/evento?gastadas=1`: las que salen ≥ 2,5 veces el promedio, con 80 cartas o más registradas; caché 1 h), y si la última respuesta
    dice «ya lo sé»/«obvio» (`RD_OBVIO`) o la carta anterior no resonó, pide otro ángulo. Eventos nuevos: `resono` (`{r, n, noa}`, cuando
    la IA juzga si la carta anterior resonó) y, en `respuesta`, `op` («nose»/«norep») y `tmodo` (normal, noa, especial, profunda).
    `api/evento` suma `pt:tot.resp_m_<modo>`, `op_<op>`, `op_<modo>_<op>`, `resono_<r>`, `resono_noa_<r>`; «Soy yo» los descuenta. Panel,
    pestaña Devoluciones: «Qué tan previsible es la mesa» (`pintarPrev`); los insights reciben esas señales y devuelven `previsible`.
- v2026.12.02·31 (pedidos del usuario):
  - Celular: el mazo (primera pregunta y «Sacá una carta») no pasa de ~41 % del alto y se centra en el hueco entre el texto y lo de
    abajo (`deckB` en `immBand`; `dy` compensa que el mazo flota más cerca de la cámara).
  - La lectura con scroll en celular baja de a líneas enteras (`immLeadScroll` redondea al principio de una línea): no corta la de arriba.
  - Final: sin «Volver al menú» (`.fin-menu` ya no se arma; el inicio está en la barra); en celular el oráculo va más arriba (capa `f`,
    .2) y el título de cada vista es más chico (19 px). Prácticas en celular: 76 % del tamaño y casi derechas (`row.rot` .035/-.026).
  - Carrusel: chevrons centrados en su círculo; deslizar funciona con dedo o mouse (`pointerdown`/`pointerup` en captura, 45 px) y, en el
    carrusel, tocar una carta la abre al soltar (`IMM.pendOpen`), así deslizar sobre una carta cambia de vista.
  - NOA: el oráculo elige sin mostrar abanico ni mazo (las cartas quedan fuera de cuadro y la elegida vuela a la mesa); el título es una
    frase simple de `NOA_ELIJO` («Voy a sacar una carta para vos», «Saco una carta», «A ver qué te sale»…), en voz solo la primera.
  - Logo del arranque: cada letra (`.bl-l`, armadas al cargar; `blMeasure` les da `--o` y a la palabra `--W`) recorta el mismo degradado
    nacarado con grano sutil, borde fino dorado y sombra; el destello (`--sx`, `@property`, `blShine`) pasa solo por las letras; entran
    como goma (`blJelly`) y cada tanto se aplastan y rebotan (`blWob`).
  - Entre carta y carta (tirada normal y NOA): la frase del oráculo va arriba del botón, en blanco y sin cursiva (`.pe-q`), y el botón
    responde acorde (`OR_PE`/`OR_PE_NOA` son pares [frase, botón], p. ej. «Tengo más preguntas para hacerte sobre esto» → «Bueno, dale»;
    `IMM.peQ`). Ya no va `.seg-q` debajo de la lectura (sigue en las beta). «Preguntame»/«preguntá» dichos en voz alta valen (`IMM_GO`).
  - NOA más ágil: tu respuesta no aparece grande y centrada (queda chica al pie con `immHeard`) y el oráculo repregunta enseguida. Las
    repreguntas también van entre carta y carta: `RD.noaPre = {k, n}` (la de la carta cuenta como la primera; 2 a 3 por carta,
    `NOA_PRE_MAX`); `noaPreQ(última respuesta)` insiste con algo más específico si la respuesta es corta (< 5 palabras) o vaga y, si la
    IA no trae pregunta cuando falta la segunda, usa `NOA_INSISTE`. Con la carta sacada por el oráculo, la lectura no arranca con «Elegiste».
  - Menú ☰: «No soy X» iba debajo de las opciones; desde v·33 está en el inicio (ver abajo).
- v2026.12.02·33 (pedidos del usuario):
  - Celular: el oráculo centrado (capa `c1`) va más arriba (.43) para separarse del saludo. Tocar el oráculo no muestra el recuadro
    de toque del navegador (`-webkit-tap-highlight-color`, sin selección ni contorno de foco).
  - Barra: sin el ícono de comenzar de nuevo (`#immRestart` oculto por CSS). El de inicio (`#immHome`) volvió en v2026.12.05·16 (pedido del usuario).
  - «No soy X» va en el inicio, debajo de las cartas (`immHomeHTML`, `.home-notme`, `data-a="notme"`); ya no está en el menú ☰.
  - Tirada normal: después de la primera pregunta, una repregunta antes de la primera carta (`RD.noaPre = {k, max:1, normal:true}`,
    `rdPreQ` con Haiku, respaldo `RD_PRE_FB`): más contexto o dónde poner el foco. El comentario del oráculo (`rdQuipFor`) va delante
    de esa pregunta. Tu respuesta se ve grande como siempre y después sale la carta. En NOA sigue su fase de hasta 3.
  - Repregunta tras «Seguir» (`RD_PREG_PROF`): varía cómo chequea si resonó («¿Es familiar esto para vos?», «¿Te resuena algo?»,
    «¿Qué opinás?»…), casi nunca «¿Te suena?».
  - Lectura final: `RD_FINAL_QS` son pares [frase, botón] (más variantes, no siempre pregunta); la frase va arriba del botón (`.pe-q`),
    no en la lectura. Mismo combo frase + botón en «Seguir», lectura final y prácticas (`yp`). Los botones de cada paso (`.seg-btn`)
    son blancos translúcidos, con desenfoque detrás y texto negro. En celular, sin «Volver a mis cartas» bajo «Ver las prácticas».
  - La lectura con scroll se desvanece arriba y abajo con degradado y desenfoque progresivo (`#immLead.ft/.fb`, `immLeadEdges`).
  - Cartas del final (`immFront`): sombra más marcada (en el bucle de sombras, `frSet`).
  - Carrusel del final: las opciones de abajo no se vuelven a dibujar si no cambian (`immEndSet`); deslizar también con eventos táctiles
    (si el navegador corta el puntero sobre la lectura); gira sin fin; en celular las flechas van a los costados de «Compartir» (`--ay`).

- v2026.12.02·34 (pedidos del usuario):
  - Celular: con la tirada en la mesa (capa `s`) se puede deslizar de costado para ver las cartas que quedaron fuera de cuadro (`IMM.panX`
    en `immCam`, entre la primera y la última; vuelve a 0 en `immPick`/`immFan`). Tocar una carta la abre al soltar (`IMM.pendOpen`), así
    deslizar sobre una carta no la abre.
  - Prácticas de a una: `immShowPractices` pone la primera (`immPlacePractices(pr, sy, j)`), dice su título y qué hacer y, cuando termina
    de hablar, la siguiente (las que faltan llevan `.prc.wait`). Si cambiás de vista, `immPracAll` pone las que falten sin voz.
  - Celular, dos cartas: la primera que sacás del mazo se aparta bien a un costado (`far` en `immFanHover`) para poder tocar el mazo otra vez.
  - Prompts: `rdQuipFor` marca `incompleta` (pregunta cortada o sin sentido → pide que la reformule antes de sacar cartas, como `fuera`) y
    `futuro`; con una pregunta sobre el futuro se saltea la repregunta inicial (también en NOA) y la primera lectura empieza con una
    respuesta breve y clara, sin predecir (`RD.futuro`); la repregunta viene después. `RD_PREG_PROF` ya no pregunta «¿Te suena?/¿Te
    resuena?»: chequea con preguntas situacionales y concretas (peor escenario, qué hiciste justo después, qué te decís). Con cansancio o
    impaciencia (respuestas cortas, «no sé», apuro), nada de humor ni jerga (`rdPrompt`, `NOA_STYLE`, reacciones de `noaPreQ`).

- v2026.12.02·35 (pedidos del usuario):
  - Celular: «No soy X» se ve debajo de las cartas del inicio; `immEye` descuenta su alto y las cartas son un poco más chicas (`--hcw`
    hasta 60 % del ancho).
  - Menú ☰ → Admin: sin «Cargar frentes», «Cargar dorso», «Actualizar desde la base» ni «Fondo». Frentes y dorso se cargan desde el editor
    de cartas («Configurar cartas», botones `.ed-load` en la cabecera, que abren `#inFronts`/`#inBacks`). El fondo es siempre el cósmico
    (`bgMode`; se borra `mesa-fondo`).

- v2026.12.02·36 (pedidos del usuario):
  - Intro corta al elegir «Tirada»: después de `immWelcome`, `immIntro` (capa `i`, sin velo ni desenfoque: el oráculo arriba, debajo
    `IMM_INTRO` grande y centrado, con voz, y debajo las cartas (desde v·37, `immIntroFan`); en celular `immBand` mide una copia invisible del texto
    entero, `IMM.introY`, porque el texto crece palabra por palabra). Texto fijo, sin IA, escrito por el usuario: preguntas, lo que dicen las cartas, que no lee el
    futuro y que el objetivo es entender más sobre vos. No sigue sola: espera el botón «Continuar» (`.seg-btn`,
    `data-a="skipintro"`; si la voz sigue hablando, se corta); `immIntroDone` guarda el mazo y sigue
    al nombre o a la primera pregunta.
  - Celular, lectura con scroll: más alta (hasta 8,5 líneas o el borde de la carta, `immLeadFit`; la carta empieza a 38,5 % del alto en
    `immBand`), bordes desvanecidos más anchos y con más desenfoque, y arriba sube 26 px para fundirse con el oráculo.

- v2026.12.02·37 (pedidos del usuario):
  - Saludo: si ya conoce tu nombre, «Hola, X. Qué bueno verte de nuevo por la mesa» y no vuelve a decir que es el oráculo (`immHello`,
    `immHelloHtml`; frase neutra, sin adivinar el género). Sin nombre, el saludo de siempre.
  - Más saludos (v2026.12.08·2, pedido del usuario): `helloText` elige uno al azar de `HOLA`/`HOLA_N` (sin y con nombre) o, en NOA,
    `HOLA_NOA`/`HOLA_NOA_N` (con `{ape}`); queda fijo mientras no cambien el nombre ni el modo (`HELLO.key`), así `immHello` (voz) e
    `immHelloHtml` (texto, «|» = salto de línea) coinciden. Prender NOA en el inicio deja, después de su frase, un saludo NOA.
  - Intro: en vez del mazo, un abanico de cartas boca arriba (`immIntroFan`: al azar, sin dos de la misma categoría juntas, `ensureFront`
    para cargar los frentes; no se abren, `IMM.intro` en `immCardShown`). En compu, 9 cartas al 60 % debajo del texto; en celular, 11 que
    salen de cuadro (se ven 3 a 5 enteras) en la franja de `immBand` debajo del texto. Con «Continuar» caen fuera de cuadro (`immFanDrop`).
  - Anillo de la intro (v2026.12.05·10, pedido del usuario): las cartas de la intro ya no son un abanico de 9/11 sino un anillo grande de
    cartas al azar (mismo tamaño: 60 % en compu, 100 % en celular) que sale de cuadro por los dos costados y gira despacio (`IMM_RING_V`)
    alrededor de un centro debajo de la pantalla (`IMM.ring`, radio ~1,05 del ancho visible en compu y 1,3 en celular). `immRingAng`/
    `immRingPos` dan el ángulo y el lugar de cada carta (la que sale por un costado vuelve, sin verse, por el otro) e `immIntroRing` (desde
    `immFanHover`) las mueve cada cuadro, recién cuando todas llegaron. Al elegir carta sigue el abanico de siempre (v·9 lo había puesto
    ahí por error y se volvió atrás).
    v2026.12.05·13 (pedido del usuario): un poco más cerca (74 % en compu, 112 % en celular) y centrado: la cámara se acomoda después de
    armar el anillo, así que `immRingAim` calcula cada cuadro (con la cámara destino) dónde va el centro para que la cresta caiga en el
    medio de la pantalla, y `immIntroRing` lo acerca de a poco. Las cartas que entran y salen quedan a la misma altura.
  - Texto de la intro: en compu más angosto (620 px, más saltos de línea); en celular, todo el ancho menos 12 px por lado.

- v2026.12.03·1 (pedidos del usuario):
  - El oráculo se duerme si pasan 45 s (`OR_SLEEP_MS`) esperando sin respuesta: en la tirada o en el inicio con el menú, quieto o
    escuchando, sin carta abierta ni intro (`oracleTick` → `data-mood="sleep"`, `OR.sleep`, `OR.act`). Cierra el ojo, baja la mirada, se
    inclina, respira lento (`OR4.sl` en `or4Tick`), la órbita casi se frena, sin globo y con tres «z» que suben (`.or-zzz`, compensa
    `--os`). En NOA no toma mate dormido. Un toque, una tecla, la rueda, tu voz o que la mesa hable/piense lo despiertan (`orWake`).
  - Tocar al oráculo dormido lo despierta de un susto (`OR.startle` → el clic de `.rd-badge`): salta, tiembla, abre grande el ojo
    (`OR4.stT`), suena `Sfx.susto` (respingo, soplido y dos campanitas; respeta «Efectos»), vibra (`haptic('magia')`) y dice una frase de
    `OR_SUSTO` (`OR_SUSTO_NOA` en NOA).
  - Favicon (v2026.12.05·20, pedido del usuario): dormido, la pestaña muestra el ojo cerrado (`ui/favicon-dormido.svg`, `orFavicon` en
    `oracleTick`); al despertar vuelve `ui/favicon.svg`. Como con la pestaña de fondo el bucle se frena, un intervalo de 5 s lo duerme igual
    si estaba esperando quieto (`OR.quiet`; con el oráculo oculto no cuenta). Desde v2026.12.10·5 (pedido del usuario) cualquier actividad en la
    pestaña (volver a ella, mover el mouse, tocar, teclas: `orTabActive`, `OR.favOpen`) abre el ojo del favicon aunque el oráculo siga dormido.
  - La llamita se mueve muy poquito cada 4 s (v2026.12.08·12, pedido del usuario; antes 6 s y, antes de v2026.12.08·8, 11 s; el gesto dura 0,8 s) (`llamaTic`, con `rotate`/`translate` sueltos para no pisar su `transform`; nada con
    `prefers-reduced-motion`).

- v2026.12.03·2 (pedidos del usuario):
  - Pregunta sobre el futuro (`futuro` de `rdQuipFor`): el comentario es una aclaración de 14 a 30 palabras («no puedo anticipar lo que va
    a pasar, pero sí ayudarte a descubrir qué pensamientos y emociones te despierta esto»), con respaldo fijo `RD_FUTURO`; se dice (no en
    NOA) y queda ~9 s en el globo (`orSay`). La primera lectura sigue con su respuesta breve sin predecir (`RD.futuro`).
  - `api/evento`: cada pregunta guarda además `region` (provincia; código ISO de Vercel), `so` y `nav` (navegador sacado del User-Agent,
    que no se guarda). `pt:noa` registra todo `noa_on`/`noa_off`, con o sin nombre (antes solo con nombre: la pestaña NOA mostraba menos
    personas que el resumen). `api/admin`: los visitantes traen `noaOff`; «Soy yo» también descuenta `tirada_noa` y saca sus entradas de `pt:noa`.
  - Panel: pestaña NOA armada desde las personas con `noa_on` (las mismas del resumen) más el detalle de `pt:noa`. Preguntas: columnas
    Provincia (`PROV_AR`, `prov`) y «Sistema y navegador», y barras `#pqProv`/`#pqNav`. Insights en pestañas (`.ai-tabs`, `AI_TAB`).
    Emojis en emociones y tonos (`EMO`, `emo`). Tablas y listas largas con alto máximo de la pantalla (`.tw`, `.lista-alta`); los ceros
    en gris claro (`ceros()`, `.cero`); íconos de persona y de cada evento (`EV_IC`, `icEv`).

- v2026.12.03·3 (pedido del usuario): la pestaña NOA del panel es una sola tabla (`.np-t`), una fila por persona (navegador) con
  prendido, apagado, última vez, lugar, dispositivo y sistema · navegador; tocándola (o Enter) se despliega con todas sus veces
  (`tr.np-h` → `tr.np-d`, `npToggle`). `api/evento` guarda el navegador (`nav`) en `pt:v:<id>` y `dev`/`so`/`nav` en cada entrada de `pt:noa`;
  `api/admin` devuelve `nav` por visitante. Lo desplegado va sin encabezado propio (v·4: el de la tabla alcanza). Cada fila es un navegador: «Sin nombre» no garantiza personas distintas.

### Mejoras por métricas (v2026.12.18·4, rama de desarrollo, pedido del usuario)

Primera vuelta del «círculo virtuoso»: un chequeo diario lee el panel y cada 10 tiradas nuevas le cuenta al usuario qué se aprendió.
Probado en la vista previa de la rama (`psicotarot-git-claude-project-d8bede-nico-luntestudios-projects.vercel.app`, pide entrar a Vercel), no en producción.
- Opciones tocables: fuera de las beta, los `ejemplos` de la pregunta de la mesa son botones (`.ex-ops` en `immAskNext`); tocarlos responde
  con ese texto. La respuesta va con `modo:'opcion'` (`api/evento` suma `resp_opcion`; el panel lo muestra).
- Menos espera: si la carta no estaba precalculada (`RD.espPre`), el texto espera a la voz como mucho 1,5 s (antes 6 s).
- Preguntas de futuro: `rdQuipFor` devuelve también `reencuadre` (`RD.qRe`): el oráculo dice «Lo miramos así: …» y el prompt lo usa.
- Tirada de 3: `RD_DECIDE` pide `suficiente: true` por defecto (una de cada tres tiradas se alargaba).
- Prácticas: van todas juntas a la mesa, desenfocadas (`IMM.pracBlur`: quedan en la capa del desenfoque) y cada una se vuelve nítida
  cuando el oráculo empieza a leerla; las desenfocadas no se abren.
- Escala de conciencia para todos (tirada estándar; el admin la puede apagar, `mesa-escala` = 0), con escalones y textos más grandes;
  evento `escala` `{id}`.
- Final: «¿Cómo te resultó esta lectura?» es el botón principal (`.fb-main`, dorado; abre `fbSheet` en celular y compu) y «Compartir»
  pasa a secundario (contorno).
- Panel: quienes solo entraron (sin tirada, explorar ni mesa libre) no cuentan en los porcentajes de personas y van plegados al final
  de la tabla de personas (`.sinuso`).

v2026.12.19·2 (segunda tanda, misma rama, pedidos del usuario):
- Cartas de la tirada más grandes en compu (`immCam`: `frac` .4, .37 con texto; lectura con `top` .39).
- Intro: el botón dice «Saltar intro» y las cartas del arco se reparten de a una desde abajo, fuera de cuadro, con aceleración y frenado
  (`moveTo` con `ez:'out'`, `easeOut`; 950 ms, 125 ms entre cartas).
- Final: «¿Cómo te resultó esta lectura?» grande y dorado; debajo, chicos, «Profundizar» y «Compartir» (`.fin-row2`, `.fin-sec2`) y
  «Nueva tirada» como texto. La hoja de opciones va con el texto centrado y más grande en compu.
- Profundizar (`rdDeepen`, `RD.deep`, hasta `RD_DEEP_MAX` = 2 veces): nueva tirada que guarda lo de la anterior (pregunta, cartas,
  respuestas, cierre) y lo suma al prompt (`rdDeepLine`); no repite cartas (`rdDeepUsed`) y pregunta «¿Qué querés mirar más a fondo?».
  También desde la opción «Quiero profundizar más» (`BETA_FB` `mas`). Evento `profundizar {n}`; `nueva_tirada` con `deep`.
- «Dónde estás hoy»: escalones y textos más grandes (sobre todo en compu) y sin el velo extra (`#immEscVeil` ya no se prende).
- «Escribir respuesta» (`#immTypeBtn`) debajo de la onda, como «Volver a hablar»: pasa a escribir (`immTypeNow`).
- Transcripción en vivo (`#immLive`, `liveStart`/`liveClear`): mientras hablás, el dictado del navegador (gratis) muestra en grande lo
  que va entendiendo; lo que vale sigue siendo la transcripción de OpenAI. No en iPhone/iPad ni en nombre/confirmaciones.
- v2026.12.19·3 (pedido del usuario): caché del mazo. Con `api/lectura`, el prompt de cada carta ya no lleva el mazo entero: `rdMazoText`
  arma una lista fija de todas las cartas (por id, sin vínculos de la tirada) que viaja en `cache` y `api/lectura` pone en el `system` con
  `cache_control` (Anthropic la cobra ~10 % mientras siga en caché, 5 min); `rdMazoRef` dice cuáles no están disponibles, las vinculadas
  y las más cercanas por palabras. El prompt baja de ~28 000 a ~7 000 caracteres. Ollama recibe el mazo adentro del prompt.
- v2026.12.19·4 (pedido del usuario: que el oráculo no suene artificial, repetitivo ni superficial; auditoría con tres tiradas reales):
  `rdTicsLine` en `rdPrompt` pide que cada lectura sume algo que la persona no dijo (sin devolverle sus palabras), sin arrancar con el nombre
  de la posición ni cerrar con «Quizás…», y le pasa los arranques ya usados; el nombre va como mucho una vez por tirada; el cierre no repite
  frases de las lecturas; el aviso de preguntas de futuro (`rdQuipFor`) ya no copia una fórmula fija; `rdPreQ` no pregunta siempre «¿con quién?».
- v2026.12.19·5 (misma auditoría): `rdPrompt` prohíbe también «no X, sino Y» (ninguna frase que niegue una idea para afirmar otra), no le agrega a
  las personas que nombró datos que no dio (actual, pasado, cómo es) y el cierre repasa metáforas y verbos fuertes ya usados para no repetirlos.
- v2026.12.19·6 (la última carta tardaba ~11 s de mediana real, contra ~1 s las demás): en la tirada inmersiva normal (`rdSplit`) la última carta
  se pide sin cierre (`rdPrompt(..., 'card')`: carta, lectura y, si decide, `suficiente`) y apenas se conoce la carta (en `rdPrefetch` o en
  `rdNext`) `rdFinStart` lanza otra consulta solo con cierre, tipo, prácticas y escalón (`rdPrompt(true, cands, false, 'fin')`, `RD.finP`, con la
  caché del mazo). `immSummary` llama a `rdFinReady`: si el cierre no llegó, el oráculo piensa («Estoy juntando toda la tirada») y lo espera; si
  falla, lo pide una vez más. Mismo costo total (dos consultas más chicas en vez de una grande). Dos cartas a la vez, beta y chat siguen igual.
- v2026.12.19·8: la demora real era el pensamiento automático de Sonnet 5.5 (adaptive, esfuerzo «high» por defecto): en algunas cartas
  pensaba ~1100 tokens más (13 s, 5 veces la salida). `api/lectura` manda `output_config.effort` «medium» por defecto (el pedido puede
  traer `effort`: low, medium, high) y anota en los logs tokens de salida, largo del texto, esfuerzo y ms.
- v2026.12.19·9 (pedido del usuario): filtro de muletillas. `rdTicsIn` busca en lecturas y cierres de la tirada normal y NOA (`RD_TICS`:
  «no X, sino Y», «no es X, es Y», «no se trata de», arrancar con «Debajo…»/el nombre de la posición, terminar con «Quizás/Tal vez…») y, si
  encuentra, `rdTicFixText` le pide a Haiku (esfuerzo low, 6 s máx.; v·10 suma «X, no Y» y nombrar a la persona en tercera persona) que reescriba solo esas frases; si no llega o empeora, queda el
  original. Va en `rdAskFix` (precálculo, `rdNext`, cierre aparte), así casi siempre corre de fondo. Sin muletillas no hay llamada extra.
- v2026.12.19·12: el filtro de muletillas le explica a Haiku cómo sacar el arranque «Debajo…» (antes solo sacaba el «Quizás» final) y le pide corregir todas.
- v2026.12.19·13 (pedido del usuario): la lectura final va en dos párrafos (lo que se ve | cómo seguir) con 2 a 4 palabras clave resaltadas en dorado
  (síntomas, sesgos o acciones). El prompt del cierre (`RD_FIN_FORMA`) pide `\n\n` y marcas `**…**`, sin llamadas extra; `finHTML` las muestra
  (`.fin-par`, `b.kw`) y `finPlain` las saca para la voz, compartir y las analíticas. El filtro de muletillas las conserva.
  v·14: si la IA no separó los párrafos, `finParts` corta antes de la primera frase que propone cómo seguir (`FIN_SIGUE`) o antes de la última.
- v2026.12.19·10 (pedidos del usuario):
  - Prácticas: la que el oráculo empieza a leer se vuelve nítida de a poco (`immPracSharp` → `IMM.pracFade`; `renderScene` la deja abajo
    desenfocada y `dofFade` la dibuja nítida encima con opacidad creciente, `PRAC_FADE` 1,1 s). Las opciones de abajo (y las flechas del
    carrusel) aparecen recién cuando el oráculo terminó de decir todas las prácticas.
  - Intro: el centro del anillo (`immRingAim`) se fija antes de repartir; las cartas llegan a su lugar y después giran juntas sin correrse
    de costado (antes el centro seguía a la cámara cada cuadro).
  - Profundizar: ya no empieza de cero con el mazo cerrado. `immDeepPick` vuelve a «Tu tirada» y pregunta «¿Sobre cuál querés profundizar?»
    (`end:'deep'`, `IMM.deepPick`); el oráculo sugiere la carta clave (campo `profundizar` {carta, por_que, pregunta} de la consulta del cierre, `rdFinStart`/`rdFinReady`: misma
    respuesta de la IA, sin llamadas extra; `RD_DEEP_P`, `rdDeepSug`) y la ilumina. Tocar una carta o «Profundizar en X» llama a
    `rdDeepen(c)` (`RD.deep.foco`); la nueva tirada arranca con la pregunta concreta sobre esa carta (capa `a`, la respuesta va en `#rdQ`),
    sin repregunta previa, y abre el abanico. `rdDeepLine` suma la carta elegida, su lectura y la pregunta. Evento `profundizar {n, sug, carta}`.
- v2026.12.19·15 (pedidos del usuario; Figma «Psicotarot», sección «Lectura completa · una sola gran tirada», nodo 299:5995, y sus comentarios):
  - Profundizar: para elegir se ven todas las cartas, también las de práctica (`rdDeepAll`), en una grilla continua de hasta 3 de ancho
    (`immFrontGrid`, `immDeepRow`: guarda dónde estaba cada una para «Volver»). Una práctica también se puede profundizar.
  - Mientras el oráculo hace la pregunta sobre la carta elegida, esa carta queda de fondo, desenfocada (`#deepBg`, `deepBgSync`). Ya en la
    nueva tirada, a la izquierda queda «Venís de» con la tirada anterior y la elegida destacada (`#deepStrip`, `deepStripSync`).
  - `rdDeepLine`: el tema sigue siendo la pregunta original; profundizar es bajar a la raíz (historia, mandatos familiares…) y conectar las
    dos capas; las prácticas apuntan al origen más que al síntoma. Sin llamadas extra a la IA.
  - Las profundizaciones se acumulan como una sola gran tirada (`rdLayers`; `RD.deep.hist` guarda cartas con su lectura, prácticas y foco).
    El final del carrusel solo tiene «Ver lectura completa» (`.fin-full`) → `#immFull` (`immFullOpen`): tu pregunta, la lectura final,
    todas las cartas por capa («Tu pregunta» / «Profundizaste en X»; tocar una abre su detalle con «Profundizar en esta carta»), las
    prácticas de todas las capas y recién ahí «¿Cómo te resultó esta lectura?», Profundizar y Compartir (secundarios) y Nueva tirada.
    En compu, dos columnas. Evento `lectura_completa {capas}`.
- v2026.12.20·1 (pedido del usuario): ninguna carta de Prácticas sale antes de la conclusión de la tirada, tampoco al profundizar ni en las beta:
  `rdDeckCands(pool, prac)` las saca siempre de las candidatas (y `rdMazoRef` las marca como no disponibles); solo la consulta del cierre
  (`rdFinStart`, `prac` = true) las ofrece como prácticas recomendadas.
- v2026.12.20·2 (pedido del usuario): «Ver lectura completa» (`#immFull`) es una pantalla limpia: fondo liso oscuro, sin desenfoque de lo de atrás.
  En compu la columna de cartas es más ancha y van 3 por fila (antes 4 chicas).
- v2026.12.20·3 (pedido del usuario): al profundizar por segunda vez se ven todas las cartas acumuladas. Las de la capa actual van en la
  grilla; las capas anteriores quedan plegadas en «Tu tirada original» / «Tus capas anteriores» (`#deepPrev`, `deepPrevSync`, arriba a la
  izquierda), con «Ya profundizaste acá» en la carta de la rama ya seguida. Tocar una de esas cartas también profundiza en ella
  (`rdDeepPrevCard` da su lectura a `rdDeepen`).
- v2026.12.20·5 (pedidos del usuario): al profundizar, las cartas de las capas anteriores (tirada y prácticas) no se pierden: quedan en la mesa,
  del mismo tamaño, y las nuevas se suman a su derecha (`IMM.pre`: `immPreKeep` las saca de `table`/`hand` antes de `collect()` en
  `rdNewTirada` e `immPrePlace` las vuelve a apoyar; `tirAll()` da todos los lugares, `tirXs()` solo los de la capa actual; `immRelayout`
  e `immCam` las tienen en cuenta). Quedan un poco más oscuras salvo la carta en la que profundizaste (`immFocusFx`). Con `IMM.pre`, «Venís de»
  (`#deepStrip`) no se muestra. Las prácticas no se repiten entre capas: `immPracticeList` saca las ya usadas y el prompt del cierre las nombra.

### Tirada especial (beta) — motor experimental, solo admin

Sección `/* ---------- tirada especial (beta) ---------- */` de `index.html`; informe y resultados en `docs/auditoria-motor.md`.
- Entrada: menú ☰ → «Admin» → «Tirada especial (beta)» (`#immBeta`): va al inicio si hace falta y llama a `immStart` con
  `IMM.betaNext`; `RD.beta` vale solo con `ADMIN.on`. `body.rd-beta` muestra la etiqueta junto a la marca. `immHome` lo apaga.
- Ganchos (si `RD.beta`): `rdDeckCands` → `betaCands` (pertinencia + vínculos tipados de las cartas que salieron, sin
  «relacionada» primero + una carta por dimensión sin explorar, `BETA_DIMS`/`BETA_CAT_DIM` + 2 sorpresas; ~30 líneas con el
  porqué, `betaLine`); `rdPrompt` → `rdPromptBeta` (estilo `BETA_ESTILO`, estado `RD.st`, JSON con `estado`, `suficiente`,
  `riesgo`, `funcion`).
- `rdStart`: en vez de `rdQuipFor`, `betaIntent` (Haiku): intención, reencuadre, riesgo y, si la consulta es muy ambigua, una
  aclaración antes del abanico (`immAskNext`). Riesgo → `betaSafety` (corta la lectura; 911, 135 y (011) 5275-1135).
- Tirada de 3 a 5 cartas (`RD.n = 5`, roles propios); termina antes si la IA marca `suficiente` desde la tercera. Sin dos cartas
  a la vez. Solo en la especial (`RD.beta === true`; la profunda no): no elegís carta, la elige el oráculo (`IMM.auto` en `immFan`:
  «El oráculo elige una carta»; `immAutoPick` pasa por algunas del abanico y, mientras la IA piensa la carta precalculada
  (`RD.pre.done`, hasta 14 s), sigue recorriéndolo; recién entonces toca una, así no se nota la espera; tus clics no eligen) y
  «Seguir» y «Dame mi lectura final» son solo botones con contenedor (`.seg-btn`): sin micrófono, campo, onda ni bruma violeta
  (`tu-turno` los excluye). La
  línea debajo de la lectura no pregunta: anuncia que sigue (`OR_SIGUE`; en NOA, `OR_SIGUE_NOA`). Las respuestas guardan `n` (carta) y `fn` (función de la pregunta). Opciones «No sé» / «No me representa» (`.beta-op`).
- Final: `immSummary` → `betaFinalThen` → `betaFinal` (título, lo que apareció, conexión con su rastro, algo para
  cuestionar, posibilidad, experimento, lo que no sabemos, prácticas, `voz`); el HTML va en `RD.finalHTML`. En la especial el
  final va por secciones (`IMM.slides`, `immFinSlide`, capa `fs` con `#immSec`): arriba el oráculo, debajo el apartado y su texto
  (`--st`/`--sh` de `immEye`) y abajo sus cartas en 3D (`immSecCards`: las relevantes entran desde abajo en una fila centrada que
  entra en el alto libre, `IMM.secTop`/`secBot`, y las demás salen de cuadro; `IMM.secCards` es lo que `immFront` deja nítido).
  Secciones: «Resumen» (el título y lo que dice el oráculo en voz alta; todas las cartas, también las prácticas), un apartado por vez
  (sus cartas según `cartas_secciones` de la IA), «Prácticas» (siempre, sin preguntar: `IMM.pr` queda vacío) y «Para cerrar» (la
  devolución, compartir y nueva tirada). El fondo queda más oscuro (`body.fin-sec`). Las vistas son `s0…sN`; flechas a los costados,
  puntos, teclado y deslizar (entre secciones la voz sigue). En las secciones (o en la vista
  «Lectura final» de la profunda), la devolución (`BETA_FB`): «parcial» o «no me representa» preguntan qué no encajó (`IMM.betaFb`, lo atrapa
  `rdAnswer`) y la lectura se revisa. La devolución queda en `localStorage['mesa-beta-fb']` (el admin no se registra).

### Tirada profunda (beta) — modelo multidimensional, solo admin

Modo aparte de la tirada especial: menú ☰ → «Admin» → «Tirada profunda (beta)» (`#immBetaPro`, `betaGo('pro')`, `RD.beta === 'pro'`,
`body.rd-pro`). Reusa la arquitectura de la especial (intención, riesgo, 3 a 5 cartas, «No sé» / «No me representa», devolución)
pero con su propio motor (sección `tirada profunda (beta)` de `index.html`); la especial y la tirada de siempre no cambian.
- Modelo interno (`PRO_MODELO`): 8 dimensiones centrales (`PRO_CORE`) y 15 complementarias (`PRO_EXTRA`); estructuras posibles
  (`PRO_ESTRUCT`) solo como hipótesis. Afinidad orientativa carta → dimensiones (`proDims`: `PRO_CARD` por carta, `PRO_CAT` por categoría).
- Estado `RD.st`: `dims` (dicho, parcial, relevancia, falta, cartas), hipótesis con dims, `nodos` (experiencias concretas x1, x2…),
  `relaciones` (relatada con cita / hipótesis), `estructura`, excepciones y recursos. Es el grafo: orienta las candidatas
  (`betaCands` suma cartas de dimensiones relevantes con algo por entender y de dimensiones centrales sin tocar; nunca heridas al azar)
  y la pregunta (`rdPromptPro`, una por carta, la de más potencial informativo).
- Final (`betaFinalPro`): narrativa integrada (cómo se relaciona, lo que está en juego, lo que depende de vos y lo que no…) y `mapa`.
  `proMapData` lo valida (solo cartas que salieron y experiencias; relatada exige cita; suma los vínculos del mazo entre las cartas) y
  sin al menos dos relaciones con sustento no hay mapa. Con mapa, el carrusel suma «Tu mapa» (`#immMap`, `proMapRender`: fuerzas
  simples, cartas reales como nodos; dorado = lo que contaste, punteado = vínculo entre cartas, violeta discontinuo = hipótesis).
  Tocar un nodo resalta sus relaciones y muestra la lectura de la carta, tus respuestas, las citas y «Ver la carta» (`openDetail`).

### Escala de conciencia (experimental) — solo admin

v2026.12.18·1 (pedido del usuario; diseño en Figma «Psicotarot», página UI, sección «Escala de conciencia (experimental)», nodo 279:3680).
Inspirada en el mapa de Hawkins pero propia, sin números ni juicios: 8 escalones (`ESC_L`, de abajo hacia arriba: Encierro, Peso,
Alerta, Impulso | umbral «hacerte cargo» | Coraje, Apertura, Claridad, Presencia), cada uno con cómo se siente, lo que te decís y qué
te acerca al siguiente. Sección `escala de conciencia` de `index.html`.
- Se prende en el menú ☰ → Admin → «Escala de conciencia: sí/no» (`#immEscala`, `mesa-escala`). `escOn()`: admin, tirada inmersiva y
  tirada estándar (no especial ni profunda). No se registra nada nuevo en analíticas.
- Sin llamadas extra: con la última carta, `rdPrompt` suma `escPrompt(dec)` y el campo `escalon` (`ESC_JSON`: id, por_que, paso, cartas);
  el cierre y las prácticas se escriben apuntando al escalón siguiente. Con tema grave o sin datos, `escalon` va null y no hay escala.
- `immSummary` → `RD.esc = escParse(...)`. Después de la lectura final, «¿Querés ver desde dónde estás mirando esto?» (`end:'esc'`,
  `ESC_Q`) → «Mostrame dónde estoy» (`data-a="escala"`) → `escView(true)`: la vista «Dónde estás hoy» (`#immEsc`, capa `f`, con su
  título adentro), el oráculo dice `escSay` y después ofrece las prácticas como siempre. En el carrusel del final es la vista `escala`,
  entre «Lectura final» y «Tu tirada». Tocar un escalón abre su detalle (`escSel`; en celular, hoja desde abajo que oculta las opciones,
  `body.esc-det`; tocar afuera o Escape cierra). «En tu tirada» muestra `escalon.cartas`; en el escalón siguiente, las prácticas.
- `escTick` (desde `immCarUpdate`) ubica la caja debajo del destino del oráculo (`--est`).

### Chat de prueba — solo admin

Para probar las respuestas de la tirada rápido: menú ☰ → «Admin» → «Chat de prueba» (`#immChat`, `chatOpen`), o entrando con
`#chat` en la dirección (se abre solo si la clave de admin es válida). Sección `chat de prueba` de `index.html`: una capa propia
(`#chatT`, `.chat-t`) con texto plano, sin escena, voz, micrófono ni animaciones; se escribe con el teclado.
- Selector de modo (común, especial, profunda; `CHAT.mode`, `mesa-chat-modo`): cambiarlo empieza otra tirada (`chatNew`).
- Usa el mismo motor que la tirada: `betaIntent` (especial y profunda), `rdQuipFor` (común), `rdDeckCands` + `rdPrompt` + `rdAsk`
  por carta y `betaFinal` para el final de las beta (en la común, el `cierre` de la última carta). Las cartas no se mueven ni salen
  del mazo: el pool es `allCards` menos `RD.cards`.
- Cada respuesta de la IA muestra cuántas candidatas hubo, cuánto tardó y su JSON plegado. Las cartas se ven como miniatura con
  nombre, categoría y posición. En las beta: «No sé» / «No me representa», y al final «¿Cómo te resultó?» («parcial» o «no me
  representa» piden qué no encajó y revisan la lectura). No registra eventos ni guarda devoluciones. En la común, después de cada
  carta, la repregunta de la mesa (v·29; `chatPE` queda sin uso).
- Columna «Backend» (`#ctSide`, botón arriba; en pantallas angostas se superpone): qué va pensando el oráculo en lenguaje natural
  (`chatThink`). Antes de cada carta, lo que hace la mesa (`chatCandInfo`: prácticas sacadas, cartas repetidas, cuántas van a la IA,
  las más cercanas por palabras o, en las beta, las candidatas por motivo). Después, lo que dice la IA: solo en el chat el prompt suma
  campos planos (`CHAT_THINK` vía `chatThinkP`: `p_respuesta`, `p_consideradas`, `p_eleccion`, `p_pregunta`; un objeto anidado hacía
  fallar el JSON) y `pensamiento` en `betaIntent` y `betaFinal`. Si con esos campos la IA falla, la carta se vuelve a pedir sin ellos.
- «Cerrar» (o Escape) limpia `RD` y saca `#chat` de la dirección.

### Editor de cartas en la web — solo admin

v2026.12.08·16 (pedido del usuario: editar nombres, descripciones, categorías e imágenes sin pasar por Claude). Menú ☰ → «Admin» →
«Configurar cartas», o `/#cartas` (enlace «Editar cartas» en el panel). Fuera de Claude, `mzActivate` le da al editor de siempre una
base local que imita a la de Claude (`mzDb` como `dbx`, `mzAssets` como `assetsx`, `dbLive` = true): cada cambio queda como borrador en
IndexedDB (`mazo-borrador`: `cartas` por id con solo los campos tocados, `__new`/`__del`; `categorias`; `imgs` id → Blob) y se vuelve a
aplicar al recargar. Las imágenes se pasan a JPG 540 × 960 (`mzJpg`, id de 32 hex) y se ven desde `MZ_URL` hasta publicarse. «Publicar»
(`#edPub`, `mzPublish`) manda a `api/mazo` las imágenes en tandas de ≤ 3 MB y, con la última, los cambios. `api/mazo` lee el `mazo.json`
de GitHub en ese momento, aplica solo los campos tocados (efecto, acabado, efectoColor, dorso.modo y lo demás quedan), suma la imagen a
`assets` y hace un commit en `main` (`data/mazo.json` + `data/assets/<id>.jpg`, `JSON.stringify(mazo, null, 1)`, el mismo formato);
Vercel publica en ~1 minuto. Necesita `GITHUB_TOKEN` en Vercel (token fine-grained solo de este repo, «Contents: Read and write»).
Los ids de las cartas nunca cambian: renombrar no rompe vínculos ni hilos. El editor queda por encima de la barra (z-index 13) y los
avisos (`.toast`, 90) por encima del editor.

### Lectura (IA) — orden de preferencia

1. `claude.use('sample')` si existe `window.claude`.
2. `api/lectura` (GET devuelve `{configured, modelo, modelos}`; POST `{prompt, model}` → JSON).
   Modelos permitidos: lista `MODELOS` en `api/lectura.js`; default por `MODELO_IA` o Sonnet.
   Claude debe responder **solo JSON**; la función extrae el primer `{…}`, si no es válido intenta repararlo y, si
   no alcanza, le pide a la IA que lo corrija una vez (y deja el motivo en los logs de Vercel). El prompt se corta a 60 000
   caracteres (en la tirada va el mazo entero, ~24 000).
3. Ollama local (`ollamaDetect`), si está corriendo.
4. Sin IA: cada carta se lee con su propio texto.

Si la IA está configurada (`RD.api`) pero no responde (error o red: `RD.aiDown`), la tirada no sigue sin ella: `iaCaida(reintento)`
muestra una pantalla completa desenfocada con el oráculo al centro, que dice que hay problemas técnicos y que no puede acceder a la
conciencia ni echar luz sobre las sombras; «Volver a intentar» repite el mismo paso (`rdNext`, `rdNextTwo` o `rdExpand`) y
«Volver al inicio» llama a `immHome`. Sin IA configurada (local), sigue leyendo con el texto de cada carta.

### Voz — orden de preferencia

1. Voz en la nube vía `api/voz`: OpenAI (`oai:coral`), Gemini (`gem:Kore`, `GEMINI_API_KEY`, modelo `GEMINI_TTS_MODEL`,
   devuelve WAV) o ElevenLabs (`el:<voice_id>`, `ELEVENLABS_API_KEY`, modelo `ELEVENLABS_MODEL`; las voces se listan
   de la cuenta). GET `{configured, voces, gemini:{voces}, elevenlabs:{voces}}`; POST `{text, voice, modelo?}` → audio (`modelo`, opcional, solo de la lista `MODELOS` de `api/voz.js`; sirve para comparar velocidades), máx. 1500
   caracteres por pedido; el front parte el texto en trozos, el primero de una sola frase para arrancar antes).
   Tono por `VOZ_TONO`. Es la voz por defecto cuando `api/voz` está configurada (`rdVoiceKey`: sin elección →
   `oai:coral`). `oaiPrefetch` pide el audio antes de usarlo (`OAI_CACHE`): saludo, «Decime tu nombre», la lectura
   precalculada (`rdPrefetch`) y su pregunta, la lectura final y las prácticas.
2. Piper «Daniela» local (solo exportada): `vendor/ort` + `vendor/piper` + `models/` o Hugging Face.
   Necesita los encabezados COOP/COEP para usar varios hilos.
3. `speechSynthesis` del navegador.

La voz que pasa por la mesa (nube y Piper, vía `voxOut`) suena con efectos (`voxFx`): reverberación amplia (respuesta al impulso
sintética de ~3 s, estéreo, 35 % de mezcla), un coro leve a los costados y un poco de brillo arriba. La voz del navegador no se procesa.

### Auditoría de voces (02/12/2026, `api/voz` en producción, mediana de 3, total hasta tener el audio)

| Voz y modelo | 50 caracteres | 227 caracteres |
|---|---|---|
| ElevenLabs Tarotista, `eleven_flash_v2_5` | 0,7 s | 1,1 s |
| ElevenLabs Tarotista, `eleven_turbo_v2_5` | 0,8 s | 1,1 s |
| ElevenLabs Tarotista, `eleven_multilingual_v2` (el actual) | 1,0 s | 2,1 s |
| OpenAI coral, `tts-1` (sin instrucciones de tono) | 2,1 s | 2,6 s |
| OpenAI coral, `gpt-4o-mini-tts` | 2,1–2,5 s | 3,6–3,9 s |
| Gemini Sulafat, `gemini-2.5-flash-preview-tts` | 3,3–3,6 s | 9,1–9,6 s |
| Gemini Sulafat, `gemini-2.5-pro-preview-tts` | 5,5 s | 16,8 s |

`gemini-2.5-flash-lite-preview-tts` no existe (404). Flash v2.5 de ElevenLabs gasta la mitad de créditos por carácter que
multilingual v2; se activa con `ELEVENLABS_MODEL=eleven_flash_v2_5` en Vercel.

### Dictado (tu voz → respuesta) — orden de preferencia

La mesa escucha sola el campo activo (nombre, pregunta, respuesta) y, cuando terminás de hablar,
envía la respuesta sin tocar nada. Escribir es la alternativa: si tipeás, deja de escuchar.

1. OpenAI vía `api/transcribir` (GET `{configured}`; POST `{audio: base64, type}` → `{text}`,
   modelo gpt-4o-mini-transcribe). `cloudListen` graba con MediaRecorder sobre el micrófono abierto
   (`MIC.stream`), mide el volumen con `MIC.an` y corta tras 1,4 s de silencio (máx. 60 s).
2. Dictado del navegador (`SpeechRecognition`), si no hay `api/transcribir` (dentro de Claude o en
   local). Si falla por red y existe `api/transcribir`, pasa a OpenAI.
3. Escribir.

El nombre (v2026.12.18·2, pedido del usuario: «el audio llega, pero no detecta las palabras»): `cloudListen` usa con `rdName` los
umbrales cortos de las confirmaciones (`conf`: 140 ms de voz para empezar, 220 ms para mandarlo), porque un nombre como «Nico» no
llegaba a los 480 ms y se descartaba sin transcribir; `sttSend(blob, 'nombre')` le pasa `campo` a `api/transcribir`, que usa otro
contexto («Una persona dice su nombre de pila»); y `rdNameClean` saca «hola», «me llamo», «soy», «mi nombre es» y pone mayúscula. Además `cloudListen` mide la voz en ms reales
(`dt` entre cuadros) y no en «16 ms por cuadro»: con la escena 3D el navegador puede dar pocos cuadros y la voz quedaba corta.

El navegador integrado de Claude bloquea el micrófono: el dictado se prueba en un navegador real.
Además puede frenar la pestaña (1 cuadro cada 2 s) y devolver capturas vacías. Para ver la tirada
paso a paso conviene Chrome sin ventana manejado por CDP (`--headless=new --use-angle=swiftshader`).

### Modo administrador y registro de uso

- `ADMIN` (junto a `OAI`): si `localStorage['mesa-admin']` tiene una clave que `api/admin?check=1` acepta, el body lleva
  `is-admin`. Sin eso, `.adm-only` se oculta (indicadores IA/Voz/Oráculo y fps, cargar frentes/dorso/JSON, exportar,
  usar mis cartas, configurar cartas, selector de voz, ajustes y «Configurar» del detalle) y
  `iaPref` → auto, `rdVoiceKey`/`rdVoicePick` ignoran la voz guardada, `openEditor`, `loadFronts`
  y soltar archivos no hacen nada. `api/lectura` solo acepta otro modelo que el de por defecto o Haiku con la clave
  (`adminHeaders`).
- No se registran navegadores automáticos (pruebas headless, robots) ni dispositivos marcados con `mesa-notrack` (se marca
  al confirmarse la clave de admin, al abrir el panel o entrando con `?notrack=1`). En el panel, «Soy yo» (POST
  `api/admin {excluir:id}`) saca a esa persona, descuenta lo que sumó y la agrega a `pt:excluidos`, que `api/evento` ignora.
- `track(evento, datos)` manda a `api/evento` un id por navegador (`mesa-vid`), uno por visita, la versión y el
  dispositivo; país, región y ciudad los pone Vercel. Eventos: visita (`ref`: utm_source o sitio de origen), tirada,
  explorar, mesa_libre, pregunta, respuesta (palabras, voz/texto; el texto va aparte, ver abajo), carta (nombre), dos_cartas,
  sumar_carta (`auto` si la decidió la mesa), expandir y profundizar (no se mandan desde v·29), ampliar (la carta; se
  suma junto con ampliar en `pt:ampliadas`, «Las que más se profundizan» del panel, y en la columna «Profundizó» de personas), abrir_carta, satisfaccion, revision, lectura_final (`seg` desde que empezó, `TRK.t0`), practicas, compartir,
  nueva_tirada. El admin no se registra; dentro de Claude tampoco. Para sumar un evento nuevo, agregarlo también a la
  lista de `api/evento.js` y a `NOM` en `admin.html`.
- Preguntas: el texto viaja en `pregunta` (`d.texto`) pero `api/evento` lo guarda **aparte** (`pt:preguntas`), sin el
  id de la persona y con la hora redondeada; Haiku le quita nombres/lugares/mails/teléfonos y lo clasifica
  (`categoria` de una lista fija, `tema`, `tono`, `grave`). Sin IA: palabras clave y solo se borran mails y teléfonos.
- Respuestas (v2026.12.02·22, pedido del usuario): `respuesta` manda el texto (`d.texto`), la pregunta de la mesa (`d.pq`) y las cartas
  (`d.lista`); `api/evento` no los deja en `pt:eventos` y los guarda **aparte** en `pt:respuestas` (últimas 2000), sin el id y con la hora
  redondeada. Haiku (`clasificarResp`) anonimiza respuesta y pregunta y les pone `tema`, `emocion` (`EMOCIONES`), `apertura` (evita, breve,
  concreta, profunda) y `grave`; se cuentan en `pt:resp_emo`, `pt:resp_ap`, `pt:resp_temas` y `pt:tot.resp_grave`. En el panel, «Qué
  preguntan y responden»: indicadores, emoción, apertura, temas (desde v2026.12.18·3, pedido del usuario: por categoría, la misma lista
  `CATEGORIAS` de las preguntas; la IA la pone en `cat` en la misma llamada de `clasificarResp`; las respuestas viejas se agrupan en el
  panel sin IA con `respCats`: palabras clave del tema, la categoría de la pregunta de esa tirada por `tid`, o de la respuesta; tocar una
  categoría muestra sus temas concretos), la tabla desenfocada y «Generar insights» (POST `api/admin {insights:1}`;
  v·29: Sonnet lee hasta 600 preguntas, 600 respuestas y 200 textos de «qué no encajó» (`revision` en `pt:reviews`), cada uno cortado a
  ~300 caracteres, y devuelve resumen, `preguntas` y `respuestas` (resumen y patrones con citas cada una), `cruce`, clima, apertura,
  evitan, `no_encajo`, sugerencias y cuidado; con al menos 3 entre preguntas y respuestas; corta a los 55 s con 504; queda en
  `pt:insights` como `{t, n, nq, nrv, modelo, data}`; `vercel.json` le da 60 s a `api/admin`). Las respuestas anteriores a v·22 solo
  quedaron contadas, sin texto. GET también devuelve `guardadas` (cuántas preguntas, respuestas y devoluciones hay guardadas).
- Panel en pestañas (v·29, pedido del usuario): barra fija arriba (Resumen, Preguntas y respuestas, Devoluciones, Lugares y origen,
  Cartas, Consumo de APIs, Modo NOA, Personas y eventos; la elegida en `mesa-admin-tab`). El mapa se dibuja recién cuando su pestaña se
  ve; las burbujas y el gráfico de ElevenLabs se redibujan al abrir la suya. Modo NOA agrupado por persona. Listas sin plegar por fecha (v2026.12.08·11, pedido
  del usuario): últimos eventos, devoluciones y tiradas de punta a punta usan `vistaLista(id, cfg)`: filtros arriba (desde/hasta, atajos
  Hoy/Ayer/7/30 días/Todo, chips por tipo con ícono y cantidad, búsqueda sin tildes), una sola tabla o una «Línea de tiempo» (una fila por
  persona o categoría, el tiempo de izquierda a derecha, una marca con ícono por evento; las cartas, con su frente en miniatura, `MAZO`).
  Las miniaturas de cartas también van en las tablas (`mini`).
- Consumo de las APIs: `uso(api, modelo, {in, out, car, seg})` en `api/_datos.js` suma llamadas, tokens, caracteres y
  segundos en `pt:uso` y `pt:usodia:<día>` (campos «api|modelo|dato»). Lo llaman `api/lectura` (tokens de Claude, también la
  corrección), `api/evento` (clasificar), `api/voz` (caracteres; tokens en Gemini) y `api/transcribir` (tokens o segundos).
  Cuenta todo, también al admin. Desde v2026.12.01·16. Lo disponible: `api/admin` lee la cuota de ElevenLabs
  (`/v1/user/subscription`, caracteres usados y límite; `cuotas()`; la clave necesita el permiso «User: Read», o se usa una
  aparte en `ELEVENLABS_READ_KEY`); debajo, `elChart`: caracteres de ElevenLabs acumulados en 30 días (de `usoDia`, modelos `eleven_*`)
  contra la línea del límite del plan; Anthropic, OpenAI y Gemini no informan saldo por API y
  el panel enlaza a sus consolas.
- Tiempos de las lecturas (v2026.12.05·17, pedido del usuario: «hay lecturas que tardan mucho»): `api/lectura` mide cada consulta de punta
  a punta (`tiempo()` en `api/_datos.js` → `pt:lat` y `pt:latdia:<día>`, por modelo: `n`, `ms`, tramos `b0`–`b4` de `LAT_TRAMOS`, `fix`, `err`,
  `out`). La mesa manda el evento `espera` (`rdEspera`/`rdEsperaFin`, desde `rdNext` y `rdNextTwo`): `ms` desde que elegís la carta hasta
  que la lectura se ve, `ia`, `voz` (texto retenido esperando la voz), `pre` (listo, esperando, descartado, nuevo), `dos`, `ult`, `reask`.
  `api/evento` lo guarda aparte en `pt:esperas` (últimas 3000, sin el id ni en `pt:eventos`); también el admin y los dispositivos `mesa-notrack`
  (marcados `adm`), no los navegadores automáticos. Panel, pestaña Consumo de APIs: «Cuánto tardan las lecturas».
- Calidad de las preguntas (v2026.12.08·7, pedido del usuario; auditoría del panel del 08/12): `track` le pone a cada evento de la tirada
  (`TRK_TID`) un id al azar por tirada (`TRK.tid`, nuevo en `tirada`/`nueva_tirada`). `api/evento` lo saca de lo ligado a la persona (`d`
  sin `tid`) y arma `pt:t:<tid>` (hora redondeada, versión, categoría, preguntas, filtros `f_*`, respuestas, `n` cartas, `r<n>` si resonó,
  `fin`, `fb`, abandono `ab/abn/abk/abp/abc/abs`, `ult`) más el índice `pt:tiradas` (últimas 5000); `pt:preguntas`, `pt:respuestas` y
  `pt:reviews` llevan `tid` y `ver`. Cada respuesta lleva `qk` (tipo de pregunta de la mesa: `rdQK` → previa, seguir, aclarar, noa_previa,
  noa_entre, beta) y `qp` (a qué punta apunta: `punta_pregunta` del prompt normal, `RD.pendingP`, `rdPuntaT`). Eventos nuevos: `filtro`
  (`{tipo: fuera|incompleta|futuro}`, desde `rdStart`) y `abandono` (`trkAbandono`: al ocultarse la pestaña o con `immHome`, antes de la
  lectura final; paso, cartas y tipo de pregunta pendiente). `api/admin` devuelve `tiradas` (las últimas 800) y hasta 1500 respuestas.
  Panel: pestaña «Calidad de las preguntas» (`pintarCalidad`: filtro por versión, embudo por tirada, dónde se fueron, tablas por tipo y
  por punta, respuestas que frenan y tiradas de punta a punta).
- Explorar (v2026.12.09·1, pedido del usuario): cada entrada al explorar es una sesión (`EXT`, `extNew`/`extSeen`/`extSend`): cartas
  vistas con su tiempo (la del medio del carrusel o la del detalle, solo con la pestaña visible), veces y si abrió el detalle; categorías;
  búsquedas (término, cantidad de resultados, carta elegida); toques en las secciones del detalle; enlaces seguidos (de, a, `rel` o `sec`
  con la sección). Se manda junta (evento `explorar_fin`) al salir o al ocultarse la pestaña; `api/evento` la guarda aparte en `pt:exp`
  (últimas 3000, sin el id; «Soy yo» no la descuenta) y `api/admin` la devuelve en `exp`. Panel: pestaña «Explorar» (`pintarExp`).
- Dispositivo: `api/evento` saca el sistema del User-Agent (iPhone, iPad, Android, Mac, Windows…; no guarda el UA) en
  `pt:v:<id>.so` y cuenta personas por `dev|so` en `pt:disp`.
- Panel: `/admin.html` (claro, en Inter; temas más repetidos en burbujas, un grupo por categoría (d3-hierarchy 3.1.2 por jsDelivr,
  `temasViz`; la categoría y el tono de cada tema salen de las preguntas guardadas); mapa del mundo con personas por país (jsVectorMap 1.5.3 por jsDelivr; el color de
  cada país lo calcula `mapa()`) y banderas (flag-icons 7.2.3, `flag(código)`) en países, ciudades, personas y preguntas; el embudo se dibuja como embudo, con trapecios y la caída entre pasos; arriba,
  % en celular y el sistema más usado; logos (`logo`, `logoDev`, `logoSO`, `logoIA`: Simple Icons 13.21.0 por jsDelivr pintados con máscara y el color de la marca;
  Windows, celular y compu son íconos propios porque Simple Icons no tiene los de Microsoft); las preguntas de las personas se ven
  desenfocadas (tocar una la muestra; «Mostrar preguntas» las muestra todas); las 10 cartas que más salen con su frente (`top10`, imágenes de `data/mazo.json` por nombre); sección «Consumo de las APIs», con los tokens por día apilados por motor: cada modelo tiene un color fijo en `COL`) (embudo, temas y tonos de las preguntas con filtro por categoría, lugares, origen, cartas que
  más salen y se amplían, días, personas y eventos). Una «persona» es un navegador.

## Correr y probar

```bash
python3 servidor.py 8080 --sin-navegador # http://localhost:8080 (sin funciones de api/)
```

```bash
vercel dev                              # con api/; necesita las claves en el entorno de Vercel
```

No abrir `index.html` con doble clic (`file://`): fallan fetch, wasm y encabezados.

Variables en Vercel: `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `ADMIN_TOKEN` (panel y modo admin), `GITHUB_TOKEN` (publicar el mazo desde el editor), las de Upstash Redis
(`KV_REST_API_URL`/`KV_REST_API_TOKEN`, las agrega Vercel → Storage), opcionales `MODELO_IA`, `VOZ_TONO`, `GEMINI_API_KEY`,
`GEMINI_TTS_MODEL`, `ELEVENLABS_API_KEY` y `ELEVENLABS_MODEL`.
Nunca escribir claves en el repo ni en `index.html`.

## Cuidados

- `index.html` es enorme y tiene líneas muy largas: editá con reemplazos exactos y acotados, nunca
  reescribiendo el archivo entero.
- Si se cambia el contrato de `api/lectura` o `api/voz`, actualizar los dos lados (función y
  `index.html`) en el mismo cambio.
- El texto visible del producto aclara que las lecturas son para reflexionar, no predicciones ni
  diagnósticos; no contradecirlo.
