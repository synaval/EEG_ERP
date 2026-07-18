"use client";

import { useState } from "react";

const services = [
  { n: "01", title: "BIM & ingénierie numérique", text: "Modélisation 3D, coordination technique, conventions BIM et gestion structurée des données du projet." },
  { n: "02", title: "Études de structures", text: "Conception et études d’exécution en béton armé et charpente métallique pour les ouvrages neufs ou réhabilités." },
  { n: "03", title: "Études VRD", text: "Voirie, assainissement, eau potable, réseaux secs et aménagements urbains étudiés avec une approche intégrée." },
  { n: "04", title: "Management de projet", text: "Revue de conception, coordination, suivi d’exécution et maîtrise des interfaces, des délais et de la qualité." },
];

const solutions = [
  { image: "/assets/bim-engineering.jpg", label: "BIM & coordination", meta: "Maquette numérique · Synthèse" },
  { image: "/assets/structure-engineering.jpg", label: "Structures", meta: "Béton armé · Charpente métallique" },
  { image: "/assets/vrd-engineering.jpg", label: "Infrastructures & VRD", meta: "Voirie · Réseaux · Hydraulique" },
  { image: "/assets/project-supervision.jpg", label: "Pilotage de projet", meta: "Études · Exécution · Supervision" },
];

const formations = ["Autodesk Revit & BIM", "AutoCAD & dessin 2D", "Thermique du bâtiment", "Fluides & réseaux MEP", "Conception solaire", "Études de prix & devis"];

