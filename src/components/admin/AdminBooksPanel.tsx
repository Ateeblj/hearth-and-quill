import { useEffect, useRef, useState } from "react";
import { TitleSearch } from "@/components/admin/TitleSearch";
import { useServerFn } from "@/lib/next-compat";
import { ImagePlus, LoaderCircle, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  adminListBooks,
  adminCreateBook,
  adminUpdateBook,
  adminDeleteBook,
  adminListCategories,
  adminUploadCover,
  adminFindCover,
  adminPublishSite,
} from "@/lib/admin/admin.functions";
import { formatPrice, LANGUAGES } from "@/lib/constants";

type BookRow = {
  _id: string;
  title: string;
  author: string;
  price: number;
  stock: number;
  category: string;
  isbn?: string;
  blurb?: string;
  language?: string;
  formats?: string[];
  isFeatured?: boolean;
  isBestseller?: boolean;
  isNew?: boolean;
  coverImage?: string;
};

/** What to tell the admin about the live-site rebuild (only relevant on Vercel). */
function deployNote(deploy: string | undefined) {
  switch (deploy) {
    case "triggered":
      return " The live site is rebuilding and will show it in about a minute.";
    case "not-configured":
      return " To update the live site automatically, add VERCEL_DEPLOY_HOOK_URL in Vercel.";
    case "failed":
      return " The live-site rebuild could not be started, so press Publish now.";
    default:
      return "";
  }
}

const emptyForm = {
  title: "",
  author: "",
  price: "",
  stock: "",
  category: "literary-fiction",
  language: "English",
  isbn: "",
  blurb: "",
  coverUrl: "",
  paperback: true,
  hardcover: false,
  isFeatured: false,
  isBestseller: false,
  isNew: true,
};

