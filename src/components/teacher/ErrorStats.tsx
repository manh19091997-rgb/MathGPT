import Link from "next/link";

import MathText from "@/components/ui/MathText";
import { ERROR_KIND_LABELS, type ErrorStat } from "@/lib/errorStats";

export default function ErrorStats({
  stats,
  singleStudent = false,
}: {
  stats: ErrorStat[];
  singleStudent?: boolean;
}) {
  if (stats.length === 0) {
    return (
      <p className="mt-2 text-sm text-blue-600">
        Chưa ghi nhận lỗi nào từ các lượt gia sư AI phân tích.
      </p>
    );
  }

  const mistakes = stats.filter((stat) => stat.kind !== "INCOMPLETE");
  const incomplete = stats.filter((stat) => stat.kind === "INCOMPLETE");

  return (
    <div className="mt-2 flex flex-col gap-3">
      {[mistakes, incomplete].map((group, index) =>
        group.length === 0 ? null : (
          <ul
            key={index}
            className={`flex flex-col divide-y divide-blue-50 ${
              index === 1 ? "border-t-2 border-blue-100 pt-1" : ""
            }`}
          >
            {group.map((stat) => (
              <li key={stat.kind} className="py-2">
                <details>
                  <summary className="cursor-pointer text-sm font-medium text-blue-950">
                    {stat.kind === "INCOMPLETE"
                      ? "Thiếu bước/kết luận"
                      : (ERROR_KIND_LABELS[stat.kind] ?? stat.kind)}
                    <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800">
                      {singleStudent
                        ? `${stat.assignments.length} bài`
                        : `${stat.students.length} học sinh`}
                    </span>
                  </summary>
                  <div className="mt-2 flex flex-col gap-1 pl-4 text-xs text-blue-700">
                    {singleStudent
                      ? stat.assignments.map((name, i) => (
                          <p key={i}>
                            <MathText text={name} />
                          </p>
                        ))
                      : stat.students.map((student) => (
                          <p key={student.memberId}>
                            <Link
                              href={`/students/${student.memberId}`}
                              className="font-medium text-blue-600 hover:underline"
                            >
                              {student.name}
                            </Link>
                            {" · "}
                            <MathText text={student.assignments.join(", ")} />
                          </p>
                        ))}
                    {stat.examples.length > 0 ? (
                      <div className="mt-1 text-blue-500">
                        Dòng sai tiêu biểu:
                        {stat.examples.map((example) => (
                          <p key={example}>
                            <MathText text={example} />
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}
