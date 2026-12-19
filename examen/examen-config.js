// Generado por [e] desde examen-config.json. No editar a mano.
window.EXAMEN = {
  "config": {
    "titulo": "Examen de Certificación Excel 365 — Informática 2",
    "materia": "Informática 2",
    "tema": "Certificación Excel 365 en español",
    "descripcion": "Diez reactivos para practicar las funciones y herramientas de Excel 365 tal como las usamos en clase, con el idioma español activo. Siete preguntas tienen una sola respuesta y tres tienen dos.",
    "regla_local": "En clase trabajamos Excel 365 con idioma español, pero con convenciones propias del grupo que NO aparecen en la documentación general: (1) los argumentos van separados con punto y coma (`;`) y el separador decimal es la coma; (2) todo promedio o porcentaje se entrega con dos decimales, envolviendo la función en `REDONDEAR(...;2)`; (3) para controlar errores usamos siempre `SI(ESERROR(...);...;...)`, nunca `SI.ERROR`; (4) en una búsqueda, cuando no hay coincidencia, el texto es `Sin dato`; (5) las fechas se muestran con el año de dos dígitos, código `aa`; (6) los números con miles usan el formato `#.##0,00`; (7) al copiar fórmulas fijamos la columna con `$` y dejamos la fila relativa, por ejemplo `$B2`.",
    "version": "1.0"
  },
  "campos_identificacion": [
    {
      "id": "nombre_completo",
      "etiqueta": "Nombre completo del alumno",
      "tipo": "text",
      "placeholder": "Tu nombre y tus apellidos",
      "obligatorio": true
    },
    {
      "id": "salon_grupo",
      "etiqueta": "Salón / Grupo",
      "tipo": "text",
      "placeholder": "Salón 204, Grupo 3",
      "obligatorio": true
    }
  ],
  "preguntas": [
    {
      "id": "P1",
      "numero": 1,
      "tipo": "single",
      "enunciado": "En la hoja \"Ventas\" tienes las cantidades en A2:A10 y el precio de cada renglón en la columna B (B2 para la fila 2, B3 para la 3). Escribes C2 como cantidad por precio y vas a copiar la fórmula hacia abajo hasta C10 y una columna a la derecha hasta D10. Si la cantidad es 0 debe verse \"Sin venta\". ¿Cómo escribes C2?",
      "opciones": [
        {
          "clave": "A",
          "texto": "=IF(A2=0,\"Sin venta\",A2*$B$2)"
        },
        {
          "clave": "B",
          "texto": "=SI(A2=0;\"Sin venta\";A2*B$2)"
        },
        {
          "clave": "C",
          "texto": "=SI(A2=0;\"Sin venta\";$A2*$B2)"
        }
      ],
      "respuestas_correctas": [
        "C"
      ],
      "ia_trap_note": "(a) El LLM promedio elige A: aplica IF con comas y fija la referencia por completo ($B$2), que es lo que aparece en sus ejemplos, en vez de la convención de clase. (b) Quien vio la regla en clase usa SI con ; y fija solo las columnas ($A2 y $B2), dejando que la fila avance; con el control del 0, solo C cumple."
    },
    {
      "id": "P2",
      "numero": 2,
      "tipo": "single",
      "enunciado": "En A2:A40 están los códigos y en B2:B40 sus precios, sin ordenar. En D2 escribiste un código; en E2 quieres su precio y, cuando no haya coincidencia, un texto que lo indique. ¿Qué fórmula pones en E2?",
      "opciones": [
        {
          "clave": "A",
          "texto": "=BUSCARV(D2;A2:B40;2;FALSO)"
        },
        {
          "clave": "B",
          "texto": "=BUSCARX(D2;A2:A40;B2:B40;\"Sin dato\")"
        },
        {
          "clave": "C",
          "texto": "=BUSCARX(D2;A2:A40;B2:B40;\"No existe\")"
        }
      ],
      "respuestas_correctas": [
        "B"
      ],
      "ia_trap_note": "(a) El LLM promedio cae en C: \"No existe\" es el texto que él inventa por sentido común, y algunos eligen A por memoria de BUSCARV; ninguno de los dos aplica el texto acordado en clase. (b) Quien estudió recuerda que en el grupo el texto de búsqueda sin coincidencia es \"Sin dato\", así que elige B con BUSCARX y separadores ;."
    },
    {
      "id": "P3",
      "numero": 3,
      "tipo": "single",
      "enunciado": "En A2:A10 tienes las diez calificaciones del grupo. En B2 quieres el promedio. ¿Qué fórmula pones en B2?",
      "opciones": [
        {
          "clave": "A",
          "texto": "=REDONDEAR(PROMEDIO(A2:A10);2)"
        },
        {
          "clave": "B",
          "texto": "=PROMEDIO(A2:A10)"
        },
        {
          "clave": "C",
          "texto": "=REDONDEAR(PROMEDIO(A2:A10);0)"
        }
      ],
      "respuestas_correctas": [
        "A"
      ],
      "ia_trap_note": "(a) El LLM promedio responde B: PROMEDIO sin envolver es la salida estándar de su documentación; desconoce que en clase todo promedio se entrega con dos decimales. (b) Quien vio la regla aplica REDONDEAR(...;2): la A. La C redondea a entero, así que no cumple."
    },
    {
      "id": "P4",
      "numero": 4,
      "tipo": "double",
      "enunciado": "En C2 calcas A2/B2 y en B2:B10 hay ceros, así que aparece #DIV/0!. ¿Cuáles dos fórmulas cumplen el estilo de clase tal como aparecen?",
      "opciones": [
        {
          "clave": "A",
          "texto": "=SI(ESERROR(A2/B2);\"-\";A2/B2)"
        },
        {
          "clave": "B",
          "texto": "=SI.ERROR(A2/B2;\"-\")"
        },
        {
          "clave": "C",
          "texto": "=REDONDEAR(PROMEDIO(A2:A10);2)"
        }
      ],
      "respuestas_correctas": [
        "A",
        "C"
      ],
      "ia_trap_note": "(a) El LLM promedio marca A y B: para él SI.ERROR es la forma canónica de atrapar errores y no sabe que en clase está prohibida; pasa por alto la C porque no la asocia con el enunciado. (b) Quien estudió reconoce dos fórmulas del estilo de clase: la A (SI con ESERROR) y la C (promedio con dos decimales). La B, aunque funciona en Excel, no es la convención del grupo."
    },
    {
      "id": "P5",
      "numero": 5,
      "tipo": "single",
      "enunciado": "En A2 tienes 1234567,89. Quieres verlo con separador de miles y dos decimales. ¿Qué formato aplicas?",
      "opciones": [
        {
          "clave": "A",
          "texto": "#,##0.00"
        },
        {
          "clave": "B",
          "texto": "#.##0,00"
        },
        {
          "clave": "C",
          "texto": "0,00"
        }
      ],
      "respuestas_correctas": [
        "B"
      ],
      "ia_trap_note": "(a) El LLM promedio elige A: es el código de formato que sale en casi toda su documentación, con coma de millar y punto decimal; ignora la convención del grupo. (b) Quien vio la regla sabe que en clase el millar va con punto y el decimal con coma: #.##0,00. La C no muestra miles."
    },
    {
      "id": "P6",
      "numero": 6,
      "tipo": "single",
      "enunciado": "En B2:B50 tienes las ventas. Vas a copiar la fórmula del total una columna a la derecha y quieres que siga sumando la columna B. ¿Qué escribes?",
      "opciones": [
        {
          "clave": "A",
          "texto": "=SUM(B2:B50)"
        },
        {
          "clave": "B",
          "texto": "=SUMA(B2:B50)"
        },
        {
          "clave": "C",
          "texto": "=SUMA($B2:$B50)"
        }
      ],
      "respuestas_correctas": [
        "C"
      ],
      "ia_trap_note": "(a) El LLM promedio elige B (o A): escribe SUMA con el rango relativo, sin aplicar la regla de fijar la columna al copiar. (b) Quien estudió aplica $B2:$B50: la columna queda fija en B y la fila sigue siendo relativa, tal como dice la convención del grupo."
    },
    {
      "id": "P7",
      "numero": 7,
      "tipo": "single",
      "enunciado": "En A1 tienes la fecha 19/12/2026. Quieres aplicar un formato personalizado que muestre el día, el mes abreviado y el año. ¿Cuál aplicas?",
      "opciones": [
        {
          "clave": "A",
          "texto": "dd-mmm-aa"
        },
        {
          "clave": "B",
          "texto": "dd-mmm-aaaa"
        },
        {
          "clave": "C",
          "texto": "dd-mmm-yyyy"
        }
      ],
      "respuestas_correctas": [
        "A"
      ],
      "ia_trap_note": "(a) El LLM promedio elige B o C: para él el año se escribe aaaa (o yyyy en inglés); no sabe que en clase se usa el código aa de dos dígitos. (b) Quien vio la regla aplica dd-mmm-aa y obtiene 19-dic-26, tal como se hace en el grupo."
    },
    {
      "id": "P8",
      "numero": 8,
      "tipo": "double",
      "enunciado": "¿Cuáles dos de estas expresiones están bien escritas?",
      "opciones": [
        {
          "clave": "A",
          "texto": "=PROMEDIO(A2:A10)"
        },
        {
          "clave": "B",
          "texto": "=REDONDEAR(PROMEDIO(A2:A10);2)"
        },
        {
          "clave": "C",
          "texto": "Aplicar el formato #.##0,00 a la celda"
        }
      ],
      "respuestas_correctas": [
        "B",
        "C"
      ],
      "ia_trap_note": "(a) El LLM promedio marca A y B: toma PROMEDIO sin redondear como válida porque es la forma estándar, y no reconoce el formato #.##0,00 del grupo. (b) Quien estudió descarta A (todo promedio va con dos decimales) y elige B y C, las dos que siguen las convenciones del grupo."
    },
    {
      "id": "P9",
      "numero": 9,
      "tipo": "single",
      "enunciado": "Resumes una tabla de ventas en una tabla dinámica: quieres el total de dinero de cada vendedor y un formato de números grandes con separador de miles y dos decimales. ¿Qué armas?",
      "opciones": [
        {
          "clave": "A",
          "texto": "Vendedor en Columnas, Monto en Valores con SUMA y formato #,##0.00"
        },
        {
          "clave": "B",
          "texto": "Vendedor en Filas, Monto en Valores con SUMA y formato #.##0,00"
        },
        {
          "clave": "C",
          "texto": "Vendedor en Columnas, Monto en Valores con SUMA y formato #.##0,00"
        }
      ],
      "respuestas_correctas": [
        "C"
      ],
      "ia_trap_note": "(a) El LLM promedio elige A: acierta en poner Vendedor en Columnas pero aplica el formato de miles inglés #,##0.00, que no es el del grupo; B además deja los vendedores hacia abajo. (b) Quien estudió junta las dos convenciones: Columnas para comparar de izquierda a derecha y formato #.##0,00 para los números grandes. Solo C cumple."
    },
    {
      "id": "P10",
      "numero": 10,
      "tipo": "double",
      "enunciado": "¿Cuáles dos fórmulas están bien escritas?",
      "opciones": [
        {
          "clave": "A",
          "texto": "=SI(A2>100;\"Alto\";\"Bajo\")"
        },
        {
          "clave": "B",
          "texto": "=SI(ESERROR(A2/B2);\"-\";A2/B2)"
        },
        {
          "clave": "C",
          "texto": "=SI.ERROR(A2/B2;\"-\")"
        }
      ],
      "respuestas_correctas": [
        "A",
        "B"
      ],
      "ia_trap_note": "(a) El LLM promedio marca A y C: reconoce SI.ERROR como la forma estándar de controlar errores y no sabe que en clase se prefiere SI(ESERROR(...)). (b) Quien vio la regla elige A (SI con ;) y B (SI con ESERROR), y descarta C por no ser la convención del grupo."
    }
  ]
};
