export const ERROR_KIND_LABELS: Record<string, string> = {
  CONCEPT_ERROR: "Sai kiến thức",
  FORMULA_ERROR: "Sai công thức",
  METHOD_ERROR: "Sai phương pháp",
  ALGEBRA_ERROR: "Sai biến đổi đại số",
  CALCULATION_ERROR: "Sai tính toán",
  CONDITION_ERROR: "Sai/thiếu điều kiện",
  PRESENTATION_ERROR: "Sai trình bày",
  INCOMPLETE: "Bài làm chưa hoàn chỉnh",
};

const MAX_EXAMPLES = 3;

export interface ErrorEntry {
  memberId: string;
  memberName: string;
  assignmentId: string;
  assignmentName: string;
  errorKind: string | null;
  errorLocation: string | null;
}

export interface ErrorStat {
  kind: string;
  students: Array<{ memberId: string; name: string; assignments: string[] }>;
  assignments: string[];
  examples: string[];
}

export function aggregateErrors(entries: ErrorEntry[]): ErrorStat[] {
  const byKind = new Map<string, ErrorEntry[]>();
  for (const entry of entries) {
    if (!entry.errorKind) continue;
    const group = byKind.get(entry.errorKind);
    if (group) group.push(entry);
    else byKind.set(entry.errorKind, [entry]);
  }

  const assignmentNames = (group: ErrorEntry[]) => [
    ...new Map(group.map((e) => [e.assignmentId, e.assignmentName])).values(),
  ];

  return [...byKind.entries()]
    .map(([kind, group]) => ({
      kind,
      students: [...new Map(group.map((e) => [e.memberId, e.memberName]))]
        .map(([memberId, name]) => ({
          memberId,
          name,
          assignments: assignmentNames(
            group.filter((e) => e.memberId === memberId),
          ),
        }))
        .sort((a, b) => a.name.localeCompare(b.name, "vi")),
      assignments: assignmentNames(group),
      examples: [
        ...new Set(group.map((e) => e.errorLocation?.trim() ?? "")),
      ]
        .filter(Boolean)
        .slice(0, MAX_EXAMPLES),
    }))
    .sort(
      (a, b) =>
        b.students.length - a.students.length ||
        b.assignments.length - a.assignments.length,
    );
}
