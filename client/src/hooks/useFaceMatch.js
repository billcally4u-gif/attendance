import { useState, useCallback, useRef } from 'react';
import * as faceapi from 'face-api.js';

const MODELS_URL = '/models';
const MATCH_THRESHOLD = 0.45;
const CONSECUTIVE_MATCHES_NEEDED = 3;

let modelsLoaded = false;

export async function loadFaceModels() {
  if (modelsLoaded) return;
  await Promise.all([
    faceapi.nets.ssdMobilenetv1.loadFromUri(MODELS_URL),
    faceapi.nets.faceLandmark68Net.loadFromUri(MODELS_URL),
    faceapi.nets.faceRecognitionNet.loadFromUri(MODELS_URL),
  ]);
  modelsLoaded = true;
}

export function useFaceMatch({ targetStudentId, targetEncoding, videoRef, onSuccess, onFailure }) {
  const [isMatching, setIsMatching] = useState(false);
  const [matchResult, setMatchResult] = useState(null);
  const consecutiveRef = useRef(0);
  const intervalRef = useRef(null);
  const isMatchingRef = useRef(false);

  const startMatching = useCallback(async () => {
    if (!targetEncoding) { onFailure?.(); return; }
    setIsMatching(true);
    isMatchingRef.current = true;
    setMatchResult(null);
    consecutiveRef.current = 0;

    const targetDescriptor = new Float32Array(JSON.parse(targetEncoding));
    const faceMatcher = new faceapi.FaceMatcher(
      [new faceapi.LabeledFaceDescriptors(String(targetStudentId), [targetDescriptor])],
      MATCH_THRESHOLD
    );

    intervalRef.current = setInterval(async () => {
      if (!videoRef.current) return;
      const detection = await faceapi
        .detectSingleFace(videoRef.current, new faceapi.SsdMobilenetv1Options())
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        consecutiveRef.current = 0;
        return;
      }

      const best = faceMatcher.findBestMatch(detection.descriptor);
      if (best.label === String(targetStudentId) && best.distance <= MATCH_THRESHOLD) {
        consecutiveRef.current += 1;
        if (consecutiveRef.current >= CONSECUTIVE_MATCHES_NEEDED) {
          clearInterval(intervalRef.current);
          setIsMatching(false);
          isMatchingRef.current = false;
          setMatchResult('success');
          onSuccess?.(targetStudentId);
        }
      } else {
        consecutiveRef.current = 0;
      }
    }, 500);

    setTimeout(() => {
      if (isMatchingRef.current) {
        clearInterval(intervalRef.current);
        setIsMatching(false);
        isMatchingRef.current = false;
        setMatchResult('failure');
        onFailure?.();
      }
    }, 10000);
  }, [targetStudentId, targetEncoding, videoRef, onSuccess, onFailure]);

  const stopMatching = useCallback(() => {
    clearInterval(intervalRef.current);
    setIsMatching(false);
    isMatchingRef.current = false;
  }, []);

  return { startMatching, stopMatching, matchResult, isMatching };
}
