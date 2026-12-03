import { Dialog } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Subject, catchError, concatMap, firstValueFrom, map, of } from 'rxjs';

import { errorMessage } from '../../../core/api/api-error';
import { avatarImageUrl } from '../../../core/api/avatar-api';
import { SessionService } from '../../../core/session/session-service';
import { Avatar } from '../../../shared/ui/avatar';
import { AVATAR_COLORS, letterTone, normalizeAvatarColor } from '../../../shared/ui/avatar-color';
import { Button } from '../../../shared/ui/button';
import { ConfirmService } from '../../../shared/ui/confirm';
import { Icon } from '../../../shared/ui/icon';
import { Notice } from '../../../shared/ui/notice';
import { ToastService } from '../../../shared/ui/toast';
import { CropDialog, CropDialogData } from './crop-dialog';
import { ACCEPTED_IMAGE_TYPES, ImageProcessor, imageFileProblem } from './image-file';

/** Foto e colore del profilo. Ogni scelta si salva subito, senza un bottone "Salva". */
@Component({
  selector: 'pp-avatar-settings',
  imports: [Avatar, Button, Icon, Notice],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './avatar-settings.css',
  host: {
    '(dragover)': 'dragOver($event)',
    '(dragleave)': 'dragLeave($event)',
    '(drop)': 'drop($event)',
  },
  template: `
    <div class="photo" [class.is-dragging]="dragging()">
      <pp-avatar [name]="username()" [color]="color()" [src]="imageUrl()" />
      <div class="photo-actions">
        <div class="buttons">
          <button
            #upload
            ppButton
            type="button"
            [loading]="reading()"
            [disabled]="reading()"
            (click)="chooseFile()"
          >
            <pp-icon name="upload" [size]="18" />
            {{ imageUrl() ? 'Cambia foto' : 'Carica foto' }}
          </button>
          @if (imageUrl()) {
            <button
              ppButton
              variant="ghost"
              type="button"
              [disabled]="removing()"
              (click)="removeImage()"
            >
              Rimuovi
            </button>
          }
        </div>
        <p class="hint">PNG, JPG o WebP. Puoi anche trascinarla qui.</p>
      </div>
      <input
        #file
        type="file"
        class="sr-only"
        tabindex="-1"
        aria-hidden="true"
        [accept]="accept"
        (change)="filePicked($event)"
      />
    </div>

    @if (fileError(); as message) {
      <pp-notice tone="error">{{ message }}</pp-notice>
    }

    <fieldset>
      <legend>Colore</legend>
      <div class="swatches">
        @for (option of colors; track option.value) {
          <label class="swatch" [title]="option.name">
            <input
              type="radio"
              name="avatar-color"
              [value]="option.value"
              [checked]="color() === option.value"
              (change)="chooseColor(option.value)"
            />
            <span
              class="dot"
              [style.background-color]="option.value"
              [attr.data-letter]="tone(option.value)"
            >
              @if (color() === option.value) {
                <pp-icon name="check" [size]="18" />
              }
            </span>
            <span class="sr-only">{{ option.name }}</span>
          </label>
        }
        <label
          class="swatch swatch--custom"
          [class.is-selected]="isCustom()"
          title="Colore personalizzato"
        >
          <input
            type="color"
            [value]="color()"
            (input)="draft.set($any($event.target).value)"
            (change)="chooseColor($any($event.target).value)"
          />
          <span
            class="dot"
            [style.background-color]="isCustom() ? color() : null"
            [attr.data-letter]="isCustom() ? tone(color()) : null"
          >
            <pp-icon name="pipette" [size]="18" />
          </span>
          <span class="sr-only">Colore personalizzato</span>
        </label>
      </div>
      @if (imageUrl()) {
        <p class="hint">Con una foto, il colore si vede solo dietro le sue parti trasparenti.</p>
      }
    </fieldset>
  `,
})
export class AvatarSettings {
  private readonly session = inject(SessionService);
  private readonly images = inject(ImageProcessor);
  private readonly dialog = inject(Dialog);
  private readonly confirmService = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly injector = inject(Injector);

  private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('file');
  private readonly uploadButton = viewChild.required('upload', { read: ElementRef<HTMLElement> });

  protected readonly colors = AVATAR_COLORS;
  protected readonly accept = ACCEPTED_IMAGE_TYPES.join(',');
  protected readonly tone = letterTone;

  protected readonly username = computed(() => this.session.account()?.username ?? '');
  protected readonly imageUrl = computed(() => avatarImageUrl(this.session.account()));

