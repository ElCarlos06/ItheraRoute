# Especificaciones y Contenido Técnico para Artículo IEEE (5–6 Páginas, Doble Columna) — ItheraRoute

> **Propósito de este documento:** Servir simultáneamente como **(A) Guía de especificaciones ejecutables para otro agente** encargado de maquetar y generar el artículo técnico final en formato IEEE de doble columna (5 a 6 páginas en LaTeX `IEEEtran`, Typst o DOCX/PDF), y **(B) Documento base completo en Markdown** con todas las secciones obligatorias de la rúbrica, fundamentación matemática, marco teórico, arquitectura, pseudocódigo, resultados estadísticos verificados directamente desde `benchmarks/results.json` y `benchmarks/summary.csv`, y discusión crítica.

---

## Parte A: Especificaciones de Maquetación y Reglas para el Agente Generador

### A.1 Formato y Extensión Obligatorios
- **Estilo:** Artículo académico a **dos columnas**, estilo **IEEE Conference** (`\documentclass[conference]{IEEEtran}` en LaTeX, o plantilla equivalente de dos columnas con márgenes estrechos, tipografía Times/Computer Modern 9–10 pt y encabezados numerados en romanos: `I.`, `II.`, `III.`...).
- **Extensión estricta:** **5 a 6 páginas totales** (incluyendo figuras, tablas, capturas de la interfaz y referencias bibliográficas).
  - *Presupuesto sugerido de espacio:*
    - Título, Autores, Resumen y Palabras Clave + `I. Introducción y Planteamiento del Problema` + `II. Objetivos`: ~1.0 página.
    - `III. Marco Teórico` (algoritmos, $g/h/f$, complejidad, revisión bibliográfica): ~1.2 páginas.
    - `IV. Metodología` (arquitectura desacoplada, estructuras de datos, pseudocódigo de `Pirate-A*`, protocolo de medición): ~1.1 páginas.
    - `V. Experimentos y Resultados` (4 niveles + caso infactible, tabla $\mu \pm \sigma$ de 15 semillas, 4 gráficas PNG existentes + 2–3 capturas de GUI, análisis de escalabilidad): ~1.5 páginas.
    - `VI. Conclusiones y Trabajo Futuro` + `Referencias`: ~0.7–1.0 páginas.
- **Idioma:** Español técnico formal (manteniendo términos estándar como *Bitmask*, *Pathmax*, *Orienteering Problem*, *Fractional Knapsack*, *Breadth-First Search*, *Uniform Cost Search*).

### A.2 Recursos Visuales: Inventario y Plan de Ubicación en el Artículo

**Estado:** las 7 imágenes ya existen en `docs/figures/` (4 gráficas regeneradas con la corrida final + 3 capturas reales de la GUI). No hay que generar nada más.

| Fig. | Archivo | Sección donde va | Posición exacta | Formato | Qué debe decir el texto que la cita |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **1** | `05_gui_exploration.png` | **IV. Metodología → IV.2 Arquitectura desacoplada** | Al final de IV.2, tras describir las capas motor/UI | `figure*` (ancho completo, parte superior de página) | Evidencia de la interfaz y de la traza de exploración: colores frontera/expandido/podado, inspector g-h-f, métricas |
| **2a/2b** | `01_nodes_expanded_by_difficulty.png` + `02_search_time_by_difficulty.png` | **V. Resultados → V.2** | Inmediatamente después de la tabla de 4 niveles | Una `figure*` con dos subfiguras lado a lado | (a) nodos separan a los algoritmos; (b) tiempos todos < 1 ms: no hay ganador claro en reloj |
| **3** | `03_solution_quality_optimality.png` | **V. Resultados → V.2** | Tras la Fig. 2, al comentar `Greedy` | Una columna (o `figure*` si hay espacio) | Calidad: Greedy 0–33 % óptimo; el resto 100 % |
| **4** | `07_gui_infeasible.png` | **V. Resultados → V.2** | Tras el párrafo del Caso Sin Solución | **Recortar** (mapa + banner + métricas), una columna | `Pirate-A*` descarta la raíz con 0 expansiones |
| **5** | `04_scalability_vs_tmax.png` | **V. Resultados → V.3 Escalabilidad** | Al final de V.3 | `figure*` (ancho completo) | Crecimiento de nodos y tiempo con $T_{\max}$ (eje log) |
| **6** | `06_gui_optimal_comparison.png` | **V. Resultados → V.4 Capturas de la interfaz** | Último elemento visual de V, antes de las Conclusiones | `figure*` | Ruta final numerada, métricas separadas (algoritmo vs animación) y tabla de los 6 algoritmos |

**Reglas de maquetación**
- Las capturas miden ~1700×1000 px: en una columna (8.8 cm) el texto sería ilegible. Usar `figure*` para las Figs. 1, 5 y 6, y **recortar** la Fig. 4 (`07_gui_infeasible.png`, y opcionalmente la Fig. 6 a mapa + panel derecho).
- Citar cada figura en el texto **antes** de que aparezca (`Fig. 1`, `Fig. 2`...), en orden numérico.
- **Presupuesto de páginas:** Figs. 1, 5 y 6 ocupan ~1/3 de página cada una. Si el total excede 6 páginas, recortar en este orden: (1) quitar la Fig. 3 (su contenido ya está en la tabla), (2) pasar la Fig. 6 a una columna recortada, (3) reducir la Fig. 2 a solo 2a. **Nunca** eliminar las Figs. 1, 4, 5 ni 6: son las que prueban la rúbrica (GUI, caso sin solución, escalabilidad, métricas separadas).
- Pie de las Figs. 1, 4 y 6: aclarar que los tiempos de la GUI son de una ejecución en frío y no son comparables con las medianas del benchmark.


### A.3 Reglas de Consistencia Numérica (Muy Importante)
- **Usar exclusivamente los datos de `benchmarks/results.json` y `benchmarks/summary.csv`** (generados por `scripts/runBenchmarks.ts` sobre 15 semillas fijas `101..115`).
- **Advertencia sobre `docs/ARTICULO_TECNICO.md`:** El borrador previo en `docs/ARTICULO_TECNICO.md` contiene tiempos en ms desactualizados respecto a `benchmarks/results.json` y `docs/figures/02_search_time_by_difficulty.png`, y omite *Palabras Clave*, *Objetivos* desglosados, *Marco Teórico* completo y *Capturas de GUI*. **No copiar las cifras de tiempo de `ARTICULO_TECNICO.md`; utilizar las tablas de la Parte B de este documento.**
- **Corrida final ya aplicada:** `benchmarks/results.json`, `summary.csv` y las 4 gráficas se regeneraron con *warmup* JIT y mediana de 5 repeticiones. Las tablas de la Parte B ya usan esos valores (nodos, cofres, podados y $b^*$ no cambiaron respecto a la corrida anterior por ser deterministas; los **tiempos sí cambiaron** y con ellos la conclusión de reloj). Si se vuelve a ejecutar `npm run benchmark`, regenerar también las gráficas (`py scripts/generate_charts.py`) y volver a copiar la tabla.

