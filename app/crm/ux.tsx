"use client";

/* ============================================================================
   EEG BUSINESS SUITE — PRIMITIVES D'INTERACTION
   Ce que l'application n'avait pas : une URL qui reflète l'état, des modales
   conformes, un retour d'action annoncé, des squelettes de chargement, une
   palette de commandes et des préférences d'affichage persistées.
   ========================================================================= */

import {
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

/* ==========================================================================
   1. URL <-> ÉTAT
   Sans cela : aucun lien partageable, aucun favori, et le bouton retour
   d'Android quitte l'application au lieu de revenir à l'écran précédent.
   ========================================================================== */

export type RouteState = { module: string; view: string; tenant: string };

export function routeToSearch(route: RouteState) {
  const params = new URLSearchParams();
  if (route.module && route.module !== "home") params.set("module", route.module);
  if (route.view && route.view !== "overview") params.set("view", route.view);
  if (route.tenant) params.set("tenant", route.tenant);
  const search = params.toString();
  return search ? `?${search}` : window.location.pathname;
}

export function searchToRoute(search: string): Partial<RouteState> {
  const params = new URLSearchParams(search);
  const route: Partial<RouteState> = {};
  const target = params.get("module");
  const view = params.get("view");
  const tenant = params.get("tenant");
  if (target) route.module = target;
  if (view) route.view = view;
  if (tenant !== null) route.tenant = tenant;
  return route;
}

/** Publie l'état courant dans l'URL et restaure l'état à chaque `popstate`. */
export function useUrlRoute(state: RouteState, restore: (route: RouteState) => void) {
  const restoreRef = useRef(restore);
  useEffect(() => {
    restoreRef.current = restore;
  });
  const applied = useRef<string | null>(null);

  useEffect(() => {
    const target = routeToSearch(state);
    const current = `${window.location.search || window.location.pathname}`;
    // Au premier passage on adopte l'URL reçue sans la réécrire : sinon l'état
    // par défaut écraserait le lien profond avant que celui-ci soit hydraté.
    if (applied.current === null) {
      applied.current = current;
      return;
    }
    if (target === current || target === applied.current) return;
    applied.current = target;
    window.history.pushState({ eeg: state }, "", target);
  }, [state]);

  useEffect(() => {
    const onPop = () => {
      const route = searchToRoute(window.location.search);
      applied.current = routeToSearch({
        module: route.module || "home",
        view: route.view || "overview",
        tenant: route.tenant || "",
      });
      restoreRef.current({
        module: route.module || "home",
        view: route.view || "overview",
        tenant: route.tenant || "",
      });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
}

/* ==========================================================================
   2. MODALES CONFORMES
   role=dialog, aria-modal, Échap, piège de focus, retour du focus au
   déclencheur, verrouillage du défilement de fond.
   ========================================================================== */

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export type DialogProps = {
  ref: (node: HTMLElement | null) => void;
  role: "dialog";
  "aria-modal": true;
  "aria-label"?: string;
  tabIndex: -1;
};

export function useModalA11y(close: () => void, label?: string) {
  const panel = useRef<HTMLElement | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  const setPanel = useCallback((node: HTMLElement | null) => {
    panel.current = node;
    if (!node) return;
    // Le callback ref s'exécute avant les effets : c'est le seul moment où
    // l'élément déclencheur a encore le focus. On le mémorise ici, sinon on
    // ne retiendrait que le premier champ de la modale.
    if (!opener.current) opener.current = document.activeElement as HTMLElement | null;
    // On vise le premier champ de saisie plutôt que la croix de fermeture :
    // l'utilisateur ouvre une modale pour remplir un formulaire, pas pour le fermer.
    const firstField = node.querySelector<HTMLElement>(
      "input:not([type='hidden']):not([disabled]), select:not([disabled]), textarea:not([disabled])",
    );
    const first = firstField || node.querySelector<HTMLElement>(FOCUSABLE);
    (first || node).focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab" || !panel.current) return;
      const items = Array.from(
        panel.current.querySelectorAll<HTMLElement>(FOCUSABLE),
      ).filter((item) => item.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panel.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = overflow;
      opener.current?.focus?.({ preventScroll: true });
    };
  }, []);

  const dialogProps: DialogProps = {
    ref: setPanel,
    role: "dialog",
    "aria-modal": true,
    tabIndex: -1,
  };
  if (label) dialogProps["aria-label"] = label;
  return dialogProps;
}

/* ==========================================================================
   3. RETOUR D'ACTION
   Un enregistrement doit se voir ET s'entendre. Sans région live, un
   utilisateur de lecteur d'écran ne sait jamais si sa saisie est partie.
   ========================================================================== */

export type Toast = {
  id: number;
  title: string;
  detail?: string;
  tone: "ok" | "error" | "info";
};

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (title: string, tone: Toast["tone"] = "ok", detail?: string) => {
      counter.current += 1;
      const id = counter.current;
      setToasts((current) => [...current.slice(-2), { id, title, detail, tone }]);
      window.setTimeout(() => dismiss(id), tone === "error" ? 8000 : 4500);
      return id;
    },
    [dismiss],
  );

  return { toasts, push, dismiss };
}

export function ToastStack({
  toasts,
  dismiss,
}: {
  toasts: Toast[];
  dismiss: (id: number) => void;
}) {
  return (
    <div className="erp-toasts" role="status" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`erp-toast ${toast.tone === "ok" ? "" : toast.tone}`}
        >
          <div>
            <b>{toast.title}</b>
            {toast.detail && <span>{toast.detail}</span>}
          </div>
          <button type="button" onClick={() => dismiss(toast.id)} aria-label="Fermer">
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}

/* ==========================================================================
   4. SQUELETTES
   Le changement de tenant n'efface plus l'écran : la structure reste en
   place et seules les données se remplissent.
   ========================================================================== */

export function AppSkeleton() {
  return (
    <div className="erp-skeleton" aria-hidden="true">
      <div className="erp-skeleton-row">
        <div className="erp-shimmer kpi" />
        <div className="erp-shimmer kpi" />
        <div className="erp-shimmer kpi" />
        <div className="erp-shimmer kpi" />
      </div>
      <div className="erp-shimmer line short" />
      <div className="erp-shimmer block" />
    </div>
  );
}

/* ==========================================================================
   5. PALETTE DE COMMANDES
   Rend la profondeur de l'arborescence indolore : 18 modules et 25 entrées
   HSE deviennent atteignables en trois frappes.
   ========================================================================== */

export type Command = {
  id: string;
  label: string;
  group: string;
  hint?: string;
  run: () => void;
};

export function CommandPalette({
  commands,
  close,
}: {
  commands: Command[];
  close: () => void;
}) {
  const dialogProps = useModalA11y(close, "Palette de commandes");
  const [term, setTerm] = useState("");
  const [cursor, setCursor] = useState(0);

  const matches = useMemo(() => {
    const needle = term.trim().toLowerCase();
    const found = needle
      ? commands.filter((command) =>
          `${command.label} ${command.group} ${command.hint || ""}`
            .toLowerCase()
            .includes(needle),
        )
      : commands;
    return found.slice(0, 40);
  }, [commands, term]);

  // Motif React d'ajustement d'état pendant le rendu : une nouvelle saisie
  // replace la sélection sur le premier résultat, sans effet différé.
  const [lastTerm, setLastTerm] = useState(term);
  if (lastTerm !== term) {
    setLastTerm(term);
    setCursor(0);
  }

  const groups = useMemo(() => {
    const map = new Map<string, Command[]>();
    matches.forEach((command) => {
      const list = map.get(command.group) || [];
      list.push(command);
      map.set(command.group, list);
    });
    return [...map.entries()];
  }, [matches]);

  const onKey = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setCursor((value) => Math.min(value + 1, matches.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setCursor((value) => Math.max(value - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const command = matches[cursor];
      if (command) {
        command.run();
        close();
      }
    }
  };

  let index = -1;
  return (
    <div
      className="erp-cmdk-bg"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <section className="erp-cmdk" {...dialogProps}>
        {/* Pas d'autoFocus : le hook place déjà le focus sur le premier
            élément, et autoFocus s'exécuterait avant la mémorisation de
            l'élément déclencheur, qui ne serait alors plus restituable. */}
        <input
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          onKeyDown={onKey}
          placeholder="Aller à un module, lancer une action, ouvrir un équipement…"
          aria-label="Rechercher une commande"
        />
        <div className="erp-cmdk-list" role="listbox" aria-label="Commandes">
          {groups.length === 0 && (
            <p className="erp-cmdk-group">Aucune commande pour « {term.trim()} »</p>
          )}
          {groups.map(([group, list]) => (
            <div key={group} role="group" aria-label={group}>
              <div className="erp-cmdk-group">{group}</div>
              {list.map((command) => {
                index += 1;
                const selected = index === cursor;
                return (
                  <button
                    type="button"
                    role="option"
                    key={command.id}
                    aria-selected={selected}
                    onMouseEnter={() => setCursor(matches.indexOf(command))}
                    onClick={() => {
                      command.run();
                      close();
                    }}
                  >
                    {command.label}
                    {command.hint && <span>{command.hint}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <footer>
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> parcourir
          </span>
          <span>
            <kbd>↵</kbd> ouvrir
          </span>
          <span>
            <kbd>Échap</kbd> fermer
          </span>
        </footer>
      </section>
    </div>
  );
}

/* ==========================================================================
   6. PRÉFÉRENCES D'AFFICHAGE
   Thème et mode « gants et soleil », persistés et appliqués sur <html> :
   toute la charte bascule par les jetons, aucune règle n'est dupliquée.
   ========================================================================== */

export type ThemeChoice = "auto" | "light" | "dark";

export function usePreferences() {
  const [theme, setTheme] = useState<ThemeChoice>("auto");
  const [field, setField] = useState(false);

  useEffect(() => {
    // Hydratation depuis le stockage local après le montage : lire au premier
    // rendu ferait diverger le HTML serveur du HTML client.
    const savedTheme = localStorage.getItem("eeg-theme") as ThemeChoice | null;
    const savedField = localStorage.getItem("eeg-density") === "field";
    /* eslint-disable react-hooks/set-state-in-effect */
    if (savedTheme) setTheme(savedTheme);
    if (savedField) setField(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "auto") delete root.dataset.theme;
    else root.dataset.theme = theme;
    localStorage.setItem("eeg-theme", theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (field) root.dataset.density = "field";
    else delete root.dataset.density;
    localStorage.setItem("eeg-density", field ? "field" : "comfortable");
  }, [field]);

  const cycleTheme = useCallback(
    () =>
      setTheme((current) =>
        current === "auto" ? "light" : current === "light" ? "dark" : "auto",
      ),
    [],
  );

  return { theme, cycleTheme, field, toggleField: () => setField((v) => !v) };
}

/* ==========================================================================
   7. TABLEAUX — tri et pagination
   Un parc de 5 000 actifs ne se lit pas ligne à ligne.
   ========================================================================== */

export type SortState = { key: string; dir: "asc" | "desc" } | null;

export function sortRows<T extends Record<string, unknown>>(
  rows: T[],
  sort: SortState,
): T[] {
  if (!sort) return rows;
  const factor = sort.dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const left = a[sort.key];
    const right = b[sort.key];
    if (left === right) return 0;
    if (left === null || left === undefined) return 1;
    if (right === null || right === undefined) return -1;
    if (typeof left === "number" && typeof right === "number")
      return (left - right) * factor;
    return String(left).localeCompare(String(right), "fr", { numeric: true }) * factor;
  });
}

export function SortHeader({
  title,
  field,
  sort,
  change,
}: {
  title: string;
  field?: string;
  sort: SortState;
  change: (key: string) => void;
}) {
  if (!field) return <span className="erp-th-label">{title}</span>;
  const active = sort?.key === field;
  // `aria-sort` appartient à la cellule d'en-tête, pas au bouton : il est
  // posé par le tableau. Ici on décrit seulement l'effet du clic.
  return (
    <button
      type="button"
      className="erp-sort"
      onClick={() => change(field)}
      title={`Trier par ${title}`}
    >
      {title}
      <i aria-hidden="true">{active && sort?.dir === "desc" ? "↓" : "↑"}</i>
    </button>
  );
}

export function Pagination({
  total,
  page,
  size,
  change,
}: {
  total: number;
  page: number;
  size: number;
  change: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (total <= size) return null;
  const from = page * size + 1;
  const to = Math.min(total, (page + 1) * size);
  return (
    <div className="erp-pagination">
      <span>
        <strong>
          {from}–{to}
        </strong>{" "}
        sur <strong>{total}</strong>
      </span>
      <nav aria-label="Pagination">
        <button
          type="button"
          onClick={() => change(page - 1)}
          disabled={page === 0}
        >
          ← Précédent
        </button>
        <span>
          Page <strong>{page + 1}</strong> / {pages}
        </span>
        <button
          type="button"
          onClick={() => change(page + 1)}
          disabled={page + 1 >= pages}
        >
          Suivant →
        </button>
      </nav>
    </div>
  );
}

/* ==========================================================================
   7 bis. TABLEAUX DES MODULES À COMPOSANT DÉDIÉ
   Ces modules écrivent leur `<tbody>` à la main. Plutôt que de réécrire le
   rendu des lignes, on encadre : le hook trie et pagine la liste, et deux
   composants remplacent l'en-tête statique et ajoutent le pied de page.
       const t = useSortedPage(rows, COLONNES);
       <table><SortableHead {...t} /><tbody>{t.rows.map(…)}</tbody></table>
       <TablePager {...t} />
   ========================================================================== */

export type TableColumn = {
  label: string;
  /** Clé de tri. Absente = colonne non triable (actions, cellules composites). */
  field?: string;
};

export type TableView<T> = {
  rows: T[];
  columns: TableColumn[];
  sort: SortState;
  toggle: (key: string) => void;
  total: number;
  page: number;
  pageSize: number;
  setPage: (page: number) => void;
};

export function useSortedPage<T extends Record<string, unknown>>(
  rows: T[],
  columns: TableColumn[],
  pageSize = 25,
): TableView<T> {
  const [sort, setSort] = useState<SortState>(null);
  const [page, setPage] = useState(0);

  const ordered = useMemo(() => sortRows(rows, sort), [rows, sort]);
  const total = ordered.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages - 1);

  // Un tri ou un jeu de données différent ramène à la première page.
  const signature = `${total}|${sort?.key || ""}|${sort?.dir || ""}`;
  const [lastSignature, setLastSignature] = useState(signature);
  if (lastSignature !== signature) {
    setLastSignature(signature);
    if (page !== 0) setPage(0);
  }

  const toggle = useCallback(
    (key: string) =>
      setSort((value) =>
        value?.key === key
          ? value.dir === "asc"
            ? { key, dir: "desc" }
            : null
          : { key, dir: "asc" },
      ),
    [],
  );

  return {
    rows: ordered.slice(current * pageSize, (current + 1) * pageSize),
    columns,
    sort,
    toggle,
    total,
    page: current,
    pageSize,
    setPage,
  };
}

export function SortableHead({
  columns,
  sort,
  toggle,
  lead,
}: {
  columns: TableColumn[];
  sort: SortState;
  toggle: (key: string) => void;
  /** Cellule d'en-tête libre placée en tête — case « tout sélectionner ». */
  lead?: ReactNode;
}) {
  return (
    <thead>
      <tr>
        {lead !== undefined && <th className="erp-th-plain">{lead}</th>}
        {columns.map((column, index) => (
          <th
            key={`${column.label}-${index}`}
            aria-sort={
              column.field && sort?.key === column.field
                ? sort.dir === "asc"
                  ? "ascending"
                  : "descending"
                : undefined
            }
          >
            <SortHeader
              title={column.label}
              field={column.field}
              sort={sort}
              change={toggle}
            />
          </th>
        ))}
      </tr>
    </thead>
  );
}

export function TablePager({
  total,
  page,
  pageSize,
  setPage,
}: {
  total: number;
  page: number;
  pageSize: number;
  setPage: (page: number) => void;
}) {
  return <Pagination total={total} page={page} size={pageSize} change={setPage} />;
}

/* ==========================================================================
   8. ÉTAT VIDE QUI ENSEIGNE
   « Aucun équipement » ne dit pas quoi faire. Un état vide utile, si.
   ========================================================================== */

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="erp-empty-rich">
      <b>{title}</b>
      <p>{children}</p>
      {action}
    </div>
  );
}
