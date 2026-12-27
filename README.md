# Instagram Followers & Non-Followers Checker

A local browser tool for comparing your own Instagram follower and following exports. Files stay on your device and no Instagram login is required.

## Use

1. Open `index.html` in a modern browser or visit the GitHub Pages site.
2. Choose an import mode.
   - **Compare followers and following** calculates non-followers from your own Instagram export.
   - **Import followers and non-followers** accepts a non-followers list you already have.
3. Select all files for each labeled list and select **Compare lists** or **Import lists**.
4. Use **Username lookup** to display a profile preview and its match in imported lists. Search and sort the account lists as needed.

**Try sample data** opens a fictional example. **Clear** removes the displayed results and selected files.

The Overview dashboard includes an Audience insights panel. Its follow-back rate is the percentage of unique accounts you follow that also appear in your followers list.

Select an overview card to open its account list. Select an account username to open its profile preview. In the preview, select the photo or a count to focus the local editor, or copy the username.

## Results and limitations

- Followers and Following count unique usernames, ignoring case.
- Non-followers are accounts in Following that are absent from Followers.
- The following count and follow-back rate are unavailable when importing a direct non-followers list. The rate is also unavailable when the following list is empty.
- Latest and oldest use timestamps included in the files. In comparison mode, non-follower timestamps come from the following list. Entries without timestamps appear last.
- Direct imports reject accounts appearing in both followers and non-followers.
- **Check imported lists** searches local files only. A missing username may appear in a newer or more complete export.
- Counts depend on the completeness and freshness of the selected exports. Include every split file and use exports from the same account. The tool cannot verify that an export is complete or that files belong to the same account.
- The tool does not retrieve restricted lists, connect to Instagram, or provide live account counts.

The preview links to Instagram. Use **Add or edit local details** to enter a display name, bio, counts and photo for the current session. These details are user-entered and are cleared on refresh or closing the page. The checker does not fetch live profile data. Live API data would require a separately configured, authorized Meta integration.

## Supported input

The importer accepts TXT files with one username per line, JSON arrays of usernames, or JSON arrays of entries with `string_list_data` containing a username `value`, profile `href`, and optional numeric `timestamp`. It also accepts arrays of objects with `username` or `value` and optional `timestamp`. Wrapped lists using `relationships_followers`, `relationships_following`, or `relationships_nonfollowers` are supported in the corresponding field. Timestamps may be Unix seconds or milliseconds. TXT files have no timestamps. Select each file in the correct field, since unwrapped arrays cannot be reliably identified by type.

Keep personal exports outside the project directory.

## Project structure

- `index.html` — browser interface
- `src/styles/` — responsive styles
- `src/scripts/` — interface behavior
- `src/data/` — parsing, comparison, and ordering
- `tests/` — automated data logic tests
- `docs/` — project scope
- `data/` — optional synthetic fixtures

No installation or external services are required to run the interface. To run the tests with Node.js, use `node --test tests/compare.test.cjs tests/profile-ui.test.cjs`.
