import Image from "next/image";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/admin";
import { buildListHref, parseListParams, type SearchParams } from "@/lib/admin/list";
import {
  GENERATION_KINDS,
  GENERATION_SORTABLE,
  listGenerations,
  type Generation,
  type GenerationKind,
} from "@/lib/supabase/queries/generations";
import {
  ARTWORK_VIEWS,
  listArtworkDesigns,
  listOtherArtworkFiles,
  type ArtworkDesign,
  type ArtworkFile,
  type ArtworkRole,
  type ArtworkView,
} from "@/lib/supabase/queries/artworkFiles";
import { AdminError, AdminPage } from "@/components/admin/ui/AdminPage";
import { Pagination } from "@/components/admin/ui/Pagination";
import { StatusBadge } from "@/components/admin/ui/StatusBadge";
import { CAR_BODY_LABELS, CAR_ERA_LABELS, CAR_ORIGIN_LABELS } from "@/lib/shop/recommendations";

const PATHNAME = "/admin/generations";

type TabKind = GenerationKind | "artwork";

const TABS: TabKind[] = [...GENERATION_KINDS, "artwork"];

const KIND_LABELS: Record<TabKind, string> = {
  car: "Cars",
  background: "Backgrounds",
  artwork: "Artwork",
};

function formatCost(costUsd: number | null) {
  if (costUsd === null) return null;
  return "$" + costUsd.toFixed(costUsd < 0.01 ? 4 : 3);
}

const ORDERED_FILTERS = [
  { value: null, label: "All" },
  { value: "yes", label: "Ordered" },
  { value: "no", label: "Not ordered" },
] as const;

