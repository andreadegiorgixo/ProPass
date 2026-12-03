/// <reference lib="webworker" />
import { Argon2Job, runArgon2 } from './argon2';

addEventListener('message', ({ data }: MessageEvent<Argon2Job>) => {
  runArgon2(data).then(
    (key) => postMessage({ key }),
    () => postMessage({ key: null }),
  );
});
