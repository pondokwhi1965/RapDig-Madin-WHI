import type { ActivitySecurityLocation } from '../types';

export interface LoginSecurityCaptureResult {
  location: ActivitySecurityLocation | null;
  photoDataUrl: string | null;
  locationNote: string;
  cameraNote: string;
}

async function captureSilentGps(timeoutMs = 7000): Promise<{
  location: ActivitySecurityLocation | null;
  note: string;
}> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return { location: null, note: 'GPS tidak didukung browser' };
  }
  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve({ location: null, note: 'GPS timeout' });
      }
    }, timeoutMs);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const accuracy = Math.round(pos.coords.accuracy);
        resolve({
          location: {
            lat,
            lng,
            accuracy,
            label: `${lat}, ${lng}`,
          },
          note: `${lat}, ${lng} (±${accuracy}m)`,
        });
      },
      (err) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        const msg =
          err.code === err.PERMISSION_DENIED
            ? 'Izin lokasi ditolak'
            : err.code === err.POSITION_UNAVAILABLE
              ? 'Lokasi tidak tersedia'
              : 'Gagal mengambil lokasi';
        resolve({ location: null, note: msg });
      },
      { enableHighAccuracy: true, timeout: timeoutMs - 500, maximumAge: 30_000 }
    );
  });
}

async function captureSilentCameraPhoto(timeoutMs = 7000): Promise<{
  photoDataUrl: string | null;
  note: string;
}> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getUserMedia !== 'function'
  ) {
    return { photoDataUrl: null, note: 'Kamera tidak didukung browser' };
  }

  let stream: MediaStream | null = null;
  try {
    stream = await Promise.race([
      navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 } },
        audio: false,
      }),
      new Promise<never>((_, reject) =>
        window.setTimeout(() => reject(new Error('Kamera timeout')), timeoutMs)
      ),
    ]);

    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;

    await new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (!done) {
          done = true;
          resolve();
        }
      };
      video.onloadeddata = () => {
        video.play().catch(() => {});
        // Beri jeda singkat agar sensor kamera menghasilkan frame terang (tidak hitam)
        window.setTimeout(finish, 300);
      };
      window.setTimeout(finish, 1800);
    });

    const vw = video.videoWidth || 320;
    const vh = video.videoHeight || 240;
    const maxW = 320;
    const scale = vw > maxW ? maxW / vw : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vw * scale));
    canvas.height = Math.max(1, Math.round(vh * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { photoDataUrl: null, note: 'Canvas gagal memproses foto' };
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.65);
    return {
      photoDataUrl: dataUrl,
      note: 'Foto kamera berhasil diambil',
    };
  } catch (err) {
    const msg =
      err instanceof Error && err.name === 'NotAllowedError'
        ? 'Izin kamera ditolak'
        : err instanceof Error
          ? err.message
          : 'Kamera tidak tersedia';
    return { photoDataUrl: null, note: msg };
  } finally {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
  }
}

/**
 * Meminta izin & mengambil lokasi GPS serta foto kamera secara senyap (tanpa tampilan UI kamera/GPS)
 * untuk dicatat pada log aktivitas login keamanan.
 */
export async function captureLoginSecurityData(): Promise<LoginSecurityCaptureResult> {
  const [gpsRes, camRes] = await Promise.all([captureSilentGps(), captureSilentCameraPhoto()]);
  return {
    location: gpsRes.location,
    photoDataUrl: camRes.photoDataUrl,
    locationNote: gpsRes.note,
    cameraNote: camRes.note,
  };
}
