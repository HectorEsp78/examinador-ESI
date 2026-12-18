// Preguntas que no cuentan para la nota porque su tema no entra en esa prueba.
//
// Curso 2026/27: «Comunicación indirecta» entró en la Prueba 1 de Sistemas
// Distribuidos, así que no entra en la Prueba 2. La selección está hecha a mano.
// Las preguntas de multidifusión sobre orden, fiabilidad, grupos o transporte sí
// cuentan: en los exámenes van con coordinación, no con comunicación indirecta.
//
// Para que todo vuelva a puntuar, deja QUESTIONS vacío: {}.

export const EXCLUDED_TOPIC = "Comunicación indirecta";

const range = (from, to) =>
  Array.from({ length: to - from + 1 }, (_, index) => `q${from + index}`);

const QUESTIONS = {
  "ssdd-2526-p2": range(1, 4),
  "ssdd-2526-p2x-es": range(1, 8),
  "ssdd-2425-p2": range(1, 4),
  "ssdd-2425-p2x": range(1, 4),
  "ssdd-2324-p2": range(1, 5),
  "ssdd-2324-p2x": range(1, 5),
  "ssdd-2223-p2": range(1, 5),
  "ssdd-2223-p2x": range(1, 6),
  "ssdd-2122-p2": range(1, 5),
  "ssdd-2122-p2x": range(1, 5),
  "ssdd-2021-p2": range(18, 23),
  "ssdd-2021-p2x": range(7, 12),
  "ssdd-1920-p2": range(1, 12),
  "ssdd-1920-p2x": range(1, 5),
  "ssdd-1718-p2": range(1, 6),
  "ssdd-1718-p2x": range(13, 14),
  "ssdd-1516-p2": range(13, 15),
  "ssdd-1415-p2": ["q2", "q12", "q13"],
};

const excludedByExam = new Map(
  Object.entries(QUESTIONS).map(([examId, qids]) => [examId, new Set(qids)])
);

export function isExcluded(examId, qid) {
  return excludedByExam.get(examId)?.has(qid) ?? false;
}
