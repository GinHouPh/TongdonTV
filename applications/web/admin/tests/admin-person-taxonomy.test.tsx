import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const navState = vi.hoisted(() => ({
  personId: "new",
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: navState.personId }),
  usePathname: () => "/content/persons",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: navState.push, replace: vi.fn() }),
}));

import { AdminProviders } from "@/components/admin-providers";
import PersonsListPage from "@/app/content/persons/page";
import PersonEditPage from "@/app/content/persons/[id]/page";
import CategoriesPage from "@/app/content/categories/page";
import TagsPage from "@/app/content/tags/page";
import { useAdminSessionStore } from "@/stores/admin-session-store";

const PERSON_A_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PERSON_B_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const CAT_PARENT_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const CAT_CHILD_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const TAG_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";

type Rec = Record<string, unknown>;

function signInEditor() {
  useAdminSessionStore.setState({
    accessToken: "editor-token",
    refreshToken: "rt",
    mfaVerified: true,
    roles: ["content_editor", "super_admin"],
    user: { id: "u-ed", email: "editor@tongdontv.local", status: "active" },
  });
}

function resolveFetchUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function jsonOk(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

let idSeq = 0;
function nextId(prefix: string) {
  idSeq += 1;
  return `${prefix}-${idSeq}`;
}

function installTaxonomyFetchMock() {
  const db = {
    persons: [
      {
        id: PERSON_A_ID,
        name: "Ada Lovelace",
        slug: "ada-lovelace",
        author: "Editorial",
        status: "published",
        excerpt: "Pioneer",
        biography: "## Life",
        thumbnailUrl: "https://cdn.example/ada.jpg",
        knownAs: "Ada",
        placeOfBirth: "London",
        birthDate: "1815-12-10",
        deathDate: null,
        seoDescription: null,
        categoryId: CAT_PARENT_ID,
        tagIds: [TAG_ID],
        awards: ["Honorary Degree"],
        officialSite: null,
        height: "5 ft 6 in",
        personalData: {},
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-01T00:00:00Z",
      },
      {
        id: PERSON_B_ID,
        name: "Grace Hopper",
        slug: "grace-hopper",
        author: null,
        status: "draft",
        excerpt: null,
        biography: null,
        thumbnailUrl: null,
        knownAs: null,
        placeOfBirth: null,
        birthDate: null,
        deathDate: null,
        seoDescription: null,
        categoryId: null,
        tagIds: [],
        awards: [],
        officialSite: null,
        height: null,
        personalData: {},
        createdAt: "2026-12-02T00:00:00Z",
        updatedAt: "2026-12-02T00:00:00Z",
      },
    ] as Rec[],
    categories: [
      {
        id: CAT_PARENT_ID,
        name: "People",
        slug: "people",
        parentId: null,
        description: "Parent category",
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-01T00:00:00Z",
      },
      {
        id: CAT_CHILD_ID,
        name: "Directors",
        slug: "directors",
        parentId: CAT_PARENT_ID,
        description: null,
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-01T00:00:00Z",
      },
    ] as Rec[],
    tags: [
      {
        id: TAG_ID,
        name: "Action",
        slug: "action",
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-01T00:00:00Z",
      },
    ] as Rec[],
  };
  const calls: Array<{ method: string; path: string; body?: Rec }> = [];

  const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = resolveFetchUrl(input);
    const parsed = new URL(url, "http://localhost");
    const path = parsed.pathname;
    const method = (init?.method ?? "GET").toUpperCase();
    const body = init?.body ? (JSON.parse(String(init.body)) as Rec) : undefined;
    calls.push({ method, path, ...(body ? { body } : {}) });

    // ---- Persons ----
    if (path === "/api/v1/admin/persons" && method === "GET") {
      let items = [...db.persons];
      const q = (parsed.searchParams.get("q") ?? "").toLowerCase();
      const status = parsed.searchParams.get("status");
      if (q) items = items.filter((p) => String(p.name).toLowerCase().includes(q));
      if (status) items = items.filter((p) => p.status === status);
      return jsonOk({
        data: items,
        pagination: { total: items.length, page: 1, limit: 100, pages: 1 },
      });
    }
    if (path === "/api/v1/admin/persons" && method === "POST") {
      const created = {
        id: nextId("person"),
        slug: slugify(String(body?.name ?? "")),
        author: null,
        excerpt: null,
        biography: null,
        thumbnailUrl: null,
        knownAs: null,
        placeOfBirth: null,
        birthDate: null,
        deathDate: null,
        seoDescription: null,
        categoryId: null,
        tagIds: [],
        awards: [],
        officialSite: null,
        height: null,
        personalData: {},
        createdAt: "2026-12-21T00:00:00Z",
        updatedAt: "2026-12-21T00:00:00Z",
        ...body,
      };
      db.persons.push(created);
      return jsonOk({ data: created }, 201);
    }
    if (path === "/api/v1/admin/persons/bulk-delete" && method === "POST") {
      const ids = (body?.ids as string[]) ?? [];
      const results = ids.map((id) => {
        const idx = db.persons.findIndex((p) => p.id === id);
        if (idx < 0) return { id, status: "error", error: "Person not found" };
        db.persons.splice(idx, 1);
        return { id, status: "deleted" };
      });
      return jsonOk({ data: results });
    }
    const personMatch = path.match(/^\/api\/v1\/admin\/persons\/([^/]+)$/);
    if (personMatch) {
      const id = personMatch[1]!;
      const idx = db.persons.findIndex((p) => p.id === id);
      if (method === "GET") {
        return idx < 0 ? jsonOk({ code: "ERR_NOT_FOUND", message: "Person not found" }, 404) : jsonOk({ data: db.persons[idx] });
      }
      if (method === "PATCH") {
        if (idx < 0) return jsonOk({ code: "ERR_NOT_FOUND", message: "Person not found" }, 404);
        db.persons[idx] = { ...db.persons[idx], ...body };
        return jsonOk({ data: db.persons[idx] });
      }
      if (method === "DELETE") {
        if (idx < 0) return jsonOk({ code: "ERR_NOT_FOUND", message: "Person not found" }, 404);
        db.persons.splice(idx, 1);
        return new Response(null, { status: 204 });
      }
    }

    // ---- Categories ----
    if (path === "/api/v1/admin/categories" && method === "GET") {
      return jsonOk({ data: db.categories });
    }
    if (path === "/api/v1/admin/categories" && method === "POST") {
      const created = {
        id: nextId("cat"),
        slug: slugify(String(body?.name ?? "")),
        parentId: null,
        description: null,
        createdAt: "2026-12-21T00:00:00Z",
        updatedAt: "2026-12-21T00:00:00Z",
        ...body,
      };
      db.categories.push(created);
      return jsonOk({ data: created }, 201);
    }
    if (path === "/api/v1/admin/categories/bulk-delete" && method === "POST") {
      return jsonOk({ data: [] });
    }
    const catMatch = path.match(/^\/api\/v1\/admin\/categories\/([^/]+)$/);
    if (catMatch) {
      const id = catMatch[1]!;
      const idx = db.categories.findIndex((c) => c.id === id);
      if (method === "PATCH") {
        db.categories[idx] = { ...db.categories[idx], ...body };
        return jsonOk({ data: db.categories[idx] });
      }
      if (method === "DELETE") {
        db.categories.splice(idx, 1);
        return new Response(null, { status: 204 });
      }
    }

    // ---- Tags ----
    if (path === "/api/v1/admin/tags" && method === "GET") {
      return jsonOk({ data: db.tags });
    }
    if (path === "/api/v1/admin/tags" && method === "POST") {
      const created = {
        id: nextId("tag"),
        slug: slugify(String(body?.name ?? "")),
        createdAt: "2026-12-21T00:00:00Z",
        updatedAt: "2026-12-21T00:00:00Z",
        ...body,
      };
      db.tags.push(created);
      return jsonOk({ data: created }, 201);
    }
    if (path === "/api/v1/admin/tags/bulk-delete" && method === "POST") {
      return jsonOk({ data: [] });
    }
    const tagMatch = path.match(/^\/api\/v1\/admin\/tags\/([^/]+)$/);
    if (tagMatch) {
      const id = tagMatch[1]!;
      const idx = db.tags.findIndex((t) => t.id === id);
      if (method === "PATCH") {
        db.tags[idx] = { ...db.tags[idx], ...body };
        return jsonOk({ data: db.tags[idx] });
      }
      if (method === "DELETE") {
        db.tags.splice(idx, 1);
        return new Response(null, { status: 204 });
      }
    }

    throw new Error(`Unexpected fetch ${method} ${url}`);
  });

  return { db, calls, fetchSpy };
}

