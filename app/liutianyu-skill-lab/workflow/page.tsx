import type { Metadata } from "next";
import WorkflowWorkbench from "./workbench";

export const metadata: Metadata = {
  title: "Skill 工作台 · 人工编排",
  description: "选择回归场景，装配课程 Skill，连接端口并查看运行证据。",
};

export default function Page() {
  return <WorkflowWorkbench />;
}
