# 얼굴인식 에이전트

## 역할
브라우저에서 face-api.js를 사용한 얼굴 등록·매칭 로직 담당.
백엔드 에이전트와 병렬 실행.

## 생성할 파일
- `src/lib/faceRecognition.js`
- `client/src/hooks/useCamera.js`
- `client/src/hooks/useFaceMatch.js`
- `client/public/models/` 에 face-api.js 모델 파일 다운로드 스크립트

---

## 모델 파일 다운로드

`client/public/models/` 디렉토리에 아래 모델 파일이 필요하다.
`scripts/download-models.js` 파일을 만들어서 자동 다운로드한다.

필요한 모델:
- `ssd_mobilenetv1_model-weights_manifest.json`
- `ssd_mobilenetv1_model-shard1`
- `face_landmark_68_model-weights_manifest.json`
- `face_landmark_68_model-shard1`
- `face_recognition_model-weights_manifest.json`
- `face_recognition_model-shard1`
- `face_recognition_model-shard2`

다운로드 URL: `https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/`

---

## faceRecognition.js (서버사이드 유틸)

```js
// src/lib/faceRecognition.js
// 얼굴 벡터 비교 유틸 (서버에서 저장된 벡터 검증용)

function euclideanDistance(a, b) {
  if (!a || !b || a.length !== b.length) return Infinity;
  return Math.sqrt(a.reduce((sum, v, i) => sum + (v - b[i]) ** 2, 0));
}

function isMatch(encoding1, encoding2, threshold = 0.45) {
  const a = typeof encoding1 === 'string' ? JSON.parse(encoding1) : encoding1;
  const b = typeof encoding2 === 'string' ? JSON.parse(encoding2) : encoding2;
  return euclideanDistance(a, b) <= threshold;
}

module.exports = { euclideanDistance, isMatch };
```

---

## useCamera.js

```js
// client/src/hooks/useCamera.js
import { useRef, useState, useCallback } from 'react';

export function useCamera() {
  const videoRef = useRef(null);
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState(null);

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 640, height: 480 }
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setIsActive(true);
        setError(null);
      }
    } catch (err) {
      if (err.name === 'NotAllowedError') {
        setError('카메라 권한이 필요합니다. 브라우저 설정에서 허용해주세요.');
      } else {
        setError('카메라를 시작할 수 없습니다.');
      }
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (videoRef.current?.srcObject) {
      videoRef.current.srcObject.getTracks().forEach(t => t.stop());
      videoRef.current.srcObject = null;
      setIsActive(false);
    }
  }, []);

  return { videoRef, isActive, error, startCamera, stopCamera };
}
```

---

## useFaceMatch.js

```js
// client/src/hooks/useFaceMatch.js
import { useState, useCallback, useRef } from 'react';
import * as faceapi from 'face-api.js';

const MODELS_URL = '/models';
const MATCH_THRESHOLD = 0.45;
const CONSECUTIVE_MATCHES_NEEDED = 3; // 오인식 방지: 3회 연속 매칭 시 확정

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
  const [matchResult, setMatchResult] = useState(null); // 'success' | 'failure' | null
  const consecutiveRef = useRef(0);
  const intervalRef = useRef(null);

  const startMatching = useCallback(async () => {
    if (!targetEncoding) { onFailure?.(); return; }
    setIsMatching(true);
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
          setMatchResult('success');
          onSuccess?.(targetStudentId);
        }
      } else {
        consecutiveRef.current = 0;
      }
    }, 500);

    // 10초 타임아웃
    setTimeout(() => {
      if (isMatching) {
        clearInterval(intervalRef.current);
        setIsMatching(false);
        setMatchResult('failure');
        onFailure?.();
      }
    }, 10000);
  }, [targetStudentId, targetEncoding, videoRef, onSuccess, onFailure]);

  const stopMatching = useCallback(() => {
    clearInterval(intervalRef.current);
    setIsMatching(false);
  }, []);

  return { startMatching, stopMatching, matchResult, isMatching };
}
```

---

## client/package.json

```json
{
  "name": "attendance-client",
  "version": "1.0.0",
  "scripts": {
    "dev": "vite --port 5173",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "axios": "^1.6.7",
    "face-api.js": "^0.22.2",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "react-router-dom": "^6.22.3"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.2.1",
    "autoprefixer": "^10.4.18",
    "postcss": "^8.4.35",
    "tailwindcss": "^3.4.1",
    "vite": "^5.1.4"
  }
}
```

## vite.config.js

```js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3001' } }
});
```

---

## 완료 조건
- [ ] `loadFaceModels()` 호출 시 콘솔 오류 없음
- [ ] `useCamera` 훅으로 카메라 스트림 정상 시작
- [ ] 카메라 권한 거부 시 한국어 에러 메시지 표시
- [ ] `useFaceMatch` 훅 export 확인
- [ ] 완료 후 콘솔에 "✅ 얼굴인식 에이전트 완료" 출력
