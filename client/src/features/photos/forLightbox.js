import { photosApi } from '../../api/photos.api.js';

/** A journal photo as PhotoLightbox takes it. */
export const forLightbox = (photo) => ({
  id: photo.id,
  src: photosApi.fileUrl(photo, 'full'),
  preview: photosApi.fileUrl(photo, 'thumb'),
  width: photo.width,
  height: photo.height,
});
