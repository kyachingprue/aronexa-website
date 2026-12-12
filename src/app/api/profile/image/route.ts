import { getBearerToken } from '@/lib/auth-api.ts';
import { resolveUserFromToken } from '@/lib/auth-server.ts';
import { isDatabaseUnavailableError } from '@/lib/database-errors.ts';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function readProviderError(value: unknown, depth = 0): string | null {
  if (depth > 4) return null;
  if (typeof value === 'string') {
    const message = value.trim();
    return /^(bad request|error)$/i.test(message) ? null : message || null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const message = readProviderError(item, depth + 1);
      if (message) return message;
    }
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;

  const record = value as Record<string, unknown>;
  for (const key of [
    'error',
    'errors',
    'error_description',
    'description',
    'detail',
    'reason',
    'data',
    'message',
    'status_txt',
  ]) {
    if (key in record) {
      const message = readProviderError(record[key], depth + 1);
      if (message) return message;
    }
  }
  return null;
}

function getImgBbFailureMessage(status: number, providerMessage: string | null): string {
  const message = (providerMessage ?? '').toLowerCase();
  if (status === 401 || status === 403 || /api.?key|invalid key|unauthorized|authentication/.test(message)) {
    return 'ImgBB rejected its API key. Check that IMGBB_API_KEY is valid in your server environment.';
  }
  if (status === 429 || /rate.?limit|too many requests/.test(message)) {
    return 'ImgBB upload limit reached. Please wait a little and try again.';
  }
  if (/too large|file size|maximum size|payload too large/.test(message)) {
    return 'ImgBB could not accept this image size. Try a smaller image.';
  }
  if (/format|mime|unsupported|invalid image|not an image/.test(message)) {
    return 'ImgBB could not read this image format. Try a JPG, PNG, or WebP image.';
  }
  if (providerMessage) {
    return `ImgBB rejected the upload (HTTP ${status}): ${providerMessage.slice(0, 180)}`;
  }
  return `ImgBB rejected the upload (HTTP ${status}) without an error message. Check the server API key or try a smaller image.`;
}

function matchesImageType(type: string, bytes: Buffer): boolean {
  if (type === 'image/jpeg') {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (type === 'image/png') {
    return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  return (
    type === 'image/webp' &&
    bytes.length >= 12 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  );
}

export async function POST(request: Request) {
  const token = getBearerToken(request);
  if (!token) return Response.json({ error: 'Authentication required' }, { status: 401 });

  try {
    const user = await resolveUserFromToken(token);
    if (!user) return Response.json({ error: 'Invalid or expired session' }, { status: 401 });

    const apiKey = process.env.IMGBB_API_KEY?.trim();
    if (!apiKey) {
      return Response.json({ error: 'Profile image uploads are not configured' }, { status: 503 });
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return Response.json({ error: 'A valid image file is required' }, { status: 400 });
    }
    const image = formData.get('image');
    if (
      typeof File === 'undefined' ||
      !(image instanceof File) ||
      image.size === 0 ||
      image.size > MAX_IMAGE_SIZE ||
      !ALLOWED_IMAGE_TYPES.has(image.type)
    ) {
      return Response.json(
        { error: 'Choose a JPEG, PNG, or WebP image smaller than 5 MB' },
        { status: 400 }
      );
    }

    const imageBytes = Buffer.from(await image.arrayBuffer());
    if (!matchesImageType(image.type, imageBytes)) {
      return Response.json({ error: 'The selected file is not a valid image' }, { status: 400 });
    }

    const imageData = imageBytes.toString('base64');
    const providerForm = new FormData();
    providerForm.set('image', imageData);

    let providerResponse: Response;
    try {
      providerResponse = await fetch(
        `https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`,
        { method: 'POST', body: providerForm, signal: AbortSignal.timeout(20_000) }
      );
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError';
      console.error(
        'ImgBB image upload request failed:',
        error instanceof Error ? error.name : 'Unknown error'
      );
      return Response.json(
        {
          error: timedOut
            ? 'Image upload timed out. Try a smaller image or retry shortly.'
            : 'Image upload service is unavailable',
        },
        { status: timedOut ? 504 : 502 }
      );
    }

    let responseText: string;
    try {
      responseText = await providerResponse.text();
    } catch {
      console.error('Could not read the ImgBB upload response:', providerResponse.status);
      return Response.json({ error: 'Image upload service returned an invalid response' }, { status: 502 });
    }

    let result: unknown;
    try {
      result = JSON.parse(responseText);
    } catch {
      console.error('ImgBB returned a non-JSON upload response:', {
        status: providerResponse.status,
        contentType: providerResponse.headers.get('content-type'),
      });
      return Response.json(
        { error: `ImgBB returned an unexpected response (HTTP ${providerResponse.status}).` },
        { status: 502 }
      );
    }

    const data =
      typeof result === 'object' && result !== null && 'data' in result && typeof result.data === 'object' &&
      result.data !== null
        ? result.data
        : null;
    const imageUrlValue =
      data && 'url' in data && typeof data.url === 'string'
        ? data.url
        : data && 'display_url' in data && typeof data.display_url === 'string'
          ? data.display_url
          : null;
    const explicitlyFailed =
      typeof result === 'object' &&
      result !== null &&
      'success' in result &&
      result.success === false;

    if (!providerResponse.ok || explicitlyFailed || !imageUrlValue) {
      const providerMessage = readProviderError(result);
      const safeProviderMessage = providerMessage?.replaceAll(apiKey, '[redacted]') ?? null;
      const errorMessage = getImgBbFailureMessage(providerResponse.status, safeProviderMessage);
      console.error('ImgBB rejected the profile image upload:', {
        status: providerResponse.status,
        providerMessage: safeProviderMessage?.slice(0, 180) ?? 'No provider error message',
      });
      return Response.json({ error: errorMessage }, { status: 502 });
    }

    let imageUrl: URL;
    try {
      imageUrl = new URL(imageUrlValue);
    } catch {
      console.error('ImgBB returned an invalid profile image URL');
      return Response.json({ error: 'Image upload service returned an invalid image URL' }, { status: 502 });
    }
    if (imageUrl.protocol !== 'https:' || imageUrl.hostname !== 'i.ibb.co') {
      console.error('ImgBB returned an unexpected profile image URL');
      return Response.json({ error: 'Image upload service returned an invalid image URL' }, { status: 502 });
    }

    return Response.json({ imageUrl: imageUrl.toString() });
  } catch (error) {
    console.error('Could not upload passenger profile image:', error);
    if (isDatabaseUnavailableError(error)) {
      return Response.json({ error: 'Database is temporarily unavailable. Please retry shortly.' }, { status: 503 });
    }
    return Response.json({ error: 'Unable to upload your profile image' }, { status: 500 });
  }
}