afterEach(() => {
  cleanup();
  navState.personId = "new";
  navState.push.mockReset();
  useAdminSessionStore.getState().clearSession();
  vi.restoreAllMocks();
});

describe("Person area: Person / Category / Tag pages", () => {
  it("lists persons with filters, view modes, quick view, edit links and delete", async () => {
    signInEditor();
    const { calls, fetchSpy } = installTaxonomyFetchMock();
    vi.spyOn(window, "confirm").mockReturnValue(true);

    render(
      <AdminProviders>
        <PersonsListPage />
      </AdminProviders>,
    );

    const grid = await screen.findByTestId("persons-grid");
    expect(within(grid).getByText("Ada Lovelace")).toBeInTheDocument();
    expect(within(grid).getByText("Grace Hopper")).toBeInTheDocument();
    expect(within(grid).getByText("People")).toBeInTheDocument();
    expect(within(grid).getByText("#Action")).toBeInTheDocument();
    expect(within(grid).getAllByRole("link", { name: "Edit" })[0]).toHaveAttribute(
      "href",
      `/content/persons/${PERSON_A_ID}`,
    );

    // Quick view panel.
    fireEvent.click(screen.getAllByRole("button", { name: "Quick view" })[0]!);
    expect(screen.getByText(/Quick View: Ada Lovelace/)).toBeInTheDocument();
    expect(screen.getByText(/Known as: Ada/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText(/Quick View:/)).not.toBeInTheDocument();

    // List view.
    fireEvent.click(screen.getByRole("button", { name: "List view" }));
    expect(screen.getByTestId("persons-table")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Grid view" }));
    expect(screen.getByTestId("persons-grid")).toBeInTheDocument();

    // Status filter triggers API query param.
    fireEvent.change(screen.getByLabelText("Filter by status"), { target: { value: "draft" } });
    await waitFor(() => expect(screen.queryByText("Ada Lovelace")).not.toBeInTheDocument());
    expect(screen.getByText("Grace Hopper")).toBeInTheDocument();
    expect(
      fetchSpy.mock.calls.some(([u]) => resolveFetchUrl(u as RequestInfo).includes("status=draft")),
    ).toBe(true);

    // Delete (with confirm) removes the remaining visible person.
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Deleted Grace Hopper.")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByText("Grace Hopper")).not.toBeInTheDocument(),
    );
    expect(calls.some((c) => c.method === "DELETE" && c.path.includes(PERSON_B_ID))).toBe(true);
  });

  it("creates a person with all fields, markdown preview, auto-slug, category, tags, awards and custom data", async () => {
    navState.personId = "new";
    signInEditor();
    const { calls } = installTaxonomyFetchMock();

    render(
      <AdminProviders>
        <PersonEditPage />
      </AdminProviders>,
    );

    const titleInput = await screen.findByLabelText("Person Title *");
    fireEvent.change(titleInput, { target: { value: "Ada Lovelace" } });
    expect(screen.getByLabelText("Slug")).toHaveValue("ada-lovelace");

    fireEvent.change(screen.getByLabelText("Author"), { target: { value: "Editorial" } });
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "published" } });
    fireEvent.change(screen.getByLabelText("Excerpt"), { target: { value: "Pioneer" } });
    fireEvent.change(screen.getByLabelText("Thumbnail / Photo URL"), {
      target: { value: "https://cdn.example/ada.jpg" },
    });
    expect(screen.getByAltText("Person thumbnail preview")).toHaveAttribute(
      "src",
      "https://cdn.example/ada.jpg",
    );

    fireEvent.change(screen.getByLabelText("Biography"), {
      target: { value: "## Life\nFirst **programmer**." },
    });
    const preview = screen.getByTestId("biography-preview");
    expect(preview.innerHTML).toContain("<h2>Life</h2>");
    expect(preview.innerHTML).toContain("<strong>programmer</strong>");

    fireEvent.change(screen.getByLabelText("Known as"), { target: { value: "Ada" } });
    fireEvent.change(screen.getByLabelText("Place of birth"), { target: { value: "London" } });
    fireEvent.change(screen.getByLabelText("Birth Date"), { target: { value: "1815-12-10" } });
    fireEvent.change(screen.getByLabelText("SEO Description"), { target: { value: "Ada SEO" } });
    fireEvent.change(screen.getByLabelText(/^Category/), { target: { value: CAT_PARENT_ID } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Action" }));
    fireEvent.change(screen.getByLabelText("Search tags"), { target: { value: "act" } });
    expect(screen.getByRole("checkbox", { name: "Action" })).toBeChecked();

    fireEvent.change(screen.getByLabelText("Awards (one per line)"), {
      target: { value: "Honorary Degree\nFellow" },
    });
    fireEvent.change(screen.getByLabelText("Official site"), {
      target: { value: "https://ada.example" },
    });
    fireEvent.change(screen.getByLabelText("Height"), { target: { value: "5 ft 6 in" } });
    fireEvent.click(screen.getByRole("button", { name: "+ Add custom data" }));
    fireEvent.change(screen.getByLabelText("Custom data key 1"), { target: { value: "Nickname" } });
    fireEvent.change(screen.getByLabelText("Custom data value 1"), { target: { value: "Enchantress" } });

    fireEvent.click(screen.getByRole("button", { name: "Create Person" }));

    await waitFor(() => expect(navState.push).toHaveBeenCalledWith("/content/persons"));
    const post = calls.find((c) => c.method === "POST" && c.path === "/api/v1/admin/persons");
    expect(post?.body).toMatchObject({
      name: "Ada Lovelace",
      author: "Editorial",
      status: "published",
      slug: "ada-lovelace",
      excerpt: "Pioneer",
      biography: "## Life\nFirst **programmer**.",
      thumbnailUrl: "https://cdn.example/ada.jpg",
      knownAs: "Ada",
      placeOfBirth: "London",
      birthDate: "1815-12-10",
      seoDescription: "Ada SEO",
      categoryId: CAT_PARENT_ID,
      tagIds: [TAG_ID],
      awards: ["Honorary Degree", "Fellow"],
      officialSite: "https://ada.example",
      height: "5 ft 6 in",
      personalData: { Nickname: "Enchantress" },
    });
  });

  it("loads and saves an existing person via PATCH", async () => {
    navState.personId = PERSON_A_ID;
    signInEditor();
    const { calls } = installTaxonomyFetchMock();

    render(
      <AdminProviders>
        <PersonEditPage />
      </AdminProviders>,
    );

    const titleInput = await screen.findByLabelText("Person Title *");
    expect(titleInput).toHaveValue("Ada Lovelace");
    expect(screen.getByLabelText("Slug")).toHaveValue("ada-lovelace");
    expect(screen.getByLabelText("Biography")).toHaveValue("## Life");
    expect(screen.getByLabelText(/^Category/)).toHaveValue(CAT_PARENT_ID);
    expect(screen.getByRole("checkbox", { name: "Action" })).toBeChecked();

    fireEvent.change(titleInput, { target: { value: "Ada King" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Person" }));

    await waitFor(() => expect(navState.push).toHaveBeenCalledWith("/content/persons"));
    const patch = calls.find(
      (c) => c.method === "PATCH" && c.path === `/api/v1/admin/persons/${PERSON_A_ID}`,
    );
    expect(patch?.body).toMatchObject({
      name: "Ada King",
      status: "published",
      categoryId: CAT_PARENT_ID,
      tagIds: [TAG_ID],
      awards: ["Honorary Degree"],
    });
  });

  it("adds, searches, edits and deletes categories in the two-pane tree with parent links", async () => {
    signInEditor();
    const { calls, db } = installTaxonomyFetchMock();
    vi.spyOn(window, "confirm").mockReturnValue(true);

    render(
      <AdminProviders>
        <CategoriesPage />
      </AdminProviders>,
    );

    const tree = await screen.findByTestId("categories-tree");
    expect(within(tree).getByText("People")).toBeInTheDocument();
    expect(within(tree).getByText(/↳/)).toBeInTheDocument();
    expect(within(tree).getByText(/Directors/)).toBeInTheDocument();

    // Add child category on same page.
    fireEvent.change(screen.getByLabelText("Name *"), { target: { value: "Writers" } });
    expect(screen.getByLabelText("Slug")).toHaveValue("writers");
    fireEvent.change(screen.getByLabelText("Parent Category"), {
      target: { value: CAT_PARENT_ID },
    });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Screenwriters" } });
    fireEvent.click(screen.getByRole("button", { name: "Add Category" }));

    await waitFor(() =>
      expect(calls.some((c) => c.method === "POST" && c.path === "/api/v1/admin/categories")).toBe(true),
    );
    const post = calls.find((c) => c.method === "POST" && c.path === "/api/v1/admin/categories");
    expect(post?.body).toEqual({
      name: "Writers",
      slug: "writers",
      parentId: CAT_PARENT_ID,
      description: "Screenwriters",
    });
    expect(await within(await screen.findByTestId("categories-tree")).findByText(/Writers/)).toBeInTheDocument();

    // Search narrows the tree.
    fireEvent.change(screen.getByLabelText("Search categories"), { target: { value: "direct" } });
    const filteredTree = screen.getByTestId("categories-tree");
    expect(within(filteredTree).getByText(/Directors/)).toBeInTheDocument();
    expect(within(filteredTree).queryByText(/Writers/)).not.toBeInTheDocument();
    expect(within(filteredTree).getByText("People")).toBeInTheDocument(); // ancestor kept for context
    fireEvent.change(screen.getByLabelText("Search categories"), { target: { value: "" } });

    // Edit existing child.
    const directorsRow = within(screen.getByTestId("categories-tree"))
      .getByText(/Directors/)
      .closest("li")!;
    fireEvent.click(within(directorsRow).getByRole("button", { name: "Edit" }));
    expect(screen.getByRole("heading", { name: "Edit Category" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Name *"), { target: { value: "Film Directors" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Category" }));
    await waitFor(() =>
      expect(
        calls.some(
          (c) => c.method === "PATCH" && c.path === `/api/v1/admin/categories/${CAT_CHILD_ID}`,
        ),
      ).toBe(true),
    );

    // Delete a category.
    const before = db.categories.length;
    const writersRow = within(screen.getByTestId("categories-tree"))
      .getByText(/Writers/)
      .closest("li")!;
    fireEvent.click(within(writersRow).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(db.categories.length).toBe(before - 1));
    expect(calls.some((c) => c.method === "DELETE" && c.path.includes("/api/v1/admin/categories/"))).toBe(true);
  });

  it("adds, edits and deletes tags in the two-pane list", async () => {
    signInEditor();
    const { calls } = installTaxonomyFetchMock();
    vi.spyOn(window, "confirm").mockReturnValue(true);

    render(
      <AdminProviders>
        <TagsPage />
      </AdminProviders>,
    );

    const list = await screen.findByTestId("tags-list");
    expect(within(list).getByText("#Action")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Name *"), { target: { value: "Sci Fi" } });
    expect(screen.getByLabelText("Slug")).toHaveValue("sci-fi");
    fireEvent.click(screen.getByRole("button", { name: "Add Tag" }));

    await waitFor(() =>
      expect(calls.some((c) => c.method === "POST" && c.path === "/api/v1/admin/tags")).toBe(true),
    );
    const post = calls.find((c) => c.method === "POST" && c.path === "/api/v1/admin/tags");
    expect(post?.body).toEqual({ name: "Sci Fi", slug: "sci-fi" });
    expect(await screen.findByText("#Sci Fi")).toBeInTheDocument();

    // Edit Action tag.
    const actionRow = screen.getByText("#Action").closest("li")!;
    fireEvent.click(within(actionRow).getByRole("button", { name: "Edit" }));
    expect(screen.getByRole("heading", { name: "Edit Tag" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Name *"), { target: { value: "Action Movies" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Tag" }));
    await waitFor(() =>
      expect(calls.some((c) => c.method === "PATCH" && c.path === `/api/v1/admin/tags/${TAG_ID}`)).toBe(true),
    );

    // Delete Sci Fi tag.
    const sciFiRow = (await screen.findByText("#Sci Fi")).closest("li")!;
    fireEvent.click(within(sciFiRow).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(screen.queryByText("#Sci Fi")).not.toBeInTheDocument());
    expect(calls.some((c) => c.method === "DELETE" && c.path.includes("/api/v1/admin/tags/"))).toBe(true);
  });
});
