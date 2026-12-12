export const OTHER_TOPIC = "Khác";

export const MIN_SUBMISSIONS_PER_TOPIC = 3;

export const DEFAULT_TOPICS_BY_GRADE: Record<number, string[]> = {
  9: [
    "Giải hệ phương trình đơn giản bằng phương pháp cộng, phương pháp thế và phương pháp đặt ẩn phụ",
    "Giải và biện luận hệ phương trình theo tham số m",
    "Tìm m để hệ phương trình có nghiệm (x;y) thỏa điều kiện cho trước",
    "Giải bài toán bằng cách lập hệ phương trình: Dạng toán tìm số",
    "Giải bài toán bằng cách lập hệ phương trình: Dạng toán chuyển động",
    "Giải bài toán bằng cách lập hệ phương trình: Dạng toán công việc làm chung làm riêng, vòi nước",
    "Giải bài toán bằng cách lập hệ phương trình: Dạng toán tỉ lệ phần trăm (%), năng suất",
    "Giải bài toán bằng cách lập hệ phương trình: Dạng toán sử dụng các kiến thức vật lý, hóa học",
  ],
};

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
    if (!entry.topic) continue;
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
