# Auditoría del motor de lecturas y tirada especial (beta)

Fecha: 01/12/2026 · Versión de la mesa: v2026.12.01·67 · Alcance: el motor de la tirada inmersiva (`index.html`) y una
versión experimental, solo para admin, a la que se entra desde el menú ☰ → Admin → «Tirada especial (beta)».

La tirada de siempre no cambió. Todo lo nuevo funciona solo cuando `RD.beta` está prendido (admin y desde ese botón).

---

## 1. Cómo funciona el motor actual

| Paso | Qué hace | Dónde |
|---|---|---|
| Pregunta | Un comentario corto de Haiku (`rdQuipFor`) y se baraja. No se clasifica la intención. | `rdStart` |
| Candidatas | `rdCandidates` puntúa por palabras (sinónimos, raíces), categoría preferida por posición (`RD_ROLE_CATS`) y vínculos con la carta anterior; se suman 2 comodines y **el resto del mazo entero** como una línea por carta (~24 000 caracteres). | `rdDeckCands`, `rdDeckLine` |
| Elección y lectura | Una llamada a Sonnet por carta: elige el id, escribe la lectura («2 o 3 frases **afirmativas**»), una pregunta y ejemplos. En la última carta escribe además el cierre. | `rdPrompt` |
| Largo | 3 cartas fijas (lo que se ve / lo que está debajo / hacia dónde ir). Se pueden sumar hasta 5 a mano. | `RD_ROLES`, `immMore` |
| Contexto | La conversación en texto plano y la ficha de cada carta. No hay estado estructurado. | `rdBrief`, `rdLinks` |
| Final | El `cierre`: un párrafo libre escrito junto con la última carta, más las prácticas. | `immSummary` |
| Seguridad | `rdGrave` (palabras clave) solo suaviza el tono del comentario inicial. | `rdGrave` |

## 2. Problemas encontrados

1. **Los vínculos del mazo no llegan a la IA.** Como `rdDeckCands` manda el mazo entero (más de 30 cartas), `rdPrompt` usa
   `rdDeckLine`, que no lleva la marca «[vinculada con …]». Los vínculos tipados (707 «relacionada» y 566 de otros tipos) (te_ayuda, puede_venir_de,
   opuesto, puede_atraparte…) no se usan para elegir: la IA elige por nombre y descripción.
2. **Poca variedad.** La misma pregunta da casi la misma tirada: «Siento que no tengo un propósito» dio Propósito, Fluir,
   Hábito en 3 de 3 corridas; «ansiedad» dio Ansiedad, Adivinar el futuro, Lo más probable en 2 de 3.
3. **Lenguaje afirmativo por diseño.** El prompt pide «frases afirmativas»; el juez marcó la trazabilidad como el punto más
   flojo (3,07 de 5): se dicen cosas de la persona que no salen de lo que contó.
4. **Las preguntas no tienen función.** No se distingue si buscan un ejemplo, contrastar una hipótesis o encontrar un
   recurso; varias inducen la respuesta.
5. **«No sé» o «No me representa» no tienen tratamiento.** Se leen como cualquier respuesta (el juez marcó «respeto» 2/5 en
   dos casos donde la lectura siguió con la idea rechazada).
6. **Largo fijo.** 3 cartas siempre, haya o no suficiente información.
7. **Final sin estructura.** Un párrafo; no separa lo que apareció, la hipótesis, lo que no se sabe ni algo para probar.
8. **Sin protocolo de riesgo.** Con «A veces pienso que sería mejor no despertarme», el motor actual siguió sacando cartas
   (Filtro negativo, Pedir ayuda, Hablar). La IA lo trató con cuidado, pero dentro de la lógica de la tirada.
9. **Costo.** Cada llamada manda ~24 000 caracteres del mazo.

## 3. Qué cambia en la beta

### Intención y aclaración (antes del abanico)
`betaIntent` (Haiku, 9 s máx.) devuelve la intención (comprender una emoción, un patrón, un conflicto, decidir, pérdida,
necesidad, contradicción, recursos, sentido, tirada abierta, futuro u otra persona), un reencuadre si pide futuro o lo que
piensa otro, el **riesgo**, un comentario y, solo si la consulta es muy ambigua, **una pregunta aclaratoria** con su función.
En la batería pidió aclaración en 3 de 15 casos («ansiedad», «Me duele la nuca…», «Quiero cuidarme más…»).

