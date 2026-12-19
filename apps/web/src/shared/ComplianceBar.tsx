import { ShieldCheck, ShieldAlert, WandSparkles } from "lucide-react";
import { audit } from "../../../api/src/core/compliance.ts";
export function ComplianceBar({
  text,
  rewrite,
}: {
  text: string;
  rewrite: (value: string) => void;
}) {
  const { hits, rewrite: clean } = audit(text);
  return hits.length ? (
    <section className="danger">
      <div className="row wrap">
        <ShieldAlert size={18} />
        已拦截 {hits.length} 处{" "}
        {hits.map((h) => (
          <mark key={h.start}>{h.word}</mark>
        ))}
        <button onClick={() => rewrite(clean)}>
          <WandSparkles size={15} />
          一键平实改写
        </button>
      </div>
      <div>建议稿 · {clean}（请核对后发布）</div>
    </section>
  ) : (
    <div className="pass row">
      <ShieldCheck size={17} />
      {text.trim()
        ? "未命中风险词 · 请确认内容属实"
        : "已开启夸大宣传与功效词检测"}
    </div>
  );
}
