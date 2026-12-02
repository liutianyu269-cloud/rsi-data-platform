"use client";

import { useEffect, useState } from "react";
import styles from "./workbench.module.css";
import case1 from "./cases/case1.json";
import case2 from "./cases/case2.json";
import case3 from "./cases/case3.json";
import case4 from "./cases/case4.json";
import case5 from "./cases/case5.json";
import case6 from "./cases/case6.json";
import case7 from "./cases/case7.json";
import case8 from "./cases/case8.json";
import case9 from "./cases/case9.json";
import case10 from "./cases/case10.json";
import experiment from "./task3-results.json";

const api = (process.env.NEXT_PUBLIC_LTY_WORKFLOW_BACKEND ?? process.env.NEXT_PUBLIC_LTY_SKILL_BACKEND ?? "http://127.0.0.1:33479") + "/api/skill-lab/v2";
const savedKey = "liutianyu-skill-lab-v2-workflow";
const datasetLabels: Record<string, string> = { skillgenbench: "SkillGenBench", gittaskbench: "GitTaskBench" };
const blank: Workflow = { dataset: "", caseId: "", nodes: [] };

type Skill = {
  id: string; title: string; description: string | null; source: string | null;
  script: string | null; skillFile: string | null; inputType: string; outputType: string;
};
type Fixture = { id: string; title: string; inputRoot: string; expectedOutput: string; skillId: string; outputType?: string };
type Dataset = { dataset: string; cases: Fixture[]; skills: Skill[] };
type Registration = { loaded: boolean; generation: number; flowId: string; session: string };
type Catalog = { datasets: Dataset[]; skills: Skill[]; registrations: Record<string, Registration> };
type Binding = { from: "case"; port: "fixtures" } | { from: "node"; nodeId: string; port: "artifact" };
type Node = { id: string; skillId: string; input: Binding | null };
type Workflow = { dataset: string; caseId: string; nodes: Node[] };
type Trial = { group: string; score: number | null; stop: string; requests: number; runId: string | null; workflow: Workflow | null };
type ExperimentCase = { dataset: string; id: string; trials: Trial[] };
const task3 = experiment as ExperimentCase[];
const curated = [case1, case2, case3, case4, case5, case6, case7, case8, case9, case10] as Workflow[];
const analysisUrl = "https://github.com/liutianyu269-cloud/rsi-data-workbench/blob/rsi-data-spring-boot/CASES.md";
type Artifact = { path: string; bytes: number; sha256: string };
type NodeTrace = {
  id: string; skillId: string; status: "passed" | "failed"; elapsedMs: number;
  inputDirectory: string; outputDirectory: string | null; outputType: string;
  flowId: string | null; generation: number;
  artifacts: Artifact[]; error: string | null;
};
type Run = { id: string; flowId?: string; status: "passed" | "failed"; directory: string; nodes: NodeTrace[] };
type Action = "register" | "revoke" | "reload";
type Port = { key: string; label: string; type: string; binding: Binding };

const actionLabels: Record<Action, string> = { register: "注册并装配", revoke: "撤销", reload: "重载" };

