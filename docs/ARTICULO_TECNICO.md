# ItheraRoute: Optimización de Rutas de Recolección de Cofres en Fortnite (Evento del Token Pirata) mediante Búsqueda Heurística Admisible (`Pirate-A*`)

---

## Resumen

En el evento del *Token Pirata* de Fortnite Battle Royale, los jugadores deben maximizar la cantidad de cofres abiertos antes de que el cierre de la tormenta ($T_{\max}$) vuelva intransitable la isla. Este trabajo formaliza matemáticamente dicho problema como un problema de búsqueda con restricciones sobre un grafo ponderado calibrado directamente sobre el mapa real del evento (18 puntos de interés, con costos diferenciados por terreno: carretera, tierra y agua). Mediante una transformación de **costo de oportunidad no negativo** basada en la tasa máxima de recolección $\rho_{\max}$, se logra que algoritmos clásicos de búsqueda de costo mínimo —**BFS**, **DFS**, **UCS**, **Greedy Best-First Search** y **A\* Base**— operen de forma unificada sobre el mismo espacio de estados. Como aporte propio, se propone **`Pirate-A*`**, que combina una heurística admisible basada en el problema de la mochila fraccional con cota inferior de entrada mínima ($h_{\text{pirate}}$), corrección de monotonicidad *Pathmax*, poda por dominancia de tiempo y poda por cota superior incumbente. En pruebas reproducibles con 15 semillas deterministas a lo largo de cuatro niveles de dificultad (8 a 18 POIs, $T_{\max} \in [95\text{s}, 280\text{s}]$) y un barrido de escalabilidad hasta $T_{\max} = 300\text{s}$, `Pirate-A*` alcanza el **100 % de optimalidad global** reduciendo los nodos expandidos en **67.4 % frente a A\* Base**, **82.6 % frente a UCS** y **93.5 % frente a BFS/DFS** en el escenario extremo, y hasta **71.9 % menos expansiones que A\* Base** en $T_{\max} = 300\text{s}$.

---

## 1. Introducción y Motivación

Durante eventos temporales de recolección en videojuegos tipo *Battle Royale* —como el evento del *Token Pirata* en Fortnite—, la decisión de qué ruta seguir desde el punto de aterrizaje es un problema real de planificación bajo restricciones estrictas de tiempo y topología:

1. **Distribución heterogénea de recompensas:** Cada Punto de Interés (POI) contiene una cantidad distinta de cofres/tokens (desde 6 en *North Islet* hasta 40 en *Lantern Landing* o 35 en *Friendship Villa*) y requiere un tiempo de saqueo proporcional.
2. **Restricción de tormenta ($T_{\max}$):** El jugador dispone de un presupuesto temporal fijo antes de tener que rotar o ser eliminado por la tormenta.
3. **Topología con penalizaciones de terreno:** Cruzar carreteras o puentes es más rápido ($0.85\times$), mientras que nadar hacia islas periféricas como *Treasure Atoll*, *Arlong Park* o *The \$.\$. Rocky* impone una penalización de velocidad ($1.48\times$).

El problema subyacente es una variante del *Orienteering Problem* (NP-duro), lo que vuelve inviable la exploración exhaustiva a medida que crece el presupuesto de tiempo $T_{\max}$. El objetivo de este proyecto es formalizar el problema rigurosamente, diseñar una heurística propia demostrablemente admisible, compararla cuantitativamente contra cinco algoritmos clásicos vistos en clase y proveer una interfaz gráfica interactiva que visualice la exploración en tiempo real sobre el mapa original de Fortnite.

---

## 2. Formalización Matemática del Problema

Sea $G = (V, E)$ un grafo no dirigido y ponderado extraído del mapa del evento (calibrado sobre las coordenadas reales de `fortnite-map-battle-royale.png` de Fortnite.gg), donde:

- $V = \{v_0, v_1, \dots, v_{N-1}\}$ es el conjunto de $N \le 18$ POIs. Cada vértice $v \in V$ posee:
  - Coordenadas normalizadas $(x_v, y_v) \in [0,1]^2$.
  - Recompensa entera de cofres/tokens $w(v) \in \mathbb{Z}^+$.
  - Tiempo de saqueo $\tau_{\text{loot}}(v) \in \mathbb{R}^+$.
- $E \subseteq V \times V$ es el conjunto de conexiones navegables entre POIs, donde cada arista $e = (u, v)$ tiene un tiempo de viaje $t(u, v) > 0$ determinado por la distancia euclidiana corregida por relación de aspecto y el multiplicador de terreno ($\alpha_{\text{road}} = 0.85$, $\alpha_{\text{land}} = 1.00$, $\alpha_{\text{water}} = 1.48$).

### 2.1 Espacio de Estados, Estado Inicial y Meta

- **Espacio de estados ($\mathcal{S}$):** Cada estado se define como la tupla:
  $$s = (v, M, t) \quad \text{ó} \quad s = \text{GOAL}$$
  donde $v \in V$ es el POI actual, $M \subseteq V$ es la máscara de bits (*bitmask*) de POIs ya saqueados ($|M| \le 18$), y $t \in [0, T_{\max}]$ es el tiempo acumulado de tormenta. La recompensa acumulada queda unívocamente determinada por $M$: $R(M) = \sum_{u \in M} w(u)$.
- **Estado inicial ($s_0$):** Al aterrizar en el POI inicial $v_{\text{start}}$:
  $$s_0 = \big(v_{\text{start}},\; \{v_{\text{start}}\},\; \tau_{\text{loot}}(v_{\text{start}})\big)$$
  siempre que $\tau_{\text{loot}}(v_{\text{start}}) \le T_{\max}$.
- **Estado meta ($\mathcal{G}$):** El estado terminal abstracto `GOAL`, alcanzable mediante la acción de extracción cuando se cumple la cuota mínima de tokens $K_{\min} \ge 0$ (para maximización pura, $K_{\min} = 0$).

### 2.2 Acciones y Función de Transición

Desde un estado $s = (v, M, t)$, las acciones válidas $A(s)$ son:

1. **Desplazamiento a un vecino adyacente** $u \in \mathcal{N}(v)$:
   - Si $u \notin M$ (POI aún no saqueado):
     $$\Delta t = t(v, u) + \tau_{\text{loot}}(u), \quad \Delta w = w(u), \quad M' = M \cup \{u\}$$
   - Si $u \in M$ (tránsito por un POI ya saqueado sin volver a abrir cofres):
     $$\Delta t = t(v, u), \quad \Delta w = 0, \quad M' = M$$
   - **Restricción de tormenta:** La transición solo es factible si $t + \Delta t \le T_{\max}$.
2. **Extracción (`EXTRACT`):** Disponible si $R(M) \ge K_{\min}$. Transiciona al estado `GOAL` consumiendo el tiempo remanente $T_{\text{rem}} = T_{\max} - t$.

### 2.3 Función de Costo de Paso y Equivalencia con Maximización

Para que **UCS** y **A\*** operen con costos estrictamente no negativos y garanticen la optimalidad global al maximizar cofres, definimos la **tasa máxima de recolección** del escenario:

$$\rho_{\max} = \max\left(\max_{u \neq v} \frac{w(v)}{t_{\text{sp}}(u, v) + \tau_{\text{loot}}(v)},\; \max_{v \in V} \frac{w(v)}{\tau_{\text{loot}}(v)}\right) + \delta$$

donde $t_{\text{sp}}(u, v)$ es el tiempo mínimo de viaje entre $u$ y $v$ (calculado con Floyd-Warshall) y $\delta = 10^{-3}$. Definimos el **costo de oportunidad de cada paso** como:

$$c(s, a, s') = \rho_{\max} \cdot \Delta t - \Delta w + \varepsilon \cdot \Delta t$$

y para la acción `EXTRACT`:

$$c(s, \text{EXTRACT}, \text{GOAL}) = \rho_{\max} \cdot (T_{\max} - t)$$

donde $\varepsilon = 10^{-4} \ll 1 / T_{\max}$ actúa como desempate a favor de rutas más rápidas.

**Proposición 1 (No negatividad y equivalencia):**
1. Para toda transición válida, $c(s, a, s') > 0$, pues por construcción $\rho_{\max} > \Delta w / \Delta t$.
2. El costo total de cualquier ruta completa desde $s_0$ hasta `GOAL` con tiempo total $t_f \le T_{\max}$ y cofres $R_{\text{total}}$ satisface:
   $$g(\text{GOAL}) = \rho_{\max} \cdot T_{\max} - R_{\text{total}} + \varepsilon \cdot t_f$$
   Dado que $\rho_{\max} \cdot T_{\max}$ es una constante del escenario, **minimizar $g(\text{GOAL})$ es matemáticamente equivalente a maximizar $R_{\text{total}}$** (desempatando por menor tiempo $t_f$).

---

## 3. Propuesta Propia: `Pirate-A*` y Heurística $h_{\text{pirate}}$

### 3.1 Heurística Base de Referencia ($h_{\text{base}}$)

En cualquier estado $s = (v, M, t)$ con tiempo remanente $T_{\text{rem}} = T_{\max} - t$, el costo real restante hasta `GOAL` es:
$$h^*(s) = \rho_{\max} \cdot T_{\text{rem}} - R^*(s) + \varepsilon \cdot \Delta t^*$$
donde $R^*(s)$ es el máximo número de cofres adicionales recolectables en $T_{\text{rem}}$. Por lo tanto, cualquier cota superior válida $U(s) \ge R^*(s)$ induce una heurística admisible:
$$h(s) = \max\big(0,\; \rho_{\max} \cdot T_{\text{rem}} - U(s)\big)$$

Para **A\* Base**, se usa la relajación simple $U_{\text{base}}(s) = \min\Big(\sum_{u \in \mathcal{R}(s)} w(u),\; \rho_{\max} \cdot T_{\text{rem}}\Big)$, donde $\mathcal{R}(s) = \{u \notin M : t_{\text{sp}}(v, u) + \tau_{\text{loot}}(u) \le T_{\text{rem}}\}$ son los POIs individualmente alcanzables. Aunque es admisible, es holgada porque ignora el costo temporal acumulado de visitar múltiples POIs.

### 3.2 Diseño de la Heurística Propia ($h_{\text{pirate}}$)

Para todo POI candidato $u \in \mathcal{R}(s)$, cualquier ruta futura que saquee $u$ debe necesariamente ingresar a $u$ desde el nodo actual $v$ o desde algún otro candidato $x \in \mathcal{R}(s) \setminus \{u\}$, y además pagar su tiempo de saqueo $\tau_{\text{loot}}(u)$. Por ello, el **costo temporal mínimo inevitable** para obtener los cofres de $u$ es:

$$\underline{c}(u \mid v, M) = \min_{x \in \{v\} \cup (\mathcal{R}(s) \setminus \{u\})} t_{\text{sp}}(x, u) + \tau_{\text{loot}}(u)$$

Si una ruta válida desde $s$ saquea un subconjunto ordenado $S = (u_1, \dots, u_k) \subseteq \mathcal{R}(s)$ en tiempo $\le T_{\text{rem}}$, entonces:

$$\sum_{j=1}^{k} \underline{c}(u_j \mid v, M) \le \sum_{j=1}^{k} \big(t_{\text{path}}(u_{j-1}, u_j) + \tau_{\text{loot}}(u_j)\big) \le T_{\text{rem}}$$

En consecuencia, el óptimo del **Problema de la Mochila Fraccional** con artículos $u \in \mathcal{R}(s)$, pesos $\underline{c}(u \mid v, M)$, valores $w(u)$ y capacidad $T_{\text{rem}}$ (resuelto ordenando por densidad $w(u)/\underline{c}(u)$) produce una cota superior $U_{\text{frac}}(s) \ge R^*(s)$. Como las recompensas reales son enteras, truncamos $U_{\text{pirate}}(s) = \lfloor U_{\text{frac}}(s) \rfloor$ y definimos:

$$h_{\text{pirate}}(s) = \max\big(0,\; \rho_{\max} \cdot T_{\text{rem}} - U_{\text{pirate}}(s)\big)$$

### 3.3 Demostración de Admisibilidad y Análisis de Consistencia

- **Teorema (Admisibilidad y Dominancia):** Para todo estado $s \in \mathcal{S}$, $h_{\text{base}}(s) \le h_{\text{pirate}}(s) \le h^*(s)$.
  - *Demostración:* Toda solución válida $S$ de $R^*(s)$ es solución factible del problema 0-1 knapsack con pesos $\underline{c}(u)$, cuyo óptimo es menor o igual al óptimo de la relajación fraccional $U_{\text{frac}}(s)$. Al ser $R^*(s) \in \mathbb{Z}$, se cumple $R^*(s) \le \lfloor U_{\text{frac}}(s) \rfloor = U_{\text{pirate}}(s) \le U_{\text{base}}(s)$. Sustituyendo en $\rho_{\max} \cdot T_{\text{rem}} - U(s)$ se invierten las desigualdades, obteniendo $h_{\text{base}}(s) \le h_{\text{pirate}}(s) \le h^*(s)$. $\blacksquare$
- **Consistencia y Pathmax:** Debido al filtro dinámico de alcanzabilidad $\mathcal{R}(s)$ y al truncamiento entero $\lfloor \cdot \rfloor$, una transición particular podría exhibir pequeñas no-monotonicidades locales ($h(s) > c(s, a, s') + h(s')$). Para garantizar monotonicidad estricta a lo largo de cualquier camino sin perder admisibilidad, `Pirate-A*` aplica la ecuación **Pathmax**:
  $$f(s') = \max\big(f(s),\; g(s') + h_{\text{pirate}}(s')\big)$$

### 3.4 Podas Adicionales en `Pirate-A*`

1. **Poda por Dominancia de Tiempo:** Si dos estados comparten exactamente el mismo par $(v, M)$ (misma posición y mismo conjunto saqueado), poseen idéntica recompensa $R(M)$. Si $t_2 \ge t_1$, el estado con tiempo $t_2$ queda estrictamente dominado y se descarta de inmediato en $O(1)$ usando una tabla hash entera `key = M * 32 + v`.
2. **Poda por Cota Superior Incumbente y Cuota:** Si $R(M) + U_{\text{pirate}}(s) < K_{\min}$ (imposible alcanzar la cuota mínima) o $R(M) + U_{\text{pirate}}(s) < R_{\text{best}}$ (imposible superar la mejor solución factible ya descubierta), la rama se poda inmediatamente.

---

## 4. Metodología

### 4.1 Estructuras de Datos y Arquitectura Desacoplada

El sistema separa estrictamente el **motor algorítmico puro** (`src/engine/`) de la **interfaz gráfica interactiva** (`src/components/`, `src/App.tsx`):

- **`MinHeap<T>`** (`src/engine/priorityQueue.ts`): Cola de prioridad binaria con inserción y extracción en $O(\log n)$, compartida por UCS, Greedy, A\* Base y `Pirate-A*`.
- **Representación compacta de estados:** El conjunto $M$ se codifica como entero de 32 bits (*bitmask*) para pruebas de pertenencia y unión en $O(1)$ y clave única `M * 32 + v` en la tabla de dominancia `Map<number, number>`.
- **Matriz Floyd-Warshall:** Precomputa $t_{\text{sp}}(u, v)$ en $O(|V|^3)$ al inicializar el escenario (con $|V| \le 18$, toma $< 0.02\text{ ms}$).
- **Medición separada de tiempos:** Al ejecutar desde la interfaz, se realiza primero una corrida pura (`recordTrace: false`) medida con `performance.now()` para reportar el **tiempo real de búsqueda del algoritmo (ms)** sin sobrecarga gráfica; la **duración de la animación en pantalla** se cronometra de forma independiente en el ciclo de reproducción.

### 4.2 Pseudocódigo de `Pirate-A*`

```text
Algoritmo Pirate-A*(G, v_start, T_max, K_min):
  Precomputar t_sp[,] con Floyd-Warshall y tasa máxima rho_max
  s0 <- (v_start, {v_start}, lootTime[v_start], chests[v_start])
  (h0, U0) <- HeuristicaPirate(s0, T_max)
  Si chests[v_start] + U0 < K_min entonces retornar SIN_SOLUCION

  PQ <- MinHeap ordenado por (f, isGoal, -chests, h)
  BestTime[(v_start, {v_start})] <- s0.t
  ClosedBestTime <- mapa vacío
  R_best <- -1
  PQ.push(s0 con f = g(s0) + h0)

  Mientras PQ no esté vacía:
    s <- PQ.pop()
    Si s.isGoal entonces retornar reconstruirRuta(s)   // Óptimo global confirmado
    Si ClosedBestTime[(s.v, s.M)] <= s.t entonces continuar   // Dominancia

    ClosedBestTime[(s.v, s.M)] <- s.t

    // Acción EXTRACT
    Si s.chests >= K_min entonces:
      R_best <- max(R_best, s.chests)
      PQ.push(EstadoGoal(s, g = rho_max * T_max - s.chests + eps * s.t, h = 0))

    // Acciones de desplazamiento a vecinos adyacentes
    Para cada arista (s.v, u) en Adj[s.v]:
      dt <- t(s.v, u) + (0 si u en s.M sino lootTime[u])
      Si s.t + dt > T_max entonces PODAR (tormenta) y continuar
      M' <- s.M U {u}
      Si BestTime[(u, M')] <= s.t + dt entonces PODAR (dominancia) y continuar
      BestTime[(u, M')] <- s.t + dt

      chests' <- s.chests + (0 si u en s.M sino chests[u])
      (h', U') <- HeuristicaPirate((u, M', s.t + dt), T_max)
      Si chests' + U' < max(K_min, R_best) entonces PODAR (cota superior) y continuar

      g' <- rho_max * (s.t + dt) - chests' + eps * (s.t + dt)
      f' <- max(s.f, g' + h')   // Pathmax
      PQ.push((u, M', s.t + dt, chests', g', h', f'))

  Retornar SIN_SOLUCION
```

---

## 5. Experimentos y Resultados

### 5.1 Diseño Experimental

Se evaluaron los 6 algoritmos (`BFS`, `DFS`, `UCS`, `Greedy`, `A* Base` y `Pirate-A*`) en **4 niveles de dificultad crecientes** y **1 escenario sin solución**:

1. **Nivel 1 — Fácil (Norte Pirata):** 8 POIs, $T_{\max} = 95\text{ s}$, inicio en *Buggy's Beachhead*.
2. **Nivel 2 — Medio (Ruta Costera y Centro):** 12 POIs, $T_{\max} = 135\text{ s}$, inicio en *Lantern Landing*.
3. **Nivel 3 — Difícil (Isla Completa):** 18 POIs, $T_{\max} = 165\text{ s}$, inicio en *Loguetown*.
4. **Nivel 4 — Extremo (Tormenta Extendida):** 18 POIs, $T_{\max} = 280\text{ s}$ (2 fases de tormenta), inicio en *Plunder Port*.
5. **Caso Sin Solución:** 8 POIs, $T_{\max} = 45\text{ s}$, cuota obligatoria $K_{\min} = 120$ cofres desde *Arlong Park*.

Para garantizar validez estadística y reproducibilidad, cada uno de los 4 niveles factibles se ejecutó con **15 semillas fijas** (`101..115`) mediante el generador determinista *Mulberry32*, perturbando la generación de cofres ($\pm 18\%$) y tiempos de viaje ($\pm 10\%$). Los experimentos se ejecutaron mediante `npm run benchmark` (`scripts/runBenchmarks.ts`) y las gráficas se generaron con `scripts/generate_charts.py`.

### 5.2 Resultados Estadísticos (15 Semillas: Promedio $\pm$ Desviación Estándar)

| Nivel | Algoritmo | Cofres ($\mu \pm \sigma$) | Nodos Expandidos ($\mu \pm \sigma$) | Podados ($\mu$) | Tiempo Búsqueda ms ($\mu \pm \sigma$) | $b^*$ ($\mu$) | Óptimo (%) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Fácil** (8 POIs, 95s) | BFS | $77.3 \pm 4.3$ | $8.0 \pm 0.0$ | 8.0 | $0.049 \pm 0.030$ | 4.62 | 100 % |
| | DFS | $77.3 \pm 4.3$ | $8.0 \pm 0.0$ | 8.0 | $0.046 \pm 0.025$ | 4.62 | 100 % |
| | UCS | $77.3 \pm 4.3$ | $7.9 \pm 0.3$ | 8.0 | $0.057 \pm 0.034$ | 4.61 | 100 % |
| | Greedy | $68.9 \pm 5.2$ | $2.5 \pm 0.5$ | 1.5 | $0.084 \pm 0.105$ | 1.68 | 33.3 % |
| | A\* Base | $77.3 \pm 4.3$ | $2.7 \pm 0.5$ | 1.5 | $0.052 \pm 0.034$ | 1.65 | 100 % |
| | **Pirate-A\*** | **$77.3 \pm 4.3$** | **$2.7 \pm 0.5$** | **1.5** | **$0.064 \pm 0.062$** | **1.65** | **100 %** |
| **Medio** (12 POIs, 135s) | BFS | $111.5 \pm 6.4$ | $36.5 \pm 1.5$ | 82.1 | $0.082 \pm 0.022$ | 4.50 | 100 % |
| | DFS | $111.5 \pm 6.4$ | $38.6 \pm 2.0$ | 87.8 | $0.084 \pm 0.024$ | 4.63 | 100 % |
| | UCS | $111.5 \pm 6.4$ | $30.7 \pm 2.2$ | 63.5 | $0.102 \pm 0.022$ | 4.12 | 100 % |
| | Greedy | $97.0 \pm 8.1$ | $3.0 \pm 0.0$ | 3.5 | $0.070 \pm 0.024$ | 1.30 | 0 % |
| | A\* Base | $111.5 \pm 6.4$ | $9.1 \pm 0.6$ | 3.1 | $0.070 \pm 0.016$ | 2.19 | 100 % |
| | **Pirate-A\*** | **$111.5 \pm 6.4$** | **$7.8 \pm 1.1$** | **2.3** | **$0.135 \pm 0.101$** | **2.01** | **100 %** |
| **Difícil** (18 POIs, 165s) | BFS | $141.2 \pm 7.5$ | $107.1 \pm 5.4$ | 251.9 | $0.159 \pm 0.172$ | 2.91 | 100 % |
| | DFS | $141.2 \pm 7.5$ | $109.8 \pm 5.0$ | 264.0 | $0.206 \pm 0.220$ | 2.93 | 100 % |
| | UCS | $141.2 \pm 7.5$ | $52.3 \pm 8.5$ | 81.4 | $0.209 \pm 0.188$ | 2.36 | 100 % |
| | Greedy | $113.0 \pm 11.3$ | $4.2 \pm 0.4$ | 2.8 | $0.137 \pm 0.128$ | 1.14 | 0 % |
| | A\* Base | $141.2 \pm 7.5$ | $26.1 \pm 1.5$ | 17.1 | $0.216 \pm 0.302$ | 1.92 | 100 % |
| | **Pirate-A\*** | **$141.2 \pm 7.5$** | **$12.5 \pm 2.3$** | **13.6** | **$0.208 \pm 0.197$** | **1.51** | **100 %** |
| **Extremo** (18 POIs, 280s) | BFS | $220.1 \pm 11.2$ | $1172.7 \pm 59.4$ | 2595.5 | $0.639 \pm 0.497$ | 2.59 | 100 % |
| | DFS | $220.1 \pm 11.2$ | $1296.1 \pm 68.4$ | 2914.7 | $0.606 \pm 0.443$ | 2.63 | 100 % |
| | UCS | $220.1 \pm 11.2$ | $484.2 \pm 59.8$ | 628.5 | $0.842 \pm 0.469$ | 2.25 | 100 % |
| | Greedy | $170.3 \pm 19.2$ | $6.0 \pm 0.0$ | 5.3 | $0.140 \pm 0.104$ | 1.06 | 0 % |
| | A\* Base | $220.1 \pm 11.2$ | $258.1 \pm 14.2$ | 203.9 | $0.727 \pm 0.518$ | 2.02 | 100 % |
| | **Pirate-A\*** | **$220.1 \pm 11.2$** | **$83.5 \pm 24.3$** | **71.1** | **$0.823 \pm 0.668$** | **1.66** | **100 %** |

En el **Caso Sin Solución** ($T_{\max} = 45\text{ s}, K_{\min} = 120$), todos los algoritmos detectan correctamente la infactibilidad (`found = false`); notablemente, **`Pirate-A*` termina con 0 expansiones**, descartando el estado raíz de inmediato al comprobar que $R(s_0) + U_{\text{pirate}}(s_0) < 120$.

### 5.3 Gráficas Comparativas y Escalabilidad

![Comparativa de Nodos Expandidos por Nivel de Dificultad](figures/01_nodes_expanded_by_difficulty.png)

![Tiempo de Ejecución del Algoritmo por Dificultad](figures/02_search_time_by_difficulty.png)

![Calidad de Solución y Tasa de Optimalidad](figures/03_solution_quality_optimality.png)

![Escalabilidad en Mapa Completo vs Límite de Tormenta T_max](figures/04_scalability_vs_tmax.png)

#### Análisis de Escalabilidad ($T_{\max} = 90\text{ s} \to 300\text{ s}$ en 18 POIs)

A medida que se amplía la ventana de tormenta $T_{\max}$ sobre la isla completa:
- **BFS y DFS** crecen exponencialmente hasta superar los $2{,}000$–$2{,}900$ estados expandidos en $T_{\max} = 300\text{ s}$.
- **UCS** reduce el árbol frente a BFS/DFS al priorizar rutas con alta tasa de cofres, pero aun así escala hasta **790 expansiones** en $300\text{ s}$.
- **A\* Base** ($h_{\text{base}}$) requiere **509 expansiones** en $300\text{ s}$ porque su cota superior ignora el costo acumulado de viaje entre candidatos.
- **`Pirate-A*`** ($h_{\text{pirate}}$) contiene el crecimiento a tan solo **143 expansiones** en $300\text{ s}$ (**71.9 % menos que A\* Base** y **81.9 % menos que UCS**), manteniendo el factor de ramificación efectivo $b^*$ en $1.66$ frente a $2.02$ de A\* Base y $2.63$ de DFS.

---

## 6. Interfaz Gráfica Interactiva

La aplicación web construida en **React + TypeScript + HTML5 Canvas** (`src/App.tsx`, `src/components/MapCanvas.tsx`) permite:

1. **Selección sin editar código:** Cambiar entre los 5 escenarios, los 6 algoritmos, ajustar en vivo $T_{\max}$ y $K_{\min}$ mediante controles deslizantes, y hacer clic directamente en cualquier POI del mapa para fijar el punto de caída inicial.
2. **Visualización clara sobre el mapa real de Fortnite:** Permite alternar entre el mapa limpio y el mapa original con cofres de Fortnite.gg, mostrando los pesos de viaje (`s`) y diferenciando carreteras (sólidas doradas) y cruces de agua (punteadas cian).
3. **Animación paso a paso de la exploración:** Diferencia visualmente estados **en frontera** (cian), **expandidos** (ámbar), **descartados/podados** (rojo carmesí) y la **ruta solución final** (dorado brillante con flechas direccionales y orden numerado `1 → 2 → ...`), o muestra un aviso rojo explícito si no existe solución.
4. **Métricas en tiempo real separadas:** Presenta de forma independiente el *Tiempo Algoritmo (ms)* y el *Tiempo Animación (s)*, junto con cofres totales, tiempo de tormenta, nodos expandidos, podados, frontera máxima, $b^*$, costo $g(\text{GOAL})$ y una tabla comparativa simultánea de los 6 algoritmos.

---

## 7. Conclusiones y Trabajo Futuro

### 7.1 Discusión Honesta: ¿Cuándo Conviene Cada Algoritmo?

- **Cuándo conviene `Pirate-A*`:** En escenarios medianos, difíciles y extremos ($T_{\max} \ge 150\text{ s}$) o con cuotas estrictas $K_{\min}$, donde la explosión combinatoria domina. Al reducir las expansiones en un **67 %–72 % frente a A\* Base** y **82 % frente a UCS** garantizando **100 % de optimalidad**, es claramente la mejor opción exacta para instancias profundas o con memoria limitada.
- **Cuándo conviene `A* Base` o `UCS`:** En escenarios muy pequeños ($N \le 8$, $T_{\max} \le 100\text{ s}$), el número total de nodos es tan bajo ($< 10$) que el costo computacional por nodo de resolver la mochila fraccional ($O(k^2 + k \log k)$) en `Pirate-A*` iguala o supera ligeramente en microsegundos el tiempo total de `A* Base` ($0.064\text{ ms}$ vs $0.052\text{ ms}$). El punto de cruce en tiempo real de reloj ocurre a partir de $T_{\max} \approx 270$–$300\text{ s}$, donde el ahorro exponencial en expansiones compensa el costo por evaluación heurística.
- **Cuándo conviene `Greedy Best-First Search`:** Cuando se requiere una respuesta casi instantánea ($< 0.15\text{ ms}$, 4–6 expansiones) en tiempo real sin necesidad de optimalidad; sin embargo, su pérdida de calidad es severa (0 % de optimalidad en niveles Medio, Difícil y Extremo, perdiendo en promedio 50 cofres en el nivel Extremo).

### 7.2 Limitaciones y Trabajo Futuro

1. **Naturaleza estática del entorno:** El modelo asume que todos los cofres aparecen con probabilidad 1 y que ningún oponente saquea POIs durante la ruta. Como trabajo futuro, se puede extender el estado a un **MDP (Proceso de Decisión de Márkov)** con probabilidades de aparición de cofres y riesgo dinámico de combate por POI.
2. **Tormenta dinámica por fases:** Actualmente $T_{\max}$ es una cota global; modelar el cierre radial del círculo de tormenta (invalidando POIs periféricos en función de $t$) enriquecería las restricciones espaciales.
3. **Optimización de $h_{\text{pirate}}$:** Precalcular arreglos ordenados de entrada mínima o usar una relajación de Árbol de Expansión Mínima (MST) combinada con mochila 0-1 exacta para subconjuntos pequeños podría estrechar aún más la cota y reducir la sobrecarga por nodo.