/** Shrinks big photos to a 2:3 cover size (max 600x900) before upload; falls back to the original file. */
async function shrinkImage(file: File): Promise<File> {
  try {
    if (!file.type.startsWith("image/")) return file;
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 600 / bmp.width, 900 / bmp.height);
    if (scale === 1 && file.size <= 400 * 1024) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#fff"; // transparent PNGs become white, not black, as JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
    if (!blob || (scale === 1 && blob.size >= file.size)) return file;
    return new File([blob], "cover.jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

function Thumb({ src, title }: { src?: string; title: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) {
    return (
      <span
        className="flex h-12 w-8 shrink-0 items-center justify-center rounded-sm border border-dashed border-border text-[0.55rem] text-muted-foreground"
        title="No cover yet"
      >
        none
      </span>
    );
  }
  return (
    // Plain <img>: covers can come from Open Library, any pasted link, or public/covers.
    <img src={src} alt={`Cover of ${title}`} onError={() => setFailed(true)} className="h-12 w-8 shrink-0 rounded-sm object-cover shadow-sm" />
  );
}

export function AdminBooksPanel() {
  const listBooks = useServerFn(adminListBooks);
  const createBook = useServerFn(adminCreateBook);
  const updateBook = useServerFn(adminUpdateBook);
  const deleteBook = useServerFn(adminDeleteBook);
  const listCategories = useServerFn(adminListCategories);
  const uploadCover = useServerFn(adminUploadCover);
  const findCover = useServerFn(adminFindCover);
  const publishSite = useServerFn(adminPublishSite);

  const [books, setBooks] = useState<BookRow[]>([]);
  const [categories, setCategories] = useState<Array<{ slug: string; name: string }>>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [storage, setStorage] = useState<"files" | "blob">("files");
  const [canPublish, setCanPublish] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCover, setEditCover] = useState<File | null>(null);
  const [editPreview, setEditPreview] = useState("");
  useEffect(() => {
    if (!editCover) { setEditPreview(""); return; }
    const url = URL.createObjectURL(editCover);
    setEditPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [editCover]);
  useEffect(() => setEditCover(null), [editingId]);
  const [editForm, setEditForm] = useState(emptyForm);
  const rowFileInput = useRef<HTMLInputElement>(null);
  const uploadTarget = useRef<string | null>(null);

  async function reload(query?: string) {
    setLoading(true);
    try {
      const res = await listBooks({ data: { q: query ?? q, limit: 500 } });
      if (res.ok) {
        setBooks(res.books as BookRow[]);
        setStorage(res.storage);
        setCanPublish(res.canPublish);
      }
    } catch {
      toast.error("Could not load books");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
    void (async () => {
      try {
        const res = await listCategories();
        if (res.ok) setCategories(res.categories);
      } catch {
        /* the form still works with the default category */
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!coverFile) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(coverFile);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [coverFile]);

  function resetForm() {
    setForm(emptyForm);
    setCoverFile(null);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.author.trim()) {
      toast.error("Title and author are required");
      return;
    }
    if (!form.paperback && !form.hardcover) {
      toast.error("Pick at least one format");
      return;
    }
    const priceNum = Number(form.price);
    const stockNum = Number(form.stock || 0);
    if (!form.price.trim() || !Number.isFinite(priceNum) || priceNum < 0) {
      toast.error("Enter a valid non-negative price");
      return;
    }
    if (!Number.isInteger(stockNum) || stockNum < 0) {
      toast.error("Stock must be a whole number (0 or more)");
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("title", form.title.trim());
      fd.set("author", form.author.trim());
      fd.set("price", String(priceNum));
      fd.set("stock", String(stockNum));
      fd.set("category", form.category);
      fd.set("language", form.language);
      fd.set("isbn", form.isbn.trim());
      fd.set("blurb", form.blurb.trim());
      fd.set("coverUrl", form.coverUrl.trim());
      if (form.paperback) fd.append("formats", "paperback");
      if (form.hardcover) fd.append("formats", "hardcover");
      fd.set("isFeatured", String(form.isFeatured));
      fd.set("isBestseller", String(form.isBestseller));
      fd.set("isNew", String(form.isNew));
      if (coverFile) fd.set("cover", await shrinkImage(coverFile));

      const res = await createBook(fd);
      if (!res.ok) {
        toast.error(("message" in res && res.message) || "Could not create book");
        return;
      }
      const how = "coverStatus" in res ? res.coverStatus : "none";
      toast.success(
        (how === "none"
          ? "Book added. No cover found yet, so use the image button in its row to add one."
          : how === "openlibrary"
            ? "Book added with a cover from Open Library."
            : "Book added with its cover.") + deployNote(res.deploy),
      );
      resetForm();
      setShowForm(false);
      await reload();
    } catch {
      toast.error("Could not create book");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string, title: string) {
    if (!confirm(`Delete "${title}" from the website? This cannot be undone.`)) return;
    try {
      const res = await deleteBook({ data: { id } });
      if (res.ok) {
        toast.success("Book deleted." + deployNote(res.deploy));
        setBooks((prev) => prev.filter((b) => b._id !== id));
      } else toast.error("Delete failed");
    } catch {
      toast.error("Delete failed");
    }
  }

  async function toggleFeatured(book: BookRow) {
    try {
      const res = await updateBook({
        data: { id: book._id, patch: { isFeatured: !book.isFeatured } },
      });
      if (res.ok) {
        setBooks((prev) =>
          prev.map((b) => (b._id === book._id ? { ...b, isFeatured: !b.isFeatured } : b)),
        );
        toast.success("Updated." + deployNote(res.deploy));
      } else toast.error("Could not update");
    } catch {
      toast.error("Could not update");
    }
  }

  function startEdit(book: BookRow) {
    setEditingId(book._id);
    setEditForm({
      title: book.title,
      author: book.author,
      price: String(book.price),
      stock: String(book.stock),
      category: book.category,
      language: book.language || "English",
      isbn: book.isbn || "",
      blurb: book.blurb || "",
      coverUrl: "",
      paperback: book.formats ? book.formats.includes("paperback") : true,
      hardcover: book.formats ? book.formats.includes("hardcover") : false,
      isFeatured: Boolean(book.isFeatured),
      isBestseller: Boolean(book.isBestseller),
      isNew: Boolean(book.isNew),
    });
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    const priceNum = Number(editForm.price);
    const stockNum = Number(editForm.stock);
    if (!editForm.title.trim() || !editForm.author.trim()) {
      toast.error("Title and author are required");
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 0 || !Number.isInteger(stockNum) || stockNum < 0) {
      toast.error("Enter a valid price and whole-number stock");
      return;
    }
    const formats: Array<"paperback" | "hardcover"> = [];
    if (editForm.paperback) formats.push("paperback");
    if (editForm.hardcover) formats.push("hardcover");
    if (formats.length === 0) {
      toast.error("Pick at least one format");
      return;
    }
    setSaving(true);
    try {
      const res = await updateBook({
        data: {
          id: editingId,
          patch: {
            title: editForm.title.trim(),
            author: editForm.author.trim(),
            price: priceNum,
            stock: stockNum,
            category: editForm.category,
            language: editForm.language as (typeof LANGUAGES)[number],
            isbn: editForm.isbn.trim(),
            blurb: editForm.blurb.trim(),
            formats,
            isFeatured: editForm.isFeatured,
            isBestseller: editForm.isBestseller,
            isNew: editForm.isNew,
          },
        },
      });
      if (res.ok) {
        toast.success("Book updated." + deployNote(res.deploy));
        if (editCover) {
          try {
            const fd = new FormData();
            fd.set("id", editingId);
            fd.set("cover", await shrinkImage(editCover));
            const up = await uploadCover(fd);
            if (!up.ok) {
              toast.error(("message" in up && up.message) || "Details saved, but the cover did not upload.");
              return;
            }
          } catch (err) {
            console.error("[cover upload]", err);
            toast.error("Details saved, but the cover did not upload.");
            return;
          }
        }
        setEditingId(null);
        await reload();
      } else {
        toast.error(("message" in res && res.message) || "Could not update book");
      }
    } catch {
      toast.error("Could not update book");
    } finally {
      setSaving(false);
    }
  }

  function pickCoverFor(id: string) {
    uploadTarget.current = id;
    rowFileInput.current?.click();
  }

  async function handleRowUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    const id = uploadTarget.current;
    e.target.value = ""; // lets the same file be chosen again
    if (!file || !id) return;
    setBusyId(id);
    try {
      const fd = new FormData();
      fd.set("id", id);
      fd.set("cover", await shrinkImage(file));
      const res = await uploadCover(fd);
      if (res.ok) {
        setBooks((prev) => prev.map((b) => (b._id === id ? { ...b, coverImage: res.book.coverImage } : b)));
        toast.success("Cover updated." + deployNote(res.deploy));
      } else toast.error(("message" in res && res.message) || "Could not upload cover");
    } catch {
      toast.error("Could not upload cover");
    } finally {
      setBusyId(null);
    }
  }

  async function handleFindCover(id: string) {
    setBusyId(id);
    try {
      const res = await findCover({ data: { id } });
      if (res.ok) {
        setBooks((prev) => prev.map((b) => (b._id === id ? { ...b, coverImage: res.book.coverImage } : b)));
        toast.success("Cover found on Open Library." + deployNote(res.deploy));
      } else toast.error(("message" in res && res.message) || "No cover found");
    } catch {
      toast.error("Could not look up a cover");
    } finally {
      setBusyId(null);
    }
  }

  async function handlePublish() {
    setPublishing(true);
    try {
      const res = await publishSite();
      if (res.ok) toast.success("Rebuilding the live site. It will be updated in about a minute.");
      else toast.error(deployNote(res.deploy).trim() || "Could not start the rebuild");
    } catch {
      toast.error("Could not start the rebuild");
    } finally {
      setPublishing(false);
    }
  }

  const catName = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? slug;
  const input = "h-10 rounded-md border border-input bg-paper px-3 text-sm";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl">Books</h1>
          <p className="text-xs text-muted-foreground">
            Everything here is the live website catalogue. Add a book and it shows up on the home page, shop and book page with its cover.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex h-10 items-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground"
        >
          <Plus className="size-4" /> Add book
        </button>
      </div>

      {storage === "blob" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-secondary/50 px-4 py-3 text-xs text-muted-foreground">
          <p>
            Live site: changes are saved right away and go public after a short rebuild (about a minute).
            {!canPublish && " Add VERCEL_DEPLOY_HOOK_URL in Vercel to start that rebuild automatically."}
          </p>
          {canPublish && (
            <button type="button" onClick={() => void handlePublish()} disabled={publishing} className="h-8 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground disabled:opacity-60">
              {publishing ? "Starting…" : "Publish now"}
            </button>
          )}
        </div>
      )}

      <input ref={rowFileInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void handleRowUpload(e)} />

      <TitleSearch titles={books.map((x) => x.title)} onSearch={(v) => { const hit = books.find((x) => x.title === v); if (hit) startEdit(hit); else { setQ(v); void reload(v); } }} />

      {showForm && (
        <form onSubmit={handleCreate} className="space-y-3 rounded-lg border border-border bg-card p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <input required placeholder="Title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className={input} />
            <input required placeholder="Author" value={form.author} onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))} className={input} />
            <input type="number" min={0} step="any" placeholder="Price (Rs.)" value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} className={input} />
            <input type="number" min={0} step={1} placeholder="Stock" value={form.stock} onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))} className={input} />
            <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className={input}>
              {(categories.length ? categories : [{ slug: "literary-fiction", name: "Literary Fiction" }]).map((c) => (
                <option key={c.slug} value={c.slug}>{c.name}</option>
              ))}
            </select>
            <select value={form.language} onChange={(e) => setForm((f) => ({ ...f, language: e.target.value }))} className={input}>
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
            <input placeholder="ISBN (optional, helps find the cover)" value={form.isbn} onChange={(e) => setForm((f) => ({ ...f, isbn: e.target.value }))} className={input} />
            <input type="url" placeholder="Cover image link (optional)" value={form.coverUrl} onChange={(e) => setForm((f) => ({ ...f, coverUrl: e.target.value }))} className={input} />
          </div>
          <textarea placeholder="Short blurb" value={form.blurb} onChange={(e) => setForm((f) => ({ ...f, blurb: e.target.value }))} rows={2} className="w-full rounded-md border border-input bg-paper px-3 py-2 text-sm" />

          <div className="flex flex-wrap items-center gap-4 rounded-md border border-dashed border-border p-3">
            {preview ? (
              <img src={preview} alt="Chosen cover preview" className="h-24 w-16 rounded-sm object-cover shadow-sm" />
            ) : (
              <span className="flex h-24 w-16 items-center justify-center rounded-sm border border-border text-[0.65rem] text-muted-foreground">No image</span>
            )}
            <div className="min-w-0 flex-1 space-y-1.5 text-sm">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border px-3 py-1.5 hover:bg-secondary">
                <ImagePlus className="size-4" /> {coverFile ? "Change cover photo" : "Upload cover photo"}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)} />
              </label>
              {coverFile && (
                <button type="button" onClick={() => setCoverFile(null)} className="ml-2 text-xs text-muted-foreground underline">Remove</button>
              )}
              <p className="text-xs text-muted-foreground">
                JPG, PNG or WebP, portrait works best (about 600×900). Big photos are shrunk automatically. If you skip the photo and the link, the cover is looked up on Open Library for you.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.paperback} onChange={(e) => setForm((f) => ({ ...f, paperback: e.target.checked }))} /> Paperback</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.hardcover} onChange={(e) => setForm((f) => ({ ...f, hardcover: e.target.checked }))} /> Hardcover</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.isNew} onChange={(e) => setForm((f) => ({ ...f, isNew: e.target.checked }))} /> New arrival</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm((f) => ({ ...f, isFeatured: e.target.checked }))} /> Featured on homepage</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.isBestseller} onChange={(e) => setForm((f) => ({ ...f, isBestseller: e.target.checked }))} /> Bestseller</label>
          </div>

          {editingId && (
        <form onSubmit={handleSaveEdit} className="space-y-3 rounded-lg border border-primary/40 bg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg">Edit Book</h2>
            <button type="button" onClick={() => setEditingId(null)} className="text-xs text-muted-foreground hover:text-foreground">Close</button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input required placeholder="Title" value={editForm.title} onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))} className={input} />
            <input required placeholder="Author" value={editForm.author} onChange={(e) => setEditForm((f) => ({ ...f, author: e.target.value }))} className={input} />
            <input type="number" min={0} step="any" placeholder="Price (Rs.)" value={editForm.price} onChange={(e) => setEditForm((f) => ({ ...f, price: e.target.value }))} className={input} />
            <input type="number" min={0} step={1} placeholder="Stock" value={editForm.stock} onChange={(e) => setEditForm((f) => ({ ...f, stock: e.target.value }))} className={input} />
            <select value={editForm.category} onChange={(e) => setEditForm((f) => ({ ...f, category: e.target.value }))} className={input}>
              {(categories.length ? categories : [{ slug: "literary-fiction", name: "Literary Fiction" }]).map((c) => (
                <option key={c.slug} value={c.slug}>{c.name}</option>
              ))}
            </select>
            <select value={editForm.language} onChange={(e) => setEditForm((f) => ({ ...f, language: e.target.value }))} className={input}>
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
            <input placeholder="ISBN" value={editForm.isbn} onChange={(e) => setEditForm((f) => ({ ...f, isbn: e.target.value }))} className={input} />
          </div>
          <div className="flex items-center gap-3">
            {editPreview && <img src={editPreview} alt="New cover preview" className="h-24 w-16 rounded-sm object-cover" />}
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-secondary">
              <ImagePlus className="size-4" /> Change cover photo
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => setEditCover(e.target.files?.[0] ?? null)} />
            </label>
          </div>
          <textarea placeholder="Short blurb" value={editForm.blurb} onChange={(e) => setEditForm((f) => ({ ...f, blurb: e.target.value }))} rows={2} className="w-full rounded-md border border-input bg-paper px-3 py-2 text-sm" />
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={editForm.paperback} onChange={(e) => setEditForm((f) => ({ ...f, paperback: e.target.checked }))} /> Paperback</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={editForm.hardcover} onChange={(e) => setEditForm((f) => ({ ...f, hardcover: e.target.checked }))} /> Hardcover</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={editForm.isNew} onChange={(e) => setEditForm((f) => ({ ...f, isNew: e.target.checked }))} /> New arrival</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={editForm.isFeatured} onChange={(e) => setEditForm((f) => ({ ...f, isFeatured: e.target.checked }))} /> Featured on homepage</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={editForm.isBestseller} onChange={(e) => setEditForm((f) => ({ ...f, isBestseller: e.target.checked }))} /> Bestseller</label>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60">
              {saving && <LoaderCircle className="size-4 animate-spin" />}
              Save changes
            </button>
            <button type="button" onClick={() => setEditingId(null)} className="h-10 rounded-md border border-border px-4 text-sm">Cancel</button>
          </div>
        </form>
      )}

      <div className="flex gap-2">
            <button type="submit" disabled={saving} className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60">
              {saving && <LoaderCircle className="size-4 animate-spin" />}
              {saving ? "Adding & finding cover…" : "Add to website"}
            </button>
            <button type="button" onClick={() => { setShowForm(false); resetForm(); }} className="h-10 rounded-md border border-border px-4 text-sm">Cancel</button>
          </div>
        </form>
      )}

      {editingId && (
        <form onSubmit={handleSaveEdit} className="space-y-3 rounded-lg border border-primary/40 bg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg">Edit Book</h2>
            <button type="button" onClick={() => setEditingId(null)} className="text-xs text-muted-foreground hover:text-foreground">Close</button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input required placeholder="Title" value={editForm.title} onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))} className={input} />
            <input required placeholder="Author" value={editForm.author} onChange={(e) => setEditForm((f) => ({ ...f, author: e.target.value }))} className={input} />
            <input type="number" min={0} step="any" placeholder="Price (Rs.)" value={editForm.price} onChange={(e) => setEditForm((f) => ({ ...f, price: e.target.value }))} className={input} />
            <input type="number" min={0} step={1} placeholder="Stock" value={editForm.stock} onChange={(e) => setEditForm((f) => ({ ...f, stock: e.target.value }))} className={input} />
            <select value={editForm.category} onChange={(e) => setEditForm((f) => ({ ...f, category: e.target.value }))} className={input}>
              {(categories.length ? categories : [{ slug: "literary-fiction", name: "Literary Fiction" }]).map((c) => (
                <option key={c.slug} value={c.slug}>{c.name}</option>
              ))}
            </select>
            <select value={editForm.language} onChange={(e) => setEditForm((f) => ({ ...f, language: e.target.value }))} className={input}>
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
            <input placeholder="ISBN" value={editForm.isbn} onChange={(e) => setEditForm((f) => ({ ...f, isbn: e.target.value }))} className={input} />
          </div>
          <textarea placeholder="Short blurb" value={editForm.blurb} onChange={(e) => setEditForm((f) => ({ ...f, blurb: e.target.value }))} rows={2} className="w-full rounded-md border border-input bg-paper px-3 py-2 text-sm" />
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={editForm.paperback} onChange={(e) => setEditForm((f) => ({ ...f, paperback: e.target.checked }))} /> Paperback</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={editForm.hardcover} onChange={(e) => setEditForm((f) => ({ ...f, hardcover: e.target.checked }))} /> Hardcover</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={editForm.isNew} onChange={(e) => setEditForm((f) => ({ ...f, isNew: e.target.checked }))} /> New arrival</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={editForm.isFeatured} onChange={(e) => setEditForm((f) => ({ ...f, isFeatured: e.target.checked }))} /> Featured on homepage</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={editForm.isBestseller} onChange={(e) => setEditForm((f) => ({ ...f, isBestseller: e.target.checked }))} /> Bestseller</label>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60">
              {saving && <LoaderCircle className="size-4 animate-spin" />}
              Save changes
            </button>
            <button type="button" onClick={() => setEditingId(null)} className="h-10 rounded-md border border-border px-4 text-sm">Cancel</button>
          </div>
        </form>
      )}

      <div className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void reload()} placeholder="Search title, author, ISBN…" className="h-10 flex-1 rounded-md border border-input bg-paper px-3 text-sm" />
        <button type="button" onClick={() => void reload()} className="h-10 rounded-md border border-border px-4 text-sm">Search</button>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading books…</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">Title</th>
                <th className="px-4 py-2.5">Price</th>
                <th className="px-4 py-2.5">Stock</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5">Featured</th>
                <th className="px-4 py-2.5">Cover</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {books.map((b) => (
                <tr key={b._id}>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-3">
                      <Thumb src={b.coverImage} title={b.title} />
                      <div className="min-w-0">
                        <p className="font-medium">{b.title}</p>
                        <p className="text-xs text-muted-foreground">{b.author}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 tabular-nums">{formatPrice(b.price)}</td>
                  <td className="px-4 py-2.5 tabular-nums">{b.stock}</td>
                  <td className="px-4 py-2.5 text-xs">{catName(b.category)}</td>
                  <td className="px-4 py-2.5">
                    <button type="button" onClick={() => void toggleFeatured(b)} className={`rounded-sm px-2 py-0.5 text-xs ${b.isFeatured ? "bg-accent text-accent-foreground" : "bg-secondary"}`}>
                      {b.isFeatured ? "Yes" : "No"}
                    </button>
                  </td>
                  <td className="px-4 py-2.5">
                    {busyId === b._id ? (
                      <LoaderCircle className="size-4 animate-spin text-muted-foreground" aria-label="Working" />
                    ) : (
                      <div className="flex items-center gap-3 text-muted-foreground">
                        <button type="button" onClick={() => pickCoverFor(b._id)} className="hover:text-foreground" aria-label={`Upload cover for ${b.title}`} title="Upload your own cover photo">
                          <ImagePlus className="size-4" />
                        </button>
                        <button type="button" onClick={() => void handleFindCover(b._id)} className="hover:text-foreground" aria-label={`Find cover for ${b.title} on Open Library`} title="Find cover on Open Library">
                          <Search className="size-4" />
                        </button>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={() => startEdit(b)} className="text-muted-foreground hover:text-foreground" aria-label={`Edit ${b.title}`} title="Edit book">
                        <Pencil className="size-4" />
                      </button>
                      <button type="button" onClick={() => void handleDelete(b._id, b.title)} className="text-muted-foreground hover:text-destructive" aria-label={`Delete ${b.title}`}>
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {books.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No books found.</p>}
        </div>
      )}
    </div>
  );
}
