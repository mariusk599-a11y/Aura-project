import { assert, assertEquals } from "jsr:@std/assert@1";
import { politesse, TRADUCTION } from "../_shared/savoir.ts";

Deno.test("politesse : aucune recherche ; une vraie question reste une question", () => {
  for (const m of ["Bonjour Aura, comment ça va ?", "Salut, tu vas bien ?", "Ça va bien, et toi ?", "Merci beaucoup Aura !", "Hello, how are you?", "Hola, ¿cómo estás?", "Bonsoir, comment allez-vous aujourd'hui ?", "Oui".replace("Oui", "D'accord, merci")]) assert(politesse(m), m);
  for (const m of ["Bonjour, quelle est la capitale du Mali ?", "Salut, comment faire du riz ?", "Merci, et le visa ?", "Comment ça va se passer pour mon visa ?", "Je ne vais pas bien", "Ça va mal", "Hello world en Python", "123", "?"]) assertEquals(politesse(m), false, m);
});
Deno.test("traduction : reconnue, même mal transcrite ; une question sur un mot voisin ne l'est pas", () => {
  for (const m of ["Traduis en anglais : où est la gare ?", "Traduise en anglais. Où est la gare ?", "Peux-tu me traduire bonjour en espagnol ?", "Comment dit-on merci en japonais ?", "Translate this to French: hello"]) assert(TRADUCTION.test(m), m);
  for (const m of ["Qui a traduit la Bible en français ?", "Comment devenir traducteur ?", "Traducteur assermenté à Abidjan", "Où est la gare ?"]) assertEquals(TRADUCTION.test(m), false, m);
});
