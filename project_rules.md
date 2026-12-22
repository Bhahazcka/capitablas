# Reglas del Proyecto: CapiTablas (TechRep SRL)

## 1. Propósito del Proyecto
Aplicación web educativa e interactiva para niños de tercer curso de primaria diseñada para aprender y dominar las tablas de multiplicar del 1 al 10 mediante repetición auditiva, reconocimiento de voz (micrófono) y gamificación con temática de capibaras.

## 2. Arquitectura y Stack Tecnológico
- **Frontend puro (Vanilla HTML5, CSS3, JavaScript ES6+):** Sin dependencias externas pesadas para garantizar carga instantánea, compatibilidad total en móviles (Android/iOS) y despliegue directo en GitHub + Vercel.
- **Web Speech API (`speechSynthesis`):** Lectura en voz alta de las operaciones, respuestas, instrucciones y refuerzos positivos en español (`es-ES` / `es-MX` / `es-419`).
- **Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`):** Captura de respuestas habladas por el niño mediante el micrófono, con parser inteligente de números hablados (ej. "veinticuatro", "24", "es veinticuatro") y respaldo táctil automático para navegadores donde el reconocimiento de voz esté restringido (como ciertos modos en iOS).
- **Web Audio API:** Efectos de sonido sintetizados (campanitas de acierto, fanfarria de nivel completado, sonido suave de error) sin necesidad de archivos MP3 externos que puedan fallar al cargar.
- **LocalStorage:** Guardado automático del progreso por tabla (desbloqueo progresivo del 1 al 10, estrellas y medallas).

## 3. Reglas de Diseño y UX (No Negociables)
- **Responsividad 100%:** Diseño *mobile-first* probado para pantallas de teléfonos Android, iPhone (incluyendo `100dvh` y áreas seguras) y tablets/escritorio.
- **Temática Capibaras:** Paleta cálida, natural y amigable (tonos tierra suaves, verde bosque, crema, naranja mandarina y celeste agua), acompañada de ilustraciones vectoriales (SVG) propias de capibaras expresivos (feliz, escuchando, celebrando, animando).
- **Pedagogía por Repetición y Dominio:**
  1. **Fase 1 - Escucha y Repite:** El capibara recita toda la tabla en orden iluminando cada multiplicación para memorización auditiva y visual.
  2. **Fase 2 - Práctica Guiada:** Preguntas en orden donde la niña responde hablando al micrófono (o tocando botones grandes). Si falla, el capibara dice la respuesta correcta en voz alta para reforzarla.
  3. **Fase 3 - Desafío Capibara (Maestría):** 10 preguntas mezcladas. Al superar el reto con al menos 8/10 aciertos (o sin errores en modo estricto), se desbloquea la siguiente tabla y gana una medalla.
- **Pie de página obligatorio:** Todo archivo HTML principal debe incluir exactamente: `Copyright 2027. By TechRep SRL. All rights reserved.`

## 4. Estructura de Archivos
- `index.html`: Estructura principal, pantallas de selección de tablas, arena de juego, controles de voz y footer oficial.
- `styles.css`: Estilos responsivos, animaciones del capibara, tarjetas, botones táctiles grandes y diseño adaptable a iOS/Android.
- `app.js`: Lógica pedagógica, motor de voz (TTS y STT), parser numérico en español, sintetizador de sonidos y gestión de progreso.
- `project_rules.md`: Documentación viva del proyecto para continuidad entre desarrollos.

## 5. Avance y panel de padres (v2)
- `progreso.js`: niveles por tabla (Intentado, Familiar, Competente, Dominado), repaso a 1, 3 o 7 días, reanudación, panel de padres, música y confeti. Se conecta envolviendo funciones de `app.js`.
- `fiesta.css`: estilos de la versión v2.
- Los datos se guardan solo en el dispositivo (LocalStorage, clave `capitablas_avance_v1`).
