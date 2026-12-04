import { useEffect, useState } from "react";

type Task = { id: string; title: string; done: boolean };

export function TaskPanel({ revision }: { revision: number }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filter, setFilter] = useState("pending");
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  async function refresh() {
    const response = await fetch("/api/tasks");
    if (!response.ok) throw new Error("读取任务失败，请稍后重试");
    setTasks(await response.json());
    setLoaded(true);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/tasks")
      .then(async (response) => {
        if (!response.ok) throw new Error("读取任务失败，请稍后重试");
        const data: Task[] = await response.json();
        if (active) {
          setTasks(data);
          setLoaded(true);
          setError("");
        }
      })
      .catch((cause) => {
        if (active) setError(String(cause.message));
      });
    return () => {
      active = false;
    };
  }, [revision]);

  async function mutate(path: string, method: string, body?: object) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/tasks${path}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!response.ok) throw new Error("操作未成功，请重试");
      if (method === "POST") setTitle("");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "网络连接失败");
    } finally {
      setBusy(false);
    }
  }

  const completed = tasks.filter((task) => task.done).length;
  const visible = tasks.filter((task) => filter === "all" || task.done === (filter === "done"));
  return (
    <aside className="task-panel" aria-label="任务清单">
      <div className="eyebrow">YOUR NEXT STEP</div>
      <h2>把想法，变成进展。</h2>
      <p className="muted">每完成一件小事，给生活多一点秩序。</p>
      <div className="progress-card">
        <div>
          <strong>{tasks.length - completed}</strong>
          <span>件待办</span>
        </div>
        <div>
          <strong>{completed}</strong>
          <span>件已完成</span>
        </div>
      </div>
      <progress aria-label="任务完成进度" max={tasks.length || 1} value={completed} />
      <form
        className="quick-add"
        onSubmit={(event) => {
          event.preventDefault();
          if (title.trim()) void mutate("", "POST", { title: title.trim() });
        }}
      >
        <input
          aria-label="新任务"
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="记下一件小事…"
        />
        <button disabled={busy || !title.trim()} aria-label="添加任务">
          ＋
        </button>
      </form>
      <div className="filters" aria-label="任务筛选">
        {[
          ["pending", "待完成"],
          ["done", "已完成"],
          ["all", "全部"],
        ].map(([value, label]) => (
          <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>
            {label}
          </button>
        ))}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!loaded && !error && <p role="status">正在读取任务…</p>}
      {loaded && visible.length === 0 && (
        <div className="empty-tasks">
          {filter === "pending" ? "清单很轻，给下一件事留点空间。" : "这里暂时还没有任务。"}
        </div>
      )}
      <ul className="task-list">
        {visible.map((task) => (
          <li key={task.id}>
            <label>
              <input
                type="checkbox"
                checked={task.done}
                disabled={busy}
                onChange={() =>
                  void mutate(`/${encodeURIComponent(task.id)}`, "PATCH", { done: !task.done })
                }
              />
              <span className={task.done ? "done" : ""}>{task.title}</span>
            </label>
            <button
              className="delete-task"
              aria-label={`删除任务：${task.title}`}
              disabled={busy}
              onClick={() => {
                if (window.confirm(`删除“${task.title}”？`))
                  void mutate(`/${encodeURIComponent(task.id)}`, "DELETE");
              }}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <p className="local-note">任务保存在本机 · 手动管理无需模型密钥</p>
    </aside>
  );
}
