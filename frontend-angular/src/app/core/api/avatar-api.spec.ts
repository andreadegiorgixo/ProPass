import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ACCOUNT } from '../../testing/fixtures';
import { AvatarApi, avatarImageUrl } from './avatar-api';

describe('AvatarApi', () => {
  let api: AvatarApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(AvatarApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('setColor: PUT /api/account/me/avatar/colore', () => {
    api.setColor('#e4f45e').subscribe();

    const request = http.expectOne('/api/account/me/avatar/colore');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ colore: '#e4f45e' });
    request.flush(ACCOUNT);
  });

  it('upload: PUT multipart con il campo "file"', () => {
    api.upload(new Blob(['x'], { type: 'image/png' })).subscribe();

    const request = http.expectOne('/api/account/me/avatar/immagine');
    expect(request.request.method).toBe('PUT');
    expect((request.request.body as FormData).get('file')).toBeInstanceOf(Blob);
    request.flush(ACCOUNT);
  });

  it('removeImage: DELETE /api/account/me/avatar/immagine', () => {
    api.removeImage().subscribe();

    const request = http.expectOne('/api/account/me/avatar/immagine');
    expect(request.request.method).toBe('DELETE');
    request.flush(ACCOUNT);
  });

  it("avatarImageUrl: null senza foto, con la versione se c'è", () => {
    expect(avatarImageUrl(null)).toBeNull();
    expect(avatarImageUrl(ACCOUNT)).toBeNull();
    expect(avatarImageUrl({ ...ACCOUNT, avatarVersione: 42 })).toBe(
      '/api/account/me/avatar/immagine?v=42',
    );
  });
});
