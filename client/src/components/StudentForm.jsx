import { useState, useEffect, useCallback } from 'react';
import * as faceapi from 'face-api.js';
import api from '../hooks/useApi';
import { useCamera } from '../hooks/useCamera';
import { loadFaceModels } from '../hooks/useFaceMatch';
import ConsignmentCalendar from './ConsignmentCalendar';

function CameraModal({ studentId, onSuccess, onClose }) {
  const { videoRef, isActive, error, startCamera, stopCamera } = useCamera();
  const [status, setStatus] = useState('idle'); // idle | detecting | success | error
  const [message, setMessage] = useState('카메라가 준비되면 촬영 버튼을 눌러주세요.');

  useEffect(() => {
    // 카메라는 모델 로딩과 독립적으로 먼저 시작 (모델 오류가 카메라를 막지 않도록)
    startCamera();
    loadFaceModels().catch(() => {
      setStatus('error');
      setMessage('얼굴 인식 모델을 불러오지 못했습니다. 모델 파일을 다시 받아주세요. (node scripts/download-models.js)');
    });
    return () => stopCamera();
  }, []);

  const handleCapture = useCallback(async () => {
    if (!videoRef.current || !isActive) return;
    setStatus('detecting');
    setMessage('얼굴을 인식하는 중...');
    try {
      const detection = await faceapi
        .detectSingleFace(videoRef.current, new faceapi.SsdMobilenetv1Options())
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        setStatus('error');
        setMessage('얼굴을 감지할 수 없습니다. 정면을 바라보고 다시 시도해주세요.');
        return;
      }

      const encoding = JSON.stringify(Array.from(detection.descriptor));
      await api.put(`/students/${studentId}/face`, { face_encoding: encoding });
      setStatus('success');
      setMessage('얼굴 등록 완료!');
      stopCamera();
      setTimeout(() => onSuccess(), 1000);
    } catch {
      setStatus('error');
      setMessage('등록 중 오류가 발생했습니다. 다시 시도해주세요.');
    }
  }, [videoRef, isActive, studentId, stopCamera, onSuccess]);

  const statusColors = {
    idle: 'text-gray-500',
    detecting: 'text-blue-600',
    success: 'text-green-600',
    error: 'text-red-500',
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-[60] p-4">
      <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-sm flex flex-col items-center gap-4">
        <div className="flex items-center justify-between w-full">
          <h3 className="text-lg font-bold text-gray-800">카메라로 얼굴 등록</h3>
          <button onClick={() => { stopCamera(); onClose(); }} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
        </div>

        <div className={`relative w-60 h-60 rounded-full overflow-hidden border-4 ${status === 'success' ? 'border-green-400' : status === 'error' ? 'border-red-400' : 'border-gray-300'}`}>
          <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
          {status === 'detecting' && (
            <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-20">
              <div className="w-48 h-48 rounded-full border-4 border-blue-400 border-dashed animate-spin" />
            </div>
          )}
          {status === 'success' && (
            <div className="absolute inset-0 flex items-center justify-center bg-green-500 bg-opacity-80">
              <svg className="w-20 h-20 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
          )}
        </div>

        {error && <p className="text-red-500 text-sm text-center">{error}</p>}
        <p className={`text-sm text-center ${statusColors[status]}`}>{message}</p>

        <button
          onClick={handleCapture}
          disabled={!isActive || status === 'detecting' || status === 'success'}
          className="w-full bg-blue-500 text-white py-3 rounded-xl font-semibold hover:bg-blue-600 disabled:opacity-50 transition-colors"
        >
          {status === 'detecting' ? '인식 중...' : '촬영'}
        </button>

        {status === 'error' && (
          <button
            onClick={() => { setStatus('idle'); setMessage('카메라가 준비되면 촬영 버튼을 눌러주세요.'); }}
            className="w-full bg-gray-100 text-gray-600 py-2.5 rounded-xl text-sm font-medium hover:bg-gray-200 transition-colors"
          >
            다시 시도
          </button>
        )}
      </div>
    </div>
  );
}

