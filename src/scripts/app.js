"use strict";

(function () {
  const api = globalThis.FollowerCompare;
  const element = function (id) { return document.getElementById(id); };
  const form = element("import-form");
  const followerFiles = element("followers-files");
  const comparisonFiles = element("comparison-files");
  const mode = element("import-mode");
  const lookupForm = element("lookup-form");
  const lookupName = element("lookup-name");
  const lookupResult = element("lookup-result");
  const status = element("status");
  const search = element("search");
  const order = element("order");
  const list = element("results-list");
  const more = element("more");
  let results = null;
  let active = "followers";
  let visible = 100;
  let revision = 0;

  function message(text, error) {
    status.textContent = text;
    status.dataset.error = String(Boolean(error));
  }

  function renderList() {
    element("show-followers").setAttribute("aria-pressed", String(active === "followers"));
    element("show-nonfollowers").setAttribute("aria-pressed", String(active === "nonfollowers"));
    search.disabled = order.disabled = !results;
    list.replaceChildren();
    more.hidden = true;
    if (!results) {
      element("list-status").textContent = "Import lists or try the sample to see results.";
      element("sort-note").textContent = "Dates come from the imported files when available. Undated entries appear last.";
      return;
    }
    const query = search.value.trim().toLowerCase().replace(/^@/, "");
    const matching = results[active].filter(function (item) { return item.username.includes(query); });
    const ordered = api.orderList(matching, order.value);
    const fragment = document.createDocumentFragment();
    for (const item of ordered.slice(0, visible)) {
      const row = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = "@" + item.username;
      row.append(name);
      if (item.timestamp !== null) {
        const date = document.createElement("time");
        date.dateTime = new Date(item.timestamp).toISOString();
        date.textContent = new Date(item.timestamp).toLocaleString();
        row.append(date);
      } else {
        const date = document.createElement("span");
        date.className = "undated";
        date.textContent = "Date unavailable";
        row.append(date);
      }
      fragment.append(row);
    }
    list.append(fragment);
    more.hidden = ordered.length <= visible;
    element("list-status").textContent = ordered.length
      ? "Showing " + Math.min(visible, ordered.length) + " of " + ordered.length + " matching accounts."
      : "No matching accounts.";
    element("sort-note").textContent = active === "nonfollowers" && !results.following
      ? "Order uses timestamps in your non-followers files when available. Undated entries appear last."
      : active === "followers"
      ? "Order uses follower timestamps in the files when available. Undated entries appear last."
      : "Order uses the time you followed each account when available. Undated entries appear last.";
  }

  function setResults(value) {
    results = value;
    visible = 100;
    for (const key of ["followers", "following", "nonfollowers"]) {
      element(key + "-count").textContent = value && value[key] ? value[key].length.toLocaleString() : "—";
    }
    element("lookup-local").disabled = !value;
    lookupName.value = "";
    element("profile-link").hidden = true;
    lookupResult.textContent = value
      ? "Open a profile on Instagram or check the imported lists."
      : "Instagram opens in a new tab. Imported-list checks require local files.";
    const summary = value ? api.followBackSummary(value) : null;
    const hasRate = summary && summary.percentage !== null;
    const ring = element("rate-ring");
    const rate = hasRate ? Math.round(summary.percentage) + "%" : "—";
    element("rate-value").textContent = rate;
    ring.style.setProperty("--rate", (hasRate ? summary.percentage : 0) + "%");
    ring.setAttribute("aria-label", hasRate ? "Follow-back rate " + rate : "Follow-back rate unavailable");
    element("rate-caption").textContent = hasRate
      ? summary.mutual.toLocaleString() + " of " + summary.total.toLocaleString() + " following"
      : value && !value.following ? "A following list is needed to calculate the rate."
      : value ? "No following accounts to calculate a rate." : "Import lists to calculate your rate.";
    renderList();
  }

  function invalidate() {
    revision += 1;
    element("analyze").disabled = false;
    search.value = "";
    setResults(null);
    message("", false);
  }

  async function readFiles(files, role) {
    if (!files.length) throw new Error("Choose at least one " + role + " file.");
    return Promise.all(Array.from(files, async function (file) {
      try {
        const content = (await file.text()).replace(/^\uFEFF/, "");
        if (/\.txt$/i.test(file.name)) return api.parseTextList(content);
        return api.parseList(JSON.parse(content), role);
      } catch (error) {
        throw new Error(file.name + ": " + error.message);
      }
    }));
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    invalidate();
    const current = revision;
    element("analyze").disabled = true;
    message("Reading files…", false);
    try {
      const lists = await Promise.all([
        readFiles(followerFiles.files, "followers"),
        readFiles(comparisonFiles.files, mode.value === "direct" ? "nonfollowers" : "following")
      ]);
      if (current !== revision) return;
      setResults(mode.value === "direct"
        ? api.importDirect(lists[0], lists[1])
        : api.compare(lists[0], lists[1]));
      message(mode.value === "direct" ? "Lists imported." : "Comparison complete. Counts are based on the selected files.", false);
    } catch (error) {
      if (current === revision) message(error.message, true);
    } finally {
      if (current === revision) element("analyze").disabled = false;
    }
  });

  followerFiles.addEventListener("change", invalidate);
  comparisonFiles.addEventListener("change", invalidate);

  function syncMode() {
    element("comparison-label").textContent = mode.value === "direct" ? "Non-followers files" : "Following files";
    element("analyze").textContent = mode.value === "direct" ? "Import lists" : "Compare lists";
    element("mode-hint").textContent = mode.value === "direct"
      ? "Load your own non-followers list. The following count and follow-back rate will be unavailable."
      : "Compare your followers and following lists to calculate non-followers.";
  }

  mode.addEventListener("change", function () {
    followerFiles.value = "";
    comparisonFiles.value = "";
    syncMode();
    invalidate();
  });

  lookupForm.addEventListener("submit", function (event) {
    event.preventDefault();
    const name = api.normalizeUsername(lookupName.value);
    if (!name) {
      showInvalidUsername();
      return;
    }
    const link = element("profile-link");
    link.href = "https://www.instagram.com/" + name + "/";
    link.hidden = false;
    window.open(link.href, "_blank", "noopener,noreferrer");
    lookupResult.textContent = "If the profile did not open, use the link below. Instagram controls what is visible.";
  });

  function showInvalidUsername() {
    lookupResult.textContent = "Enter a valid Instagram username (up to 30 letters, numbers, periods or underscores).";
  }

  element("lookup-local").addEventListener("click", function () {
    if (!results) return;
    const match = api.lookupUsername(results, lookupName.value);
    if (!match.valid) {
      showInvalidUsername();
    } else if (match.follower) {
      lookupResult.textContent = "@" + match.username + " is in your followers list.";
    } else if (match.nonfollower) {
      lookupResult.textContent = "@" + match.username + " is in your non-followers list.";
    } else {
      lookupResult.textContent = "@" + match.username + " was not found in the imported lists.";
    }
  });
  lookupName.addEventListener("input", function () {
    element("profile-link").hidden = true;
    lookupResult.textContent = results
      ? "Open a profile on Instagram or check the imported lists."
      : "Instagram opens in a new tab. Imported-list checks require local files.";
  });

  element("clear").addEventListener("click", function () {
    form.reset();
    syncMode();
    active = "followers";
    order.value = "newest";
    invalidate();
    message("Cleared.", false);
  });
  element("demo").addEventListener("click", function () {
    form.reset();
    syncMode();
    invalidate();
    active = "followers";
    order.value = "newest";
    const followers = [
      { username: "sample_amber", timestamp: 1700000000000 },
      { username: "sample_brook", timestamp: 1710000000000 },
      { username: "sample_cedar", timestamp: 1720000000000 }
    ];
    const following = [
      { username: "sample_amber", timestamp: 1690000000000 },
      { username: "sample_brook", timestamp: 1700000000000 },
      { username: "sample_dune", timestamp: 1710000000000 },
      { username: "sample_elm", timestamp: 1720000000000 }
    ];
    setResults(api.compare([followers], [following]));
    message("Showing fictional sample data.", false);
  });
  for (const key of ["followers", "nonfollowers"]) {
    element("show-" + key).addEventListener("click", function () {
      active = key;
      visible = 100;
      renderList();
    });
  }
  search.addEventListener("input", function () { visible = 100; renderList(); });
  order.addEventListener("change", function () { visible = 100; renderList(); });
  more.addEventListener("click", function () { visible += 100; renderList(); });
  syncMode();
  renderList();
})();
