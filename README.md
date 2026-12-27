# Instagram Followers & Non-Followers Checker

A local browser tool for comparing your own Instagram follower and following exports. Files stay on your device and no Instagram login is required.

## Use

1. Open `index.html` in a modern browser.
2. Obtain your own Instagram information export in JSON format through Instagram's account settings.
3. Select all follower JSON files under Followers and all following JSON files under Following.
4. Select **Compare lists**. Switch between lists, search usernames, or change the order.

**Try sample data** opens a fictional example. **Clear** removes the displayed results and selected files.

The Overview dashboard includes an Audience insights panel. Its follow-back rate is the percentage of unique accounts you follow that also appear in your followers list.

## Results and limitations

- Followers and Following count unique usernames, ignoring case.
- Non-followers are accounts in Following that are absent from Followers.
- The follow-back rate is unavailable when the following list is empty.
- Latest and oldest use timestamps included in the files. For non-followers, this is the timestamp from the following list. Entries without timestamps appear last.
- Counts depend on the completeness and freshness of the selected exports. Include every split file and use exports from the same account. The tool cannot verify that an export is complete or that files belong to the same account.
- The tool does not retrieve restricted lists, connect to Instagram, or provide live account counts.

## Supported input

The importer accepts JSON arrays of entries with `string_list_data` containing a username `value`, profile `href`, and optional numeric `timestamp`. It also accepts arrays of objects with `username` or `value` and optional `timestamp`. Wrapped lists using `relationships_followers` or `relationships_following` are supported in the corresponding field. Timestamps may be Unix seconds or milliseconds. Select each file in the correct field, since unwrapped arrays cannot be reliably identified by type.

Keep personal exports outside the project directory.

## Project structure

- `index.html` — browser interface
- `src/styles/` — responsive styles
- `src/scripts/` — interface behavior
- `src/data/` — parsing, comparison, and ordering
- `tests/` — automated data logic tests
- `docs/` — project scope
- `data/` — optional synthetic fixtures

No installation or external services are required to run the interface. To run the data tests with Node.js, use `node --test tests/compare.test.cjs`.