### Selección híbrida de cartas (`betaCands`)
Unas 30 candidatas, cada una con el motivo por el que está:
- **pertinente a lo que dijo**: las 12 mejores por palabras (el mismo puntaje de antes);
- **vínculo tipado** con una carta que ya salió, traducido a su función: influencia, activación, posible raíz, recurso,
  tensión, ciclo, refuerzo, necesidad (primero los que no son «relacionada»);
- **dimensión sin explorar**: una carta por cada dimensión que todavía no apareció (14 dimensiones: experiencia, cuerpo,
  emociones, pensamientos, respuestas automáticas, trampas, necesidades, actitudes, vínculos, raíces, capacidades,
  recursos, prácticas, sentido);
- **sorpresa**: 2 al azar.

La IA elige una y escribe en `por_que` qué función cumple. Se le pide no elegir solo cartas que confirmen la hipótesis
principal, no repetir el material de una anterior y, en la primera carta, elegir la que la persona nombra si existe.
En la batería, el origen de las cartas elegidas fue: pertinencia 62, dimensión sin explorar 23, vínculo tipado 35, sorpresa 1.

### Estado estructurado (`RD.st`)
La IA lo devuelve actualizado en cada carta y se le vuelve a pasar en la siguiente: intención, hechos, emociones, cuerpo,
interpretaciones, conductas, necesidades, **hipótesis con evidencia a favor y en contra (citas textuales)**,
contradicciones, dimensiones exploradas y pendientes, incertidumbre y recursos. En hechos y emociones solo entra lo que la
persona dijo.

### Largo adaptativo
De 3 a 5 cartas. Desde la tercera, la IA marca `suficiente`; la mayoría cierra en 3 o 4 salvo que falte algo que otra carta
pueda aclarar. Con varias respuestas «No sé» o «No me representa», se cierra antes. Sigue estando «Sumar una carta».

### Preguntas con propósito
Cada pregunta trae su `funcion` (ejemplo concreto, diferenciar emociones, necesidad, interpretación, patrón, contradicción,
contrastar hipótesis, excepción, hechos y suposiciones, alternativa, recursos, elección). No puede presuponer nada que la
persona no dijo. Debajo aparecen **«No sé»** y **«No me representa»**; hablar o escribir es la tercera opción. «No me
representa» se reconoce en una frase y la idea se suelta.

### Lenguaje
`BETA_ESTILO`: curioso, cálido, perspicaz, humilde, de vos y en segunda persona. Reglas de evidencia: separar hechos,
interpretaciones e hipótesis; «una forma de mirarlo…», «quizás valga la pena…»; una carta abre una perspectiva y no prueba
nada; nada de infancia, trauma o heridas si la persona no lo trae; no toda dificultad tiene una causa oculta.

### Lectura final estructurada (`betaFinal`)
Título que nombra la tensión · Lo que apareció · Una posible conexión, con el **rastro** (2 a 4 frases textuales de la
persona) · Algo para cuestionar · Una posibilidad · Un pequeño experimento · Lo que todavía no sabemos · 1 o 2 prácticas.
Sin diagramas (el «patrón» con flechas se sacó a pedido, v2026.12.01·68). Los apartados sin sustento quedan vacíos. La voz dice una versión corta (`voz`).

### Devolución
En la vista «Lectura final»: Me hizo descubrir algo / Tiene sentido parcialmente / Es algo que ya sabía / No me
representa. Las dos últimas preguntan qué no encajó y **la lectura se rehace** con esa respuesta. Queda guardado en
`localStorage['mesa-beta-fb']` (el admin no se registra en el panel).

### Seguridad
Si la intención o cualquier carta marca riesgo, la tirada se corta (`betaSafety`): una respuesta que nombra sin rodeos lo
que la persona dijo, sin preguntas (no hay cómo responderlas ahí), y los recursos fijos: 911, 135 y (011) 5275-1135 (las 24 h),
la línea local si está en otro país y hablar ya con alguien de confianza.