export default function StudentForm({ student, onSave, onClose }) {
  const [form, setForm] = useState({
    name: student?.name || '',
    number: student?.number || '',
    student_phone: student?.student_phone || '',
    guardian_name: student?.guardian_name || '',
    guardian_phone: student?.guardian_phone || '',
    is_consignment: student?.is_consignment ? true : false,
  });
  const [faceRegistered, setFaceRegistered] = useState(!!student?.face_encoding);
  const [saving, setSaving] = useState(false);
  const [faceLoading, setFaceLoading] = useState(false);
  const [showCamera, setShowCamera] = useState(false);

  function update(key, value) {
    setForm(prev => ({ ...prev, [key]: value }));
  }

  async function handleFaceUpload(e) {
    const file = e.target.files[0];
    if (!file || !student?.id) return;
    setFaceLoading(true);
    try {
      await loadFaceModels();
      const img = await faceapi.bufferToImage(file);
      const detection = await faceapi
        .detectSingleFace(img)
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        alert('얼굴을 감지할 수 없습니다. 다른 사진을 사용해주세요.');
        return;
      }

      const encoding = JSON.stringify(Array.from(detection.descriptor));
      await api.put(`/students/${student.id}/face`, { face_encoding: encoding });
      setFaceRegistered(true);
    } catch {
      alert('얼굴 등록 중 오류가 발생했습니다.');
    } finally {
      setFaceLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (student?.id) {
        await api.put(`/students/${student.id}`, form);
      } else {
        await api.post('/students', form);
      }
      onSave();
    } catch (err) {
      alert(err.response?.data?.error || '저장 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-800">{student ? '학생 정보 수정' : '학생 추가'}</h2>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">이름 *</label>
                <input
                  value={form.name}
                  onChange={e => update('name', e.target.value)}
                  required
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">번호 *</label>
                <input
                  type="number"
                  value={form.number}
                  onChange={e => update('number', e.target.value)}
                  required
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">학생 전화번호</label>
              <input
                value={form.student_phone}
                onChange={e => update('student_phone', e.target.value)}
                placeholder="010-0000-0000"
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">보호자 이름</label>
                <input
                  value={form.guardian_name}
                  onChange={e => update('guardian_name', e.target.value)}
                  placeholder="홍부모(모)"
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">보호자 전화</label>
                <input
                  value={form.guardian_phone}
                  onChange={e => update('guardian_phone', e.target.value)}
                  placeholder="010-0000-0000"
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_consignment}
                onChange={e => update('is_consignment', e.target.checked)}
                className="w-4 h-4 accent-purple-600"
              />
              <span className="text-sm text-gray-700">위탁생</span>
            </label>

            {form.is_consignment && student?.id && (
              <div className="border rounded-xl p-4">
                <p className="text-sm font-medium text-gray-700 mb-3">위탁 등교일 설정</p>
                <ConsignmentCalendar studentId={student.id} />
              </div>
            )}

            {student?.id && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">얼굴 등록</label>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setShowCamera(true)}
                    className="bg-blue-50 text-blue-600 border border-blue-200 px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-100 transition-colors"
                  >
                    📷 카메라로 등록
                  </button>
                  <label className="cursor-pointer bg-gray-100 text-gray-700 px-4 py-2 rounded-lg text-sm hover:bg-gray-200 transition-colors">
                    {faceLoading ? '처리 중...' : '📁 파일 선택'}
                    <input type="file" accept="image/*" onChange={handleFaceUpload} className="hidden" />
                  </label>
                  {faceRegistered ? (
                    <span className="text-green-600 text-sm font-medium">✓ 등록 완료</span>
                  ) : (
                    <span className="text-gray-400 text-sm">● 얼굴 미등록</span>
                  )}
                </div>
              </div>
            )}

            <div className="flex gap-3 mt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 border border-gray-300 text-gray-600 py-2.5 rounded-xl font-medium hover:bg-gray-50 transition-colors"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 bg-blue-500 text-white py-2.5 rounded-xl font-medium hover:bg-blue-600 disabled:opacity-50 transition-colors"
              >
                {saving ? '저장 중...' : '저장'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {showCamera && (
        <CameraModal
          studentId={student.id}
          onSuccess={() => { setFaceRegistered(true); setShowCamera(false); }}
          onClose={() => setShowCamera(false)}
        />
      )}
    </>
  );
}
