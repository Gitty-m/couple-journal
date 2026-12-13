import { photosApi } from '../../api/photos.api.js';

/**
 * Finds the couple in imported photos, entirely in the browser: faces are detected in each photo's preview,
 * grouped into people by similarity, and the two people seen in the most photos are probably the couple.
 * Face data never leaves the browser and isn't kept after the import.
 */

/** Served by the face-models plugin in vite.config.js. */
const MODELS_URL = '/models/face-api/';
const MIN_CONFIDENCE = 0.5;
/** Two faces closer than this (euclidean distance between descriptors) are the same person. */
const SAME_PERSON_DISTANCE = 0.55;
/** People shown to choose from, and how many photos someone needs to count as a guess for the couple. */
const MAX_PEOPLE = 8;
const MIN_PHOTOS_FOR_GUESS = 2;
const AVATAR_SIZE = 96;

let faceApiPromise;
let warmUpPromise;

/** Loads face-api (TensorFlow included) and its models once, only when an import needs them. */
function loadFaceApi() {
  faceApiPromise ??= import('@vladmandic/face-api/dist/face-api.esm.js')
    .then(async (faceapi) => {
      await faceapi.tf.ready();
      await Promise.all([
        faceapi.nets.ssdMobilenetv1.loadFromUri(MODELS_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODELS_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODELS_URL),
      ]);
      return faceapi;
    })
    .catch((err) => {
      faceApiPromise = undefined;
      throw err;
    });
  return faceApiPromise;
}

/**
 * Loads the models and runs each network once on an empty image. The first run compiles the GPU programs, which
 * takes many seconds, so the import starts this while photos are still uploading.
 */
export function prepareFaceRecognition() {
  warmUpPromise ??= loadFaceApi()
    .then(async (faceapi) => {
      const blank = document.createElement('canvas');
      blank.width = blank.height = 160;
      await faceapi.detectAllFaces(blank, new faceapi.SsdMobilenetv1Options());
      await faceapi.nets.faceLandmark68Net.detectLandmarks(blank);
      await faceapi.nets.faceRecognitionNet.computeFaceDescriptor(blank);
      return faceapi;
    })
    .catch((err) => {
      warmUpPromise = undefined;
      throw err;
    });
  return warmUpPromise;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** A square crop around the face, as a data URL for showing who was found. */
function cropAvatar(img, box) {
  const side = Math.max(box.width, box.height) * 1.5;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = AVATAR_SIZE;
  canvas
    .getContext('2d')
    .drawImage(
      img,
      box.x + box.width / 2 - side / 2,
      box.y + box.height / 2 - side / 2,
      side,
      side,
      0,
      0,
      AVATAR_SIZE,
      AVATAR_SIZE,
    );
  return canvas.toDataURL('image/jpeg', 0.85);
}

function distance(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
}

/** Adds a face to the closest person (updating their average face), or starts a new person. */
function assignFace(people, face, photoId, makeAvatar) {
  let best = null;
  let bestDistance = SAME_PERSON_DISTANCE;
  for (const person of people) {
    const d = distance(person.center, face.descriptor);
    if (d < bestDistance) [best, bestDistance] = [person, d];
  }
  if (!best) {
    best = {
      id: people.length,
      center: Float32Array.from(face.descriptor),
      faces: 0,
      photoIds: new Set(),
      avatar: makeAvatar(),
    };
    people.push(best);
  } else {
    best.center = best.center.map((v, i) => (v * best.faces + face.descriptor[i]) / (best.faces + 1));
  }
  best.faces += 1;
  best.photoIds.add(photoId);
}

/**
 * Finds the people in the photos ({ id, spaceId }), most frequent first.
 * @returns {people: [{ id, avatar, photoIds: Set }], guess: [person ids]} — guess is who the couple probably is.
 * Throws if the models can't load (the import then simply goes on without recognition).
 */
export async function findPeople(photos, onProgress) {
  const faceapi = await prepareFaceRecognition();
  const options = new faceapi.SsdMobilenetv1Options({ minConfidence: MIN_CONFIDENCE });
  const people = [];

  for (const [i, photo] of photos.entries()) {
    try {
      const img = await loadImage(photosApi.fileUrl(photo, 'thumb'));
      const faces = await faceapi.detectAllFaces(img, options).withFaceLandmarks().withFaceDescriptors();
      for (const face of faces) assignFace(people, face, photo.id, () => cropAvatar(img, face.detection.box));
    } catch {
      // A photo that can't be read just doesn't count.
    }
    onProgress(i + 1);
  }

  const ranked = people
    .sort((a, b) => b.photoIds.size - a.photoIds.size)
    .slice(0, MAX_PEOPLE)
    .map(({ id, avatar, photoIds }) => ({ id, avatar, photoIds }));
  const guess = ranked
    .filter((p) => p.photoIds.size >= MIN_PHOTOS_FOR_GUESS)
    .slice(0, 2)
    .map((p) => p.id);
  return { people: ranked, guess };
}

/** Whether any of the chosen people appears in any of these photo ids. */
export function showsAnyOf(people, chosenIds, photoIds) {
  const chosen = people.filter((p) => chosenIds.includes(p.id));
  return photoIds.some((id) => chosen.some((p) => p.photoIds.has(id)));
}
