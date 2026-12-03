export type PackageDisplayEs = {
  title?: string;
  context?: string;
  goals?: string[];
  constraints?: string[];
  openingText?: string;
  learnerCue?: string;
  hints?: Record<string, string>;
};

export const packagesEs: Record<string, PackageDisplayEs> = {
  "spin-discovery": {
    title: "Descubrimiento SPIN — Llamada en frío a VP de Ops",
    context:
      "Eres un AE llamando a Alex Rivera, VP de Operaciones en Northline Logistics. Fallaron los SLA el trimestre pasado. Tu objetivo es descubrir el dolor con SPIN y agendar una sesión de trabajo — no hacer demo ni hablar de precio.",
    goals: [
      "Descubrir un problema operativo concreto",
      "Explorar la implicación / costo de no actuar",
      "Asegurar un siguiente paso claro",
    ],
    constraints: [
      "No pitches funciones del producto demasiado pronto",
      "No hables de descuentos",
    ],
    openingText:
      "Alex Rivera, Ops en Northline — tengo unos cinco minutos. ¿De qué se trata?",
    learnerCue:
      "Eres el AE en esta llamada en frío. Saluda a Alex y define una agenda clara — aún no hagas pitch.",
    hints: {
      discovery:
        "Pregunta por un fallo operativo concreto (SLA, horas extra o traspasos) — luego indaga qué le cuesta al equipo.",
      next_step:
        "Haz que Alex diga qué desbloquearía mejorar el problema, luego propone una sesión de trabajo corta — no una demo.",
    },
  },
  "meddic-qualify": {
    title: "MEDDIC — Calificar Metrics y Economic Buyer",
    openingText:
      "Jordan Lee, RevOps — mira, ya quemamos un trimestre en un piloto que no llegó a nada. Tengo unos minutos: ¿por qué esta llamada debería ser distinta?",
    learnerCue:
      "Eres el AE. Califica Metrics y Economic Buyer — no hagas demo.",
  },
  "star-behavioral": {
    title: "STAR — Entrevista conductual",
    openingText:
      "Hola {{learnerFirstName}} — soy Morgan Adeyemi, hiring manager. Gracias por hacerte el tiempo. Me gustaría oír sobre una vez que tuviste un conflicto real con un compañero o stakeholder: ¿qué pasó y cómo lo manejaste?",
    learnerCue:
      "Eres el candidato. Cuenta una historia clara; Morgan profundizará en los detalles.",
  },
  "ai-eng-project-story": {
    title: "LOPRP — Historia de proyecto de AI Engineering",
    context:
      "Entrevista de AI Engineering. Tú eres el candidato; Priya Okonkwo es la hiring manager. Es una conversación en vivo sobre un proyecto de producto con LLM que construiste — no un recorrido del CV ni un formulario. Apunta a unos cuatro minutos en la historia y luego follow-ups.",
    goals: [
      "Di quién lo usó y qué problema les resolvió",
      "Deja claro si fue una demo o si lo usaron personas reales",
      "Asume dos decisiones que tomaste, con qué te limitó y por qué elegiste",
      "Nombra algo que falló cuando la gente lo usó, cómo te enteraste y qué cambiaste",
      "Menciona la API o cómo entraban los datos, si existían",
    ],
    constraints: [
      "Quédate en rol de candidato — no entrevistes al entrevistador",
      "No empieces con una lista de frameworks o herramientas",
      "No inventes escala de producción ni usuarios que nunca tuviste",
    ],
    openingText:
      "Hola {{learnerFirstName}} — soy Priya Okonkwo, hiring manager de AI Engineering. Gracias por acompañarme. Me gustaría dedicar unos minutos a un proyecto de producto con Inteligencia Artificial o LLM que construiste: quién lo usó, qué problema resolvió, y qué quitarías si lo reconstruyeras en dos semanas.",
    learnerCue:
      "Eres el candidato. Cuenta una historia de proyecto clara; Priya profundizará en tradeoffs y evidencia.",
    hints: {
      five_step:
        "Nombra qué te limitó, compara opciones reales, elige una por esa razón, di cómo falla y cómo lo medirías.",
    },
  },
};