function formatBytes(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

function shortModel(model: string | null) {
  if (!model) return "Unknown model";
  return model.replace(/^fal-ai\//, "");
}

function GenerationTile({ generation }: { generation: Generation }) {
  return (
    <li className="flex flex-col border border-border bg-obsidian">
      <a
        href={generation.cutoutUrl ?? generation.imageUrl}
        target="_blank"
        rel="noreferrer"
        className="relative block aspect-square bg-[repeating-conic-gradient(#1f1f1f_0%_25%,#161616_0%_50%)] bg-[length:16px_16px]"
      >
        <Image
          src={generation.cutoutUrl ?? generation.imageUrl}
          alt={`Generated ${generation.kind} ${generation.id.slice(0, 8)}`}
          fill
          sizes="(min-width: 1280px) 220px, (min-width: 640px) 30vw, 45vw"
          className="object-contain"
        />
        {generation.originalUrl && (
          <span className="absolute bottom-2 left-2 block h-16 w-16 overflow-hidden border border-border bg-obsidian">
            <Image
              src={generation.originalUrl}
              alt={`Original photo ${generation.id.slice(0, 8)}`}
              fill
              sizes="64px"
              unoptimized
              className="object-cover"
            />
          </span>
        )}
      </a>
      {generation.cutoutUrl && (
        <a
          href={generation.imageUrl}
          target="_blank"
          rel="noreferrer"
          className="border-t border-border px-3 py-1.5 font-sub text-[10px] font-bold uppercase tracking-widest text-muted hover:text-white"
        >
          View white original
        </a>
      )}
      {generation.originalUrl && (
        <a
          href={generation.originalUrl}
          target="_blank"
          rel="noreferrer"
          className="border-t border-border px-3 py-1.5 font-sub text-[10px] font-bold uppercase tracking-widest text-muted hover:text-white"
        >
          View original photo
        </a>
      )}
      <div className="flex flex-1 flex-col gap-2 p-3">
        <p className="font-mono text-[11px] text-muted">
          {new Date(generation.createdAt).toLocaleString()}
        </p>
        <p className="truncate font-body text-xs text-white" title={generation.model ?? undefined}>
          {shortModel(generation.model)} · {formatBytes(generation.bytes)}
        </p>
        {generation.costUsd !== null && (
          <p className="font-mono text-[11px] text-muted">Cost {formatCost(generation.costUsd)}</p>
        )}
        {generation.tags && (
          <p className="font-body text-xs text-muted">
            {CAR_ORIGIN_LABELS[generation.tags.origin]} · {CAR_ERA_LABELS[generation.tags.era]}
            {generation.tags.body ? ` · ${CAR_BODY_LABELS[generation.tags.body]}` : ""}
            {generation.tags.bodyColor ? ` · ${generation.tags.bodyColor}` : ""}
          </p>
        )}
        {generation.orders.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">
            {generation.orders.map((order) => (
              <li key={order.itemId}>
                <Link href={`/admin/orders?q=${order.orderId}`}>
                  <StatusBadge tone={order.status === "pending" ? "warning" : "success"}>
                    Order {order.orderId.slice(0, 8)}
                  </StatusBadge>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          generation.kind === "car" && <StatusBadge>Not ordered</StatusBadge>
        )}
      </div>
    </li>
  );
}

const ARTWORK_VIEW_LABELS: Record<ArtworkView, string> = {
  designs: "Designs",
  other: "Other files",
};

const ROLE_LABELS: Record<ArtworkRole, string> = {
  mockup: "Mockup",
  print: "Print file",
  text: "Text file",
  front: "Front print",
  back: "Back print",
};

function DesignTile({ design }: { design: ArtworkDesign }) {
  return (
    <li className="flex flex-col border border-border bg-obsidian">
      <a
        href={design.previewUrl}
        target="_blank"
        rel="noreferrer"
        className="relative block aspect-square bg-[repeating-conic-gradient(#1f1f1f_0%_25%,#161616_0%_50%)] bg-[length:16px_16px]"
      >
        <Image
          src={design.previewUrl}
          alt={"Design " + design.key}
          fill
          sizes="(min-width: 1280px) 220px, (min-width: 640px) 30vw, 45vw"
          className="object-contain"
        />
      </a>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <p className="font-mono text-[11px] text-muted">
          {design.createdAt ? new Date(design.createdAt).toLocaleString() : "Unknown date"}
          {design.legacy ? " · legacy" : ""}
        </p>
        <ul className="flex flex-col gap-1">
          {design.files.map((file) => (
            <li key={file.path}>
              <a
                href={file.url}
                target="_blank"
                rel="noreferrer"
                title={file.path}
                className="font-body text-xs text-white underline-offset-2 hover:underline"
              >
                {ROLE_LABELS[file.role]}
              </a>
              <span className="font-body text-xs text-muted"> · {formatBytes(file.bytes)}</span>
            </li>
          ))}
        </ul>
        {design.orders.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">
            {design.orders.map((order) => (
              <li key={order.itemId}>
                <Link href={`/admin/orders?q=${order.orderId}`}>
                  <StatusBadge tone="success">Order {order.orderId.slice(0, 8)}</StatusBadge>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <StatusBadge>Not ordered</StatusBadge>
        )}
      </div>
    </li>
  );
}

function ArtworkTile({ file }: { file: ArtworkFile }) {
  return (
    <li className="flex flex-col border border-border bg-obsidian">
      <a
        href={file.url}
        target="_blank"
        rel="noreferrer"
        className="relative block aspect-square bg-[repeating-conic-gradient(#1f1f1f_0%_25%,#161616_0%_50%)] bg-[length:16px_16px]"
      >
        <Image
          src={file.url}
          alt={"Artwork " + file.path}
          fill
          sizes="(min-width: 1280px) 220px, (min-width: 640px) 30vw, 45vw"
          className="object-contain"
        />
      </a>
      <div className="flex flex-col gap-2 p-3">
        <p className="font-mono text-[11px] text-muted">
          {file.createdAt ? new Date(file.createdAt).toLocaleString() : "Unknown date"}
        </p>
        <p className="truncate font-body text-xs text-white" title={file.path}>
          {file.folder}
          {file.kind ? " · " + file.kind.replace(/_/g, " ") : ""} · {formatBytes(file.bytes)}
        </p>
      </div>
    </li>
  );
}

export default async function AdminGenerationsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdmin();
  const params = parseListParams(searchParams, {
    pageSize: 24,
    sortable: GENERATION_SORTABLE,
    defaultSort: { column: "created_at", ascending: false },
    filters: { kind: TABS, ordered: ["yes", "no"], view: ARTWORK_VIEWS },
  });
  const kind = (params.filters.kind ?? "car") as TabKind;
  const view = (params.filters.view ?? "designs") as ArtworkView;
  const designs = kind === "artwork" && view === "designs" ? await listArtworkDesigns(params) : null;
  const otherFiles = kind === "artwork" && view === "other" ? await listOtherArtworkFiles(params) : null;
  const generations = kind === "artwork" ? null : await listGenerations(kind, params);
  const result = designs ?? otherFiles ?? generations;
  const data = result?.data ?? null;
  const error = result?.error ?? null;
  const pageCost = generations?.data?.rows.reduce((sum, row) => sum + (row.costUsd ?? 0), 0) ?? 0;

  const tabClass = (active: boolean) =>
    `border px-3 py-2 font-sub text-xs font-bold uppercase tracking-widest transition-colors ${
      active ? "border-ignition text-white" : "border-border text-muted hover:text-white"
    }`;

  return (
    <AdminPage
      title="Generations"
      description={
        data
          ? kind === "artwork"
            ? view === "designs"
              ? `${data.total} designs. Each groups its mockup, print file and text file. Legacy files from before the split are grouped by order where possible.`
              : `${data.total} other files: customer photos, designer references, saved-design assets and backgrounds.`
            : `${data.total} ${KIND_LABELS[kind].toLowerCase()}. Order links cover orders placed after PR 15. Est. fal cost on this page: ${formatCost(pageCost)}.`
          : undefined
      }
    >
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {TABS.map((value) => (
          <Link
            key={value}
            href={buildListHref(PATHNAME, {}, { kind: value === "car" ? null : value })}
            aria-current={kind === value ? "page" : undefined}
            className={tabClass(kind === value)}
          >
            {KIND_LABELS[value]}
          </Link>
        ))}
        {kind === "artwork" && (
          <span className="ml-auto flex flex-wrap gap-2">
            {ARTWORK_VIEWS.map((value) => (
              <Link
                key={value}
                href={buildListHref(PATHNAME, searchParams, { view: value === "designs" ? null : value, page: null })}
                aria-current={view === value ? "page" : undefined}
                className={tabClass(view === value)}
              >
                {ARTWORK_VIEW_LABELS[value]}
              </Link>
            ))}
          </span>
        )}
        {kind === "car" && (
          <span className="ml-auto flex flex-wrap gap-2">
            {ORDERED_FILTERS.map((filter) => (
              <Link
                key={filter.label}
                href={buildListHref(PATHNAME, searchParams, { ordered: filter.value, page: null })}
                aria-current={(params.filters.ordered ?? null) === filter.value ? "page" : undefined}
                className={tabClass((params.filters.ordered ?? null) === filter.value)}
              >
                {filter.label}
              </Link>
            ))}
          </span>
        )}
      </div>
      {error && <AdminError message={error} />}
      {data && data.rows.length === 0 && (
        <p className="font-body text-sm text-muted">No generations match.</p>
      )}
      {data && data.rows.length > 0 && (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {designs
              ? (data.rows as ArtworkDesign[]).map((design) => <DesignTile key={design.key} design={design} />)
              : otherFiles
              ? (data.rows as ArtworkFile[]).map((file) => <ArtworkTile key={file.path} file={file} />)
              : (data.rows as Generation[]).map((generation) => (
                  <GenerationTile key={generation.id} generation={generation} />
                ))}
          </ul>
          <Pagination
            page={params.page}
            pageSize={params.pageSize}
            total={data.total}
            pathname={PATHNAME}
            searchParams={searchParams}
          />
        </>
      )}
    </AdminPage>
  );
}
