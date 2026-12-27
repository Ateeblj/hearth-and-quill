import { useEffect, useState } from "react";
import { TitleSearch } from "@/components/admin/TitleSearch";
import { useServerFn } from "@/lib/next-compat";
import { toast } from "sonner";
import { adminListBooks, adminUpdateStock } from "@/lib/admin/admin.functions";

type Row = { _id: string; title: string; author: string; stock: number };

export function AdminInventoryPanel() {
  const listBooks = useServerFn(adminListBooks);
  const updateStock = useServerFn(adminUpdateStock);
  const [rows, setRows] = useState<Row[]>([]);
  const [drafts, setDrafts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        const res = await listBooks({ data: { limit: 500 } });
        if (res.ok) {
          const list = res.books.map((b: any) => ({
            _id: b._id,
            title: b.title,
            author: b.author,
            stock: b.stock,
          }));
          setRows(list);
          const d: Record<string, number> = {};
          list.forEach((r) => {
            d[r._id] = r.stock;
          });
          setDrafts(d);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [listBooks]);

  async function save(id: string, title: string) {
    const raw = drafts[id] ?? 0;
    if (!Number.isFinite(raw) || raw < 0) {
      toast.error("Stock must be 0 or higher");
      return;
    }
    const stock = Math.floor(raw);
    try {
      const res = await updateStock({ data: { id, stock } });
      if (res.ok) {
        setRows((prev) => prev.map((r) => (r._id === id ? { ...r, stock } : r)));
        toast.success(`Stock saved for ${title}`);
      } else {
        toast.error("Could not save stock");
      }
    } catch {
      toast.error("Could not save stock");
    }
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading inventory…</p>;

  const low = rows.filter((r) => (drafts[r._id] ?? r.stock) < 5);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl">Inventory</h1>
        <p className="text-xs text-muted-foreground">
          Update stock quantities. Low stock (below 5): {low.length} title{low.length === 1 ? "" : "s"}.
        </p>
      </div>
      <TitleSearch titles={rows.map((r) => r.title)} onSearch={setQ} />
      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5">Book</th>
              <th className="px-4 py-2.5">Stock</th>
              <th className="px-4 py-2.5">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.filter((r) => r.title.toLowerCase().startsWith(q.toLowerCase())).map((r) => {
              const qty = drafts[r._id] ?? r.stock;
              const isLow = qty < 5;
              return (
                <tr key={r._id} className={isLow ? "bg-primary/5" : undefined}>
                  <td className="px-4 py-2.5">
                    <p className="font-medium">{r.title}</p>
                    <p className="text-xs text-muted-foreground">{r.author}</p>
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      type="number"
                      min={0}
                      value={qty}
                      onChange={(e) =>
                        setDrafts((d) => ({ ...d, [r._id]: Number(e.target.value) }))
                      }
                      className="h-9 w-24 rounded-md border border-input bg-paper px-2 text-sm"
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => void save(r._id, r.title)}
                      className="text-sm font-medium text-primary hover:underline"
                    >
                      Save
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
