import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

const STEPS = 4;

/** Il valore in cima all'asse: quattro passi interi e "tondi" (1, 2, 5, 10, 20…). */
export function axisTop(max: number): number {
  const wanted = Math.max(1, Math.ceil(max / STEPS));
  const unit = 10 ** Math.floor(Math.log10(wanted));
  const step = [1, 2, 5, 10].map((factor) => factor * unit).find((value) => value >= wanted)!;
  return step * STEPS;
}

/**
 * Curva morbida con l'area sotto, per un conteggio mese per mese. Il disegno è in coordinate
 * 0–100 e si allarga col contenitore; testi, punto e riquadro sono HTML, così non si deformano.
 * Il valore di un mese si legge col puntatore o con le frecce, e c'è la tabella per chi non vede.
 */
@Component({
  selector: 'pp-area-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
    }

    .frame {
      position: relative;
      height: 11rem;
      margin-left: 2.25rem;
      outline-offset: 4px;
      touch-action: pan-y;
    }

    .tick {
      position: absolute;
      right: 0;
      left: 0;
      border-top: 1px solid var(--color-border);
    }

    .tick span {
      position: absolute;
      right: calc(100% + var(--space-3));
      transform: translateY(-50%);
      color: var(--color-text-muted);
      font-size: var(--text-14);
      font-variant-numeric: tabular-nums;
    }

    svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      overflow: visible;
    }

    .area {
      fill: var(--color-primary-text);
      opacity: 0.08;
    }

    .line {
      fill: none;
      stroke: var(--color-primary-text);
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
      vector-effect: non-scaling-stroke;
    }

    .cross {
      position: absolute;
      top: 0;
      bottom: 0;
      border-left: 1px solid var(--color-border-control);
    }

    .dot {
      position: absolute;
      width: 0.75rem;
      height: 0.75rem;
      background: var(--color-primary-text);
      border: 2px solid var(--color-bg);
      border-radius: 50%;
      transform: translate(-50%, 50%);
    }

    .tip {
      position: absolute;
      top: 0;
      padding: var(--space-1) var(--space-3);
      background: var(--color-bg);
      border: 1px solid var(--color-border);
      border-radius: 10px;
      box-shadow: var(--shadow-floating);
      font-size: var(--text-14);
      white-space: nowrap;
      pointer-events: none;
      /* Segue il mese senza uscire dalla scheda ai due estremi. */
      transform: translate(calc(var(--at) * -1%), -60%);
    }

    .months {
      display: flex;
      justify-content: space-between;
      margin: var(--space-3) 0 0 2.25rem;
      color: var(--color-text-muted);
      font-size: var(--text-14);
    }
  `,
  template: `
    <div
      class="frame"
      tabindex="0"
      role="group"
      [attr.aria-label]="name() + ', ultimi ' + values().length + ' mesi. Frecce per leggerli.'"
      (pointermove)="point($event)"
      (pointerdown)="point($event)"
      (pointerleave)="active.set(null)"
      (keydown)="step($event)"
      (blur)="active.set(null)"
    >
      @for (tick of ticks(); track tick.value) {
        <div class="tick" aria-hidden="true" [style.bottom.%]="tick.at">
          <span>{{ tick.value }}</span>
        </div>
      }
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path class="area" [attr.d]="path() + ' L 100 100 L 0 100 Z'" />
        <path class="line" [attr.d]="path()" />
      </svg>
      @if (selected(); as current) {
        <div class="cross" aria-hidden="true" [style.left.%]="current.x"></div>
        <div
          class="dot"
          aria-hidden="true"
          [style.left.%]="current.x"
          [style.bottom.%]="current.y"
        ></div>
        <div class="tip" role="status" [style.left.%]="current.x" [style.--at]="current.x">
          {{ current.label }}: <strong>{{ current.value }}</strong>
        </div>
      }
    </div>
    <div class="months" aria-hidden="true">
      @for (label of labels(); track $index) {
        <span>{{ label }}</span>
      }
    </div>
    <table class="sr-only">
      <caption>
        {{
          name()
        }}
      </caption>
      <tbody>
        @for (value of values(); track $index) {
          <tr>
            <th scope="row">{{ labels()[$index] }}</th>
            <td>{{ value }}</td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
export class AreaChart {
  readonly name = input.required<string>();
  readonly labels = input.required<readonly string[]>();
  readonly values = input.required<readonly number[]>();

  protected readonly active = signal<number | null>(null);

  private readonly top = computed(() => axisTop(Math.max(0, ...this.values())));

  protected readonly ticks = computed(() =>
    Array.from({ length: STEPS + 1 }, (_, index) => ({
      value: (this.top() / STEPS) * index,
      at: (100 / STEPS) * index,
    })),
  );

  private readonly points = computed(() => {
    const values = this.values();
    return values.map((value, index) => ({
      x: values.length > 1 ? (index / (values.length - 1)) * 100 : 50,
      y: (value / this.top()) * 100,
      value,
    }));
  });

  /** Tangenti orizzontali in ogni punto: la curva è morbida e non va mai oltre i valori veri. */
  protected readonly path = computed(() =>
    this.points()
      .map(({ x, y }, index, all) => {
        if (index === 0) {
          return `M ${x} ${100 - y}`;
        }
        const previous = all[index - 1]!;
        const middle = (previous.x + x) / 2;
        return `C ${middle} ${100 - previous.y} ${middle} ${100 - y} ${x} ${100 - y}`;
      })
      .join(' '),
  );

  protected readonly selected = computed(() => {
    const index = this.active();
    const point = index === null ? undefined : this.points()[index];
    return point ? { ...point, label: this.labels()[index!] } : null;
  });

  protected point(event: PointerEvent): void {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const ratio = box.width > 0 ? (event.clientX - box.left) / box.width : 0;
    this.active.set(this.within(Math.round(ratio * (this.values().length - 1))));
  }

  protected step(event: KeyboardEvent): void {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (move === undefined) {
      return;
    }
    event.preventDefault();
    const from = this.active() ?? (move > 0 ? -1 : this.values().length);
    this.active.set(this.within(from + move));
  }

  private within(index: number): number {
    return Math.min(this.values().length - 1, Math.max(0, index));
  }
}
