import { useEffect } from 'react';
import { useCamera } from '../hooks/useCamera';
import { useFaceMatch } from '../hooks/useFaceMatch';

export default function CameraView({ student, onSuccess, onCancel }) {
  const { videoRef, isActive, error, startCamera, stopCamera } = useCamera();
  const { startMatching, stopMatching, matchResult, isMatching } = useFaceMatch({
    targetStudentId: student?.id,
    targetEncoding: student?.face_encoding,
    videoRef,
    onSuccess: (id) => { stopCamera(); onSuccess(id); },
    onFailure: () => { stopCamera(); },
  });

  useEffect(() => {
    startCamera();
    return () => { stopCamera(); stopMatching(); };
  }, []);

  const classStart = import.meta.env.VITE_CLASS_START_TIME || '08:50';
  const lateMin = import.meta.env.VITE_LATE_THRESHOLD_MIN || '10';

  return (
    <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-40">
      <div className="bg-white rounded-2xl p-6 flex flex-col items-center gap-4 w-80 max-w-full mx-4">
        <h2 className="text-xl font-bold text-gray-800">{student?.name}</h2>

        {!student?.face_encoding ? (
          <p className="text-gray-500 text-sm text-center">얼굴이 등록되지 않은 학생입니다.</p>
        ) : (
          <>
            <div className="relative">
              <div className={`w-64 h-64 rounded-full overflow-hidden border-4 ${isMatching ? 'border-green-400' : 'border-gray-300'}`}>
                <video
                  ref={videoRef}
                  className="w-full h-full object-cover"
                  muted
                  playsInline
                />
              </div>
              {isMatching && (
                <div className="absolute inset-0 rounded-full border-4 border-green-400 border-dashed animate-spin" />
              )}
            </div>

            {error && <p className="text-red-500 text-sm text-center">{error}</p>}

            <p className="text-xs text-gray-500 text-center">
              수업 시작: {classStart} / 지각 기준: +{lateMin}분
            </p>

            <button
              onClick={startMatching}
              disabled={!isActive || isMatching}
              className="w-full bg-blue-500 text-white py-3 rounded-xl font-semibold disabled:opacity-50 hover:bg-blue-600 transition-colors"
            >
              {isMatching ? '얼굴 인식 중...' : '얼굴 인식으로 출석'}
            </button>
          </>
        )}

        <button
          onClick={() => { stopCamera(); stopMatching(); onCancel(); }}
          className="w-full bg-gray-100 text-gray-600 py-3 rounded-xl font-semibold hover:bg-gray-200 transition-colors"
        >
          취소
        </button>
      </div>
    </div>
  );
}
