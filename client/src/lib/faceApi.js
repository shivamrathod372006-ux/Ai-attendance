import * as faceapi from '@vladmandic/face-api';

let modelsPromise = null;

export async function loadFaceModels() {
  if (!modelsPromise) {
    modelsPromise = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri('/models'),
      faceapi.nets.faceLandmark68Net.loadFromUri('/models'),
      faceapi.nets.faceRecognitionNet.loadFromUri('/models'),
    ]).catch((err) => {
      modelsPromise = null;
      throw err;
    });
  }
  return modelsPromise;
}

const detectorOptions = new faceapi.TinyFaceDetectorOptions({
  inputSize: 320,
  scoreThreshold: 0.45,
});

export async function detectFaceDescriptor(inputEl) {
  await loadFaceModels();
  const detection = await faceapi
    .detectSingleFace(inputEl, detectorOptions)
    .withFaceLandmarks()
    .withFaceDescriptor();

  if (!detection) return null;

  return {
    descriptor: Array.from(detection.descriptor),
    box: detection.detection.box,
    score: detection.detection.score,
  };
}

export function buildFaceMatcher(students) {
  const labeled = [];
  for (const student of students) {
    const descriptors = student.face_descriptors || [];
    if (!Array.isArray(descriptors) || descriptors.length === 0) continue;
    const floatArrays = descriptors
      .filter((d) => Array.isArray(d) && d.length === 128)
      .map((d) => new Float32Array(d));
    if (floatArrays.length > 0) {
      labeled.push(new faceapi.LabeledFaceDescriptors(String(student.id), floatArrays));
    }
  }

  if (labeled.length === 0) return null;
  return new faceapi.FaceMatcher(labeled, 0.52);
}

export async function extractDescriptorFromImageUrl(url) {
  await loadFaceModels();
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      try {
        const res = await detectFaceDescriptor(img);
        resolve(res ? res.descriptor : null);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export { faceapi };
