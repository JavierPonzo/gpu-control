import { IssueList } from "../components/IssueList";
import type { SystemIssue } from "../types";

interface Props {
  issues: SystemIssue[];
}

export function IssuesTab({ issues }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-lg font-semibold">System Issues</h1>
      <IssueList issues={issues} />
    </div>
  );
}
