"use strict";

(function () {
  const api = globalThis.FollowerCompare;
  const element = function (id) { return document.getElementById(id); };
  const form = element("import-form");
  const followerFiles = element("followers-files");
  const followingFiles = element("following-files");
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
    element("sort-note").textContent = active === "followers"
      ? "Order uses follower timestamps in the files when available. Undated entries appear last."
      : "Order uses the time you followed each account when available. Undated entries appear last.";
  }

  function setResults(value) {
    results = value;
    visible = 100;
    for (const key of ["followers", "following", "nonfollowers"]) {
      element(key + "-count").textContent = value ? value[key].length.toLocaleString() : "—";
    }
    const summary = value ? api.followBackSummary(value) : null;
    const hasRate = summary && summary.percentage !== null;
    const ring = element("rate-ring");
    const rate = hasRate ? Math.round(summary.percentage) + "%" : "—";
    element("rate-value").textContent = rate;
    ring.style.setProperty("--rate", (hasRate ? summary.percentage : 0) + "%");
    ring.setAttribute("aria-label", hasRate ? "Follow-back rate " + rate : "Follow-back rate unavailable");
    element("rate-caption").textContent = hasRate
      ? summary.mutual.toLocaleString() + " of " + summary.total.toLocaleString() + " following"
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
        readFiles(followingFiles.files, "following")
      ]);
      if (current !== revision) return;
      setResults(api.compare(lists[0], lists[1]));
      message("Comparison complete. Counts are based on the selected files.", false);
    } catch (error) {
      if (current === revision) message(error.message, true);
    } finally {
      if (current === revision) element("analyze").disabled = false;
    }
  });

  followerFiles.addEventListener("change", invalidate);
  followingFiles.addEventListener("change", invalidate);
  element("clear").addEventListener("click", function () {
    form.reset();
    active = "followers";
    order.value = "newest";
    invalidate();
    message("Cleared.", false);
  });
  element("demo").addEventListener("click", function () {
    form.reset();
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
  renderList();
})();
