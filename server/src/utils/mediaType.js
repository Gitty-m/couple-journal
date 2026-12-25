/**
 * What kind of recording or video a file really is, from its first bytes, whatever its name or the browser says.
 * `kind` is what the user added it as: MP4 and WebM hold either a sound or a video, the others only a sound.
 * Returns the type to serve it with, or null when it is none of these.
 */
export function mediaType(head, kind) {
  const text = (from, to) => head.subarray(from, to).toString('latin1');
  let audio = null;
  let video = null;
  if (text(4, 8) === 'ftyp') {
    const brand = text(8, 12);
    audio = 'audio/mp4';
    video = brand === 'qt  ' ? 'video/quicktime' : 'video/mp4';
  } else if (head.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) {
    audio = 'audio/webm';
    video = 'video/webm';
  } else if (text(0, 4) === 'OggS') audio = 'audio/ogg';
  else if (text(0, 3) === 'ID3' || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)) audio = 'audio/mpeg';
  else if (text(0, 4) === 'RIFF' && text(8, 12) === 'WAVE') audio = 'audio/wav';
  return (kind === 'video' ? video : audio) ?? null;
}

/** A file name ending for each type, for the copy of the journals. */
export const MEDIA_EXTENSIONS = Object.freeze({
  'audio/mp4': 'm4a',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'audio/webm': 'webm',
  'video/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
});