### A.4 Checklist de Verificación para el Agente
- [ ] Formato a dos columnas, 5 a 6 páginas exactas (sin páginas huérfanas con 3 líneas).
- [ ] Incluye Título, Resumen y Palabras Clave.
- [ ] Incluye Introducción + Planteamiento del Problema + Formalización Matemática completa.
- [ ] Incluye Objetivo General y Objetivos Específicos claros y medibles.
- [ ] Incluye Marco Teórico: explicación de $g(n)$, $h(n)$, $f(n)$, análisis de los 6 algoritmos, garantías de optimalidad/completitud, complejidad en tiempo y memoria, justificación de `Pirate-A*` y breve revisión de literatura/industria.
- [ ] Incluye Metodología: estructuras de datos (`MinHeap`, bitmask, tabla de dominancia, matriz Floyd-Warshall), pseudocódigo de `Pirate-A*`, arquitectura desacoplada (`src/engine/` vs UI React/Canvas) y protocolo de medición (separación búsqueda pura vs animación).
- [ ] Incluye Experimentos y Resultados: 4 niveles crecientes + caso infactible, 15 semillas fijas (`101..115`), tabla con $\mu \pm \sigma$ (tiempo, nodos expandidos, costo/cofres, $b^*$, optimalidad), 4 gráficas, escalabilidad vs $T_{\max}$ y capturas de la GUI funcionando.
- [ ] Incluye Conclusiones y Trabajo Futuro: discusión honesta de cuándo conviene cada algoritmo, limitaciones experimentales (resolución sub-milisegundo tras *warmup*/mediana, entorno estático, tope de expansiones) y mejoras futuras.

---

## Parte B: Contenido Técnico Completo del Artículo (Base en Markdown)

# ItheraRoute: Optimización de Rutas de Recolección con Restricciones de Tiempo en Entornos Videojuego mediante Búsqueda Heurística Admisible (`Pirate-A*`)

---

## Resumen (Abstract)

En escenarios competitivos tipo *Battle Royale* —particularmente durante el evento del *Token Pirata* de Fortnite—, un jugador debe planificar una ruta de saqueo desde su punto de aterrizaje para maximizar la cantidad de cofres recolectados antes de que el cierre de la tormenta ($T_{\max}$) vuelva letal el desplazamiento. Este problema combina selección de subconjuntos y ruteo sobre grafos ponderados con costos heterogéneos por terreno, resultando en una variante NP-dura del *Orienteering Problem* donde la búsqueda exhaustiva crece exponencialmente con la ventana temporal.

En este trabajo se formaliza matemáticamente el problema como una búsqueda de costo mínimo sobre el espacio de estados $(v, M, t)$ mediante una transformación exacta de **costo de oportunidad no negativo** basada en la tasa máxima de recolección $\rho_{\max}$. Se diseña y propone **`Pirate-A*`**, una variante informada de A\* que incorpora: (1) una heurística demostrablemente admisible basada en el problema de la mochila fraccional con cota inferior de entrada mínima ($h_{\text{pirate}}$), (2) corrección de monotonicidad mediante *Pathmax*, (3) poda por dominancia exacta de tiempo en estados $(v, M)$ y (4) poda por cota superior incumbente y factibilidad de cuota ($K_{\min}$).

El sistema se implementó con una arquitectura estrictamente desacoplada entre el motor algorítmico puro en TypeScript y una interfaz gráfica interactiva en React y HTML5 Canvas que mide por separado el tiempo puro de búsqueda y el tiempo de animación visual. Las pruebas reproducibles sobre un grafo calibrado de 18 puntos de interés (POIs) en cuatro niveles de dificultad crecientes ($T_{\max} \in [95\text{s}, 280\text{s}]$, 15 semillas deterministas con *Mulberry32*), un caso infactible y un barrido de escalabilidad hasta $T_{\max} = 300\text{s}$ demuestran que **`Pirate-A*` alcanza el 100 % de optimalidad global**, reduciendo las expansiones de nodos en **67.6 % frente a A\* Base**, **82.7 % frente a UCS**, **92.9 % frente a BFS** y **93.6 % frente a DFS** en el nivel extremo, y hasta **71.9 % menos expansiones que A\* Base** en $T_{\max} = 300\text{s}$. En tiempo de reloj, tras calentamiento JIT y mediana de 5 repeticiones, todos los algoritmos resuelven en menos de 1 ms, por lo que la ventaja de `Pirate-A*` se manifiesta en nodos expandidos y tamaño de frontera (−68.5 % frente a A\* Base), no en milisegundos.

### Palabras Clave
Búsqueda heurística, algoritmo A\*, heurística admisible, mochila fraccional, *Pathmax*, *Orienteering Problem*, optimización de rutas, visualización interactiva.

---

## I. Introducción y Planteamiento del Problema

### I.1 Contexto Real del Problema
En los videojuegos *Battle Royale* modernos, la fase inicial de partida (*early-game*) exige tomar decisiones rápidas de planificación espacial bajo incertidumbre y presupuesto temporal estricto. Durante el evento temporal del *Token Pirata* en Fortnite Battle Royale, la distribución de cofres a lo largo de los distintos Puntos de Interés (POIs) de la isla es altamente asimétrica (desde 6 cofres en *North Islet* hasta 40 en *Lantern Landing* o 35 en *Friendship Villa*), y cada ubicación exige un tiempo de saqueo proporcional al volumen de botín. Al mismo tiempo, la isla presenta tres tipos de tránsito con velocidades diferenciadas: carreteras y puentes ($\alpha_{\text{road}} = 0.85\times$), terreno abierto ($\alpha_{\text{land}} = 1.00\times$) y cruces acuáticos ($\alpha_{\text{water}} = 1.48\times$), todo ello acotado por un temporizador global $T_{\max}$ antes del cierre de la tormenta.

### I.2 Limitaciones de los Métodos Básicos
Resolver esta planificación mediante métodos de búsqueda elementales presenta serias deficiencias:
- **Búsqueda no informada por niveles o profundidad (`BFS`, `DFS`):** Al ignorar la magnitud de las recompensas y el potencial restante, exploran de forma ciega todas las combinaciones factibles dentro de $T_{\max}$, sufriendo una explosión combinatoria en cuanto la ventana temporal permite visitar 6 o más POIs.
- **Búsqueda de costo uniforme (`UCS`):** Aun guiada por el costo acumulado $g(n)$, carece de estimación hacia adelante ($h(n)=0$), por lo que expande cientos de estados intermedios prometedores en apariencia pero incapaces de igualar a la ruta óptima.
- **Búsqueda voraz (`Greedy Best-First Search`):** Expande rápidamente hacia los POIs con mayor densidad local o heurística inmediata, pero sacrifica completitud de optimalidad, quedando atrapada en óptimos locales y perdiendo decenas de cofres en escenarios medianos y difíciles.
- **A\* con heurística aditiva simple ($h_{\text{base}}$):** Sumar todos los cofres individualmente alcanzables ignora que visitar cada POI consume tiempo de viaje y saqueo acumulado, generando cotas holgadas que limitan la poda.

