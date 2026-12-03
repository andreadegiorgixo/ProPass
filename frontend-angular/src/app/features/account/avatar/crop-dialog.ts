import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';

import { errorMessage } from '../../../core/api/api-error';
import { SessionService } from '../../../core/session/session-service';
import { Button } from '../../../shared/ui/button';
import { Icon } from '../../../shared/ui/icon';
import { Notice } from '../../../shared/ui/notice';
import {
  MAX_ZOOM,
  MIN_ZOOM,
  initialCrop,
  panCrop,
  previewBox,
  sourceSquare,
  zoomCrop,
} from './crop-math';
import { ImageProcessor, LoadedImage } from './image-file';

export interface CropDialogData {
  image: LoadedImage;
  /** Colore dell'avatar: si vede dietro le parti trasparenti. */
  color: string;
}

const KEY_STEP = 12;
const ZOOM_STEP = 0.2;

/**
 * Ritaglio della foto: si trascina (o frecce), si ingrandisce (cursore, rotella, due dita, + e -).
 * Il salvataggio avviene qui, così un errore non fa perdere il ritaglio. Si chiude con `true`
 * solo se la foto è stata salvata.
 */
@Component({
  selector: 'pp-crop-dialog',
  imports: [Button, Icon, Notice],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './crop-dialog.css',
  template: `
    <h2 id="pp-crop-title" class="title">Ritaglia la foto</h2>
    <p class="text" id="pp-crop-help">Trascina per spostarla, ingrandisci col cursore.</p>

    <div
      #stage
      class="stage"
      tabindex="0"
      role="application"
      aria-label="Area di ritaglio. Frecce per spostare, più e meno per ingrandire."
      data-autofocus
      [style.background-color]="data.color"
      (pointerdown)="pointerDown($event)"
      (pointermove)="pointerMove($event)"
      (pointerup)="pointerUp($event)"
      (pointercancel)="pointerUp($event)"
      (wheel)="wheel($event)"
      (keydown)="key($event)"
    >
      <img
        alt=""
        draggable="false"
        [src]="data.image.url"
        [style.width.%]="box().width"
        [style.left.%]="box().left"
        [style.top.%]="box().top"
      />
      <span class="mask" aria-hidden="true"></span>
    </div>

    <label class="zoom">
      <pp-icon name="zoom-out" />
      <span class="sr-only">Ingrandimento</span>
      <input
        type="range"
        [min]="minZoom"
        [max]="maxZoom"
        step="0.01"
        [value]="crop().zoom"
        (input)="setZoom($any($event.target).valueAsNumber)"
      />
      <pp-icon name="zoom-in" />
    </label>

    @if (error(); as message) {
      <pp-notice tone="error">{{ message }}</pp-notice>
    }

    <div class="actions">
      <button
        ppButton
        variant="secondary"
        type="button"
        [disabled]="saving()"
        (click)="ref.close(false)"
      >
        Annulla
      </button>
      <button ppButton type="button" [loading]="saving()" [disabled]="saving()" (click)="save()">
        Usa questa foto
      </button>
    </div>
  `,
})
export class CropDialog {
  protected readonly data = inject<CropDialogData>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
  private readonly session = inject(SessionService);
  private readonly images = inject(ImageProcessor);
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');

  protected readonly minZoom = MIN_ZOOM;
  protected readonly maxZoom = MAX_ZOOM;
  protected readonly crop = signal(initialCrop(this.data.image));
  protected readonly box = computed(() => previewBox(this.data.image, this.crop()));
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  /** Dita (o mouse) appoggiate sul riquadro, con la loro ultima posizione. */
  private readonly pointers = new Map<number, { x: number; y: number }>();

  protected pointerDown(event: PointerEvent): void {
    if (event.button !== 0) {
      return;
    }
    this.stage().nativeElement.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  }

  protected pointerMove(event: PointerEvent): void {
    const previous = this.pointers.get(event.pointerId);
    if (!previous) {
      return;
    }
    const next = { x: event.clientX, y: event.clientY };
    const other = [...this.pointers].find(([id]) => id !== event.pointerId)?.[1];
    this.pointers.set(event.pointerId, next);

    if (other) {
      // Due dita: lo zoom segue il rapporto tra le distanze.
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      if (before > 0) {
        this.setZoom(this.crop().zoom * (Math.hypot(next.x - other.x, next.y - other.y) / before));
      }
      return;
    }
    this.pan(next.x - previous.x, next.y - previous.y);
  }

  protected pointerUp(event: PointerEvent): void {
    this.pointers.delete(event.pointerId);
  }

  protected wheel(event: WheelEvent): void {
    event.preventDefault();
    this.setZoom(this.crop().zoom * Math.exp(-event.deltaY * 0.002));
  }

  protected key(event: KeyboardEvent): void {
    const actions: Record<string, () => void> = {
      ArrowLeft: () => this.pan(KEY_STEP, 0),
      ArrowRight: () => this.pan(-KEY_STEP, 0),
      ArrowUp: () => this.pan(0, KEY_STEP),
      ArrowDown: () => this.pan(0, -KEY_STEP),
      '+': () => this.setZoom(this.crop().zoom + ZOOM_STEP),
      '-': () => this.setZoom(this.crop().zoom - ZOOM_STEP),
    };
    const action = actions[event.key];
    if (action) {
      event.preventDefault();
      action();
    }
  }

  protected setZoom(zoom: number): void {
    this.crop.update((crop) => zoomCrop(this.data.image, crop, zoom));
  }

  protected async save(): Promise<void> {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    // Durante l'invio non si chiude per sbaglio con Esc o con un clic fuori.
    this.ref.disableClose = true;

    let image: Blob;
    try {
      image = await this.images.crop(this.data.image, sourceSquare(this.data.image, this.crop()));
    } catch {
      this.fail("Non riesco a ritagliare questa immagine. Provane un'altra.");
      return;
    }

    this.session.uploadAvatar(image).subscribe({
      next: () => this.ref.close(true),
      error: (error: unknown) =>
        this.fail(errorMessage(error, 'Non è stato possibile salvare la foto.')),
    });
  }

  private fail(message: string): void {
    this.saving.set(false);
    this.ref.disableClose = false;
    this.error.set(message);
  }

  private pan(dx: number, dy: number): void {
    const viewport = this.stage().nativeElement.clientWidth;
    this.crop.update((crop) => panCrop(this.data.image, crop, dx, dy, viewport));
  }
}
