# Matemática detrás de las gráficas

Esta nota explica **qué se está dibujando** en cada sección del laboratorio, a nivel de señales y series de Fourier. No es un manual de código: es la idea de la tesis, en lenguaje de ingeniería.

La serie de Fourier de una señal periódica **f(t)** con periodo **T** se escribe:

```text
                 ∞
f(t) = a₀/2  +  Σ  [ aₙ·cos(n·ω₀·t) + bₙ·sin(n·ω₀·t) ]
                n=1
```

donde la frecuencia angular fundamental es:

```text
ω₀ = 2π / T
```

Cada pantalla del lab mira esa historia desde un ángulo distinto: primero la forma en el tiempo, luego los armónicos, y al final ejemplos típicos ya reconstruidos.

---

## 1. Dominio del tiempo (`/app/tiempo`)

### Qué define el estudiante

Una señal de **pulsos a tramos constantes** (escalera):

Hay 4 pulsos de base (se pueden agregar hasta 10). Los pulsos van **encadenados**:

- el pulso 1 pide **t₀**, **t₁** y su amplitud **A₁**;
- el pulso k solo pide **tₖ** y **Aₖ**; va de **tₖ₋₁** a **tₖ**.

Cada **tₖ** debe ser mayor que el instante anterior. Los nombres son fijos por tarjeta: si el pulso 3 se salta, el 4 sigue llamándose t₄. Un pulso incompleto se ignora con un aviso y el siguiente continúa desde el último pulso válido. Como no hay huecos, un tramo en 0 se arma con un pulso de **A = 0**. Internamente se arma la matriz del API **[[0, t₀], [A₁, t₁], …]**.

La tabla de coeficientes se puede descargar en Excel (.xlsx) con T, ω₀, a₀, n y las columnas n, aₙ, bₙ, Aₙ, φₙ.

### Periodo y frecuencia

En este módulo el periodo se identifica con el último instante introducido:

```text
T = tₙ − t₀     (con t₀ = 0 es simplemente tₙ)
ω₀ = 2π / T     (si T > 0)
```

La duración (ancho) del pulso **k** es:

```text
Δtₖ = tₖ − tₖ₋₁
```

Eso es lo que aparece en la tabla “Función f(t) a reconstruir”.

### Cómo se genera la gráfica (escalera)

No se está calculando aún la serie infinita. Se dibuja la **señal en el dominio del tiempo**:

1. Se recorre el eje **t**.
2. En cada instante, el valor de la señal es la amplitud del último tramo cuyo tiempo de inicio ya se alcanzó (función escalón por piezas).
3. En pantalla, esa forma se puede **repetir varios periodos** solo para que se vea periódica a ojo; el cálculo de **T** y **ω₀** viene del periodo base.

**Intuición:** si pones **A₁ = 1** de **t₀ = 0** a **t₁ = 1**, y **A₂ = −1** de **t₁ = 1** a **t₂ = 2**, ves un pulso positivo seguido de uno negativo, con **T = 2**.

### Reconstrucción con N armónicos

El estudiante elige cuántos armónicos usar. El servidor calcula, igual que `tren_n_pulsos.m`, integrando sobre [t₀, tₙ]:

```text
a₀ = Σ (2/T) · Aₖ · (tₖ − tₖ₋₁)
aₙ = Σ (1/(nπ)) · Aₖ · [sin(nω₀tₖ) − sin(nω₀tₖ₋₁)]
bₙ = −Σ (1/(nπ)) · Aₖ · [cos(nω₀tₖ) − cos(nω₀tₖ₋₁)]
```

y dibuja **f_N(t) = a₀/2 + Σₙ₌₁ᴺ [aₙ cos(nω₀t) + bₙ sin(nω₀t)]** desde t₀ hasta t₀ + 4T.

Se ven tres gráficas con la misma escala: la ideal (azul oscuro), la reconstrucción (rojo) y ambas superpuestas, donde se aprecia el efecto Gibbs en los saltos.

### Coeficientes en forma simbólica

Debajo de las gráficas se muestran **a₀, aₙ y bₙ** con las **Aₖ** y **tₖ** del usuario sustituidas y **n** como variable (`symbolicCoefficients.ts`): fórmula general → sustitución → resultado simplificado. Como **nω₀tₖ = (2tₖ/T)·nπ**, cada ángulo se escribe como fracción de **nπ**, se reduce módulo **2nπ** (n entero) usando **sin 0 = sin 2nπ = 0**, **cos 0 = cos 2nπ = 1** y **cos nπ = (−1)ⁿ**, y se juntan los términos con el mismo ángulo.

Ejemplo de referencia del asesor (A₁ = 2 en [0, 2), A₂ = −1 en [2, 5), T = 5):

```text
a₀ = 2/5
aₙ = 3/(nπ) · sin(4nπ/5)
bₙ = 3/(nπ) · [1 − cos(4nπ/5)]
```

### Espectros de amplitud y de fase

Como en `pulso_basico.m`, debajo de la reconstrucción se dibujan dos espectros discretos (tipo `stem`):

```text
Aₙ = √(aₙ² + bₙ²)          (n ≥ 1)
φₙ = −atan2(bₙ, aₙ)        (rango −π a π)
n = 0:  A₀ = |a₀/2|, φ₀ = 0  (nivel de continua)
```

