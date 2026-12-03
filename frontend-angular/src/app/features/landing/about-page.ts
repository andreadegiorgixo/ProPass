import { ChangeDetectionStrategy, Component } from '@angular/core';

import { Reveal } from './reveal';

@Component({
  selector: 'pp-about-page',
  imports: [Reveal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./landing-base.css'],
  styles: `
    .grid {
      display: grid;
      gap: var(--space-12);
      align-items: center;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));
    }
    .portrait {
      display: grid;
      place-items: center;
      aspect-ratio: 1;
      max-width: 26rem;
      width: 100%;
      justify-self: center;
      border-radius: 50% 2rem;
      background: var(--color-primary);
      color: var(--color-accent);
      font-size: clamp(5rem, 14vw, 9rem);
      font-weight: var(--weight-logo);
      letter-spacing: var(--tracking-display);
    }
    .lead + .lead {
      margin-top: var(--space-4);
    }
    ul {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin-block: var(--space-6) var(--space-8);
      padding: 0;
      list-style: none;
    }
    li {
      padding: var(--space-2) var(--space-4);
      border-radius: var(--radius-pill);
      background: var(--color-primary-soft);
      color: var(--color-primary-text);
      font-weight: var(--weight-medium);
    }
  `,
  template: `
    <section id="chi-siamo" class="section">
      <div class="wrap grid">
        <div ppReveal>
          <p class="eyebrow">Chi siamo</p>
          <h1 class="title">Ciao, sono <span class="mark">Andrea De Giorgio</span></h1>
          <p class="lead">
            Mi occupo di project management IT e costruisco applicazioni full stack con Java, Spring
            Boot e Angular. Ho iniziato come tecnico IT, con due anni di supporto su software per la
            Pubblica Amministrazione.
          </p>
          <p class="lead">
            YouPass è il mio progetto: un posto ordinato per le password, costruito perché nemmeno
            chi lo gestisce possa leggerle.
          </p>
          <ul>
            <li>Java</li>
            <li>Spring Boot</li>
            <li>Angular</li>
            <li>Project management IT</li>
          </ul>
          <a
            class="btn btn--primary"
            href="https://www.andreadegiorgio.io/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Guarda il mio portfolio ↗
          </a>
        </div>
        <div class="portrait" ppReveal style="--delay: 150ms" aria-hidden="true">AD</div>
      </div>
    </section>
  `,
})
export class AboutPage {}
