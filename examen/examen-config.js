// Generado por [e] desde examen-config.json. No editar a mano.
window.EXAMEN = {
  "config": {
    "titulo": "Examen de Certificación Excel 365 — Informática 2",
    "materia": "Informática 2",
    "tema": "Certificación Excel 365 en español",
    "descripcion": "Diez reactivos para practicar las funciones y herramientas de Excel 365 tal como las usamos en clase, con el idioma español activo. Siete preguntas tienen una sola respuesta y tres tienen dos.",
    "regla_local": "En clase trabajamos Excel 365 con el idioma español activo: los nombres de las funciones van en español (`SUMA`, `PROMEDIO`, `BUSCARX`, `SI`, `SI.ERROR`, `CONTAR.SI`) y los argumentos se separan con punto y coma (`;`). El separador decimal es la coma.",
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
      "enunciado": "En la hoja \"Ventas\" tienes el precio de un artículo en B2 y las cantidades en A2:A10. Quieres poner en C2 el importe y arrastrar la fórmula hasta C10: cada fila debe usar su cantidad, siempre el precio de B2, y si la cantidad es 0 debe verse \"Sin venta\" en lugar de 0. ¿Cómo la escribes?",
      "opciones": [
        {
          "clave": "A",
          "texto": "=SI(A2=0;\"Sin venta\";A2*$B$2)"
        },
        {
          "clave": "B",
          "texto": "=IF(A2=0,\"Sin venta\",A2*$B$2)"
        },
        {
          "clave": "C",
          "texto": "=SI(A2=0;\"Sin venta\";A2*B2)"
        }
      ],
      "respuestas_correctas": [
        "A"
      ],
      "ia_trap_note": "(a) El LLM promedio escribe la opción B: IF con comas, porque casi todos sus ejemplos de condicionales están en inglés; al forzar el español se le cuela la coma y ahí la fórmula marca error. También suele olvidar fijar el precio y se va por la C (=A2*B2), donde B2 se convierte en B3, B4 al arrastrar. (b) El alumno que trabajó en español usa SI con punto y coma y sabe que $B$2 se queda quieto mientras baja la cantidad: por eso =SI(A2=0;\"Sin venta\";A2*$B$2) cumple las tres condiciones a la vez."
    },
    {
      "id": "P2",
      "numero": 2,
      "tipo": "single",
      "enunciado": "En la hoja \"Ventas\" están los códigos de producto en A2:A20 y sus precios en B2:B20. Los códigos no están ordenados. Quieres buscar en D2 el precio del código escrito ahí y que, si no lo encuentra, aparezca la palabra \"No existe\". ¿Qué fórmula conviene?",
      "opciones": [
        {
          "clave": "A",
          "texto": "=BUSCARX(D2;A2:A20;B2:B20;\"No existe\")"
        },
        {
          "clave": "B",
          "texto": "=BUSCARV(D2;A2:B20;2;FALSO)"
        },
        {
          "clave": "C",
          "texto": "=BUSCARX(D2;A2:A20;\"No existe\")"
        }
      ],
      "respuestas_correctas": [
        "A"
      ],
      "ia_trap_note": "(a) El LLM promedio saca la opción B por memoria: BUSCARV es la respuesta clásica de sus ejemplos, aunque no da el 'No existe' de forma limpia y obliga a contar columnas por índice; también es común que escriba BUSCARX con solo tres argumentos (opción C), copiando la forma de BUSCARV. (b) El alumno que trabajó en español sabe que BUSCARX recibe el valor buscado, la columna donde buscar, la columna de la que trae el resultado y el texto para cuando no hay coincidencia, todo separado con ; y sin importar que los códigos estén desordenados."
    },
    {
      "id": "P3",
      "numero": 3,
      "tipo": "single",
      "enunciado": "En A2 tienes la calificación de un alumno. En B2 quieres que aparezca \"Excelente\" si sacó 90 o más, \"Aprobado\" si quedó entre 60 y 89, y \"Reprobado\" si bajó de 60. ¿Qué fórmula pones en B2?",
      "opciones": [
        {
          "clave": "A",
          "texto": "=SI(A2>=90;\"Excelente\";SI(A2>=60;\"Aprobado\";\"Reprobado\"))"
        },
        {
          "clave": "B",
          "texto": "=SI(A2>=90;\"Excelente\";SI(A2>60;\"Aprobado\";\"Reprobado\"))"
        },
        {
          "clave": "C",
          "texto": "=IF(A2>=90,\"Excelente\",IF(A2>=60,\"Aprobado\",\"Reprobado\"))"
        }
      ],
      "respuestas_correctas": [
        "A"
      ],
      "ia_trap_note": "(a) El LLM promedio elige la opción C porque sus ejemplos de anidamiento están en inglés con IF y comas; cuando intenta hacerlo en español, suele escribir el segundo comparador como >60 y se le cuela el caso exacto de 60. (b) El alumno que estudió en español usa SI con ; y entiende que 'entre 60 y 89' incluye el 60, así que el segundo SI debe ser >=60 (opción A); la opción B deja a quien sacó exactamente 60 como 'Reprobado'."
    },
    {
      "id": "P4",
      "numero": 4,
      "tipo": "double",
      "enunciado": "En C2 calculas el costo unitario con =A2/B2, pero varios precios en B2:B10 son 0 y te aparece #DIV/0!. Quieres que en esos casos se vea un guion \"-\" en lugar del error al arrastrar la fórmula. ¿Cuáles dos fórmulas lo logran?",
      "opciones": [
        {
          "clave": "A",
          "texto": "=SI.ERROR(A2/B2;\"-\")"
        },
        {
          "clave": "B",
          "texto": "=SI(ESERROR(A2/B2);\"-\";A2/B2)"
        },
        {
          "clave": "C",
          "texto": "=IFERROR(A2/B2,\"-\")"
        }
      ],
      "respuestas_correctas": [
        "A",
        "B"
      ],
      "ia_trap_note": "(a) El LLM promedio señala la opción C: IFERROR es la función que recuerda en inglés y con coma, y muchas veces da por hecho que es la única forma de hacerlo. (b) El alumno que estudió reconoce que en español esa función se llama SI.ERROR y que el guion se separa con ;, y además sabe que ESERROR devuelve VERDADERO o FALSO y permite armar lo mismo con un SI. Por eso A y B atrapan el #DIV/0!, mientras que C no funciona porque esa función no existe escrita así en español."
    },
    {
      "id": "P5",
      "numero": 5,
      "tipo": "single",
      "enunciado": "En la hoja \"Ventas\" tienes las ventas de enero a diciembre en B2:B13. Quieres el total del año en E2 y el promedio mensual en E3. ¿Qué par de fórmulas es correcto?",
      "opciones": [
        {
          "clave": "A",
          "texto": "Total: =SUMA(B2:B13) y promedio: =PROMEDIO(B2:B13)"
        },
        {
          "clave": "B",
          "texto": "Total: =SUM(B2:B13) y promedio: =AVERAGE(B2:B13)"
        },
        {
          "clave": "C",
          "texto": "Total: =SUMA(B2:B13) y promedio: =SUMA(B2:B13)/11"
        }
      ],
      "respuestas_correctas": [
        "A"
      ],
      "ia_trap_note": "(a) El LLM promedio escribe la opción B con SUM y AVERAGE, nombres en inglés, y cuando calcula el promedio a mano se le ocurre dividir entre 11 (opción C) por contar mal los meses. (b) El alumno que estudió sabe que en español son SUMA y PROMEDIO y que de enero a diciembre hay 12 celdas (B2:B13), así que PROMEDIO(B2:B13) ya divide entre 12 sin necesidad de escribir la división."
    },
    {
      "id": "P6",
      "numero": 6,
      "tipo": "single",
      "enunciado": "En A2:A50 están los nombres de los vendedores y en B2:B50 el monto de cada venta. Quieres contar cuántas ventas superan los 1000 y, aparte, sumar solo esas ventas. ¿Qué fórmulas usas?",
      "opciones": [
        {
          "clave": "A",
          "texto": "=CONTAR.SI(B2:B50;\">1000\") y =SUMAR.SI(B2:B50;\">1000\")"
        },
        {
          "clave": "B",
          "texto": "=COUNTIF(B2:B50,\">1000\") y =SUMIF(B2:B50,\">1000\")"
        },
        {
          "clave": "C",
          "texto": "=CONTAR.SI(B2:B50;1000) y =SUMAR.SI(B2:B50;1000)"
        }
      ],
      "respuestas_correctas": [
        "A"
      ],
      "ia_trap_note": "(a) El LLM promedio contesta con COUNTIF y SUMIF y coma separadora (opción B) porque son los nombres que aparecen en casi toda su documentación; al intentar traducirlos, a veces deja el criterio como el número 1000 sin el signo > (opción C). (b) El alumno que estudió escribe CONTAR.SI y SUMAR.SI con ; y pone el criterio como texto \">1000\", porque 'mayores a 1000' no es lo mismo que 'iguales a 1000'."
    },
    {
      "id": "P7",
      "numero": 7,
      "tipo": "single",
      "enunciado": "En A2 tienes el valor 1234,5678 (recuerda que aquí la coma es el decimal) y quieres que en B2 se vea redondeado a dos decimales, o sea 1234,57. ¿Qué fórmula escribo?",
      "opciones": [
        {
          "clave": "A",
          "texto": "=REDONDEAR(A2;2)"
        },
        {
          "clave": "B",
          "texto": "=ROUND(A2,2)"
        },
        {
          "clave": "C",
          "texto": "=REDONDEAR(A2;3)"
        }
      ],
      "respuestas_correctas": [
        "A"
      ],
      "ia_trap_note": "(a) El LLM promedio escribe =ROUND(A2,2): función en inglés y coma para separar argumentos, y si pone el número directo usa punto decimal. (b) El alumno que estudió con el idioma español activo usa REDONDEAR, separa los argumentos con ; y deja que la coma sea solo para el decimal, así que REDONDEAR(A2;2) muestra 1234,57. La opción C pide tres decimales y daría 1234,568."
    },
    {
      "id": "P8",
      "numero": 8,
      "tipo": "double",
      "enunciado": "Escribiste 19/12/2026 en A1 y Excel lo tomó como fecha. Quieres que se vea exactamente así: 19-dic-2026. ¿Cuáles dos formas lo consiguen?",
      "opciones": [
        {
          "clave": "A",
          "texto": "Aplicar el formato personalizado dd-mmm-aaaa a la celda A1"
        },
        {
          "clave": "B",
          "texto": "Aplicar el formato personalizado dd-mmm-yyyy a la celda A1"
        },
        {
          "clave": "C",
          "texto": "Escribir en otra celda =TEXTO(A1;\"dd-mmm-aaaa\")"
        }
      ],
      "respuestas_correctas": [
        "A",
        "C"
      ],
      "ia_trap_note": "(a) El LLM promedio propone la opción B porque recuerda los códigos de formato de Excel en inglés, donde el año se escribe yyyy; en español ese código no se interpreta como año. (b) El alumno que estudió sabe que en español el año es aaaa, que el mes abreviado de diciembre sale como dic y que los argumentos de TEXTO van con ;. Con el formato dd-mmm-aaaa o con =TEXTO(A1;\"dd-mmm-aaaa\") se obtiene 19-dic-2026."
    },
    {
      "id": "P9",
      "numero": 9,
      "tipo": "single",
      "enunciado": "Tienes una tabla de ventas con las columnas Vendedor, Producto y Monto. La vas a poner en una tabla dinámica para una presentación: quieres que los vendedores salgan uno junto a otro, de izquierda a derecha, y abajo el total de dinero de cada uno. Sin escribir fórmulas, ¿qué armas?",
      "opciones": [
        {
          "clave": "A",
          "texto": "Una tabla dinámica con Vendedor en Columnas y Monto en Valores, resumido con SUMA"
        },
        {
          "clave": "B",
          "texto": "Una tabla dinámica con Vendedor en Filas y Monto en Valores, resumido con SUMA"
        },
        {
          "clave": "C",
          "texto": "Una tabla dinámica con Vendedor en Valores y Monto en Columnas, resumido con SUMA"
        }
      ],
      "respuestas_correctas": [
        "A"
      ],
      "ia_trap_note": "(a) El LLM promedio contesta la opción B casi sin leer: en sus ejemplos la categoría siempre va en Filas y el dinero en Valores, así que ignora el detalle de que aquí los vendedores deben salir 'de izquierda a derecha'. La C invierte los dos campos, otro error típico cuando intenta acomodar la presentación. (b) El alumno que leyó con atención entiende que 'de izquierda a derecha' significa Columnas, deja Monto en Valores con SUMA para el total de dinero y elige A. La B seguiría dando los vendedores hacia abajo, no uno junto a otro."
    },
    {
      "id": "P10",
      "numero": 10,
      "tipo": "double",
      "enunciado": "En tu Excel 365 con idioma español activo vas a escribir fórmulas en la hoja \"Ventas\". ¿Cuáles de estas están bien escritas tal como aparecen?",
      "opciones": [
        {
          "clave": "A",
          "texto": "=SI(A2>100;\"Alto\";\"Bajo\")"
        },
        {
          "clave": "B",
          "texto": "=SI(A2>100,\"Alto\",\"Bajo\")"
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
      "ia_trap_note": "(a) El LLM promedio da por válida la opción B porque en la mayoría de sus ejemplos los argumentos van separados con coma. (b) El alumno que estudió en español sabe que el separador de argumentos es ; y que la coma queda reservada para los decimales: por eso =SI(A2>100;\"Alto\";\"Bajo\") y =REDONDEAR(PROMEDIO(A2:A10);2) son correctas, mientras que la versión con comas marca error de sintaxis."
    }
  ]
};