### I.3 Definición Matemática del Problema
Sea $G = (V, E)$ un grafo no dirigido y ponderado extraído y calibrado sobre el mapa real del evento (18 POIs, dimensiones $1470 \times 821$ px):
- **Vértices ($V$):** Conjunto de $N \le 18$ POIs. Cada vértice $v \in V$ posee coordenadas normalizadas $(x_v, y_v) \in [0, 1]^2$, recompensa entera $w(v) \in \mathbb{Z}^+$ (cofres/tokens) y tiempo de saqueo $\tau_{\text{loot}}(v) \in \mathbb{R}^+$.
- **Aristas ($E$):** Conexiones navegables $e = (u, v) \in E$, con tiempo de viaje:
  $$t(u, v) = \max\!\left(4,\; \operatorname{round}\!\left(118 \cdot \alpha_{\text{terrain}}(e) \cdot \sqrt{((x_u - x_v) \cdot A)^2 + (y_u - y_v)^2}\right)\right)$$
  donde $A = 1470/821 \approx 1.7905$ corrige la relación de aspecto y $\alpha_{\text{terrain}} \in \{0.85, 1.00, 1.48\}$.

**Formalización como Espacio de Estados:**
1. **Espacio de estados ($\mathcal{S}$):** Todo estado se representa mediante la tupla $s = (v, M, t)$ o el estado terminal abstracto `GOAL`, donde $v \in V$ es el POI actual, $M \subseteq V$ es la máscara de bits de POIs ya saqueados, y $t \in [0, T_{\max}]$ es el tiempo transcurrido. La recompensa acumulada es $R(M) = \sum_{u \in M} w(u)$.
2. **Estado inicial ($s_0$):** Dado un punto de caída $v_{\text{start}} \in V$, $s_0 = (v_{\text{start}}, \{v_{\text{start}}\}, \tau_{\text{loot}}(v_{\text{start}}))$, válido si $\tau_{\text{loot}}(v_{\text{start}}) \le T_{\max}$.
3. **Acciones ($A(s)$) y función de transición ($T(s, a)$):**
   - *Moverse a un vecino adyacente $u \in \mathcal{N}(v)$:* Si $u \notin M$, entonces $\Delta t = t(v, u) + \tau_{\text{loot}}(u)$, $\Delta w = w(u)$ y $M' = M \cup \{u\}$. Si $u \in M$ (tránsito por nodo ya saqueado, prohibiendo retrocesos triviales de 2 ciclos inmediatos sin ganancia), $\Delta t = t(v, u)$, $\Delta w = 0$ y $M' = M$.
   - *Extraerse (`EXTRACT`):* Disponible cuando $R(M) \ge K_{\min}$ (siendo $K_{\min} \ge 0$ una cuota mínima opcional; $K_{\min} = 0$ para maximización pura). Lleva al estado terminal `GOAL`.
