"use client";

export default function DashboardError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4">
      <p className="text-gray-500 text-sm">페이지 로딩 중 오류가 발생했습니다.</p>
      <p className="text-xs text-gray-400">{error.message}</p>
      <button onClick={reset} className="px-4 py-2 text-sm bg-gray-900 text-white rounded-lg hover:bg-gray-800">
        다시 시도
      </button>
    </div>
  );
}
