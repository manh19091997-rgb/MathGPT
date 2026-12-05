export const OTHER_TOPIC = "Khác";

export const MIN_SUBMISSIONS_PER_TOPIC = 3;

const TOPICS_BY_GRADE: Record<number, string[]> = {
  6: [
    "Số tự nhiên và tính chia hết",
    "Số nguyên",
    "Phân số",
    "Số thập phân, tỉ số phần trăm",
    "Hình phẳng và đối xứng",
    "Điểm, đường thẳng, đoạn thẳng, góc",
    "Thống kê và xác suất",
  ],
  7: [
    "Số hữu tỉ, số thực",
    "Tỉ lệ thức, đại lượng tỉ lệ",
    "Biểu thức đại số, đa thức một biến",
    "Góc, đường thẳng song song",
    "Tam giác",
    "Hình khối (hộp chữ nhật, lăng trụ)",
    "Thống kê và xác suất",
  ],
  8: [
    "Đa thức nhiều biến, hằng đẳng thức",
    "Phân tích đa thức thành nhân tử",
    "Phân thức đại số",
    "Phương trình bậc nhất một ẩn, giải toán bằng cách lập phương trình",
    "Hàm số bậc nhất và đồ thị",
    "Tứ giác",
    "Định lí Thalès, tam giác đồng dạng",
    "Định lí Pythagore",
    "Hình chóp",
    "Thống kê và xác suất",
  ],
  9: [
    "Hệ phương trình bậc nhất hai ẩn",
    "Bất phương trình bậc nhất một ẩn",
    "Căn bậc hai, căn bậc ba",
    "Hàm số y = ax² và phương trình bậc hai",
    "Hệ thức lượng trong tam giác vuông",
    "Đường tròn, góc với đường tròn",
    "Đa giác đều, hình trụ, nón, cầu",
    "Thống kê và xác suất",
  ],
};

export function topicsForGrade(grade: number | undefined): string[] {
  const topics = grade ? TOPICS_BY_GRADE[grade] : undefined;
  return topics ? [...topics, OTHER_TOPIC] : [];
}

export const ALL_TOPICS: string[] = [
  ...new Set([...Object.values(TOPICS_BY_GRADE).flat(), OTHER_TOPIC]),
];

export interface TopicEntry {
  memberId: string;
  memberName: string;
  grade: number;
  topic: string;
  finalCorrect: boolean;
  hintCount: number;
}

export interface WeakStudent {
  memberId: string;
  name: string;
  topics: Array<{
    grade: number;
    topic: string;
    wrongCount: number;
    submissionCount: number;
  }>;
}

export interface TopicStat {
  grade: number;
  topic: string;
  submissionCount: number;
  wrongCount: number;
  averageHints: number;
  enoughData: boolean;
  weakStudents: Array<{
    memberId: string;
    name: string;
    wrongCount: number;
    submissionCount: number;
  }>;
}

export function aggregateTopics(entries: TopicEntry[]): TopicStat[] {
  const groups = new Map<string, TopicEntry[]>();
  for (const entry of entries) {
    if (!ALL_TOPICS.includes(entry.topic)) continue;
    const key = `${entry.grade}|${entry.topic}`;
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }

  return [...groups.values()]
    .map((group) => ({
      grade: group[0].grade,
      topic: group[0].topic,
      submissionCount: group.length,
      wrongCount: group.filter((e) => !e.finalCorrect).length,
      averageHints:
        group.reduce((sum, e) => sum + e.hintCount, 0) / group.length,
      enoughData: group.length >= MIN_SUBMISSIONS_PER_TOPIC,
      weakStudents: [...new Set(group.map((e) => e.memberId))]
        .map((memberId) => {
          const own = group.filter((e) => e.memberId === memberId);
          return {
            memberId,
            name: own[0].memberName,
            wrongCount: own.filter((e) => !e.finalCorrect).length,
            submissionCount: own.length,
          };
        })
        .filter((student) => student.wrongCount > 0)
        .sort(
          (a, b) =>
            b.wrongCount - a.wrongCount || a.name.localeCompare(b.name, "vi"),
        ),
    }))
    .sort(
      (a, b) =>
        Number(b.enoughData) - Number(a.enoughData) ||
        b.wrongCount / b.submissionCount - a.wrongCount / a.submissionCount ||
        b.submissionCount - a.submissionCount,
    );
}

export function groupWeakStudents(stats: TopicStat[]): WeakStudent[] {
  const students = new Map<string, WeakStudent>();
  for (const { grade, topic, weakStudents } of stats) {
    for (const { memberId, name, ...counts } of weakStudents) {
      const student = students.get(memberId) ?? { memberId, name, topics: [] };
      student.topics.push({ grade, topic, ...counts });
      students.set(memberId, student);
    }
  }
  const totalWrong = (student: WeakStudent) =>
    student.topics.reduce((sum, t) => sum + t.wrongCount, 0);
  return [...students.values()].sort(
    (a, b) => totalWrong(b) - totalWrong(a) || a.name.localeCompare(b.name, "vi"),
  );
}