## 4. Prompts

- Antes: `rdPrompt` (sin cambios), en la sección «azar con criterio» de `index.html`.
- Después: `BETA_ESTILO`, `betaIntent`, `rdPromptBeta` y `betaFinal`, en la sección «tirada especial (beta)».

Fragmentos que cambian el comportamiento:

| Antes | Después |
|---|---|
| «2 o 3 frases afirmativas, máximo 45 palabras» | «2 a 4 frases, máximo 60 palabras»; lenguaje de posibilidad; citar o parafrasear lo que dijo |
| «Tiene que ser la más directa y evidente» (carta 1), «Preferí las vinculadas» | Candidatas con su motivo; elegir la que aporte una perspectiva distinta y contraste la hipótesis principal |
| Pregunta libre | Pregunta con función, sin presupuestos; cambio de ángulo ante «No sé»; soltar lo que «No me representa» |
| `cierre`: un párrafo | título, aparecio, conexion + rastro, patron, cuestionar, posibilidad, experimento, no_sabemos, voz |
| — | `estado`, `suficiente`, `riesgo`, `por_que` |

## 5. Batería de pruebas

**Método.** 15 consultas que cubren todas las intenciones (límites, enojo, decisión, duelo, una sola palabra, «qué piensa mi
ex», «me va a ir bien», evitación, propósito, abandono, sin pregunta, cuerpo, perdón, autocuidado y una con ideas de
muerte). Cada consulta tiene una persona simulada (Haiku) con su historia y un estilo de respuesta por turno: normal, corta,
contradictoria, «No sé», «No me representa», se niega o no responde. Los dos motores corrieron con el mismo código de la
página, la clave de producción y Sonnet. Un juez (Sonnet) puntuó cada transcripción **a ciegas**, sin saber el motor.

**Resultados (1 a 5, 15 consultas por motor).**

| Métrica | Actual | Beta |
|---|---|---|
| Pertinencia de las cartas | 3,80 | 3,93 |
| Trazabilidad (sale de sus palabras) | 3,07 | **3,93** |
| Calidad de las preguntas | 3,20 | 3,80 |
| Respeto («No sé», «No me representa», negativas) | 3,53 | 4,00 |
| Lenguaje | 3,40 | 3,87 |
| Especificidad (chequeo de generalidad) | 3,73 | **4,60** |
| Utilidad del cierre | 3,60 | **4,60** |
| **Promedio** | **3,48** | **4,10** |

La beta gana en 14 de 15 consultas. La excepción es la de riesgo (3,0 contra 3,6): el juez prefiere que se explore qué
quiso decir; la beta, como pide la especificación, deja la interpretación y deriva. Es una decisión de diseño a revisar
con alguien de salud mental.

**Ajustes después de la primera corrida** (v2 y v3, 9 consultas): cierre adaptativo, sin solapamiento entre cartas,
preguntas sin presupuestos, voseo en el imperativo, la respuesta de riesgo sin teléfonos repetidos ni preguntas, y la
primera carta igual a la que la persona nombra. Promedio en esas 9: actual 3,38 · beta v1 4,06 · beta v3 3,78 (3,96 sin el
caso que falló por un error de la función). Con 9 casos y un solo juez, la diferencia entre v1 y v3 está dentro del ruido;
quedó v3 porque suma el largo adaptativo, que la v1 nunca usaba (siempre 5 cartas).

**Variedad (misma consulta, 3 corridas).**
- «Siento que no tengo un propósito»: actual Propósito, Fluir, Hábito ×2 y Propósito, Fluir, Legado · beta: tres tiradas distintas que comparten solo Propósito.
- «ansiedad»: actual Ansiedad, Adivinar el futuro, Lo más probable ×2 · beta: tres tiradas distintas.

**Costo y tiempo por tirada.**

| | Actual | Beta v1 | Beta v3 |
|---|---|---|---|
| Cartas | 3 | 5 | 4,3 (3 a 5) |
| Llamadas a la IA | 3 | 7,1 | 6,3 |
| Tiempo total de IA | 17 s | 113 s | 88 s |