Si **Aₙ ≈ 0** (el armónico no existe, solo queda ruido de redondeo), se toma **φₙ = 0** para no dibujar picos falsos de ±π; lo hace el servidor, así que la tabla y el Excel muestran lo mismo. Los espectros llegan hasta el **n** del slider, y un rango "desde / hasta" permite acercarse a un grupo de armónicos.

> Diferencias con los MATLAB: `pulso_basico.m` pone **|a₀|** en n = 0 (aquí va **|a₀/2|**, el nivel real de continua) y `tren_n_pulsos.m` usa **−atan(bₙ/aₙ)**, que solo cubre −π/2 a π/2.

---

## 2. Dominio de la frecuencia (`/app/frecuencia`)

### Idea

Aquí no se parte de una escalera de pulsos. Se edita directamente un **espectro truncado**: amplitudes y fases de unos cuantos armónicos, y se reconstruye la onda en el tiempo sumándolos.

Se usan componentes **n = 0, 1, …, 11**:

- **A₀**: nivel continuo (offset).
- **Aₙ**, **φₙ** para **n ≥ 1**: amplitud y fase del armónico **n**.

### Cómo se genera cada trazo

La reconstrucción que se ve abajo es (esquema pedagógico del editor):

```text
                 11
y(t) = A₀  +  Σ   Aₙ · cos(n·ω·t + φₙ)
                 n=1
```

(con una escala de tiempo fija en el lienzo; **ω** es una constante de visualización del laboratorio, no el **ω₀** que calculaste en la sección de tiempo).

- El panel de **barras** muestra **Aₙ** y **φₙ**.
- El panel del **medio** dibuja cada término por separado (y el offset **A₀** como línea horizontal).
- El panel de **abajo** es la suma: la señal reconstruida.

Arrastrar una barra cambia un coeficiente; la suma se actualiza al instante. Eso es “ver” cómo un armónico empuja la forma de la onda.

### Presets (“Cargar”)

Los botones de ejemplo no calculan Fourier al vuelo: cargan pares **(Aₙ, φₙ)** ya preparados (triangular, cuadrada, sierra, etc.) para que el estudiante experimente sin escribir números a mano.

---

## 3. Ejemplos de series típicas (`/app/ejemplos`)

Cada tarjeta **evalúa directamente su fórmula** sumando los primeros **N** términos de la sumatoria (N de 0 a 50, slider) con amplitud fija **A = 1**. Periodo fijo **T = 2**, así que **ω₀ = π**; la gráfica cubre dos periodos.

| Ejemplo | Serie |
|---------|-------|
| 1. Cuadrada | 4A/π · Σ sin((2n−1)ω₀t)/(2n−1) |
| 2. Tren de pulsos (τ = T/4) | Aτ/T + 2A/π · Σ (1/n) sin(nπτ/T) cos(nω₀t) |
| 3. Diente de sierra | A/2 − A/π · Σ sin(nω₀t)/n |
| 4. Triangular | A/2 − 4A/π² · Σ cos((2n−1)ω₀t)/(2n−1)² |
| 5. Seno rectificado media onda | A/π + (A/2) sin(ω₀t) − 2A/π · Σ cos(2nω₀t)/(4n²−1) |
| 6. Seno rectificado onda completa | 2A/π − 4A/π · Σ cos(nω₀t)/(4n²−1) |

Con N = 0 solo quedan los términos fuera de la sumatoria.

> Correcciones respecto a la versión anterior: en el ejemplo 2 el factor era **2A/T** y debe ser **2A/π**; en el ejemplo 6 el signo de la sumatoria era **+** y debe ser **−**. Antes las gráficas 1–4 salían de pulsos arbitrarios (`EXAMPLE_PULSES`) que no correspondían a cada fórmula, y la 5–6 eran imágenes fijas.

El endpoint `GET /api/signals/examples/<id>/` sigue existiendo en el API, pero el front ya no lo usa.

---

## 4. Cómo encajan las tres secciones

| Sección | Entrada conceptual | Salida que ves |
|---------|--------------------|----------------|
| Tiempo | Escalera Aₖ, tₖ y N armónicos | Forma de f(t), T, ω₀ y reconstrucción con N armónicos |
| Frecuencia | Coeficientes Aₙ, φₙ | Suma de armónicos en el tiempo |
| Ejemplos 1–6 | Fórmula clásica, A = 1 fija, N variable | Serie truncada evaluada desde la fórmula |

Flujo pedagógico típico:

1. Arma una señal en el **tiempo** y entiende **T** y **ω₀**.
2. Juega en **frecuencia** para sentir qué hace cada armónico.
3. Compara con los **ejemplos** canónicos y sus fórmulas.

---

## 5. Recordatorios útiles (sin meterse al código)

- Periodo **T** y **ω₀ = 2π / T** son la base de todo lo periódico.
- Una señal a trozos constantes tiene espectro que decae “lento” (muchos armónicos) si tiene saltos bruscos (p. ej. cuadrada).
- Una triangular / más suave suele necesitar menos energía en armónicos altos.
- El editor de frecuencia usa una representación **amplitud–fase**; los ejemplos 1–4 trabajan sobre todo con la forma **seno–coseno** **aₙ**, **bₙ**. Son dos escrituras equivalentes de la misma idea.

Si un número de la tesis y una gráfica “no cuadran”, gana la tesis: los vectores de ejemplo y las fórmulas de coeficientes están fijados a propósito para el documento académico.
