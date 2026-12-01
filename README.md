Elegir, formalizar matemáticamente y resolver un problema de búsqueda con restricciones inspirado en una situación real, proponiendo una mejora o aporte propio claro (por ejemplo, diseñar una función heurística h(n) pensada para el problema y explicar si es admisible o consistente, proponer una combinación o ajuste de algoritmos, o definir una forma más eficiente de representar los estados). Se deberá implementar y comparar con números claros la propuesta frente a al menos dos algoritmos base estudiados en clase, usando pruebas reproducibles, y construir una interfaz gráfica interactiva para ver en tiempo real cómo explora el algoritmo y cuál es la solución final.

Objetivos: 
Definir de forma matemática el espacio de estados, el estado inicial, el estado o estados meta, las acciones posibles, cómo se pasa de un estado a otro, el costo de cada paso y las restricciones del problema.
Diseñar y justificar una propuesta propia (una heurística, una variante o un modelo de estados) y compararla con al menos dos algoritmos base vistos en el curso.
Crear una interfaz gráfica interactiva que muestre paso a paso o en tiempo real cómo se exploran los estados, cómo crece la frontera y cuál es la solución encontrada.
Probar el sistema en escenarios de distinta dificultad y analizar los resultados con datos y gráficas en un documento técnico con formato de artículo.
Entregables: 
1. Interfaz Gráfica interactiva. Debe cumplir funcionalmente con los siguientes puntos:
Permitir elegir qué algoritmo o variante ejecutar y cargar o cambiar escenarios de prueba sin tener que editar el código.
Dibujar claramente el problema (grafo con pesos, cuadrícula con obstáculos, mapa o tablero).
Mostrar una animación o rastro visual de cómo se van explorando los estados (distinguiendo qué se está por revisar, qué ya se revisó y qué se descartó).
Marcar de forma evidente la ruta o solución final (o indicar si no hay solución).
Mostrar las métricas reales de ejecución, midiendo por separado lo que tarda el algoritmo de búsqueda y lo que tarda la animación en pantalla (tiempo de búsqueda en ms, costo total, número de pasos, nodos expandidos y qué tan rápido se ramifica la búsqueda, entre otras.)
Metodología: Qué estructuras de datos usaron (colas de prioridad, conjuntos de visitados, etc.), pseudocódigo de su propuesta, cómo se conecta la interfaz con los algoritmos sin mezclar todo en un solo bloque y cómo midieron las pruebas.
Experimentos y Resultados: Descripción de las pruebas en distintos niveles de dificultad (mínimo 3 niveles, repitiendo corridas y fijando semilla si hay azar), tablas y gráficas con promedio y dispersión (desviación estándar) de tiempo, nodos expandidos y costo, cómo cambia el rendimiento al crecer el problema y capturas de la interfaz funcionando.
Conclusiones y Trabajo Futuro: Discusión honesta sobre cuándo conviene su propuesta y cuándo conviene otro algoritmo, qué limitaciones o posibles fallos tiene el experimento y qué se podría mejorar después.