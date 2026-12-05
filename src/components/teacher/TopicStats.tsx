import { MIN_SUBMISSIONS_PER_TOPIC, type TopicStat } from "@/lib/topics";

export default function TopicStats({ stats }: { stats: TopicStat[] }) {
  if (stats.length === 0) {
    return (
      <p className="mt-2 text-sm text-blue-600">
        Chưa có bài nộp nào được chấm cho bài đã chọn dạng.
      </p>
    );
  }

  return (
    <div className="mt-2 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-blue-100 text-xs text-blue-600">
            <th className="py-2 pr-4 font-medium">Dạng bài</th>
            <th className="py-2 pr-4 font-medium">Khối</th>
            <th className="py-2 pr-4 font-medium">Bài nộp</th>
            <th className="py-2 pr-4 font-medium">Sai đáp án</th>
            <th className="py-2 font-medium">Gợi ý TB</th>
          </tr>
        </thead>
        <tbody>
          {stats.map((stat) => (
            <tr
              key={`${stat.grade}|${stat.topic}`}
              className="border-b border-blue-50 text-blue-700"
            >
              <td className="py-2 pr-4 font-medium text-blue-950">
                {stat.topic}
              </td>
              <td className="py-2 pr-4">{stat.grade}</td>
              <td className="py-2 pr-4">{stat.submissionCount}</td>
              <td className="py-2 pr-4">
                {stat.enoughData
                  ? `${Math.round((stat.wrongCount / stat.submissionCount) * 100)}% (${stat.wrongCount}/${stat.submissionCount})`
                  : `Chưa đủ dữ liệu (cần ${MIN_SUBMISSIONS_PER_TOPIC} bài)`}
              </td>
              <td className="py-2">{stat.averageHints.toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
