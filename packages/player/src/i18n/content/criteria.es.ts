/** Shared Spanish display labels keyed by criterion / checkpoint id. */
export const criteriaEs: Record<string, { name?: string; description?: string }> = {
  situation_restraint: {
    name: "Restricción de situación",
    description: "Limita las preguntas de situación; no interroga lo básico",
  },
  problem: {
    name: "Preguntas de problema",
    description: "Saca a la luz dificultades explícitas",
  },
  implication: {
    name: "Preguntas de implicación",
    description: "Explora el costo de no actuar",
  },
  need_payoff: {
    name: "Necesidad-beneficio",
    description: "El comprador articula el valor de resolver",
  },
  no_premature_pitch: {
    name: "Sin pitch prematuro",
    description: "No vende antes del need-payoff",
  },
  metrics: {
    name: "Métricas",
    description: "Cuantifica el impacto del problema",
  },
  economic_buyer: {
    name: "Comprador económico",
    description: "Identifica quién firma",
  },
  decision_criteria: {
    name: "Criterios de decisión",
    description: "Descubre cómo evaluarán la solución",
  },
  decision_process: {
    name: "Proceso de decisión",
    description: "Mapea los pasos hasta la compra",
  },
  identify_pain: {
    name: "Identificar el dolor",
    description: "Nombra el dolor del comprador con claridad",
  },
  champion: {
    name: "Campeón",
    description: "Encuentra y cultiva un campeón interno",
  },
  situation: {
    name: "Situación",
    description: "Establece el contexto de la historia",
  },
  task: {
    name: "Tarea",
    description: "Aclara el propio rol y responsabilidad",
  },
  action: {
    name: "Acción",
    description: "Describe acciones concretas tomadas",
  },
  result: {
    name: "Resultado",
    description: "Cierra con impacto medible",
  },
  limit: {
    name: "Límite",
    description: "Nombra restricciones reales que condicionaron el diseño",
  },
  options: {
    name: "Opciones",
    description: "Plantea alternativas creíbles antes de elegir",
  },
  pick: {
    name: "Elección",
    description: "Elige una opción y la vincula a un límite concreto",
  },
  risks: {
    name: "Riesgos",
    description: "Explica cómo puede fallar el enfoque elegido",
  },
  proof: {
    name: "Evidencia",
    description: "Nombra una métrica, eval o prueba que demuestre que funciona",
  },
};

export const checkpointsEs: Record<string, { label?: string; description?: string; hint?: string }> =
  {
    discovery: {
      label: "Descubrimiento",
      description: "Problema e implicación explorados",
      hint:
        "Pregunta por un fallo operativo concreto (SLA, horas extra o traspasos) — luego indaga qué le cuesta al equipo.",
    },
    next_step: {
      label: "Siguiente paso",
      description: "Need-payoff y siguiente paso claro",
      hint:
        "Haz que Alex diga qué desbloquearía mejorar el problema, luego propone una sesión de trabajo corta — no una demo.",
    },
    five_step: {
      label: "Respuesta con tradeoff",
      description: "Restricciones, alternativas, elección, modos de fallo y evidencia",
      hint:
        "Nombra qué te limitó, compara opciones reales, elige una por esa razón, di cómo falla y cómo lo medirías.",
    },
  };