  /** Anteprima mentre si trascina nel selettore del colore (non ancora scelto). */
  protected readonly draft = signal<string | null>(null);
  /** Colore scelto e in salvataggio. */
  private readonly pending = signal<string | null>(null);
  protected readonly color = computed(() =>
    normalizeAvatarColor(this.draft() ?? this.pending() ?? this.session.account()?.avatarColore),
  );
  protected readonly isCustom = computed(
    () => !AVATAR_COLORS.some((option) => option.value === this.color()),
  );

  protected readonly reading = signal(false);
  protected readonly removing = signal(false);
  protected readonly dragging = signal(false);
  protected readonly fileError = signal<string | null>(null);

  private readonly colorQueue = new Subject<string>();
  private queued = 0;
  private destroyed = false;

  constructor() {
    // In coda, uno alla volta: con scelte veloci sul server resta sempre l'ultima.
    this.colorQueue
      .pipe(
        concatMap((color) =>
          this.session.updateAvatarColor(color).pipe(
            map(() => true),
            catchError((error: unknown) => {
              this.toast.error(errorMessage(error, 'Non è stato possibile cambiare il colore.'));
              return of(false);
            }),
          ),
        ),
      )
      .subscribe(() => {
        if (--this.queued === 0) {
          this.pending.set(null);
        }
      });
    // Non si disiscrive: uscendo dalla pagina i salvataggi già in coda arrivano comunque.
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.colorQueue.complete();
    });
  }

  /** Apre la scelta del file. La usa anche l'avatar grande nella testata. */
  chooseFile(): void {
    this.fileInput().nativeElement.click();
  }

  protected chooseColor(value: string): void {
    const color = normalizeAvatarColor(value);
    this.draft.set(null);
    // Già salvato, o già in coda.
    if (color === this.color()) {
      return;
    }
    this.pending.set(color);
    this.queued++;
    this.colorQueue.next(color);
  }

  protected filePicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    // Svuotato subito: così riscegliendo lo stesso file l'evento scatta di nuovo.
    input.value = '';
    if (file) {
      void this.openCrop(file);
    }
  }

  protected dragOver(event: DragEvent): void {
    if (event.dataTransfer?.types.includes('Files')) {
      event.preventDefault();
      this.dragging.set(true);
    }
  }

  protected dragLeave(event: DragEvent): void {
    const host = event.currentTarget as HTMLElement;
    if (!host.contains(event.relatedTarget as Node | null)) {
      this.dragging.set(false);
    }
  }

  protected drop(event: DragEvent): void {
    this.dragging.set(false);
    const file = event.dataTransfer?.files[0];
    if (file) {
      // Senza, il browser aprirebbe il file al posto della pagina.
      event.preventDefault();
      void this.openCrop(file);
    }
  }

  async openCrop(file: File): Promise<void> {
    if (this.reading()) {
      return;
    }
    const problem = imageFileProblem(file);
    this.fileError.set(problem);
    if (problem) {
      return;
    }

    this.reading.set(true);
    let image;
    try {
      image = await this.images.load(file);
    } catch {
      this.fileError.set("Non riesco a leggere questa immagine. Provane un'altra.");
      return;
    } finally {
      this.reading.set(false);
    }
    if (this.destroyed) {
      this.images.release(image);
      return;
    }

    const ref = this.dialog.open<boolean, CropDialogData, CropDialog>(CropDialog, {
      data: { image, color: this.color() },
      ariaModal: true,
      ariaLabelledBy: 'pp-crop-title',
      ariaDescribedBy: 'pp-crop-help',
      panelClass: 'pp-dialog',
      backdropClass: 'pp-backdrop',
      width: '24rem',
      maxWidth: 'calc(100vw - 2rem)',
      autoFocus: '[data-autofocus]',
    });
    const saved = await firstValueFrom(ref.closed, { defaultValue: false });
    this.images.release(image);
    if (saved) {
      this.toast.success('Foto del profilo aggiornata');
    }
  }

  protected async removeImage(): Promise<void> {
    const confirmed = await this.confirmService.confirm({
      title: 'Rimuovere la foto?',
      message: "Al suo posto tornerà l'iniziale sul colore scelto.",
      confirmLabel: 'Rimuovi foto',
      destructive: true,
    });
    if (!confirmed) {
      return;
    }

    this.removing.set(true);
    this.fileError.set(null);
    this.session.removeAvatarImage().subscribe({
      next: () => {
        this.removing.set(false);
        this.toast.success('Foto rimossa');
        // Il bottone "Rimuovi" non c'è più: il focus va su quello rimasto.
        afterNextRender(() => this.uploadButton().nativeElement.focus(), {
          injector: this.injector,
        });
      },
      error: (error: unknown) => {
        this.removing.set(false);
        this.toast.error(errorMessage(error, 'Non è stato possibile rimuovere la foto.'));
      },
    });
  }
}
