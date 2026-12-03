import { Directive, ElementRef, OnDestroy, afterNextRender, inject, output } from '@angular/core';

/** Fa entrare un elemento quando compare nello schermo (classe "is-in"), una volta sola. */
@Directive({ selector: '[ppReveal]', host: { class: 'reveal' } })
export class Reveal implements OnDestroy {
  readonly seen = output<void>();
  private observer?: IntersectionObserver;

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const show = () => {
      element.classList.add('is-in');
      this.seen.emit();
      this.observer?.disconnect();
    };
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') {
        show();
        return;
      }
      this.observer = new IntersectionObserver(
        (entries) => entries.some((entry) => entry.isIntersecting) && show(),
        { rootMargin: '0px 0px -12% 0px' },
      );
      this.observer.observe(element);
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}

export const prefersStill = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