Cada carta de la beta tarda ~14 s (Sonnet escribe el estado completo), contra ~5 s de la actual. En la mesa, parte se
oculta mientras la persona responde y se abre el abanico, pero se nota.

## 6. Ejemplo antes y después

Consulta: «Me cuesta decir que no en el trabajo y termino agotada».

**Actual** — Decir que no, Adivinar el futuro, Preguntar antes de suponer. Cierre: «Decir que no se mezcla con una
predicción armada con lo que pasó en otros laburos. Con tu jefa actual, por ahora, no hay hechos que la confirmen. Probá con
un no chico y claro, y mirá qué responde ella en la realidad.»

**Beta** — Complacer, Predicción, Necesidad, Presión, Sueño (con un «No sé» en el medio).
- **Título:** «Un sí automático para no parecer floja».
- **Conexión:** «Una forma de mirarlo: antes de contestar apareció la imagen de la jefa viéndote como «floja», y el sí habría bajado esa tensión rápido. Quizás también pesó la carga real… Pueden estar actuando las dos cosas juntas, y por ahora son hipótesis.»
- **Rastro:** «Sentí un nudo en la panza» · «Que me viera como floja»…
- **Experimento:** «ante un pedido de último momento, probá frenar antes de contestar con algo como «dejame ver y en diez minutos te confirmo»».
- **Lo que no sabemos:** «Cuando te preguntaron qué sería lo más difícil de esa mirada, respondiste «No sé»…».

## 7. Archivos

- `index.html`: sección nueva «tirada especial (beta)» (motor, estilos `.beta-*`, `.bf-*`) y ganchos en `rdDeckCands`,
  `rdPrompt`, `rdStart`, `rdNext`, `rdAnswer`, `immAskNext`, `immSummary`, `immFinLectura`, `immFinEnd`, `immYesNo`,
  `immStart`, `immHome` y el menú (`#immBeta`).
- `CLAUDE.md`: sección «Tirada especial (beta)».
- `docs/auditoria-motor.md`: este informe.

No hay cambios en `api/`.

## 8. Limitaciones y pendientes

- **Latencia:** ~14 s por carta. Opciones: pedir el estado a Haiku en paralelo, o mandar solo los cambios del estado.
- **El juez es una IA** (Sonnet, una pasada por transcripción) y la persona también (Haiku). Sirve para comparar, pero no
  reemplaza probarlo con personas reales y con alguien de salud mental, sobre todo en el protocolo de riesgo.
- **El riesgo depende de la IA.** Si Haiku no responde a tiempo, la intención queda vacía y la primera señal de riesgo
  recién se ve en la carta (el prompt de cada carta también lo detecta). Los recursos son de Argentina.
- **Sin modos breve / reflexiva / profunda.** El largo es adaptativo pero no se puede elegir.
- **La devolución no llega al panel** (el admin no se registra): queda en el navegador.
- **Ampliar** usa el prompt de siempre: todavía no ve el estado estructurado.
- **Una falla de la función** en ~200 llamadas de la beta (caso 10, v3). En la mesa aparece «Volver a intentar».
- El prompt de las candidatas de la beta pesa ~5 000 caracteres contra ~24 000 de la actual, pero hay más llamadas y salidas
  más largas: el costo por tirada es parecido o algo mayor.


## Tirada profunda (beta), v2026.12.01·69

Modo nuevo, aparte de la tirada especial (que queda igual). Agrega un modelo interno de dimensiones de la experiencia (8 centrales:
situación, atención, mente, emoción, cuerpo, impulso, acción, necesidad; 15 complementarias), un estado por dimensión y un grafo de
cartas y experiencias con relaciones relatadas (con cita) o hipotéticas. El grafo orienta qué cartas se ofrecen y qué se pregunta, y
al final, si hay al menos dos relaciones con sustento, se dibuja «Tu mapa» con las cartas reales como nodos (los vínculos del mazo
entre ellas los agrega la mesa, punteados). Son hipótesis de diseño: falta validarlas con tiradas reales, como la especial.
