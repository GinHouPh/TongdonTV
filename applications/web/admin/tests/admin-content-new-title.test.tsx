  it("import success offers View drafts and refreshes the library table", async () => {
    signInEditor();
    currentPathname = "/content";
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    // 1) initial titles list
    fetchSpy.mockResolvedValueOnce(
      json({ data: [], pagination: { total: 0, page: 1, limit: 50, pages: 0 } }),
    );
    // 2) provider search
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [
          {
            source: "tmdb",
            externalId: "603",
            mediaType: "movie",
            title: "The Matrix",
            year: 1999,
            synopsis: "A hacker learns the truth.",
            posterUrl: null,
          },
        ],
      }),
    );
    // 3) import create
    fetchSpy.mockResolvedValueOnce(
      json(
        {
          data: {
            id: "33333333-3333-4333-8333-333333333333",
            slug: "the-matrix",
            type: "movie",
            title: "The Matrix",
            maturityRating: "r",
            editorialStatus: "draft",
            version: 1,
          },
        },
        201,
      ),
    );
    // 4) library refresh after import
    fetchSpy.mockResolvedValueOnce(
      json({
        data: [
          {
            id: "33333333-3333-4333-8333-333333333333",
            slug: "the-matrix",
            type: "movie",
            title: "The Matrix",
            maturityRating: "r",
            editorialStatus: "draft",
            version: 1,
          },
        ],
        pagination: { total: 1, page: 1, limit: 50, pages: 1 },
      }),
    );

    render(
      <AdminProviders>
        <ContentStudioPage />
      </AdminProviders>,
    );

    const wizard = await screen.findByTestId("tmdb-import-wizard");
    fireEvent.change(within(wizard).getByLabelText(/Search TMDb by title/i), {
      target: { value: "The Matrix" },
    });
    fireEvent.click(within(wizard).getByRole("button", { name: /Search TMDb/i }));

    const table = await within(wizard).findByTestId("metadata-import-results-table");
    fireEvent.click(within(table).getByRole("button", { name: /^Import$/i }));
    const dialog = await screen.findByTestId("import-confirm-dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /Confirm Import The Matrix/i }));

    // Success copy points at the drafts; the table refresh re-lists titles.
    expect(await screen.findByText(/Created draft title The Matrix/i)).toBeInTheDocument();
    const links = await screen.findByTestId("created-draft-links");
    expect(within(links).getByRole("button", { name: /View drafts/i })).toBeInTheDocument();
    await waitFor(() => expect(fetchSpy.mock.calls.length).toBeGreaterThanOrEqual(4));
  });
});
