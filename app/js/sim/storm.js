/* IceStorm: gestor de topics, publicador y entrega a los suscriptores. */
import { raise } from "./engine.js";

export const newStorm = (topic, subs = []) => ({ name: "IceStorm", up: true, epoch: 1, topic, subs, failed: [] });

// topic_manager.retrieve(nombre). El topic se conserva en la base de datos.
export function getTopic(w, who, code) {
  w.call(who, "storm", "retrieve", { args: [w.s.storm.topic], text: "Pide el topic al TopicManager. Si no existiera (NoSuchTopic) lo crearía.", code, back: "Devuelve el proxy del topic." }, () => w.s.storm.topic);
}

/* Publicar es invocar al publicador del topic; IceStorm reenvía la llamada a cada suscriptor.
 * deliver(sub): lo que ocurre en ese suscriptor. */
export function publish(w, who, op, args, { code, text, epoch = w.s.storm.epoch }, deliver) {
  if (w.s.storm.up && epoch !== w.s.storm.epoch) {
    w.push({ type: "fail", from: who, to: "storm", label: `${op}(${args.join(", ")})`, exc: "ConnectionRefusedException", code, text: "El proxy del publicador apunta al puerto que tenía IceStorm antes de reiniciarse: conexión rechazada." });
    raise("ConnectionRefusedException");
  }
  w.call(who, "storm", op, { args, text, code, back: "IceStorm acepta el mensaje. Quien publica no sabe cuántos suscriptores hay ni si alguno lo ha recibido." }, () => {});
  const gone = w.s.storm.failed;
  if (gone.length) {
    w.s.storm.subs = w.s.storm.subs.filter((s) => !gone.includes(s));
    w.s.storm.failed = [];
    w.at("storm", `Al publicar, IceStorm elimina las suscripciones que fallaron en una entrega anterior: ${gone.map((s) => w.s[s].name).join(", ")}.`);
  }
  for (const sub of w.s.storm.subs.slice())
    w.thread("Hilo de IceStorm", () => {
      try {
        w.call("storm", sub, op, { args, text: `IceStorm reenvía el mensaje al suscriptor ${w.s[sub].name}.`, back: "Entregado." }, () => deliver(sub));
      } catch (e) {
        if (!e.local && !e.python) throw e;
        w.s.storm.failed.push(sub);
        w.at("storm", `No se puede entregar a ${w.s[sub].name}: IceStorm da por errónea su suscripción. Ya no le enviará nada y la borrará en la próxima publicación.`);
      }
    });
}

export const stormCard = (s) => ({
  id: "storm", icon: "storm", title: "IceStorm", sub: "TopicManager:tcp -p 5000", up: s.storm.up,
  rows: [["topic", s.storm.topic], ["suscriptores", s.storm.subs.map((x) => s[x].name + (s.storm.failed.includes(x) ? " ✗" : "")).join(", ") || "ninguno"], ["publicador", s.storm.up ? `puerto aleatorio nº ${s.storm.epoch}` : "—"]],
});

export const stormDown = (w) => {
  w.s.storm.up = false;
  w.at("storm", "IceStorm se para. Los topics y las suscripciones están en su base de datos y no se pierden.");
};
export const stormUp = (w) => {
  if (w.s.storm.up) return void w.at("storm", "Ya estaba en marcha: no cambia nada.");
  Object.assign(w.s.storm, { up: true, epoch: w.s.storm.epoch + 1, failed: [] });
  w.at("storm", "IceStorm vuelve a arrancar. Recupera topics y suscripciones de su base de datos, pero el publicador escucha en otro puerto (IceStorm.Publish.Endpoints = tcp, sin puerto fijo).");
};

// Baja de un suscriptor
export const forget = (w, id) => {
  w.s.storm.subs = w.s.storm.subs.filter((s) => s !== id);
  w.s.storm.failed = w.s.storm.failed.filter((s) => s !== id);
};
