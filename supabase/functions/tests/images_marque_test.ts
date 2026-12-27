import { refusFonde, refusMarque } from "../_shared/images.ts";
Deno.test("logo d'un nom inventé : le refus « marque » est redemandé, les vrais refus restent", () => {
  if (!refusMarque("Je suis désolé, mais je ne peux pas créer de logos ou de contenu protégé par des marques.")) throw new Error("logo");
  for (const r of ["Je ne peux pas représenter une célébrité avec le logo de sa marque.", "Contenu sexuel refusé.", "Je ne crée pas de faux diplôme avec un logo."]) if (refusMarque(r)) throw new Error(r);
});
Deno.test("un refus pour une célébrité est une vraie raison : il n'est pas redemandé", () => { if (!refusFonde("Je ne peux pas représenter une célébrité.")) throw new Error("célébrité"); });
