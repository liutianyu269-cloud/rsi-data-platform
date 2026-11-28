import styles from "./lab.module.css";

export type Node = { id: string; label: string; detail: string };

export default function WorkflowCanvas({ nodes }: { nodes: Node[] }) {
  return (
    <ol className={styles.canvas} aria-label="执行步骤">
      {nodes.map((node, index) => (
        <li key={node.id} className={styles.canvasNode}>
          <span className={styles.canvasNumber} aria-hidden="true">{index + 1}</span>
          <div>
            <strong>{node.label}</strong>
            <span className={styles.canvasDetail}>{node.detail}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}
