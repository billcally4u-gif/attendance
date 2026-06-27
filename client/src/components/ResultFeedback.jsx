export default function ResultFeedback({ result }) {
  if (!result) return null;

  const config = {
    '출석': {
      bg: 'bg-green-500',
      icon: (
        <svg className="w-24 h-24 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      ),
      text: '출석 완료',
    },
    '지각': {
      bg: 'bg-yellow-400',
      icon: (
        <svg className="w-24 h-24 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      text: '지각 처리',
    },
    '외부출석': {
      bg: 'bg-purple-500',
      icon: (
        <svg className="w-24 h-24 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
      text: '외부출석 처리',
    },
    failure: {
      bg: 'bg-red-500',
      icon: (
        <svg className="w-24 h-24 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      ),
      text: '인식 실패, 다시 시도해주세요',
    },
  };

  const c = config[result] || config.failure;

  return (
    <div className={`fixed inset-0 ${c.bg} flex flex-col items-center justify-center z-50`}>
      {c.icon}
      <p className="text-white text-4xl font-bold mt-6">{c.text}</p>
    </div>
  );
}