4. **Restricciones:** Toda transición debe satisfacer la cota de tormenta $t + \Delta t \le T_{\max}$, y toda ruta solución debe cumplir $R(M) \ge K_{\min}$.
5. **Función de costo de paso y equivalencia a maximización:** Sea la tasa máxima de recolección del escenario (usando tiempos mínimos $t_{\text{sp}}(u,v)$ precomputados por Floyd-Warshall):
   $$\rho_{\max} = \frac{\lceil 1000 \cdot r_{\max} \rceil}{1000} + 0.001, \quad r_{\max} = \max\!\left(\max_{u \neq v} \frac{w(v)}{t_{\text{sp}}(u, v) + \tau_{\text{loot}}(v)},\; \max_{v \in V} \frac{w(v)}{\tau_{\text{loot}}(v)},\; 0.01\right)$$
   El costo de oportunidad por paso es:
   $$c(s, a, s') = \begin{cases} \rho_{\max} \cdot \Delta t - \Delta w + \varepsilon \cdot \Delta t & \text{si } a = \text{MOVE}(u) \\ \rho_{\max} \cdot (T_{\max} - t) & \text{si } a = \text{EXTRACT} \end{cases}$$
   con $\varepsilon = 10^{-4}$. Dado que $\rho_{\max} > \Delta w / \Delta t$ para toda transición, $c(s, a, s') > 0$ (estrictamente positivo). Cualquier ruta completa que alcance `GOAL` en tiempo $t_f \le T_{\max}$ con $R_{\text{total}}$ cofres acumula un costo total:
   $$g(\text{GOAL}) = \rho_{\max} \cdot T_{\max} - R_{\text{total}} + \varepsilon \cdot t_f$$
   Como $\rho_{\max} \cdot T_{\max}$ es constante por escenario, minimizar $g(\text{GOAL})$ equivale exactamente a **maximizar los cofres recolectados** desempatando a favor del menor tiempo utilizado $t_f$.

### I.4 Aporte Exacto del Trabajo
Este trabajo aporta: (i) la reducción exacta de un problema de maximización con horizonte temporal a búsqueda de costo mínimo no negativo compatible con `UCS` y `A*`; (ii) el algoritmo **`Pirate-A*`** con la heurística admisible $h_{\text{pirate}}$ basada en mochila fraccional y cota inferior de entrada mínima, fortalecida con *Pathmax*, dominancia de tiempo y podas por cota superior; (iii) una plataforma interactiva desacoplada que separa tiempos reales de algoritmo y animación; y (iv) una evaluación estadística reproducible con 15 semillas y barrido de escalabilidad.

---

## II. Objetivos

### II.1 Objetivo General
Diseñar, formalizar matemáticamente, implementar y evaluar empíricamente un algoritmo de búsqueda heurística admisible (`Pirate-A*`) para resolver el problema de recolección óptima de cofres bajo restricción temporal de tormenta en un grafo calibrado sobre el mapa de Fortnite, contrastándolo frente a cinco algoritmos clásicos en una interfaz gráfica interactiva desacoplada.

### II.2 Objetivos Específicos (Medibles)
1. **Formalización unificada:** Modelar matemáticamente el espacio de estados $(v, M, t)$, las transiciones por terreno y la transformación de costo de oportunidad $\rho_{\max}$ garantizando costos estrictamente positivos ($c > 0$) y equivalencia exacta con la maximización de cofres.
2. **Propuesta heurística y demostración teórica:** Diseñar la heurística $h_{\text{pirate}}(s)$ demostrando formalmente su admisibilidad ($h_{\text{base}}(s) \le h_{\text{pirate}}(s) \le h^*(s)$) e integrarla con *Pathmax* y podas de dominancia e incumbente en `Pirate-A*`.
3. **Evaluación experimental reproducible:** Comparar `Pirate-A*` contra `BFS`, `DFS`, `UCS`, `Greedy` y `A* Base` en 4 niveles de dificultad crecientes (8 a 18 POIs, $T_{\max} \in [95\text{s}, 280\text{s}]$) con 15 semillas fijas (`101..115`), más 1 caso sin solución y un barrido de escalabilidad hasta $T_{\max} = 300\text{s}$, buscando reducir en al menos 50 % los nodos expandidos frente a `A* Base` en instancias complejas manteniendo el 100 % de optimalidad.
4. **Interfaz gráfica desacoplada:** Construir una aplicación web interactiva que permita configurar parámetros sin editar código, visualizar paso a paso estados en frontera, expandidos, descartados y ruta final, y medir por separado el tiempo puro de búsqueda (ms) y el tiempo de animación (s).

---

## III. Marco Teórico

### III.1 Fundamentos de Búsqueda Heurística: $g(n)$, $h(n)$ y $f(n)$
En la búsqueda sobre grafos de estado (Russell y Norvig), cada nodo de búsqueda $n$ se evalúa mediante:
- **$g(n)$:** Costo real acumulado desde el estado inicial $s_0$ hasta $n$.
- **$h(n)$:** Función heurística que estima el costo mínimo restante desde $n$ hasta el estado meta `GOAL`. Una heurística es **admisible** si nunca sobreestima el costo óptimo real restante ($0 \le h(n) \le h^*(n)$), y es **consistente (monótona)** si cumple la desigualdad triangular $h(n) \le c(n, a, n') + h(n')$ para toda transición.
- **$f(n) = g(n) + h(n)$:** Estimación del costo total de la mejor solución que pasa por $n$.

### III.2 Algoritmos Comparados y Análisis de Complejidad

Sea $b$ el factor de ramificación promedio del árbol de búsqueda, $d$ la profundidad de la solución óptima, $m$ la profundidad máxima permitida por $T_{\max}$, $C^*$ el costo óptimo y $\epsilon_{\min} > 0$ el mínimo costo de transición positiva. En nuestro problema (grafo finito acotado por $T_{\max} < \infty$ y $N \le 18$), el árbol de búsqueda es finito, aunque su tamaño crece exponencialmente con $T_{\max}$.

| Algoritmo | Función de Prioridad / Estructura | Completitud | Garantía de Optimalidad | Complejidad Temporal | Complejidad Espacial |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **BFS** | Cola FIFO (por profundidad) | Sí (en espacio finito) | Solo si explora todo el árbol finito o costos uniformes | $O(b^{m+1})$ | $O(b^{m+1})$ |
| **DFS** | Pila LIFO (en profundidad) | Sí (espacio finito acotado por $T_{\max}$ y dominancia) | Solo si agota todo el espacio de estados factible | $O(b^m)$ | $O(b \cdot m)$ (sin tabla cerrada); $O(|S|)$ con dominancia |
| **UCS** | `MinHeap` por $f(n) = g(n)$ ($h=0$) | Sí ($c > 0$) | **Sí** (siempre que $c(s,a,s') \ge \epsilon_{\min} > 0$) | $O\!\left(b^{1 + \lfloor C^* / \epsilon_{\min} \rfloor}\right)$ | $O\!\left(b^{1 + \lfloor C^* / \epsilon_{\min} \rfloor}\right)$ |
| **Greedy** | `MinHeap` por $h_{\text{pirate}}(n) - 0.5\cdot R(n)$ | Parcial (puede quedar en callejón sin cuota $K_{\min}$) | **No** (se guía solo por ganancia local/heurística) | $O(b^m)$ peor caso; $O(m)$ típico | $O(b^m)$ peor caso |
| **A\* Base** | `MinHeap` por $f(n) = g(n) + h_{\text{base}}(n)$ | Sí | **Sí** (porque $h_{\text{base}}$ es admisible) | Exponencial en error heurístico; menor que UCS | $O(\text{estados generados})$ |
| **Pirate-A\*** | `MinHeap` por $f(n) = \max(f_{\text{padre}}, g(n)+h_{\text{pirate}}(n))$ | Sí | **Sí** ($h_{\text{pirate}}$ admisible + *Pathmax* + dominancia segura) | Exponencial reducida por cota de mochila y poda | $O(\text{estados no podados})$ |

*Nota importante sobre BFS y DFS en este dominio:* En búsquedas clásicas de camino más corto hasta el primer `GOAL`, BFS/DFS no son óptimos con pesos heterogéneos. En nuestra implementación, dado que `EXTRACT` no detiene BFS/DFS sino que estos recorren todo el subárbol factible dentro de $T_{\max}$ conservando la mejor solución incumbente encontrada, logran el óptimo siempre que no alcancen el límite de seguridad de $60{,}000$ expansiones, pero a costa de expandir órdenes de magnitud más nodos que `Pirate-A*`.

### III.3 Justificación de `Pirate-A*` y Propiedades Teóricas
Para cualquier estado $s = (v, M, t)$ con tiempo remanente $T_{\text{rem}} = T_{\max} - t$, el costo restante óptimo satisface $h^*(s) = \rho_{\max} \cdot T_{\text{rem}} - R^*(s) + \varepsilon \cdot \Delta t^*$, donde $R^*(s)$ es el máximo número de cofres adicionales alcanzables. Cualquier cota superior válida $U(s) \ge R^*(s)$ induce una heurística admisible $h(s) = \max(0, \rho_{\max} \cdot T_{\text{rem}} - U(s))$.

- **Heurística Base ($h_{\text{base}}$):** Define $\mathcal{R}(s) = \{u \notin M : t_{\text{sp}}(v, u) + \tau_{\text{loot}}(u) \le T_{\text{rem}}\}$ y $U_{\text{base}}(s) = \min\!\big(\sum_{u \in \mathcal{R}(s)} w(u),\; \rho_{\max} \cdot T_{\text{rem}}\big)$. Es admisible pero muy optimista al sumar todos los nodos alcanzables sin restricción de capacidad conjunta.
- **Heurística Propuesta ($h_{\text{pirate}}$):** Todo nodo candidato $u \in \mathcal{R}(s)$ que forme parte de una ruta futura debe ser accedido desde $v$ o desde algún otro candidato $x \in \mathcal{R}(s) \setminus \{u\}$, y además ser saqueado. Su costo temporal mínimo inevitable es:
  $$\underline{c}(u \mid v, M) = \min_{x \in \{v\} \cup (\mathcal{R}(s) \setminus \{u\})} t_{\text{sp}}(x, u) + \tau_{\text{loot}}(u)$$
  Cualquier subconjunto factible $S \subseteq \mathcal{R}(s)$ cumple $\sum_{u \in S} \underline{c}(u \mid v, M) \le T_{\text{rem}}$. Por tanto, el óptimo de la relajación continua (**Mochila Fraccional** con capacidad $T_{\text{rem}}$, valores $w(u)$ y pesos $\underline{c}(u \mid v, M)$, resuelta vorazmente por densidad $w(u)/\underline{c}(u)$) da $U_{\text{frac}}(s) \ge R^*(s)$. Al ser los cofres enteros, $U_{\text{pirate}}(s) = \lfloor U_{\text{frac}}(s) \rfloor$ sigue siendo cota superior válida y cumple:
  $$R^*(s) \le U_{\text{pirate}}(s) \le U_{\text{base}}(s) \implies h_{\text{base}}(s) \le h_{\text{pirate}}(s) \le h^*(s)$$
  Por el teorema clásico de dominancia heurística de A\*, **`Pirate-A*` nunca expande más estados esenciales que `A* Base`** (salvo posibles empates en $f$) y mantiene 100 % de optimalidad.
- **Corrección *Pathmax*:** Dado que $\mathcal{R}(s)$ y el truncamiento entero $\lfloor \cdot \rfloor$ pueden producir ligeras caídas locales de $f$ entre padre e hijo, `Pirate-A*` aplica $f(s') = \max(f(s), g(s') + h_{\text{pirate}}(s'))$, preservando admisibilidad y garantizando monotonicidad de $f$ en toda rama.
- **Podas exactas:** (1) *Dominancia de tiempo*: para un mismo par $(v, M)$, si un camino llega en tiempo $t_2 \ge t_1$, queda estrictamente dominado. (2) *Poda por cota superior e incumbente*: si $R(M) + U_{\text{pirate}}(s) < \max(K_{\min}, R_{\text{best}})$, la rama no puede alcanzar la cuota ni superar la mejor solución factible ya vista y se descarta de inmediato.

### III.4 Breve Revisión de Literatura e Industria
El problema formulado corresponde a una variante del **Orienteering Problem (OP)** introducido por Tsiligirides (1984) y formalizado como NP-duro por Golden et al. (1987), ampliamente estudiado en logística de visitas turísticas (*Tourist Trip Design Problem*), inspección autónoma de drones con batería limitada y recolección de recompensas con ventana temporal (*Prize-Collecting Traveling Salesman*). En la literatura de algoritmos exactos para OP y *Team Orienteering* (Vansteenwegen et al., 2011), los métodos más eficaces combinan programación dinámica sobre estados $(v, M)$ con cotas superiores de relajación lineal o mochila (*Branch-and-Bound* / A\* con cotas de mochila). En la industria de videojuegos, los planificadores de agentes e IA táctica suelen combinar grafos de navegación (*Waypoints/NavMesh*) con heurísticas A\* ponderadas por terreno o planificadores utilitarios; `Pirate-A*` traslada las cotas exactas de mochila fraccional del campo de investigación operativa al dominio interactivo de rutas en videojuegos.

---

## IV. Metodología

### IV.1 Estructuras de Datos Utilizadas
1. **Cola de prioridad binaria (`MinHeap<SearchNode>` en `src/engine/priorityQueue.ts`):** Implementada sobre arreglo contiguo con operaciones `push` y `pop` en $O(\log n)$, ordenada por $(f, \text{isGoal}, -\text{chests}, h)$ para priorizar nodos `GOAL` ante empates exactos.
2. **Codificación compacta de estados (*Bitmask*):** El conjunto de POIs saqueados $M$ se almacena como entero de 32 bits (`visitedMask`), permitiendo pruebas de pertenencia `(M & (1 << u)) !== 0` y uniones `M | (1 << u)` en $O(1)$.
3. **Tablas hash de dominancia (`Map<number, number>`):** Tanto `bestTimeForState` (en generación) como `closedBestTime` (en expansión) indexan estados mediante clave entera única `key = M * 32 + nodeIdx`, descartando estados dominados en $O(1)$ amortizado.
4. **Matriz de distancias mínimas (`shortestTravel`):** Precomputada mediante Floyd-Warshall en $O(|V|^3)$ al construir el contexto del grafo (`buildGraphContext`), tomando $< 0.02\text{ ms}$ para $|V| \le 18$.
5. **Registro acotado de traza (`TraceEvent[]`):** Lista de eventos (`enqueue`, `expand`, `prune`, `goal`) con límite `maxTraceEvents = 20000` (el evento `goal` se registra siempre) únicamente activa cuando la UI solicita animación.

### IV.2 Arquitectura Desacoplada (Motor vs. Interfaz)
La aplicación sigue una separación estricta de responsabilidades para evitar mezclar lógica de búsqueda con renderizado:
- **Capa de Dominio y Algoritmos (`src/engine/`):** `types.ts` (contratos de datos), `priorityQueue.ts` (`MinHeap`), `heuristics.ts` (`buildGraphContext`, `heuristicBase`, `heuristicPirate`), `scenarios.ts` (5 escenarios calibrados + PRNG `mulberry32` + `perturbScenario`) y `searchAlgorithms.ts` (`runSearch`, `computeEffectiveBranchingFactor`). Ningún archivo en `src/engine/` importa React ni APIs del DOM.
- **Capa de Presentación (`src/App.tsx`, `src/components/MapCanvas.tsx`):** `App.tsx` invoca a `runSearch(activeScenario, selectedAlgo, options)` como función pura, controla la reproducción paso a paso sobre `result.trace` y renderiza métricas/tablas; `MapCanvas.tsx` dibuja en HTML5 Canvas ($1470 \times 821$) el mapa base, aristas ponderadas por terreno y estados visuales a partir de `currentStepIdx`.

> **[FIGURA 1 — insertar aquí]** `05_gui_exploration.png` (figure* a todo el ancho, al final de IV.2). Pie: "Animación de la exploración de Pirate-A* en el escenario Difícil (paso 22/64): frontera en cian, expandidos en ámbar, podados en rojo, inspector con g, h, f y panel de métricas." Esta figura ilustra cómo se desacopla el motor (traza) de la interfaz.

### IV.3 Pseudocódigo de `Pirate-A*`

```text
Algoritmo Pirate-A*(G = (V, E), v_start, T_max, K_min):
  Precomputar t_sp[u, v] con Floyd-Warshall, rho_max y eps <- 1e-4
  Si lootTime[v_start] > T_max entonces retornar SIN_SOLUCION
  s0 <- (v = v_start, M = {v_start}, t = lootTime[v_start], chests = w[v_start])
  (h0, U0) <- HeuristicaPirate(v_start, M, T_max - s0.t)
  Si s0.chests + U0 < K_min entonces retornar SIN_SOLUCION   // Poda raíz instantánea

  PQ <- MinHeap ordenado por (f, isGoal, -chests, h)
  BestTime[(v_start, {v_start})] <- s0.t
  ClosedBestTime <- Mapa vacío
  R_best <- -1
  g0 <- rho_max * s0.t - s0.chests + eps * s0.t
  PQ.push((s0, g = g0, h = h0, f = g0 + h0))

  Mientras PQ no esté vacía:
    s <- PQ.pop()
    Si s.isGoal entonces retornar reconstruirRuta(s)   // Óptimo global confirmado
    Si nodosExpandidos >= maxExpansions entonces romper
    Si ClosedBestTime[(s.v, s.M)] <= s.t entonces continuar   // Dominancia cerrada
    ClosedBestTime[(s.v, s.M)] <- s.t
    nodosExpandidos <- nodosExpandidos + 1

    // Acción 1: EXTRACT (finalizar ruta antes de T_max)
    Si s.chests >= K_min entonces:
      R_best <- max(R_best, s.chests)
      g_goal <- rho_max * T_max - s.chests + eps * s.t
      PQ.push(EstadoGoal(s, g = g_goal, h = 0, f = g_goal))

    // Acción 2: Desplazamiento a vecinos adyacentes
    Para cada arista (s.v, u) en Adj[s.v]:
      Si u in s.M y u == s.parent.v entonces continuar   // Evita 2-ciclo inmediato
      dt <- t(s.v, u) + (0 si u in s.M sino lootTime[u])
      t' <- s.t + dt
      Si t' > T_max entonces PODAR (tormenta) y continuar
      M' <- s.M U {u}
      Si BestTime[(u, M')] <= t' entonces PODAR (dominancia) y continuar
      BestTime[(u, M')] <- t'

      chests' <- s.chests + (0 si u in s.M sino w[u])
      (h', U') <- HeuristicaPirate(u, M', T_max - t')
      Si chests' + U' < K_min o (R_best >= 0 y chests' + U' < R_best) entonces:
        PODAR (cota superior U_pirate) y continuar

      g' <- rho_max * t' - chests' + eps * t'
      f' <- max(s.f, g' + h')   // Corrección Pathmax
      PQ.push((u, M', t', chests', g', h', f'))

  Retornar mejor solución factible si R_best >= K_min, si no SIN_SOLUCION
```

### IV.4 Protocolo de Medición de Pruebas
1. **Separación estricta búsqueda vs. animación en UI:** Cuando el usuario ejecuta un algoritmo en la interfaz (`App.tsx`), el sistema realiza primero una ejecución pura con `recordTrace: false` cronometrada mediante `performance.now()` para reportar el **Tiempo Algoritmo (ms)** libre de sobrecarga de trazado y DOM; inmediatamente después genera la traza visual (`recordTrace: true`) y mide el **Tiempo Animación (s)** de forma independiente en el temporizador de reproducción.
2. **Protocolo estadístico automatizado (`scripts/runBenchmarks.ts`):** Antes de cronometrar se ejecutan **3 pasadas de calentamiento JIT** sobre todos los escenarios y algoritmos; posteriormente se fijan **15 semillas deterministas (`101..115`)** usando el PRNG `mulberry32` para perturbar cada escenario factible ($\pm 18\%$ en cofres, $\pm 10\%$ en tiempos de saqueo y viaje), ejecutando los 6 algoritmos con `recordTrace: false`, límite `maxExpansions = 60000` y tomando la **mediana de 5 repeticiones** por medición temporal. Se calcularon promedio ($\mu$), desviación estándar muestral ($\sigma$), tasa de optimalidad (%) y factor de ramificación efectivo $b^*$ de Russell y Norvig ($N + 1 = 1 + b^* + \dots + (b^*)^d$).

---

## V. Experimentos y Resultados

### V.1 Escenarios de Prueba (4 Niveles + 1 Caso Infactible)
1. **Nivel 1 — Fácil (`easy_north`):** 8 POIs del sector norte, $T_{\max} = 95\text{ s}$, inicio en *Buggy's Beachhead*.
2. **Nivel 2 — Medio (`medium_coast`):** 12 POIs (oeste, centro y norte), $T_{\max} = 135\text{ s}$, inicio en *Lantern Landing*.
3. **Nivel 3 — Difícil (`hard_full_island`):** Mapa completo de 18 POIs con tierra, carretera y agua, $T_{\max} = 165\text{ s}$, inicio en *Loguetown*.
4. **Nivel 4 — Extremo (`extreme_long_storm`):** Mapa completo de 18 POIs con ventana extendida $T_{\max} = 280\text{ s}$ (equivalente a 2 fases de tormenta), inicio en *Plunder Port*.
5. **Caso Sin Solución (`impossible_storm`):** 8 POIs, $T_{\max} = 45\text{ s}$, cuota obligatoria $K_{\min} = 120$ cofres desde *Arlong Park*.

### V.2 Comparativa Estadística Multi-Semilla (15 Semillas: $\mu \pm \sigma$)
*(Datos exactos tomados de `benchmarks/results.json` y `benchmarks/summary.csv`)*

| Nivel | Algoritmo | Cofres ($\mu \pm \sigma$) | Nodos Expandidos ($\mu \pm \sigma$) | Podados ($\mu$) | Frontera Máx ($\mu$) | Tiempo ms ($\mu \pm \sigma$) | $b^*$ ($\mu$) | Óptimo (%) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Fácil** | BFS | $77.33 \pm 4.27$ | $8.00 \pm 0.00$ | $8.00$ | $5.00$ | $0.030 \pm 0.012$ | $4.623$ | 100 % |
| *(8 POIs,* | DFS | $77.33 \pm 4.27$ | $8.00 \pm 0.00$ | $8.00$ | $5.00$ | $0.030 \pm 0.010$ | $4.623$ | 100 % |
| *95 s)* | UCS | $77.33 \pm 4.27$ | $7.93 \pm 0.26$ | $8.00$ | $8.00$ | $0.036 \pm 0.010$ | $4.611$ | 100 % |
| | Greedy | $68.87 \pm 5.15$ | $2.47 \pm 0.52$ | $1.53$ | $5.00$ | $0.029 \pm 0.010$ | $1.675$ | 33.3 % |
| | A\* Base | $77.33 \pm 4.27$ | $2.67 \pm 0.49$ | $1.47$ | $6.67$ | $0.029 \pm 0.011$ | $1.648$ | 100 % |
| | **Pirate-A\*** | **$77.33 \pm 4.27$** | **$2.67 \pm 0.49$** | **$1.47$** | **$6.67$** | **$0.035 \pm 0.016$** | **$1.648$** | **100 %** |
| **Medio** | BFS | $111.53 \pm 6.36$ | $36.53 \pm 1.46$ | $82.13$ | $19.00$ | $0.057 \pm 0.015$ | $4.502$ | 100 % |
| *(12 POIs,* | DFS | $111.53 \pm 6.36$ | $38.60 \pm 1.96$ | $87.80$ | $9.13$ | $0.058 \pm 0.020$ | $4.626$ | 100 % |
| *135 s)* | UCS | $111.53 \pm 6.36$ | $30.73 \pm 2.15$ | $63.47$ | $36.53$ | $0.073 \pm 0.030$ | $4.115$ | 100 % |
| | Greedy | $97.00 \pm 8.12$ | $3.00 \pm 0.00$ | $3.53$ | $8.40$ | $0.043 \pm 0.007$ | $1.303$ | 0 % |
| | A\* Base | $111.53 \pm 6.36$ | $9.13 \pm 0.64$ | $3.07$ | $31.20$ | $0.053 \pm 0.016$ | $2.193$ | 100 % |
| | **Pirate-A\*** | **$111.53 \pm 6.36$** | **$7.80 \pm 1.15$** | **$2.33$** | **$26.87$** | **$0.059 \pm 0.013$** | **$2.007$** | **100 %** |
| **Difícil** | BFS | $141.20 \pm 7.53$ | $107.13 \pm 5.37$ | $251.93$ | $60.13$ | $0.079 \pm 0.008$ | $2.905$ | 100 % |
| *(18 POIs,* | DFS | $141.20 \pm 7.53$ | $109.80 \pm 5.00$ | $264.00$ | $10.00$ | $0.077 \pm 0.002$ | $2.925$ | 100 % |
| *165 s)* | UCS | $141.20 \pm 7.53$ | $52.33 \pm 8.48$ | $81.40$ | $101.20$ | $0.090 \pm 0.008$ | $2.357$ | 100 % |
| | Greedy | $113.00 \pm 11.28$ | $4.20 \pm 0.41$ | $2.80$ | $13.00$ | $0.071 \pm 0.006$ | $1.139$ | 0 % |
| | A\* Base | $141.20 \pm 7.53$ | $26.07 \pm 1.49$ | $17.13$ | $80.80$ | $0.079 \pm 0.006$ | $1.915$ | 100 % |
| | **Pirate-A\*** | **$141.20 \pm 7.53$** | **$12.47 \pm 2.30$** | **$13.60$** | **$37.40$** | **$0.107 \pm 0.018$** | **$1.505$** | **100 %** |
| **Extremo** | BFS | $220.13 \pm 11.23$ | $1172.73 \pm 59.42$ | $2595.53$ | $509.93$ | $0.446 \pm 0.050$ | $2.589$ | 100 % |
| *(18 POIs,* | DFS | $220.13 \pm 11.23$ | $1296.13 \pm 68.39$ | $2914.73$ | $16.93$ | $0.464 \pm 0.074$ | $2.630$ | 100 % |
| *280 s)* | UCS | $220.13 \pm 11.23$ | $484.20 \pm 59.84$ | $628.53$ | $929.27$ | $0.573 \pm 0.094$ | $2.245$ | 100 % |
| | Greedy | $170.27 \pm 19.16$ | $6.00 \pm 0.00$ | $5.27$ | $13.47$ | $0.091 \pm 0.010$ | $1.061$ | 0 % |
| | A\* Base | $220.13 \pm 11.23$ | $258.13 \pm 14.21$ | $203.87$ | $743.13$ | $0.484 \pm 0.052$ | $2.024$ | 100 % |
| | **Pirate-A\*** | **$220.13 \pm 11.23$** | **$83.53 \pm 24.34$** | **$71.07$** | **$233.73$** | **$0.510 \pm 0.127$** | **$1.659$** | **100 %** |

> **[FIGURA 2 — insertar aquí]** `01_nodes_expanded_by_difficulty.png` y `02_search_time_by_difficulty.png` lado a lado en una sola `figure*` (subfiguras a y b). Texto asociado: (a) los nodos expandidos separan claramente a los algoritmos conforme crece la dificultad; (b) los tiempos, en cambio, están todos en el mismo orden de magnitud (< 1 ms).

> **[FIGURA 3 — insertar aquí]** `03_solution_quality_optimality.png` (una columna o `figure*` si hay espacio). Texto asociado: `Greedy` pierde 50 cofres en promedio en Extremo (170.3 vs 220.1) y su tasa de optimalidad es 33.3 % / 0 % / 0 % / 0 %; los demás algoritmos son 100 % óptimos.

En el **Caso Sin Solución** ($T_{\max} = 45\text{ s}, K_{\min} = 120$), los 6 algoritmos detectan correctamente `found = false`; sin embargo, `BFS`, `DFS`, `UCS`, `Greedy` y `A* Base` requieren expandir el nodo raíz (`1` expansión, `4` podas), mientras que **`Pirate-A*` termina con `0` expansiones (mediana 0.057 ms frente a 0.060–0.109 ms de los demás)**, descartando la raíz de inmediato al demostrar $R(s_0) + U_{\text{pirate}}(s_0) < 120$.

> **[FIGURA 4 — insertar aquí]** `07_gui_infeasible.png` (recortar a mapa + banner rojo + métricas, ancho de una columna). Pie: "Detección de infactibilidad: banner rojo, 0 nodos expandidos y detalle *Cota superior h_pirate < cuota mínima K_min* en el inspector."

### V.3 Análisis de Escalabilidad ($T_{\max} = 90\text{s} \to 300\text{s}$ en 18 POIs)
Al incrementar el presupuesto de tormenta sobre el grafo completo de 18 POIs desde *Loguetown*:
- **En $T_{\max} = 90\text{s}$:** `Pirate-A*` y `A* Base` expanden solo `3` nodos frente a `9` de `UCS` y `14` de `BFS/DFS`.
- **En $T_{\max} = 180\text{s}$:** `Pirate-A*` expande `21` nodos frente a `40` de `A* Base` (`-47.5%`), `76` de `UCS` y `161/172` de `BFS/DFS`; en tiempo, `A* Base` (0.092 ms) aún supera a `Pirate-A*` (0.121 ms).
- **En $T_{\max} = 240\text{s}$:** `Pirate-A*` expande `78` nodos (0.468 ms) frente a `160` de `A* Base` (0.286 ms) y `297` de `UCS` (0.358 ms): **menos nodos pero más tiempo de reloj**, porque cada expansión de `Pirate-A*` es más cara.
- **En $T_{\max} = 300\text{s}$:** `BFS` y `DFS` escalan a `2,052` y `2,650` expansiones (0.703 y 0.851 ms); `UCS` alcanza `790` (0.844 ms); `A* Base` requiere `509` (0.878 ms, $b^* = 2.240$); **`Pirate-A*` resuelve el óptimo (230 cofres) con solo `143` expansiones en 0.801 ms ($b^* = 1.817$)**: **−71.9 %** de nodos frente a `A* Base` y **−81.9 %** frente a `UCS`. En tiempo de reloj la ventaja es marginal (~9 % sobre `A* Base`, ~5 % sobre `UCS`) y `BFS` sigue siendo el más rápido; es el primer punto del barrido donde `Pirate-A*` supera en tiempo a los algoritmos informados.

> **[FIGURA 5 — insertar aquí]** `04_scalability_vs_tmax.png` (figure* a todo el ancho; es la figura de escalabilidad que exige la rúbrica). Mencionar explícitamente que el eje y es logarítmico.

### V.4 Capturas de la Interfaz Funcionando
- **Figura 6** (`06_gui_optimal_comparison.png`): ver plan de ubicación en la Parte A.2. Pie de figura sugerido: "Interfaz de ItheraRoute en el escenario Difícil: ruta óptima de Pirate-A* (140 cofres, 159 s/165 s) con numeración, métricas separadas de *Tiempo Algoritmo* y *Tiempo Animación*, y tabla comparativa de los 6 algoritmos. Los tiempos de la GUI son de una ejecución en frío y no equivalen a las medianas del benchmark."

---

## VI. Conclusiones y Trabajo Futuro

### VI.1 Discusión Honesta: ¿Cuándo Conviene Cada Algoritmo?
- **Cuándo conviene `Pirate-A*`:** Cuando el recurso crítico es **memoria o número de estados** (frontera máxima −68.5 % y expansiones −67.6 % frente a `A* Base` en el nivel Extremo, con 100 % de optimalidad), cuando el costo de procesar cada nodo es alto (p. ej., evaluar o renderizar cada estado, como hace la propia GUI con la traza), o cuando hay cuotas $K_{\min}$ que permiten descartar la raíz sin expandir. **No se demostró** una ventaja en tiempo de reloj: en el nivel Extremo `BFS` (0.446 ms) y `A* Base` (0.484 ms) son tan rápidos o más rápidos que `Pirate-A*` (0.510 ms), porque el costo por nodo de la mochila fraccional ($O(k^2 + k\log k)$) compensa el ahorro de expansiones a este tamaño. En el barrido, solo en $T_{\max}=300$ s `Pirate-A*` (0.801 ms) supera por ~9 % a `A* Base` (0.878 ms) y por ~5 % a `UCS` (0.844 ms); `BFS` (0.703 ms) sigue siendo el más rápido. La hipótesis de que el cruce en tiempo ocurre en instancias mayores ($N>18$ o $T_{\max}>300$ s) es plausible pero **queda como trabajo futuro**.
- **Cuándo conviene `A* Base`, `BFS` o `DFS`:** En instancias pequeñas y medianas ($N \le 18$, $T_{\max} \le 280$ s) donde solo importa el tiempo de reloj: todos terminan en < 1 ms y los algoritmos más simples (`BFS` 0.030 ms y `DFS` 0.030 ms en Fácil; `A* Base` 0.053 ms en Medio) igualan o superan a `Pirate-A*` (0.035 ms y 0.059 ms). Además `DFS` usa una frontera mínima (≈17 estados en Extremo) y es la opción de menor memoria en la práctica aunque expanda más nodos.
- **Cuándo conviene `Greedy Best-First Search`:** Únicamente en aplicaciones en tiempo real que requieran latencia mínima (0.091 ms y 2–7 expansiones en Extremo) y puedan tolerar soluciones subóptimas: en los niveles Medio, Difícil y Extremo tuvo **0 % de optimalidad**, perdiendo en promedio entre 14.5 y 49.9 cofres frente al óptimo.

### VI.2 Limitaciones del Experimento y Trabajo Futuro
1. **Precisión de las mediciones de tiempo:** Los tiempos se midieron con *warmup* JIT y **mediana de 5 repeticiones** en una sola máquina (Node.js, `performance.now()`); aun así, a escala sub-milisegundo las diferencias entre algoritmos (≈0.03–0.9 ms) están cerca del ruido del sistema operativo y del recolector de basura, por lo que **las comparaciones de tiempo deben leerse como orden de magnitud**, mientras que las de nodos expandidos y frontera son exactas y deterministas. Los tiempos mostrados por la GUI son de una sola ejecución en frío y no son comparables con los del benchmark.
2. **Suposición de entorno estático y determinista:** El modelo asume que todos los cofres están disponibles con probabilidad 1 y sin competencia de oponentes. Como trabajo futuro se propone modelar tasas estocásticas de aparición (*chest spawn rate*) y riesgo de combate mediante un **MDP** o búsqueda *Expectimax*.
3. **Tormenta radial dinámica:** Actualmente $T_{\max}$ es una cota global uniforme. Modelar el cierre concéntrico de fases de tormenta (invalidando POIs según distancia al centro seguro en función de $t$) incrementaría el realismo táctico.
4. **Optimización incremental de $h_{\text{pirate}}$:** Precalcular listas ordenadas de entrada mínima o combinar cotas de Árbol de Expansión Mínima (MST) sobre $\mathcal{R}(s)$ reduciría aún más la holgura de la heurística y la sobrecarga por expansión.

---

## Referencias Sugeridas (Formato IEEE para el Agente)
1. P. E. Hart, N. J. Nilsson, and B. Raphael, "A Formal Basis for the Heuristic Determination of Minimum Cost Paths," *IEEE Transactions on Systems Science and Cybernetics*, vol. 4, no. 2, pp. 100–107, 1968.
2. S. Russell and P. Norvig, *Artificial Intelligence: A Modern Approach*, 4th ed. Hoboken, NJ, USA: Pearson, 2020.
3. T. Tsiligirides, "Heuristic Methods Applied to Orienteering," *Journal of the Operational Research Society*, vol. 35, no. 9, pp. 797–809, 1984.
4. B. L. Golden, L. Levy, and R. Vohra, "The Orienteering Problem," *Naval Research Logistics*, vol. 34, no. 3, pp. 307–318, 1987.
5. P. Vansteenwegen, W. Souffriau, and D. Van Oudheusden, "The Orienteering Problem: A Survey," *European Journal of Operational Research*, vol. 209, no. 1, pp. 1–10, 2011.
6. A. Botea, M. Müller, and J. Schaeffer, "Near Optimal Hierarchical Path-Finding," *Journal of Game Development*, vol. 1, no. 1, pp. 7–28, 2004.

---

## Parte C: Correcciones Aplicadas al Proyecto (Estado Actual)

Todas las correcciones se aplicaron al código y los resultados/gráficas fueron regenerados. **Los datos de este documento ya reflejan la nueva corrida.**

1. **Doble conteo del tiempo de animación — CORREGIDO** en `src/App.tsx`: el `setIsPlaying(false)` salió del *updater* de estado hacia un `useEffect` independiente, y `animAccumRef` se acumula una sola vez en el `cleanup` del efecto de reproducción (que además sincroniza el valor mostrado).
2. **Calentamiento JIT y repeticiones — CORREGIDO** en `scripts/runBenchmarks.ts`: 3 pasadas de *warmup* sobre todos los escenarios × algoritmos y, para cada medición, **mediana de 5 repeticiones** (las métricas estructurales son deterministas; solo el tiempo varía). `npm run benchmark` y `py scripts/generate_charts.py` se re-ejecutaron: `benchmarks/results.json`, `benchmarks/summary.csv` y las 4 gráficas de `docs/figures/` están actualizadas. Efecto: las desviaciones estándar de tiempo bajaron de ~1–8 ms a ~0.002–0.13 ms, y **cambió la conclusión de tiempo de reloj** (ver V.3 y VI.1).
3. **Límite de traza y evento `goal` — CORREGIDO**: `maxTraceEvents` subió de 4,500 a 20,000 en `App.tsx` y, en `searchAlgorithms.ts`, el evento `goal` se registra siempre aunque se alcance el tope.
4. **Marcado de nodos podados — CORREGIDO** en `src/components/MapCanvas.tsx`: ahora todo POI que tuvo alguna rama podada muestra un aro rojo punteado persistente, aunque ya esté expandido por otra rama.
5. **Capturas de la GUI — GENERADAS** en `docs/figures/05_gui_exploration.png`, `06_gui_optimal_comparison.png` y `07_gui_infeasible.png` (Chrome headless + `puppeteer-core`, viewport 1700×1000, escenario Difícil con 6 pasos/s para la 05).

> [!NOTE]
> Los tiempos que muestra la GUI (p. ej. 2.300 ms en la captura 06) son de **una sola ejecución en frío** dentro del navegador; no son comparables con las medianas de 5 repeticiones del benchmark (≈0.1 ms para ese escenario). El artículo debe aclararlo al pie de la Figura 1/6.

> [!WARNING]
> `docs/ARTICULO_TECNICO.md` (borrador anterior) conserva cifras de tiempo de la corrida vieja y la afirmación de "aceleración real" que ya no se sostiene. No usarlo como fuente numérica.