export default function Home() {
  const [menu, setMenu] = useState(false);
  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#accueil" aria-label="Exploit Engineering — accueil">
          <img src="/assets/exploit-logo-transparent.png" alt="Exploit Engineering" />
        </a>
        <nav className={menu ? "nav open" : "nav"}>
          <a href="#expertises" onClick={() => setMenu(false)}>Expertises</a>
          <a href="#solutions" onClick={() => setMenu(false)}>Domaines</a>
          <a href="#formations" onClick={() => setMenu(false)}>Formations</a>
          <a href="#approche" onClick={() => setMenu(false)}>Notre approche</a>
          <a className="nav-cta" href="#contact" onClick={() => setMenu(false)}>Demander un devis <span>↗</span></a>
        </nav>
        <button className="menu" onClick={() => setMenu(!menu)} aria-label="Ouvrir le menu">{menu ? "×" : "☰"}</button>
      </header>

      <section className="hero" id="accueil">
        <div className="hero-copy">
          <div className="eyebrow"><span /> Études · BIM · Infrastructures</div>
          <h1>L’ingénierie qui donne<br /><em>vie aux projets.</em></h1>
          <p>Exploit Engineering accompagne les maîtres d’ouvrage, architectes et entreprises, de la conception à l’exécution, avec une ingénierie multidisciplinaire portée par le BIM.</p>
          <div className="hero-actions">
            <a className="btn primary" href="#contact">Parler de votre projet <span>→</span></a>
            <a className="text-link" href="#solutions">Explorer nos expertises <span>↓</span></a>
          </div>
          <div className="hero-proof">
            <div><strong>BIM</strong><span>coordination numérique</span></div>
            <div><strong>VRD</strong><span>infrastructures intégrées</span></div>
            <div><strong>GC</strong><span>structures & génie civil</span></div>
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-image"><img src="/assets/bim-model.jpg" alt="Maquette numérique d’un projet d’ingénierie" /></div>
          <div className="float-card"><span className="pulse" /><div><b>Votre projet, notre ingénierie</b><small>Concevoir · Coordonner · Optimiser</small></div></div>
          <div className="vertical-word">EXPLOIT</div>
        </div>
      </section>

      <section className="trustline"><span>Une expertise au service de</span><b>BÂTIMENT</b><i>•</i><b>INFRASTRUCTURES</b><i>•</i><b>INDUSTRIE</b><i>•</i><b>ÉNERGIE</b></section>

      <section className="section services" id="expertises">
        <div className="section-head">
          <div><div className="eyebrow"><span /> Nos expertises</div><h2>Concevoir juste.<br />Construire mieux.</h2></div>
          <p>Nos prestations couvrent les phases de conception et d’exécution, avec une attention constante portée à la coordination, à la constructibilité et à la performance.</p>
        </div>
        <div className="service-grid">
          {services.map((s) => <article className="service-card" key={s.n}><span className="num">{s.n}</span><div className="service-icon">⌁</div><h3>{s.title}</h3><p>{s.text}</p><a href="#contact">Étudier mon besoin <span>↗</span></a></article>)}
        </div>
      </section>

      <section className="section projects" id="solutions">
        <div className="section-head light">
          <div><div className="eyebrow"><span /> Domaines d’intervention</div><h2>Une vision globale.<br />Des études précises.</h2></div>
          <p>La complémentarité de nos métiers permet d’anticiper les interfaces et de proposer des solutions cohérentes à chaque étape du projet.</p>
        </div>
        <div className="project-grid">
          {solutions.map((s) => <article className="project" key={s.label}><img src={s.image} alt={s.label} /><div className="shade" /><div className="project-copy"><small>{s.meta}</small><h3>{s.label}</h3></div></article>)}
        </div>
      </section>

      <section className="section training" id="formations">
        <div className="training-intro">
          <div className="eyebrow"><span /> Exploit Academy</div>
          <h2>Former les talents.<br /><em>Accélérer la maîtrise.</em></h2>
          <p>Des parcours de prise en main et de perfectionnement, animés autour des usages concrets des professionnels de l’ingénierie et du bâtiment.</p>
          <a className="btn primary" href="mailto:exploit.engin@gmail.com?subject=Demande%20de%20formation">Recevoir le catalogue <span>↗</span></a>
        </div>
        <div className="training-list">
          {formations.map((item, index) => <div key={item}><span>0{index + 1}</span><b>{item}</b><i>↗</i></div>)}
        </div>
      </section>

      <section className="section process" id="approche">
        <div className="process-copy"><div className="eyebrow"><span /> Notre méthode</div><h2>Du concept au chantier,<br /><em>sans zone grise.</em></h2><p>Une méthode lisible, collaborative et orientée vers la maîtrise technique du projet.</p></div>
        <ol>
          <li><span>01</span><div><b>Comprendre</b><p>Programme, données d’entrée, contraintes, objectifs et interfaces.</p></div></li>
          <li><span>02</span><div><b>Concevoir</b><p>Scénarios techniques, dimensionnement et production des livrables.</p></div></li>
          <li><span>03</span><div><b>Coordonner</b><p>Modélisation BIM, synthèse et résolution des points d’interface.</p></div></li>
          <li><span>04</span><div><b>Accompagner</b><p>Assistance technique, suivi d’exécution et maîtrise des modifications.</p></div></li>
        </ol>
      </section>

      <section className="cta" id="contact">
        <div><div className="eyebrow"><span /> Votre prochain projet</div><h2>Vous avez un besoin.<br />Nous avons le plan.</h2></div>
        <div><p>Décrivez-nous votre projet et recevez une première orientation technique adaptée.</p><a className="btn white" href="mailto:exploit.engin@gmail.com?subject=Demande%20d%27étude">Demander une étude <span>↗</span></a></div>
      </section>

      <footer><div className="footer-brand"><img src="/assets/exploit-logo-transparent.png" alt="Exploit Engineering" /><p>La passion de l’ingénierie.</p></div><div><b>Navigation</b><a href="#expertises">Expertises</a><a href="#solutions">Domaines</a><a href="#formations">Formations</a><a href="#approche">Notre approche</a><a href="/crm">Espace équipe</a></div><div><b>Contact</b><span>Ouakam, Dakar, Sénégal</span><a href="tel:+221338660404">Tél. : +221 33 866 04 04</a><a href="tel:+221761301929">Port. : +221 76 130 19 29</a><a href="mailto:exploit.engin@gmail.com">exploit.engin@gmail.com</a></div><div className="copyright">© 2026 Exploit Engineering. Tous droits réservés.</div></footer>
    </main>
  );
}
