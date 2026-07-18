"use client";

import { useState } from "react";

const services = [
  { n: "01", title: "Conteneurs maritimes", text: "Solutions robustes de 20, 40 et 45 pieds pour le stockage, les chantiers et les besoins professionnels." },
  { n: "02", title: "Aménagement sur mesure", text: "Transformation de conteneurs en bureaux, laboratoires, magasins, sanitaires ou espaces techniques." },
  { n: "03", title: "Construction métallique", text: "Conception et réalisation de structures et hangars adaptés aux contraintes de chaque projet." },
  { n: "04", title: "Solutions de chantier", text: "Bungalows, bases vie et espaces mobiles rapidement installés, fonctionnels et sécurisés." },
];

const solutions = [
  { image: "/assets/laboratory.jpg", label: "Laboratoire mobile", meta: "20 pieds · Aménagement technique" },
  { image: "/assets/office.jpg", label: "Bureau de chantier", meta: "40 pieds · Espace professionnel" },
  { image: "/assets/office-sanitary.jpg", label: "Bureau avec sanitaire", meta: "40 pieds · Solution autonome" },
  { image: "/assets/electrical.jpg", label: "Centrale électrique", meta: "40 pieds · Installation sécurisée" },
];

export default function Home() {
  const [menu, setMenu] = useState(false);
  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#accueil" aria-label="Exploit Engineering — accueil">
          <img src="/assets/exploit-logo.png" alt="Exploit Engineering" />
        </a>
        <nav className={menu ? "nav open" : "nav"}>
          <a href="#expertises" onClick={() => setMenu(false)}>Expertises</a>
          <a href="#solutions" onClick={() => setMenu(false)}>Solutions</a>
          <a href="#approche" onClick={() => setMenu(false)}>Notre approche</a>
          <a className="nav-cta" href="#contact" onClick={() => setMenu(false)}>Demander un devis <span>↗</span></a>
        </nav>
        <button className="menu" onClick={() => setMenu(!menu)} aria-label="Ouvrir le menu">{menu ? "×" : "☰"}</button>
      </header>

      <section className="hero" id="accueil">
        <div className="hero-copy">
          <div className="eyebrow"><span /> Ingénierie · Construction · Aménagement</div>
          <h1>Des espaces techniques.<br /><em>Prêts à performer.</em></h1>
          <p>Exploit Engineering conçoit et réalise des solutions modulaires et métalliques sur mesure pour les chantiers, l’industrie et les entreprises.</p>
          <div className="hero-actions">
            <a className="btn primary" href="#contact">Parler de votre projet <span>→</span></a>
            <a className="text-link" href="#solutions">Découvrir nos solutions <span>↓</span></a>
          </div>
          <div className="hero-proof">
            <div><strong>20–45</strong><span>pieds disponibles</span></div>
            <div><strong>100%</strong><span>sur mesure</span></div>
            <div><strong>360°</strong><span>de la conception à la pose</span></div>
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-image"><img src="/assets/container-20.jpg" alt="Conteneur aménagé pour un usage professionnel" /></div>
          <div className="float-card"><span className="pulse" /><div><b>Votre projet, notre ingénierie</b><small>Étude · Fabrication · Installation</small></div></div>
          <div className="vertical-word">EXPLOIT</div>
        </div>
      </section>

      <section className="trustline"><span>Solutions pensées pour</span><b>CHANTIERS BTP</b><i>•</i><b>INDUSTRIE</b><i>•</i><b>ÉNERGIE</b><i>•</i><b>ENTREPRISES</b></section>

      <section className="section services" id="expertises">
        <div className="section-head">
          <div><div className="eyebrow"><span /> Nos expertises</div><h2>Construire utile.<br />Aménager durable.</h2></div>
          <p>Nous transformons un besoin opérationnel en une solution fiable, fonctionnelle et adaptée à son environnement.</p>
        </div>
        <div className="service-grid">
          {services.map((s) => <article className="service-card" key={s.n}><span className="num">{s.n}</span><div className="service-icon">⌁</div><h3>{s.title}</h3><p>{s.text}</p><a href="#contact">Étudier mon besoin <span>↗</span></a></article>)}
        </div>
      </section>

      <section className="section projects" id="solutions">
        <div className="section-head light">
          <div><div className="eyebrow"><span /> Solutions configurables</div><h2>Un module.<br />Mille possibilités.</h2></div>
          <p>Chaque configuration est étudiée selon l’usage, le niveau de confort, les réseaux techniques et les contraintes du site.</p>
        </div>
        <div className="project-grid">
          {solutions.map((s) => <article className="project" key={s.label}><img src={s.image} alt={s.label} /><div className="shade" /><div className="project-copy"><small>{s.meta}</small><h3>{s.label}</h3></div></article>)}
        </div>
      </section>

      <section className="section process" id="approche">
        <div className="process-copy"><div className="eyebrow"><span /> Notre méthode</div><h2>De l’idée au terrain,<br /><em>sans zone grise.</em></h2><p>Un interlocuteur, un processus clair et une solution conçue autour de votre usage réel.</p></div>
        <ol>
          <li><span>01</span><div><b>Cadrage du besoin</b><p>Usage, dimensions, environnement, contraintes et délais.</p></div></li>
          <li><span>02</span><div><b>Conception technique</b><p>Plan d’aménagement, choix des matériaux et équipements.</p></div></li>
          <li><span>03</span><div><b>Fabrication & contrôle</b><p>Réalisation maîtrisée et vérification avant livraison.</p></div></li>
          <li><span>04</span><div><b>Livraison & installation</b><p>Mise en place de la solution sur votre site.</p></div></li>
        </ol>
      </section>

      <section className="cta" id="contact">
        <div><div className="eyebrow"><span /> Votre prochain projet</div><h2>Vous avez un besoin.<br />Nous avons le plan.</h2></div>
        <div><p>Décrivez-nous votre projet et recevez une première orientation technique adaptée.</p><a className="btn white" href="mailto:contact@exploit-engineering.com?subject=Demande%20de%20devis">Demander une étude <span>↗</span></a></div>
      </section>

      <footer><div className="footer-brand"><img src="/assets/exploit-logo.png" alt="Exploit Engineering" /><p>La passion de l’ingénierie.</p></div><div><b>Navigation</b><a href="#expertises">Expertises</a><a href="#solutions">Solutions</a><a href="#approche">Notre approche</a></div><div><b>Contact</b><a href="mailto:contact@exploit-engineering.com">contact@exploit-engineering.com</a><span>Dakar, Sénégal</span></div><div className="copyright">© 2026 Exploit Engineering. Tous droits réservés.</div></footer>
    </main>
  );
}
