import { useRef, useState, useCallback } from 'react';

export function useCamera() {
  const videoRef = useRef(null);
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState(null);

  const startCamera = useCallback(async () => {
    // 보안 컨텍스트(localhost 또는 https)가 아니면 getUserMedia 자체가 차단됨
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('이 브라우저/접속 환경에서는 카메라를 쓸 수 없습니다. http로 IP 접속한 경우 localhost 또는 https로 접속해주세요.');
      return;
    }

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
      switch (err.name) {
        case 'NotAllowedError':
          setError('카메라 권한이 거부되었습니다. 브라우저 주소창의 카메라 아이콘에서 허용해주세요.');
          break;
        case 'NotFoundError':
        case 'OverconstrainedError':
          setError('연결된 카메라를 찾을 수 없습니다. 카메라가 연결되어 있는지 확인해주세요.');
          break;
        case 'NotReadableError':
          setError('카메라를 다른 앱(줌, 팀즈 등)이 사용 중입니다. 해당 앱을 종료하고 다시 시도해주세요.');
          break;
        default:
          setError(`카메라를 시작할 수 없습니다. (${err.name || '알 수 없는 오류'})`);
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