async function request<T>(path: string, method = "GET", data?: object): Promise<T> {
  const response = await fetch(api + path, {
    method,
    cache: "no-store",
    headers: data ? { "Content-Type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined,
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? "课程后端请求失败");
  return body as T;
}

function matchingPort(node: Node, ports: Port[]) {
  const binding = node.input;
  const key = binding?.from === "node" ? binding.nodeId : binding?.from === "case" ? "fixtures" : "";
  return ports.find((port) => port.key === key);
}

function compatible(skill: Skill, port: Port) {
  return skill.inputType === port.type || (skill.inputType === "*" && port.binding.from === "node");
}

function restoreWorkflow(catalog: Catalog): Workflow {
  const fallback = { dataset: catalog.datasets[0]?.dataset ?? "", caseId: catalog.datasets[0]?.cases[0]?.id ?? "", nodes: [] };
  try {
    const stored = window.localStorage.getItem(savedKey);
    if (!stored) return fallback;
    const draft = JSON.parse(stored) as Workflow;
    const dataset = catalog.datasets.find((item) => item.dataset === draft.dataset);
    if (dataset?.cases.some((item) => item.id === draft.caseId) && Array.isArray(draft.nodes) &&
        draft.nodes.length <= 10 && draft.nodes.every((node) => typeof node.id === "string" &&
          catalog.skills.some((skill) => skill.id === node.skillId))) {
      return draft;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "课程后端请求失败";
}

export default function WorkflowWorkbench() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [workflow, setWorkflow] = useState<Workflow>(blank);
  const [run, setRun] = useState<Run | null>(null);
  const [busy, setBusy] = useState("catalog");
  const [notice, setNotice] = useState("");
  const [fault, setFault] = useState("");
  const dataset = catalog?.datasets.find((item) => item.dataset === workflow.dataset);
  const fixture = dataset?.cases.find((item) => item.id === workflow.caseId);
  const experimentCase = task3.find((item) => item.dataset === workflow.dataset && item.id === workflow.caseId);
  const curatedIndex = curated.findIndex((item) => item.dataset === workflow.dataset && item.caseId === workflow.caseId);
  const inputSkill = catalog?.skills.find((item) => item.id === fixture?.skillId);
  const visibleSkills = [...(dataset?.skills ?? []), ...(catalog?.skills.filter((skill) => !skill.script) ?? [])];
  const ports: Port[] = inputSkill
    ? [{ key: "fixtures", label: "场景输入 · fixtures", type: inputSkill.inputType, binding: { from: "case", port: "fixtures" } }]
    : [];
  const nodeViews = workflow.nodes.map((node, index) => {
    const skill = catalog?.skills.find((item) => item.id === node.skillId);
    const available = skill ? ports.filter((port) => compatible(skill, port)) : [];
    const binding = matchingPort(node, available);
    const declaredOutput = fixture && fixture.skillId === skill?.id && fixture.outputType
      ? fixture.outputType : skill?.outputType;
    const output = declaredOutput === "$input" ? binding?.type : declaredOutput;
    if (binding && output) {
      ports.push({ key: node.id, label: String(index + 1) + ". " + skill?.title + " · artifact", type: output,
        binding: { from: "node", nodeId: node.id, port: "artifact" } });
    }
    return { node, skill, available, binding, output };
  });
  const ready = Boolean(fixture && nodeViews.length && nodeViews.every(({ node, binding }) => binding &&
    catalog?.registrations[node.skillId]?.loaded));

  useEffect(() => {
    let active = true;
    request<Catalog>("/catalog").then((value) => {
      if (!active) return;
      setCatalog(value);
      setWorkflow(restoreWorkflow(value));
    }).catch((error) => {
      if (active) setFault(errorText(error));
    }).finally(() => {
      if (active) setBusy("");
    });
    return () => { active = false; };
  }, []);

  async function refresh() {
    setBusy("catalog");
    setFault("");
    try {
      const value = await request<Catalog>("/catalog");
      setCatalog(value);
      if (!value.datasets.some((item) => item.dataset === workflow.dataset)) {
        setWorkflow(restoreWorkflow(value));
      }
    } catch (error) {
      setFault(errorText(error));
    } finally {
      setBusy("");
    }
  }

  function replaceWorkflow(next: Workflow) {
    setWorkflow(next);
    setRun(null);
    setNotice("");
    setFault("");
  }

  function changeDataset(id: string) {
    const selected = catalog?.datasets.find((item) => item.dataset === id);
    replaceWorkflow({ dataset: id, caseId: selected?.cases[0]?.id ?? "", nodes: [] });
  }

  function add(skillId: string) {
    if (workflow.nodes.length >= 10) return;
    const node = { id: "node-" + window.crypto.randomUUID(), skillId, input: null };
    replaceWorkflow({ ...workflow, nodes: [...workflow.nodes, node] });
  }

  function move(index: number, offset: number) {
    const nodes = [...workflow.nodes];
    const [node] = nodes.splice(index, 1);
    nodes.splice(index + offset, 0, node);
    replaceWorkflow({ ...workflow, nodes });
  }

  function bind(nodeId: string, input: Binding | null) {
    replaceWorkflow({ ...workflow, nodes: workflow.nodes.map((node) => node.id === nodeId ? { ...node, input } : node) });
  }

  async function changeRegistration(skillId: string, action: Action) {
    const state = await request<Registration>("/registry/" + encodeURIComponent(skillId), "PUT", { action });
    setCatalog((previous) => previous && { ...previous, registrations: { ...previous.registrations, [skillId]: state } });
  }

  async function registry(skill: Skill, action: Action) {
    setBusy(skill.id);
    setFault("");
    setNotice("");
    try {
      await changeRegistration(skill.id, action);
      setNotice(skill.title + " · " + actionLabels[action] + "完成");
    } catch (error) {
      setFault(errorText(error));
    } finally {
      setBusy("");
    }
  }

  async function loadPreset(preset: Workflow, message: string) {
    if (!preset || !catalog) return;
    replaceWorkflow(preset);
    setBusy("preset");
    try {
      const required = new Set(preset.nodes.map((node) => node.skillId));
      for (const skillId of required) {
        if (!catalog.registrations[skillId]?.loaded) await changeRegistration(skillId, "register");
      }
      setNotice(message);
    } catch (error) {
      setFault(errorText(error));
    } finally {
      setBusy("");
    }
  }

  function loadCuratedCase() {
    return loadPreset(curated[curatedIndex], "已载入案例 " + (curatedIndex + 1) + " 的人工编排，可以编辑或直接运行。");
  }

  function save() {
    setFault("");
    try {
      window.localStorage.setItem(savedKey, JSON.stringify(workflow));
      setNotice("工作流已保存到当前浏览器。");
    } catch (error) {
      setFault(errorText(error));
    }
  }

  function exportJson() {
    const file = new Blob([JSON.stringify(workflow, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = curatedIndex >= 0 ? "case" + (curatedIndex + 1) + ".json" : workflow.caseId + "-workflow.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function execute() {
    setBusy("run");
    setRun(null);
    setFault("");
    setNotice("");
    try {
      setRun(await request<Run>("/runs", "POST", workflow));
    } catch (error) {
      setFault(errorText(error));
    } finally {
      setBusy("");
    }
  }

  return (
    <main lang="zh-CN" className={styles.app}>
      <header className={styles.bar}>
        <div className={styles.barInner}>
          <div className={styles.identity}><span aria-hidden="true">S</span> Skill 工作台 <small>刘添予</small></div>
          <div className={styles.barActions}>
            <a href={analysisUrl}>10 条案例分析</a>
            <button type="button" onClick={() => void refresh()} disabled={Boolean(busy)}>刷新目录</button>
          </div>
        </div>
      </header>
      <div className={styles.shell}>
        <section className={styles.heading} aria-labelledby="lab-title">
          <div>
            <h1 id="lab-title">人工编排</h1>
            <p>选择一个案例，载入已调整的编排，查看各节点的输入和产物。</p>
          </div>
          <span className={styles.connection} data-online={Boolean(catalog)}><i />{catalog ? "课程后端已连接" : "等待课程后端"}</span>
        </section>
        {fault && <p className={styles.error} role="alert">{fault}</p>}
        {notice && <p className={styles.notice} role="status">{notice}</p>}
        {busy === "catalog" && <p role="status" className={styles.notice}>正在读取课程目录…</p>}
        {catalog && !catalog.datasets.length && <p className={styles.notice}>课程工作区还没有已发布的回归目录。</p>}
        <section className={styles.scenario} aria-label="场景输入">
          <div>
            <label htmlFor="lab-dataset">数据集</label>
            <select id="lab-dataset" disabled={!catalog?.datasets.length || Boolean(busy)} value={workflow.dataset}
              onChange={(event) => changeDataset(event.target.value)}>
              {!catalog?.datasets.length && <option value="">等待目录</option>}
              {catalog?.datasets.map((item) => <option key={item.dataset} value={item.dataset}>{datasetLabels[item.dataset] ?? item.dataset}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="lab-case">回归场景</label>
            <select id="lab-case" disabled={!dataset?.cases.length || Boolean(busy)} value={workflow.caseId}
              onChange={(event) => replaceWorkflow({ ...workflow, caseId: event.target.value, nodes: [] })}>
              {!dataset?.cases.length && <option value="">等待场景</option>}
              {dataset?.cases.map((item) => {
                const number = curated.findIndex((preset) => preset.dataset === workflow.dataset && preset.caseId === item.id) + 1;
                return <option key={item.id} value={item.id}>{number ? "案例 " + number + " · " : ""}{item.id} · {item.title}</option>;
              })}
            </select>
          </div>
          {fixture && <div className={styles.expected}><span>预期产物</span><code>{fixture.expectedOutput}</code></div>}
        </section>
        {experimentCase && <section className={styles.panel} aria-label="任务三正式评分">
          <header className={styles.panelHead}><h2>任务三 · 正式评分</h2></header>
          {experimentCase.trials.map((trial) => {
            const label = trial.group === "free" ? "自由编排" : "人工经验干预";
            return <p key={trial.group}>
              <strong>{label}</strong>　原评分 {trial.score ?? "未评分"}　·　{trial.stop}　·　{trial.requests} 次请求　
              {trial.workflow && <button type="button" disabled={Boolean(busy)}
                onClick={() => trial.workflow && void loadPreset(trial.workflow, "已载入" + label + "流程。再次运行只执行原子 Skill，不调用模型。")}>载入{label}流程</button>}
              {trial.runId && <small>　运行记录 {trial.runId}</small>}
            </p>;
          })}
        </section>}
        <div className={styles.grid}>
          <section className={styles.panel} aria-labelledby="skill-list">
            <header className={styles.panelHead}><h2 id="skill-list">Skill 目录</h2><span>{visibleSkills.length} 项</span></header>
            <div className={styles.catalog}>
              {visibleSkills.map((skill) => {
                const state = catalog?.registrations[skill.id];
                const actions: Action[] = state?.loaded ? ["reload", "revoke"] : state?.generation ? ["reload"] : ["register"];
                return <article className={styles.skill} key={skill.id}>
                  <div className={styles.skillHead}><h3>{skill.title}</h3>
                    <span className={styles.pill} data-loaded={Boolean(state?.loaded)}>
                      {state?.loaded ? "已装配" : state?.generation ? "已撤销" : "未装配"}
                    </span>
                  </div>
                  <p>{skill.description}</p>
                  <div className={styles.ports}><code>{skill.inputType === "*" ? "任意产物目录" : skill.inputType}</code>
                    <span aria-hidden="true">→</span>
                    <code>{skill.outputType === "$input" ? "沿用输入类型" : skill.outputType}</code></div>
                  <details className={styles.metadata}>
                    <summary>来源与注册信息</summary>
                    <dl><dt>来源</dt><dd>{skill.source ?? "课程目录"}</dd>
                    {skill.skillFile && <><dt>说明文件</dt><dd><code>{skill.skillFile}</code></dd></>}
                    <dt>Flow ID</dt><dd><code>{state?.flowId}</code></dd>
                    <dt>装配版本</dt><dd>{state?.generation ?? 0}</dd></dl>
                  </details>
                  <div className={styles.skillButtons}>
                    {actions.map((action) => <button key={action} type="button" disabled={Boolean(busy)}
                      onClick={() => void registry(skill, action)}>{actionLabels[action]}</button>)}
                    <button type="button" className={styles.add} onClick={() => add(skill.id)}
                      disabled={!fixture || Boolean(busy) || workflow.nodes.length >= 10}>＋ 添加</button>
                  </div>
                </article>;
              })}
            </div>
          </section>
          <section className={styles.panel} aria-labelledby="workflow-nodes">
            <header className={styles.panelHead}>
              <h2 id="workflow-nodes">工作流 <span className={styles.nodeCount}>{workflow.nodes.length} 个节点</span></h2>
              {curatedIndex >= 0 && <button type="button" onClick={() => void loadCuratedCase()} disabled={Boolean(busy)}>
                {busy === "preset" ? "正在注册…" : "载入人工编排并注册 Skill"}
              </button>}
            </header>
            <div className={styles.editor}>
              {fixture && <div className={styles.source}>
                <span className={styles.portMark} aria-hidden="true">↳</span>
                <div><strong>场景输入</strong><code>{fixture.id}</code></div>
                <code>{inputSkill?.inputType}</code>
              </div>}
              {!workflow.nodes.length && <p className={styles.empty}>从 Skill 目录添加节点，再选择每个节点的输入来源。</p>}
              {nodeViews.length > 0 && <ol className={styles.nodes}>
                {nodeViews.map(({ node, skill, available, binding, output }, index) =>
                  <li key={node.id} className={styles.node}>
                    <div className={styles.nodeHead}>
                      <div><small>{String(index + 1).padStart(2, "0")}</small><strong>{skill?.title ?? node.skillId}</strong></div>
                      <div className={styles.nodeButtons}>
                        <button type="button" aria-label={"上移 " + (skill?.title ?? node.skillId)} disabled={index === 0 || Boolean(busy)}
                          onClick={() => move(index, -1)}>↑</button>
                        <button type="button" aria-label={"下移 " + (skill?.title ?? node.skillId)} disabled={index === nodeViews.length - 1 || Boolean(busy)}
                          onClick={() => move(index, 1)}>↓</button>
                        <button type="button" aria-label={"移除 " + (skill?.title ?? node.skillId)} disabled={Boolean(busy)}
                          onClick={() => replaceWorkflow({ ...workflow, nodes: workflow.nodes.filter((item) => item.id !== node.id) })}>移除</button>
                      </div>
                    </div>
                    <div className={styles.binding}>
                      <label htmlFor={node.id}>输入绑定</label>
                      <select id={node.id} value={binding?.key ?? ""} disabled={Boolean(busy)}
                        onChange={(event) => bind(node.id, available.find((port) => port.key === event.target.value)?.binding ?? null)}>
                        <option value="">{available.length ? "选择兼容的上游端口" : "当前顺序无兼容端口"}</option>
                        {available.map((port) => <option key={port.key} value={port.key}>{port.label} / {port.type}</option>)}
                      </select>
                      {node.input && !binding && <small className={styles.invalid}>原绑定不可用，请重新连接。</small>}
                      <span className={styles.output}>输出 <code>artifact</code> · {output ?? "待定"}</span>
                    </div>
                  </li>)}
              </ol>}
            </div>
            <div className={styles.toolbar}>
              <div>
                <button type="button" onClick={save} disabled={!fixture || Boolean(busy)}>保存到浏览器</button>
                <button type="button" onClick={exportJson} disabled={!fixture || Boolean(busy)}>导出 JSON</button>
              </div>
              <button type="button" className={styles.primary} onClick={() => void execute()} disabled={!ready || Boolean(busy)}>
                {busy === "run" ? "正在执行…" : "运行工作流"}
              </button>
            </div>
            {workflow.nodes.length > 0 && !ready && <p className={styles.hint}>装配所有节点使用的 Skill，并连接每个输入端口后即可运行。</p>}
          </section>
        </div>
        {run && <section className={styles.panel} aria-labelledby="run-results">
          <header className={styles.panelHead}><h2 id="run-results">运行结果</h2>
            <span className={styles.pill} data-loaded={run.status === "passed"}>{run.status === "passed" ? "执行完成" : "执行中止"}</span>
          </header>
          <div className={styles.results}>
            {run.flowId && <p className={styles.resultLocation}><span>组合流程 ID</span> <code>{run.flowId}</code></p>}
            <p className={styles.resultLocation}><span>记录目录</span> <code>{run.directory}/run.json</code></p>
            {run.nodes.map((node) => <details className={styles.trace} key={node.id} open>
              <summary><strong>{catalog?.skills.find((skill) => skill.id === node.skillId)?.title ?? node.skillId}</strong>
                <span>{node.status === "passed" ? "完成" : "失败"} · {node.elapsedMs} ms · {node.artifacts.length} 个文件</span></summary>
              <dl><dt>读取目录</dt><dd><code>{node.inputDirectory}</code></dd>
                {node.outputDirectory && <><dt>输出目录</dt><dd><code>{node.outputDirectory}</code></dd></>}
                                <dt>端口类型</dt><dd><code>{node.outputType}</code></dd>
                {node.flowId && <><dt>rsi-flow</dt><dd><code>{node.flowId}</code> · 装配版本 {node.generation}</dd></>}</dl>
              {node.error && <pre className={styles.error}>{node.error}</pre>}
              {node.artifacts.length > 0 && <div className={styles.files}><table><thead><tr><th>相对路径</th><th>字节</th><th>SHA-256</th></tr></thead>
                <tbody>{node.artifacts.map((item) => <tr key={item.path}><td><code>{item.path}</code></td>
                  <td>{item.bytes.toLocaleString()}</td><td><code>{item.sha256}</code></td></tr>)}</tbody></table></div>}
            </details>)}
          </div>
        </section>}
      </div>
    </main>
  );
}
