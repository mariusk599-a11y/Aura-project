// Installer Aura sur l'appareil. Le navigateur garde sa propre proposition ; Réglages ajoute un bouton, seulement quand l'installation est possible.
let demande = null; const changer = () => document.dispatchEvent(new Event('aura-installer'));
addEventListener('beforeinstallprompt', (e) => { demande = e; changer(); });
addEventListener('appinstalled', () => { demande = null; changer(); });
const installee = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export function zoneInstaller(z, toast) {
  const montrer = () => {
    if (!z.isConnected) return document.removeEventListener('aura-installer', montrer);
    const iphone = /iphone|ipad/i.test(navigator.userAgent); z.innerHTML = installee() || (!demande && !iphone) ? '' : `<h3>Installer Aura</h3><p class="small muted">${iphone ? 'Dans Safari : bouton Partager, puis « Sur l’écran d’accueil ».' : 'Aura s’ouvre alors comme une application, avec son icône.'}</p>${iphone ? '' : '<button type="button" class="btn" id="installerAura">Installer Aura</button>'}`;
    const b = z.querySelector('#installerAura'); if (b) b.onclick = async () => { const d = demande; b.disabled = true; try { await d.prompt(); const r = await d.userChoice; if (r.outcome === 'accepted') demande = null; } catch { toast('Ouvrez le menu ⋮ du navigateur, puis « Installer l’application ».'); } montrer(); };   // une demande ne sert qu'une fois : le navigateur en renvoie une autre s'il le permet
  };
  document.addEventListener('aura-installer', montrer); montrer();
}
