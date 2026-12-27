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
  let currentProfile = null;
  const profileDetails = new Map();

  function message(text, error) {
    status.textContent = text;
    status.dataset.error = String(Boolean(error));
  }

  function renderList() {
    element("show-followers").setAttribute("aria-pressed", String(active === "followers"));
    element("show-following").setAttribute("aria-pressed", String(active === "following"));
    element("show-following").disabled = !results || !results.following;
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
      const name = document.createElement("button");
      name.type = "button";
      name.className = "account-link";
      name.textContent = "@" + item.username;
      name.addEventListener("click", function () {
        lookupName.value = item.username;
        showProfile(item.username);
        element("lookup-panel").scrollIntoView({ block: "start" });
        lookupName.focus({ preventScroll: true });
      });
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
    if (!value || !value.following) {
      if (active === "following") active = "followers";
    }
    for (const key of ["followers", "following", "nonfollowers"]) {
      element(key + "-count").textContent = value && value[key] ? value[key].length.toLocaleString() : "—";
      element("card-action-" + key).textContent = value && value[key] ? "View accounts →" : "Import to view →";
    }
    if (currentProfile) renderProfile();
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
    showProfile(name);
  });

  function showProfile(name) {
    currentProfile = name;
    populateProfileEditor();
    renderProfile();
    lookupResult.textContent = "Preview displayed for @" + name + ".";
  }

  function showInvalidUsername() {
    currentProfile = null;
    element("profile-content").hidden = true;
    element("profile-empty").hidden = false;
    lookupResult.textContent = "Enter a valid Instagram username (up to 30 letters, numbers, periods or underscores).";
  }

  function renderProfile() {
    const details = profileDetails.get(currentProfile);
    element("profile-empty").hidden = true;
    element("profile-content").hidden = false;
    element("profile-username").textContent = "@" + currentProfile;
    element("profile-display-name").textContent = details && details.name ? details.name : "";
    element("profile-display-name").hidden = !(details && details.name);
    element("profile-bio").textContent = details && details.bio ? details.bio : "";
    element("profile-bio").hidden = !(details && details.bio);
    const photo = element("profile-photo");
    const photoUrl = details && details.photoUrl;
    photo.hidden = !photoUrl;
    element("profile-initial").hidden = Boolean(photoUrl);
    element("profile-initial").textContent = currentProfile.charAt(0).toUpperCase();
    if (photoUrl) photo.src = photoUrl;
    else photo.removeAttribute("src");
    for (const field of ["posts", "followers", "following"]) {
      element("profile-" + field).textContent = details && details[field] !== null
        ? details[field].toLocaleString() : "—";
    }
    element("profile-source").textContent = details
      ? "Locally entered details · this session"
      : "Profile details are unavailable. Add local details or view the profile on Instagram.";
    const match = results ? api.lookupUsername(results, currentProfile) : null;
    element("profile-match").textContent = !match ? "Import lists to check your relationship."
      : match.follower ? "In your followers list."
      : match.nonfollower ? "In your non-followers list."
      : "Not found in your imported lists.";
    element("profile-link").href = "https://www.instagram.com/" + currentProfile + "/";
    element("profile-action-status").textContent = "";
  }

  function populateProfileEditor() {
    const details = profileDetails.get(currentProfile);
    for (const field of ["name", "bio", "posts", "followers", "following"]) {
      element("edit-" + field).value = details && details[field] !== null ? details[field] : "";
    }
    element("edit-photo").value = "";
    element("profile-edit-status").textContent = "";
    element("profile-editor").open = false;
  }

  element("profile-edit-form").addEventListener("submit", function (event) {
    event.preventDefault();
    if (!currentProfile) return;
    const previous = profileDetails.get(currentProfile);
    const file = element("edit-photo").files[0];
    if (file && (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 3 * 1024 * 1024)) {
      element("profile-edit-status").textContent = "Choose a PNG, JPEG or WebP image up to 3 MB.";
      return;
    }
    const details = {
      name: element("edit-name").value.trim(),
      bio: element("edit-bio").value.trim(),
      photoUrl: previous ? previous.photoUrl : null
    };
    for (const field of ["posts", "followers", "following"]) {
      const value = element("edit-" + field).value;
      details[field] = value === "" ? null : Number(value);
    }
    if (file) {
      if (details.photoUrl) URL.revokeObjectURL(details.photoUrl);
      details.photoUrl = URL.createObjectURL(file);
    }
    profileDetails.set(currentProfile, details);
    element("edit-photo").value = "";
    element("profile-edit-status").textContent = "Local details saved for this session.";
    renderProfile();
  });

  function openProfileEditor(field) {
    if (!currentProfile) return;
    element("profile-editor").open = true;
    element("edit-" + field).focus();
  }

  element("edit-avatar").addEventListener("click", function () { openProfileEditor("photo"); });
  for (const field of ["posts", "followers", "following"]) {
    element("edit-tile-" + field).addEventListener("click", function () { openProfileEditor(field); });
  }
  element("copy-username").addEventListener("click", async function () {
    if (!currentProfile) return;
    const name = currentProfile;
    try {
      await navigator.clipboard.writeText("@" + name);
      if (currentProfile === name) element("profile-action-status").textContent = "Username copied.";
    } catch {
      if (currentProfile === name) element("profile-action-status").textContent = "Copy unavailable. Select the username to copy it.";
    }
  });

  function openAccountList(key) {
    if (!results || !results[key]) {
      message(key === "following" && results
        ? "Use Compare followers and following to view the following list."
        : "Import lists or try sample data to view accounts.", false);
      element("import-panel").scrollIntoView({ block: "start" });
      element("import-mode").focus({ preventScroll: true });
      return;
    }
    active = key;
    visible = 100;
    search.value = "";
    renderList();
    element("accounts-panel").scrollIntoView({ block: "start" });
    element("show-" + key).focus({ preventScroll: true });
  }
  for (const key of ["followers", "following", "nonfollowers"]) {
    element("card-" + key).addEventListener("click", function () { openAccountList(key); });
  }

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
  for (const key of ["followers", "following", "nonfollowers"]) {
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
